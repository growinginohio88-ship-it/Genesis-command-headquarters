#!/usr/bin/env python3
"""Bounded Wikimedia Commons external backyard photo discovery and APK feature extraction.
Research candidates only. No automatic promotion, no raw images saved.
"""
import argparse,collections,datetime,hashlib,html,io,json,re,time,urllib.parse,urllib.request,zipfile
from pathlib import Path
import numpy as np
from PIL import Image
from ai_edge_litert.interpreter import Interpreter
from embed_shard import preprocess
from extend_backyard_supplement import one,sha,read

API="https://commons.wikimedia.org/w/api.php"
UA="PlantReconResearch/1.0 (https://github.com/growinginohio88-ship-it/Genesis-command-headquarters; bounded plant-photo research)"
LIMIT=80
def plain(s):
    return html.unescape(re.sub(r"<[^>]*>"," ",s or "")).strip()
def get(url,maxbytes):
    req=urllib.request.Request(url,headers={"User-Agent":UA,"Accept":"*/*"})
    with urllib.request.urlopen(req,timeout=30) as f:
        final=urllib.parse.urlsplit(f.geturl())
        assert final.scheme=="https" and final.hostname in ("commons.wikimedia.org","upload.wikimedia.org")
        data=f.read(maxbytes+1)
    if len(data)>maxbytes:raise ValueError("response exceeds bound")
    return data
def api(params):
    time.sleep(1)
    return json.loads(get(API+"?"+urllib.parse.urlencode(dict(params,format="json",formatversion=2,maxlag=5)),4_000_000))
def items(category,pages):
    params={"action":"query","generator":"categorymembers","gcmtitle":"Category:"+category,"gcmtype":"file","gcmlimit":50,
            "prop":"imageinfo","iiprop":"url|mime|sha1|extmetadata|user","iiurlwidth":480}
    for _ in range(pages):
        r=api(params)
        if "error" in r:raise ValueError(str(r["error"]))
        yield from r.get("query",{}).get("pages",[])
        if "continue" not in r:break
        params.update(r["continue"])
def license_ok(url):
    u=urllib.parse.urlsplit(url.strip())
    if u.scheme not in ("https","http") or u.hostname!="creativecommons.org":return False
    return bool(re.fullmatch(r"/(?:licenses/by/(?:1\.0|2\.0|2\.5|3\.0|4\.0)|publicdomain/zero/1\.0)/?",u.path))
