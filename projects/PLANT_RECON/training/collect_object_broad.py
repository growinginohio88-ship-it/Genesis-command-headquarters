#!/usr/bin/env python3
"""Bounded rights-checked everyday-object photo intake. Visual review precedes fitting."""
import argparse, base64, hashlib, html, io, itertools, json, re, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageDraw
CATEGORIES = (
 "Socks", "Shoes", "Boots", "Slippers", "Sandals", "Footwear",
 "Knitted socks", "Bricks", "Brick walls", "Masonry", "Concrete blocks",
 "Concrete", "Denim", "Textiles", "Cloth", "Fabrics", "Computer keyboards",
 "Computer mice", "Smartphones", "Stationery", "Cutlery", "Kitchen utensils",
 "Hand tools", "Plastic bottles", "Mugs", "Household objects")
UA="Genesis-PlantRecon/1.0 (bounded training intake; https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)"
def sha(data):return hashlib.sha256(data).hexdigest()
def get(url,cap):
    p=urllib.parse.urlsplit(url)
    if p.scheme!="https" or p.hostname not in ("commons.wikimedia.org","upload.wikimedia.org"):
        raise ValueError("unapproved source")
    req=urllib.request.Request(url,headers={"User-Agent":UA})
    with urllib.request.urlopen(req,timeout=25) as r:
        if urllib.parse.urlsplit(r.geturl()).hostname not in ("commons.wikimedia.org","upload.wikimedia.org"):
            raise ValueError("unapproved redirect")
        data=r.read(cap+1)
    if len(data)>cap:raise ValueError("response exceeds size bound")
    return data
def plain(s):return html.unescape(re.sub(r"<[^>]*>"," ",s or "")).strip()
def value(meta,key):return plain(str(meta.get(key,{}).get("value","")))
def license_for(meta):
    short=value(meta,"LicenseShortName");u=urllib.parse.urlsplit(value(meta,"LicenseUrl"))
    if u.hostname not in ("creativecommons.org","www.creativecommons.org"):return None
    path=u.path.rstrip("/")
    match=re.fullmatch(r"/licenses/by/(1\.0|2\.0|2\.5|3\.0|4\.0)(?:/deed\.en)?",path)
    if match and short=="CC BY "+match.group(1):
        version=match.group(1)
        return "CC-BY-"+version,"https://creativecommons.org/licenses/by/"+version+"/"
    if short in ("CC0","CC0 1.0") and path in ("/publicdomain/zero/1.0","/publicdomain/zero/1.0/deed.en"):
        return "CC0-1.0","https://creativecommons.org/publicdomain/zero/1.0/"
    return None
def split_for_author(author):
    number=int(sha(("everyday-v1:"+author).encode())[:8],16)%10
    return "train" if number<7 else "val" if number<9 else "test"
def category_pages(category):
    params=dict(action="query",generator="categorymembers",gcmtitle="Category:"+category,gcmtype="file",gcmlimit=50,
        prop="imageinfo",iiprop="url|mime|extmetadata|user",iiurlwidth=640,format="json",formatversion=2)
    for _ in range(2):
        time.sleep(1)
        data=json.loads(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(params),4000000))
        if "error" in data:raise ValueError(str(data["error"]))
        yield from data.get("query",{}).get("pages",[])
        if "continue" not in data:break
        params.update(data["continue"])
def search_pages(category):
    params=dict(action="query",generator="search",gsrsearch=category+" filetype:bitmap",gsrnamespace=6,gsrlimit=50,
        prop="imageinfo",iiprop="url|mime|extmetadata|user",iiurlwidth=640,format="json",formatversion=2)
    for _ in range(3):
        time.sleep(1)
        data=json.loads(get("https://commons.wikimedia.org/w/api.php?"+urllib.parse.urlencode(params),4000000))
        if "error" in data:raise ValueError(str(data["error"]))
        yield from data.get("query",{}).get("pages",[])
        if "continue" not in data:break
        params.update(data["continue"])

