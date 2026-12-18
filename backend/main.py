"""Local API for the PaySim cash-out model."""
import json
import math
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, model_validator

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("FRAUDGRAPH_DB", ROOT / "reviews.sqlite3"))
def read(name):
    return json.loads((ROOT / "model" / name).read_text(encoding="utf-8"))

P = read("parameters.json")
CFG = read("model_config.json")
DEC = read("decision_config.json")
SAMPLES = read("sample_predictions.json")
LIMIT = DEC["raw_margin_threshold"]
assert P["slope"] == DEC["calibration_slope"] and P["offset"] == DEC["calibration_intercept"]
Money = Annotated[float, Field(ge=0, le=1e15, allow_inf_nan=False)]
Count = Annotated[int, Field(ge=0, le=10**12)]

class History(BaseModel):
    """Use only totals from completed days before the transaction."""
    model_config = ConfigDict(strict=True, extra="forbid")
    incoming_count: Count
    outgoing_count: Count
    total_received: Money
    total_sent: Money

    @model_validator(mode="after")
    def consistent(self):
        if (not self.incoming_count and self.total_received) or (not self.outgoing_count and self.total_sent):
            raise ValueError("A positive total requires a corresponding transaction count.")
        return self

    def values(self):
        a,b,c,d = self.incoming_count,self.outgoing_count,self.total_received,self.total_sent
        return [a,b,c,d,a+b,c-d]

class CashOut(BaseModel):
    model_config = ConfigDict(strict=True,extra="forbid",json_schema_extra={"examples":[SAMPLES[1]["input"]]})
    amount: Money
    starting_balance: Money
    sender_history: History
    receiver_history: History
    transaction_type: Literal["CASH_OUT"] = "CASH_OUT"
    sender_id: str | None = Field(None,min_length=1,max_length=80)
    receiver_id: str | None = Field(None,min_length=1,max_length=80)

def score(t, explain=False):
    a,b = t.amount,t.starting_balance
    s,r = t.sender_history.values(), t.receiver_history.values()
    full = bool(b>0 and np.rint(a*100)==np.rint(b*100))
    ratio = a/b if b else 0.
    if not math.isfinite(ratio):
        raise HTTPException(422,"Invalid amount to balance ratio")
    stats = np.array(s+r,dtype=np.float64)
    x = np.r_[np.log1p([a,b,ratio]),full,b==0,s[4]>0,r[4]>0,np.sign(stats)*np.log1p(abs(stats))].astype(np.float32)
    # Reproduce StandardScaler's two in-place float32 operations.
    x -= np.array(P["mean"])
    x /= np.array(P["scale"])
    contributions = x*np.array(P["coef"])
    margin = float(x @ np.array(P["coef"]) + P["bias"])
    z = margin*P["slope"] + P["offset"]
    risk = 1/(1+math.exp(-z)) if z>=0 else math.exp(z)/(1+math.exp(z))
    alert = margin>=LIMIT
    result = dict(model=CFG["primary_model"],model_version=CFG["model_version"],risk_score=risk,
        decision_margin=margin,decision_threshold=LIMIT,threshold_type=DEC["decision_type"],
        calibration_enabled=True,flagged_for_review=alert,full_balance=full,sender_known=s[4]>0,
        receiver_known=r[4]>0,recommended_action="Manual review" if alert else "No model alert")
    if explain:
        result["intercept"]=P["bias"]
        result["margin_contributions"]=dict(sorted(zip(CFG["feature_names"],contributions.tolist()),key=lambda p:-abs(p[1])))
    return result

def verify():
    for case in SAMPLES:
        got=score(CashOut(**case["input"]))
        for k,v in case["output"].items():
            if isinstance(v,float):
                ok=math.isclose(got[k],v,rel_tol=1e-5,abs_tol=1e-24)
            else:
                ok=got[k]==v
            if not ok:
                raise RuntimeError(f"Model check failed for {k}: {got[k]} vs {v}")
verify()

app=FastAPI(title="FraudGraph AI",version=CFG["model_version"],description="PaySim prototype for CASH_OUT transactions. Supply account history through yesterday. Use synthetic IDs only. Predictions are saved only when save=true.")

def connect():
    conn=sqlite3.connect(DB)
    conn.row_factory=sqlite3.Row
    conn.execute("CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP, sender TEXT, receiver TEXT, amount REAL, alert INTEGER, result TEXT)")
    return conn

def predict_many(items,save):
    results=[score(t,explain=save) for t in items]
    if save:
        with closing(connect()) as db, db:
            for t,res in zip(items,results):
                cur=db.execute("INSERT INTO reviews(sender,receiver,amount,alert,result) VALUES(?,?,?,?,?)",
                    (t.sender_id,t.receiver_id,t.amount,res["flagged_for_review"],json.dumps(res)))
                res["id"]=cur.lastrowid
    return results

UI=ROOT.parent/"frontend"
app.mount("/assets",StaticFiles(directory=UI),name="assets")

@app.get("/",include_in_schema=False)
def home():
    return FileResponse(UI/"index.html")

@app.get("/health")
def health():
    return {"status":"ok","version":CFG["model_version"],"verified_samples":len(SAMPLES)}

@app.get("/models")
def models():
    return {"active":CFG["primary_model"],"features":CFG["feature_names"],"decision":DEC,"limitations":CFG["limitations"]}

@app.get("/examples")
def examples():
    return SAMPLES

@app.post("/predict")
def predict(transaction:CashOut,save:bool=False):
    return predict_many([transaction],save)[0]

