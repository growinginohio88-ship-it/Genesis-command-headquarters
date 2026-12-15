#!/usr/bin/env python3
import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from calibrate_open_set import calibrate, metrics, upper95
def row(i,split,known,score,second=.02,truth="A",pred="A",agree=True):
    return dict(observation_id=str(i),split=split,in_catalog=known,stratum="plant" if known else "nonplant_animal",
                truth=truth,top5=[dict(name=pred,score=score),dict(name="B",score=second)],
                normalized_entropy=.1,alternate_top_score=score,crop_agreement=agree)
class OpenSetTests(unittest.TestCase):
    def test_holdout_not_used_in_selection(self):
        cal=[row(1,"calibration",True,.99),row(2,"calibration",False,.8)]
        clean=[row(3,"test",True,.99),row(4,"test",False,.6)]
        bad=[row(3,"test",True,.99),row(4,"test",False,.99)]
        a,b=calibrate(cal+clean),calibrate(cal+bad)
        self.assertEqual(a["selected_rule"],b["selected_rule"])
        self.assertEqual(a["test"]["negative_accepted"],0)
        self.assertEqual(b["test"]["negative_accepted"],1)
        self.assertFalse(a["shipping_allowed"])
    def test_no_negatives_is_not_evidence(self):
        out=calibrate([row(1,"calibration",True,.99),row(2,"test",True,.99)])
        self.assertEqual(out["status"],"INSUFFICIENT_SPLIT_COVERAGE")
    def test_no_usable_rule(self):
        out=calibrate([row(1,"calibration",True,.99),row(2,"calibration",False,.99),row(3,"test",True,.99),row(4,"test",False,.99)])
        self.assertEqual(out["status"],"NO_USEFUL_ZERO_ERROR_CALIBRATION_RULE")
    def test_duplicate_rejected(self):
        with self.assertRaises(ValueError):
            calibrate([row(1,"calibration",True,.99),row(1,"test",False,.8)])
    def test_small_zero_failure_sample_has_nonzero_upper_bound(self):
        self.assertGreater(upper95(0,10),.2)
        self.assertIsNone(upper95(0,0))
if __name__=="__main__": unittest.main()
