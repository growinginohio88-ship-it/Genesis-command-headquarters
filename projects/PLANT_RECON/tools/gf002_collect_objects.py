#!/usr/bin/env python3
"""Acquire actual ordinary-object photographs, with explicit CC0 or CC BY 4.0 metadata.
Category matches are weak labels and are never approved automatically."""
import argparse,csv,hashlib,html,json,pathlib,re,sys,time,urllib.parse
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import get,inspect,read_csv,write_csv
from collect_training_candidates import split_for
CATEGORIES=("Computer keyboards","Coffee mugs","Scissors","Spoons","Keys (lock)","Shoes",
    "Ceramic plates","Hammers","Screwdrivers","Backpacks","Water bottles","Chairs",
    "Televisions","Computer mice","Clocks","Bicycles","Umbrellas","Pens","Headphones","Books",
    "Kitchen knives","Cutting boards","Drinking glasses","Forks","Frying pans","Kettles","Toasters",
    "Mobile phones","Laptops","Remote controls","Flashlights","Rulers","Tape measures","Staplers",
    "Paint brushes","Toothbrushes","Combs","Sunglasses","Wristwatches","Wallets","Door handles","Socks")
TARGET={"train":70,"calibration":15,"test":15}
FIELDS=("observation_id","photo_id","observer_group","specimen_group","path","sha256","dhash",
    "scientific_name","canonical_id","kind","split","license","license_url","attribution","source",
    "photo_source","photo_url","review","reviewer","review_date","rights_approved","visual_label_verified",
    "taxon_verified","license_version_verified","organ","region","habitat","season","difficulty","quality_notes",
    "width","height","object_category")
def field(meta,key):
    return html.unescape(re.sub(r"<[^>]*>","",str(meta.get(key,{}).get("value","")))).strip()
def license_for(meta):
    short=field(meta,"LicenseShortName");url=field(meta,"LicenseUrl")
    p=urllib.parse.urlsplit(url)
    if p.hostname not in ("creativecommons.org","www.creativecommons.org"):return None
    if short=="CC BY 4.0" and p.path.rstrip("/") in ("/licenses/by/4.0","/licenses/by/4.0/deed.en"):
        return "CC-BY-4.0","https://creativecommons.org/licenses/by/4.0/"
    if short in ("CC0","CC0 1.0") and p.path.rstrip("/") in ("/publicdomain/zero/1.0","/publicdomain/zero/1.0/deed.en"):
        return "CC0-1.0","https://creativecommons.org/publicdomain/zero/1.0/"
    return None
def pages(category):
    base={"action":"query","generator":"categorymembers","gcmtitle":"Category:"+category,
        "gcmtype":"file","gcmlimit":50,"prop":"imageinfo","iiprop":"url|mime|size|extmetadata",
        "iiurlwidth":800,"iiextmetadatafilter":"LicenseShortName|LicenseUrl|Artist|ObjectName",
        "format":"json","formatversion":2}
    cont={}
    for _ in range(10):
        url="https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(dict(base,**cont))
        data=json.loads(get(url,8_000_000,{"commons.wikimedia.org"}))
        if "error" in data:raise ValueError(str(data["error"]))
        yield from data.get("query",{}).get("pages",[])
        cont=data.get("continue",{})
        if not cont:break
        time.sleep(1.1)
def collect(pilots,out):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True);(out/"images").mkdir()
    excluded=[r for p in pilots for r in read_csv(p)]
    blocked_ids={r["observation_id"] for r in excluded}|{r.get("photo_id","") for r in excluded}
    blocked_hash={r["sha256"] for r in excluded}
    signatures=[int(r["dhash"],16) for r in excluded if re.fullmatch(r"[0-9a-f]{16}",r.get("dhash",""))]
    counts=Counter();by_category=Counter();rows=[];errors=[];seen=set();authors={r["observer_group"] for r in excluded if r.get("observer_group")}
    for cat in CATEGORIES:
        if all(counts[s]>=n for s,n in TARGET.items()):break
        try:
            for item in pages(cat):
                if by_category[cat]>=12 or all(counts[s]>=n for s,n in TARGET.items()):break
                fid=item.get("pageid");oid="commons:"+str(fid)
                if not fid or oid in blocked_ids or oid in seen:continue
                info=(item.get("imageinfo") or [{}])[0];meta=info.get("extmetadata") or {}
                if info.get("mime") not in ("image/jpeg","image/png"):continue
                rights=license_for(meta);author=field(meta,"Artist")
                if not rights or not author:continue
                group=hashlib.sha256(("commons-author:"+re.sub(r"\s+"," ",author.casefold())).encode()).hexdigest()[:24]
                split=split_for(group)
                if group in authors or counts[split]>=TARGET[split]:continue
                source=info.get("descriptionurl","")
                if urllib.parse.urlsplit(source).hostname!="commons.wikimedia.org":continue
                urls=[info.get("url",""),info.get("thumburl","")] if 0<int(info.get("size") or 0)<=4_000_000 else [info.get("thumburl","")]
                raw=None;url=""
                for u in urls:
                    if urllib.parse.urlsplit(u).scheme!="https" or urllib.parse.urlsplit(u).hostname!="upload.wikimedia.org":continue
                    try:
                        raw=get(u,4_000_000,{"upload.wikimedia.org"});url=u;break
                    except (ValueError,OSError):pass
                if raw is None:continue
                try:
                    digest=hashlib.sha256(raw).hexdigest()
                    if digest in blocked_hash:continue
                    w,h,sig,ext=inspect(raw)
                    if any((sig^p).bit_count()<=5 for p in signatures):continue
                    filename="images/"+digest+"."+ext;(out/filename).write_bytes(raw)
                    lic,lic_url=rights
                    row=dict(observation_id=oid,photo_id=oid,observer_group=group,path=filename,sha256=digest,
                        dhash=f"{sig:016x}",scientific_name="not_applicable",canonical_id="nonliving_object",kind="non_target",
                        split=split,license=lic,license_url=lic_url,attribution=author+"; "+item["title"],
                        source=source,photo_source=source,photo_url=url,review="pending",width=w,height=h,
                        object_category=cat,quality_notes="Weak Commons category label; verify actual photographed object and absence of a botanical subject.")
                    rows.append(row);counts[split]+=1;by_category[cat]+=1;seen.add(oid);authors.add(group)
                    blocked_hash.add(digest);signatures.append(sig)
                except (ValueError,OSError,KeyError) as exc:errors.append({"category":cat,"file":oid,"reason":str(exc)})
                time.sleep(.35)
        except (ValueError,OSError,KeyError) as exc:errors.append({"category":cat,"reason":str(exc)})
        time.sleep(1)
    write_csv(out/"review.csv",rows,FIELDS)
    report={"actual_object_photos":len(rows),"approved":0,"by_split":dict(counts),"by_category":dict(by_category),
        "target":TARGET,"shortfalls":{k:max(0,v-counts[k]) for k,v in TARGET.items()},"errors":errors,
        "note":"Not an object-rejection benchmark. All photo content, authorship, rights and source grouping need reviewer confirmation."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
    if not rows:raise SystemExit("No eligible everyday-object photographs; do not substitute synthetic images.")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--pilot",type=pathlib.Path,action="append",required=True)
    p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();collect(a.pilot,a.out)
