#!/usr/bin/env python3
"""Small post-publication North American field-photo pilot, not a release benchmark.
Uses only explicitly CC0/CC-BY photos; no coordinates or user profile data stored.
"""
import argparse, csv, hashlib, json, pathlib, time, urllib.parse, urllib.request
from datetime import date

# Frozen sampling panel; deliberately includes hazards and fungi.
PANEL = [
    ("Taraxacum officinale", "common"),
    ("Acer saccharum", "tree"),
    ("Plantago major", "weed"),
    ("Quercus rubra", "tree"),
    ("Trifolium repens", "common"),
    ("Toxicodendron radicans", "hazard"),
    ("Conium maculatum", "hazard"),
    ("Daucus carota", "lookalike"),
    ("Amanita muscaria", "fungus"),
    ("Amanita phalloides", "fungus_hazard"),
    ("Typha latifolia", "wetland"),
    ("Polystichum acrostichoides", "fern"),
    ("Acer negundo", "tree_extra"),
    ("Pilea pumila", "native_extra"),
    ("Lobaria pulmonaria", "lichen"),
    ("Cladonia rangiferina", "lichen"),
    ("Danaus plexippus", "nonplant_animal"),
    ("Sciurus carolinensis", "nonplant_animal"),
    ("Cardinalis cardinalis", "nonplant_animal"),
    ("Araneus diadematus", "nonplant_animal"),
]
# Both observation and upload must postdate the pinned Nov 3 model revision.
START = "2026-11-04"
END = "2026-12-14"
FIELDS = ["observation_id","path","scientific_name","stratum","source","license","split",
          "attribution","photo_id","photo_url","sha256","observed_on","created_at"]
