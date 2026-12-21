#!/usr/bin/env python3
"""Organism gate trainer (PR-NA-04). Four ordered classes, as OrganismGate.kt requires:
0 PLANT, 1 FUNGUS_OR_LICHEN, 2 NON_TARGET, 3 UNKNOWN.

Independent of the species model: a different network (MobileNetV3-Small,
ImageNet-1k, Apache-2.0) and its own head. Input is the app's preprocessing with
cropFraction 1.0 (the gate loader forces that).
UNKNOWN examples are made here from real photos of every class by heavy
degradation (blur, near-black, blown-out, noise, extreme zoom), keeping the
source photo's split, because "too poor to tell" is what that class means.
Thresholds (gate.minimum, gate.margin) are chosen on calibration so that photos
the gate calls PLANT are at least --plant-precision correct; test is used once.
"""
import argparse, collections, datetime, hashlib, json, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
import train_genesis_engine as tg

CLASSES=["PLANT","FUNGUS_OR_LICHEN","NON_TARGET","UNKNOWN"]; SIZE=224

def verified(d,label):
    cand={}
    if not (d/"candidates.jsonl").exists():
        print(f"  skipping {d.name}: no candidates.jsonl yet (still downloading?)",flush=True); return []
    for line in (d/"candidates.jsonl").open(encoding="utf-8"):
        r=json.loads(line); cand[r["photo_id"]]=r.get("observer_candidate") or r.get("attribution","")
    out=[]
    for line in (d/"verified.jsonl").open(encoding="utf-8"):
        try: r=json.loads(line)
        except ValueError: continue   # last line may still be being written

        if r.get("status")=="hold" or "sha256" not in r: continue
        f=d/"originals"/(r["sha256"]+r["suffix"])
        if f.exists(): out.append({"sha256":r["sha256"],"file":str(f),"label":label,"author":cand.get(r["photo_id"],""),"group":r["scientific_name"]})
    return out

def degrade(a,kind,rng):
    im=Image.fromarray(a.astype(np.uint8))
    if kind=="blur": im=im.filter(ImageFilter.GaussianBlur(rng.uniform(.06,.12)*max(im.size)))
    elif kind=="dark": return a*rng.uniform(.02,.07)
    elif kind=="bright": return a*.08+255*.92
    elif kind=="noise": return np.clip(a*.25+np.random.default_rng(rng.randrange(1<<30)).normal(128,70,a.shape),0,255)
    elif kind=="zoom":
        h,w,_=a.shape; s=max(4,int(min(h,w)*.04)); y=rng.randrange(0,h-s); x=rng.randrange(0,w-s)
        im=Image.fromarray(a[y:y+s,x:x+s].astype(np.uint8)).resize((w,h),Image.NEAREST)
    return np.asarray(im,dtype=np.float64)

