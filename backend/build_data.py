"""Rebuild the local PaySim exhibit from the original zipped CSV."""
import csv, io, zipfile, sqlite3, sys, json
from pathlib import Path
from backend.main import ROOT, CashOut, score

def rows(path):
    with zipfile.ZipFile(path) as z, z.open(next(n for n in z.namelist() if n.endswith('.csv'))) as f:
        reader=csv.reader(io.TextIOWrapper(f,encoding='utf-8-sig'))
        header=next(reader)
        assert header[:6]==['step','type','amount','nameOrig','oldbalanceOrg','newbalanceOrig'] and header[9]=='isFraud'
        yield from reader

def build(path):
    stats={}
    for row in rows(path):
        if int(row[0])>504 and row[1]=='CASH_OUT':
            stats[row[3]]=[0,0,0.,0.]
            stats[row[6]]=[0,0,0.,0.]
    print('Accounts',len(stats),flush=True)
    temp=ROOT/'paysim.build'
    db=sqlite3.connect(temp)
    db.executescript("""DROP TABLE IF EXISTS payments;
    CREATE TABLE payments(id INTEGER PRIMARY KEY,day INT,step INT,sender TEXT,receiver TEXT,amount REAL,balance REAL,actual INT,flag INT,margin REAL,risk REAL,s TEXT,r TEXT);
    """)
    current=1
    pending=[]
    def advance():
        for sender,receiver,amount in pending:
            if sender in stats:
                h=stats[sender]; h[1]+=1; h[3]+=amount
            if receiver in stats:
                h=stats[receiver]; h[0]+=1; h[2]+=amount
        pending.clear()
    def history(h):
        return dict(zip(['incoming_count','outgoing_count','total_received','total_sent'],h))
    for i,row in enumerate(rows(path),1):
        step=int(row[0]);day=(step-1)//24+1
        assert day>=current
        if day!=current:
            advance()
            current=day
        sender,receiver=row[3],row[6]
        if sender not in stats and receiver not in stats: continue
        amount=float(row[2])
        if day>=22 and row[1]=='CASH_OUT':
            s,r=stats[sender],stats[receiver]
            t=CashOut(amount=amount,starting_balance=float(row[4]),sender_history=history(s),receiver_history=history(r))
            res=score(t)
            db.execute("INSERT INTO payments VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",(i,day,step,sender,receiver,amount,t.starting_balance,int(row[9]),int(res['flagged_for_review']),res['decision_margin'],res['risk_score'],json.dumps(s),json.dumps(r)))
        pending.append((sender,receiver,amount))
    db.executescript('CREATE INDEX ix_day ON payments(day); CREATE INDEX ix_receiver ON payments(receiver); CREATE INDEX ix_sender ON payments(sender);')
    print(db.execute('SELECT day,count(*),sum(flag),sum(actual),sum(flag*actual) FROM payments GROUP BY day').fetchall())
    assert db.execute('SELECT count(*),sum(actual) FROM payments').fetchone()==(96019,1296)
    db.commit();db.close()
    temp.replace(ROOT/'paysim.sqlite3')

if __name__=='__main__': build(Path(sys.argv[1]))