def get(url, maximum):
    req = urllib.request.Request(url, headers={"User-Agent":"PlantRecon-research-pilot/0.1 (offline model evaluation)"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                data = res.read(maximum+1)
            if len(data)>maximum: raise ValueError("Response exceeds limit")
            return data
        except (OSError, TimeoutError):
            if attempt == 2: raise
            time.sleep(2**attempt)

# Commons category labels are weak object labels, not human-verified ground truth.
# Keep these separate from biological negatives and require manual review before any release claim.
OBJECT_CATEGORIES = ("Computer keyboards", "Coffee mugs", "Scissors", "Spoons", "Keys (lock)", "Shoes")
def collect_objects(root, rows, hashes, shortages):
    import html, io, re
    from PIL import Image
    authors=set()
    for category in OBJECT_CATEGORIES:
        count=0
        query={"action":"query","generator":"categorymembers","gcmtitle":"Category:"+category,
               "gcmtype":"file","gcmlimit":40,"prop":"imageinfo","iiprop":"url|mime|extmetadata",
               "iiurlwidth":640,"iiextmetadatafilter":"LicenseShortName|LicenseUrl|Artist",
               "format":"json","formatversion":2}
        url="https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(query)
        try:
            pages=json.loads(get(url,8_000_000)).get("query",{}).get("pages",[])
        except (OSError, ValueError, KeyError):
            shortages.append({"object_category":category,"count":0,"reason":"source request failed"})
            continue
        for item in sorted(pages,key=lambda x:x.get("pageid",0)):
            if count>=4: break
            info=(item.get("imageinfo") or [{}])[0]
            meta=info.get("extmetadata",{})
            def field(key): return html.unescape(re.sub(r"<[^>]*>","",meta.get(key,{}).get("value",""))).strip()
            lic=field("LicenseShortName")
            license_url=field("LicenseUrl")
            author=field("Artist")
            if lic not in ("CC BY 4.0","CC0") or not author or author in authors: continue
            license_id="CC-BY-4.0" if lic=="CC BY 4.0" else "CC0-1.0"
            if ("creativecommons.org/licenses/by/4.0" if license_id=="CC-BY-4.0" else "creativecommons.org/publicdomain/zero/1.0") not in license_url: continue
            if info.get("mime") not in ("image/jpeg","image/png"): continue
            photo_url=info.get("thumburl","")
            if urllib.parse.urlparse(photo_url).hostname!="upload.wikimedia.org": continue
            try:
                time.sleep(1)
                raw=get(photo_url,4_000_000)
                digest=hashlib.sha256(raw).hexdigest()
                if digest in hashes: continue
                with Image.open(io.BytesIO(raw)) as im:
                    if min(im.size)<320: continue
                    ext={"JPEG":"jpg","PNG":"png"}.get(im.format)
                    if not ext: continue
                    im.verify()
            except (OSError,ValueError): continue
            file_id=item["pageid"]
            path=f"photos/commons_{file_id}.{ext}"
            (root/path).write_bytes(raw)
            rows.append(dict(observation_id=f"commons:{file_id}",path=path,scientific_name="__nonplant_object__",
                stratum="nonplant_object_weak_label",source=info.get("descriptionurl","https://commons.wikimedia.org/?curid="+str(file_id)),
                license=license_id,split="calibration" if count%2==0 else "test",attribution=author+"; "+item["title"]+"; "+license_url,
                photo_id=f"commons:{file_id}",photo_url=photo_url,sha256=digest,observed_on="",created_at=""))
            hashes.add(digest); authors.add(author); count+=1
        if count<4: shortages.append({"object_category":category,"count":count})
        time.sleep(1)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--out", type=pathlib.Path, required=True)
    p.add_argument("--per-species", type=int, default=6, choices=range(2,11))
    args=p.parse_args()
    root=args.out
    root.mkdir(parents=True,exist_ok=True)
    (root/"photos").mkdir(exist_ok=True)
    rows=[]; hashes=set(); observers=set(); photo_ids=set(); shortages=[]
    for name,stratum in PANEL:
        query={"taxon_name":name,"quality_grade":"research","rank":"species","photos":"true",
               "photo_license":"cc0,cc-by","license":"cc0,cc-by","d1":START,"d2":END,"created_d1":START+"T00:00:00Z",
               "created_d2":END+"T23:59:59Z","swlat":15,"swlng":-168,"nelat":72,"nelng":-52,
               "per_page":60,"order_by":"id","order":"asc"}
        url="https://api.inaturalist.org/v1/observations?"+urllib.parse.urlencode(query)
        obs=json.loads(get(url,8_000_000))["results"]
        count=0
        for item in obs:
            if count>=args.per_species: break
            if (item.get("taxon") or {}).get("name")!=name or item.get("quality_grade")!="research" or item.get("license_code") not in ("cc0","cc-by"): continue
            observed=item.get("observed_on") or ""
            created=item.get("created_at") or ""
            if not START<=observed<=END or not START<=created[:10]<=END: continue
            observer=(item.get("user") or {}).get("id")
            if observer is None or observer in observers: continue
            for photo in item.get("photos",[]):
                lic=photo.get("license_code")
                if lic not in ("cc0","cc-by") or not photo.get("attribution") or photo.get("id") in photo_ids: continue
                raw_url=photo.get("url") or ""
                parts=urllib.parse.urlparse(raw_url)
                if parts.scheme!="https" or parts.hostname not in ("inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org","www.inaturalist.org"): continue
                if "/square." not in raw_url: continue
                photo_url=raw_url.replace("/square.","/medium.")
                time.sleep(1)
                raw=get(photo_url,4_000_000)
                digest=hashlib.sha256(raw).hexdigest()
                if digest in hashes: continue
                from PIL import Image
                import io
                with Image.open(io.BytesIO(raw)) as im:
                    im.verify()
                with Image.open(io.BytesIO(raw)) as im:
                    if min(im.size)<320: continue
                    ext={"JPEG":"jpg","PNG":"png"}.get(im.format)
                    if ext is None: continue
                filename=f"photos/{item['id']}_{photo['id']}.{ext}"
                (root/filename).write_bytes(raw)
                rows.append(dict(observation_id=str(item["id"]),path=filename,scientific_name=name,stratum=stratum,
                    source=f"https://www.inaturalist.org/observations/{item['id']}",license="CC0-1.0" if lic=="cc0" else "CC-BY-4.0",
                    split="calibration" if count%2==0 else "test",
                    attribution=photo["attribution"],photo_id=photo["id"],photo_url=photo_url,sha256=digest,observed_on=observed,created_at=created))
                hashes.add(digest); photo_ids.add(photo["id"]); observers.add(observer); count+=1
                break
        if count<args.per_species: shortages.append({"species":name,"count":count})
        time.sleep(1)
    collect_objects(root, rows, hashes, shortages)
    with (root/"holdout.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS); w.writeheader(); w.writerows(rows)
    (root/"sampling.json").write_text(json.dumps({"panel":PANEL,"observed_and_uploaded_between":[START,END],
        "source":"iNaturalist API v1; North American bounding box; Wikimedia Commons object-category pilot","retrieved":date.today().isoformat(),
        "per_species_target":args.per_species,"count":len(rows),"shortages":shortages,
        "split":"Alternating by observation ID per taxon; distinct observers across both splits; pilot only",
        "limitations":"Research-grade community labels, not expert confirmation; geographically coarse, seasonal, convenience sample; dates reduce training leakage but do not exclude reposts. Commons object labels are weak labels without observation dates; require visual review. Pilot only."},indent=2))
    print(f"Collected {len(rows)} pilot photos; shortages: {shortages}")
    if not rows: raise SystemExit("No eligible pilot images")
if __name__=="__main__": main()
