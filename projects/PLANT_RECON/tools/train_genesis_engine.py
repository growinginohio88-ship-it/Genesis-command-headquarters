#!/usr/bin/env python3
"""Genesis Botanical Engine trainer (PR-NA-04), runs on an ordinary laptop CPU.

Frozen MobileNetV3-Large backbone (Keras, ImageNet-1k weights, Apache 2.0; no
iNaturalist data) + species head trained here on our licensed photos.
Exports one LiteRT model in the app's existing format (float32 NHWC in,
probabilities out), a label map and a manifest.

Modes
  research : every proposed live photo not rejected by a reviewer. Pending-review
             data, so the result is RESEARCH ONLY and never shippable.
  reviewed : only photos a person approved in pr_na02_review.py.
Splits are fixed per (species, photographer) by hash, so one photographer's
photos never appear in two partitions. Calibration chooses the head and the
abstention thresholds; the test partition is used once, for the final numbers.
"""
import argparse, collections, csv, datetime, hashlib, json, math, re, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps

SEED="genesis-split-v1"; SIZE=224; CROP=0.875; MAXSIDE=640
REJECT={"wrong","notplant","quality","duplicate","licence"}

def split_of(species,author):
    h=int(hashlib.sha256(f"{SEED}|{species}|{author.strip().casefold()}".encode()).hexdigest(),16)%100
    return "train" if h<70 else "calibration" if h<85 else "test"

def latest_decisions(store):
    d={}; f=store/"review"/"review_decisions.csv"
    if f.exists():
        for r in csv.DictReader(f.open(encoding="utf-8",newline="")):
            if r["decision"]=="undone": d.pop(r["sha256"],None)
            else: d[r["sha256"]]=r["decision"]
    return d

def collect(store,mode):
    dec=latest_decisions(store); rows=[]; seen=set(); stats=collections.Counter()
    for man in sorted(store.glob("runs/*/*/stage3/proposed_manifest.csv")):
        src=man.parent.parent; orig={p.stem:p for p in (src/"originals").glob("*")} if (src/"originals").exists() else {}
        for r in csv.DictReader(man.open(encoding="utf-8",newline="")):
            sha=r["sha256"]
            if sha in seen or sha not in orig: continue
            seen.add(sha); d=dec.get(sha)
            if d in REJECT: stats["rejected_by_reviewer"]+=1; continue
            if mode=="reviewed" and d!="approve": stats["not_approved"]+=1; continue
            r["file"]=str(orig[sha]); r["split"]=split_of(r["scientific_name"],r["observer_candidate"]); r["approved"]=d=="approve"
            rows.append(r)
    # cross-run near-duplicate removal within a species (stage 3 only sees one run)
    out=[]; by=collections.defaultdict(list)
    for r in sorted(rows,key=lambda r:r["sha256"]):
        h=int(r["dhash"],16)
        if any(bin(h^k).count("1")<=6 for k in by[r["scientific_name"]]): stats["cross_run_near_duplicates"]+=1; continue
        by[r["scientific_name"]].append(h); out.append(r)
    return out,stats

def load_rgb(path):
    """Mirror the app: EXIF upright, longest side <= 640, then Preprocessor.toInput."""
    with Image.open(path) as im:
        im.draft("RGB",(MAXSIDE*2,MAXSIDE*2)); im=ImageOps.exif_transpose(im).convert("RGB")
        s=min(1.0,MAXSIDE/max(im.size))
        if s<1: im=im.resize((max(1,int(im.width*s)),max(1,int(im.height*s))),Image.BILINEAR)
        return np.asarray(im,dtype=np.float64)
def to_input(a,size=None,crop=None):
    """Exact port of Recognition.kt Preprocessor.toInput (square target, ZERO_TO_255).
    size/crop default to the module's SIZE/CROP at call time, so a trainer may change SIZE."""
    size=size or SIZE; crop=crop or CROP
    h,w,_=a.shape; side=min(w,h)*crop; x0=(w-side)/2; y0=(h-side)/2
    sy=np.clip(y0+(np.arange(size)+.5)*side/size-.5,0,h-1); sx=np.clip(x0+(np.arange(size)+.5)*side/size-.5,0,w-1)
    yA=sy.astype(int); yB=np.minimum(yA+1,h-1); fy=(sy-yA)[:,None,None]
    xA=sx.astype(int); xB=np.minimum(xA+1,w-1); fx=(sx-xA)[None,:,None]
    top=a[yA][:,xA]*(1-fx)+a[yA][:,xB]*fx; bot=a[yB][:,xA]*(1-fx)+a[yB][:,xB]*fx
    return (top*(1-fy)+bot*fy).astype(np.float32)

