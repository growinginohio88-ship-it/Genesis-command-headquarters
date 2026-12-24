import unittest
from unittest.mock import patch
import company as co
from baseline import import_baseline
from engine import defaults

class CompanyTests(unittest.TestCase):
    def test_setup_preserves_existing_state(self):
        s=defaults()
        s["projects"]["Genesis HQ"]["brief"]="existing CEO brief"
        company=co.setup(s)
        self.assertIn("Genesis Command",s["projects"])
        self.assertEqual(s["projects"]["Genesis HQ"]["brief"],"existing CEO brief")
        self.assertIs(company,co.setup(s))
        self.assertEqual(co.progress(s["projects"]["Genesis HQ"]),(0,0))
    def test_baseline_never_assigns_or_approves(self):
        s=defaults();co.setup(s)
        s["projects"]["Retail Baron"]["company"]["status"]="On hold"
        self.assertEqual(import_baseline(s),7)
        self.assertEqual(import_baseline(s),0)
        self.assertEqual(s["projects"]["Retail Baron"]["company"]["status"],"On hold")
        self.assertTrue(all(t["owner"]=="" and t["status"]=="Ready" for t in s["company"]["tasks"]))
    def test_priority_and_progress(self):
        s=defaults();co.setup(s)
        p=s["projects"]["Genesis HQ"];p["company"]["milestones"]=[{"title":"test","done":True},{"title":"release","done":False}]
        self.assertEqual(co.progress(p),(1,2))
        a=co.new_task("Genesis HQ","Later",priority="Low")
        b=co.new_task("Genesis HQ","First",priority="Critical")
        self.assertEqual(co.priority_tasks([a,b]),[b,a])
        self.assertIn("Unassigned",co.handoff(b,p))
    def test_links_only(self):
        s=defaults();co.setup(s)
        p=s["projects"]["Retail Baron"]["company"]
        p["drive"]="https://drive.google.com/drive/folders/existing_folder_id"
        data={"schema":1,"root":"test_root_folder","folders":{"Retail Baron":"another_folder_id","Harvest Ready":"harvest_folder_id"},"token":"not-imported"}
        self.assertEqual(co.import_drive_links(s,data),1)
        self.assertIn("existing_folder_id",p["drive"])
        self.assertNotIn("token",s["company"])
        with self.assertRaises(ValueError):co.import_drive_links(s,{"schema":1,"folders":{"Harvest Ready":"https://example.com/invalid"}})
    @patch("company.get_json")
    def test_github_read_only_snapshot(self,get):
        get.side_effect=[[],[],[],{"workflow_runs":[{"name":"Test","html_url":"https://github.com/example/run","conclusion":"success","status":"completed"}]}]
        snapshot=co.github_snapshot(co.REPO)
        self.assertEqual(snapshot["sections"]["builds"][0]["detail"],"success")
        self.assertEqual(get.call_count,4)
    @patch("company.get_json")
    def test_drive_requires_token(self,get):
        with self.assertRaises(ValueError):co.drive_snapshot("folder_id_1234","")
        get.assert_not_called()
        get.return_value={"nextPageToken":"more","files":[{"id":"abc","name":"Current build","modifiedTime":"2026-12-18T00:00:00Z"}]}
        result=co.drive_snapshot("folder_id_1234","test-token")
        self.assertTrue(result["more"])
        self.assertEqual(result["items"][0]["title"],"Current build")
if __name__=="__main__":unittest.main()
