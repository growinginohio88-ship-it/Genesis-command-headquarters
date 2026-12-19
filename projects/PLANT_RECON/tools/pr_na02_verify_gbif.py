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
    public_host(url); a=0; limited=0
    while True:
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":ua}),timeout=40) as r:
                public_host(r.geturl()); return r.read(MAX_BYTES+1)
        except urllib.error.HTTPError as e:   # retry provider-side errors only; 4xx is final except 429
            if e.code==429 and limited<6:   # rate limited: honour Retry-After, else back off harder each time
                ra=e.headers.get("Retry-After","") if e.headers else ""
                wait=min(int(ra),600) if ra.isdigit() else 60*(2**min(limited,3))
                print(f"429 from {urlsplit(url).hostname}: backing off {wait}s",flush=True)
                time.sleep(wait); limited+=1; continue
            if e.code<500 or a==attempts-1: raise
        except (TimeoutError,urllib.error.URLError) as e:
            if isinstance(e,urllib.error.URLError) and "CERTIFICATE" in str(e.reason).upper(): raise   # never retry around TLS failures
            if a==attempts-1: raise
        time.sleep(3*2**a); a+=1
def stored_bytes(data,max_side):
    """Bytes to keep. 0 keeps the original. Otherwise an upright JPEG whose longest side is at most
    max_side (the app never uses more than 640 px); the report still records the original's SHA-256."""
    if not max_side: return data,None
    with Image.open(io.BytesIO(data)) as im:
        im=ImageOps.exif_transpose(im).convert("RGB")
        if max(im.size)<=max_side and data[:2]==b"\xff\xd8": return data,None
        im.thumbnail((max_side,max_side),Image.LANCZOS); b=io.BytesIO(); im.save(b,"JPEG",quality=90)
    return b.getvalue(),{"stored":"derivative","stored_max_side":max_side,"stored_sha256":hashlib.sha256(b.getvalue()).hexdigest()}
BREAKER=5
def host_failure(e):
    """Server-side or network failure (not a bad image or a licence problem)."""
    if isinstance(e,urllib.error.HTTPError): return e.code>=500
    if isinstance(e,urllib.error.URLError): return "CERTIFICATE" not in str(e.reason).upper()
    return isinstance(e,(TimeoutError,ConnectionError))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--candidates",type=Path,required=True); p.add_argument("--quarantine",type=Path,required=True)
    p.add_argument("--report",type=Path,required=True); p.add_argument("--user-agent",required=True)
    p.add_argument("--limit",type=int,default=200); p.add_argument("--per-species",type=int,default=60)
    p.add_argument("--skip-report",type=Path,action="append",default=[],
                   help="earlier report: its verified photos are not downloaded again but count toward --per-species")
    p.add_argument("--store-max-side",type=int,default=0,help="keep a JPEG copy at most this many pixels on its longest side (0 = keep the original)")
    p.add_argument("--shard",default="0/1",help="i/n: handle only hosts whose hash falls in shard i of n, so parallel "
                   "workers never share a host and each provider sees the same request rate as one worker")
    p.add_argument("--subshard",default="0/1",help="j/m: within this shard, only photos whose id hashes to j of m "
                   "(several workers per host; each backs off on HTTP 429)")
    a=p.parse_args(); a.quarantine.mkdir(parents=True,exist_ok=False)
    si,sn=(int(x) for x in a.shard.split("/"))
    if not 0<=si<sn: p.error("shard must be i/n with 0 <= i < n")
    ji,jn=(int(x) for x in a.subshard.split("/"))
    if not 0<=ji<jn: p.error("subshard must be j/m with 0 <= j < m")
    hsh=lambda v:int(hashlib.sha256((v or "").encode()).hexdigest(),16)
    mine=lambda h,pid="":hsh(h)%sn==si and hsh("sub|"+pid)%jn==ji
    seen=set(); per={}; ok=0; fails={}; dead=set(); skipped=0
    for rep in a.skip_report:
        for line in rep.open(encoding="utf-8"):
            try: v=json.loads(line)
            except ValueError: continue
            if v.get("status")=="original_verified_pending_review" and (rep.parent/"originals"/(v["sha256"]+v["suffix"])).exists():
                seen.add(v["photo_id"]); per[v["scientific_name"]]=per.get(v["scientific_name"],0)+1
    prior=len(seen)
    with a.candidates.open(encoding="utf-8") as src,a.report.open("x",encoding="utf-8") as dst:
        for line in src:
            if len(seen)-prior>=a.limit: break
            row=json.loads(line); sp=row["scientific_name"]; host=urlsplit(row.get("media_url","")).hostname
            if not mine(host,row["photo_id"]): continue
            if row["photo_id"] in seen or per.get(sp,0)>=a.per_species: continue
            res={"photo_id":row["photo_id"],"scientific_name":sp,"source":row["source"],"training_approved":False}
            if host in dead:   # provider outage: log, do not download, do not use a slot
                skipped+=1; res.update(status="hold",reason="host unavailable (circuit open); retry in a later run")
                dst.write(json.dumps(res)+"\n"); continue
            seen.add(row["photo_id"])
            try:
                check_row(row); data=download(row["media_url"],a.user_agent); proof=inspect_image(data)
                keep,deriv=stored_bytes(data,a.store_max_side)
                if deriv: proof.update(deriv,suffix=".jpg")
                t=a.quarantine/(proof["sha256"]+proof["suffix"])   # named by the ORIGINAL's SHA-256
                if not t.exists(): t.write_bytes(keep)
                res.update(proof); ok+=1; per[sp]=per.get(sp,0)+1; fails[host]=0
            except (OSError,ValueError,KeyError,TypeError,Image.DecompressionBombError) as e:
                res.update(status="hold",reason=str(e))
                if host_failure(e):
                    fails[host]=fails.get(host,0)+1
                    if fails[host]>=BREAKER: dead.add(host)
            dst.write(json.dumps(res)+"\n"); dst.flush()
    print(json.dumps({"attempted":len(seen)-prior,"skipped_already_verified":prior,"originals_verified":ok,"skipped_dead_hosts":skipped,"dead_hosts":sorted(dead),"training_approved":0}))
    if ok==0: raise SystemExit("No originals verified; inspect hold report")

if __name__=="__main__": main()