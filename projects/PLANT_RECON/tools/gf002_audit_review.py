#!/usr/bin/env python3
"""GF-002 review gate. Never approves data; reports only already-reviewed and fully audited rows.
Run locally with the reviewed image corpus, not in Android runtime."""
import argparse,csv,datetime,hashlib,json,pathlib,re
import sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from collections import Counter,defaultdict
SPLITS=("train","calibration","test","reference")
MINIMUM={"train":50,"calibration":10,"test":10}
from gf002_license_policy import LICENSES,require_license
KINDS={"plant","fungus_or_lichen","non_target","unknown"}
TAXON_FIELDS=("canonical_id","scientific_name","rank","parent_id","kingdom","external_id","authority","authority_url","reconciliation_status")
PHOTO_FIELDS=("observation_id","photo_id","observer_group","specimen_group","path","sha256","dhash","scientific_name","canonical_id","kind","split","license","license_url","attribution","source","photo_source","review","reviewer","review_date","rights_approved","visual_label_verified","taxon_verified","license_version_verified","organ","region","habitat","season","difficulty","quality_notes")
def read(path):
    with path.open(newline="",encoding="utf-8") as f:
        return list(csv.DictReader(f))
def write(path,rows,fields):
    with path.open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields,extrasaction="ignore");w.writeheader();w.writerows(rows)
def require(row,fields):
    missing=[k for k in fields if not str(row.get(k,"")).strip()]
    if missing: raise ValueError("missing "+",".join(missing))
def validate_taxa(rows):
    if not rows: raise ValueError("empty taxonomy")
    index={}; external=set(); names=set()
    for row in rows:
        require(row,[k for k in TAXON_FIELDS if k!="parent_id"])
        cid=row["canonical_id"]
        if not re.fullmatch(r"[a-z][a-z0-9_-]{2,95}",cid) or cid in index: raise ValueError("invalid or duplicate canonical id "+cid)
        if row["rank"] not in {"kingdom","phylum","class","order","family","genus","species"}: raise ValueError("invalid rank")
        if row["reconciliation_status"]!="reviewed": raise ValueError("unresolved taxonomy "+cid)
        if row["kingdom"] not in {"Plantae","Fungi","Animalia","Chromista","Protozoa","Bacteria","Archaea"}: raise ValueError("invalid kingdom")
        if not row["authority_url"].startswith("https://"): raise ValueError("missing authority evidence")
        ek=(row["authority"].casefold(),row["external_id"])
        nk=(row["kingdom"],row["rank"],row["scientific_name"].casefold())
        if ek in external or nk in names: raise ValueError("taxonomy collision")
        external.add(ek);names.add(nk);index[cid]=row
    order={r:i for i,r in enumerate(("kingdom","phylum","class","order","family","genus","species"))}
    for cid,row in index.items():
        parent=row.get("parent_id","")
        if row["rank"]=="kingdom":
            if parent: raise ValueError("kingdom cannot have parent")
            continue
        if not parent or parent not in index: raise ValueError("orphan taxon "+cid)
        p=index[parent]
        if p["kingdom"]!=row["kingdom"] or order[p["rank"]]>=order[row["rank"]]: raise ValueError("invalid parent rank or cycle")
        if row["rank"]=="species" and (p["rank"]!="genus" or not row["scientific_name"].startswith(p["scientific_name"]+" ")):
            raise ValueError("species/genus mismatch "+cid)
    return index
