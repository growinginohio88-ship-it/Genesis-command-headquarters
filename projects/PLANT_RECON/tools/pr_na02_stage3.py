#!/usr/bin/env python3
"""PR-NA-02 stage 3: classify, de-duplicate, propose splits, report coverage.
Inputs are the candidate JSONL (pr_na02_commons_intake) and the verification
report JSONL (pr_na02_verify_originals). Output NEVER approves an image: every
row keeps training_approved=false. Splits are proposals for the reviewer.
Quarantine reasons are recorded, nothing is silently dropped.
"""
import argparse, collections, csv, hashlib, json, re
from pathlib import Path

HERBARIUM=re.compile(r"herbari|\bspecimen|type specimen|pressed|isotype|holotype|syntype|lectotype|\bsheet\b|\bJSTOR\b|\bBM\d|\bMO-\d",re.I)
NOT_PLANT=re.compile(r"\bdrawing|illustration|\bmap\b|diagram|painting|herbal\b|engraving|lithograph|postage|stamp|\bseeds? packet|\bmicrograph|\bSEM\b|logo|\bflag\b|\bcoat of arms",re.I)
ORGANS={"flower":r"flower|bloom|inflorescence|blossom","leaf":r"\bleaf|\bleaves|foliage|needle|frond",
        "fruit":r"fruit|berry|berries|\bcone|\bseed|acorn|pod|capsule","bark":r"\bbark|trunk",
        "stem":r"\bstem|twig|\bbranch|shoot","whole_plant":r"habit|whole plant|\btree\b|\bshrub\b|\bplant\b|in situ|habitat",
        "fungal_fruiting_body":r"mushroom|fruiting body|basidiocarp|\bcap\b|gills","lichen_thallus":r"lichen|thallus"}
NEAR_DUP_BITS=6
TARGET={"train":50,"calibration":10,"test":10}

def categories(evidence):
    return [c.get("title","") for c in evidence.get("categories",[])]
def classify(row):
    ev=row.get("evidence",{})
    text=" ".join([ev.get("title",""),str(ev.get("dataset_title","")),str(row.get("specimen_hint","")),*categories(ev),
        str(ev.get("imageinfo",[{}])[0].get("extmetadata",{}).get("ImageDescription",{}).get("value",""))])
    if NOT_PLANT.search(text): specimen="not_a_photo_of_organism"
    elif str(row.get("specimen_hint","")).upper() in {"PRESERVED_SPECIMEN","FOSSIL_SPECIMEN"} or HERBARIUM.search(text): specimen="herbarium"
    else: specimen="live_unconfirmed"   # category text cannot prove a live plant
    organs=sorted(k for k,p in ORGANS.items() if re.search(p,text,re.I)) or ["unlabelled"]
    return specimen,organs
def hamming(a,b): return bin(int(a,16)^int(b,16)).count("1")

def run(candidates,verified,out_dir,seed):
    cands={}
    for line in candidates.read_text(encoding="utf-8").splitlines():
        r=json.loads(line); cands[r["photo_id"]]=r
    rows=[]; quarantine=[]
    for line in verified.read_text(encoding="utf-8").splitlines():
        v=json.loads(line); c=cands.get(v["photo_id"])
        if not c: quarantine.append({"photo_id":v["photo_id"],"reason":"no candidate metadata"}); continue
        if v.get("status")!="original_verified_pending_review":
            quarantine.append({"photo_id":v["photo_id"],"reason":"hold: "+str(v.get("reason"))}); continue
        specimen,organs=classify(c)
        rows.append({**{k:c[k] for k in ("photo_id","scientific_name","license","attribution","observer_candidate","source")},
                     "sha256":v["sha256"],"dhash":v["dhash"],"specimen_type":specimen,"organs":"|".join(organs)})
    # exact + near duplicates: keep first by sha order, quarantine the rest
    rows.sort(key=lambda r:r["sha256"]); kept=[]; herbarium=[]
    for r in rows:
        if r["specimen_type"]=="herbarium":
            herbarium.append(r); continue   # separate domain: own manifest, never mixed with live photos
        if r["specimen_type"]!="live_unconfirmed":
            quarantine.append({"photo_id":r["photo_id"],"reason":r["specimen_type"]}); continue
        dup=next((k for k in kept if k["scientific_name"]==r["scientific_name"] and (k["sha256"]==r["sha256"] or hamming(k["dhash"],r["dhash"])<=NEAR_DUP_BITS)),None)
        if dup: quarantine.append({"photo_id":r["photo_id"],"reason":"duplicate_of "+dup["photo_id"]}); continue
        kept.append(r)
    # Group by photographer: one author never spans partitions (leak guard).
    by_sp=collections.defaultdict(lambda:collections.defaultdict(list))
    for r in kept: by_sp[r["scientific_name"]][r["observer_candidate"].strip().casefold()].append(r)
    for sp,groups in by_sp.items():
        order=sorted(groups,key=lambda g:hashlib.sha256(f"{seed}|{sp}|{g}".encode()).hexdigest())
        total=sum(len(groups[g]) for g in order); n=0
        for g in order:
            frac=n/total
            split="train" if frac<.7 else "calibration" if frac<.85 else "test"
            for r in groups[g]: r["proposed_split"]=split
            n+=len(groups[g])
    out_dir.mkdir(parents=True,exist_ok=True)
    fields=["photo_id","scientific_name","license","attribution","observer_candidate","source","sha256","dhash","specimen_type","organs","proposed_split"]
    with (out_dir/"proposed_manifest.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields+["training_approved"]); w.writeheader()
        for r in kept: w.writerow({**r,"training_approved":"false"})
    with (out_dir/"herbarium_manifest.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields[:-1]+["training_approved"]); w.writeheader()
        for r in herbarium: w.writerow({**{k:r[k] for k in fields[:-1]},"training_approved":"false"})
    (out_dir/"quarantine.json").write_text(json.dumps(quarantine,indent=1))
    cov=[]
    for sp,groups in sorted(by_sp.items()):
        cnt=collections.Counter(r["proposed_split"] for g in groups.values() for r in g)
        cov.append({"scientific_name":sp,**{s:cnt.get(s,0) for s in TARGET},"authors":len(groups),
                    "meets_target":all(cnt.get(s,0)>=n for s,n in TARGET.items()),"approved_for_training":0})
    (out_dir/"coverage.json").write_text(json.dumps({"species":cov,"species_meeting_target":sum(c["meets_target"] for c in cov),
        "images_proposed":len(kept),"herbarium_images":len(herbarium),"images_quarantined":len(quarantine),"images_approved":0},indent=1))
    return cov,quarantine

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--candidates",type=Path,required=True); p.add_argument("--verified",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True); p.add_argument("--seed",default="pr-na02-v1")
    a=p.parse_args(); cov,q=run(a.candidates,a.verified,a.out,a.seed)
    print(json.dumps({"species":len(cov),"quarantined":len(q),"approved":0}))