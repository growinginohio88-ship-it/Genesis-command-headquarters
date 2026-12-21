#!/usr/bin/env python3
"""Join R01 actual decisions with record-level rights evidence and accepted exact taxon matches.
Outputs a candidate decision ledger, never an approved training manifest. No specialist waiver."""
import argparse,csv,hashlib,json,pathlib,sys
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import read_csv,write_csv
from gf002_review_tier import HAZARDS,CONFLICTS
IMMUTABLE=("observation_id","photo_id","sha256","source_manifest","scientific_name","split","kind","observer_group","path","source","photo_source","photo_url","license","license_url","attribution")
RIGHTS_KEYS=("observation_id","photo_id","sha256","scientific_name","split","kind","source","photo_source","license","license_url","attribution")
def index_by(rows,key):
    d={}
    for r in rows:
        k=r[key]
        if k in d:raise ValueError("duplicate "+key+" "+k)
        d[k]=r
    return d
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def reconcile(index,ledger,crosswalk,rights,out):
    originals=index_by(read_csv(index),"observation_id");decisions=index_by(read_csv(ledger),"observation_id")
    if set(originals)!=set(decisions):raise ValueError("review ledger does not account for every original")
    taxa=index_by(read_csv(crosswalk),"scientific_name");cw_hash=digest(crosswalk)
    sources={}
    for path in rights:
        evidence_hash=digest(path)
        for r in read_csv(path):
            oid=r["observation_id"]
            if oid in sources:raise ValueError("duplicate rights evidence "+oid)
            if oid not in originals:raise ValueError("rights record outside frozen corpus")
            if any(r.get(k)!=originals[oid].get(k) for k in RIGHTS_KEYS):raise ValueError("rights evidence identity mismatch "+oid)
            sources[oid]=(r,evidence_hash)
    rows=[];counts=Counter()
    for oid,original in originals.items():
        d=decisions[oid]
        if any(d.get(k)!=original.get(k) for k in IMMUTABLE):raise ValueError("review changed immutable evidence "+oid)
        row=dict(d);row["research_reconciliation"]="hold";row["reconciliation_reason"]=""
        name=row["scientific_name"]
        if row["integration_status"]!="ai_visual_pass_rights_taxonomy_pending":
            reason="existing specialist or rejection decision"
        elif row["split"] not in ("train","calibration") or name in HAZARDS|CONFLICTS or row["kind"]=="fungus_or_lichen":
            reason="restricted case; specialist required"
        elif row["kind"]!="plant":
            reason="negative/unknown canonical authority or object source review needed"
        elif row["visual_label_verified"]!="yes" or row["review_tier"]!="ai_assisted":
            reason="missing explicit AI visual pass"
        else:
            tax=taxa.get(name);proof=sources.get(oid)
            if not tax or not (tax["crosswalk_status"]=="exact_candidate" and tax["gbif_status"]=="ACCEPTED"
                and tax["gbif_match_type"]=="EXACT" and tax["gbif_rank"]=="SPECIES" and tax["gbif_name"]==name
                and tax["expected_kingdom"]==tax["gbif_kingdom"]=="Plantae" and tax["gbif_usage_key"].isdigit()):
                reason="canonical taxonomy not exact accepted"
            elif not proof or proof[0].get("rights_status")!="rechecked_eligible_metadata":
                reason="missing or held individual source rights recheck"
            else:
                evidence,eh=proof
                if evidence.get("source_taxon_id")!=tax["inat_taxon_id"] or evidence.get("source_scientific_name")!=name or evidence.get("source_license_url","").rstrip("/")!=row["license_url"].rstrip("/"):
                    reason="current source taxon or rights version mismatch"
                elif evidence.get("source_license_code")!={"CC0-1.0":"cc0","CC-BY-4.0":"cc-by"}.get(row["license"]):
                    reason="source photo license code mismatch"
                else:
                    reason="exact source rights and authority metadata reconciled; actual original bytes and specimen review still required"
                    row.update(research_reconciliation="eligible_for_final_ordinary_review",canonical_id="pr_gbif_"+tax["gbif_usage_key"],
                        taxonomy_evidence_source=tax["gbif_source"],taxonomy_evidence_sha256=cw_hash,
                        rights_evidence_source=evidence["photo_source"],rights_evidence_sha256=eh,
                        version_evidence=evidence["version_evidence"])
        row["reconciliation_reason"]=reason
        # Intentionally never produce approved rows from a metadata join.
        row["review"]="pending" if row.get("integration_status")!="reject" else "rejected"
        counts[row["research_reconciliation"]]+=1;rows.append(row)
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    write_csv(out/"reconciled_decisions.csv",rows,sorted({k for r in rows for k in r}))
    report={"records":len(rows),"record_level_rights_evidence":len(sources),"status":dict(counts),"approved":0,"ready_for_gf003":False,
        "input_index_sha256":digest(index),"review_ledger_sha256":digest(ledger),"crosswalk_sha256":cw_hash,
        "note":"Only ordinary target plant records with verified exact source evidence can reach eligible status. Final approval requires actual original-byte, specimen, rights, review and full coverage gates."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("index","ledger","crosswalk","out"):p.add_argument("--"+k,type=pathlib.Path,required=True)
    p.add_argument("--rights",type=pathlib.Path,action="append",required=True)
    a=p.parse_args();reconcile(a.index,a.ledger,a.crosswalk,a.rights,a.out)
