#!/usr/bin/env python3
"""Train the replacement organism gate head on frozen DINOv2 embeddings.

PR-026H / Decision A (2026-12-24): retire the MobileNetV3/timm
ImageNet-1k gate. This head is Genesis-trained on CC0/CC-BY manifest
rows only, consuming the existing 768-d DINOv2 species embeddings from
the embedding shards. No timm, no ImageNet, no new photo downloads.

Interface matches the old gate: 4 ordered softmax classes consumed by
decision_engine.gate_kind / Android LoadedOrganismGate. Trained classes
are 0=plant, 1=fungus, 2=animal/nonplant (the checkpoint gate head was
3-class with a -30 padded 4th logit; same construction here). Class 3
is the gate_kind abstention output, not a trained class.

Calibration of minimum/margin is validation-only (organism pass
>= 0.98). The reserved regression holdout must never be passed here.
Research only; HOLD unchanged.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

import numpy as np

ALLOWED_LICENSES = {"cc0", "cc-by"}
KINGDOM_TO_CLASS = {"plantae": 0, "plants": 0, "plant": 0,
                    "fungi": 1, "fungus": 1,
                    "animalia": 2, "animal": 2, "nonplant": 2}
TRAIN_CAP_PER_CLASS = 120_000


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def find_one(root: Path, name: str) -> Path:
    hits = sorted(root.rglob(name))
    if not hits:
        raise SystemExit(f"{name} not found under {root}")
    for h in hits:
        if (h.parent / "classes.csv").exists():
            return h
    return hits[0]


def load_rows(images_csv: Path):
    with images_csv.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    bad = Counter()
    for r in rows:
        lic = (r.get("license") or "").strip().lower()
        if lic not in ALLOWED_LICENSES:
            bad[lic] += 1
    if bad:
        raise SystemExit(f"non-eligible licenses in manifest: {dict(bad)}")
    return rows


def row_class(row):
    if (row.get("role") or "").strip().lower() == "nonplant":
        return 2
    return KINGDOM_TO_CLASS.get((row.get("kingdom") or "").strip().lower())


def load_embeddings(shard_root: Path, n_rows: int):
    shards = sorted(shard_root.rglob("shard_*.npz"))
    if not shards:
        raise SystemExit(f"no shard_*.npz under {shard_root}")
    emb = np.full((n_rows, 768), np.nan, dtype=np.float16)
    hashes = []
    seen = 0
    for shard in shards:
        hashes.append(f"{shard.name}:{sha256(shard)}")
        with np.load(shard) as z:
            idx = z["idx"].astype(np.int64)
            species = z["species"].astype(np.float16)
        if species.shape != (len(idx), 768):
            raise SystemExit(f"{shard.name}: bad species shape {species.shape}")
        emb[idx] = species
        seen += len(idx)
    print(f"embeddings: {seen} rows from {len(shards)} shards", flush=True)
    return emb, hashes


def softmax(logits):
    z = logits - logits.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


def train_logistic(emb, ix, y, epochs=60, lr=0.3, l2=1e-4, seed=20261224):
    rng = np.random.default_rng(seed)
    sub = ix[rng.choice(len(ix), min(50_000, len(ix)), replace=False)]
    Xs = emb[sub].astype(np.float32)
    mu, sd = Xs.mean(0), Xs.std(0) + 1e-6
    W = rng.normal(0, 0.01, (768, 3)).astype(np.float32)
    b = np.zeros(3, dtype=np.float32)
    counts = Counter(y.tolist())
    class_w = np.array([len(y) / (3 * counts[c]) for c in range(3)], dtype=np.float32)
    class_w /= class_w.mean()
    for ep in range(epochs):
        order = rng.permutation(len(ix))
        for start in range(0, len(order), 4096):
            j = order[start:start + 4096]
            Xb = (emb[ix[j]].astype(np.float32) - mu) / sd
            P = softmax(Xb @ W + b)
            Y = np.eye(3, dtype=np.float32)[y[j]]
            G = (P - Y) * class_w[y[j]][:, None] / len(j)
            W -= lr * (Xb.T @ G + l2 * W)
            b -= lr * G.sum(0)
        if ep % 10 == 9:
            print(f"gate epoch {ep + 1}/{epochs}", flush=True)
    W_raw = W / sd[:, None]
    b_raw = b - (mu / sd) @ W
    return W_raw.astype(np.float32), b_raw.astype(np.float32)


def predict(emb, ix, W, b):
    out = []
    for start in range(0, len(ix), 8192):
        out.append(softmax(emb[ix[start:start + 8192]].astype(np.float32) @ W + b))
    return np.concatenate(out) if out else np.zeros((0, W.shape[1]), np.float32)


def gate_kind(gp, minimum, margin):
    gp = np.asarray(gp, dtype=np.float64)
    order = np.argsort(-gp, axis=1)
    top, second = order[:, 0], order[:, 1]
    rows = np.arange(len(gp))
    ok = (gp[rows, top] >= minimum) & ((gp[rows, top] - gp[rows, second]) >= margin)
    return np.where(ok, top, 3).astype(np.int64)


def calibrate(gp, y):
    """Full sweep; final operating point is selected by the specialist
    stage via pinned decision_engine.calibrate_gate_rows rejection-limits
    logic (joint species+gate metrics), not here. No hard fallback:
    organism_pass is capped by raw accuracy, so a strictest fallback
    only throttles coverage. Provisional minimum/margin = highest
    organism_pass setting, for standalone use only."""
    organism = y < 2
    animal = y == 2
    sweep = []
    for minimum in [x / 100 for x in range(95, 49, -5)]:
        for margin in (0.20, 0.25, 0.30):
            gk = gate_kind(gp, minimum, margin)
            sweep.append({
                "minimum": minimum, "margin": margin,
                "organism_pass": float((gk[organism] == y[organism]).mean()) if organism.any() else 1.0,
                "animal_pass": float((gk[animal] == 2).mean()) if animal.any() else None,
                "animal_as_plant_rate": float((gk[animal] == 0).mean()) if animal.any() else None,
            })
    best = max(sweep, key=lambda r: (r["organism_pass"], r["minimum"], r["margin"]))
    return {"minimum": best["minimum"], "margin": best["margin"],
            "organism_pass": best["organism_pass"],
            "selection": "provisional_highest_organism_pass_pending_specialist_rejection_limits",
            "sweep": sweep}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--shards", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--epochs", type=int, default=60)
    a = ap.parse_args()
    if "RESERVED" in str(a.manifest).upper() or "RESERVED" in str(a.shards).upper():
        raise SystemExit("reserved regression holdout must never be used for gate training")

    images_csv = find_one(a.manifest, "images.csv")
    rows = load_rows(images_csv)
    emb, shard_hashes = load_embeddings(a.shards, len(rows))
    finite = np.isfinite(emb).all(axis=1)

    splits = {}
    for split in ("train", "val", "test"):
        ix = np.array([i for i, r in enumerate(rows)
                       if (r.get("split") or "").strip().lower() == split
                       and row_class(r) is not None and finite[i]], dtype=np.int64)
        y = np.array([row_class(rows[i]) for i in ix], dtype=np.int64)
        splits[split] = (ix, y)
        print(split, len(ix), Counter(y.tolist()), flush=True)
    if not len(splits["train"][1]) or not len(splits["val"][1]):
        raise SystemExit("need non-empty train and val splits")

    rng = np.random.default_rng(20261224)
    tr_ix, tr_y = splits["train"]
    keep = []
    for c in range(3):
        pos = np.flatnonzero(tr_y == c)
        if len(pos) > TRAIN_CAP_PER_CLASS:
            pos = rng.choice(pos, TRAIN_CAP_PER_CLASS, replace=False)
        keep.append(pos)
    keep = np.sort(np.concatenate(keep))
    W, b = train_logistic(emb, tr_ix[keep], tr_y[keep], epochs=a.epochs)
    W4 = np.concatenate([W, np.zeros((768, 1), np.float32)], axis=1)
    b4 = np.concatenate([b, np.array([-30.0], np.float32)])

    report = {"research_only": True, "shipping_allowed": False,
              "gate": "genesis_head_on_dinov2_embedding_768_to_4",
              "imagenet_or_timm_used": False,
              "classes": ["plant", "fungus", "animal_nonplant", "abstain"],
              "images_sha256": sha256(images_csv),
              "shards": shard_hashes,
              "train_rows_used": int(len(keep)),
              "license_counts": dict(Counter((r.get("license") or "").lower() for r in rows))}
    for split in ("val", "test"):
        ix, y = splits[split]
        if not len(y):
            continue
        gp = predict(emb, ix, W4, b4)
        pred = gp.argmax(1)
        report[split] = {
            "n": int(len(y)),
            "accuracy": float((pred == y).mean()),
            "per_class_accuracy": {str(c): float((pred[y == c] == c).mean())
                                   for c in range(3) if (y == c).any()},
            "per_class_n": {str(c): int((y == c).sum()) for c in range(3)},
        }
        if split == "val":
            report["calibration"] = calibrate(gp, y)
    report["criteria"] = {
        "val_accuracy_at_least_0.965": report.get("val", {}).get("accuracy", 0) >= 0.965,
        "organism_pass_at_least_0.98": (report.get("calibration", {}).get("organism_pass") or 0) >= 0.98,
        "organism_pass_ceiling_note": "organism_pass is capped by raw organism accuracy; final operating point selected by specialist stage under rejection limits",
    }
    a.out.mkdir(parents=True, exist_ok=True)
    np.savez(a.out / "gate_head.npz", W=W4, b=b4,
             W_fp16=W4.astype(np.float16), b_fp16=b4.astype(np.float16),
             minimum=np.float32(report["calibration"]["minimum"]),
             margin=np.float32(report["calibration"]["margin"]))
    report["gate_head_sha256"] = sha256(a.out / "gate_head.npz")
    (a.out / "gate_report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
