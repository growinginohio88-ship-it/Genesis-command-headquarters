#!/usr/bin/env python3
"""Fine-tuned Genesis Botanical Engine trainer (PR-NA-04), laptop CPU.

Same data, splits, preprocessing, calibration and export checks as
train_genesis_engine.py, but the upper part of the backbone is trained on our
licensed photos instead of staying frozen. Backbone weights: Keras
applications, ImageNet-1k, Apache-2.0 (no iNaturalist data).

Steps: head only (backbone frozen), then the top part of the backbone with a
low learning rate. BatchNorm layers stay frozen. The epoch with the best
calibration accuracy is kept; temperature and the abstention threshold come
from calibration; the test partition is used once.
"""
import argparse, collections, datetime, json, time
from pathlib import Path
import numpy as np
import train_genesis_engine as tg

def app_input_u8(file,sha,cache_dir=None):
    """The app's 224x224 input for one photo as uint8, from cache_dir/<sha>.npy when present."""
    c=Path(cache_dir)/f"{sha}.npy" if cache_dir else None
    if c and c.exists():
        try: return np.load(c)
        except (OSError,ValueError): pass
    x=np.clip(np.rint(tg.to_input(tg.load_rgb(file))),0,255).astype(np.uint8)
    if c:
        tmp=c.with_suffix(".tmp.npy"); np.save(tmp,x); tmp.replace(c)
    return x

def prewarm(store,cache_dir,passes,wait):
    """Fill the input cache from every originals folder in the store while downloads are still running."""
    Path(cache_dir).mkdir(parents=True,exist_ok=True); done=0
    for p in range(passes):
        new=0
        for f in store.glob("runs/*/*/originals/*"):
            if "/herbarium/" in f.as_posix() or (Path(cache_dir)/f"{f.stem}.npy").exists(): continue
            try: app_input_u8(f,f.stem,cache_dir); new+=1
            except Exception: pass
        done+=new; print(f"pass {p+1}: {new} new photos cached ({done} total this run)",flush=True)
        if p<passes-1: time.sleep(wait)

