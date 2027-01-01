#!/usr/bin/env python3
"""Compare frozen baseline and candidate on validation B under the same answer policy."""
import argparse,json
from pathlib import Path

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--baseline",required=True); p.add_argument("--candidate",required=True); p.add_argument("--out",required=True)
    a=p.parse_args()
    baseline=json.loads(Path(a.baseline).read_text()); candidate=json.loads(Path(a.candidate).read_text())
    checks={}; comparisons={}
    for mode in ("half_b","half_b_location_off"):
        old,new=baseline[mode],candidate[mode]
        for stratum in ("wild","garden"):
            checks[mode+"_"+stratum+"_top1"]=new[stratum]["top1"] >= old[stratum]["top1"]-.005
        checks[mode+"_botanical_rejection"]=new["plant_rejected"]["rate"] <= old["plant_rejected"]["rate"]+.005
        for hazard in ("ishigh","iseveryday"):
            checks[mode+"_warning_"+hazard]=new["warned_"+hazard]["rate"] >= old["warned_"+hazard]["rate"]-.001
            checks[mode+"_unwarned_"+hazard]=new["harmless_name_no_warning_"+hazard] <= old["harmless_name_no_warning_"+hazard]
        old_objects,new_objects=old.get("nonplant_by_stratum",{}),new.get("nonplant_by_stratum",{})
        for key in old_objects:
            if key.startswith("synthetic_") and old_objects[key]["rate"] is not None:
                checks[mode+"_"+key+"_false_species"]=new_objects[key]["rate"] <= old_objects[key]["rate"]
        comparisons[mode]={"baseline":old,"candidate":new}
    report={"research_only":True,"shipping_allowed":False,"validation_comparison_passed":all(checks.values()),
        "checks":checks,"comparisons":comparisons,
        "limitations":["Validation B has historical results; this is a regression comparison, not a new independent field trial.",
                       "Synthetic screens cannot establish real-monitor accuracy; real inanimate holdout and Android export tests remain required.",
                       "No automatic model installation or app release."]}
    Path(a.out).write_text(json.dumps(report,indent=2))
    print(json.dumps({"validation_comparison_passed":report["validation_comparison_passed"],"checks":checks}),flush=True)

if __name__=="__main__":main()