def main():
    p=argparse.ArgumentParser()
    for k in ("apk","manifest","prior","out"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--pages",type=int,default=4);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    prior=json.loads(one(a.prior,"backyard-supplement.json").read_text())
    assert prior["research_only"] and not prior["shipping_allowed"]
    apk=one(a.apk,"app-debug.apk");assert apk.stat().st_size<=100000000
    classes=read(one(a.manifest,"classes.csv"))
    with zipfile.ZipFile(apk) as z:
        pre="assets/research-genesis/"
        meta=json.loads(z.read(pre+"joint_eval.json"));model=z.read(pre+"species.tflite");gate=z.read(pre+"gate.tflite")
    assert meta["research_only"] and not meta["shipping_allowed"]
    assert sha(model)==meta["selected_sha256"]==prior["source_graph_sha256"] and sha(gate)==meta["gate_sha256"]==prior["gate_sha256"]
    assert sha(apk.read_bytes())==prior["source_apk_sha256"] and meta["labels_sha256"]==prior["labels_sha256"]
    rt=Interpreter(model_content=model,num_threads=4);rt.allocate_tensors()
    gt=Interpreter(model_content=gate,num_threads=2);gt.allocate_tensors()
    def infer(runtime,x):
        i=runtime.get_input_details()[0];o=runtime.get_output_details()[0]
        runtime.set_tensor(i["index"],(x.astype(np.float32)/255)[None]);runtime.invoke()
        return runtime.get_tensor(o["index"])[0].copy()
    seen_file=set();seen_sha=set();seen_norm=set();seen_author_taxon=set()
    # Match the existing feature corpus's known byte/normalized hashes, not just source IDs.
    for sp in ("train","val","new_holdout"):
        for r in json.loads(one(a.prior,sp+"-attribution.json").read_text()):
            seen_sha.add(r["image_sha256"]);seen_norm.add(r["normalized_sha256"])
    rows=[];X=[];P=[];GP=[];summaries=[]
    for tax in prior["taxa"]:
        name=tax["taxon"];accepted=0;skipped=collections.Counter();errors=[]
        try:
            for page in items(name,a.pages):
                if accepted>=LIMIT:break
                title=page.get("title","")
                ii=(page.get("imageinfo") or [{}])[0];md=ii.get("extmetadata",{})
                def v(key):return str(md.get(key,{}).get("value",""))
                lic=v("LicenseUrl");artist=plain(v("Artist"));credit=plain(v("Credit"))
                desc=plain(v("ImageDescription"));restrictions=plain(v("Restrictions"))
                uploader=str(ii.get("user","")).strip()
                # Direct exact scientific-name category plus explicit name in title or description.
                if name.casefold() not in (title+" "+desc).casefold():skipped["unconfirmed_name"]+=1;continue
                if not license_ok(lic) or not artist or not credit or restrictions:skipped["rights_metadata"]+=1;continue
                if credit.casefold() not in ("own work","own work by uploader"):skipped["non_own_work"]+=1;continue
                allmeta=" ".join([title,desc,artist,credit,uploader,json.dumps(md)]).casefold()
                if any(x in allmeta for x in ("inaturalist","inat observation","herbarium","illustration","botanical plate","microscope","micrograph","specimen sheet","distribution map","flickr")):skipped["source_or_image_type"]+=1;continue
                if ii.get("mime") not in ("image/jpeg","image/png"):skipped["mime"]+=1;continue
                fileid=str(page.get("pageid",""));author=re.sub(r"\W+","",artist.casefold())
                if not fileid or not author or not uploader or fileid in seen_file or (author,name) in seen_author_taxon:skipped["duplicate_group"]+=1;continue
                url=ii.get("thumburl") or ii.get("url")
                u=urllib.parse.urlsplit(url or "")
                if u.scheme!="https" or u.hostname!="upload.wikimedia.org":skipped["host"]+=1;continue
                try:
                    time.sleep(.5);data=get(url,8_000_000);im=preprocess(data);digest=sha(data);norm=sha(im.tobytes())
                    if digest in seen_sha or norm in seen_norm:skipped["duplicate_bytes"]+=1;continue
                    pred=infer(rt,im);g=infer(gt,im)
                    assert pred.shape==(len(classes)+2+768,) and g.shape==(4,) and np.isfinite(pred).all() and np.isfinite(g).all()
                except Exception as e:
                    skipped["image_or_inference_failure"]+=1
                    if len(errors)<10:errors.append(type(e).__name__+": "+str(e)[:180])
                    continue
                group=sha(("commons-author:"+author).encode())
                rows.append(dict(name=name,source="wikimedia_commons",source_id=fileid,source_url=ii.get("descriptionurl"),media_url=ii.get("url"),
                    exact_license_url=lic,artist=artist,credit=credit,uploader=uploader,group=group,description=desc,source_sha1=ii.get("sha1"),
                    image_sha256=digest,normalized_sha256=norm,retrieved_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                    split="unassigned",region="unverified",label_review="pending",rights_review="pending"))
                X.append(pred[-768:].astype(np.float16));P.append(pred[:-768].astype(np.float16));GP.append(g)
                seen_file.add(fileid);seen_author_taxon.add((author,name));seen_sha.add(digest);seen_norm.add(norm);accepted+=1
        except Exception as e:errors.append(type(e).__name__+": "+str(e)[:180])
        item=dict(taxon=name,candidate_photos=accepted,skipped=dict(skipped),errors=errors);summaries.append(item);print(json.dumps(item),flush=True)
    report=dict(research_only=True,shipping_allowed=False,source="Wikimedia Commons",source_apk_sha256=sha(apk.read_bytes()),
        source_graph_sha256=meta["selected_sha256"],gate_sha256=meta["gate_sha256"],labels_sha256=meta["labels_sha256"],
        candidates=len(rows),taxa=summaries,limitations=["Exact name in direct category and image metadata is not botanical verification.",
        "CC0/CC BY URL and own-work claim are preliminary rights evidence, not ownership clearance.",
        "No cross-platform identity or near-duplicate audit yet; never count these as independent test samples or fit data without review.",
        "No region inferred; no accuracy claim; no raw photos stored."])
    (a.out/"commons-evidence.json").write_text(json.dumps(report,indent=2)+"\n")
    (a.out/"commons-candidate-attribution.json").write_text(json.dumps(rows,indent=2)+"\n")
    if rows:np.savez_compressed(a.out/"commons-candidate-features.npz",X=np.stack(X),P=np.stack(P),GP=np.stack(GP))
    print("External candidate features:",len(rows),flush=True)
if __name__=="__main__":main()
