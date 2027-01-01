#!/usr/bin/env python3
"""Audit a frozen mini head, protect botanical/hazard recall on A, and test the paired phone graph on B.
Does not fit weights, install app assets, or open test-split photos.
"""
import argparse,csv,glob,hashlib,json,struct
from pathlib import Path
import numpy as np
from PIL import Image
from ai_edge_litert.interpreter import Interpreter
import everyday_answer as ea
import mini_nonplant_gate as mg
from compact_gate_format import encode,decode,probability

SOURCE_MINI=""
def one(root,name):
    found=list(Path(root).rglob(name))
    if len(found)!=1:raise ValueError(f"expected one {name}, found {len(found)}")
    return found[0]
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def predict(model,features):
    return np.concatenate([np.asarray(probability(model,features[k:k+2048])).reshape(-1) for k in range(0,len(features),2048)])
def metric(rejected,mask):
    n=int(mask.sum());k=int((rejected&mask).sum())
    return dict(n=n,rejected=k,rate=k/n if n else None)
def protective_threshold(scores,botanical,hazard,fungi=None,genus=None,plants=None):
    if botanical.sum()<100:raise ValueError("too few botanical calibration examples")
    limits={"botanical":float(np.quantile(scores[botanical],.995,method="higher"))}
    if hazard.any():limits["severe_or_everyday_hazard"]=float(np.quantile(scores[hazard],.999,method="higher"))
    for name,mask in (("fungi",fungi),("genus_only",genus),("known_plants",plants)):
        if mask is not None and mask.any():limits[name]=float(np.quantile(scores[mask],.995,method="higher"))
    return max(limits.values()),limits
def report(scores,threshold,truth,strata,high,everyday,fungus,genus):
    rejected=scores>threshold;nonplant=~truth
    return dict(botanical=metric(rejected,truth),nonplant=metric(rejected,nonplant),
        severe_or_everyday_hazard=metric(rejected,high),everyday_hazard=metric(rejected,everyday),
        fungi=metric(rejected,fungus),genus_only=metric(rejected,genus),
        nonplant_strata={str(k):metric(rejected,nonplant&(strata==k)) for k in np.unique(strata[nonplant])})

