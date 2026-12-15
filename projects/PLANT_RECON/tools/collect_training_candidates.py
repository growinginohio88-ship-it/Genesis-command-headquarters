#!/usr/bin/env python3
"""Collect real, traceable research candidates for human review, never auto-approve training.
Independent observation and observer splits; dates predate locked pilot; no raw photos in app."""
import argparse,csv,hashlib,json,pathlib,time,urllib.parse,urllib.request
from collections import Counter
from datetime import date
FIELDS=["observation_id","observer_group","path","sha256","scientific_name","kind","split","license","attribution","source","review","photo_url","photo_id","observed_on"]
def fetch(params):
    url="https://api.inaturalist.org/v1/observations?"+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={"User-Agent":"PlantRecon-training-review/0.1"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=45) as res: raw=res.read(8_000_001)
            if len(raw)>8_000_000: raise ValueError("response too large")
            return json.loads(raw)["results"]
        except OSError:
            if attempt==2: raise
            time.sleep(2**attempt)
def split_for(observer):
    n=int(hashlib.sha256(("plant-recon-gf002:"+observer).encode()).hexdigest()[:8],16)%100
    return "train" if n<70 else "calibration" if n<85 else "test"
def main():
    p=argparse.ArgumentParser();p.add_argument("catalog",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True)
    p.add_argument("--per-group",type=int,default=3);p.add_argument("--per-species",type=int,default=40)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    if not 1<=a.per_group<=10 or not 1<=a.per_species<=100: raise ValueError("review batch too large")
    groups=Counter();chosen=[]
    with a.catalog.open(newline="",encoding="utf-8") as f:
        for row in csv.DictReader(f):
            group=row["group"]
            if groups[group]>=a.per_group:continue
            groups[group]+=1;chosen.append(row)
    rows=[];obs_ids=set();photo_ids=set();counts={}
    for candidate in chosen:
        name=candidate["scientific_name"];group=candidate["group"];ext=int(candidate["external_taxon_id"])
        params=dict(taxon_id=ext,quality_grade="research",rank="species",license="cc0,cc-by",photo_license="cc0,cc-by",
            d2="2026-11-03",created_d2="2026-11-03T23:59:59Z",swlat=15,swlng=-168,nelat=72,nelng=-52,
            per_page=20,order_by="id",order="desc")
        def observations():
            # Bound response size and fetch further pages only if needed.
            for page in range(1,11):
                batch=fetch(dict(params,page=page))
                if not batch: break
                yield from batch
                if len(batch)<params["per_page"]: break
                time.sleep(1)
        observed=observations()
        per=Counter();observers=set()
        for ob in observed:
            if sum(per.values())>=a.per_species:break
            user=(ob.get("user") or {}).get("id");oid=ob.get("id")
            if not user or not oid or oid in obs_ids or user in observers:continue
            if (ob.get("taxon") or {}).get("id")!=ext or ob.get("quality_grade")!="research" or ob.get("license_code") not in ("cc0","cc-by"):continue
            day=ob.get("observed_on") or "";created=ob.get("created_at") or ""
            if not day or not created or day>"2026-11-03" or created[:10]>"2026-11-03":continue
            for photo in ob.get("photos",[]):
                pid=photo.get("id");lic=photo.get("license_code");url=photo.get("url") or ""
                if not pid or pid in photo_ids or lic not in ("cc0","cc-by") or not photo.get("attribution"):continue
                parts=urllib.parse.urlparse(url)
                if parts.scheme!="https" or parts.hostname not in ("inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org","www.inaturalist.org") or "/square." not in url:continue
                observer=hashlib.sha256(("inat-observer:"+str(user)).encode()).hexdigest()[:24]
                split=split_for(observer)
                rows.append(dict(observation_id=str(oid),observer_group=observer,path="",sha256="",scientific_name=name,
                    kind="fungus_or_lichen" if group.startswith("fungi") or group=="lichens" else "plant",split=split,
                    license="CC0-1.0" if lic=="cc0" else "CC-BY-4.0",attribution=photo["attribution"],
                    source=f"https://www.inaturalist.org/observations/{oid}",review="pending",
                    photo_url=url.replace("/square.","/medium."),photo_id=str(pid),observed_on=day))
                per[split]+=1;obs_ids.add(oid);photo_ids.add(pid);observers.add(user);break
        counts[name]=dict(per);time.sleep(1)
    if not rows:raise SystemExit("no eligible review candidates")
    with (a.out/"training-review.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(rows)
    report={"retrieved":date.today().isoformat(),"candidate_species":len(chosen),"candidate_photos":len(rows),
        "approved_photos":0,"by_species":counts,"warning":"Photo links and license metadata only; independent visual/rights review and image hash required. Observer grouping prevents cross-split observer leakage. Do not train pending entries."}
    (a.out/"training-review-report.json").write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
if __name__=="__main__":main()
