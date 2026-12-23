#!/usr/bin/env python3
"""Build a single compressed shared species/Guard graph and FP16 organism gate.
Research only. Downloaded inputs are pinned by SHA; no model retraining."""
import argparse
import csv
import hashlib
import json
import shutil
import sqlite3
import struct
import time
from pathlib import Path
import numpy as np
from ai_edge_litert.interpreter import Interpreter
from compression_benchmark import quantize, sample, download

PRIMARY = "ea9997fb474c70ae81377197e8a1fce86be0aa59d8a32bbf333c8851e6fba07f"
GATE = "79a25d552d7e1944455b05f215221f94b9ff485c4fcd9c53376281b367f647a0"
HEAD = "d7f1f71ad21908f06d18a1de0afad665c7efa2229069208d4bc72eb795aae364"
BACKBONE = "b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9"
SPECIAL = {"__non_target__", "__other_catalog_target__", "__unsupported__"}

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def one(root, name):
    hits = list(root.rglob(name))
    assert len(hits) == 1, (name, hits)
    return hits[0]

def properties(p):
    return dict(line.split("=", 1) for line in p.read_text().splitlines()
                if "=" in line and not line.startswith("#"))

def load_head(path):
    b = path.read_bytes()
    assert sha(path) == HEAD and b[:8] == b"PRGH0001" and b[8:40].hex() == BACKBONE
    dim, n, threshold = struct.unpack_from(">IIf", b, 40)
    assert dim == 768 and 4 <= n <= 128 and 0 < threshold <= 1
    labels, pos = [], 52
    for _ in range(n):
        k = struct.unpack_from(">H", b, pos)[0]
        pos += 2
        labels.append(b[pos:pos+k].decode("ascii"))
        pos += k
    assert SPECIAL <= set(labels)
    a = np.frombuffer(b, dtype=">f4", offset=pos).astype(np.float64)
    assert len(a) == 2*dim+n*dim+n and np.isfinite(a).all()
    mean, scale, w, bias = a[:dim], a[dim:2*dim], a[2*dim:-n].reshape(n, dim), a[-n:]
    assert (scale > 0).all()
    mask = np.array([x not in SPECIAL for x in labels])
    def alerts(features):
        z = ((features.astype(np.float64)-mean)/scale) @ w.T + bias
        p = np.exp(z-z.max(axis=1,keepdims=True))
        return p[:,mask].sum(axis=1)/p.sum(axis=1) >= threshold
    return alerts

def predict(path, photos):
    interpreter = Interpreter(model_path=str(path), num_threads=4)
    interpreter.allocate_tensors()
    inp, out = interpreter.get_input_details()[0], interpreter.get_output_details()[0]
    assert inp["dtype"] == np.float32 and out["dtype"] == np.float32
    scores, times = [], []
    for _, image in photos:
        interpreter.set_tensor(inp["index"], (image.astype(np.float32)/255)[None])
        start = time.perf_counter()
        interpreter.invoke()
        scores.append(interpreter.get_tensor(out["index"])[0].copy())
        times.append((time.perf_counter()-start)*1000)
    scores = np.asarray(scores)
    assert np.isfinite(scores).all()
    return scores, {"median_ms":float(np.median(times)), "p95_ms":float(np.percentile(times,95))}