def main():
    ap=argparse.ArgumentParser()
    for key in ("roster","registry","manifest","focus","candidate","phone","phone_model","shipping","objects","intake","out"):
        ap.add_argument("--"+key.replace("_","-"),dest=key,required=True)
    ap.add_argument("--more",nargs="*",default=[]);ap.add_argument("--embeddings",nargs="+",required=True)
    ap.add_argument("--expected-checkpoint",required=True)
    a=ap.parse_args();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    global SOURCE_MINI
    SOURCE_MINI=a.expected_checkpoint
    if len(SOURCE_MINI)!=64 or any(c not in "0123456789abcdef" for c in SOURCE_MINI):raise ValueError("invalid expected checkpoint hash")
    path=one(a.candidate,"mini_nonplant_gate.npz")
    if sha(path)!=SOURCE_MINI:raise ValueError("mini checkpoint identity changed")
    with np.load(path) as z:original={k:z[k].copy() for k in z.files}
    roster,p=mg.load(a);n=roster.n
    rows=np.flatnonzero(p.split=="val")
    original_x=p.x[rows]
    botanical=p.y[rows]!=n+1;known=p.y[rows]<n;ids=np.clip(p.y[rows],0,n-1)
    high=known&roster.high[ids];everyday=known&roster.everyday[ids];fungus=known&(roster.kingdom[ids]==1)
    genus=p.role[rows]=="garden_genus";A=p.half[rows]==0;B=~A
    scores=predict(original,original_x)
    threshold,raw_limits=protective_threshold(scores[A],botanical[A],high[A],fungus[A],genus[A],known[A]&~fungus[A])
    threshold=max(float(np.asarray(original["threshold"])),threshold)

    # Pair precomputed converted features to the original validation rows; no train/test labels enter these reports.
    phone_parts=[np.load(f) for f in sorted(Path(a.phone).rglob("phone_*.npz"))]
    phone_ids=np.concatenate([z["photo_id"] for z in phone_parts])
    phone_x=np.concatenate([z["emb"] for z in phone_parts])
    if len(set(map(int,phone_ids)))!=len(phone_ids):raise ValueError("duplicate phone feature IDs")
    lookup={int(p.photo[row]):k for k,row in enumerate(rows)}
    paired=np.array([i for i,pid in enumerate(phone_ids) if int(pid) in lookup],np.int64)
    take=np.array([lookup[int(phone_ids[i])] for i in paired],np.int64)
    px=phone_x[paired];ps=predict(original,px);pa=A[take];pb=B[take]
    if pa.sum()<100 or pb.sum()<100:raise ValueError("phone validation halves are too small")
    phone_threshold,phone_limits=protective_threshold(ps[pa],botanical[take][pa],high[take][pa],fungus[take][pa],genus[take][pa],known[take][pa]&~fungus[take][pa])
    threshold=max(threshold,phone_threshold)
    selected={**original,"threshold":threshold}
    binary=encode(selected);portable=decode(binary)
    threshold=portable["threshold"]  # float32 cutoff rounds upward conservatively.
    (out/"mini_nonplant_gate.bin").write_bytes(binary)
    np.savez_compressed(out/"mini_nonplant_gate_guarded.npz",**{**original,"threshold":np.array(threshold)})
    (out/"mini_gate_metadata.json").write_text(json.dumps(dict(research_only=True,shipping_allowed=False,
        source_mini_sha256=SOURCE_MINI,file="mini_nonplant_gate.bin",sha256=sha(out/"mini_nonplant_gate.bin"),
        feature_dimension=768,threshold=threshold,guard_policy="A positive hazard signal must override rejection."),indent=2))

    # Phone features were exported with the same graph supplied to the existing app.
    phone_meta=json.loads(one(a.phone_model,"embedder.json").read_text())
    model=one(a.shipping,"embedder.tflite")
    manifest=json.loads(one(a.shipping,"everyday.json").read_text())
    expected=manifest["files"]["embedder"]["sha256"]
    if sha(model)!=expected or phone_meta["sha256"]!=expected:raise ValueError("phone graph identity does not match")
    runtime=Interpreter(model_path=str(model),num_threads=4);runtime.allocate_tensors()
    inp=runtime.get_input_details()[0];output=runtime.get_output_details()[0]
    source_rows=ea.read_csv(str(one(a.objects,"images.csv")))
    raw_root=one(a.intake,"candidates.json").parent
    object_npz=one(a.objects,"e336_items.npz")
    with np.load(object_npz) as z:object_ids=z["photo_id"].copy();object_features=z["emb"].copy()
    object_features={int(i):x for i,x in zip(object_ids,object_features)}
    source_candidates={r["id"]:r for r in json.loads((raw_root/"candidates.json").read_text())}
    object_truth=[];object_phone=[];object_full=[];object_halves=[];object_strata=[];per_photo=[]
    for row in source_rows:
        if row["split"]!="val":continue
        source=source_candidates[row["source_photo_id"]]
        im=Image.open(raw_root/source["path"]).convert("RGB");w,h=im.size;s=min(w,h)
        image=np.asarray(im.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2)).resize((336,336),Image.Resampling.BILINEAR),np.float32)/255
        runtime.set_tensor(inp["index"],image[None]);runtime.invoke()
        feature=runtime.get_tensor(output["index"])[0]
        if feature.shape!=(768,) or not np.isfinite(feature).all():raise ValueError("bad converted object features")
        before=float(probability(portable,object_features[int(row["photo_id"])]))
        after=float(probability(portable,feature))
        per_photo.append(dict(source_id=row["source_photo_id"],stratum=row["stratum"],half=ea.half_of(row["observer_id"]),
            original_probability=before,phone_probability=after,original_rejected=before>threshold,phone_rejected=after>threshold))
        object_phone.append(feature);object_full.append(object_features[int(row["photo_id"])]);object_halves.append(ea.half_of(row["observer_id"]));object_strata.append(row["stratum"])
    if not per_photo:raise ValueError("no reviewed real-object validation photos")
    object_phone=np.stack(object_phone);object_full=np.stack(object_full);object_halves=np.array(object_halves)
    before=predict(portable,object_full);after=predict(portable,object_phone);ob=object_halves==1

    # Portable-format fixtures include real converted botanical/object features and deterministic numerical stress cases.
    rng=np.random.default_rng(20261231)
    fixtures=np.concatenate([px[pb][:16].astype(np.float32),object_phone.astype(np.float32),
        (original["mean"]+rng.normal(size=(12,768))*original["std"]).astype(np.float32)])
    fixture_scores=probability(portable,fixtures)
    with (out/"parity_features.bin").open("wb") as f:
        f.write(struct.pack("<II",len(fixtures),768));f.write(fixtures.astype("<f4").tobytes())
    (out/"parity_scores.tsv").write_text("\n".join(f"{score:.17g}\t{int(score>threshold)}" for score in fixture_scores)+"\n")

    def section(s,t,index):
        return report(s,t,botanical[index],p.stratum[rows][index],high[index],everyday[index],fungus[index],genus[index])
    report_data=dict(research_only=True,shipping_allowed=False,source_checkpoint_sha256=SOURCE_MINI,
        model_bytes=len(binary),phone_embedder_sha256=expected,
        thresholds=dict(original=float(np.asarray(original["threshold"])),raw_calibration_A=raw_limits,
            phone_calibration_A=phone_limits,selected=threshold),
        calibration_policy="Weights frozen. Cutoff chosen only on validation A: <=0.5% botanical/plant/fungus/genus and <=0.1% severe/everyday hazard rejection, original and converted features.",
        original_validation_B=section(scores[B],float(np.asarray(original["threshold"])),np.flatnonzero(B)),
        guarded_validation_B=section(scores[B],threshold,np.flatnonzero(B)),
        guarded_phone_validation_B=section(ps[pb],threshold,take[pb]),
        phone_pairing=dict(rows=len(take),half_A=int(pa.sum()),half_B=int(pb.sum()),
            mean_absolute_probability_change=float(np.abs(ps-scores[take]).mean()),
            rejection_agreement=float(((ps>threshold)==(scores[take]>threshold)).mean())),
        real_objects_validation_B=dict(n=int(ob.sum()),original_rejected=int((before[ob]>threshold).sum()),
            phone_rejected=int((after[ob]>threshold).sum())),
        real_object_validation_details=per_photo,
        limits=["Only 30 reviewed everyday photos, with very small validation strata.",
                "Existing validation B is a historical regression comparison, not an independent field trial.",
                "No test-split photo was scored or fitted. No app asset was replaced.",
                "Native parser/scorer parity is separate from an installed Android camera-path test."])
    rejected=(scores>threshold)&B&botanical
    examples=[]
    for taxon in np.unique(p.y[rows][rejected&known]):
        group=(p.y[rows]==taxon)&B
        examples.append(dict(taxon=roster.classes[int(taxon)]["name"],n=int(group.sum()),
            rejected=int((group&rejected).sum()),severe_or_everyday=bool(roster.high[int(taxon)])))
    report_data["botanical_rejections_by_species"]=sorted(examples,key=lambda r:(-r["rejected"],r["taxon"]))
    (out/"audit.json").write_text(json.dumps(report_data,indent=2))
    print("MINI_AUDIT "+json.dumps({k:report_data[k] for k in ("model_bytes","thresholds","original_validation_B","guarded_validation_B","guarded_phone_validation_B","phone_pairing","real_objects_validation_B")}),flush=True)

if __name__=="__main__":main()
