#!/usr/bin/env python3
"""Generate reproducible taxonomy review files from actual frozen GBIF crosswalk evidence.
Canonical IDs are proposals until reviewer approval; unresolved species are quarantined."""
import argparse,csv,hashlib,json,pathlib,re
from collections import Counter
RANKS=("kingdom","phylum","class","order","family","genus")
def read(p):
    with p.open(newline="",encoding="utf-8") as f:return list(csv.DictReader(f))
def write(p,rows,fields):
    with p.open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields,extrasaction="ignore");w.writeheader();w.writerows(rows)
def provisional_id(rank,kingdom,name):
    return "pr_"+rank+"_"+hashlib.sha256((kingdom+"|"+rank+"|"+name).encode()).hexdigest()[:20]
def run(source,out):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    rows=read(source);taxa={};names=[];cross=[];quarantine=[];keys=set()
    for r in rows:
        name=r["scientific_name"];kingdom=r["gbif_kingdom"]
        if (r["crosswalk_status"]!="exact_candidate" or r["gbif_status"]!="ACCEPTED" or r["gbif_rank"]!="SPECIES"
            or r["gbif_name"]!=name or kingdom!=r["expected_kingdom"] or not r["gbif_usage_key"].isdigit()
            or any(not r.get("gbif_"+rank) for rank in RANKS)):
            quarantine.append(dict(r,reason="unresolved nomenclature or incomplete rank chain"));continue
        key=r["gbif_usage_key"]
        if key in keys:raise ValueError("duplicate GBIF species key")
        keys.add(key)
        parent=""
        chain=[(rank,r["gbif_"+rank]) for rank in RANKS]+[("species",name)]
        for rank,label in chain:
            cid=provisional_id(rank,kingdom,label) if rank!="species" else "pr_gbif_"+key
            candidate=dict(canonical_id=cid,scientific_name=label,rank=rank,parent_id=parent,kingdom=kingdom,
                external_id=key if rank=="species" else cid,authority="GBIF" if rank=="species" else "GBIF hierarchy proposal",
                authority_url=r["gbif_source"],reconciliation_status="pending",reviewer="",review_date="")
            if cid in taxa:
                prior=taxa[cid]
                if any(prior[k]!=candidate[k] for k in ("scientific_name","rank","parent_id","kingdom")):
                    raise ValueError("parent hierarchy collision "+cid)
            else:
                taxa[cid]=candidate
                names.append(dict(canonical_id=cid,name=label,name_type="accepted_candidate",source=r["gbif_source"],review="pending"))
            parent=cid
        cross.append(dict(canonical_id=parent,external_id=r["inat_taxon_id"],external_authority="iNaturalist",
            original_name=name,gbif_usage_key=key,source=r["gbif_source"],status="pending"))
    if not taxa:raise ValueError("no valid candidates")
    write(out/"taxa.csv",list(taxa.values()),list(next(iter(taxa.values()))))
    write(out/"names.csv",names,list(names[0]))
    write(out/"crosswalk.csv",cross,list(cross[0]))
    write(out/"unresolved.csv",quarantine,list(rows[0])+["reason"])
    (out/"tranche-proposed.txt").write_text("".join(r["canonical_id"]+"\n" for r in cross))
    report={"source_sha256":hashlib.sha256(source.read_bytes()).hexdigest(),"species_proposed":len(cross),
        "hierarchy_nodes":len(taxa),"by_rank":dict(Counter(r["rank"] for r in taxa.values())),
        "unresolved":len(quarantine),"reviewed_species":0,
        "note":"GBIF rank-chain identifiers above species are local proposal IDs, not asserted external rank IDs. All nodes pending; unresolved synonyms remain excluded. Canonical sign-off requires authoritative verification."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("crosswalk",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();run(a.crosswalk,a.out)
