#!/usr/bin/env python3
"""Supplement weak-label object negatives with explicitly CC0 physical-object collection photos.
Museum studio images are not representative of everyday phone photos; review before any use."""
import argparse,hashlib,json,pathlib,re,sys,time,urllib.parse
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import get,inspect,read_csv,write_csv
from gf002_collect_objects import FIELDS
from collect_training_candidates import split_for
BASE="https://collectionapi.metmuseum.org/public/collection"
QUERIES=("cup","bowl","plate","spoon","fork","chair","key","comb","shoe","bottle","vase","clock","lamp","basket","box","scissors")
TARGET={"train":60,"calibration":20,"test":20}
def api(path):
    return json.loads(get(BASE+path,4_000_000,{"collectionapi.metmuseum.org"}))
def run(prior,pilot,out):
    out.mkdir(parents=True,exist_ok=False);(out/"images").mkdir()
    old=read_csv(prior)+read_csv(pilot)
    digests={r["sha256"] for r in old};ids={r["observation_id"] for r in old}
    signatures=[int(r["dhash"],16) for r in old if re.fullmatch(r"[0-9a-f]{16}",r.get("dhash",""))]
    counts=Counter();cats=Counter();rows=[];errors=[]
    # Group by museum department and maker, not randomized image IDs. Distinct accessions alone do not establish specimen independence.
    groups={}
    for term in QUERIES:
        if all(counts[s]>=n for s,n in TARGET.items()):break
        try:
            data=api("/v1/search?"+urllib.parse.urlencode({"q":term,"hasImages":"true","title":"true"}))
            candidates=data.get("objectIDs") or []
        except (OSError,ValueError,KeyError) as exc:errors.append({"term":term,"error":str(exc)});continue
        for object_id in candidates[:100]:
            if cats[term]>=12 or all(counts[s]>=n for s,n in TARGET.items()):break
            oid="met:"+str(object_id)
            if oid in ids:continue
            try:
                item=api("/v1/objects/"+str(object_id));time.sleep(.25)
                if item.get("isPublicDomain") is not True:continue
                title=item.get("title","");name=item.get("objectName","");department=item.get("department","")
                # Conservative filter: actual physical object classification, not images depicting one.
                if not re.search(r"\b"+re.escape(term)+r"s?\b",name,re.I) or not department:continue
                url=item.get("primaryImageSmall","");source=item.get("objectURL","")
                if urllib.parse.urlsplit(url).hostname!="images.metmuseum.org" or not source.startswith("https://www.metmuseum.org/"):continue
                maker=item.get("artistDisplayName","").strip() or item.get("culture","").strip() or "unknown"
                group=hashlib.sha256(("met:"+department+"|"+maker.casefold()).encode()).hexdigest()[:24]
                split=split_for(group)
                if counts[split]>=TARGET[split] or groups.get(group,0)>=3:continue
                raw=get(url,4_000_000,{"images.metmuseum.org"})
                digest=hashlib.sha256(raw).hexdigest()
                if digest in digests:continue
                w,h,sig,ext=inspect(raw)
                if any((sig^p).bit_count()<=5 for p in signatures):continue
                path="images/"+digest+"."+ext;(out/path).write_bytes(raw)
                rows.append(dict(observation_id=oid,photo_id=oid,observer_group=group,path=path,sha256=digest,dhash=f"{sig:016x}",
                    scientific_name="not_applicable",canonical_id="nonliving_object",kind="non_target",split=split,
                    license="CC0-1.0",license_url="https://creativecommons.org/publicdomain/zero/1.0/",
                    attribution="The Metropolitan Museum of Art, "+title+"; "+str(item.get("creditLine","")),
                    source=source,photo_source=source,photo_url=url,review="pending",width=w,height=h,
                    object_category=term,quality_notes="Museum studio photograph candidate; verify actual object, absence of botanical subject and specimen grouping. Studio-domain bias."))
                ids.add(oid);digests.add(digest);signatures.append(sig);counts[split]+=1;cats[term]+=1;groups[group]=groups.get(group,0)+1
            except (OSError,ValueError,KeyError) as exc:errors.append({"object_id":object_id,"error":str(exc)})
            time.sleep(.25)
    write_csv(out/"review.csv",rows,FIELDS)
    report={"actual_pending_object_photos":len(rows),"approved":0,"by_split":dict(counts),"by_category":dict(cats),
        "source_policy":"https://www.metmuseum.org/hubs/open-access","shortfalls":{s:max(0,n-counts[s]) for s,n in TARGET.items()},
        "errors":errors,"note":"Studio collection images supplement, not replace, real-world independent negatives. All pending visual and rights review."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
    if not rows:raise SystemExit("no eligible actual images")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--prior",type=pathlib.Path,required=True);p.add_argument("--pilot",type=pathlib.Path,required=True)
    p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();run(a.prior,a.pilot,a.out)