def main():
    p=argparse.ArgumentParser();p.add_argument("--out",required=True);p.add_argument("--prior",nargs="+",required=True);a=p.parse_args()
    out=Path(a.out);(out/"images").mkdir(parents=True,exist_ok=True)
    prior=[]
    for directory in a.prior:
        paths=list(Path(directory).rglob("candidates.json"))
        if len(paths)!=1:raise ValueError("prior intake is ambiguous")
        prior.extend({**r,"prior_path":str(paths[0].parent/r["path"])} for r in json.loads(paths[0].read_text()))
    def dhash(image):
        pixels=list(image.convert("L").resize((9,8)).getdata())
        return sum(int(pixels[y*9+x]>pixels[y*9+x+1]) << (y*8+x) for y in range(8) for x in range(8))
    signatures=[dhash(Image.open(r["prior_path"])) for r in prior]
    blocked_authors={r["observer_id"] for r in prior if r["split"]!="train"}
    rows=[];errors=[];hashes={r["sha256"] for r in prior}|{r["normalized_sha256"] for r in prior};ids={r["id"] for r in prior}
    for category in CATEGORIES:
        accepted=0
        try:
            for page in itertools.chain(category_pages(category), search_pages(category)):
                if accepted>=6:break
                fid=str(page.get("pageid",""));info=(page.get("imageinfo") or [{}])[0];meta=info.get("extmetadata",{})
                license=license_for(meta);author=value(meta,"Artist");credit=value(meta,"Credit")
                if not fid or fid in ids or not license or not author or info.get("mime") not in ("image/jpeg","image/png"):continue
                if value(meta,"Restrictions"):continue
                text=" ".join((page.get("title",""),value(meta,"ImageDescription"),json.dumps(meta))).casefold()
                if any(word in text for word in ("inaturalist","illustration","diagram","drawing","scan of","screenshot")):continue
                group=sha(("commons-author:"+re.sub(r"\s+"," ",author.casefold())).encode())
                if group in blocked_authors or split_for_author(group)!="train":continue
                url=info.get("thumburl") or info.get("url","")
                try:
                    raw=get(url,6000000)
                    image=Image.open(io.BytesIO(raw));image.load()
                    if min(image.size)<160:continue
                    image=image.convert("RGB");digest=sha(raw)
                    normalized=sha(image.resize((64,64)).tobytes())
                    signature=dhash(image)
                    if digest in hashes or normalized in hashes or any((signature^v).bit_count()<=6 for v in signatures):continue
                    group=sha(("commons-author:"+re.sub(r"\s+"," ",author.casefold())).encode())
                    name=f"images/{fid}.jpg";image.save(out/name,quality=94)
                    rows.append(dict(id=fid,photo_id=str(-3000000-int(fid)),category=category,title=page.get("title",""),
                        source=info.get("descriptionurl",""),media_url=info.get("url",""),license=license[0],license_url=license[1],
                        photographer=author,credit=credit,rights_evidence="Explicit per-file Commons license, creator, title and source retained; supplied credit and notices retained. Credit field may be absent.",observer_id=group,split=split_for_author(group),
                        sha256=digest,normalized_sha256=normalized,path=name,review="pending",partition="train_only_extension",
                        training_allowed=False,test_allowed=False))
                    hashes.update((digest,normalized));signatures.append(signature);ids.add(fid);accepted+=1
                except Exception as error:
                    errors.append(dict(category=category,id=fid,error=type(error).__name__+": "+str(error)[:160]))
                time.sleep(.4)
        except Exception as error:
            errors.append(dict(category=category,error=type(error).__name__+": "+str(error)[:160]))
        print("category",category,"candidates",accepted,flush=True)
    for index,row in enumerate(rows):row["review_index"]=index
    (out/"candidates.json").write_text(json.dumps(rows,indent=2))
    print("CANDIDATE_MANIFEST_SHA256 "+sha((out/"candidates.json").read_bytes()),flush=True)
    (out/"intake_report.json").write_text(json.dumps(dict(candidates=len(rows),categories={c:sum(r["category"]==c for r in rows) for c in CATEGORIES},errors=errors,
        research_only=True,shipping_allowed=False,note="Weak category labels; not authorized for fitting until per-image visual review."),indent=2))
    # Contact sheets contain only these public, licensed candidates. No user photos.
    for start in range(0,len(rows),12):
        page=Image.new("RGB",(960,840),"white");draw=ImageDraw.Draw(page)
        for cell,row in enumerate(rows[start:start+12]):
            x=(cell%4)*240;y=(cell//4)*280
            im=Image.open(out/row["path"]).convert("RGB");im.thumbnail((232,232))
            page.paste(im,(x+(240-im.width)//2,y))
            draw.text((x+4,y+234),f"{start+cell:03d} "+row["id"]+" "+row["category"][:16],fill="black")
            draw.text((x+4,y+250),row["split"]+"; "+row["license"],fill="black")
        path=out/f"contact_{start//12:02d}.jpg";page.save(path,quality=88)
        print("CONTACT_SHEET "+base64.b64encode(path.read_bytes()).decode(),flush=True)
    if len(rows)<24:raise SystemExit("Too few independent training candidates; inspect source errors.")
if __name__=="__main__":main()
