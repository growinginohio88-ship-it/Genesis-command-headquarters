#!/usr/bin/env python3
"""Evaluate exact archived Android research graph against held-out image labels.
Historical holdout, not independent prospective validation. No tuning or training."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import zipfile
import numpy as np
from compression_benchmark import sample, download, maps_from_classes
from package_joint_android import predict, load_head, properties, one
from evaluate_guard_joint import load_thresholds, flag_for, summarize_alerts
import decision_engine

APK_BYTES=96510588
SEED=27122026

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def interval(k,n):
    if not n: return None
    p=k/n; z=1.95996398454
    mid=(p+z*z/(2*n))/(1+z*z/n)
    half=z*(p*(1-p)/n+z*z/(4*n*n))**.5/(1+z*z/n)
    return [max(0.,mid-half),min(1.,mid+half)]

def main():
    ap=argparse.ArgumentParser()
    for k in ("apk","manifest","registry","out"): ap.add_argument("--"+k,type=Path,required=True)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    apk=one(a.apk,"app-debug.apk") if a.apk.is_dir() else a.apk
    assert apk.stat().st_size==APK_BYTES and apk.stat().st_size<=100000000
    folder=a.out/"temporary-models";folder.mkdir(exist_ok=True)
    prefix="assets/research-genesis/"
    with zipfile.ZipFile(apk) as z:
        for name in ("species.tflite","gate.tflite","hazard_head.prgh","model.properties","labels.tsv","joint_eval.json","report.json"):
            (folder/name).write_bytes(z.read(prefix+name))
        assert json.loads(z.read(prefix+"report.json"))["research_only"]
    meta=json.loads((folder/"joint_eval.json").read_text())
    for f,k in (("species.tflite","selected_sha256"),("gate.tflite","gate_sha256"),("hazard_head.prgh","guard_head_sha256"),("labels.tsv","labels_sha256")):
        assert sha(folder/f)==meta[k],f
    assert meta["shipping_allowed"] is False
    th,gates,props=load_thresholds(folder/"model.properties")
    assert props["production.eligible"]=="false"
    classes=sorted(list(csv.DictReader(one(a.manifest,"classes.csv").open())),key=lambda c:int(c["class_index"]))
    rows=list(csv.DictReader(one(a.manifest,"images.csv").open()))
    split_by_observer={}
    for row in rows:
        assert row["observer_id"] and split_by_observer.setdefault(row["observer_id"],row["split"])==row["split"]
    n=len(classes); ix={r["taxon_id"]:int(r["class_index"]) for r in classes}
    registry=json.loads(a.registry.read_text())
    species={t["name"] for t in registry["taxa"] if t["rank"]=="species"}
    genera={t["name"] for t in registry["taxa"] if t["rank"]=="genus"}
    hazard_by_class=np.array([bool(flag_for(c["name"],species,genera)) for c in classes])
    forced={r["taxon_id"] for r in classes if r["forced"]=="1" or flag_for(r["name"],species,genera)}
    requested=sample(rows,"test",forced,SEED,counts=(600,150,150))
    # Keep the sample fixed and report missing downloads; do not silently replace cases.
    photos=download(requested)
    assert len(photos)>=300 and all(r["split"]=="test" for r,_ in photos)
    roles=np.array([r["role"] for r,_ in photos])
    y=np.array([ix[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r,_ in photos])
    truth=(roles=="target") & hazard_by_class[np.clip(y,0,n-1)]
    full,stime=predict(folder/"species.tflite",photos)
    GP,gtime=predict(folder/"gate.tflite",photos)
    assert full.shape==(len(photos),n+2+768) and GP.shape==(len(photos),4)
    P=full[:,:n+2]
    assert np.allclose(P.sum(1),1,atol=.001) and np.allclose(GP.sum(1),1,atol=.001)
    alert=load_head(folder/"hazard_head.prgh")(full[:,n+2:])
    genus,family,kingdom=maps_from_classes(classes)
    gk=decision_engine.gate_kind(GP,gates["minimum"],gates["margin"])
    kind,pick=decision_engine.simulate(P,gk,th,n,genus,family,kingdom)
    # Model decision mirror, not exact Kotlin UI: catalog mapping may exclude classes;
    # conservatively withhold unmapped species and flag discrepancies separately.
    labels=(folder/"labels.tsv").read_text().splitlines()[1:]
    mapped=np.array([line.split("\t")[2].startswith("taxon:") for line in labels[:n]])
    assert len(mapped)==n
    accepted=kind==0
    unmapped=accepted & ~mapped[np.clip(pick,0,n-1)]
    guarded=accepted & alert & ~hazard_by_class[np.clip(pick,0,n-1)]
    final_kind=kind.copy();final_pick=pick.copy()
    final_kind[unmapped|guarded]=3;final_pick[unmapped|guarded]=-1
    # A raw specialist alert is distinct from a displayed warning: gate/quality/catalog may suppress it.
    raw=summarize_alerts(alert,truth,roles)
    gate_eligible=(kind<=3)&(gk<2)
    gate_screen=summarize_alerts(alert&gate_eligible,truth,roles)
    per=[]
    for i,c in enumerate(classes):
        if not hazard_by_class[i] and c["forced"]!="1":continue
        mask=(roles=="target")&(y==i); nn=int(mask.sum()); k=int((mask&alert).sum())
        per.append({"name":c["name"],"registry_flagged":bool(hazard_by_class[i]),"photos":nn,
                    "alerts":k,"recall":k/nn if nn else None,"recall_wilson95":interval(k,nn),
                    "wrong_species_answers":int((mask&(final_kind==0)&(final_pick!=i)).sum()),
                    "missed_alerts":nn-k})
    from collections import Counter
    baseline=decision_engine.outcome_metrics(kind,pick,y,n,genus,family,roles)
    after=decision_engine.outcome_metrics(final_kind,final_pick,y,n,genus,family,roles)
    report={"research_only":True,"shipping_allowed":False,"source_apk_sha256":sha(apk),"apk_bytes":apk.stat().st_size,
            "model_hashes":{f:sha(folder/f) for f in ("species.tflite","gate.tflite","hazard_head.prgh","labels.tsv")},
            "seed":SEED,"requested_by_role":dict(Counter(r["role"] for r in requested)),
            "downloaded_by_role":dict(Counter(roles.tolist())),"missing_downloads":len(requested)-len(photos),
            "raw_hazard":raw,"gate_screened_hazard":gate_screen,
            "raw_hazard_wilson95":interval(raw["hazard_alerts"],raw["hazard_examples"]),
            "raw_species_top1_target":float((P[roles=="target"].argmax(1)==y[roles=="target"]).mean()),
            "baseline_decision_mirror":baseline,"guarded_decision_mirror":after,"unmapped_species_withheld":int(unmapped.sum()),
            "hazard_wrong_species_answers":int((truth&(final_kind==0)&(final_pick!=y)).sum()),
            "per_dangerous_or_forced_taxon":per,"species_timing":stime,"gate_timing":gtime,
            "limitations":["Historical test set previously used for research; no independent prospective acceptance.",
                           "Sample enriched for hazard/forced taxa; not representative population risk.",
                           "Catalog flags are unreviewed; unflagged taxa are not certified safe.",
                           "Python decision mirror excludes exact quality checks, Android image preprocessing, taxonomy group mapping and actual warning rendering.",
                           "No independent support model in this APK; no multi-photo independence assumption.",
                           "No licensing or specialist approval inferred."]}
    report["research_screen_pass"]=(raw["hazard_examples"]>0 and raw["hazard_recall"]>=.95 and
        raw["false_warning_rate_other_catalog"]<=.10 and raw["nonplant_false_warning_rate"]<=.01 and
        after["species_precision"]>=.95 and after["unsupported_false_accept_rate"]<=.05 and
        after["nonplant_false_accept_rate"]<=.01 and report["hazard_wrong_species_answers"]==0)
    (a.out/"exact-apk-evaluation.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    print(json.dumps({k:report[k] for k in ("apk_bytes","requested_by_role","downloaded_by_role","missing_downloads","raw_hazard","raw_hazard_wilson95","gate_screened_hazard","guarded_decision_mirror","hazard_wrong_species_answers","research_screen_pass")},indent=2))
if __name__=="__main__":main()
