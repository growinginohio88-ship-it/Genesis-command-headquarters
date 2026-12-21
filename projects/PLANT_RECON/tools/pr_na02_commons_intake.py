#!/usr/bin/env python3
"""PR-NA-02: collect original-author Commons photo metadata, never auto-approve.
Run on a networked machine. Input CSV: scientific_name,commons_category.
Output JSONL holds per-image source, exact licence, author and raw API evidence.
Only metadata is fetched; no raw photos, no training manifest, no model build.
"""
import argparse, hashlib, html, json, re, time, urllib.parse, urllib.request, csv
from pathlib import Path
from datetime import datetime, timezone

API="https://commons.wikimedia.org/w/api.php"
LICENSES={
    "https://creativecommons.org/licenses/by/4.0/":"CC-BY-4.0",
    "https://creativecommons.org/licenses/by/2.0/":"CC-BY-2.0",
    "https://creativecommons.org/publicdomain/zero/1.0/":"CC0-1.0",
}
USGOV_URL="https://commons.wikimedia.org/wiki/Template:PD-USGov"
REVIEWED=re.compile(r"reviewed by FlickreviewR|Flickr images reviewed|License review passed|reviewed by trusted users",re.I)
PD_SHORT=re.compile(r"^(public domain|pd[- ]?usgov)",re.I)
AGENCY=re.compile(r"U\.?S\.? Fish and Wildlife|USFWS|National Park Service|\bNPS\b|U\.?S\.? Geological Survey|\bUSGS\b|U\.?S\.? Forest Service|\bUSFS\b|\bUSDA\b|Agricultural Research Service|Bureau of Land Management|\bNOAA\b|Natural Resources Conservation Service|\bNRCS\b",re.I)
def plain(x):
    return html.unescape(re.sub(r"<[^>]*>","",str(x))).strip()
def check(page, taxon):
    info=page.get("imageinfo",[])
    if not info: return None
    i=info[0]; m=i.get("extmetadata",{})
    def raw(k): return str(m.get(k,{}).get("value",""))
    origin=plain(raw("Credit"))
    # Reject imports and any visible iNaturalist provenance, even if licensed.
    if re.search(r"inaturalist|inaturalist\.org|static\.inaturalist|inat\.org|i\s*nat\b",json.dumps(page,ensure_ascii=False),re.I): return None
    author=plain(raw("Artist"))
    usgov=False; reviewed_flickr=False
    cats=" ".join(c.get("title","") for c in page.get("categories",[]))
    if origin.casefold()!="own work" and REVIEWED.search(cats) and not re.search(r"review needed|failed|problem",cats,re.I):
        # Imported from Flickr and the licence was checked by Commons (bot or reviewer)
        # against the Flickr page at upload time. Still only a candidate.
        reviewed_flickr=True; origin="own work"
    if origin.casefold()!="own work":
        # US federal agency works are public domain by law (17 USC 105), but only
        # when Commons says so AND an agency is the credited source. Still a
        # candidate only: contractor or third-party photos need individual review.
        usgov=bool(PD_SHORT.match(plain(raw("LicenseShortName"))) and plain(raw("Copyrighted")).casefold()!="true"
                   and AGENCY.search(origin+" "+author))
        if not usgov: return None
        license_url=USGOV_URL; author=author or origin
    else:
        license_url=plain(raw("LicenseUrl"))
        if license_url.startswith("http://"): license_url="https://"+license_url[7:]
        license_url=license_url.rstrip("/")+"/"
        if not author or license_url not in LICENSES: return None
    if plain(raw("Restrictions")) or i.get("mime") not in ("image/jpeg","image/png"): return None
    width,height=i.get("width",0),i.get("height",0)
    if min(width,height)<400 or width*height>40_000_000: return None
    if i.get("size",0)>12*1024*1024: return None
    source=i.get("descriptionurl",""); media=i.get("url","")
    if urllib.parse.urlsplit(source).hostname!="commons.wikimedia.org" or urllib.parse.urlsplit(media).hostname!="upload.wikimedia.org": return None
    if not i.get("sha1") or not page.get("pageid"): return None
    evidence=json.dumps(page,sort_keys=True,ensure_ascii=False,separators=(",",":"))
    return {"scientific_name":taxon,"photo_id":"commons:"+str(page["pageid"]),
        "source":source,"photo_source":source,"media_url":media,
        "license":"public-domain" if usgov else LICENSES[license_url],"license_url":license_url,"attribution":author+"; "+page["title"],
        "observer_candidate":author,"provider":"wikimedia_commons_flickr_reviewed" if reviewed_flickr else "wikimedia_commons","provider_sha1":i["sha1"],
        "rights_evidence_sha256":hashlib.sha256(evidence.encode()).hexdigest(),
        "evidence":page,"checked_at":datetime.now(timezone.utc).isoformat(),
        "rights_status":"metadata_candidate","rights_approved":"no","review":"pending",
        "split":"unassigned","training_approved":False}
def query(params,ua):
    req=urllib.request.Request(API+"?"+urllib.parse.urlencode(params),
        headers={"User-Agent":ua})
    with urllib.request.urlopen(req,timeout=40) as r: result=json.load(r)
    if "error" in result: raise RuntimeError(str(result["error"]))
    return result
def collect(category,taxon,ua,limit):
    params={"action":"query","format":"json","generator":"categorymembers",
        "gcmtitle":"Category:"+category,"gcmtype":"file","gcmlimit":50,
        "prop":"imageinfo|categories","cllimit":"max","iiprop":"url|mime|size|sha1|extmetadata","maxlag":5}
    seen=set(); examined=0
    while examined<limit:
        result=query(params,ua)
        for page in result.get("query",{}).get("pages",{}).values():
            pid=page.get("pageid")
            if pid in seen: continue
            seen.add(pid); examined+=1
            candidate=check(page,taxon)
            if candidate: yield candidate
            if examined>=limit: return
        if "continue" not in result: return
        params.update(result["continue"]); time.sleep(1)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--taxa",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    p.add_argument("--user-agent",required=True,help="Descriptive UA with real project contact")
    p.add_argument("--max-files-per-taxon",type=int,default=100)
    a=p.parse_args()
    if a.max_files_per_taxon<1: p.error("positive limit required")
    with a.taxa.open(newline="",encoding="utf-8") as src,a.output.open("x",encoding="utf-8") as dst:
        seen=set()
        for row in csv.DictReader(src):
            for candidate in collect(row["commons_category"],row["scientific_name"],a.user_agent,a.max_files_per_taxon):
                key=(candidate["scientific_name"],candidate["photo_id"])
                if key in seen: continue
                seen.add(key); dst.write(json.dumps(candidate,ensure_ascii=False)+"\n"); dst.flush()
            time.sleep(1)
if __name__=="__main__": main()
