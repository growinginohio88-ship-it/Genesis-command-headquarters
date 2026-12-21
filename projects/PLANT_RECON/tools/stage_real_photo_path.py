#!/usr/bin/env python3
"""Stage rights-attributed, checksum-verified held-out photo cases and candidate models for private emulator tests."""
import argparse,csv,hashlib,json,pathlib,re,shutil,sys,tempfile,time,urllib.parse,urllib.request
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from evaluate_iris9 import download as download_iris
ROUTER_REV="c662e59"
ROUTER_SHA="737cc59e597533af311d650a7b379375449c3df6e2bc0877fd79b19d68adf6c4"
def get(url,limit):
    req=urllib.request.Request(url,headers={"User-Agent":"PlantRecon-offline-proof/0.1"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=45) as response: raw=response.read(limit+1)
            if len(raw)>limit: raise ValueError("input exceeds limit")
            return raw
        except OSError:
            if attempt==2: raise
            time.sleep(2**attempt)
def main():
    p=argparse.ArgumentParser();p.add_argument("provenance",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args()
    root=a.out;root.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        directory=pathlib.Path(tmp);download_iris(directory)
        shutil.copyfile(directory/"plants.tflite",root/"species.tflite")
        ids=(directory/"labels.txt").read_text().split()
        meta=json.loads((directory/"model.json").read_text())
        names=[meta["species"][k] for k in ids]
        if len(names)!=1569 or len(set(names))!=1569 or any("\n" in x or "\t" in x for x in names):raise ValueError("invalid labels")
        (root/"labels.txt").write_text("\n".join(names)+"\n",encoding="utf-8")
    base=f"https://huggingface.co/kindwise/router.tiny/resolve/{ROUTER_REV}/"
    router=get(base+"model.optimized.tflite",16_000_000)
    if hashlib.sha256(router).hexdigest()!=ROUTER_SHA:raise ValueError("router integrity mismatch")
    if get(base+"classes.txt",1024).decode().split()!=["crop","human","insect","mushroom","plant","unhealthy_plant"]:raise ValueError("router label order changed")
    (root/"router.tflite").write_bytes(router)
    cases=[];seen=set()
    with a.provenance.open(newline="",encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["split"]!="test":continue
            if row["license"] not in ("CC0-1.0","CC-BY-4.0") or not row["attribution"].strip():raise ValueError("unapproved photo rights")
            oid=row["observation_id"];digest=row["sha256"];url=row["photo_url"]
            if oid in seen or not re.fullmatch(r"[0-9a-f]{64}",digest):raise ValueError("duplicate case or invalid digest")
            seen.add(oid)
            parts=urllib.parse.urlparse(url)
            if parts.scheme!="https" or parts.hostname not in ("inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org","www.inaturalist.org","upload.wikimedia.org"):raise ValueError("invalid photo host")
            raw=get(url,4_000_000)
            if hashlib.sha256(raw).hexdigest()!=digest:raise ValueError("photo integrity changed: "+oid)
            filename=f"photo_{len(cases):04d}.jpg"
            (root/filename).write_bytes(raw)
            fields=[oid,row["scientific_name"],row["stratum"],filename,digest]
            if any("\n" in v or "\t" in v for v in fields):raise ValueError("invalid case metadata")
            cases.append("\t".join(fields))
            time.sleep(.5)
    if len(cases)<20:raise ValueError("insufficient held-out photos")
    (root/"cases.tsv").write_text("\n".join(cases)+"\n",encoding="utf-8")
    print(f"Staged {len(cases)} held-out photos; candidate models are private evaluation inputs, not APK assets")
if __name__=="__main__":main()
