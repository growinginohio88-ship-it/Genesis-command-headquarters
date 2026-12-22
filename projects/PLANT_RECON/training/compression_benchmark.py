#!/usr/bin/env python3
"""Research-only compression benchmark of the saved 1.0.1 recovery model; no retraining."""
import argparse
import collections
import concurrent.futures
import csv
import hashlib
import importlib.metadata
import json
from pathlib import Path
import time
import numpy as np
from embed_shard import fetch
from ai_edge_quantizer import quantizer, recipe, recipe_manager
from ai_edge_quantizer.recipe import AlgorithmName, qtyping
from ai_edge_litert.interpreter import Interpreter

EXPECTED = {"species": "ea9997fb474c70ae81377197e8a1fce86be0aa59d8a32bbf333c8851e6fba07f",
            "gate": "109700b68d895eb8932f23e0d5b4a9a4a3093ec0c18fc8c12fa7e78506bfe0b7"}

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def quantize(source, dest, variant):
    if variant == "fp16":
        rm = recipe_manager.RecipeManager()
        rm.add_quantization_config(
            regex=".*", operation_name=qtyping.TFLOperationName.ALL_SUPPORTED,
            op_config=qtyping.OpQuantizationConfig(
                weight_tensor_config=qtyping.TensorQuantizationConfig(
                    num_bits=16, dtype=qtyping.TensorDataType.FLOAT),
                compute_precision=qtyping.ComputePrecision.FLOAT),
            algorithm_key=AlgorithmName.FLOAT_CASTING)
        config = rm.get_quantization_recipe()
    elif variant == "weight_int8":
        config = recipe.weight_only_wi8_afp32()
    elif variant == "dynamic_int8":
        config = recipe.dynamic_wi8_afp32()
    else:
        raise ValueError(variant)
    q = quantizer.Quantizer(str(source))
    q.load_quantization_recipe(config)
    q.quantize().export_model(str(dest))

def sample(rows, split, forced, seed):
    rng = np.random.default_rng(seed)
    chosen = []
    for role, count in (("target", 600), ("unsupported", 150), ("nonplant", 150)):
        pool = [r for r in rows if r["split"] == split and r["role"] == role]
        chosen.extend(pool[i] for i in rng.choice(len(pool), min(count, len(pool)), replace=False))
    for label in sorted(forced):
        pool = [r for r in rows if r["split"] == split and r["role"] == "target" and r["label"] == label]
        chosen.extend(pool[i] for i in rng.choice(len(pool), min(5, len(pool)), replace=False))
    return list({r["photo_id"]: r for r in chosen}.values())

def download(rows):
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        imgs = list(pool.map(lambda r: fetch(r["photo_id"], r["ext"]), rows))
    return [(r, x) for r, x in zip(rows, imgs) if x is not None]

def predict(path, samples):
    model = Interpreter(model_path=str(path), num_threads=4)
    model.allocate_tensors()
    inp, out = model.get_input_details()[0], model.get_output_details()[0]
    assert inp["dtype"] == np.float32 and out["dtype"] == np.float32
    def run(x):
        model.set_tensor(inp["index"], (x.astype(np.float32)/255.)[None])
        start = time.perf_counter()
        model.invoke()
        return model.get_tensor(out["index"])[0], (time.perf_counter()-start)*1000
    for _ in range(5):
        run(samples[0][1])
    outputs, elapsed = zip(*(run(x) for _,x in samples))
    outputs = np.asarray(outputs)
    assert np.isfinite(outputs).all() and np.allclose(outputs.sum(1), 1, atol=1e-3)
    return outputs, {"median_ms": float(np.median(elapsed)), "p95_ms": float(np.percentile(elapsed,95))}

