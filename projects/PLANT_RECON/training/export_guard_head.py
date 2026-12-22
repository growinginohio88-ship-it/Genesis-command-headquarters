#!/usr/bin/env python3
"""Package a previously evaluated specialist as a compact, research-only embedding head.

Does not load a pickle, train a model, download photos or change shipping assets.
The wire format is big endian, versioned and hash-bound to the exact backbone.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import numpy as np

SPECIAL = {"__non_target__", "__other_catalog_target__", "__unsupported__"}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def export(source, out):
    report_bytes = (source / "hazard_eval.json").read_bytes()
    r = json.loads(report_bytes)
    if r.get("research_only") is not True or r.get("shipping_allowed") is not False:
        raise ValueError("not a research artifact")
    if r.get("status") != "evaluated" or any(r["missing_labels"].values()):
        raise ValueError("incomplete evaluation")
    labels = r["labels"]
    threshold = float(np.float32(r["threshold"]))
    backbone = r["backbone_sha256"]
    if not 0 < threshold <= 1 or len(backbone) != 64 or len(labels) != len(set(labels)) or not SPECIAL <= set(labels):
        raise ValueError("invalid metadata")
    with np.load(source / "hazard_head_research.npz", allow_pickle=False) as z:
        mean, scale, weights, bias = (z[k].astype(np.float32) for k in ("mean", "scale", "weights", "bias"))
    n = len(labels)
    if mean.shape != (768,) or scale.shape != (768,) or weights.shape != (n,768) or bias.shape != (n,):
        raise ValueError("unexpected shapes")
    if not all(np.isfinite(x).all() for x in (mean,scale,weights,bias)) or not (scale > 0).all():
        raise ValueError("invalid weights")
    payload = bytearray(b"PRGH0001")
    payload.extend(bytes.fromhex(backbone))
    payload.extend(struct.pack(">IIf",768,n,threshold))
    for label in labels:
        b = label.encode("ascii")
        if not 0 < len(b) <= 128:
            raise ValueError("bad label")
        payload.extend(struct.pack(">H",len(b)))
        payload.extend(b)
    for a in (mean,scale,weights,bias):
        payload.extend(a.astype(">f4").tobytes())
    out.mkdir(parents=True,exist_ok=True)
    (out / "hazard_head.prgh").write_bytes(payload)
    # Portable deterministic numeric parity inputs, not botanical photos or accuracy evidence.
    rows = []
    for x in (mean, mean+scale, mean-scale, mean+scale*np.sin(np.arange(768))):
        x = x.astype(np.float32)
        logits = weights.astype(np.float64) @ ((x.astype(np.float64)-mean)/scale) + bias
        p = np.exp(logits-logits.max()); p /= p.sum()
        risk = float(sum(v for l,v in zip(labels,p) if l not in SPECIAL))
        rows.append({"embedding":x.tolist(),"hazard_score":risk,"alert":risk >= threshold,
                     "top_label":labels[int(p.argmax())]})
    meta = {"research_only":True,"shipping_allowed":False,"head_sha256":sha(payload),
            "backbone_sha256":backbone,"report_sha256":sha(report_bytes),
            "bytes":len(payload),"labels":labels,"threshold":threshold,
            "held_out_test":r["held_out_test"],"validation":r["validation"]}
    (out/"hazard_head_manifest.json").write_text(json.dumps(meta,indent=2,allow_nan=False))
    (out/"numeric_parity.json").write_text(json.dumps(rows,allow_nan=False))
    lines = [sha(payload)+"\t"+backbone]
    for row in rows:
        lines.append("\t".join([str(row["hazard_score"]), str(row["alert"]).lower(), row["top_label"]] + [str(v) for v in row["embedding"]]))
    (out/"numeric_parity.tsv").write_text("\n".join(lines)+"\n",encoding="utf-8")
    print("Research head bytes:",len(payload))
    print("Held-out:",json.dumps({k:v for k,v in r["held_out_test"].items() if k!="by_label"}))
    return meta

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--source",type=Path,required=True)
    ap.add_argument("--out",type=Path,required=True)
    args=ap.parse_args()
    export(args.source,args.out)
