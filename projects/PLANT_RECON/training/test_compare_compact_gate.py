#!/usr/bin/env python3
"""Regression checks for the report-only compact model gate."""
import copy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT=Path(__file__).with_name("compare_compact_gate.py")
GROUPS=("botanical","severe_or_everyday_hazard","everyday_hazard","fungi","genus_only","nonplant")

def fixture():
    stats={g:{"n":10,"rejected":5 if g=="nonplant" else 1} for g in GROUPS}
    stats["nonplant_strata"]={"synthetic_desktop":{"n":10,"rejected":5}}
    return {"guarded_validation_B":copy.deepcopy(stats),"guarded_phone_validation_B":copy.deepcopy(stats),
            "real_objects_validation_B":{"n":8,"phone_rejected":5}}

class GateTests(unittest.TestCase):
    def run_compare(self, mutate, expect_error=False):
        old=fixture()
        new=copy.deepcopy(old)
        new["guarded_validation_B"]["botanical"]["rejected"]=0
        mutate(new)
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            for name,value in (("old",old),("new",new)):
                (root/name).mkdir()
                (root/name/"audit.json").write_text(json.dumps(value))
            out=root/"result.json"
            result=subprocess.run([sys.executable,str(SCRIPT),"--baseline",str(root/"old"),
                "--candidate",str(root/"new"),"--out",str(out)],capture_output=True,text=True)
            if expect_error:
                self.assertNotEqual(result.returncode,0)
                self.assertFalse(out.exists())
                return
            self.assertEqual(result.returncode,0,result.stderr)
            return json.loads(out.read_text())
    def test_improvement(self):
        self.assertTrue(self.run_compare(lambda n:None)["meets_regression_criteria"])
    def test_phone_fungi_regression(self):
        r=self.run_compare(lambda n:n["guarded_phone_validation_B"]["fungi"].update(rejected=2))
        self.assertFalse(r["checks"]["phone_fungi_false_rejections_not_higher"])
        self.assertFalse(r["meets_regression_criteria"])
    def test_phone_nonplant_regression(self):
        r=self.run_compare(lambda n:n["guarded_phone_validation_B"]["nonplant"].update(rejected=4))
        self.assertFalse(r["checks"]["phone_nonplant_rejection_not_lower"])
        self.assertFalse(r["meets_regression_criteria"])
    def test_hazard_subgroup_regression(self):
        r=self.run_compare(lambda n:n["guarded_validation_B"]["everyday_hazard"].update(rejected=2))
        self.assertFalse(r["checks"]["everyday_hazard_false_rejections_not_higher"])
        self.assertFalse(r["meets_regression_criteria"])
    def test_genus_regression(self):
        r=self.run_compare(lambda n:n["guarded_validation_B"]["genus_only"].update(rejected=2))
        self.assertFalse(r["checks"]["genus_only_false_rejections_not_higher"])
        self.assertFalse(r["meets_regression_criteria"])
    def test_changed_stratum(self):
        self.run_compare(lambda n:n["guarded_validation_B"]["nonplant_strata"]["synthetic_desktop"].update(n=11),True)
    def test_changed_group(self):
        self.run_compare(lambda n:n["guarded_phone_validation_B"]["everyday_hazard"].update(n=11),True)

if __name__=="__main__":unittest.main()
