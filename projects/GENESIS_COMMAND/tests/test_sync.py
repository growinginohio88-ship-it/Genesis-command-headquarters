import unittest
from datetime import datetime
from unittest.mock import patch,Mock
from sync_schedule import Schedule,briefing_due,guard,reserve,set_backoff
import company as co
from engine import defaults

class SyncTests(unittest.TestCase):
    def test_visibility_and_intervals(self):
        s=Schedule()
        self.assertIsNone(s.choose(True,True,0))
        s.activate()
        self.assertEqual(s.choose(True,True,0),"github")
        s.mark("github",0)
        self.assertEqual(s.choose(True,True,0),"drive")
        s.mark("drive",0)
        self.assertIsNone(s.choose(True,True,119))
        self.assertEqual(s.choose(True,True,120),"builds")
        s.mark("builds",120)
        self.assertIsNone(s.choose(True,False,800))
        self.assertEqual(s.choose(True,False,900),"github")
        s.pause()
        self.assertIsNone(s.choose(True,True,2000))
        s.activate()
        self.assertEqual(s.choose(True,True,2000),"github")
    def test_briefing_time_and_catchup(self):
        self.assertFalse(briefing_due(datetime(2026,12,18,6,29),""))
        self.assertTrue(briefing_due(datetime(2026,12,18,6,30),""))
        self.assertTrue(briefing_due(datetime(2026,12,18,15,0),"2026-12-17"))
        self.assertFalse(briefing_due(datetime(2026,12,18,15,0),"2026-12-18"))
    def test_budget_persists_and_manual_is_guarded(self):
        ledger={}
        for i in range(10):
            self.assertEqual(reserve(ledger,"github",1000+i*60),"")
        self.assertTrue(guard(ledger,"builds",2000))
        self.assertEqual(reserve(ledger,"drive",2000),"")
        self.assertTrue(guard(ledger,"drive",2001))
        self.assertEqual(reserve(ledger,"github",5200),"")
        set_backoff(ledger,"builds",7000)
        self.assertTrue(guard(ledger,"github",6000))
        self.assertEqual(guard(ledger,"github",7001),"")
    def test_rate_headers(self):
        self.assertEqual(co.cooldown({"Retry-After":"3600"},429,1000),4600)
        self.assertEqual(co.cooldown({"X-RateLimit-Remaining":"4","X-RateLimit-Reset":"5000"},200,1000),5000)
        self.assertGreaterEqual(co.cooldown({},403,1000),1900)
        self.assertEqual(co.cooldown({},200,1000),0)
    @patch("company.requests.get")
    def test_throttle_stops_followup_requests(self,get):
        get.return_value=Mock(status_code=429,headers={"Retry-After":"60"})
        result=co.github_snapshot(co.REPO)
        self.assertEqual(get.call_count,1)
        self.assertTrue(result["cooldown"])
        self.assertIn("commits",result["errors"])
    @patch("company.requests.get")
    def test_build_only_and_cancelled(self,get):
        get.return_value=Mock(status_code=200,headers={})
        get.return_value.json.return_value={"workflow_runs":[]}
        co.github_snapshot(co.REPO,builds_only=True)
        self.assertEqual(get.call_count,1)
        self.assertIn("/actions/runs",get.call_args.args[0])
        import threading
        stop=threading.Event();stop.set()
        co.github_snapshot(co.REPO,stop=stop)
        self.assertEqual(get.call_count,1)
    def test_failure_keeps_cache(self):
        old={"time":"old","sections":{"commits":[{"title":"known"}]}}
        out=co.merge_snapshot(old,{"time":"new","sections":{},"errors":{"commits":"rate limited"}})
        self.assertEqual(out["sections"],old["sections"])
        self.assertEqual(out["time"],"old")
        self.assertIn("commits",out["errors"])
        self.assertEqual(co.merge_snapshot(old,{"error":"offline"})["sections"],old["sections"])
    def test_briefing_local_no_network(self):
        s=defaults();co.setup(s)
        b=co.make_briefing(s,datetime(2026,12,18,6,30))
        self.assertEqual(b["date"],"2026-12-18")
        self.assertTrue(b["github_warning"])
        self.assertEqual(b["open"],0)

if __name__=="__main__":unittest.main()
