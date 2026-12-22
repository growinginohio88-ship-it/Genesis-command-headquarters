#!/usr/bin/env python3
"""Opt-in shared-backbone experiment using the *already trained* primary head.

Called from train_model.py only while the original trained head is in memory.
No second species training, no shipping assets, no model promotion.
"""
import hashlib
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
import embed_shard


class SharedSpeciesNet(nn.Module):
    def __init__(self, species_net):
        super().__init__()
        self.net = species_net

    def forward(self, x):
        z = (x.permute(0, 3, 1, 2) - self.net.m) / self.net.s
        features = embed_shard.species_features(self.net.backbone, z)
        scores = F.softmax(self.net.head(features), dim=1)
        return torch.cat((scores, features), dim=1)


def export_research(species_net, pairs, primary_path, backbone_sha, guard_dir, out_dir,
                    converter, quantizer, lite_factory):
    from export_guard_head import SPECIAL, export
    guard_dir, out = Path(guard_dir), Path(out_dir)
    if not pairs or len(pairs) < 100:
        raise ValueError("shared export needs at least 100 held-out photo pairs")
    if out.exists() and any(out.iterdir()):
        raise ValueError("shared research output must be empty")
    out.mkdir(parents=True, exist_ok=True)
    portable = out / "portable"
    meta = export(guard_dir, portable)
    if meta["backbone_sha256"] != backbone_sha:
        raise ValueError("hazard and primary backbone mismatch")
    with np.load(guard_dir / "hazard_head_research.npz", allow_pickle=False) as z:
        mean, scale, weights, bias = (z[k].astype(np.float64) for k in ("mean","scale","weights","bias"))
    labels = meta["labels"]
    hazard_indices = np.array([i for i,l in enumerate(labels) if l not in SPECIAL])
    def alert(features):
        scores = weights @ ((features.astype(np.float64)-mean)/scale) + bias
        p = np.exp(scores-scores.max()); p /= p.sum()
        return float(p[hazard_indices].sum()) >= meta["threshold"]

    model = SharedSpeciesNet(species_net).eval()
    f32 = out / "shared_f32.tflite"
    quant = out / "shared_int8.tflite"
    converter(model, str(f32), "research-shared")
    variants = {"float32": f32}
    try:
        quantizer(str(f32), str(quant))
        if quant.exists():
            variants["int8"] = quant
    except Exception as exc:
        print("Research shared quantization unavailable:", str(exc)[:300], flush=True)
    primary = lite_factory(str(primary_path))
    refs = []
    with torch.no_grad():
        for _, _, image in pairs:
            x = (image.astype(np.float32) / 255.0)[None]
            pt = model(torch.from_numpy(x)).numpy()[0]
            original = primary(x)[0]
            if pt.size != original.size + 768:
                raise ValueError("shared output shape mismatch")
            refs.append((x, original, pt[-768:]))
    results = {}
    for name, path in variants.items():
        runtime = lite_factory(str(path))
        top_same = warning_same = 0
        max_prob_diff = 0.
        max_feature_diff = 0.
        valid = True
        for x, original, pt_features in refs:
            combined = runtime(x)[0]
            if combined.size != original.size + 768 or not np.isfinite(combined).all():
                valid = False
                break
            scores, features = combined[:-768], combined[-768:]
            if np.any(scores < 0) or np.any(scores > 1) or abs(float(scores.sum())-1) > .01:
                valid = False
                break
            top_same += int(scores.argmax() == original.argmax())
            warning_same += int(alert(features) == alert(pt_features))
            max_prob_diff = max(max_prob_diff, float(np.max(np.abs(scores-original))))
            max_feature_diff = max(max_feature_diff, float(np.max(np.abs(features-pt_features))))
        results[name] = {"valid":valid, "images":len(refs),
            "species_top1_agreement":top_same/len(refs), "hazard_alert_agreement":warning_same/len(refs),
            "max_primary_probability_difference":max_prob_diff, "max_embedding_difference":max_feature_diff,
            "bytes":path.stat().st_size, "sha256":hashlib.sha256(path.read_bytes()).hexdigest()}
    # Exploratory export gates only. Agreement is not botanical accuracy, and actual
    # Android preprocessing/device parity, paired safety gains, rights and size are still required.
    report = {"research_only":True, "shipping_allowed":False,
              "primary_sha256":hashlib.sha256(Path(primary_path).read_bytes()).hexdigest(),
              "backbone_sha256":backbone_sha, "guard_head_sha256":meta["head_sha256"],
              "primary_output_size":int(refs[0][1].size), "embedding_size":768,
              "variants":results, "limitations":"No release approval; no accuracy or safety inference from parity alone."}
    (out/"shared_eval.json").write_text(json.dumps(report, indent=2, allow_nan=False))
    print("Shared research parity:", json.dumps(results), flush=True)
    return report