def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--store",type=Path,required=True); p.add_argument("--gate-data",type=Path,required=True); p.add_argument("--out",type=Path,required=True)
    p.add_argument("--backbone",choices=["mnv3small","mnv3large"],default="mnv3small",
                   help="MobileNetV3 only: the species model uses EfficientNetV2, so the gate stays an independent network")
    p.add_argument("--plant-cap",type=int,default=3000); p.add_argument("--plant-precision",type=float,default=0.98)
    a=p.parse_args(); a.out.mkdir(parents=True,exist_ok=False); rng=random.Random(7)
    plants,_=tg.collect(a.store,"research")
    plants=[r for r in plants if "/herbarium/" not in r["file"].replace("\\","/")]
    rng.shuffle(plants)
    rows=[{"sha256":r["sha256"],"file":r["file"],"label":0,"author":r["observer_candidate"],"group":r["scientific_name"]} for r in plants[:a.plant_cap]]
    for sub in sorted(a.gate_data.iterdir()):
        if (sub/"verified.jsonl").exists(): rows+=verified(sub,1 if sub.name.startswith("fungi") else 2)
    uniq={}
    for r in rows: uniq.setdefault(r["sha256"],r)
    rows=list(uniq.values())
    for r in rows: r["split"]=tg.split_of(r["group"] if r["label"]!=2 else "gate",r["author"])
    print("source photos per class:",dict(collections.Counter(CLASSES[r["label"]] for r in rows)),flush=True)
    import tensorflow as tf
    GB={"mnv3small":"MobileNetV3Small","mnv3large":"MobileNetV3Large"}
    bb=getattr(tf.keras.applications,GB[a.backbone])(input_shape=(SIZE,SIZE,3),include_top=False,pooling="avg",weights="imagenet",include_preprocessing=True)
    cp=a.store/"cache"/f"gate_emb_{a.backbone}_224_c1.npz"; cp.parent.mkdir(exist_ok=True)
    cache=dict(np.load(cp)) if cp.exists() else {}
    kinds=["blur","dark","bright","noise","zoom"]; X={s:[] for s in ("train","calibration","test")}; Y={s:[] for s in X}
    batch=[]; meta=[]
    def flush():
        if not batch: return
        e=bb.predict(np.stack(batch),verbose=0)
        for (key,lab,split),v in zip(meta,e): cache[key]=v.astype(np.float32)
        batch.clear(); meta.clear()
    todo=[]
    for i,r in enumerate(rows):
        unk=(i%3==0)
        keys=[(r["sha256"],r["label"])]+([(r["sha256"]+"_u_"+kinds[i%5],3)] if unk else [])
        todo.append((r,keys))
    done=0
    for r,keys in todo:
        need=[k for k in keys if k[0] not in cache]
        if need:
            try: base=tg.load_rgb(r["file"])
            except Exception: continue
            for key,lab in need:
                img=base if lab!=3 else degrade(base,key.rsplit("_",1)[1],rng)
                batch.append(tg.to_input(img,SIZE,1.0)); meta.append((key,lab,r["split"]))
                if len(batch)>=32: flush()
        done+=1
        if done%500==0: print(f"  {done}/{len(todo)} photos embedded",flush=True)
    flush(); np.savez(cp,**cache)
    for r,keys in todo:
        for key,lab in keys:
            if key in cache: X[r["split"]].append(cache[key]); Y[r["split"]].append(lab)
    X={k:tg.l2(np.array(v,dtype=np.float32)) for k,v in X.items()}; Y={k:np.array(v) for k,v in Y.items()}
    print({k:dict(collections.Counter(CLASSES[c] for c in v)) for k,v in Y.items()},flush=True)
    missing=[CLASSES[i] for i in range(4) if not (Y["train"]==i).any() or not (Y["calibration"]==i).any()]
    if missing: raise SystemExit("Gate needs photos of every class in train and calibration; missing: "+", ".join(missing))
    from sklearn.linear_model import LogisticRegression
    best=None
    for C in (0.3,1,3,10):
        m=LogisticRegression(C=C,max_iter=4000,class_weight="balanced").fit(X["train"],Y["train"])
        acc=float((m.predict(X["calibration"])==Y["calibration"]).mean()); print(f"  C={C}: calibration accuracy {acc:.3f}",flush=True)
        if best is None or acc>best[0]: best=(acc,C,m)
    _,C,m=best
    def probs(Xs,T): return tg.softmax((Xs@m.coef_.T+m.intercept_)/T)
    Zc=X["calibration"]@m.coef_.T+m.intercept_; Yc=Y["calibration"]
    T=float(min(np.linspace(.3,5,48),key=lambda t:-np.log(tg.softmax(Zc/t)[np.arange(len(Yc)),Yc]+1e-12).mean()))
    Pc=probs(X["calibration"],T)
    def decide(P,mn,mg):
        s=np.sort(P,1); top=P.argmax(1); ok=(s[:,-1]>=mn)&(s[:,-1]-s[:,-2]>=mg); return np.where(ok,top,3)
    choice=None
    for mn in np.arange(.5,.99,.02):
        for mg in np.arange(0,.6,.05):
            d=decide(Pc,mn,mg); called=d==0
            if called.sum()<20: continue
            prec=(Yc[called]==0).mean(); rec=(d[Yc==0]==0).mean()
            if prec>=a.plant_precision and (choice is None or rec>choice[2]): choice=(float(mn),float(mg),float(rec),float(prec))
    if choice is None: choice=(0.98,0.5,None,None)
    mn,mg=choice[0],choice[1]; Pt=probs(X["test"],T); dt=decide(Pt,mn,mg); Yt=Y["test"]
    conf=[[int(((Yt==i)&(dt==j)).sum()) for j in range(4)] for i in range(4)]
    called=dt==0
    res={"created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"research_only":True,"shipping_allowed":False,
         "backbone":f"Keras {GB[a.backbone]} ImageNet-1k (Apache-2.0), frozen; independent of species model","classes":CLASSES,
         "head":{"C":C,"temperature":T},"thresholds":{"minimum":mn,"margin":mg,"calibration_plant_recall":choice[2],"calibration_plant_precision":choice[3]},
         "test":{"confusion_rows_true_cols_decided":conf,"plant_precision":float((Yt[called]==0).mean()) if called.any() else None,
                 "plant_recall":float((dt[Yt==0]==0).mean()) if (Yt==0).any() else None,
                 "non_target_called_plant":int(((Yt==2)&called).sum()),"non_target_total":int((Yt==2).sum()),
                 "fungus_called_plant":int(((Yt==1)&called).sum()),"fungus_total":int((Yt==1).sum())},
         "caveats":["Plant photos are pending human review.","UNKNOWN examples are synthetic degradations of real photos.",
                    "Non-target photos come from Commons searches; household scenes differ from real phone use."]}
    print(json.dumps({k:res[k] for k in ("thresholds","test")},indent=1),flush=True)
    inp=tf.keras.Input((SIZE,SIZE,3)); f=tf.keras.layers.UnitNormalization(axis=-1)(bb(inp,training=False))
    d=tf.keras.layers.Dense(4); out=tf.keras.layers.Softmax()(d(f)); d.set_weights([(m.coef_.T/T).astype(np.float32),(m.intercept_/T).astype(np.float32)])
    conv=tf.lite.TFLiteConverter.from_keras_model(tf.keras.Model(inp,out)); conv.optimizations=[tf.lite.Optimize.DEFAULT]
    conv.target_spec.supported_types=[tf.float16]; tfl=conv.convert()   # float16: int8 changed answers in the species model
    it=tf.lite.Interpreter(model_content=tfl); it.allocate_tensors(); i0=it.get_input_details()[0]["index"]; o0=it.get_output_details()[0]["index"]
    diffs=[]; agree=0
    for r,keys in [t for t in todo if t[0]["split"]=="test" and t[0]["sha256"] in cache][:48]:
        pf=probs(tg.l2(cache[r["sha256"]][None]),T)[0]
        it.set_tensor(i0,tg.to_input(tg.load_rgb(r["file"]),SIZE,1.0)[None]); it.invoke(); q=it.get_tensor(o0)[0]
        diffs.append(float(np.abs(q-pf).max())); agree+=int(q.argmax()==pf.argmax())
    res["export"]={"tflite_bytes":len(tfl),"quantization":"float16 weights","parity_samples":len(diffs),
                   "max_prob_diff_vs_float":max(diffs) if diffs else None,"top1_agreement":agree}
    if diffs and (agree<len(diffs)-1 or max(diffs)>0.05):
        (a.out/"gate_report.json").write_text(json.dumps(res,indent=1))
        raise SystemExit(f"Exported gate does not match the trained gate (agreement {agree}/{len(diffs)}); not written")
    (a.out/"gate.tflite").write_bytes(tfl)
    props=["gate.file=gate.tflite",f"gate.sha256={hashlib.sha256(tfl).hexdigest()}",f"gate.width={SIZE}",f"gate.height={SIZE}",
           "gate.scaling=ZERO_TO_255","gate.activation=PROBABILITIES",f"gate.minimum={max(mn,.5):.2f}",f"gate.margin={mg:.2f}",
           "gate.license=Proprietary Genesis Entertainment; backbone weights Apache-2.0 (Keras applications)",
           f"gate.evidence=calibration partition, plant precision target {a.plant_precision}; research only; NOT release-calibrated"]
    (a.out/"gate.properties").write_text("\n".join(props)+"\n",encoding="utf-8"); (a.out/"gate_report.json").write_text(json.dumps(res,indent=1))
    print("gate.tflite bytes",len(tfl))
if __name__=="__main__": main()