@app.post("/predict/batch")
def batch(transactions:Annotated[list[CashOut],Field(min_length=1,max_length=1000)],save:bool=False):
    return predict_many(transactions,save)

@app.post("/explain")
def explain(transaction:CashOut):
    """The intercept plus the 19 feature contributions equals the raw decision margin."""
    return score(transaction,True)

def history(limit,alerts=False):
    where="WHERE alert=1" if alerts else ""
    with closing(connect()) as db:
        rows=db.execute(f"SELECT * FROM reviews {where} ORDER BY id DESC LIMIT ?",(limit,))
        return [dict(id=r["id"],created_utc=r["created"],sender_id=r["sender"],receiver_id=r["receiver"],amount=r["amount"],**json.loads(r["result"])) for r in rows]

@app.get("/transactions")
def transactions(limit:int=Query(100,ge=1,le=1000)):
    return history(limit)

@app.get("/alerts")
def alerts(limit:int=Query(100,ge=1,le=1000)):
    return history(limit,True)

@app.get("/analytics")
def analytics():
    with closing(connect()) as db:
        return dict(db.execute("SELECT count(*) AS saved,coalesce(sum(alert),0) AS flagged,coalesce(sum(amount),0) AS amount FROM reviews").fetchone())

@app.get("/network")
def network(limit:int=Query(100,ge=1,le=1000)):
    with closing(connect()) as db:
        edges=[dict(r) for r in db.execute("SELECT id,sender AS source,receiver AS target,amount,alert FROM reviews WHERE sender IS NOT NULL AND receiver IS NOT NULL ORDER BY id DESC LIMIT ?",(limit,))]
    return {"nodes":sorted({e[k] for e in edges for k in ('source','target')}),"edges":edges}

DATA=ROOT/"paysim.sqlite3"
def exhibit():
    if not DATA.is_file():
        raise HTTPException(503,"PaySim data is unavailable. Run the data builder in the README.")
    db=sqlite3.connect(DATA.as_uri()+"?mode=ro",uri=True)
    db.row_factory=sqlite3.Row
    return db

@app.get("/api/overview")
def overview(start:int=Query(22,ge=22,le=31),budget:int=Query(100,ge=1,le=500)):
    with closing(exhibit()) as db:
        days=[dict(r) for r in db.execute("""SELECT day,count(*) AS volume,sum(amount) AS amount,
              sum(flag) AS alerts,sum(actual) AS frauds,sum(actual*flag) AS hits
              FROM payments WHERE day>=? GROUP BY day""",(start,))]
        for d in days:
            d["caught"]=db.execute("SELECT sum(actual) FROM (SELECT actual FROM payments WHERE day=? ORDER BY margin DESC,id LIMIT ?)",(d['day'],budget)).fetchone()[0]
        series=[dict(r) for r in db.execute("""SELECT (step-1)/8 AS slot,count(*) AS volume,sum(amount) AS amount,sum(flag) AS alerts
              FROM payments WHERE day>=? GROUP BY slot ORDER BY slot""",(start,))]
    return dict(days=days,series=series)

@app.get("/api/payments")
def payments(start:int=Query(22,ge=22,le=31),q:str=Query("",max_length=80),status:Literal["all","alerts","clear","missed"]="all",page:int=Query(1,ge=1),size:int=Query(10,ge=1,le=100)):
    where="day>=?"+dict(all="",alerts=" AND flag=1",clear=" AND flag=0",missed=" AND actual=1 AND flag=0")[status]
    params=[start]
    if q.strip():
        where+=" AND (instr(lower(sender),?) OR instr(lower(receiver),?) OR instr('tx-'||id,?))"
        params.extend([q.strip().lower()]*3)
    with closing(exhibit()) as db:
        total=db.execute("SELECT count(*) FROM payments WHERE "+where,params).fetchone()[0]
        rows=db.execute("SELECT id,step,day,sender,receiver,amount,actual,flag,margin,risk FROM payments WHERE "+where+" ORDER BY id DESC LIMIT ? OFFSET ?",[*params,size,(page-1)*size])
        return dict(total=total,rows=[dict(r) for r in rows])

@app.get("/api/payments/{txid}")
def detail(txid:int):
    with closing(exhibit()) as db:
        row=db.execute("SELECT * FROM payments WHERE id=?",(txid,)).fetchone()
        if not row: raise HTTPException(404,"Transaction not found")
        def stats(k):
            return dict(zip(History.model_fields,json.loads(row[k])))
        t=CashOut(amount=row["amount"],starting_balance=row["balance"],sender_id=row["sender"],receiver_id=row["receiver"],sender_history=stats("s"),receiver_history=stats("r"))
        return dict(id=txid,day=row["day"],step=row["step"],actual=row["actual"],input=t.model_dump(),**score(t,True))

@app.get("/api/links")
def links(account:str=Query("",max_length=80),start:int=Query(22,ge=22,le=31)):
    with closing(exhibit()) as db:
        if not account:
            account=db.execute("SELECT receiver FROM payments WHERE day>=? GROUP BY receiver ORDER BY sum(flag) DESC,count(*) DESC,receiver LIMIT 1",(start,)).fetchone()[0]
        rows=db.execute("SELECT id,sender,receiver,amount,flag,day FROM payments WHERE (receiver=? OR sender=?) AND day>=? ORDER BY flag DESC,id DESC LIMIT 30",(account,account,start))
        return dict(account=account,links=[dict(r) for r in rows])
