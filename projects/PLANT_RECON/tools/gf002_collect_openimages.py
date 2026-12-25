#!/usr/bin/env python3
"""Open Images V7 attributed object-photo development candidates; no approvals.
Provider's metadata are historical license claims; current source check still required.
Dataset copies are not original photographer files. No use for locked evaluation."""
import csv,hashlib,json,pathlib,sys,time,urllib.request,urllib.error,urllib.parse,io,collections
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import inspect,read_csv,write_csv
from PIL import Image,ImageOps
BASE="https://storage.googleapis.com/openimages/"
META=BASE+"2018_04/validation/validation-images-with-rotation.csv"
CLASSES=BASE+"v7/oidv7-class-descriptions-boxable.csv"
BOX=BASE+"v5/validation-annotations-bbox.csv"
POLICY=BASE+"web/download_v7.html"
CATEGORIES={"Chair","Spoon","Fork","Mug","Coffee cup","Cup","Shoe","Scissors","Hammer","Computer keyboard","Computer mouse","Bicycle","Bottle","Mobile phone","Laptop","Toothbrush","Wrench","Clock","Backpack","Umbrella","Frying pan","Kettle","Book","Desk","Table","Remote control","Refrigerator","Washing machine","Door","Screwdriver"}
BLOCK={"Person","Man","Woman","Boy","Girl","Human face","Plant","Tree","Flower","Flowerpot","Houseplant","Grass","Mushroom"}
UA="PlantRecon-GF002/1.3 (bounded dataset review)"
def get(url,cap):
    h=urllib.parse.urlsplit(url).hostname
    if h not in {"storage.googleapis.com","open-images-dataset.s3.amazonaws.com"}:raise ValueError("invalid provider")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=30) as response:
        if urllib.parse.urlsplit(response.geturl()).hostname!=h:raise ValueError("invalid redirect")
        raw=response.read(cap+1)
    if len(raw)>cap:raise ValueError("too large")
    return raw
def run(frozen,out):
    out.mkdir();(out/"images").mkdir()
    old=read_csv(frozen);assert len(old)==9107
    sigs=[int(r["dhash"],16) for r in old if len(r.get("dhash",""))==16];hashes={r["sha256"] for r in old}
    names=dict(csv.reader(io.StringIO(get(CLASSES,200000).decode("utf-8-sig"))))
    byid={};blocked=set()
    for row in csv.DictReader(io.StringIO(get(BOX,60_000_000).decode("utf-8-sig"))):
        name=names.get(row["LabelName"],"");iid=row["ImageID"]
        if name in BLOCK:blocked.add(iid)
        area=(float(row["XMax"])-float(row["XMin"]))*(float(row["YMax"])-float(row["YMin"]))
        if name in CATEGORIES and area>=.35 and row.get("IsGroupOf")!="1" and row.get("IsDepiction")!="1":
            if iid not in byid or area>byid[iid][1]:byid[iid]=(name,area)
    pool=collections.defaultdict(list)
    for r in csv.DictReader(io.StringIO(get(META,60_000_000).decode("utf-8-sig"))):
        iid=r["ImageID"];lic=urllib.parse.urlsplit(r.get("License",""))
        if iid not in byid or iid in blocked or not r.get("Author","").strip() or not r.get("AuthorProfileURL") or not r.get("OriginalLandingURL"):continue
        if lic.hostname not in {"creativecommons.org","www.creativecommons.org"} or not lic.path.startswith("/licenses/by/"):continue
        if urllib.parse.urlsplit(r["OriginalLandingURL"]).scheme not in {"http","https"}:continue
        pool[byid[iid][0]].append(r)
    rows=[];holds=[];authors=set();counts=collections.Counter()
    stop=False
    for round_no in range(15):
        for cat in sorted(pool):
            if stop or len(rows)>=100:break
            if counts[cat]>=5 or round_no>=len(pool[cat]):continue
            r=pool[cat][round_no];iid=r["ImageID"];author=r["AuthorProfileURL"].strip().lower().rstrip("/")
            if author in authors:continue
            try:
                url="https://open-images-dataset.s3.amazonaws.com/validation/"+iid+".jpg"
                raw=get(url,8_000_000);sha=hashlib.sha256(raw).hexdigest()
                if sha in hashes:raise ValueError("exact duplicate")
                w,h,sig,ext=inspect(raw)
                if any((sig^x).bit_count()<=8 for x in sigs):raise ValueError("near duplicate")
                with Image.open(io.BytesIO(raw)) as im:
                    im=ImageOps.exif_transpose(im).convert("RGB");im.thumbnail((512,512));buf=io.BytesIO();im.save(buf,format="JPEG",quality=85);preview=buf.getvalue()
                rel="images/"+sha+".jpg";(out/rel).write_bytes(preview)
                rows.append(dict(photo_id="openimages:"+iid,category=cat,author=r["Author"],author_profile=r["AuthorProfileURL"],title=r.get("Title",""),source=r["OriginalLandingURL"],original_url=r.get("OriginalURL",""),dataset_image_url=url,source_license=r["License"],source_metadata=META,source_annotations=BOX,source_policy=POLICY,original_md5_metadata=r.get("OriginalMD5",""),dataset_copy_sha256=sha,derived_sha256=hashlib.sha256(preview).hexdigest(),dhash=f"{sig:016x}",width=w,height=h,path=rel,observer_group=hashlib.sha256(("openimages:"+author).encode()).hexdigest()[:24],partition="development_only",rights_status="historical_attribution_current_source_pending",visual_status="pending_frame_review",training_allowed="no",test_allowed="no",production_approved="no"))
                authors.add(author);hashes.add(sha);sigs.append(sig);counts[cat]+=1
            except urllib.error.HTTPError as e:
                holds.append({"image":iid,"reason":"HTTP "+str(e.code)})
                if e.code==429:stop=True
            except (OSError,ValueError,KeyError) as e:holds.append({"image":iid,"reason":str(e)})
            time.sleep(.15)
        if stop or len(rows)>=100:break
    if rows:write_csv(out/"manifest.csv",rows,list(rows[0]))
    if holds:write_csv(out/"holds.csv",holds,["image","reason"])
    report={"actual_development_copies":len(rows),"categories":dict(counts),"distinct_author_profiles":len(authors),"holds":len(holds),"production_approvals":0,"note":"Open Images historical image license metadata, not current per-image approval. No original bytes claim. All development-only."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report))
if __name__=="__main__":run(pathlib.Path(sys.argv[1]),pathlib.Path(sys.argv[2]))
