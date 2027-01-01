#!/usr/bin/env python3
"""Four additional views of each approved TRAIN object; never augment validation/test items."""
import argparse,csv,hashlib,json,os
from pathlib import Path
import numpy as np
import torch
from PIL import Image,ImageEnhance,ImageFilter
import embed_336 as e
import embed_shard as es
import everyday_answer as ea

def one(root,name):
    paths=list(Path(root).rglob(name))
    if len(paths)!=1:raise ValueError("ambiguous "+name)
    return paths[0]
def main():
    p=argparse.ArgumentParser();p.add_argument("--intake",required=True);p.add_argument("--objects",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    root=one(a.intake,"candidates.json").parent
    candidates={r["id"]:r for r in json.loads((root/"candidates.json").read_text())}
    rows=[r for r in ea.read_csv(str(one(a.objects,"images.csv"))) if r["split"]=="train"]
    if not rows:raise ValueError("no approved training objects")
    torch.set_num_threads(min(4,os.cpu_count() or 2))
    net=torch.hub.load(f"{es.DINOV2_REPO}:{es.DINOV2_REF}","dinov2_vits14",pretrained=True,skip_validation=True).eval()
    checkpoint=Path(torch.hub.get_dir())/"checkpoints"/es.SPECIES_CHECKPOINT
    if hashlib.sha256(checkpoint.read_bytes()).hexdigest()!=e.WEIGHTS:raise ValueError("backbone mismatch")
    mean,std=[torch.tensor(v).view(1,3,1,1) for v in (es.MEAN,es.STD)]
    images=[];metadata=[];features=[]
    for row in rows:
        im=Image.open(root/candidates[row["source_photo_id"]]["path"]).convert("RGB");w,h=im.size;s=min(w,h)
        im=im.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2)).resize((336,336),Image.Resampling.BILINEAR)
        views=[ImageEnhance.Brightness(im).enhance(.6),ImageEnhance.Brightness(im).enhance(1.35),
            im.filter(ImageFilter.GaussianBlur(.8)),im.rotate(10,resample=Image.Resampling.BILINEAR)]
        for variant,view in enumerate(views):
            metadata.append({**row,"photo_id":str(-1000000000000-int(row["source_photo_id"])*10-variant),
                "stratum":row["stratum"]+":train_variation"})
            images.append(np.asarray(view,np.uint8))
    for start in range(0,len(images),16):
        x=torch.from_numpy(np.stack(images[start:start+16])).permute(0,3,1,2).float()/255
        with torch.inference_mode():features.extend(es.species_features(net,(x-mean)/std).numpy().astype(np.float16))
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    with (out/"images.csv").open("w",newline="") as f:
        writer=csv.DictWriter(f,fieldnames=list(metadata[0]));writer.writeheader();writer.writerows(metadata)
    np.savez_compressed(out/"e336_object_variations.npz",photo_id=np.array([int(r["photo_id"]) for r in metadata],np.int64),emb=np.stack(features))
    (out/"augmentation.json").write_text(json.dumps(dict(research_only=True,shipping_allowed=False,
        original_train_photos=len(rows),augmented_views=len(metadata),validation_or_test_augmented=0,
        note="Derived views preserve original attribution and observer grouping; they are not additional independent photographs."),indent=2))
    print("OBJECT_VARIATIONS",len(metadata),"from",len(rows),"approved train photos",flush=True)
if __name__=="__main__":main()
