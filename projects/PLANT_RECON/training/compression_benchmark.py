#!/usr/bin/env python3
"""Research-only compression benchmark of the saved 1.0.1 recovery model; no retraining."""
from __future__ import annotations

import argparse
import collections
import concurrent.futures
import csv
import hashlib
import importlib.metadata
import json
import os
import re
import time
from pathlib import Path

import numpy as np
from embed_shard import fetch
from ai_edge_quantizer import quantizer, recipe_manager
from ai_edge_quantizer.recipe import AlgorithmName, qtyping
from ai_edge_quantizer.utils import tfl_flatbuffer_utils as flatbuffers
from ai_edge_litert.interpreter import Interpreter

import decision_engine

EXPECTED = {
    "species": "ea9997fb474c70ae81377197e8a1fce86be0aa59d8a32bbf333c8851e6fba07f",
    "gate": "109700b68d895eb8932f23e0d5b4a9a4a3093ec0c18fc8c12fa7e78506bfe0b7",
}
FP16_BASELINE = {
    "species": {
        "bytes": 53252576,
        "sha256": "c7a083effc56adb1f63950d59c00e2ac3748be2ded0d106a69443d84c34980c5",
    },
    "gate_bytes": 3223760,
    "pair_bytes": 56476336,
}
MLP_WEIGHT_SHAPE = [384, 1536]
CLASSIFIER_OUTPUTS = 5015
OPT005_THRESHOLDS = {
    "identifyMinScore": 0.95,
    "identifyMinMargin": 0.00,
    "closeMatchMinScore": 0.95,
    "groupMinScore": 0.92,
    "groupMinMargin": 0.00,
    "groupMinTopScore": 0.05,
    "groupMaxUnknownMass": 0.10,
    "nonPlantRejectScore": 0.50,
    "possibilityMinScore": 0.05,
}
GATE_MINIMUM = 0.50
GATE_MARGIN = 0.20


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def peak_rss_bytes():
    try:
        import psutil
        return int(psutil.Process(os.getpid()).memory_info().rss)
    except Exception:
        pass
    try:
        import resource
        usage = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        # Linux reports kilobytes; macOS reports bytes.
        return int(usage * 1024 if usage < 10**9 else usage)
    except Exception:
        return None


def tensor_type_name(code):
    name = flatbuffers.TENSOR_CODE_TO_TYPE.get(int(code), str(code))
    return getattr(name, "value", name) if not isinstance(name, str) else name


def op_code_name(model, opcode_index):
    code = model.operatorCodes[opcode_index].builtinCode
    name = flatbuffers.TFL_OP_CODE_TO_NAME.get(code)
    if name is None:
        return str(code)
    return getattr(name, "value", str(name))


def buffer_nbytes(model, tensor):
    data = model.buffers[tensor.buffer].data
    return 0 if data is None else int(len(data))


def op_scope_from_output_name(name):
    """Match ai_edge_quantizer.utils.tfl_flatbuffer_utils.get_op_scope.

    The quantizer joins output tensor names and appends a trailing semicolon.
    A recipe regex built from the bare tensor name does not match that scope.
    """
    text = str(name)
    return text if text.endswith(";") else text + ";"


def scope_regex(names):
    if not names:
        raise ValueError("selective recipe needs at least one operator scope")
    return "^(?:" + "|".join(re.escape(op_scope_from_output_name(name)) for name in names) + ")$"


