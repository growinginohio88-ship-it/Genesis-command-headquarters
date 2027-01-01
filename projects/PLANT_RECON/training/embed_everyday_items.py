#!/usr/bin/env python3
"""Embed explicitly reviewed everyday items; pending/rejected images cannot enter fitting."""
import argparse,csv,hashlib,json,os
from pathlib import Path
import numpy as np
import torch
from PIL import Image
import embed_336 as e
import embed_shard as es
FIELDS="photo_id taxon_id observer_id split role lat lon month license stratum source_photo_id source image_sha256 template_group".split()
def main():
    p=argparse.ArgumentParser();p.add_argument("--intake",required=True);p.add_argument("--review",required=True);p.add_argument("--out",required=True);a=p.parse_args()
    root=Path(a.intake);review=json.loads(Path(a.review).read_text());rows=json.loads((root/"candidates.json").read_text())
    assert review["intake_run_id"]==53076928022 and review["reviewer"]=="ChatGPT visual review"
    accepted=set(review["approved_ids"]);rejected=set(review["rejected_ids"]);assert not accepted&rejected
    expected={r["id"] for r in rows}
    if accepted|rejected != expected:
        print("REVIEW_ID_DIFF "+json.dumps(dict(unreviewed=[{"id":r["id"],"title":r["title"],"category":r["category"]} for r in rows if r["id"] not in accepted|rejected],
            unknown=sorted((accepted|rejected)-expected))),flush=True)
        raise AssertionError("every candidate must have a review decision")
    chosen=[r for r in rows if r["id"] in accepted];assert len(chosen)>=24
    groups={}
    for r in chosen:
        assert r["license"] in ("CC-BY-1.0","CC-BY-2.0","CC-BY-2.5","CC-BY-3.0","CC-BY-4.0","CC0-1.0")
        groups.setdefault(r["observer_id"],set()).add(r["split"])
    assert all(len(s)==1 for s in groups.values())
    torch.set_num_threads(min(4,os.cpu_count() or 2))
    model=torch.hub.load(f"{es.DINOV2_REPO}:{es.DINOV2_REF}","dinov2_vits14",pretrained=True,skip_validation=True).eval()
    checkpoint=Path(torch.hub.get_dir())/"checkpoints"/es.SPECIES_CHECKPOINT
    assert hashlib.sha256(checkpoint.read_bytes()).hexdigest()==e.WEIGHTS
    mean,std=[torch.tensor(v).view(1,3,1,1) for v in (es.MEAN,es.STD)]
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True);features=[];manifest=[]
    for at in range(0,len(chosen),16):
        items=chosen[at:at+16];images=[]
        for row in items:
            im=Image.open(root/row["path"]).convert("RGB");w,h=im.size;s=min(w,h)
            im=im.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2)).resize((336,336),Image.Resampling.BILINEAR)
            images.append(np.asarray(im,np.uint8))
            manifest.append(dict(photo_id=row["photo_id"],taxon_id="nonplant",observer_id="commons:"+row["observer_id"],
                split=row["split"],role="nonplant",lat="",lon="",month="0",license=row["license"],
                stratum="real_item:"+row["category"],source_photo_id=row["id"],source=row["source"],
                image_sha256=row["sha256"],template_group=row["observer_id"]))
        x=torch.from_numpy(np.stack(images)).permute(0,3,1,2).float()/255
        with torch.inference_mode():features.extend(es.species_features(model,(x-mean)/std).numpy().astype(np.float16))
        print("everyday objects embedded",len(features),flush=True)
    with (out/"images.csv").open("w",newline="") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(manifest)
    np.savez_compressed(out/"e336_items.npz",photo_id=np.array([int(r["photo_id"]) for r in manifest],np.int64),emb=np.stack(features))
    (out/"attribution.json").write_text(json.dumps(chosen,indent=2))
    (out/"visual-review.json").write_text(json.dumps(review,indent=2))
    (out/"preparation.json").write_text(json.dumps(dict(research_only=True,shipping_allowed=False,
        approved=len(chosen),rejected=len(rejected),backbone_sha256=e.WEIGHTS,
        by_split={s:sum(r["split"]==s for r in chosen) for s in ("train","val","test")},
        review_sha256=hashlib.sha256(Path(a.review).read_bytes()).hexdigest()),indent=2))
if __name__=="__main__":main()