def main():
    ap = argparse.ArgumentParser()
    for k in ("bundle", "shared", "compressed", "manifest", "app", "out", "properties"):
        ap.add_argument("--"+k, required=True, type=Path)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    primary = one(a.bundle, "species.tflite")
    gate = one(a.compressed, "gate_fp16.tflite")
    shared = one(a.shared, "shared_f32.tflite")
    head = one(a.shared, "hazard_head.prgh")
    prior = json.loads(one(a.shared, "shared_eval.json").read_text())
    assert sha(primary)==PRIMARY and sha(gate)==GATE and sha(head)==HEAD
    assert prior["primary_sha256"]==PRIMARY and prior["backbone_sha256"]==BACKBONE
    assert prior["guard_head_sha256"]==HEAD and prior["variants"]["float32"]["sha256"]==sha(shared)
    assert prior["research_only"] and not prior["shipping_allowed"]
    alerts = load_head(head)
    rows = list(csv.DictReader(one(a.manifest,"images.csv").open()))
    classes = list(csv.DictReader(one(a.manifest,"classes.csv").open()))
    forced = {r["taxon_id"] for r in classes if r["forced"]=="1"}
    photos = download(sample(rows,"test",forced,913,counts=(120,40,40)))
    assert len(photos)>=100
    baseline, _ = predict(primary,photos)
    full, fulltime = predict(shared,photos)
    n=baseline.shape[1]
    assert n==5015 and full.shape[1]==n+768
    assert np.allclose(full[:,:n],baseline,atol=.0001)
    reference_alerts=alerts(full[:,n:])
    assert reference_alerts.any(), "holdout needs positive hazard alerts"
    # Select on validation only; test is an independent final screen.
    validation=download(sample(rows,"val",forced,127,counts=(120,40,40)))
    assert len(validation)>=100
    vbase,_=predict(primary,validation)
    vfull,_=predict(shared,validation)
    va=alerts(vfull[:,n:])
    assert va.any()
    def metrics(path, photos, base, ref):
        pred, timing=predict(path, photos)
        assert pred.shape==(len(photos),n+768)
        p=pred[:,:n]
        assert (p>=0).all() and (p<=1).all() and np.allclose(p.sum(1),1,atol=.001)
        observed=alerts(pred[:,n:])
        return dict(images=len(photos), species_top1_agreement=float(np.mean(p.argmax(1)==base.argmax(1))),
            hazard_alert_agreement=float(np.mean(observed==ref)), lost_reference_alerts=int((ref & ~observed).sum()),
            max_primary_probability_difference=float(np.max(np.abs(p-base))),bytes=path.stat().st_size,
            sha256=sha(path), **timing)
    def passes(m):
        return m["species_top1_agreement"]>=.99 and m["hazard_alert_agreement"]>=.99 and m["lost_reference_alerts"]==0 and m["max_primary_probability_difference"]<=.02
    candidates=[]
    results={}
    for variant in ("fp16","mixed_classifier_weight"):
        dest=a.out/(variant+".tflite")
        try:
            quantize(shared,dest,variant)
            m=metrics(dest,validation,vbase,va)
            results[variant]=m
            if passes(m) and dest.stat().st_size < shared.stat().st_size:
                candidates.append((dest.stat().st_size,variant,dest))
        except Exception as exc:
            results[variant]={"error":str(exc)}
    (a.out/"validation.json").write_text(json.dumps(results,indent=2))
    assert candidates, "No compressed shared graph passed validation; no APK"
    _,variant,selected=min(candidates)
    final=metrics(selected,photos,baseline,reference_alerts)
    (a.out/"heldout.json").write_text(json.dumps(final,indent=2))
    assert passes(final), "selected graph failed held-out Guard/species parity; no APK"
    db=a.app/"src/debug/assets/db/plant_recon_content.db"
    con=sqlite3.connect(db)
    ids={r[0]:r[1] for r in con.execute("SELECT taxon_id,scientific_name FROM taxon")}
    byname={}
    for taxon,name in ids.items():
        byname.setdefault(name,[]).append(taxon)
    props=properties(a.properties)
    labels=one(a.bundle,"labels.tsv")
    assert sha(labels)==props["labels.sha256"] and props["model.sha256"]==PRIMARY
    out=a.app/"src/debug/assets/research-genesis"
    shutil.rmtree(out,ignore_errors=True)
    out.mkdir(parents=True)
    lines=labels.read_text().splitlines()
    version=props["labels.version"]+"-joint010"
    rewritten=["#plant-recon-labelmap format=1 version="+version]
    missing=[]
    for line in lines[1:]:
        if not line or line.startswith("#"): continue
        i,name,target=line.split("\t")
        assert int(i)==len(rewritten)-1
        if target.startswith("taxon:"):
            key=target[6:]
            if ids.get(key)!=name:
                keys=byname.get(name,[])
                if len(keys)==1: target="taxon:"+keys[0]
                else:
                    target="unsupported"
                    missing.append(name)
        rewritten.append("\t".join((i,name,target)))
    assert len(rewritten)==n+1
    assert len(missing)<n//10, "catalog mapping coverage too low"
    (out/"labels.tsv").write_text("\n".join(rewritten)+"\n")
    shutil.copy2(selected,out/"species.tflite")
    shutil.copy2(gate,out/"gate.tflite")
    shutil.copy2(head,out/"hazard_head.prgh")
    for k in list(props):
        if k.startswith(("geo.","support.")): del props[k]
    props.update({"model.id":"plant-recon-na-joint-010","model.version":"1.0.1-joint-research",
        "model.sha256":sha(selected),"gate.sha256":sha(gate),"labels.version":version,
        "labels.sha256":sha(out/"labels.tsv"),"quantization":variant+" shared; gate FP16",
        "production.eligible":"false","production.license_reviewed":"false"})
    (out/"model.properties").write_text("".join(f"{k}={v}\n" for k,v in props.items()))
    report=dict(final, research_only=True,shipping_allowed=False,selected_variant=variant,
        selected_sha256=sha(selected),gate_sha256=sha(gate),labels_sha256=sha(out/"labels.tsv"),
        guard_head_sha256=HEAD,backbone_sha256=BACKBONE,primary_output_size=n,
        baseline_sha256=PRIMARY,unmapped_taxa=missing,source_graph_timing=fulltime,
        model_bytes=selected.stat().st_size+gate.stat().st_size+head.stat().st_size,
        limitations="Sample parity only; no release approval. No support head in source recovery model; optional geo prior omitted for this joint test.")
    (out/"joint_eval.json").write_text(json.dumps(report,indent=2))
    (out/"report.json").write_text(json.dumps(dict(research_only=True,shipping_allowed=False,joint_guard_required=True)))
    shutil.copy2(out/"joint_eval.json",a.out/"joint_eval.json")
    # Use public licensed held-out examples only in the instrumentation test APK, not the app APK.
    from PIL import Image
    fixture=a.app/"src/androidTest/assets/joint-photos"
    fixture.mkdir(parents=True,exist_ok=True)
    for j,idx in enumerate(np.flatnonzero(reference_alerts)[:3]):
        Image.fromarray(photos[int(idx)][1]).save(fixture/f"hazard-{j}.png")
    for j,idx in enumerate(np.flatnonzero(~reference_alerts)[:3]):
        Image.fromarray(photos[int(idx)][1]).save(fixture/f"other-{j}.png")
    print(json.dumps(report,indent=2))

if __name__=="__main__":
    main()
