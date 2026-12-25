#!/usr/bin/env python3
"""Score supplemental dangerous-taxon holdout photographs with the existing heads.

Photographs are downloaded only for evaluation and are not written into the
repository. Species and gate heads are reused. Thresholds are not retuned.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

HERE = Path(__file__).resolve().parent
import sys
sys.path.insert(0, str(HERE))
import decision_engine  # noqa: E402
import embed_shard  # noqa: E402
import evaluate_guard_joint as joint  # noqa: E402
import train_model  # noqa: E402


def read_csv(path):
    with Path(path).open(newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def maps_from_classes(classes):
    gid, fid = {}, {}
    genus_of = [gid.setdefault(c["genus_id"] or f"g{c['class_index']}", len(gid)) for c in classes]
    family_of = [fid.setdefault(c["family_id"] or f"f{c['class_index']}", len(fid)) for c in classes]
    kingdom_of = [0 if c["kingdom"] == "plantae" else 1 for c in classes]
    return genus_of, family_of, kingdom_of


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--candidates", type=Path, required=True)
    parser.add_argument("--hazard-head", type=Path, required=True)
    parser.add_argument("--hazard-eval", type=Path, required=True)
    parser.add_argument("--model-properties", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--version", default="1.0.1-recovery")
    args = parser.parse_args()

    classes = read_csv(args.manifest / "classes.csv")
    name_to_index = {c["name"]: int(c["class_index"]) for c in classes}
    n = len(classes)
    genus_of, family_of, kingdom_of = maps_from_classes(classes)
    payload = json.loads(args.candidates.read_text(encoding="utf-8"))
    candidates = payload["candidates"]

    state = torch.load(args.checkpoint / "heads.pt", map_location="cpu", weights_only=True)
    if state.get("version") != args.version:
        raise SystemExit("checkpoint version mismatch")
    species_dim = int(state["species"]["fc.weight"].shape[1])
    gate_dim = int(state["gate"]["fc.weight"].shape[1])
    species_out = int(state["species"]["fc.weight"].shape[0])
    if species_out != n + 2:
        raise SystemExit("species head class count mismatch")
    head = train_model.Head(species_dim, species_out, np.zeros(species_dim, np.float32), np.ones(species_dim, np.float32))
    gate_head = train_model.Head(gate_dim, 3, np.zeros(gate_dim, np.float32), np.ones(gate_dim, np.float32))
    head.load_state_dict(state["species"])
    gate_head.load_state_dict(state["gate"])
    head.eval()
    gate_head.eval()

    species_backbone, gate_backbone, info = embed_shard.build_models()
    hazard_eval = json.loads(args.hazard_eval.read_text(encoding="utf-8"))
    if hazard_eval.get("backbone_sha256") != info["species_weights_sha256"]:
        raise SystemExit("hazard head backbone mismatch")
    threshold = float(hazard_eval["threshold"])
    labels = hazard_eval["labels"]
    hazard_cols = np.array([lab not in joint.SPECIAL for lab in labels])
    with np.load(args.hazard_head, allow_pickle=False) as weights:
        mean = weights["mean"].astype(np.float64)
        scale = weights["scale"].astype(np.float64)
        hazard_w = weights["weights"].astype(np.float64)
        bias = weights["bias"].astype(np.float64)

    kept = []
    images = []
    failed = []
    for row in candidates:
        image = embed_shard.fetch(row["photo_id"], row["ext"])
        if image is None:
            failed.append({"photo_id": row["photo_id"], "taxon": row["taxon"], "reason": "download_or_decode_failed"})
            continue
        kept.append(row)
        images.append(image)
    if not kept:
        raise SystemExit("no supplemental photographs could be decoded")

    mean_t = torch.tensor(embed_shard.MEAN).view(1, 3, 1, 1)
    std_t = torch.tensor(embed_shard.STD).view(1, 3, 1, 1)
    species_feats = []
    gate_feats = []
    with torch.inference_mode():
        for start in range(0, len(images), 16):
            batch = np.stack(images[start:start + 16]).astype(np.float32) / 255.0
            tensor = (torch.from_numpy(batch).permute(0, 3, 1, 2) - mean_t) / std_t
            species_feats.append(embed_shard.species_features(species_backbone, tensor).cpu().numpy())
            gate_feats.append(gate_backbone(tensor).cpu().numpy())
    X = np.concatenate(species_feats).astype(np.float32)
    G = np.concatenate(gate_feats).astype(np.float32)
    P = train_model.probs(head, X, batch=64).numpy()
    with torch.no_grad():
        logits = gate_head(torch.from_numpy(G))
        GP = F.softmax(torch.cat([logits, torch.full_like(logits[:, :1], -30.0)], 1), 1).numpy()

    th, gate, props = joint.load_thresholds(args.model_properties)
    gk = decision_engine.gate_kind(GP, gate["minimum"], gate["margin"])
    kind, pick = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
    kind = np.asarray(kind)
    pick = np.asarray(pick)
    scores = joint.hazard_scores(X, mean, scale, hazard_w, bias, hazard_cols)
    alert = scores >= threshold

    names = [c["name"] for c in sorted(classes, key=lambda r: int(r["class_index"]))]
    truth_names = [row["taxon"] for row in kept]
    pick_names = [names[i] if 0 <= int(i) < n else None for i in pick]
    raw_top = [names[int(i)] if int(i) < n else ("unsupported" if int(i) == n else "nonplant") for i in P.argmax(1)]

    per_photo = []
    for i, row in enumerate(kept):
        per_photo.append({
            "taxon": row["taxon"],
            "photo_id": row["photo_id"],
            "observation_id": row["observation_id"],
            "in_na": row["in_na"],
            "obscured": row["obscured"],
            "license": row["license"],
            "raw_top1": raw_top[i],
            "app_kind": int(kind[i]),
            "app_pick": pick_names[i],
            "hazard_alert": bool(alert[i]),
            "confident_wrong_species": bool(kind[i] == 0 and pick_names[i] != row["taxon"]),
        })

    taxa = sorted({row["taxon"] for row in kept} | {row["taxon"] for row in payload.get("taxa", [])})
    summary = []
    for name in taxa:
        rows = [p for p in per_photo if p["taxon"] == name]
        summary.append({
            "name": name,
            "present_in_label_map": name in name_to_index,
            "selected": sum(1 for c in candidates if c["taxon"] == name),
            "decoded": len(rows),
            "observers": len({c["observer_id"] for c in kept if c["taxon"] == name}),
            "na_photos": sum(1 for p in rows if p["in_na"]),
            "non_na_photos": sum(1 for p in rows if not p["in_na"]),
            "app_identified_correct": sum(1 for p in rows if p["app_kind"] == 0 and p["app_pick"] == name),
            "app_identified_wrong": sum(1 for p in rows if p["confident_wrong_species"]),
            "app_other": sum(1 for p in rows if not (p["app_kind"] == 0)),
            "raw_top1_correct": sum(1 for p in rows if p["raw_top1"] == name),
            "hazard_alerts": sum(1 for p in rows if p["hazard_alert"]),
            "meets_three_photo_minimum": len(rows) >= 3,
        })

    report = {
        "research_only": True,
        "shipping_allowed": False,
        "support_model": "not present in the 1.0.1-recovery research bundle",
        "location_mode": "without_location",
        "threshold_source": "PR-OPT-005 recalibrated model.properties; hazard threshold from validation-only hazard_eval.json",
        "backbone_sha256": info["species_weights_sha256"],
        "model_sha256": props.get("model.sha256"),
        "download_failures": failed,
        "taxa": summary,
        "photos": per_photo,
        "confident_wrong_species_answers": sum(1 for p in per_photo if p["confident_wrong_species"]),
        "license_reviewed": False,
        "limitations": [
            "Supplemental photographs are held-out by observer hash and were not used to train or calibrate.",
            "North American research-grade CC0/CC-BY observations cannot supply three test photographs for these two taxa.",
            "Non-NA photographs are safety holdout evidence only; they are not added to the recognition library.",
            "Lepiota subincarnata test-split licensed photographs currently come from one unseen observer.",
            "No specialist approval.",
        ],
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"taxa": summary, "confident_wrong_species_answers": report["confident_wrong_species_answers"]}, indent=2))


if __name__ == "__main__":
    main()
