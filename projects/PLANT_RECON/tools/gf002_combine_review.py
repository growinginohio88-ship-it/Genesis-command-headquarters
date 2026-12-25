#!/usr/bin/env python3
"""Merge pending review indexes across actual image batches without copying original photo files.
Detect cross-batch leakage; keep a source batch path for every retained image."""
import argparse,csv,hashlib,json,pathlib,sys
from collections import Counter,defaultdict
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import inspect,read_csv,write_csv
from gf002_plan_tranche import MINIMUM
def combine(root,pilot,plan,out):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    targets={r["scientific_name"]:r for r in read_csv(plan)}
    exclusions=read_csv(pilot)
    if len(exclusions)<101 or any(not r.get("dhash") for r in exclusions):raise ValueError("pilot evidence incomplete")
    ids={r["observation_id"] for r in exclusions};photos={r["photo_id"] for r in exclusions};hashes={r["sha256"] for r in exclusions}
    observers={r["observer_group"] for r in exclusions if r.get("observer_group")}
    sigs=[int(r["dhash"],16) for r in exclusions];seen_groups={};seen_specimens={};counts=Counter();kept=[];quarantine=[];fields=set()
    manifests=sorted(root.rglob("review.csv"),key=lambda p:(not ("initial" in p.parts),str(p)))
    if not manifests:raise ValueError("no actual review batches")
    for manifest in manifests:
        for row in read_csv(manifest):
            fields.update(row)
            path=str(manifest.relative_to(root))
            try:
                if row["review"]!="pending":raise ValueError("non-pending row in acquired corpus")
                oid,pid,digest=row["observation_id"],row["photo_id"],row["sha256"]
                if oid in ids or pid in photos or digest in hashes:raise ValueError("exact pilot or cross-batch duplicate")
                observer=row["observer_group"];split=row["split"];kind=row["kind"];name=row["scientific_name"]
                if not observer or split not in MINIMUM:raise ValueError("invalid observer or split")
                if observer in observers:raise ValueError("pilot observer overlap")
                if observer in seen_groups and seen_groups[observer]!=split:raise ValueError("observer split overlap")
                specimen=row.get("specimen_group","")
                if specimen and specimen in seen_specimens and seen_specimens[specimen]!=split:raise ValueError("specimen split overlap")
                if kind in ("plant","fungus_or_lichen") and name not in targets:raise ValueError("target outside tranche")
                if kind=="unknown" and name in targets:raise ValueError("unknown matches target name")
                if kind not in ("plant","fungus_or_lichen","unknown","non_target"):raise ValueError("invalid kind")
                image=(manifest.parent/row["path"]).resolve()
                if not image.is_relative_to(manifest.parent.resolve()) or not image.is_file() or image.stat().st_size>4_000_000:raise ValueError("invalid source image")
                raw=image.read_bytes()
                if hashlib.sha256(raw).hexdigest()!=digest:raise ValueError("image hash mismatch")
                w,h,sig,_=inspect(raw)
                if f"{sig:016x}"!=row["dhash"]:raise ValueError("perceptual hash mismatch")
                if int(row["width"])!=w or int(row["height"])!=h:raise ValueError("image dimensions mismatch")
                if any((sig^p).bit_count()<=5 for p in sigs):raise ValueError("possible near duplicate")
                ids.add(oid);photos.add(pid);hashes.add(digest);sigs.append(sig);seen_groups[observer]=split
                if specimen:seen_specimens[specimen]=split
                counts[(kind,name,split)]+=1
                kept.append(dict(row,source_manifest=path))
            except (ValueError,OSError,KeyError) as exc:
                quarantine.append(dict(observation_id=row.get("observation_id",""),scientific_name=row.get("scientific_name",""),
                    source_manifest=path,reason=str(exc)))
    output_fields=["source_manifest"]+sorted(fields)
    write_csv(out/"combined_pending.csv",kept,output_fields)
    write_csv(out/"quarantine.csv",quarantine,["observation_id","scientific_name","source_manifest","reason"])
    coverage=[]
    for name,row in sorted(targets.items()):
        n={s:sum(counts[(k,name,s)] for k in ("plant","fungus_or_lichen")) for s in MINIMUM}
        coverage.append(dict(scientific_name=name,group=row["group"],**{"pending_"+s:n[s] for s in MINIMUM},
            **{"minimum_"+s:v for s,v in MINIMUM.items()},**{"gap_"+s:max(0,v-n[s]) for s,v in MINIMUM.items()},approved=0))
    write_csv(out/"coverage.csv",coverage,list(coverage[0]))
    report={"batches":len(manifests),"actual_pending_photos":len(kept),"quarantined":len(quarantine),"approved":0,
        "target_taxa":len(targets),"target_taxa_with_pending_images":len({r["scientific_name"] for r in kept if r["kind"] in ("plant","fungus_or_lichen")}),
        "pending_target_taxa_meeting_numeric_minimum":sum(not any(c["gap_"+s] for s in MINIMUM) for c in coverage),
        "counts_by_kind":dict(Counter(r["kind"] for r in kept)),
        "negative_by_split":{k:{s:sum(n for (kind,name,split),n in counts.items() if kind==k and split==s) for s in MINIMUM} for k in ("non_target","unknown")},
        "object_count":sum(r.get("canonical_id")=="nonliving_object" for r in kept),"quarantine_reasons":dict(Counter(r["reason"] for r in quarantine)),
        "ready_for_gf003":False,"note":"Original image bytes are in source artifacts. All retained rows are pending review; no training readiness is implied."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
    if not kept:raise SystemExit("No actual pending photos remain")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--root",type=pathlib.Path,required=True);p.add_argument("--pilot",type=pathlib.Path,required=True)
    p.add_argument("--plan",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();combine(a.root,a.pilot,a.plan,a.out)