def metrics(p, ref, samples, label_map, tag, forced):
    pred, base = p.argmax(1), ref.argmax(1)
    groups = {}
    for role in ("target","unsupported","nonplant","forced_target"):
        inds = [i for i,(r,_) in enumerate(samples) if
                (r["role"] == role or (role == "forced_target" and r["role"]=="target" and r["label"] in forced))]
        groups[role] = {"n": len(inds), "agreement": float(np.mean(pred[inds]==base[inds])) if inds else None}
    truth = np.array([label_map[r["label"]] if r["role"] == "target" else len(label_map)+(r["role"]=="nonplant")
                      for r,_ in samples] if tag=="species" else
                     [{"plantae":0,"fungi":1}.get(r["kingdom"],2) for r,_ in samples])
    return {"agreement": float(np.mean(pred==base)), "accuracy":float(np.mean(pred==truth)),
            "baseline_accuracy":float(np.mean(base==truth)), "max_abs_probability_delta": float(np.max(np.abs(p-ref))),
            "by_role": groups}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bundle", type=Path, required=True)
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a=ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    classes=list(csv.DictReader(open(a.manifest/"classes.csv")))
    rows=list(csv.DictReader(open(a.manifest/"images.csv")))
    labels={r["taxon_id"]:int(r["class_index"]) for r in classes}
    forced={r["taxon_id"] for r in classes if r["forced"]=="1"}
    report={"research_only": True, "source_run":51019384444, "production_eligible":False,
            "limitations":["Screening on sampled validation and held-out rows, not full release gates.",
                           "CPU runner latency is not Android latency. No release or APK size claim.",
                           "Original rights and dangerous-species evidence remain uncleared."],
            "versions": {p:importlib.metadata.version(p) for p in ("ai-edge-quantizer","ai-edge-litert","numpy")},
            "models":{}}
    def save():
        (a.out/"compression_report.json").write_text(json.dumps(report,indent=2))
    for tag,sha in EXPECTED.items():
        assert digest(a.bundle/(tag+".tflite"))==sha, "Unexpected source model bytes"
    val_requested=sample(rows,"val",forced,127)
    test_requested=sample(rows,"test",forced,913)
    val=download(val_requested)
    test=download(test_requested)
    report["sample_counts"]={k: {"requested":len(req),"downloaded":len(got),
                                 "roles":dict(collections.Counter(r["role"] for r,_ in got))}
                             for k,req,got in (("val",val_requested,val),("test",test_requested,test))}
    save()
    for req,got in ((val_requested,val),(test_requested,test)):
        assert len(got)>=0.9*len(req), "Too many missing photos"
        assert all(sum(r["role"]==role for r,_ in got)>=100 for role in ("target","unsupported","nonplant"))
    for tag in EXPECTED:
        source=a.bundle/(tag+".tflite")
        baseline, baseline_time=predict(source,val)
        rec=report["models"][tag]={"baseline":{"bytes":source.stat().st_size,"sha256":digest(source),**baseline_time},
                                  "variants":{}}
        for variant in ("fp16","weight_int8","dynamic_int8"):
            dest=a.out/(tag+"_"+variant+".tflite")
            result=rec["variants"][variant]={}
            try:
                quantize(source,dest,variant)
                p, timing=predict(dest,val)
                result.update({"bytes":dest.stat().st_size,"sha256":digest(dest),**timing,
                               "validation":metrics(p,baseline,val,labels,tag,forced)})
                m=result["validation"]
                result["screen_pass"]=bool(m["agreement"]>=.99 and m["accuracy"]>=m["baseline_accuracy"]-.005
                                           and all(v["n"] and v["agreement"]>=.97 for v in m["by_role"].values())
                                           and dest.stat().st_size<source.stat().st_size)
            except Exception as e:
                result.update({"error":repr(e),"screen_pass":False})
            if not result["screen_pass"]:
                dest.unlink(missing_ok=True)
            save()
        eligible=[(v["bytes"],k) for k,v in rec["variants"].items() if v.get("screen_pass")]
        selection=min(eligible)[1] if eligible else "fp32"
        rec["selected_on_validation"]=selection
        base_test,base_time=predict(source,test)
        chosen=source if selection=="fp32" else a.out/(tag+"_"+selection+".tflite")
        p,timing=predict(chosen,test)
        rec["held_out_selected"]={**metrics(p,base_test,test,labels,tag,forced),**timing,"baseline_timing":base_time}
        save()
    report["selected_pair_bytes"]=sum(v["baseline"]["bytes"] if v["selected_on_validation"]=="fp32"
                                    else v["variants"][v["selected_on_validation"]]["bytes"] for v in report["models"].values())
    report["pair_target_bytes"]=45000000
    save()
    print(json.dumps(report,indent=2),flush=True)

if __name__=="__main__":
    main()
