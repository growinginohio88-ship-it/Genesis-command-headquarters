#!/usr/bin/env python3
"""Reconstruct frozen pilot exclusion fingerprints and verify the actual pending corpus.
No rights or botanical approval is implied. Missing source evidence fails closed."""
import argparse,csv,hashlib,json,pathlib,sys,time,urllib.parse
from collections import Counter,defaultdict
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import get,refresh,inspect,read_csv,write_csv
HOSTS={"inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org","upload.wikimedia.org"}
def recover(pilots):
    unique={}
    for pilot in pilots:
        for row in read_csv(pilot):
            key=(row["observation_id"],row["photo_id"],row["sha256"])
            unique[key]=row
    rows=list(unique.values());observers={};failures=[]
    ids=sorted({r["observation_id"] for r in rows if r["observation_id"].isdigit()})
    for start in range(0,len(ids),10):
        batch=ids[start:start+10]
        try:
            meta=refresh(batch)
            for oid in batch:
                user=(meta.get(oid,{}).get("user") or {}).get("id")
                if not user:failures.append({"observation_id":oid,"reason":"observer unavailable"})
                else:observers[oid]=hashlib.sha256(("inat-observer:"+str(user)).encode()).hexdigest()[:24]
        except (ValueError,OSError,KeyError) as exc:
            failures.extend({"observation_id":oid,"reason":str(exc)} for oid in batch)
        time.sleep(.5)
    result=[]
    for row in rows:
        oid=row["observation_id"];url=row["photo_url"];digest=row["sha256"]
        try:
            parts=urllib.parse.urlsplit(url)
            if parts.scheme!="https" or parts.hostname not in HOSTS:raise ValueError("unapproved source URL")
            raw=get(url,4_000_000,HOSTS)
            if hashlib.sha256(raw).hexdigest()!=digest:raise ValueError("pilot photo bytes changed")
            # Stage inspect enforces dimensions; pilot images can be small. Compute fingerprint
            # directly from validated original bytes without changing size requirements for intake.
            import io
            from PIL import Image,ImageOps
            with Image.open(io.BytesIO(raw)) as im:
                im.verify()
            with Image.open(io.BytesIO(raw)) as im:
                px=list(ImageOps.exif_transpose(im).convert("L").resize((9,8)).getdata())
            sig=0
            for y in range(8):
                for x in range(8):sig=(sig<<1)|int(px[y*9+x]>px[y*9+x+1])
            result.append(dict(observation_id=oid,photo_id=row["photo_id"],sha256=digest,dhash=f"{sig:016x}",
                observer_group=observers.get(oid,""),source=row["source"]))
        except (ValueError,OSError,KeyError) as exc:failures.append({"observation_id":oid,"reason":str(exc)})
        time.sleep(.25)
    return result,failures,len(rows)
def audit(manifest,excluded,out,failures,expected):
    rows=read_csv(manifest)
    if not rows:raise ValueError("empty intake corpus")
    excluded_obs={r["observation_id"] for r in excluded}
    excluded_photo={r["photo_id"] for r in excluded}
    excluded_hash={r["sha256"] for r in excluded}
    excluded_users={r["observer_group"] for r in excluded if r["observer_group"]}
    excluded_sig=[int(r["dhash"],16) for r in excluded]
    seen_obs=set();seen_photo=set();seen_hash=set();seen_sig=[];group_splits={};issues=[];kept=[]
    for row in rows:
        reasons=[]
        try:
            oid,pid,digest=row["observation_id"],row["photo_id"],row["sha256"]
            if row["review"]!="pending":raise ValueError("unexpected approval in pending corpus")
            if oid in excluded_obs or pid in excluded_photo or digest in excluded_hash:reasons.append("exact pilot overlap")
            if row["observer_group"] in excluded_users:reasons.append("pilot observer overlap")
            if oid in seen_obs or pid in seen_photo or digest in seen_hash:reasons.append("exact intake duplicate")
            photo=(manifest.parent/row["path"]).resolve()
            if not photo.is_relative_to(manifest.parent.resolve()) or not photo.is_file() or photo.stat().st_size>4_000_000:raise ValueError("invalid image path or size")
            raw=photo.read_bytes()
            if hashlib.sha256(raw).hexdigest()!=digest:raise ValueError("intake image checksum mismatch")
            w,h,sig,_=inspect(raw)
            if f"{sig:016x}"!=row["dhash"] or (w,h)!=(int(row["width"]),int(row["height"])):raise ValueError("intake image metadata mismatch")
            if any((sig^p).bit_count()<=5 for p in excluded_sig):reasons.append("possible near-duplicate pilot image")
            if any((sig^p).bit_count()<=5 for p in seen_sig):reasons.append("possible near-duplicate intake image")
            observer=row["observer_group"];split=row["split"]
            if observer in group_splits and group_splits[observer]!=split:reasons.append("cross-split observer")
            if not reasons:
                seen_obs.add(oid);seen_photo.add(pid);seen_hash.add(digest);seen_sig.append(sig);group_splits[observer]=split
        except (ValueError,OSError,KeyError) as exc:reasons.append(str(exc))
        if reasons:issues.append(dict(observation_id=row.get("observation_id",""),scientific_name=row.get("scientific_name",""),reason="; ".join(reasons)))
        else:kept.append(row)
    fields=list(rows[0])
    write_csv(out/"pending_after_audit.csv",kept,fields)
    write_csv(out/"quarantine.csv",issues,["observation_id","scientific_name","reason"])
    report={"input_photos":len(rows),"pilot_expected":expected,"pilot_fingerprints_recovered":len(excluded),
        "pilot_recovery_failures":failures,"pending_after_audit":len(kept),"quarantined":len(issues),
        "species_remaining":len({r["scientific_name"] for r in kept}),"by_split":dict(Counter(r["split"] for r in kept)),
        "by_reason":dict(Counter(r["reason"] for r in issues)),"approved":0,
        "exclusion_audit_complete":not failures and expected==len(excluded),
        "note":"A complete exclusion audit is necessary but not sufficient. Independent specimen, expert identification and rights review remain required."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
    if failures or expected!=len(excluded):raise SystemExit("pilot exclusion recovery incomplete; no training authorization")
def main():
    p=argparse.ArgumentParser();p.add_argument("manifest",type=pathlib.Path)
    p.add_argument("--pilot",type=pathlib.Path,action="append",required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args()
    if a.out.exists():raise ValueError("output must be new")
    a.out.mkdir(parents=True)
    rows,failures,n=recover(a.pilot)
    write_csv(a.out/"pilot_exclusions.csv",rows,["observation_id","photo_id","sha256","dhash","observer_group","source"])
    audit(a.manifest,rows,a.out,failures,n)
if __name__=="__main__":main()