def inspect_model(path):
    """Read stored tensor dtypes and buffer sizes from the TFLite flatbuffer."""
    model = flatbuffers.read_model(Path(path))
    tensors = []
    dtype_bytes = collections.Counter()
    constant_bytes = 0
    for subgraph in model.subgraphs:
        for tensor in subgraph.tensors:
            nbytes = buffer_nbytes(model, tensor)
            dtype = tensor_type_name(tensor.type)
            shape = [int(v) for v in (tensor.shape if tensor.shape is not None else [])]
            rec = {
                "name": flatbuffers.get_tensor_name(tensor),
                "dtype": dtype,
                "shape": shape,
                "bytes": nbytes,
            }
            tensors.append(rec)
            if nbytes:
                dtype_bytes[dtype] += nbytes
                constant_bytes += nbytes
        operators = []
        producers = {}
        for op in subgraph.operators:
            for out in op.outputs:
                if out >= 0:
                    producers[int(out)] = op
        for op in subgraph.operators:
            op_name = op_code_name(model, op.opcodeIndex)
            outputs = [subgraph.tensors[i] for i in op.outputs if i >= 0]
            inputs = [subgraph.tensors[i] for i in op.inputs if i >= 0]
            output_name = flatbuffers.get_tensor_name(outputs[0]) if outputs else ""
            weight = None
            if op_name == "FULLY_CONNECTED" and len(op.inputs) >= 2 and int(op.inputs[1]) >= 0:
                w_index = int(op.inputs[1])
                w = subgraph.tensors[w_index]
                stored = w
                producer = producers.get(w_index)
                if producer is not None and buffer_nbytes(model, w) == 0:
                    for src in producer.inputs:
                        if src >= 0 and buffer_nbytes(model, subgraph.tensors[src]):
                            stored = subgraph.tensors[src]
                            break
                weight = {
                    "name": flatbuffers.get_tensor_name(w),
                    "dtype": tensor_type_name(w.type),
                    "shape": [int(v) for v in (w.shape if w.shape is not None else [])],
                    "bytes": buffer_nbytes(model, w),
                    "stored_name": flatbuffers.get_tensor_name(stored),
                    "stored_dtype": tensor_type_name(stored.type),
                    "stored_bytes": buffer_nbytes(model, stored),
                }
            operators.append({
                "op": op_name,
                "scope": flatbuffers.get_op_scope(op, subgraph.tensors),
                "output_name": output_name,
                "weight": weight,
            })
    return {
        "file_bytes": Path(path).stat().st_size,
        "constant_bytes": constant_bytes,
        "constant_bytes_by_dtype": dict(dtype_bytes),
        "fully_connected": [op for op in operators if op["op"] == "FULLY_CONNECTED"],
        "operator_count": len(operators),
    }


def classify_fc(op):
    weight = op.get("weight") or {}
    shape = sorted(weight.get("shape") or [])
    name = (op.get("output_name") or "") + " " + (weight.get("name") or "")
    if shape == MLP_WEIGHT_SHAPE:
        return "mlp"
    if CLASSIFIER_OUTPUTS in (weight.get("shape") or []):
        return "classifier"
    if re.search(r"attn|attention|qkv|query|key|value", name, re.I):
        return "attention"
    return "other_fc"


def block_index(op):
    match = re.search(r"NestedTensorBlock_(\d+)", op.get("output_name") or "")
    return int(match.group(1)) if match else None


def is_mlp_fc2(op):
    return "Linear_fc2" in (op.get("output_name") or "")


def select_scopes(inventory, variant):
    selected = []
    for op in inventory["fully_connected"]:
        kind = classify_fc(op)
        take = False
        if variant in (
            "mixed_mlp_weight",
            "mixed_mlp_dynamic",
            "mixed_mlp_mse",
            "mixed_mlp_head_weight",
        ) and kind == "mlp":
            take = True
        if variant == "mixed_mlp_head_weight" and kind == "classifier":
            take = True
        if variant == "mixed_mlp_late_weight" and kind == "mlp" and (block_index(op) or -1) >= 6:
            take = True
        if variant == "mixed_mlp_midlate_weight" and kind == "mlp" and (block_index(op) or -1) >= 4:
            take = True
        if variant == "mixed_fc2_weight" and kind == "mlp" and is_mlp_fc2(op):
            take = True
        if variant == "mixed_classifier_weight" and kind == "classifier":
            take = True
        if take:
            selected.append(op)
    return selected