BACKBONES={  # all Keras applications, ImageNet-1k weights, Apache-2.0; all take 0..255 RGB input
    "mobilenetv3large":("MobileNetV3Large",dict(include_preprocessing=True)),
    "efficientnetv2b0":("EfficientNetV2B0",dict(include_preprocessing=True)),
    "efficientnetv2b1":("EfficientNetV2B1",dict(include_preprocessing=True)),
    "efficientnetv2b2":("EfficientNetV2B2",dict(include_preprocessing=True)),
}
def backbone(name="mobilenetv3large"):
    import tensorflow as tf
    cls,kw=BACKBONES[name]
    return getattr(tf.keras.applications,cls)(input_shape=(SIZE,SIZE,3),include_top=False,pooling="avg",weights="imagenet",**kw)

def embed(rows,cache_path,bb,batch=32):
    cache=dict(np.load(cache_path,allow_pickle=False)) if cache_path.exists() else {}
    need=[r for r in rows if r["sha256"] not in cache or r["sha256"]+"_flip" not in cache]; t=time.time(); bad=set()
    for i in range(0,len(need),batch):
        chunk=need[i:i+batch]; xs=[]; ok=[]
        for r in chunk:
            try: xs.append(to_input(load_rgb(r["file"]))); ok.append(r)
            except Exception: bad.add(r["sha256"])
        if not xs: continue
        x=np.stack(xs); e=bb.predict(x,verbose=0); ef=bb.predict(x[:,:,::-1,:].copy(),verbose=0)
        for r,v,vf in zip(ok,e,ef): cache[r["sha256"]]=v.astype(np.float32); cache[r["sha256"]+"_flip"]=vf.astype(np.float32)
        if (i//batch)%20==0: print(f"  embedded {min(i+batch,len(need))}/{len(need)} new photos ({time.time()-t:.0f}s)",flush=True)
    np.savez(cache_path,**cache)
    return cache,bad

def l2(x): return x/np.maximum(np.linalg.norm(x,axis=1,keepdims=True),1e-9)
def softmax(z): z=z-z.max(1,keepdims=True); e=np.exp(z); return e/e.sum(1,keepdims=True)

def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--store",type=Path,required=True); p.add_argument("--out",type=Path,required=True)
    p.add_argument("--mode",choices=["research","reviewed"],default="research")
    p.add_argument("--min-train",type=int,default=8); p.add_argument("--roster",type=Path)
    p.add_argument("--target-precision",type=float,default=0.90)
    p.add_argument("--backbone",choices=sorted(BACKBONES),default="mobilenetv3large")
    a=p.parse_args(); a.out.mkdir(parents=True,exist_ok=False)
    rows,stats=collect(a.store,a.mode); print(f"{len(rows)} photos after review filter and cross-run de-duplication; {dict(stats)}",flush=True)
    n_train=collections.Counter(r["scientific_name"] for r in rows if r["split"]=="train")
    classes=sorted(s for s,n in n_train.items() if n>=a.min_train)
    excluded={s:n for s,n in n_train.items() if n<a.min_train}
    rows=[r for r in rows if r["scientific_name"] in set(classes)]
    print(f"{len(classes)} species with >= {a.min_train} training photos; {len(excluded)} species below that",flush=True)
    if len(classes)<2: raise SystemExit("Not enough species to train")
    bb=backbone(a.backbone); (a.store/"cache").mkdir(exist_ok=True); dim=int(bb.output_shape[-1])
    cache,bad=embed(rows,a.store/"cache"/f"emb_{a.backbone}_224_c0875.npz",bb)
    rows=[r for r in rows if r["sha256"] not in bad]
    idx={s:i for i,s in enumerate(classes)}
    def XY(split,flip=False):
        rs=[r for r in rows if r["split"]==split]
        X=[cache[r["sha256"]] for r in rs]; Y=[idx[r["scientific_name"]] for r in rs]
        if flip: X+= [cache[r["sha256"]+"_flip"] for r in rs]; Y+=Y[:]
        return l2(np.array(X,dtype=np.float32)) if X else np.zeros((0,dim),np.float32),np.array(Y,dtype=int),rs
    Xtr,Ytr,_=XY("train",True); Xca,Yca,_=XY("calibration"); Xte,Yte,rte=XY("test")
    print(f"train {len(Xtr)//2} (+flips), calibration {len(Xca)}, test {len(Xte)}",flush=True)
    from sklearn.linear_model import LogisticRegression
    best=None
    for C in (1,3,10,30):
        m=LogisticRegression(C=C,max_iter=3000).fit(Xtr,Ytr)
        acc=float((m.predict(Xca)==Yca).mean()) if len(Yca) else 0.0
        print(f"  C={C}: calibration top-1 {acc:.3f}",flush=True)
        if best is None or acc>best[0]: best=(acc,C,m)
    _,C,m=best; Zca=Xca@m.coef_.T+m.intercept_
    T=min(np.linspace(.3,5,48),key=lambda t:-np.log(softmax(Zca/t)[np.arange(len(Yca)),Yca]+1e-12).mean()) if len(Yca) else 1.0
    # abstention: smallest score threshold whose accepted calibration answers reach the target precision
    Pca=softmax(Zca/T); top=Pca.max(1); ok=Pca.argmax(1)==Yca; thr=1.0
    for t in np.linspace(.05,.99,95):
        acc=ok[top>=t]
        if len(acc)>=10 and acc.mean()>=a.target_precision: thr=float(t); break
    Pte=softmax((Xte@m.coef_.T+m.intercept_)/T); pred=Pte.argmax(1); top3=np.argsort(-Pte,1)[:,:3]
    acc_mask=Pte.max(1)>=thr
    res={"mode":a.mode,"research_only":a.mode!="reviewed","shipping_allowed":False,
         "created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"backbone":f"Keras {BACKBONES[a.backbone][0]} ImageNet-1k (Apache-2.0), frozen",
         "preprocessing":{"size":SIZE,"crop_fraction":CROP,"max_side_before_crop":MAXSIDE,"scaling":"ZERO_TO_255"},
         "species":len(classes),"species_below_min_train":len(excluded),"photos":{"train":int(len(Xtr)//2),"calibration":int(len(Xca)),"test":int(len(Xte))},
         "head":{"type":"multinomial logistic regression on L2-normalised embeddings","C":C,"temperature":float(T)},
         "test":{"top1":float((pred==Yte).mean()) if len(Yte) else None,"top3":float(np.mean([y in t for y,t in zip(Yte,top3)])) if len(Yte) else None,
                 "abstain_threshold":thr,"answered_fraction":float(acc_mask.mean()) if len(Yte) else None,
                 "precision_when_answering":float((pred[acc_mask]==Yte[acc_mask]).mean()) if acc_mask.any() else None},
         "caveats":["Test photos come from the same public sources as training, not an independent field test.","No non-plant or unknown-species rejection measured yet; the app requires an organism gate before any real model loads.","Pending-review photos may contain wrong labels." if a.mode=="research" else "Human-approved photos only."],
         "review_stats":dict(stats)}
    per=collections.defaultdict(lambda:[0,0])
    for y,pr in zip(Yte,pred): per[classes[y]][0]+=int(y==pr); per[classes[y]][1]+=1
    res["test"]["per_species"]={k:{"correct":v[0],"n":v[1]} for k,v in sorted(per.items())}
    print(json.dumps({k:res[k] for k in ("species","photos","head")}|{"test":{k:v for k,v in res["test"].items() if k!="per_species"}},indent=1),flush=True)
    export(a,classes,m,T,bb,res,rte,Pte)

def export(a,classes,m,T,bb,res,rte,Pte):
    import tensorflow as tf
    keys={}
    if a.roster and a.roster.exists():
        keys={r["scientific_name"]:r["gbif_species_key"] for r in csv.DictReader(a.roster.open(encoding="utf-8"))}
    inp=tf.keras.Input((SIZE,SIZE,3)); f=bb(inp,training=False)
    f=tf.keras.layers.UnitNormalization(axis=-1)(f)
    d=tf.keras.layers.Dense(len(classes)); z=d(f); outp=tf.keras.layers.Softmax()(z)
    d.set_weights([(m.coef_.T/T).astype(np.float32),(m.intercept_/T).astype(np.float32)])
    model=tf.keras.Model(inp,outp)
    write_model(a,classes,model,res,rte,Pte)

def write_model(a,classes,model,res,rte,Pte):
    """Convert a Keras model (0..255 RGB in, probabilities out), check parity against Pte, write app files."""
    import tensorflow as tf
    # float16 weights: dynamic-range int8 changed 7 of 24 top-1 answers on MobileNetV3, which is not acceptable
    conv=tf.lite.TFLiteConverter.from_keras_model(model); conv.optimizations=[tf.lite.Optimize.DEFAULT]
    conv.target_spec.supported_types=[tf.float16]
    tfl=conv.convert()
    it=tf.lite.Interpreter(model_content=tfl); it.allocate_tensors(); i0=it.get_input_details()[0]["index"]; o0=it.get_output_details()[0]["index"]
    diffs=[]; agree=0
    for r,pk in list(zip(rte,Pte))[:48]:
        it.set_tensor(i0,to_input(load_rgb(r["file"]))[None]); it.invoke(); q=it.get_tensor(o0)[0]
        diffs.append(float(np.abs(q-pk).max())); agree+=int(q.argmax()==pk.argmax())
    res["export"]={"tflite_bytes":len(tfl),"quantization":"float16 weights","parity_samples":len(diffs),
                   "max_prob_diff_vs_float":max(diffs) if diffs else None,"top1_agreement":agree}
    if diffs and (agree<len(diffs)-1 or max(diffs)>0.05):
        (a.out/"report.json").write_text(json.dumps(res,indent=1))
        raise SystemExit(f"Exported model does not match the trained model (agreement {agree}/{len(diffs)}, max diff {max(diffs):.3f}); not written")
    (a.out/"model.tflite").write_bytes(tfl)
    ver=datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d%H%M")
    lines=[f"#plant-recon-labelmap format=1 version=genesis-{ver}"]
    for i,s in enumerate(classes):
        tid=re.sub(r"[^a-z0-9]+","_",s.lower()).strip("_")   # same stable id as the content database
        lines.append(f"{i}\t{s}\ttaxon:{tid}")
    lab=("\n".join(lines)+"\n").encode(); (a.out/"labels.txt").write_bytes(lab)
    sha=lambda b:hashlib.sha256(b).hexdigest()
    props=[f"model.id=genesis-botanical-engine",f"model.version={ver}",f"model.file=model.tflite",f"model.sha256={sha(tfl)}",
           f"labels.file=labels.txt",f"labels.version=genesis-{ver}",f"labels.sha256={sha(lab)}","runtime=litert",
           f"input.width={SIZE}",f"input.height={SIZE}","input.scaling=ZERO_TO_255",f"input.cropFraction={CROP}","output.activation=PROBABILITIES",
           "quantization=float16-weights","license=Proprietary Genesis Entertainment; backbone weights Apache-2.0 (Keras applications)",
           f"provenance={res['mode']} mode; training photos CC0/CC BY 4.0/CC BY 2.0/US federal public domain, credits in the private store",
           "db.minSchemaVersion=1",f"threshold.identifyMinScore={res['test']['abstain_threshold']:.3f}","threshold.identifyMinMargin=0.10",
           f"threshold.closeMatchMinScore={max(res['test']['abstain_threshold'],0.5):.3f}","threshold.groupMinScore=0.30","threshold.nonPlantRejectScore=0.50",
           "threshold.possibilityMinScore=0.05","threshold.deepScanMinImages=2",
           f"threshold.evidence=calibration partition, target precision {a.target_precision}; {res['mode']} mode; NOT release-calibrated",
           "synthetic=false","# No gate.* keys: the app will refuse this model until a validated organism gate exists."]
    (a.out/"model.properties").write_text("\n".join(props)+"\n",encoding="utf-8")
    (a.out/"report.json").write_text(json.dumps(res,indent=1))
    print(json.dumps(res["export"],indent=1))
if __name__=="__main__": main()