def audit(taxa, manifests, excluded, tranche, out):
    index=validate_taxa(read(taxa))
    if out.exists(): raise ValueError("output directory must be new")
    out.mkdir(parents=True)
    selected=[x.strip() for x in tranche.read_text(encoding="utf-8").splitlines() if x.strip()]
    if len(set(selected))!=len(selected) or not selected: raise ValueError("empty or duplicate tranche")
    if any(cid not in index or index[cid]["rank"]!="species" or index[cid]["kingdom"] not in ("Plantae","Fungi") for cid in selected): raise ValueError("unknown target species")
    target=set(selected)
    banned=read(excluded)
    blocked_obs={x["observation_id"] for x in banned}
    blocked_hash={x["sha256"] for x in banned}
    blocked_observers={x["observer_group"] for x in banned if x.get("observer_group")}
    pilot_dhash=[int(x["dhash"],16) for x in banned if re.fullmatch(r"[0-9a-f]{16}",x.get("dhash",""))]
    seen_obs=set();seen_photo=set();seen_hash=set();signatures=[];groups={};counts=Counter();pending=Counter();neg=Counter();approved=[];errors=[]
    for manifest in manifests:
        for row in read(manifest):
            if row.get("review")!="approved":
                pending[row.get("review","missing")]+=1;continue
            try:
                require(row,[k for k in PHOTO_FIELDS if k!="quality_notes"])
                if any(row[k]!="yes" for k in ("rights_approved","visual_label_verified","taxon_verified","license_version_verified")): raise ValueError("review signoffs incomplete")
                if datetime.date.fromisoformat(row["review_date"])>datetime.date.today(): raise ValueError("future review date")
                if row["license"] not in LICENSES or row["split"] not in SPLITS or row["kind"] not in KINDS: raise ValueError("unsupported rights, split or kind")
                require_license(row)
                for k in ("source","photo_source","license_url"):
                    if not row[k].startswith("https://"): raise ValueError("invalid provenance URL")
                oid,pid,digest=row["observation_id"],row["photo_id"],row["sha256"]
                if not re.fullmatch(r"[0-9a-f]{64}",digest) or not re.fullmatch(r"[0-9a-f]{16}",row["dhash"]): raise ValueError("invalid digest")
                if oid in blocked_obs or digest in blocked_hash or row["observer_group"] in blocked_observers: raise ValueError("frozen pilot overlap")
                if oid in seen_obs or pid in seen_photo or digest in seen_hash: raise ValueError("duplicate observation, photo or digest")
                sig=int(row["dhash"],16)
                if any((sig^p).bit_count()<=5 for p in pilot_dhash): raise ValueError("near-duplicate frozen pilot")
                if any((sig^p).bit_count()<=5 for p in signatures): raise ValueError("near-duplicate photo")
                for key in ("observer_group","specimen_group"):
                    group=(key,row[key])
                    if group in groups and groups[group]!=row["split"]: raise ValueError("cross-split "+key)
                cid=row["canonical_id"]
                taxon=index.get(cid)
                if cid=="nonliving_object":
                    if row["kind"]!="non_target" or row["scientific_name"]!="not_applicable": raise ValueError("invalid nonliving object label")
                elif not taxon or taxon["rank"]!="species" or taxon["scientific_name"]!=row["scientific_name"]: raise ValueError("canonical name mismatch")
                if row["kind"] in ("plant","fungus_or_lichen"):
                    expected="Plantae" if row["kind"]=="plant" else "Fungi"
                    if cid not in target or taxon["kingdom"]!=expected: raise ValueError("target membership or kingdom mismatch")
                elif row["kind"]=="unknown" and (cid in target or taxon["kingdom"] not in ("Plantae","Fungi")): raise ValueError("invalid out-of-catalog taxon")
                elif row["kind"]=="non_target" and taxon and taxon["kingdom"] in ("Plantae","Fungi"): raise ValueError("botanical taxon cannot be a non-target")
                photo=(manifest.parent/row["path"]).resolve()
                if not photo.is_relative_to(manifest.parent.resolve()) or not photo.is_file(): raise ValueError("invalid photo path")
                if photo.stat().st_size>4_000_000: raise ValueError("photo too large")
                raw=photo.read_bytes()
                if hashlib.sha256(raw).hexdigest()!=digest: raise ValueError("photo checksum mismatch")
                # Verify actual bytes, not only reviewer-provided digest.
                from PIL import Image
                import io
                with Image.open(io.BytesIO(raw)) as im:
                    im.verify()
                from gf002_stage_review import inspect
                _,_,actual,_=inspect(raw)
                if actual!=sig: raise ValueError("perceptual digest mismatch")
                seen_obs.add(oid);seen_photo.add(pid);seen_hash.add(digest);signatures.append(sig)
                for key in ("observer_group","specimen_group"): groups[(key,row[key])]=row["split"]
                if row["kind"] in ("plant","fungus_or_lichen"): counts[(cid,row["split"])]+=1
                else: neg[(row["kind"],row["split"])]+=1
                approved.append(dict(row,path=str(photo)))
            except (ValueError,OSError,KeyError) as exc:
                errors.append({"observation_id":row.get("observation_id",""),"reason":str(exc)})
    coverage=[];ready=[]
    for cid in sorted(target):
        c={s:counts[(cid,s)] for s in SPLITS}
        gaps={s:max(0,n-c[s]) for s,n in MINIMUM.items()}
        ok=not any(gaps.values())
        if ok:ready.append(cid)
        coverage.append(dict(canonical_id=cid,scientific_name=index[cid]["scientific_name"],**c,
            **{"missing_"+s:v for s,v in gaps.items()},ready=ok))
    report={"target_taxa":len(target),"ready_taxa":len(ready),"approved_images":len(approved),"pending":dict(pending),
        "negative_counts":{k:{s:neg[(k,s)] for s in SPLITS} for k in ("non_target","unknown")},
        "errors":errors,"pilot_near_duplicate_audit_available":bool(pilot_dhash),"pilot_observer_audit_available":bool(blocked_observers),
        "ready_for_gf003":False,"note":"No automatic training authorization; specialist review and all acceptance gates are required."}
    write(out/"coverage.csv",coverage,list(coverage[0]))
    (out/"audit.json").write_text(json.dumps(report,indent=2)+"\n")
    if errors: raise ValueError(f"{len(errors)} approved rows failed audit; see audit.json")
    return report

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--taxonomy",type=pathlib.Path,required=True);p.add_argument("--manifest",type=pathlib.Path,action="append",required=True)
    p.add_argument("--excluded",type=pathlib.Path,required=True);p.add_argument("--tranche",type=pathlib.Path,required=True)
    p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();print(json.dumps(audit(a.taxonomy,a.manifest,a.excluded,a.tranche,a.out),indent=2))