def build_recipe(source, variant):
    """FP16 for the whole graph, then selective INT8. Later recipes win."""
    rm = recipe_manager.RecipeManager()
    rm.add_quantization_config(
        regex=".*",
        operation_name=qtyping.TFLOperationName.ALL_SUPPORTED,
        op_config=qtyping.OpQuantizationConfig(
            weight_tensor_config=qtyping.TensorQuantizationConfig(
                num_bits=16, dtype=qtyping.TensorDataType.FLOAT
            ),
            compute_precision=qtyping.ComputePrecision.FLOAT,
        ),
        algorithm_key=AlgorithmName.FLOAT_CASTING,
    )
    inventory = inspect_model(source)
    selected = [] if variant == "fp16" else select_scopes(inventory, variant)
    if variant != "fp16":
        if not selected:
            raise RuntimeError(f"No matching operators for {variant}")
        names = [op["output_name"] for op in selected]
        if len(set(names)) != len(names):
            raise RuntimeError("Ambiguous fully-connected output names")
        regex = scope_regex(names)
        # Confirm the later INT8 rule actually overrides FP16 on each selected scope.
        for op in selected:
            algorithm, config = None, None
            probe = recipe_manager.RecipeManager()
            probe.add_quantization_config(
                regex=".*",
                operation_name=qtyping.TFLOperationName.ALL_SUPPORTED,
                op_config=qtyping.OpQuantizationConfig(
                    weight_tensor_config=qtyping.TensorQuantizationConfig(
                        num_bits=16, dtype=qtyping.TensorDataType.FLOAT
                    ),
                    compute_precision=qtyping.ComputePrecision.FLOAT,
                ),
                algorithm_key=AlgorithmName.FLOAT_CASTING,
            )
            adder = probe.add_dynamic_config if variant.endswith("_dynamic") else probe.add_weight_only_config
            algo = AlgorithmName.MSE if variant.endswith("_mse") else AlgorithmName.MIN_MAX_UNIFORM_QUANT
            adder(regex=regex, operation_name=qtyping.TFLOperationName.FULLY_CONNECTED, num_bits=8, algorithm_key=algo)
            algorithm, config = probe.get_quantization_configs(
                qtyping.TFLOperationName.FULLY_CONNECTED, op["scope"]
            )
            bits = None if config.weight_tensor_config is None else config.weight_tensor_config.num_bits
            if algorithm == AlgorithmName.FLOAT_CASTING or bits != 8:
                raise RuntimeError(f"Selective INT8 did not bind to scope {op['scope']}")
        adder = rm.add_dynamic_config if variant.endswith("_dynamic") else rm.add_weight_only_config
        algo = AlgorithmName.MSE if variant.endswith("_mse") else AlgorithmName.MIN_MAX_UNIFORM_QUANT
        adder(regex=regex, operation_name=qtyping.TFLOperationName.FULLY_CONNECTED, num_bits=8, algorithm_key=algo)
    return rm.get_quantization_recipe(), {
        "matched_ops": len(selected),
        "matched_weights": sum(int(np.prod(op["weight"]["shape"])) for op in selected),
        "matched_output_names": [op["output_name"] for op in selected],
        "matched_scopes": [op["scope"] for op in selected],
        "matched_kinds": dict(collections.Counter(classify_fc(op) for op in selected)),
        "source_inventory": summarize_inventory(inventory),
    }


def summarize_inventory(inventory):
    kinds = collections.Counter(classify_fc(op) for op in inventory["fully_connected"])
    weight_dtypes = collections.Counter(
        (op.get("weight") or {}).get("stored_dtype") or (op.get("weight") or {}).get("dtype", "none")
        for op in inventory["fully_connected"]
    )
    return {
        "file_bytes": inventory["file_bytes"],
        "constant_bytes": inventory["constant_bytes"],
        "constant_bytes_by_dtype": inventory["constant_bytes_by_dtype"],
        "fully_connected_ops": len(inventory["fully_connected"]),
        "fully_connected_kinds": dict(kinds),
        "fully_connected_weight_dtypes": dict(weight_dtypes),
        "fully_connected_weight_bytes": sum(
            (op.get("weight") or {}).get("stored_bytes", (op.get("weight") or {}).get("bytes", 0))
            for op in inventory["fully_connected"]
        ),
    }


