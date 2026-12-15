#!/usr/bin/env python3
"""Experimental selective-classification calibration. Never exports shipping thresholds."""
import argparse
import itertools
import json
import math
import pathlib

def validate(rows):
    if not rows: raise ValueError("empty pilot")
    seen=set()
    for row in rows:
        if row["observation_id"] in seen: raise ValueError("duplicate observation")
        seen.add(row["observation_id"])
        if row["split"] not in ("calibration","test"): raise ValueError("invalid split")
        if len(row["top5"])<2: raise ValueError("need at least two scores")
        a,b=(x["score"] for x in row["top5"][:2])
        vals=(a,b,row["normalized_entropy"],row["alternate_top_score"])
        if not all(math.isfinite(x) and 0<=x<=1 for x in vals) or b>a:
            raise ValueError("invalid score features")
    return rows

def is_negative(row):
    return not row["in_catalog"] or row["stratum"].startswith("nonplant")

def accepts(row, rule):
    a,b=(x["score"] for x in row["top5"][:2])
    return (a>=rule["min_score"] and a-b>=rule["min_margin"]
            and row["normalized_entropy"]<=rule["max_entropy"]
            and (not rule["agreement"] or (row["crop_agreement"] and row["alternate_top_score"]>=rule["min_score"])))

def upper95(k,n):
    # One-sided exact upper bound when zero failures; Wilson upper bound otherwise.
    if not n: return None
    if k==0: return 1-0.05**(1/n)
    z=1.644853626951
    q=k/n
    return min(1.,(q+z*z/(2*n)+z*math.sqrt(q*(1-q)/n+z*z/(4*n*n)))/(1+z*z/n))

def metrics(rows,rule):
    neg=[r for r in rows if is_negative(r)]
    known=[r for r in rows if not is_negative(r)]
    accepted=[r for r in rows if accepts(r,rule)]
    bad=[r for r in accepted if is_negative(r) or r["truth"]!=r["top5"][0]["name"]]
    false_neg_accept=sum(accepts(r,rule) for r in neg)
    good=sum(accepts(r,rule) and r["truth"]==r["top5"][0]["name"] for r in known)
    return {"n":len(rows),"known":len(known),"negative":len(neg),"accepted":len(accepted),
            "correct_accepted":good,"wrong_accepted":len(bad),"negative_accepted":false_neg_accept,
            "known_correct_coverage":good/len(known) if known else None,
            "negative_accept_rate":false_neg_accept/len(neg) if neg else None,
            "negative_accept_upper95":upper95(false_neg_accept,len(neg)),
            "wrong_accepted_upper95":upper95(len(bad),len(accepted))}

def calibrate(rows):
    validate(rows)
    cal=[r for r in rows if r["split"]=="calibration"]
    test=[r for r in rows if r["split"]=="test"]
    for group in (cal,test):
        if not any(map(is_negative,group)) or not any(not is_negative(r) for r in group):
            return {"status":"INSUFFICIENT_SPLIT_COVERAGE","shipping_allowed":False,"calibration_n":len(cal),"test_n":len(test)}
    candidates=[]
    for score,margin,entropy,agreement in itertools.product((.65,.75,.85,.9,.95,.98),(.2,.35,.5,.65),(.15,.25,.4,.6),(True,False)):
        rule=dict(min_score=score,min_margin=margin,max_entropy=entropy,agreement=agreement)
        m=metrics(cal,rule)
        if m["wrong_accepted"]==0 and m["correct_accepted"]>0:
            candidates.append((rule,m))
    if not candidates:
        return {"status":"NO_USEFUL_ZERO_ERROR_CALIBRATION_RULE","shipping_allowed":False,"calibration_n":len(cal),"test_n":len(test)}
    # Choose using calibration only. Prefer more useful coverage, then conservative consistency.
    rule,m=max(candidates,key=lambda x:(x[1]["correct_accepted"],x[0]["agreement"],x[0]["min_score"],x[0]["min_margin"],-x[0]["max_entropy"]))
    holdout=metrics(test,rule)
    return {"status":"PILOT_ONLY","shipping_allowed":False,"selected_rule":rule,"calibration":m,"test":holdout,
            "test_by_stratum":{s:metrics([r for r in test if r["stratum"]==s],rule) for s in sorted({r["stratum"] for r in test})},
            "baseline_test":metrics(test,dict(min_score=.70,min_margin=.25,max_entropy=1.,agreement=False)),
            "note":"No release decision from convenience sample. Require real object negatives, unknown taxa, independent expert labels, locked test set and coverage/error confidence intervals. Zero observed errors are not zero risk."}

def main():
    p=argparse.ArgumentParser();p.add_argument("report",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args()
    result=calibrate(json.loads(a.report.read_text())["holdout_results"])
    a.out.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    print(json.dumps(result,indent=2,allow_nan=False))
if __name__=="__main__": main()
