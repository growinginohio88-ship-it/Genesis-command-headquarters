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
import argparse, collections, csv, datetime, json, time
from pathlib import Path
import numpy as np
import train_genesis_engine as tg

def cache_name(sha):
    """Cached input file name; size and crop are part of the name so different views never mix."""
    base=f"{sha}.npy" if tg.SIZE==224 else f"{sha}_{tg.SIZE}.npy"
    return base if abs(tg.CROP-0.875)<1e-9 else base[:-4]+f"_c{round(tg.CROP*1000)}.npy"

def app_input_u8(file,sha,cache_dir=None):
    """The app's SIZExSIZE input for one photo as uint8, cached per size in cache_dir."""
    name=cache_name(sha)
    c=Path(cache_dir)/name if cache_dir else None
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
            name=cache_name(f.stem)
            if "/herbarium/" in f.as_posix() or (Path(cache_dir)/name).exists(): continue
            try: app_input_u8(f,f.stem,cache_dir); new+=1
            except Exception: pass
        done+=new; print(f"pass {p+1}: {new} new photos cached ({done} total this run)",flush=True)
        if p<passes-1: time.sleep(wait)

def herbarium_rows(store,per_species,taken):
    """Cleared herbarium specimen photos (CC0 / CC BY), TRAIN ONLY: calibration and test stay field photos,
    so measured accuracy is accuracy on real-world photos. Deterministic pick: first N by sha256 per species."""
    dec=tg.latest_decisions(store); by=collections.defaultdict(list); seen=set(taken)
    for man in sorted(store.glob("runs/*/*/stage3/herbarium_manifest.csv")):
        src=man.parent.parent; orig={p.stem:p for p in (src/"originals").glob("*")} if (src/"originals").exists() else {}
        for r in csv.DictReader(man.open(encoding="utf-8",newline="")):
            sha=r["sha256"]
            if sha in seen or sha not in orig or dec.get(sha) in tg.REJECT: continue
            seen.add(sha); r["file"]=str(orig[sha]); r["split"]="train"; r["approved"]=False; r["herbarium"]=True
            by[r["scientific_name"]].append(r)
    out=[]
    for sp,rs in by.items():
        keep=[]; hs=[]
        for r in sorted(rs,key=lambda r:r["sha256"]):
            h=int(r["dhash"],16)
            if any(bin(h^k).count("1")<=6 for k in hs): continue
            hs.append(h); keep.append(r)
            if len(keep)>=per_species: break
        out+=keep
    return out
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
    p.add_argument("--size",type=int,default=224,help="app input size (written to input.width/height)")
    p.add_argument("--label-smoothing",type=float,default=0.0); p.add_argument("--mixup",type=float,default=0.0,help="mixup Beta alpha; 0 = off")
    p.add_argument("--flag-suspects",action="store_true",help="write suspected_mislabels.csv for reviewers")
    p.add_argument("--array-dir",type=Path,help="scratch folder for the on-disk photo arrays (default: inside --input-cache)")
    p.add_argument("--herbarium-per-species",type=int,default=0,help="add up to N cleared herbarium photos per species, TRAIN split only")
    p.add_argument("--low-res",type=int,default=0,help="train early epochs at this smaller size (faster); last epochs and all scoring at --size")
    p.add_argument("--low-res-epochs",type=int,default=0,help="fine-tune epochs run at --low-res (head epochs always do when --low-res is set)")
    p.add_argument("--crop",type=float,default=0.875,help="centre crop fraction (app input.cropFraction); smaller = close-up view")
    p.add_argument("--classes-from",type=Path,help="model folder whose labels.txt fixes the species list and order (support models must match the main model)")
    p.add_argument("--focus-species",type=Path,help="text file, one species per line: easily-confused species given extra weight")
    p.add_argument("--focus-weight",type=float,default=2.0,help="class-weight multiplier for --focus-species")
    p.add_argument("--freeze-list",type=Path,help="photo list (sha256 per line): written if missing, else training uses exactly these photos")
    a=p.parse_args(); tg.SIZE=a.size; tg.CROP=a.crop
    if a.prewarm:
        if not a.input_cache: p.error("--prewarm needs --input-cache")
        return prewarm(a.store,a.input_cache,a.prewarm,120)
    a.out.mkdir(parents=True,exist_ok=False)
    import tensorflow as tf
    tf.keras.utils.set_random_seed(7)

    rows,stats=tg.collect(a.store,a.mode)
    if a.freeze_list:   # same photos for every experiment, even while downloads keep adding more
        if a.freeze_list.exists():
            keep=set(a.freeze_list.read_text().split()); rows=[r for r in rows if r["sha256"] in keep]
        else: a.freeze_list.write_text("\n".join(r["sha256"] for r in rows)+"\n")
    if a.herbarium_per_species: rows+=herbarium_rows(a.store,a.herbarium_per_species,{r["sha256"] for r in rows}); stats["herbarium_train_photos"]=sum(1 for r in rows if r.get("herbarium"))
    print(f"{len(rows)} photos; {dict(stats)}",flush=True)
    n_train=collections.Counter(r["scientific_name"] for r in rows if r["split"]=="train")
    classes=sorted(s for s,n in n_train.items() if n>=a.min_train); excluded={s:n for s,n in n_train.items() if n<a.min_train}
    if a.classes_from:   # identical label map to the main model, same order, or refuse
        classes=[l.split("\t")[1] for l in (a.classes_from/"labels.txt").read_text(encoding="utf8").splitlines() if l.strip() and not l.startswith("#")]
        missing=[s for s in classes if n_train.get(s,0)==0]
        if missing: raise SystemExit(f"--classes-from: no training photos for {missing[:5]}")
        excluded={s:n for s,n in n_train.items() if s not in set(classes)}
    rows=[r for r in rows if r["scientific_name"] in set(classes)]; idx={s:i for i,s in enumerate(classes)}
    print(f"{len(classes)} species; {len(excluded)} below {a.min_train} training photos",flush=True)
    if len(classes)<2: raise SystemExit("Not enough species to train")

    # decode once, keep app-preprocessed SIZExSIZE inputs as uint8 (0..255, exactly what the app feeds).
    # They live in on-disk arrays (memory-mapped), not in RAM: 27k photos at 288 px are ~7 GB.
    adir=a.array_dir or (a.input_cache or a.out)/f"_arrays_{a.out.name}"; adir.mkdir(parents=True,exist_ok=True)
    arr={}; t=time.time(); done=0
    for s in ("train","calibration","test"):
        rs=[r for r in rows if r["split"]==s]
        mm=np.lib.format.open_memmap(adir/f"{s}_{tg.SIZE}.npy",mode="w+",dtype=np.uint8,shape=(max(len(rs),1),tg.SIZE,tg.SIZE,3))
        Y,R,k=[],[],0
        for r in rs:
            try: x=app_input_u8(r["file"],r["sha256"],a.input_cache)
            except Exception: continue
            mm[k]=x; k+=1; Y.append(idx[r["scientific_name"]]); R.append(r); done+=1
            if done%500==0: print(f"  decoded {done}/{len(rows)} ({time.time()-t:.0f}s)",flush=True)
        mm.flush(); arr[s]=(mm[:k],np.array(Y,dtype=np.int64),R)
    Xtr,Ytr,_=arr["train"]; Xca,Yca,_=arr["calibration"]; Xte,Yte,rte=arr["test"]
    print(f"train {len(Xtr)}, calibration {len(Xca)}, test {len(Xte)}",flush=True)
    if len(Xca)==0 or len(Xte)==0: raise SystemExit("Calibration and test partitions must not be empty")

    n=len(classes); cnt=np.bincount(Ytr,minlength=n); cw={i:float(len(Ytr)/(n*max(c,1))) for i,c in enumerate(cnt)}
    if a.focus_species:
        focus={l.strip() for l in a.focus_species.read_text(encoding="utf8").splitlines() if l.strip()}
        for s in focus & set(classes): cw[idx[s]]*=a.focus_weight
        print(f"focus weight x{a.focus_weight} on {len(focus & set(classes))} species",flush=True)
    def aug(x,y,out=None):
        out=out or tg.SIZE; x=tf.cast(x,tf.float32)
        x=tf.image.random_flip_left_right(x)
        s=tf.random.uniform([],0.75,1.0); h=tf.cast(s*tg.SIZE,tf.int32)
        x=tf.image.random_crop(x,[h,h,3]); x=tf.image.resize(x,[out,out])
        x=tf.image.random_brightness(x,25.0); x=tf.image.random_contrast(x,0.8,1.2)
        x=tf.image.random_saturation(x,0.8,1.2)
        return tf.clip_by_value(x,0,255),tf.one_hot(y,n)
    def mix(x,y):   # mixup: blend each batch with a shuffled copy of itself
        g1=tf.random.gamma([],a.mixup); g2=tf.random.gamma([],a.mixup); lam=g1/(g1+g2)
        j=tf.random.shuffle(tf.range(tf.shape(x)[0]))
        return lam*x+(1-lam)*tf.gather(x,j),lam*y+(1-lam)*tf.gather(y,j)
    # shuffle photo indices (not photos), read each chunk from the on-disk array
    Ytf=tf.constant(Ytr); S=tg.SIZE
    def load(i):
        x=tf.numpy_function(lambda j:np.ascontiguousarray(Xtr[np.sort(j)]),[i],tf.uint8)
        x.set_shape([None,S,S,3]); return x,tf.gather(Ytf,tf.sort(i))
    def make_tr(size):
        d=(tf.data.Dataset.range(len(Xtr)).shuffle(len(Xtr),seed=7,reshuffle_each_iteration=True).batch(64)
           .map(load,num_parallel_calls=2).unbatch().shuffle(256,seed=7)
           .map(lambda x,y:aug(x,y,size),num_parallel_calls=tf.data.AUTOTUNE).batch(a.batch))
        if a.mixup>0: d=d.map(mix,num_parallel_calls=tf.data.AUTOTUNE)
        return d.prefetch(2)
    tr=make_tr(tg.SIZE); tr_low=make_tr(a.low_res) if a.low_res else tr
    ev=lambda X:tf.data.Dataset.from_generator(lambda:(X[i:i+64].astype(np.float32) for i in range(0,len(X),64)),
                                                output_signature=tf.TensorSpec((None,S,S,3),tf.float32))

    if a.low_res:   # size-agnostic backbone so the same weights train at --low-res and --size
        cls,kw=tg.BACKBONES[a.backbone]
        bb=getattr(tf.keras.applications,cls)(input_shape=(None,None,3),include_top=False,pooling="avg",weights="imagenet",**kw)
    else: bb=tg.backbone(a.backbone)
    bb.trainable=False
    inp=tf.keras.Input((None,None,3) if a.low_res else (tg.SIZE,tg.SIZE,3)); f=bb(inp,training=False)
    f=tf.keras.layers.Dropout(0.3)(f); logits=tf.keras.layers.Dense(n,name="species_logits")(f)
    net=tf.keras.Model(inp,logits)
    loss=tf.keras.losses.CategoricalCrossentropy(from_logits=True,label_smoothing=a.label_smoothing)
    def cal_acc(): return float((net.predict(ev(Xca),verbose=0).argmax(1)==Yca).mean())
    hist=[]
    net.compile(tf.keras.optimizers.Adam(1e-3),loss,metrics=["accuracy"])
    for e in range(a.head_epochs):
        t=time.time(); h=net.fit(tr_low,epochs=1,class_weight=cw,verbose=0); c=cal_acc()
        hist.append({"stage":"head","size":a.low_res or tg.SIZE,"epoch":e+1,"train_acc":float(h.history["accuracy"][-1]),"cal_acc":c,"seconds":round(time.time()-t)})
        print(hist[-1],flush=True)
    # unfreeze the top part of the backbone; BatchNorm stays frozen (small batches on CPU)
    bb.trainable=True; k=int(len(bb.layers)*(1-a.unfreeze))
    for i,l in enumerate(bb.layers): l.trainable=(i>=k) and not isinstance(l,tf.keras.layers.BatchNormalization)
    steps=a.epochs*int(np.ceil(len(Xtr)/a.batch))
    net.compile(tf.keras.optimizers.AdamW(tf.keras.optimizers.schedules.CosineDecay(a.lr,steps),weight_decay=1e-4),loss,metrics=["accuracy"])
    best=(-1,None)
    for e in range(a.epochs):
        low=bool(a.low_res) and e<a.low_res_epochs
        t=time.time(); h=net.fit(tr_low if low else tr,epochs=1,class_weight=cw,verbose=0); c=cal_acc()
        hist.append({"stage":"finetune","size":a.low_res if low else tg.SIZE,"epoch":e+1,"train_acc":float(h.history["accuracy"][-1]),"cal_acc":c,"seconds":round(time.time()-t)})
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
    # genus fallback for photos the species answer abstains on: sum species probabilities per genus;
    # threshold chosen on calibration for the same target precision
    gen=sorted({c.split()[0] for c in classes}); gi=np.array([gen.index(c.split()[0]) for c in classes])
    G=lambda P:np.stack([P[:,gi==k].sum(1) for k in range(len(gen))],1)
    Gca=G(Pca); gok=Gca.argmax(1)==gi[Yca]; rest=Pca.max(1)<thr; gthr=1.0
    for t in np.linspace(.05,.99,95):
        m=rest&(Gca.max(1)>=t)
        if m.sum()>=10 and gok[m].mean()>=a.target_precision: gthr=float(t); break
    Gte=G(Pte); gm=(~am)&(Gte.max(1)>=gthr)
    # Deep Scan estimate: the app sums scores over >= 2 photos. Pair test photos of the same species
    # from the same photographer (closest stand-in for one plant photographed twice).
    rng=np.random.default_rng(7); groups=collections.defaultdict(list)
    for i,r in enumerate(rte): groups[(Yte[i],r["observer_candidate"].strip().casefold())].append(i)
    pairs=[tuple(rng.choice(v,2,replace=False)) for v in groups.values() if len(v)>=2 for _ in range(min(3,len(v)//2))]
    if pairs:
        Pp=np.stack([(Pte[i]+Pte[j])/2 for i,j in pairs]); Yp=np.array([Yte[i] for i,_ in pairs]); amp=Pp.max(1)>=thr
        res["test"]["deep_scan_pairs"]={"pairs":len(pairs),"top1":float((Pp.argmax(1)==Yp).mean()),
            "single_photo_top1_same_photos":float(np.mean([(Pte[i].argmax()==Yte[i]) for p in pairs for i in p])),
            "answered_fraction":float(amp.mean()),"precision_when_answering":float((Pp.argmax(1)[amp]==Yp[amp]).mean()) if amp.any() else None}
    res["test"]["genus_fallback"]={"threshold":gthr,"answered_fraction_extra":float(gm.mean()),
        "precision":float((Gte.argmax(1)[gm]==gi[Yte[gm]]).mean()) if gm.any() else None,
        "any_answer_fraction":float((am|gm).mean())}
    print(json.dumps({"test":{k:v for k,v in res["test"].items() if k!="per_species"}},indent=1),flush=True)

    # app model: same network, logits / T, softmax; Dropout is inactive at inference
    pin=tf.keras.Input((tg.SIZE,tg.SIZE,3)); z=net(pin,training=False)
    out=tf.keras.layers.Softmax()(tf.keras.layers.Rescaling(1.0/T)(z))
    # parity reference: the float network on the exact inputs the app will see (no uint8 rounding)
    Pref=np.stack([tg.softmax(net.predict(tg.to_input(tg.load_rgb(r["file"]))[None],verbose=0)/T)[0] for r in rte[:48]])
    tg.write_model(a,classes,tf.keras.Model(pin,out),res,rte[:48],Pref)
    if a.flag_suspects:   # likely wrong labels in training photos, for the human reviewers (never auto-removed)
        _,_,rtr=arr["train"]; Ptr=tg.softmax(net.predict(ev(Xtr),verbose=0)/T)
        with (a.out/"suspected_mislabels.csv").open("w",newline="",encoding="utf-8") as f:
            w=csv.writer(f); w.writerow(["photo_id","sha256","file","label","p_label","model_says","p_model"]); k=0
            for i,r in enumerate(rtr):
                pl=Ptr[i,Ytr[i]]; j=int(Ptr[i].argmax())
                if pl<0.02 and Ptr[i,j]>=0.9 and j!=Ytr[i]:
                    w.writerow([r["photo_id"],r["sha256"],r["file"],classes[Ytr[i]],f"{pl:.3f}",classes[j],f"{Ptr[i,j]:.3f}"]); k+=1
        print(f"{k} suspected mislabels written for review",flush=True)
    print(f"scratch arrays left in {adir} (delete after the process exits; Windows keeps mapped files locked)",flush=True)

if __name__=="__main__": main()
