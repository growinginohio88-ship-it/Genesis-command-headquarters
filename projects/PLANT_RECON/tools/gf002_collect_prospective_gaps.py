#!/usr/bin/env python3
"""Prospective development-only coverage extension. Never changes frozen evaluation.
New observation dates are explicitly outside the old research freeze. No approval."""
import collections,csv,datetime,hashlib,json,pathlib,re,sys,time,urllib.parse,urllib.error
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import get,inspect,read_csv,write_csv
from collect_training_candidates import split_for
TARGETS={"Ferocactus wislizeni":(162935,24,4),"Parthenocissus quinquefolia":(50278,4,2),"Porella navicularis":(55255,9,3),"Prunella vulgaris":(52764,4,2),"Yucca elata":(170387,26,6)}
def run(frozen,pilots,out):
    old=[r for p in [frozen,*pilots] for r in read_csv(p)]
    assert len(old)>=9208
    groups={r.get("observer_group") for r in old};ids={r.get("observation_id") for r in old};photos={r.get("photo_id") for r in old}
    hashes={r["sha256"] for r in old};sigs=[int(r["dhash"],16) for r in old if re.fullmatch(r"[0-9a-f]{16}",r.get("dhash",""))]
    out.mkdir();(out/"images").mkdir()
    rows=[];holds=[];counts=collections.Counter();stop=False
    for name,(tid,train,cal) in TARGETS.items():
        if stop:break
        targets={"train":train,"calibration":cal}
        for page in range(1,9):
            if all(counts[name,s]>=n for s,n in targets.items()) or stop:break
            args=dict(taxon_id=tid,quality_grade="research",rank="species",license="cc0,cc-by",photo_license="cc0,cc-by",d1="2026-11-04",created_d1="2026-11-04",swlat=15,swlng=-168,nelat=72,nelng=-52,per_page=100,page=page,order_by="id",order="desc")
            try:data=json.loads(get("https://api.inaturalist.org/v1/observations?"+urllib.parse.urlencode(args),12_000_000,{"api.inaturalist.org"}))
            except urllib.error.HTTPError as e:
                holds.append({"taxon":name,"reason":"HTTP "+str(e.code)})
                if e.code==429:stop=True
                break
            except (ValueError,OSError,KeyError) as e:holds.append({"taxon":name,"reason":str(e)});break
            batch=data.get("results",[])
            for ob in batch:
                if stop or all(counts[name,s]>=n for s,n in targets.items()):break
                try:
                    oid=str(ob["id"]);u=ob["user"]["id"];t=ob["taxon"]
                    if oid in ids or t["id"]!=tid or t["name"]!=name or t["rank"]!="species" or ob["quality_grade"]!="research" or ob["license_code"] not in ("cc0","cc-by"):continue
                    if not ob.get("observed_on") or ob["observed_on"]<"2026-11-04" or ob.get("created_at","")[:10]<"2026-11-04":continue
                    group=hashlib.sha256(("inat-observer:"+str(u)).encode()).hexdigest()[:24];split=split_for(group)
                    if group in groups or split not in targets or counts[name,split]>=targets[split]:continue
                    for p in ob.get("photos",[]):
                        pid=str(p.get("id",""));lic=p.get("license_code");credit=p.get("attribution");url=p.get("url","")
                        if not pid or pid in photos or lic not in ("cc0","cc-by") or not credit:continue
                        h=urllib.parse.urlsplit(url).hostname
                        if h not in {"inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org"} or "/square." not in url:continue
                        url=url.replace("/square.","/medium.");raw=get(url,4_000_000,{h});sha=hashlib.sha256(raw).hexdigest()
                        if sha in hashes:continue
                        w,ht,sig,ext=inspect(raw)
                        if any((sig^x).bit_count()<=8 for x in sigs):continue
                        rel="images/"+sha+"."+ext;(out/rel).write_bytes(raw)
                        rows.append(dict(scientific_name=name,source_taxon_id=tid,observation_id=oid,photo_id=pid,observer_group=group,specimen_group="observer_proxy:"+group,split=split,partition="prospective_development_extension",observed_on=ob["observed_on"],source="https://www.inaturalist.org/observations/"+oid,photo_source="https://www.inaturalist.org/photos/"+pid,photo_url=url,attribution=credit,photo_license_code=lic,observation_license_code=ob["license_code"],license_url="https://creativecommons.org/"+("publicdomain/zero/1.0/" if lic=="cc0" else "licenses/by/4.0/"),license_version_status="platform_mapping_pending_individual_review",sha256=sha,dhash=f"{sig:016x}",path=rel,width=w,height=ht,visual_status="pending",rights_status="source_metadata_pending_independent_review",production_approved="no",training_allowed="no",test_allowed="no"))
                        ids.add(oid);groups.add(group);photos.add(pid);hashes.add(sha);sigs.append(sig);counts[name,split]+=1;break
                except urllib.error.HTTPError as e:
                    holds.append({"taxon":name,"reason":"HTTP "+str(e.code)})
                    if e.code==429:stop=True
                except (ValueError,OSError,KeyError,TypeError) as e:holds.append({"taxon":name,"reason":str(e)})
            time.sleep(1.1)
            if len(batch)<100:break
    if rows:write_csv(out/"manifest.csv",rows,list(rows[0]))
    if holds:write_csv(out/"holds.csv",holds,["taxon","reason"])
    report={"actual_new_development_photos":len(rows),"counts":{name:{s:counts[name,s] for s in ("train","calibration")} for name in TARGETS},"production_approvals":0,"frozen_test_unchanged":True,"notes":"Prospective extension outside frozen date window. All visual and rights decisions pending; no training or evaluation authorized."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report))
if __name__=="__main__":run(pathlib.Path(sys.argv[1]),[pathlib.Path(x) for x in sys.argv[3:]],pathlib.Path(sys.argv[2]))
