#!/usr/bin/env python3
"""Apply explicit human decisions to the exact pending review index; preserve immutable source evidence.
This does not grant approval or establish the reviewer's qualifications."""
import argparse,csv,hashlib,json,pathlib,sys
from collections import Counter,defaultdict
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import read_csv,write_csv
from gf002_review_packet import REVIEW_FIELDS
HAZARDS={"Conium maculatum","Cicuta maculata","Daucus carota","Toxicodendron radicans","Amanita phalloides"}
EDITABLE=set(REVIEW_FIELDS)
def apply(root,index,decisions,out):
    originals=read_csv(index);reviewed=read_csv(decisions)
    by_id={r["observation_id"]:r for r in originals}
    if len(by_id)!=len(originals) or len({r["observation_id"] for r in reviewed})!=len(reviewed):raise ValueError("duplicate decision or original ID")
    if set(by_id)!={r["observation_id"] for r in reviewed}:raise ValueError("decisions must account for every original row")
    merged=defaultdict(list);counts=Counter()
    for d in reviewed:
        original=by_id[d["observation_id"]]
        if original["review"]!="pending":raise ValueError("original is not pending")
        if any(d.get(k,"")!=v for k,v in original.items() if k not in EDITABLE):raise ValueError("immutable evidence changed: "+d["observation_id"])
        row=dict(original)
        for k in REVIEW_FIELDS:row[k]=d.get(k,"")
        if row["review"] not in ("pending","approved","rejected"):raise ValueError("invalid decision")
        if row["review"]=="approved":
            required=("reviewer","review_date","canonical_id","specimen_group","organ","region","habitat","season","difficulty","review_tier")
            if any(not row[k].strip() for k in required):raise ValueError("incomplete explicit review")
            if any(row[k]!="yes" for k in ("rights_approved","visual_label_verified","taxon_verified","license_version_verified")):raise ValueError("missing approval signoff")
            if row["review_tier"] not in ("trained_reviewer","qualified_specialist"):raise ValueError("review tier missing")
            if (row["split"]=="test" or row["scientific_name"] in HAZARDS or row["kind"]=="fungus_or_lichen") and row["review_tier"]!="qualified_specialist":raise ValueError("specialist required for test, hazardous or fungal label")
        if row["review"]=="rejected" and not row["quality_notes"].strip():raise ValueError("rejection needs reason")
        p=(root/row["source_manifest"]).resolve()
        if not p.is_relative_to(root.resolve()) or not p.is_file():raise ValueError("invalid source manifest")
        photo=(p.parent/row["path"]).resolve()
        if not photo.is_relative_to(p.parent) or not photo.is_file() or hashlib.sha256(photo.read_bytes()).hexdigest()!=row["sha256"]:raise ValueError("missing or changed original")
        counts[row["review"]]+=1
        merged[p].append(row)
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    # Copy only reviewed approved photos into a separate local export staging folder. Pending/rejected are preserved in the decision audit.
    import shutil
    (out/"images").mkdir()
    approved=[]
    for manifest,rows in merged.items():
        for row in rows:
            if row["review"]!="approved":continue
            src=(manifest.parent/row["path"]).resolve()
            dst=out/"images"/(row["sha256"]+src.suffix.lower())
            shutil.copyfile(src,dst);approved.append(dict(row,path=str(dst.relative_to(out))))
    if approved:write_csv(out/"approved.csv",approved,sorted({k for r in approved for k in r}))
    write_csv(out/"review_audit.csv",[r for rows in merged.values() for r in rows],sorted({k for rows in merged.values() for r in rows for k in r}))
    report={"decisions":dict(counts),"approved_manifest_created":bool(approved),"original_index_sha256":hashlib.sha256(index.read_bytes()).hexdigest(),
        "review_decisions_sha256":hashlib.sha256(decisions.read_bytes()).hexdigest(),
        "note":"Reviewer identity/qualification remains an organizational responsibility. Export still requires taxonomy, coverage and independent leakage validation."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("root","index","decisions","out"):p.add_argument("--"+k,type=pathlib.Path,required=True)
    a=p.parse_args();apply(a.root,a.index,a.decisions,a.out)