def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--store",type=Path,required=True); p.add_argument("--out",type=Path,required=True)
    p.add_argument("--mode",choices=["research","reviewed"],default="research")
    p.add_argument("--min-train",type=int,default=8); p.add_argument("--roster",type=Path)
    p.add_argument("--target-precision",type=float,default=0.90)
    p.add_argument("--backbone",choices=sorted(tg.BACKBONES),default="efficientnetv2b0")
    p.add_argument("--head-epochs",type=int,default=2); p.add_argument("--epochs",type=int,default=8)
    p.add_argument("--unfreeze",type=float,default=0.35,help="fraction of backbone layers (from the top) to train")
    p.add_argument("--batch",type=int,default=32); p.add_argument("--lr",type=float,default=3e-4)
    p.add_argument("--input-cache",type=Path,help="folder for cached 224x224 app inputs (private derived data; keep local)")
    p.add_argument("--prewarm",type=int,default=0,help="only fill --input-cache, this many passes, then exit")
    a=p.parse_args()
    if a.prewarm:
        if not a.input_cache: p.error("--prewarm needs --input-cache")
        return prewarm(a.store,a.input_cache,a.prewarm,120)
    a.out.mkdir(parents=True,exist_ok=False)
    import tensorflow as tf
    tf.keras.utils.set_random_seed(7)

    rows,stats=tg.collect(a.store,a.mode); print(f"{len(rows)} photos; {dict(stats)}",flush=True)
    n_train=collections.Counter(r["scientific_name"] for r in rows if r["split"]=="train")
    classes=sorted(s for s,n in n_train.items() if n>=a.min_train); excluded={s:n for s,n in n_train.items() if n<a.min_train}
    rows=[r for r in rows if r["scientific_name"] in set(classes)]; idx={s:i for i,s in enumerate(classes)}
    print(f"{len(classes)} species; {len(excluded)} below {a.min_train} training photos",flush=True)
    if len(classes)<2: raise SystemExit("Not enough species to train")

    # decode once, keep app-preprocessed 224x224 inputs as uint8 (0..255, exactly what the app feeds)
    data={s:([],[],[]) for s in ("train","calibration","test")}; t=time.time()
    for i,r in enumerate(rows):
        try: x=app_input_u8(r["file"],r["sha256"],a.input_cache)
        except Exception: continue
        X,Y,R=data[r["split"]]; X.append(x); Y.append(idx[r["scientific_name"]]); R.append(r)
        if i%500==0: print(f"  decoded {i}/{len(rows)} ({time.time()-t:.0f}s)",flush=True)
    arr={s:(np.stack(v[0]) if v[0] else np.zeros((0,tg.SIZE,tg.SIZE,3),np.uint8),np.array(v[1],dtype=np.int64),v[2]) for s,v in data.items()}
    Xtr,Ytr,_=arr["train"]; Xca,Yca,_=arr["calibration"]; Xte,Yte,rte=arr["test"]
    print(f"train {len(Xtr)}, calibration {len(Xca)}, test {len(Xte)}",flush=True)
    if len(Xca)==0 or len(Xte)==0: raise SystemExit("Calibration and test partitions must not be empty")

    n=len(classes); cnt=np.bincount(Ytr,minlength=n); cw={i:float(len(Ytr)/(n*max(c,1))) for i,c in enumerate(cnt)}
    def aug(x,y):
        x=tf.cast(x,tf.float32)
        x=tf.image.random_flip_left_right(x)
        s=tf.random.uniform([],0.75,1.0); h=tf.cast(s*tg.SIZE,tf.int32)
        x=tf.image.random_crop(x,[h,h,3]); x=tf.image.resize(x,[tg.SIZE,tg.SIZE])
        x=tf.image.random_brightness(x,25.0); x=tf.image.random_contrast(x,0.8,1.2)
        x=tf.image.random_saturation(x,0.8,1.2)
        return tf.clip_by_value(x,0,255),y
    tr=(tf.data.Dataset.from_tensor_slices((Xtr,Ytr)).shuffle(len(Xtr),seed=7,reshuffle_each_iteration=True)
        .map(aug,num_parallel_calls=tf.data.AUTOTUNE).batch(a.batch).prefetch(2))
    ev=lambda X:tf.data.Dataset.from_tensor_slices(X).map(lambda x:tf.cast(x,tf.float32)).batch(64)

    bb=tg.backbone(a.backbone); bb.trainable=False
    inp=tf.keras.Input((tg.SIZE,tg.SIZE,3)); f=bb(inp,training=False)
    f=tf.keras.layers.Dropout(0.3)(f); logits=tf.keras.layers.Dense(n,name="species_logits")(f)
    net=tf.keras.Model(inp,logits)
    loss=tf.keras.losses.SparseCategoricalCrossentropy(from_logits=True)
    def cal_acc(): return float((net.predict(ev(Xca),verbose=0).argmax(1)==Yca).mean())
    hist=[]
    net.compile(tf.keras.optimizers.Adam(1e-3),loss,metrics=["accuracy"])
    for e in range(a.head_epochs):
        t=time.time(); h=net.fit(tr,epochs=1,class_weight=cw,verbose=0); c=cal_acc()
        hist.append({"stage":"head","epoch":e+1,"train_acc":float(h.history["accuracy"][-1]),"cal_acc":c,"seconds":round(time.time()-t)})
        print(hist[-1],flush=True)
    # unfreeze the top part of the backbone; BatchNorm stays frozen (small batches on CPU)
    bb.trainable=True; k=int(len(bb.layers)*(1-a.unfreeze))
    for i,l in enumerate(bb.layers): l.trainable=(i>=k) and not isinstance(l,tf.keras.layers.BatchNormalization)
    steps=a.epochs*int(np.ceil(len(Xtr)/a.batch))
    net.compile(tf.keras.optimizers.AdamW(tf.keras.optimizers.schedules.CosineDecay(a.lr,steps),weight_decay=1e-4),loss,metrics=["accuracy"])
    best=(-1,None)
    for e in range(a.epochs):
        t=time.time(); h=net.fit(tr,epochs=1,class_weight=cw,verbose=0); c=cal_acc()
        hist.append({"stage":"finetune","epoch":e+1,"train_acc":float(h.history["accuracy"][-1]),"cal_acc":c,"seconds":round(time.time()-t)})
        print(hist[-1],flush=True)
        if c>best[0]: best=(c,[w.copy() for w in net.get_weights()])
    net.set_weights(best[1])

    Zca=net.predict(ev(Xca),verbose=0)
    T=float(min(np.linspace(.3,5,48),key=lambda t:-np.log(tg.softmax(Zca/t)[np.arange(len(Yca)),Yca]+1e-12).mean()))
    Pca=tg.softmax(Zca/T); top=Pca.max(1); ok=Pca.argmax(1)==Yca; thr=1.0
    for t in np.linspace(.05,.99,95):
        acc=ok[top>=t]
        if len(acc)>=10 and acc.mean()>=a.target_precision: thr=float(t); break
    Pte=tg.softmax(net.predict(ev(Xte),verbose=0)/T); pred=Pte.argmax(1); top3=np.argsort(-Pte,1)[:,:3]; am=Pte.max(1)>=thr
    res={"mode":a.mode,"research_only":a.mode!="reviewed","shipping_allowed":False,
         "created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),
         "backbone":f"Keras {tg.BACKBONES[a.backbone][0]} ImageNet-1k (Apache-2.0), top {a.unfreeze:.0%} fine-tuned on licensed photos",
         "preprocessing":{"size":tg.SIZE,"crop_fraction":tg.CROP,"max_side_before_crop":tg.MAXSIDE,"scaling":"ZERO_TO_255"},
         "species":n,"species_below_min_train":len(excluded),"photos":{"train":int(len(Xtr)),"calibration":int(len(Xca)),"test":int(len(Xte))},
         "head":{"type":"fine-tuned network","temperature":T,"best_calibration_top1":best[0],"history":hist},
         "test":{"top1":float((pred==Yte).mean()),"top3":float(np.mean([y in t for y,t in zip(Yte,top3)])),
                 "abstain_threshold":thr,"answered_fraction":float(am.mean()),
                 "precision_when_answering":float((pred[am]==Yte[am]).mean()) if am.any() else None},
         "caveats":["Test photos come from the same public sources as training, not an independent field test.",
                    "No non-plant or unknown-species rejection measured here; the app requires an organism gate before any real model loads.",
                    "Pending-review photos may contain wrong labels." if a.mode=="research" else "Human-approved photos only."],
         "review_stats":dict(stats)}
    per=collections.defaultdict(lambda:[0,0])
    for y,pr in zip(Yte,pred): per[classes[y]][0]+=int(y==pr); per[classes[y]][1]+=1
    res["test"]["per_species"]={k:{"correct":v[0],"n":v[1]} for k,v in sorted(per.items())}
    print(json.dumps({"test":{k:v for k,v in res["test"].items() if k!="per_species"}},indent=1),flush=True)

    # app model: same network, logits / T, softmax; Dropout is inactive at inference
    pin=tf.keras.Input((tg.SIZE,tg.SIZE,3)); z=net(pin,training=False)
    out=tf.keras.layers.Softmax()(tf.keras.layers.Rescaling(1.0/T)(z))
    # parity reference: the float network on the exact inputs the app will see (no uint8 rounding)
    Pref=np.stack([tg.softmax(net.predict(tg.to_input(tg.load_rgb(r["file"]))[None],verbose=0)/T)[0] for r in rte[:48]])
    tg.write_model(a,classes,tf.keras.Model(pin,out),res,rte[:48],Pref)

if __name__=="__main__": main()
