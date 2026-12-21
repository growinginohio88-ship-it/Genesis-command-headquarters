#!/usr/bin/env python3
"""Train compact independent organism and species models from a reviewed, rights-cleared photo manifest.
Research/export only: does not install assets or authorize publication."""
import argparse, csv, hashlib, json, pathlib, random, sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from collections import Counter, defaultdict

KINDS=("plant","fungus_or_lichen","non_target","unknown")
from gf002_license_policy import LICENSES,require_license
SPLITS=("train","calibration","test")
def read_manifest(path,research_only=False):
    rows=list(csv.DictReader(path.open(newline="",encoding="utf-8")))
    if not rows: raise ValueError("empty training manifest")
    ids, hashes, groups = set(), set(), {}
    for row in rows:
        for k in ("observation_id","observer_group","path","sha256","scientific_name","kind","split","license","attribution","source","review"):
            if not row.get(k,"").strip(): raise ValueError("missing "+k)
        if row["kind"] not in KINDS or row["split"] not in SPLITS or row["license"] not in LICENSES or row["review"]!="approved":
            raise ValueError("invalid class, split, rights or review")
        require_license(row)
        if research_only:
            from gf002_review_tier import require_tier,HAZARDS,CONFLICTS
            if row.get("research_only")!="yes" or row["kind"]!="plant" or row["split"] not in ("train","calibration") or row["scientific_name"] in HAZARDS|CONFLICTS:raise ValueError("not a scoped ordinary-plant research row")
            require_tier(row,research_only=True)
        elif row.get("research_only")=="yes" or row.get("review_tier")=="ai_assisted_research":
            raise ValueError("research-only manifest not allowed in standard training")
        if row["observation_id"] in ids or row["sha256"] in hashes: raise ValueError("duplicate image or observation")
        ids.add(row["observation_id"]);hashes.add(row["sha256"])
        group=row["observer_group"]
        if group in groups and groups[group]!=row["split"]: raise ValueError("observer leakage")
        groups[group]=row["split"]
        photo=(path.parent/row["path"]).resolve()
        if not photo.is_relative_to(path.parent.resolve()) or not photo.is_file(): raise ValueError("invalid photo path")
        if hashlib.sha256(photo.read_bytes()).hexdigest()!=row["sha256"]: raise ValueError("photo checksum mismatch")
        row["file"]=str(photo)
    return rows

def label_for(row, mode):
    if mode=="gate": return row["kind"]
    if row["kind"]=="non_target": return "__nonplant__"
    if row["kind"]=="unknown": return "__unsupported__"
    return row["scientific_name"]

