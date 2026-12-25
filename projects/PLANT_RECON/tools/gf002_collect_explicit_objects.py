#!/usr/bin/env python3
"""Targeted original-photo acquisition. All source and visual decisions stay pending.
No Android build, no model training, no locked-test image reads."""
import argparse, collections, datetime, hashlib, json, pathlib, re, sys, time, urllib.parse, urllib.request, urllib.error
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import inspect, read_csv, write_csv
from gf002_collect_objects import field, license_for

# Explicit source pages discovered with current CC0 file-page metadata.
# Reverify the precise original, never infer the license from the category.
CANDIDATES = [
    ("Elements made of different materials.JPG","mixed household objects"),
    ("Coffee and white saucer.jpg","cup"),
    ("Photo of a key.jpg","key"),
    ("Scissors - public domain 01.jpg","scissors"),
    ("Screwdriver Phillips.jpg","hand tool"),
    ("Screw pliers.jpg","hand tool"),
    ("Shoes on a metal shoe rack.jpg","shoes"),
    ("Gray sidewalk bricks stacked on the roadside.jpg","brick pavement"),
    ("Parking Area.jpg","street vehicles"),
    ("Wooden Tableware 03.jpg","tableware"),
    ("Coffeecup.jpg","travel mug"),
    ("L-shaped screwdriver.jpg","hand tool"),
    ("Long-nosePliers.jpg","hand tool"),
    ("Brick sidewalk - Beacon Hill - Boston, MA - DSC02283.jpg","brick pavement"),
    ("Bicycle parking at COP23.jpg","bicycles"),
    ("Spoons 018.JPG","utensil"),
    ("Chair.JPG","chair"),
    ("Camping-Chair 001.jpg","chair"),
    ("Owala Water Bottle.jpg","bottle"),
    ("Celullar or mobile phone.jpg","phone"),
    ("Glass-smartphone-table-2.jpg","phone and table"),
    ("IRKit, Arduino-based Wi-Fi-enabled Open Source infrared remote controller device.jpg","electronics"),
    ("Sledgehammer with very flexible handle - 01.jpg","hand tool"),
    ("Metal Water Bottles.jpeg","bottle"),
]
MAX_BYTES=15_000_000

def get(url, limit, hosts):
    # Wikimedia explicitly asked for less disruptive use. No automatic retry on 429,
    # no alternate hosts or rate-limit circumvention. Leave remaining work pending.
    req=urllib.request.Request(url,headers={"User-Agent":"PlantRecon-GF002/1.1 (bounded botanical research, https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)"})
    with urllib.request.urlopen(req,timeout=45) as response:
        final=urllib.parse.urlsplit(response.geturl())
        if final.scheme!="https" or final.hostname not in hosts:raise ValueError("unexpected redirect")
        raw=response.read(limit+1)
    if len(raw)>limit:raise ValueError("response too large")
    return raw

def sha1_matches(raw, claimed):
    h=hashlib.sha1(raw).hexdigest()
    if re.fullmatch(r"[0-9a-fA-F]{40}",claimed):return h==claimed.lower()
    return bool(re.fullmatch(r"[0-9a-z]{1,32}",claimed)) and int(h,16)==int(claimed,36)

def source_info(name):
    query={"action":"query","titles":"File:"+name,"prop":"imageinfo",
        "iiprop":"url|mime|size|sha1|extmetadata","iiextmetadatafilter":"LicenseShortName|LicenseUrl|Artist",
        "format":"json","formatversion":2}
    response=json.loads(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(query),4_000_000,{"commons.wikimedia.org"}))
    pages=response.get("query",{}).get("pages",[])
    if len(pages)!=1 or pages[0].get("missing") or not pages[0].get("imageinfo"):raise ValueError("source page or imageinfo missing")
    return pages[0],pages[0]["imageinfo"][0]