def quantize(source, dest, variant):
    recipe, scope = build_recipe(source, variant)
    q = quantizer.Quantizer(str(source))
    q.load_quantization_recipe(recipe)
    q.quantize().export_model(str(dest))
    after = inspect_model(dest)
    scope["quantized_inventory"] = summarize_inventory(after)
    if variant != "fp16":
        selected_names = set(scope["matched_output_names"])
        quantized_selected = []
        for op in after["fully_connected"]:
            if op["output_name"] in selected_names or op["scope"].rstrip(";") in selected_names:
                quantized_selected.append({
                    "output_name": op["output_name"],
                    "weight_dtype": (op.get("weight") or {}).get("dtype"),
                    "stored_weight_dtype": (op.get("weight") or {}).get("stored_dtype"),
                    "stored_weight_bytes": (op.get("weight") or {}).get("stored_bytes"),
                    "weight_shape": (op.get("weight") or {}).get("shape"),
                })
        scope["selected_after_quantization"] = quantized_selected
        int8_selected = [row for row in quantized_selected if "INT8" in str(row["stored_weight_dtype"])]
        scope["selected_int8_ops"] = len(int8_selected)
        if Path(dest).stat().st_size >= Path(source).stat().st_size:
            raise RuntimeError("quantized file is not smaller than the float32 source")
    return scope


def sample(rows, split, forced, seed, counts=(600, 150, 150)):
    rng = np.random.default_rng(seed)
    chosen = []
    for role, count in zip(("target", "unsupported", "nonplant"), counts):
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
    load_start = time.perf_counter()
    rss_before = peak_rss_bytes()
    model = Interpreter(model_path=str(path), num_threads=4)
    model.allocate_tensors()
    load_ms = (time.perf_counter() - load_start) * 1000
    inp, out = model.get_input_details()[0], model.get_output_details()[0]
    assert inp["dtype"] == np.float32 and out["dtype"] == np.float32

    def run(x):
        model.set_tensor(inp["index"], (x.astype(np.float32) / 255.0)[None])
        start = time.perf_counter()
        model.invoke()
        return model.get_tensor(out["index"])[0], (time.perf_counter() - start) * 1000

    cold_out, cold_ms = run(samples[0][1])
    for _ in range(5):
        run(samples[0][1])
    outputs, elapsed = zip(*(run(x) for _, x in samples))
    outputs = np.asarray(outputs)
    assert np.isfinite(outputs).all()
    if outputs.ndim == 2 and outputs.shape[1] > 1:
        assert np.allclose(outputs.sum(1), 1, atol=1e-3)
    rss_after = peak_rss_bytes()
    return outputs, {
        "load_ms": float(load_ms),
        "cold_ms": float(cold_ms),
        "median_ms": float(np.median(elapsed)),
        "p95_ms": float(np.percentile(elapsed, 95)),
        "peak_rss_bytes": rss_after,
        "rss_before_load_bytes": rss_before,
        "threads": 4,
        "runtime": "ai_edge_litert.interpreter.Interpreter CPU",
    }


