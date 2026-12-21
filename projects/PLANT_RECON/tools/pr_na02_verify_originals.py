#!/usr/bin/env python3
"""PR-NA-02: verify original bytes against Commons metadata; never approve.
Originals remain in caller-selected quarantine. Do not publish quarantine.
The report is evidence only; a botanical reviewer must still inspect the image.
"""
import argparse, hashlib, io, json, re, time, urllib.error, urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image, ImageOps

MAX_BYTES=12*1024*1024
MAX_PIXELS=40_000_000
Image.MAX_IMAGE_PIXELS=MAX_PIXELS
ALLOWED={"public-domain":"https://commons.wikimedia.org/wiki/Template:PD-USGov",
         "CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/",
         "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/",
         "CC-BY-2.0":"https://creativecommons.org/licenses/by/2.0/"}

def verify_candidate(row, data):
    if row.get("license_url")!=ALLOWED.get(row.get("license")) or not row.get("attribution"):
        raise ValueError("missing permitted individual license or creator")
    if row.get("training_approved") is not False or row.get("rights_approved")!="no":
        raise ValueError("input not quarantined")
    if re.search(r"inaturalist|inat\.org",json.dumps(row),re.I):
        raise ValueError("excluded source")
    evidence=json.dumps(row["evidence"],sort_keys=True,ensure_ascii=False,separators=(",",":"))
    if hashlib.sha256(evidence.encode()).hexdigest()!=row["rights_evidence_sha256"]:
        raise ValueError("metadata evidence digest mismatch")
    from pr_na02_commons_intake import check
    fresh=check(row["evidence"],row["scientific_name"])
    if not fresh or any(row.get(k)!=fresh.get(k) for k in
            ("photo_id","source","photo_source","media_url","license","license_url",
             "attribution","provider_sha1","rights_evidence_sha256")):
        raise ValueError("candidate differs from archived metadata")
    if not 0<len(data)<=MAX_BYTES: raise ValueError("size outside quarantine limit")
    provider=row["provider_sha1"]
    # Commons imageinfo returns hex; legacy MediaWiki records may use base 36.
    actual=int(hashlib.sha1(data).hexdigest(),16)
    if re.fullmatch(r"[0-9a-fA-F]{40}",provider):
        expected=int(provider,16)
    elif re.fullmatch(r"[0-9a-z]{1,31}",provider):
        expected=int(provider,36)
    else:
        raise ValueError("unsupported provider SHA-1 encoding")
    if expected!=actual:
        raise ValueError("original photo SHA-1 mismatch")
    with Image.open(io.BytesIO(data)) as img:
        if img.format not in {"JPEG","PNG"}: raise ValueError("unexpected image format")
        if img.width*img.height>MAX_PIXELS or min(img.size)<400: raise ValueError("image dimensions outside limits")
        img.verify()
    with Image.open(io.BytesIO(data)) as img:
        img=ImageOps.exif_transpose(img)
        img.load()
        width,height=img.size
        tiny=img.convert("L").resize((9,8))
        px=list(tiny.getdata())
        dhash=sum((px[y*9+x]>px[y*9+x+1]) << (y*8+x) for y in range(8) for x in range(8))
        suffix=".jpg" if data[:2]==b"\xff\xd8" else ".png"
    return {"sha256":hashlib.sha256(data).hexdigest(),"dhash":f"{dhash:016x}",
            "width":width,"height":height,"bytes":len(data),"suffix":suffix,
            "status":"original_verified_pending_review","training_approved":False}

def download(row,ua,retries=4,sleep=time.sleep):
    u=urlsplit(row["media_url"])
    if u.scheme!="https" or u.hostname!="upload.wikimedia.org" or u.username or u.password:
        raise ValueError("untrusted media URL")
    req=urllib.request.Request(row["media_url"],headers={"User-Agent":ua})
    for attempt in range(retries+1):
        try:
            with urllib.request.urlopen(req,timeout=40) as res:
                if urlsplit(res.geturl()).hostname!="upload.wikimedia.org":
                    raise ValueError("unexpected media redirect")
                return res.read(MAX_BYTES+1)
        except urllib.error.HTTPError as exc:
            # Wikimedia asks bots to slow down with 429; honour Retry-After, else back off
            if exc.code not in (429,503) or attempt==retries: raise
            ra=exc.headers.get("Retry-After","") if exc.headers else ""
            sleep(min(int(ra),300) if ra.isdigit() else 30*(2**attempt))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--candidates",type=Path,required=True)
    p.add_argument("--quarantine",type=Path,required=True)
    p.add_argument("--report",type=Path,required=True)
    p.add_argument("--user-agent",required=True)
    p.add_argument("--limit",type=int,default=24)
    p.add_argument("--delay",type=float,default=1.0,help="seconds between downloads (Wikimedia rate limits bots)")
    p.add_argument("--skip-report",type=Path,action="append",default=[],
                   help="earlier report: photos verified there are not downloaded again")
    a=p.parse_args()
    if a.limit<1: p.error("limit must be positive")
    a.quarantine.mkdir(parents=True,exist_ok=False)
    done=set(); verified=0
    for rep in a.skip_report:
        for line in rep.open(encoding="utf-8"):
            try: v=json.loads(line)
            except ValueError: continue
            # only if the file really is in that report's originals folder (a crashed sync can lose files)
            if v.get("status")=="original_verified_pending_review" and (rep.parent/"originals"/(v["sha256"]+v["suffix"])).exists():
                done.add(v["photo_id"])
    seen=set()
    with a.candidates.open(encoding="utf-8") as src,a.report.open("x",encoding="utf-8") as dst:
        for line in src:
            row=json.loads(line)
            if row["photo_id"] in seen or row["photo_id"] in done: continue
            if len(seen)>=a.limit: break
            seen.add(row["photo_id"])
            result={"photo_id":row["photo_id"],"scientific_name":row["scientific_name"],
                    "source":row["source"],"training_approved":False}
            try:
                data=download(row,a.user_agent)
                proof=verify_candidate(row,data)
                target=a.quarantine/(proof["sha256"]+proof["suffix"])
                if not target.exists(): target.write_bytes(data)
                result.update(proof); verified+=1
            except (OSError,ValueError,KeyError,TypeError,Image.DecompressionBombError) as exc:
                result.update(status="hold",reason=str(exc))
            dst.write(json.dumps(result)+"\n"); dst.flush()
            time.sleep(a.delay)
    print(json.dumps({"attempted":len(seen),"originals_verified":verified,"training_approved":0}))
    if verified==0: raise SystemExit("No originals verified; inspect hold report")
if __name__=="__main__": main()