def train(rows, mode, out, epochs, min_train, min_eval, seed):
    import numpy as np
    import tensorflow as tf
    from PIL import Image, ImageOps
    tf.keras.utils.set_random_seed(seed)
    size=160 if mode=="gate" else 224
    labels=list(KINDS) if mode=="gate" else sorted({label_for(r,mode) for r in rows if r["split"]=="train"})
    if mode=="species" and not {"__nonplant__","__unsupported__"}.issubset(labels): raise ValueError("species classifier must have negative and unsupported training classes")
    if len(labels)<4: raise ValueError("insufficient classes")
    index={name:i for i,name in enumerate(labels)}
    for split in SPLITS:
        counts=Counter(label_for(r,mode) for r in rows if r["split"]==split)
        if any(counts[n] < (min_train if split=="train" else min_eval) for n in labels):
            raise ValueError(f"insufficient {mode} {split} coverage; minimum for each of {len(labels)} classes")
    # Unknown taxa absent from train may be evaluated as unsupported, never added to the label set after training.
    def dataset(split):
        selected=[r for r in rows if r["split"]==split]
        def gen():
            for row in selected:
                with Image.open(row["file"]) as im:
                    im=ImageOps.fit(ImageOps.exif_transpose(im).convert("RGB"),(size,size),Image.Resampling.BILINEAR)
                    pixels=np.asarray(im,dtype=np.float32)
                label=label_for(row,mode)
                yield pixels,index.get(label,index.get("__unsupported__",3))
        ds=tf.data.Dataset.from_generator(gen,output_signature=(tf.TensorSpec((size,size,3),tf.float32),tf.TensorSpec((),tf.int32)))
        if split=="train": ds=ds.shuffle(min(len(selected),2048),seed=seed,reshuffle_each_iteration=True)
        return ds.batch(32).prefetch(tf.data.AUTOTUNE),len(selected)
    train_ds,n_train=dataset("train"); cal_ds,n_cal=dataset("calibration"); test_ds,n_test=dataset("test")
    # No third-party pretrained weights: weights learned from the explicitly reviewed manifest.
    inputs=tf.keras.Input((size,size,3),name="rgb")
    augment=tf.keras.Sequential([tf.keras.layers.RandomFlip("horizontal",seed=seed),tf.keras.layers.RandomRotation(.08,seed=seed),tf.keras.layers.RandomContrast(.1,seed=seed)])
    x=augment(inputs)
    x=tf.keras.layers.Rescaling(1/127.5,offset=-1)(x)
    base=tf.keras.applications.MobileNetV3Small(input_shape=(size,size,3),alpha=.75,include_top=False,weights=None,include_preprocessing=False,pooling="avg")
    x=base(x)
    x=tf.keras.layers.Dropout(.2)(x)
    outputs=tf.keras.layers.Dense(len(labels),activation="softmax",name="scores")(x)
    model=tf.keras.Model(inputs,outputs)
    model.compile(optimizer=tf.keras.optimizers.Adam(.001),loss="sparse_categorical_crossentropy",metrics=["accuracy"])
    counts=Counter(label_for(r,mode) for r in rows if r["split"]=="train")
    weights={i:n_train/(len(labels)*counts[n]) for i,n in enumerate(labels)}
    model.fit(train_ds,validation_data=cal_ds,epochs=epochs,class_weight=weights,
        callbacks=[tf.keras.callbacks.EarlyStopping(monitor="val_loss",patience=5,restore_best_weights=True)])
    out.mkdir(parents=True,exist_ok=True)
    # Float16 compressed weights, float32 Android interface. No representative test data used in conversion.
    converter=tf.lite.TFLiteConverter.from_keras_model(model)
    converter.optimizations=[tf.lite.Optimize.DEFAULT];converter.target_spec.supported_types=[tf.float16]
    data=converter.convert()
    model_path=out/(mode+".tflite");model_path.write_bytes(data)
    it=tf.lite.Interpreter(model_content=data,num_threads=4);it.allocate_tensors()
    inp,output=it.get_input_details()[0],it.get_output_details()[0]
    if list(inp["shape"])!=[1,size,size,3] or list(output["shape"])!=[1,len(labels)]: raise ValueError("exported tensor mismatch")
    reports={}
    for split,ds in (("calibration",cal_ds),("test",test_ds)):
        matrix=np.zeros((len(labels),len(labels)),dtype=int);top5=0;total=0
        for x,y in ds:
            for pixel,truth in zip(x.numpy(),y.numpy()):
                it.set_tensor(inp["index"],pixel[None]);it.invoke();scores=it.get_tensor(output["index"])[0]
                if not np.isfinite(scores).all() or abs(float(scores.sum())-1)>.01: raise ValueError("invalid exported output")
                rank=np.argsort(scores)[::-1];matrix[truth,rank[0]]+=1;top5+=int(truth in rank[:5]);total+=1
        reports[split]={"n":total,"top1":float(np.trace(matrix)/total),"top5":top5/total,"confusion":matrix.tolist()}
    report={"mode":mode,"labels":labels,"input":[1,size,size,3],"scaling":"ZERO_TO_255",
        "sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data),"train_n":n_train,"reports":reports,
        "shipping_allowed":False,"note":"Training/export only. Independent expert-labelled holdout, open-set calibration and rights audit required."}
    (out/(mode+"-report.json")).write_text(json.dumps(report,indent=2,allow_nan=False))
    (out/(mode+"-labels.json")).write_text(json.dumps(labels,indent=2))
    print(json.dumps({k:v for k,v in report.items() if k!="reports"},indent=2))
    return len(data)
def main():
    p=argparse.ArgumentParser();p.add_argument("manifest",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True)
    p.add_argument("--epochs",type=int,default=30);p.add_argument("--min-train",type=int,default=30)
    p.add_argument("--min-eval",type=int,default=10);p.add_argument("--seed",type=int,default=1849)
    a=p.parse_args();rows=read_manifest(a.manifest)
    if a.epochs<1 or a.min_train<2 or a.min_eval<1: raise ValueError("invalid training limits")
    total=sum(train(rows,mode,a.out,a.epochs,a.min_train,a.min_eval,a.seed) for mode in ("gate","species"))
    if total>60_000_000: raise SystemExit("combined model budget exceeded (60 MB research allocation)")
if __name__=="__main__": main()
