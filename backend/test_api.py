import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend import main

class TestAPI(unittest.TestCase):
    def test_api(self):
        with tempfile.TemporaryDirectory() as d, patch.object(main,'DB',Path(d)/'test.sqlite'), TestClient(main.app) as c:
            for path in ('/docs','/openapi.json','/health','/models','/examples'):
                self.assertEqual(c.get(path).status_code,200)
            samples=c.get('/examples').json()
            items=[dict(s['input'],sender_id='S',receiver_id='R') for s in samples]
            for t,s in zip(items,samples):
                p=c.post('/predict',json=t).json()
                self.assertEqual(p['decision_margin'],s['output']['decision_margin'])
                self.assertEqual(p['flagged_for_review'],s['output']['flagged_for_review'])
                e=c.post('/explain',json=t).json()
                self.assertAlmostEqual(sum(e['margin_contributions'].values())+e['intercept'],p['decision_margin'])
            for invalid in ({'amount':-1},{'amount':True},{'sender_history':{}},{'transaction_type':'TRANSFER'},{'starting_balance':'10'}):
                self.assertEqual(c.post('/predict',json={**items[0],**invalid}).status_code,422)
            self.assertEqual(c.get('/analytics').json()['saved'],0)
            self.assertEqual(len(c.post('/predict/batch?save=true',json=items).json()),3)
            self.assertEqual(len(c.get('/transactions').json()),3)
            self.assertEqual(len(c.get('/alerts').json()),1)
            self.assertEqual(len(c.get('/network').json()['edges']),3)
            self.assertEqual(c.get('/analytics').json()['flagged'],1)
