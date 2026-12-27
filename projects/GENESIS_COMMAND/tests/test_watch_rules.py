import unittest
import copy
from engine import defaults,validate_state,PHASES
from watch_rules import *

class WatchRulesTests(unittest.TestCase):
    def test_official_levels(self):
        self.assertEqual(PHASES,["Set up","Prototype","Beta","Alpha","Closed-Testing","Production"])
        s=defaults();p=s["projects"]["Genesis HQ"]
        set_stage(p,"Beta");self.assertEqual(p["phase"],2)
        self.assertEqual(p["company"]["watch_stage"],"Beta")
    def test_migration(self):
        s=defaults();s.pop("stage_schema")
        p=s["projects"]["Genesis HQ"];p["phase"]=2;p["company"]={"watch_stage":"Alpha","watch_progress":52}
        validate_state(s)
        self.assertEqual(p["phase"],3);self.assertEqual(p["company"]["watch_progress"],52)
        self.assertEqual(p["company"]["legacy_phase"],"Prototype")
        self.assertTrue(p["company"]["watch_stage_suggested"])
        validate_state(s);self.assertEqual(p["phase"],3)
    def test_colors(self):
        self.assertEqual([percent_color(n) for n in (0,24,25,49,50,74,75,100)],[RED,RED,ORANGE,ORANGE,YELLOW,YELLOW,GREEN,GREEN])
        self.assertEqual([usage_color(n) for n in (0,24,25,49,50,74,75,100)],[GREEN,GREEN,YELLOW,YELLOW,ORANGE,ORANGE,RED,RED])
        self.assertEqual(usage_color(None),NEUTRAL)
        self.assertEqual(ORDER_COLORS["Approved"],GREEN)
        self.assertEqual(ORDER_COLORS["Blocked"],RED)
    def test_team_lifecycle(self):
        s=defaults()
        name=save_team(s,None,"Design",["Claude","Muse"],"Muse","Art")
        self.assertEqual(team_members(s,name),["Claude","Muse"])
        self.assertIn(name,memberships(s,"Muse"))
        with self.assertRaises(ValueError):save_team(s,None,"design",[])
        with self.assertRaises(ValueError):save_team(s,name,"Design",["Claude"],"Muse")
        save_team(s,name,"Art",["Claude","Muse"],"Muse")
        self.assertNotIn(name,s["teams"])
        set_memberships(s,"Muse",[])
        self.assertNotIn("Muse",team_members(s,"Art"))
        self.assertEqual(s["company"]["watch"]["team_details"]["Art"]["lead"],"")
        delete_team(s,"Art")
        self.assertIn("Muse",s["agents"])
        with self.assertRaises(ValueError):delete_team(s,BOARD)
        self.assertEqual(len(team_members(s,BOARD)),5)

if __name__=="__main__":unittest.main()
