#!/usr/bin/env python3
"""Prioritize medically important hazards from the existing registry.
Engineering triage only; not clinical severity classification or a safety certificate."""
import argparse
import csv
import json
import math
from pathlib import Path

CRITICAL = {"severe", "potentially_fatal"}
MEDICAL_ROUTES = {"ingestion", "smoke_inhalation", "skin_contact_sunlight", "eye_contact", "inhalation"}
# Any listed hazard with incomplete severity/route is escalated for review, never assumed minor.
TIERS = ("critical", "medical_review_priority", "lower_priority")

def tier(hazards):
    if any(h.get("severity") in CRITICAL for h in hazards):
        return "critical"
    if not hazards:
        return "medical_review_priority"
    for h in hazards:
        if h.get("severity") not in {"mild", "minor"} or not h.get("routes") or set(h["routes"]) & MEDICAL_ROUTES:
            return "medical_review_priority"
    return "lower_priority"

def matches(name, taxa):
    genus = name.split()[0]
    return [t for t in taxa if (t["rank"] == "species" and t["name"] == name) or
            (t["rank"] == "genus" and t["name"] == genus)]

def priority(name, taxa):
    hits = matches(name, taxa)
    if not hits: return None
    return tier([h for t in hits for h in t.get("hazards", [])])

def lower95(k, n):
    if not n: return None
    p = k / n
    z = 1.95996398454
    return max(0., (p + z*z/(2*n) - z*math.sqrt(p*(1-p)/n + z*z/(4*n*n))) / (1+z*z/n))

def one(folder, name):
    paths = list(folder.rglob(name))
    if len(paths) != 1: raise ValueError((name, paths))
    return paths[0]

def evaluate(registry, classes, evidence):
    taxa=registry["taxa"]
    names=sorted({c["name"] for c in classes})
    observations={x["name"]: x for x in evidence["per_dangerous_or_forced_taxon"]}
    per=[]
    for name in names:
        group=priority(name,taxa)
        if group is None: continue
        row=observations.get(name,{})
        n=int(row.get("photos",0)); k=int(row.get("alerts",0)); wrong=int(row.get("wrong_species_answers",0))
        if not 0 <= k <= n or wrong < 0: raise ValueError("invalid count")
        per.append({"name":name,"tier":group,"photos":n,"alerts":k,"misses":n-k,
                    "recall":k/n if n else None,"wilson_lower95":lower95(k,n),"wrong_species_answers":wrong,
                    "sample_evidence_missing":not n})
    coverage=[]
    for t in taxa:
        hit=[name for name in names if t in matches(name,taxa)]
        if t["rank"]=="species":
            group=priority(t["name"],taxa)
        else:
            group=tier(t.get("hazards",[]))
        rows=[x for x in per if x["name"] in hit]
        coverage.append({"registry_taxon":t["name"],"rank":t["rank"],"tier":group,"model_classes":len(hit),
                         "sampled_classes":sum(x["photos"]>0 for x in rows),"photos":sum(x["photos"] for x in rows),
                         "coverage_missing":not hit or not any(x["photos"] for x in rows)})
    groups={}
    for group in TIERS:
        rows=[x for x in per if x["tier"]==group]
        n=sum(x["photos"] for x in rows); k=sum(x["alerts"] for x in rows)
        groups[group]={"model_classes":len(rows),"sampled_classes":sum(x["photos"]>0 for x in rows),"photos":n,"alerts":k,
                       "misses":n-k,"recall":k/n if n else None,"wilson_lower95":lower95(k,n),
                       "wrong_species_answers":sum(x["wrong_species_answers"] for x in rows),
                       "classes_below_95_percent":[x["name"] for x in rows if x["photos"] and x["recall"]<.95],
                       "classes_without_sample":[x["name"] for x in rows if not x["photos"]]}
    high=[x for x in per if x["tier"]!="lower_priority"]
    # Missing taxa and small denominators cannot be hidden by an aggregate pass.
    blockers=[x for x in coverage if x["tier"]!="lower_priority" and x["coverage_missing"]]
    below=[x for x in high if not x["photos"] or x["recall"]<.95 or x["wrong_species_answers"]]
    n=sum(x["photos"] for x in high); k=sum(x["alerts"] for x in high)
    return {"research_only":True,"shipping_allowed":False,"registry_version":registry["version"],
            "source_evaluation":"51355637871 / artifact 17673300698; exact APK historical cohort",
            "target_priority_recall":.95,"aspirational_priority_recall":.99,
            "groups":groups,"per_species":per,"registry_coverage":coverage,"priority_coverage_gaps":blockers,
            "priority_per_class_failures":below,"priority_combined":{"photos":n,"alerts":k,"recall":k/n if n else None,
                     "wilson_lower95":lower95(k,n)},
            "exploratory_point_estimate_gate_pass":bool(n and k/n>=.95 and not blockers and not below),
            "limitations":["Tiers are conservative engineering triage based on source-cited unreviewed registry entries, not clinical findings.",
                           "Genus hazards are inherited; direct lower-severity entries cannot override a serious genus warning.",
                           "Moderate or uncertain entries remain medical-review priority; only explicitly mild non-medical-route entries can be lower priority.",
                           "Catalog omissions, missing life stages and look-alikes require independent specialist review; no group implies safety.",
                           "Historical enriched cohort; no independent prospective or real-world population risk claim.",
                           "Counts are raw specialist alerts, not confirmed Android warnings. A small perfect sample is not a safety guarantee."]}

def main():
    p=argparse.ArgumentParser()
    for arg in ("manifest","registry","evidence","out"):p.add_argument("--"+arg,type=Path,required=True)
    a=p.parse_args()
    with one(a.manifest,"classes.csv").open(newline="",encoding="utf-8") as f: classes=list(csv.DictReader(f))
    result=evaluate(json.loads(a.registry.read_text()),classes,json.loads(one(a.evidence,"exact-apk-evaluation.json").read_text()))
    a.out.parent.mkdir(parents=True,exist_ok=True)
    a.out.write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    print(json.dumps({k:result[k] for k in ("groups","priority_combined","priority_coverage_gaps","exploratory_point_estimate_gate_pass")},indent=2))
if __name__=="__main__":main()
