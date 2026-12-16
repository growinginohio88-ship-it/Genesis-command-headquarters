#!/usr/bin/env python3
"""GF-002: collect additional rights-attributed candidate observations to fill actual split gaps.
No downloaded images or approved rows here; stage_review must recheck metadata and bytes."""
import argparse,csv,json,pathlib,hashlib,time,urllib.parse
import sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from collections import Counter,defaultdict
from collect_training_candidates import FIELDS,fetch,split_for
from gf002_plan_tranche import choose,read
TARGET={"train":65,"calibration":15,"test":15} # review buffer; approved minima are 50/10/10
def collect(catalog,prior,pilots,out,shard,shards,max_pages,attempted=(),start_page=1,gaps_only=False,page_size=20,oldest=False):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    existing=read(prior)
    excluded=[row for p in pilots for row in read(p)]
    previous=[row for p in attempted for row in read(p)]
    obs_ids={x["observation_id"] for x in existing+excluded+previous}
    photo_ids={x["photo_id"] for x in existing+excluded+previous if x.get("photo_id")}
    counts=Counter((x["scientific_name"],x["split"]) for x in existing if x["review"]=="pending")
    by_species=defaultdict(set)
    for x in existing+previous:
        if x.get("observer_group"):by_species[x["scientific_name"]].add(x["observer_group"])
    blocked_observers={x["observer_group"] for x in excluded if x.get("observer_group")}
    candidates=choose(read(catalog))
    if gaps_only:
        candidates=[x for x in candidates if any(counts[(x["scientific_name"],s)]<n for s,n in {"train":50,"calibration":10,"test":10}.items())]
    candidates=candidates[shard::shards]
    rows=[];gaps=[];failures=[]
    for taxon in candidates:
        name=taxon["scientific_name"];external_id=int(taxon["external_taxon_id"]);group=taxon["group"]
        before={s:counts[(name,s)] for s in TARGET}
        params=dict(taxon_id=external_id,quality_grade="research",rank="species",license="cc0,cc-by",
            photo_license="cc0,cc-by",d2="2026-11-03",created_d2="2026-11-03T23:59:59Z",
            swlat=15,swlng=-168,nelat=72,nelng=-52,per_page=page_size,order_by="id",order="asc" if oldest else "desc")
        try:
            for page in range(start_page,start_page+max_pages):
                if all(counts[(name,s)]>=n for s,n in TARGET.items()):break
                batch=fetch(dict(params,page=page))
                if not batch:break
                for ob in batch:
                    oid=str(ob.get("id") or "");u=(ob.get("user") or {}).get("id");t=ob.get("taxon") or {}
                    if not oid or not u or oid in obs_ids or t.get("id")!=external_id or t.get("rank")!="species" or t.get("name")!=name:continue
                    if ob.get("quality_grade")!="research" or ob.get("license_code") not in ("cc0","cc-by"):continue
                    day=ob.get("observed_on") or "";created=ob.get("created_at") or ""
                    if not day or not created or day>"2026-11-03" or created[:10]>"2026-11-03":continue
                    observer=hashlib.sha256(("inat-observer:"+str(u)).encode()).hexdigest()[:24]
                    if observer in blocked_observers or observer in by_species[name]:continue
                    split=split_for(observer)
                    if counts[(name,split)]>=TARGET[split]:continue
                    for photo in ob.get("photos",[]):
                        pid=str(photo.get("id") or "");license=photo.get("license_code");credit=photo.get("attribution");url=photo.get("url") or ""
                        parts=urllib.parse.urlsplit(url)
                        if not pid or pid in photo_ids or license not in ("cc0","cc-by") or not credit:continue
                        if parts.scheme!="https" or parts.hostname not in ("inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org") or "/square." not in parts.path:continue
                        rows.append(dict(observation_id=oid,observer_group=observer,path="",sha256="",scientific_name=name,
                            kind="fungus_or_lichen" if group in ("lichens","fungi_other") else "plant",split=split,
                            license="CC0-1.0" if license=="cc0" else "CC-BY-4.0",attribution=credit,
                            source="https://www.inaturalist.org/observations/"+oid,review="pending",
                            photo_url=url.replace("/square.","/medium."),photo_id=pid,observed_on=day))
                        obs_ids.add(oid);photo_ids.add(pid);by_species[name].add(observer);counts[(name,split)]+=1;break
                time.sleep(1.1)
                if len(batch)<page_size:break
        except (OSError,ValueError,KeyError) as exc:
            failures.append({"species":name,"error":str(exc)})
        after={s:counts[(name,s)] for s in TARGET}
        gaps.append(dict(scientific_name=name,external_taxon_id=external_id,group=group,
            prior=before,pending_after=after,additional={s:after[s]-before[s] for s in TARGET},
            missing={s:max(0,n-after[s]) for s,n in TARGET.items()}))
        print(name,after,flush=True)
    with (out/"additional-candidates.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(rows)
    report={"shard":shard,"shards":shards,"taxa_attempted":len(candidates),"new_pending_metadata":len(rows),
        "approved":0,"buffer_targets":TARGET,"by_species":gaps,"failures":failures,
        "note":"No image bytes or approved data. Metadata and observer-based split only; full image/specimen/rights audit required."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps({k:v for k,v in report.items() if k!="by_species"}))
    if not rows and not gaps_only:raise SystemExit("no additional observations collected")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("catalog",type=pathlib.Path);p.add_argument("prior",type=pathlib.Path)
    p.add_argument("--pilot",action="append",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    p.add_argument("--shard",type=int,required=True);p.add_argument("--shards",type=int,default=4);p.add_argument("--max-pages",type=int,default=20)
    p.add_argument("--attempted",type=pathlib.Path,action="append",default=[]);p.add_argument("--start-page",type=int,default=1);p.add_argument("--gaps-only",action="store_true");p.add_argument("--page-size",type=int,default=20);p.add_argument("--oldest",action="store_true")
    a=p.parse_args()
    if not 1<=a.shards<=8 or not 0<=a.shard<a.shards or not 1<=a.max_pages<=50 or not 1<=a.start_page<=100 or not 20<=a.page_size<=100:p.error("invalid bounds")
    collect(a.catalog,a.prior,a.pilot,a.out,a.shard,a.shards,a.max_pages,a.attempted,a.start_page,a.gaps_only,a.page_size,a.oldest)
