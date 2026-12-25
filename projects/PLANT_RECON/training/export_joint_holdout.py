#!/usr/bin/env python3
"""Materialize held-out scores from cached embeddings and trained heads.

Does not retrain. Writes aligned test arrays for evaluate_guard_joint.py.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import train_model  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--shards", required=True)
    ap.add_argument("--checkpoint", required=True)
    ap.add_argument("--version", default="1.0.1-recovery")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    classes, images, idx, X, G, infos, _ = train_model.load(a.manifest, a.shards, include_aug=False)
    n = len(classes)
    y, kingdom, split, role, _ = train_model.labels_for(classes, images, idx)
    te = split == "test"
    state = torch.load(os.path.join(a.checkpoint, "heads.pt"), map_location="cpu", weights_only=True)
    if state.get("version") != a.version:
        raise SystemExit("checkpoint version mismatch")
    head = train_model.Head(X.shape[1], n + 2, np.zeros(X.shape[1], np.float32), np.ones(X.shape[1], np.float32))
    gate_head = train_model.Head(G.shape[1], 3, np.zeros(G.shape[1], np.float32), np.ones(G.shape[1], np.float32))
    head.load_state_dict(state["species"])
    gate_head.load_state_dict(state["gate"])
    head.eval()
    gate_head.eval()
    P = train_model.probs(head, X[te], batch=1024).numpy()
    with torch.no_grad():
        logits = []
        xt = G[te]
        for b in range(0, len(xt), 8192):
            l = gate_head(torch.from_numpy(xt[b:b + 8192].astype(np.float32)))
            logits.append(F.softmax(torch.cat([l, torch.full_like(l[:, :1], -30.0)], 1), 1))
        GP = torch.cat(logits).numpy()
    gid, fid = {}, {}
    genus_of = [gid.setdefault(c["genus_id"] or f"g{c['class_index']}", len(gid)) for c in classes]
    family_of = [fid.setdefault(c["family_id"] or f"f{c['class_index']}", len(fid)) for c in classes]
    kingdom_of = [0 if c["kingdom"] == "plantae" else 1 for c in classes]
    np.savez_compressed(out / "species_probs.npz", P=P.astype(np.float32))
    np.savez_compressed(out / "gate_probs.npz", GP=GP.astype(np.float32))
    np.savez_compressed(out / "embeddings.npz", X=X[te].astype(np.float32))
    meta = {
        "n": n,
        "y": y[te].astype(int).tolist(),
        "role": role[te].tolist(),
        "genus_of": genus_of,
        "family_of": family_of,
        "kingdom_of": kingdom_of,
        "backbone_sha256": infos[0]["species_weights_sha256"],
        "test_images": int(te.sum()),
    }
    (out / "labels.json").write_text(json.dumps(meta), encoding="utf-8")
    forced = []
    for c in classes:
        if c.get("forced") != "1":
            continue
        ci = int(c["class_index"])
        forced.append({
            "name": c["name"],
            "train": int(((split == "train") & (y == ci)).sum()),
            "val": int(((split == "val") & (y == ci)).sum()),
            "test": int(((split == "test") & (y == ci)).sum()),
        })
    (out / "dangerous_holdout_counts.json").write_text(json.dumps(forced, indent=2) + "\n", encoding="utf-8")
    print("wrote", out, "test", int(te.sum()), flush=True)


if __name__ == "__main__":
    main()
