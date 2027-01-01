#!/usr/bin/env python3
"""Fixed regression criteria; no automatic app promotion."""
import argparse,json
from pathlib import Path
def one(root,name):
    paths=list(Path(root).rglob(name))
    if len(paths)!=1:raise ValueError("ambiguous "+name)
    return paths[0]
def main():
    p=argparse.ArgumentParser();p.add_argument("--baseline",required=True);p.add_argument("--candidate",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    old=json.loads(one(a.baseline,"audit.json").read_text());new=json.loads(one(a.candidate,"audit.json").read_text())
    ob,nb=old["guarded_validation_B"],new["guarded_validation_B"]
    op,np_=old["guarded_phone_validation_B"],new["guarded_phone_validation_B"]
    for before,after in ((ob,nb),(op,np_)):
        for group in ("botanical","severe_or_everyday_hazard","everyday_hazard","fungi","genus_only","nonplant"):
            assert before[group]["n"]==after[group]["n"], "changed validation cohort: "+group
    assert old["real_objects_validation_B"]["n"]==new["real_objects_validation_B"]["n"]
    checks=dict(
        botanical_false_rejections_not_higher=nb["botanical"]["rejected"]<=ob["botanical"]["rejected"],
        hazard_false_rejections_not_higher=nb["severe_or_everyday_hazard"]["rejected"]<=ob["severe_or_everyday_hazard"]["rejected"],
        fungi_false_rejections_not_higher=nb["fungi"]["rejected"]<=ob["fungi"]["rejected"],
        nonplant_rejection_not_lower=nb["nonplant"]["rejected"]>=ob["nonplant"]["rejected"],
        everyday_hazard_false_rejections_not_higher=nb["everyday_hazard"]["rejected"]<=ob["everyday_hazard"]["rejected"],
        genus_only_false_rejections_not_higher=nb["genus_only"]["rejected"]<=ob["genus_only"]["rejected"],
        phone_fungi_false_rejections_not_higher=np_["fungi"]["rejected"]<=op["fungi"]["rejected"],
        phone_genus_only_false_rejections_not_higher=np_["genus_only"]["rejected"]<=op["genus_only"]["rejected"],
        phone_everyday_hazard_false_rejections_not_higher=np_["everyday_hazard"]["rejected"]<=op["everyday_hazard"]["rejected"],
        phone_nonplant_rejection_not_lower=np_["nonplant"]["rejected"]>=op["nonplant"]["rejected"],
        phone_botanical_false_rejections_not_higher=np_["botanical"]["rejected"]<=op["botanical"]["rejected"],
        phone_hazard_false_rejections_not_higher=np_["severe_or_everyday_hazard"]["rejected"]<=op["severe_or_everyday_hazard"]["rejected"],
        real_phone_object_rejection_not_lower=new["real_objects_validation_B"]["phone_rejected"]>=old["real_objects_validation_B"]["phone_rejected"])
    for prefix,before,after in (("",ob,nb),("phone_",op,np_)):
        assert set(before["nonplant_strata"])==set(after["nonplant_strata"]), "changed nonplant strata"
        for name,base in before["nonplant_strata"].items():
            item=after["nonplant_strata"][name]
            assert base["n"]==item["n"], "changed nonplant stratum: "+name
            if name.startswith("synthetic_"):
                checks[prefix+"screen_"+name]=item["rejected"]>=base["rejected"]
    checks["at_least_one_improvement"]=(nb["botanical"]["rejected"]<ob["botanical"]["rejected"] or
        nb["nonplant"]["rejected"]>ob["nonplant"]["rejected"] or
        new["real_objects_validation_B"]["phone_rejected"]>old["real_objects_validation_B"]["phone_rejected"])
    result=dict(research_only=True,shipping_allowed=False,meets_regression_criteria=all(checks.values()),checks=checks,
        baseline=dict(validation_B=ob,phone_validation_B=op,real_objects=old["real_objects_validation_B"]),
        candidate=dict(validation_B=nb,phone_validation_B=np_,real_objects=new["real_objects_validation_B"]),
        limits="Historical validation and eight real-object validation examples; not a field-trial or release approval.")
    Path(a.out).write_text(json.dumps(result,indent=2));print("COMPACT_COMPARISON "+json.dumps(result),flush=True)
if __name__=="__main__":main()
