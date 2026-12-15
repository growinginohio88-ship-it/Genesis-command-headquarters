#!/usr/bin/env python3
"""Fail-closed GF-002 -> GF-003 handoff. Only audited, explicitly approved original photos enter export.
This is a local/offline data operation. It neither trains a model nor approves distribution."""
import argparse,csv,hashlib,json,pathlib,shutil,sys
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_audit_review import audit,read,write,MINIMUM
TARGET_TAXA=100
NEGATIVE_MINIMUM={"train":140,"calibration":30,"test":30}
OBJECT_MINIMUM={"train":30,"calibration":10,"test":10}
FIELDS=("observation_id","observer_group","path","sha256","scientific_name","kind","split","license","attribution","source","review",
    "canonical_id","photo_id","photo_source","license_url","specimen_group","reviewer","review_date","dhash")
def export(taxonomy,manifests,excluded,exclusion_report,tranche,out):
    if out.exists():raise ValueError("export directory must be new")
    out.mkdir(parents=True)
    proof=json.loads(exclusion_report.read_text())
    pilots=read(excluded)
    if (not proof.get("exclusion_audit_complete") or proof.get("pilot_recovery_failures")
        or proof.get("pilot_expected")!=len(pilots) or proof.get("pilot_fingerprints_recovered")!=len(pilots)
        or len(pilots)<101 or any(not x.get("dhash") for x in pilots)
        or any(x["observation_id"].isdigit() and not x.get("observer_group") for x in pilots)):
        raise ValueError("independent pilot exclusions incomplete")
    try:
        report=audit(taxonomy,manifests,excluded,tranche,out/"audit")
    except (ValueError,OSError,KeyError) as exc:
        (out/"handoff.json").write_text(json.dumps({"ready_for_gf003":False,"blocking_reasons":[str(exc)]},indent=2)+"\n")
        raise
    failures=[]
    if report["target_taxa"]!=TARGET_TAXA or report["ready_taxa"]!=TARGET_TAXA:failures.append("100 reviewed target taxa with all 50/10/10 split minima required")
    if not report["pilot_near_duplicate_audit_available"] or not report["pilot_observer_audit_available"]:failures.append("independent pilot audit unavailable")
    objects=Counter();approved=[]
    from gf002_apply_review import HAZARDS
    for manifest in manifests:
        for row in read(manifest):
            if row.get("review")!="approved" or row.get("split") not in MINIMUM:continue
            if row.get("review_tier") not in ("trained_reviewer","qualified_specialist"):
                failures.append("Missing qualified review tier for "+row["observation_id"])
            if (row["split"]=="test" or row["scientific_name"] in HAZARDS or row["kind"]=="fungus_or_lichen") and row.get("review_tier")!="qualified_specialist":
                failures.append("Specialist review required for "+row["observation_id"])
            if row["kind"]=="non_target" and row["canonical_id"]=="nonliving_object":objects[row["split"]]+=1
            approved.append((manifest,row))
    for kind in ("unknown","non_target"):
        for split,n in NEGATIVE_MINIMUM.items():
            if report["negative_counts"][kind][split]<n:failures.append(f"{kind} {split}: need {n} approved")
    for split,n in OBJECT_MINIMUM.items():
        if objects[split]<n:failures.append(f"everyday objects {split}: need {n} approved")
    decision={"ready_for_gf003":False,"target_species":report["target_taxa"],
        "ready_species":report["ready_taxa"],"approved_training_inputs":len(approved),"approved_object_counts":dict(objects),
        "blocking_reasons":failures,"authority":"Explicit individual botanical and rights signoffs in supplied manifests; automated validation is not independent expert review.",
        "production_recognition_approved":False,
        "pilot_exclusions_sha256":hashlib.sha256(excluded.read_bytes()).hexdigest(),
        "pilot_exclusion_report_sha256":hashlib.sha256(exclusion_report.read_bytes()).hexdigest()}
    (out/"handoff.json").write_text(json.dumps(decision,indent=2)+"\n")
    if failures:print(json.dumps(decision,indent=2))
    if failures:raise SystemExit("GF-002 not ready: see handoff.json")
    # Copy only validated training/calibration/test assets; never mutate original source batches.
    (out/"images").mkdir()
    output=[]
    for manifest,row in sorted(approved,key=lambda x:(x[1]["split"],x[1]["canonical_id"],x[1]["sha256"])):
        src=(manifest.parent/row["path"]).resolve()
        dest=out/"images"/(row["sha256"]+src.suffix.lower())
        shutil.copyfile(src,dest)
        if hashlib.sha256(dest.read_bytes()).hexdigest()!=row["sha256"]:raise ValueError("export copy hash mismatch")
        output.append(dict(row,path=str(dest.relative_to(out))))
    write(out/"training.csv",output,FIELDS)
    from train_botanical_models import read_manifest
    if len(read_manifest(out/"training.csv"))!=len(output):raise ValueError("GF-003 loader count mismatch")
    for split in MINIMUM:
        write(out/(split+".csv"),[r for r in output if r["split"]==split],FIELDS)
    write(out/"open_set.csv",[r for r in output if r["kind"] in ("unknown","non_target")],FIELDS)
    decision["ready_for_gf003"]=True
    (out/"handoff.json").write_text(json.dumps(decision,indent=2)+"\n")
    hashes={str(p.relative_to(out)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((out/"images").iterdir())}
    for p in sorted(out.glob("*.csv")):hashes[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
    hashes["handoff.json"]=hashlib.sha256((out/"handoff.json").read_bytes()).hexdigest()
    (out/"SHA256SUMS").write_text("".join(f"{v}  {k}\n" for k,v in sorted(hashes.items())))
    (out/"NOTICE.txt").write_text("GF-003 research training inputs only. Individual attribution and license links are recorded in training.csv. No production recognition approval. Do not ship raw photos in Android assets.\n")
if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--taxonomy",type=pathlib.Path,required=True);p.add_argument("--manifest",type=pathlib.Path,action="append",required=True)
    p.add_argument("--excluded",type=pathlib.Path,required=True);p.add_argument("--exclusion-report",type=pathlib.Path,required=True)
    p.add_argument("--tranche",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();export(a.taxonomy,a.manifest,a.excluded,a.exclusion_report,a.tranche,a.out)
