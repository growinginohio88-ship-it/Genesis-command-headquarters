#!/usr/bin/env python3
"""Public-domain costume-object photographs; review required before any fitting."""
import argparse,base64,hashlib,io,json,time,urllib.parse,urllib.request
from pathlib import Path
from PIL import Image,ImageDraw
BASE="https://collectionapi.metmuseum.org/public/collection/"
UA="Genesis-PlantRecon/1.0 (bounded Open Access training research)"
def sha(b):return hashlib.sha256(b).hexdigest()
def get(url,cap):
    u=urllib.parse.urlsplit(url)
    allowed=("collectionapi.metmuseum.org","images.metmuseum.org")
    if u.scheme!="https" or u.hostname not in allowed:raise ValueError("unapproved source")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=25) as r:
        if urllib.parse.urlsplit(r.geturl()).hostname not in allowed:raise ValueError("unapproved redirect")
        b=r.read(cap+1)
    if len(b)>cap:raise ValueError("oversized response")
    return b
def dhash(image):
    p=list(image.convert("L").resize((9,8)).getdata())
    return sum(int(p[y*9+x]>p[y*9+x+1])<<(y*8+x) for y in range(8) for x in range(8))
def main():
    p=argparse.ArgumentParser();p.add_argument("--prior",nargs="+",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    out=Path(a.out);(out/"images").mkdir(parents=True,exist_ok=True)
    signatures=[]
    for directory in a.prior:
        paths=list(Path(directory).rglob("candidates.json"));assert len(paths)==1
        signatures.extend(dhash(Image.open(paths[0].parent/r["path"])) for r in json.loads(paths[0].read_text()))
    rows=[];seen=set();errors=[]
    observer=sha(b"metmuseum-openaccess:institution-photographs")
    for category in ("Socks","Stockings","Shoes","Boots"):
        count=0
        try:
            query=urllib.parse.urlencode(dict(q=category[:-1],hasImages="true",departmentId=8,limit=100,offset=0))
            # Met retired v1/search on 2026-10-01; use the paginated successor.
            hits=json.loads(get(BASE+"v1.1/search?"+query,4000000))
            if not isinstance(hits,dict) or "objectIDs" not in hits:raise ValueError("unexpected Met search response")
            print("search",category,"total",hits.get("total"),flush=True)
            for oid in (hits.get("objectIDs") or [])[:100]:
                if count>=10:break
                if oid in seen:continue
                seen.add(oid)
                try:
                    metadata=json.loads(get(BASE+"v1/objects/"+str(oid),2000000));time.sleep(.2)
                    if metadata.get("isPublicDomain") is not True or metadata.get("rightsAndReproduction"):continue
                    if not any(word in (metadata.get("title","")+" "+metadata.get("objectName","")).casefold() for word in ("sock","stocking","shoe","boot")):continue
                    url=metadata.get("primaryImageSmall","")
                    if not url:continue
                    raw=get(url,8000000);im=Image.open(io.BytesIO(raw));im.load();im=im.convert("RGB")
                    if min(im.size)<160:continue
                    signature=dhash(im)
                    if any((signature^s).bit_count()<=6 for s in signatures):continue
                    signatures.append(signature);fid=str(1000000000+oid);path="images/"+fid+".jpg";im.save(out/path,quality=94)
                    rows.append(dict(id=fid,photo_id=str(-5000000000-oid),category="Museum "+category,title=metadata["title"],
                        source=metadata["objectURL"],media_url=url,license="CC0-1.0",license_url="https://creativecommons.org/publicdomain/zero/1.0/",
                        photographer="The Metropolitan Museum of Art",credit=metadata.get("creditLine",""),artist=metadata.get("artistDisplayName",""),
                        rights_evidence="Met Open Access CC0 policy; per-object isPublicDomain=true, supplied Open Access primary image and no rights/reproduction restriction",
                        rights_policy="https://www.metmuseum.org/hubs/open-access",object_id=oid,metadata=metadata,
                        observer_id=observer,observer_source="metmuseum",split="train",sha256=sha(raw),normalized_sha256=sha(im.resize((64,64)).tobytes()),
                        path=path,review="pending",partition="train_only_extension",training_allowed=False,test_allowed=False))
                    count+=1;time.sleep(.3)
                except Exception as exc:errors.append(dict(object_id=oid,error=type(exc).__name__+": "+str(exc)[:160]))
        except Exception as exc:
            errors.append(dict(category=category,error=type(exc).__name__+": "+str(exc)[:160]))
            print("search failure",category,type(exc).__name__,str(exc)[:160],flush=True)
        print("category",category,"candidates",count,flush=True)
    for index,r in enumerate(rows):r["review_index"]=index
    (out/"candidates.json").write_text(json.dumps(rows,indent=2))
    print("CANDIDATE_MANIFEST_SHA256 "+sha((out/"candidates.json").read_bytes()),flush=True)
    (out/"intake_report.json").write_text(json.dumps(dict(candidates=len(rows),errors=errors,research_only=True,shipping_allowed=False,
        limits="Historical costume objects photographed in a museum style; not modern field photos. Institution group is train-only."),indent=2))
    for start in range(0,len(rows),12):
        page=Image.new("RGB",(960,840),"white");draw=ImageDraw.Draw(page)
        for cell,r in enumerate(rows[start:start+12]):
            x=cell%4*240;y=cell//4*280;im=Image.open(out/r["path"]);im.thumbnail((232,232));page.paste(im,(x+(240-im.width)//2,y))
            draw.text((x+4,y+234),f"{start+cell:03d} "+r["id"]+" "+r["category"][:16],fill="black")
            draw.text((x+4,y+250),"train; CC0-1.0",fill="black")
        path=out/f"contact_{start//12:02d}.jpg";page.save(path,quality=88);print("CONTACT_SHEET "+base64.b64encode(path.read_bytes()).decode(),flush=True)
    if len(rows)<8:
        print("INTAKE_ERRORS "+json.dumps(errors[:20]),flush=True)
        raise SystemExit("Insufficient public-domain costume photos; do not fit.")
if __name__=="__main__":main()