def metrics(p, ref, samples, label_map, tag, forced):
    pred, base = p.argmax(1), ref.argmax(1)
    groups = {}
    for role in ("target", "unsupported", "nonplant", "forced_target"):
        inds = [
            i for i, (r, _) in enumerate(samples)
            if (r["role"] == role or (role == "forced_target" and r["role"] == "target" and r["label"] in forced))
        ]
        groups[role] = {"n": len(inds), "agreement": float(np.mean(pred[inds] == base[inds])) if inds else None}
    truth = np.array([
        label_map[r["label"]] if r["role"] == "target" else len(label_map) + (r["role"] == "nonplant")
        for r, _ in samples
    ] if tag == "species" else
        [{"plantae": 0, "fungi": 1}.get(r["kingdom"], 2) for r, _ in samples])

    def decisive(x):
        if tag == "species":
            return (x.argmax(1) < len(label_map)) & (x.max(1) >= .95)
        t = np.sort(x, axis=1)
        return (x.argmax(1) < 2) & (t[:, -1] >= .5) & ((t[:, -1] - t[:, -2]) >= .2)

    d, b = decisive(p), decisive(ref)
    return {
        "decision_agreement": float(np.mean(d == b)),
        "new_confident_wrong": int(np.sum(d & (pred != truth) & ~(b & (base != truth)))),
        "agreement": float(np.mean(pred == base)),
        "accuracy": float(np.mean(pred == truth)),
        "baseline_accuracy": float(np.mean(base == truth)),
        "max_abs_probability_delta": float(np.max(np.abs(p - ref))),
        "by_role": groups,
    }


def maps_from_classes(classes):
    gid, fid = {}, {}
    genus_of = [gid.setdefault(c["genus_id"] or f"g{c['class_index']}", len(gid)) for c in classes]
    family_of = [fid.setdefault(c["family_id"] or f"f{c['class_index']}", len(fid)) for c in classes]
    kingdom_of = [0 if c["kingdom"] == "plantae" else 1 for c in classes]
    return np.asarray(genus_of), np.asarray(family_of), np.asarray(kingdom_of)


def decision_metrics(species_probs, gate_probs, samples, classes, label_map):
    n = len(label_map)
    genus_of, family_of, kingdom_of = maps_from_classes(classes)
    gk = decision_engine.gate_kind(gate_probs, GATE_MINIMUM, GATE_MARGIN)
    y = np.array([
        label_map[r["label"]] if r["role"] == "target" else n + (r["role"] == "nonplant")
        for r, _ in samples
    ])
    role = np.array([r["role"] for r, _ in samples])
    kind, pick = decision_engine.simulate(
        species_probs, gk, OPT005_THRESHOLDS, n, genus_of, family_of, kingdom_of
    )
    return decision_engine.outcome_metrics(kind, pick, y, n, genus_of, family_of, role)


def screen_pass(result, baseline_bytes, variant, fp16_bytes):
    m = result["validation"]
    size_ok = result["bytes"] < baseline_bytes
    if variant != "fp16":
        size_ok = size_ok and result["bytes"] < fp16_bytes
        size_ok = size_ok and result.get("scope", {}).get("selected_int8_ops", 0) == result.get("scope", {}).get("matched_ops", -1)
    return bool(
        m["agreement"] >= .99
        and m["accuracy"] >= m["baseline_accuracy"] - .005
        and m["decision_agreement"] >= .99
        and m["new_confident_wrong"] == 0
        and all(v["n"] and v["agreement"] >= .97 for v in m["by_role"].values())
        and size_ok
        and result["median_ms"] <= result.get("baseline_median_ms", result["median_ms"]) * 1.05
    )


