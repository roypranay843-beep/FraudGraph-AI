import unittest
from fastapi.testclient import TestClient
from backend.main import app, DATA


@unittest.skipUnless(DATA.exists(), "Build the PaySim database first")
class DashboardTests(unittest.TestCase):
    def test_overview(self):
        with TestClient(app) as client:
            self.assertIn("FraudGraph", client.get("/").text)
            data = client.get("/api/overview").json()
            for key, expected in dict(volume=96019, frauds=1296, alerts=1286, hits=1286, caught=1000).items():
                self.assertEqual(sum(day[key] for day in data["days"]), expected)
            self.assertEqual(sum(s["volume"] for s in data["series"]), 96019)

    def test_investigation(self):
        with TestClient(app) as client:
            result = client.get("/api/payments?status=missed").json()
            self.assertEqual(result["total"], 10)
            row = result["rows"][0]
            item = client.get(f"/api/payments/{row['id']}").json()
            replay = client.post("/explain", json=item["input"]).json()
            self.assertAlmostEqual(replay["decision_margin"], row["margin"])
            self.assertFalse(replay["flagged_for_review"])
            links = client.get("/api/links", params={"account": row["sender"]}).json()
            self.assertIn(row["id"], [edge["id"] for edge in links["links"]])
            self.assertEqual(client.get("/api/payments?start=1").status_code, 422)