def collect(frozen,pilots,out):
    out.mkdir(parents=True,exist_ok=False);(out/"images").mkdir()
    blocked=[r for path in [frozen,*pilots] for r in read_csv(path)]
    if len(blocked)<9107:raise ValueError("incomplete exclusion corpus")
    hashes={r["sha256"] for r in blocked}; ids={r.get("photo_id","") for r in blocked}|{r.get("observation_id","") for r in blocked}
    sigs=[int(r["dhash"],16) for r in blocked if re.fullmatch(r"[0-9a-f]{16}",r.get("dhash",""))]
    groups={r.get("observer_group","") for r in blocked};authors=set();rows=[];held=[]
    for index,(title,category) in enumerate(CANDIDATES):
        try:
            page,info=source_info(title);pid="commons:"+str(page["pageid"])
            if pid in ids:raise ValueError("source id in frozen corpus")
            meta=info.get("extmetadata",{});rights=license_for(meta);author=field(meta,"Artist")
            if rights!=("CC0-1.0","https://creativecommons.org/publicdomain/zero/1.0/") or not author:raise ValueError("exact CC0 evidence or author missing")
            norm=re.sub(r"\s+"," ",author.casefold());group=hashlib.sha256(("commons-author:"+norm).encode()).hexdigest()[:24]
            if norm in authors or group in groups:raise ValueError("creator group overlaps excluded or new corpus")
            if info.get("mime") not in ("image/jpeg","image/png") or not 0<int(info.get("size",0))<=MAX_BYTES:raise ValueError("format or size out of scope")
            url=info["url"];page_url=info["descriptionurl"]
            if urllib.parse.urlsplit(url).hostname!="upload.wikimedia.org" or urllib.parse.urlsplit(page_url).hostname!="commons.wikimedia.org":raise ValueError("unexpected source host")
            raw=get(url,MAX_BYTES,{"upload.wikimedia.org"})
            if len(raw)!=int(info["size"]) or not sha1_matches(raw,info["sha1"]):raise ValueError("original source checksum or size mismatch")
            digest=hashlib.sha256(raw).hexdigest()
            if digest in hashes:raise ValueError("exact duplicate")
            w,h,sig,ext=inspect(raw)
            if any((sig^p).bit_count()<=8 for p in sigs):raise ValueError("near duplicate")
            rel="images/"+digest+"."+ext;(out/rel).write_bytes(raw)
            rows.append(dict(photo_id=pid,source=page_url,photo_source=page_url,photo_url=url,title=page["title"],source_attribution=author,license=rights[0],license_url=rights[1],source_sha1=hashlib.sha1(raw).hexdigest(),sha256=digest,dhash=f"{sig:016x}",source_bytes=len(raw),width=w,height=h,observer_group=group,specimen_group=pid,path=rel,weak_category=category,partition="development_only",rights_status="current_source_metadata_and_original_sha1_verified",visual_status="pending_independent_frame_review",production_approved="no",training_allowed="no",test_allowed="no",checked_at=datetime.datetime.now(datetime.timezone.utc).isoformat()))
            hashes.add(digest);sigs.append(sig);groups.add(group);authors.add(norm);ids.add(pid)
        except urllib.error.HTTPError as exc:
            held.append(dict(title=title,category=category,reason=str(exc)))
            if exc.code==429:
                for name,cat in CANDIDATES[index+1:]:
                    held.append(dict(title=name,category=cat,reason="not attempted after Wikimedia rate limit; respect Retry-After and published access guidance"))
                break
        except (ValueError,OSError,KeyError,TypeError,OverflowError) as exc:
            held.append(dict(title=title,category=category,reason=str(exc)))
        time.sleep(2.0)
    if rows:write_csv(out/"manifest.csv",rows,list(rows[0]))
    if held:write_csv(out/"holds.csv",held,list(held[0]))
    report={"requested":len(CANDIDATES),"actual_originals":len(rows),"held":len(held),"categories":dict(collections.Counter(r["weak_category"] for r in rows)),"production_approvals":0,"visual_approvals":0,"note":"Development-only acquisition. Source license metadata and SHA1 are checked; photographs remain pending visual review and no production rights signoff is implied."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--frozen",type=pathlib.Path,required=True);p.add_argument("--pilot",type=pathlib.Path,action="append",required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();collect(a.frozen,a.pilot,a.out)
