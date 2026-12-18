#!/usr/bin/env python3
"""Bounded collection from Gapminder's documented Dollar Street API.
Development-only, no automatic label, license, training or production approvals.
Never retain household income, addresses, names, or other household metadata.
Do not use this to circumvent another provider's rate limits."""
import argparse, collections, csv, hashlib, json, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import inspect, read_csv, write_csv
API="https://api.dollarstreet.org/v1/search/families"
POLICY="https://www.gapminder.org/dollar-street/about"
DOC="https://observablehq.com/@gapminder/dollar-street-api-demo"
LICENSE="https://creativecommons.org/licenses/by/4.0/"
TOPICS=("everyday-shoes","toothbrushes","chairs","cups","plates","stoves","refrigerators","washing-machines","beds","floors","door-locks","toilets","bicycles","mobile-phones","computers","spoons")
MAX_IMAGES=100
MAX_BYTES=12_000_000
UA="PlantRecon-GF002/1.2 (bounded research; https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)"
def allowed(url, source=False):
    p=urllib.parse.urlsplit(url)
    if p.scheme!="https" or not p.hostname or p.username or p.password:return False
    h=p.hostname.lower()
    if source:return h in {"api.dollarstreet.org","www.gapminder.org","gapminder.org"}
    return (h=="dollarstreet.org" or h.endswith(".dollarstreet.org") or h=="gapminder.org" or h.endswith(".gapminder.org")
        or h in {"s3.amazonaws.com","s3.eu-west-1.amazonaws.com","s3-eu-west-1.amazonaws.com"} and "dollarstreet" in p.path.lower()
        or h.endswith(".amazonaws.com") and "dollarstreet" in h)
def download(url,limit,source=False):
    if not allowed(url,source):raise ValueError("unapproved source host")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA,"Authorization":""} if source else {"User-Agent":UA}),timeout=25) as r:
        if not allowed(r.geturl(),source):raise ValueError("unapproved redirect")
        data=r.read(limit+1)
    if len(data)>limit:raise ValueError("response too large")
    return data
def identifier(m):
    for k in ("id","_id","mediaId","media_id"):
        v=m.get(k)
        if isinstance(v,str) and re.fullmatch(r"[A-Za-z0-9_-]{8,100}",v):return v
    raise ValueError("source image ID absent")
def photographer(m):
    for k in ("photographer","photographers","credit","attribution","photographerName","photographer_name","credits","author"):
        v=m.get(k)
        if isinstance(v,dict):v=v.get("name") or v.get("fullName") or v.get("displayName")
        if isinstance(v,list):v=", ".join(str(a.get("name","") if isinstance(a,dict) else a) for a in v)
        if isinstance(v,str) and 2<=len(v.strip())<=300:return v.strip()
    return ""
def collect(frozen,pilots,out):
    out.mkdir(parents=True,exist_ok=False);(out/"images").mkdir()
    old=[r for p in [frozen,*pilots] for r in read_csv(p)]
    if len(old)<9107:raise ValueError("exclusion corpus missing")
    hashes={r["sha256"] for r in old};sigs=[int(r["dhash"],16) for r in old if re.fullmatch(r"[0-9a-f]{16}",r.get("dhash",""))]
    ids=set();homes=set();rows=[];holds=[];schema={};stop=False
    for topic in TOPICS:
        if stop or len(rows)>=MAX_IMAGES:break
        query=urllib.parse.urlencode(dict(lng="en",cols=6,p=0,pageSize=18,topic=topic,media="photo",featuredOnly="false",countries=""))
        try:
            data=json.loads(download(API+"?"+query,4_000_000,True))
            hits=data.get("hits",{})
            batch=hits.get("6",[]) if isinstance(hits,dict) else hits[6] if isinstance(hits,list) and len(hits)>6 else []
            if not isinstance(batch,list):raise ValueError("unexpected response schema")
            schema[topic]={"records":len(batch),"field_names":sorted(batch[0]) if batch and isinstance(batch[0],dict) else []}
        except urllib.error.HTTPError as e:
            holds.append({"topic":topic,"reason":"HTTP "+str(e.code)})
            if e.code==429:break
            continue
        except (ValueError,OSError,KeyError,TypeError) as e:
            holds.append({"topic":topic,"reason":str(e)});continue
        accepted=0
        for m in batch:
            if accepted>=10 or len(rows)>=MAX_IMAGES:break
            try:
                mid=identifier(m);place=m.get("place") or {}
                # Store only hashed household identifier for independence, no household details.
                home=place.get("id") or place.get("_id") or place.get("slug")
                if not isinstance(home,(str,int)) or not home:raise ValueError("household grouping absent")
                group=hashlib.sha256(("dollarstreet-home:"+str(home)).encode()).hexdigest()[:24]
                if mid in ids or group in homes:continue
                credit=photographer(m)
                if not credit:raise ValueError("photographer attribution absent")
                urls=m.get("images") or {};url=urls.get("original")
                if not isinstance(url,str):raise ValueError("original URL absent")
                raw=download(url,MAX_BYTES)
                sha=hashlib.sha256(raw).hexdigest()
                if sha in hashes:raise ValueError("exact duplicate")
                w,h,sig,ext=inspect(raw)
                if any((sig^x).bit_count()<=8 for x in sigs):raise ValueError("near duplicate")
                rel="images/"+sha+"."+ext;(out/rel).write_bytes(raw)
                rows.append(dict(photo_id="dollarstreet:"+mid,observer_group=group,specimen_group=group,source="https://www.gapminder.org/dollar-street?active="+mid,photo_url=url,attribution=credit+" for Gapminder Dollar Street",license_claim="CC-BY-4.0 publisher policy; per-image confirmation pending",license_url=LICENSE,policy_url=POLICY,api_documentation=DOC,topic=topic,path=rel,sha256=sha,dhash=f"{sig:016x}",width=w,height=h,actual_bytes=len(raw),partition="development_only",visual_status="pending_object_only_review",rights_status="pending_individual_source_confirmation",production_approved="no",training_allowed="no",test_allowed="no"))
                ids.add(mid);homes.add(group);hashes.add(sha);sigs.append(sig);accepted+=1
            except urllib.error.HTTPError as e:
                holds.append({"topic":topic,"reason":"HTTP "+str(e.code)})
                if e.code==429:stop=True;break
            except (ValueError,OSError,KeyError,TypeError) as e:holds.append({"topic":topic,"reason":str(e)})
            time.sleep(1.0)
        time.sleep(1.0)
    if rows:write_csv(out/"manifest.csv",rows,list(rows[0]))
    if holds:write_csv(out/"holds.csv",holds,["topic","reason"])
    report={"actual_originals":len(rows),"distinct_households":len(homes),"topics":dict(collections.Counter(r["topic"] for r in rows)),"holds":len(holds),"source_schema":schema,"production_approvals":0,"training_approvals":0,"note":"Pending development-only material. No claim that topic labels or publisher-wide rights alone establish usable negative photographs."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--frozen",type=pathlib.Path,required=True);p.add_argument("--pilot",type=pathlib.Path,action="append",required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();collect(a.frozen,a.pilot,a.out)
