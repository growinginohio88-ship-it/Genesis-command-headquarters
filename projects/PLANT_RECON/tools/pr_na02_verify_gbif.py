#!/usr/bin/env python3
"""PR-NA-02: fetch and fingerprint originals for GBIF-sourced candidates.
Never approves. Providers publish no checksum, so we record a fixity SHA-256 of
the exact bytes fetched (later change detection) and say so in the report.
Safety: https only, host must resolve to public addresses (also after any
redirect), size/pixel caps, real image decode, EXIF-transposed dHash.
"""
import argparse, hashlib, io, ipaddress, json, re, socket, time, urllib.error, urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image, ImageOps
MAX_BYTES=12*1024*1024; MAX_PIXELS=40_000_000; Image.MAX_IMAGE_PIXELS=MAX_PIXELS
def public_host(url):
    u=urlsplit(url)
    if u.scheme!="https" or not u.hostname or u.username or u.password: raise ValueError("untrusted media URL")
    infos=socket.getaddrinfo(u.hostname,u.port or 443,proto=socket.IPPROTO_TCP)
    if not infos or not all(ipaddress.ip_address(i[4][0]).is_global for i in infos): raise ValueError("host not public")
def inspect_image(data):
    if not 0<len(data)<=MAX_BYTES: raise ValueError("size outside quarantine limit")
    with Image.open(io.BytesIO(data)) as im:
        if im.format not in {"JPEG","PNG"}: raise ValueError("unexpected image format")
        if im.width*im.height>MAX_PIXELS or min(im.size)<400: raise ValueError("image dimensions outside limits")
        im.verify()
    with Image.open(io.BytesIO(data)) as im:
        im=ImageOps.exif_transpose(im); im.load(); w,h=im.size
        px=list(im.convert("L").resize((9,8)).getdata())
        dh=sum((px[y*9+x]>px[y*9+x+1])<<(y*8+x) for y in range(8) for x in range(8))
    return {"sha256":hashlib.sha256(data).hexdigest(),"dhash":f"{dh:016x}","width":w,"height":h,"bytes":len(data),
            "suffix":".jpg" if data[:2]==b"\xff\xd8" else ".png","hash_basis":"fixity_only_no_provider_checksum",
            "status":"original_verified_pending_review","training_approved":False}
def check_row(row):
    if row.get("training_approved") is not False or row.get("rights_approved")!="no": raise ValueError("input not quarantined")
    if row.get("license") not in {"CC0-1.0","CC-BY-4.0"} or not row.get("attribution"): raise ValueError("missing permitted individual license or creator")
    if re.search(r"inaturalist|inat\.org|plantnet|naturalista",json.dumps(row),re.I): raise ValueError("excluded source")
    ev=json.dumps(row["evidence"],sort_keys=True,ensure_ascii=False,separators=(",",":"))
    if hashlib.sha256(ev.encode()).hexdigest()!=row["rights_evidence_sha256"]: raise ValueError("metadata evidence digest mismatch")
def download(url,ua,attempts=3):
    public_host(url)
    for a in range(attempts):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":ua}),timeout=40) as r:
                public_host(r.geturl()); return r.read(MAX_BYTES+1)
        except urllib.error.HTTPError as e:   # retry provider-side errors only; 4xx is final
            if e.code<500 or a==attempts-1: raise
        except (TimeoutError,urllib.error.URLError) as e:
            if isinstance(e,urllib.error.URLError) and "CERTIFICATE" in str(e.reason).upper(): raise   # never retry around TLS failures
            if a==attempts-1: raise
        time.sleep(3*2**a)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--candidates",type=Path,required=True); p.add_argument("--quarantine",type=Path,required=True)
    p.add_argument("--report",type=Path,required=True); p.add_argument("--user-agent",required=True)
    p.add_argument("--limit",type=int,default=200); p.add_argument("--per-species",type=int,default=60)
    a=p.parse_args(); a.quarantine.mkdir(parents=True,exist_ok=False)
    seen=set(); per={}; ok=0
    with a.candidates.open(encoding="utf-8") as src,a.report.open("x",encoding="utf-8") as dst:
        for line in src:
            if len(seen)>=a.limit: break
            row=json.loads(line); sp=row["scientific_name"]
            if row["photo_id"] in seen or per.get(sp,0)>=a.per_species: continue
            seen.add(row["photo_id"]); per[sp]=per.get(sp,0)+1
            res={"photo_id":row["photo_id"],"scientific_name":sp,"source":row["source"],"training_approved":False}
            try:
                check_row(row); data=download(row["media_url"],a.user_agent); proof=inspect_image(data)
                t=a.quarantine/(proof["sha256"]+proof["suffix"])
                if not t.exists(): t.write_bytes(data)
                res.update(proof); ok+=1
            except (OSError,ValueError,KeyError,TypeError,Image.DecompressionBombError) as e: res.update(status="hold",reason=str(e))
            dst.write(json.dumps(res)+"\n"); dst.flush()
    print(json.dumps({"attempted":len(seen),"originals_verified":ok,"training_approved":0}))
    if ok==0: raise SystemExit("No originals verified; inspect hold report")
if __name__=="__main__": main()