def write_checksums(out_dir):
    lines = []
    for path in sorted(Path(out_dir).glob("*")):
        if path.is_file() and path.name != "SHA256SUMS":
            lines.append(f"{digest(path)}  {path.name}")
    (Path(out_dir) / "SHA256SUMS").write_text("\n".join(lines) + ("\n" if lines else ""))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bundle", type=Path, required=True)
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    classes = list(csv.DictReader(open(a.manifest / "classes.csv")))
    rows = list(csv.DictReader(open(a.manifest / "images.csv")))
    labels = {r["taxon_id"]: int(r["class_index"]) for r in classes}
    forced = {r["taxon_id"] for r in classes if r["forced"] == "1"}
    report = {
        "research_only": True,
        "source_run": 51019384444,
        "production_eligible": False,
        "license_reviewed": False,
        "limitations": [
            "Screening on sampled validation and held-out rows, not full release gates.",
            "CPU runner latency, load time and RSS are not Android measurements.",
            "Physical-device cold/warm latency, thermal behavior and battery were not measured.",
            "Original rights and dangerous-species evidence remain uncleared.",
            "Compressed binaries are research artifacts and are not packaged for release.",
        ],
        "recipe_corrections": [
            "Operator matching now uses the quantizer scope, which appends a trailing semicolon to the output tensor name.",
            "Selective INT8 recipes are applied after the FP16 default because later RecipeManager entries have higher priority.",
            "A mixed variant fails unless selected fully-connected weights are stored as INT8 and the file is smaller than FP16.",
        ],
        "versions": {p: importlib.metadata.version(p) for p in ("ai-edge-quantizer", "ai-edge-litert", "numpy")},
        "models": {},
        "investigations": {
            "shared_backbone": "Not justified without retraining. Species uses DINOv2 ViT-S/14; the organism gate uses MobileNetV3-Small.",
            "compact_student": "Not justified in this package. Distillation would be new training and must preserve all 5,013 classes.",
            "full_int8": "Previously failed accuracy screening; not repeated as a release candidate.",
            "android_runtime": "Interpreter instances are already reused. Gate rejection already skips species inference. Hardware acceleration is unmeasured on physical devices.",
        },
    }

    def save():
        (a.out / "compression_report.json").write_text(json.dumps(report, indent=2))
        write_checksums(a.out)

    for tag, sha in EXPECTED.items():
        assert digest(a.bundle / (tag + ".tflite")) == sha, "Unexpected source model bytes"
        report.setdefault("source_inventory", {})[tag] = summarize_inventory(inspect_model(a.bundle / (tag + ".tflite")))
    val_requested = sample(rows, "val", forced, 127)
    test_requested = sample(rows, "test", forced, 913)
    val = download(val_requested)
    test = download(test_requested)
    report["sample_counts"] = {
        k: {
            "requested": len(req),
            "downloaded": len(got),
            "roles": dict(collections.Counter(r["role"] for r, _ in got)),
        }
        for k, req, got in (("val", val_requested, val), ("test", test_requested, test))
    }
    save()
    for req, got in ((val_requested, val), (test_requested, test)):
        assert len(got) >= 0.9 * len(req), "Too many missing photos"
        assert all(sum(r["role"] == role for r, _ in got) >= 100 for role in ("target", "unsupported", "nonplant"))

    gate_val, _ = predict(a.bundle / "gate.tflite", val)
    gate_test, _ = predict(a.bundle / "gate.tflite", test)

    retained = []
    for tag in EXPECTED:
        source = a.bundle / (tag + ".tflite")
        baseline, baseline_time = predict(source, val)
        rec = report["models"][tag] = {
            "baseline": {"bytes": source.stat().st_size, "sha256": digest(source), **baseline_time},
            "variants": {},
        }
        variants = (
            (
                "fp16",
                "mixed_mlp_weight",
                "mixed_mlp_dynamic",
                "mixed_mlp_mse",
                "mixed_mlp_head_weight",
                "mixed_mlp_late_weight",
                "mixed_mlp_midlate_weight",
                "mixed_fc2_weight",
                "mixed_classifier_weight",
            )
            if tag == "species" else ("fp16",)
        )
        fp16_bytes = None
        for variant in variants:
            dest = a.out / (tag + "_" + variant + ".tflite")
            result = rec["variants"][variant] = {}
            try:
                result["scope"] = quantize(source, dest, variant)
                p, timing = predict(dest, val)
                result.update({
                    "bytes": dest.stat().st_size,
                    "sha256": digest(dest),
                    **timing,
                    "baseline_median_ms": baseline_time["median_ms"],
                    "validation": metrics(p, baseline, val, labels, tag, forced),
                })
                if tag == "species":
                    result["validation_decision"] = decision_metrics(p, gate_val, val, classes, labels)
                if variant == "fp16":
                    fp16_bytes = dest.stat().st_size
                    expected = FP16_BASELINE["species"] if tag == "species" else {"bytes": FP16_BASELINE["gate_bytes"]}
                    result["reproduced_previous_fp16_bytes"] = dest.stat().st_size == expected["bytes"]
                    if tag == "species":
                        result["reproduced_previous_fp16_sha256"] = digest(dest) == FP16_BASELINE["species"]["sha256"]
                result["screen_pass"] = screen_pass(result, source.stat().st_size, variant, fp16_bytes or dest.stat().st_size)
            except Exception as e:
                result.update({"error": repr(e), "screen_pass": False})
            keep = variant == "fp16" or result.get("screen_pass")
            if dest.exists() and keep:
                retained.append(dest.name)
            elif dest.exists() and not keep:
                dest.unlink()
            save()
        eligible = [(v["bytes"], k) for k, v in rec["variants"].items() if v.get("screen_pass")]
        selection = min(eligible)[1] if eligible else "fp32"
        rec["selected_on_validation"] = selection
        base_test, base_time = predict(source, test)
        chosen = source if selection == "fp32" else a.out / (tag + "_" + selection + ".tflite")
        p, timing = predict(chosen, test)
        rec["held_out_selected"] = {
            **metrics(p, base_test, test, labels, tag, forced),
            **timing,
            "baseline_timing": base_time,
        }
        if tag == "species":
            rec["held_out_selected"]["decision"] = decision_metrics(p, gate_test, test, classes, labels)
            rec["held_out_baseline_decision"] = decision_metrics(base_test, gate_test, test, classes, labels)
        m = rec["held_out_selected"]
        rec["held_out_screen_pass"] = bool(
            m["agreement"] >= .99
            and m["decision_agreement"] >= .99
            and m["new_confident_wrong"] == 0
            and m["accuracy"] >= m["baseline_accuracy"] - .005
            and all(v["n"] and v["agreement"] >= .97 for v in m["by_role"].values())
        )
        fp16_path = a.out / (tag + "_fp16.tflite")
        if fp16_path.exists() and selection != "fp16":
            fp16_test, fp16_time = predict(fp16_path, test)
            rec["held_out_fp16"] = {
                **metrics(fp16_test, base_test, test, labels, tag, forced),
                **fp16_time,
            }
            if tag == "species":
                rec["held_out_fp16"]["decision"] = decision_metrics(fp16_test, gate_test, test, classes, labels)
        save()

    def pair_bytes(kind):
        total = 0
        for tag, rec in report["models"].items():
            if kind == "fp32":
                total += rec["baseline"]["bytes"]
            elif kind == "fp16":
                total += rec["variants"]["fp16"]["bytes"]
            else:
                selected = rec["selected_on_validation"]
                total += rec["baseline"]["bytes"] if selected == "fp32" else rec["variants"][selected]["bytes"]
        return total

    report["fp32_pair_bytes"] = pair_bytes("fp32")
    report["fp16_pair_bytes"] = pair_bytes("fp16")
    report["selected_pair_bytes"] = pair_bytes("selected")
    report["pair_target_bytes"] = 45000000
    report["fp16_meets_size_target"] = report["fp16_pair_bytes"] <= 45000000
    report["selected_meets_size_target"] = report["selected_pair_bytes"] <= 45000000
    report["selected_pair_screen_pass"] = all(v["held_out_screen_pass"] for v in report["models"].values())
    report["selected_pair_is_release_candidate"] = False
    report["retained_binaries"] = retained
    save()
    print(json.dumps(report, indent=2), flush=True)


if __name__ == "__main__":
    main()
