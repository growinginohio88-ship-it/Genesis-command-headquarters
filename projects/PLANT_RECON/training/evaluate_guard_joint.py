#!/usr/bin/env python3
"""Paired held-out evaluation of recognition decisions and the research hazard head.

Uses cached DINOv2 embeddings and the already trained species/gate heads. Does not
retrain the recognition engine, download photographs, or tune thresholds on the test
split. Research only; shipping_allowed remains false.
"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
import sys
sys.path.insert(0, str(HERE))
import decision_engine  # noqa: E402

SPECIAL = {"__non_target__", "__other_catalog_target__", "__unsupported__"}


def read_csv(path):
    with Path(path).open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def flag_for(name, species, genera):
    if name in species:
        return "species:" + name
    genus = name.split(" ")[0]
    return "genus:" + genus if genus in genera else None


def hazard_scores(embeddings, mean, scale, weights, bias, hazard_cols):
    x = (embeddings.astype(np.float64) - mean) / scale
    logits = x @ weights.T + bias
    logits = logits - logits.max(axis=1, keepdims=True)
    p = np.exp(logits)
    p /= p.sum(axis=1, keepdims=True)
    return p[:, hazard_cols].sum(axis=1)


def rate(num, den):
    return None if den == 0 else float(num) / float(den)


def summarize_alerts(alert, hazard_truth, role):
    hazard = hazard_truth
    other = (role == "target") & ~hazard
    unsupported = role == "unsupported"
    nonplant = role == "nonplant"
    missed = hazard & ~alert
    return {
        "hazard_examples": int(hazard.sum()),
        "hazard_alerts": int((alert & hazard).sum()),
        "hazard_recall": rate((alert & hazard).sum(), hazard.sum()),
        "missed_hazards": int(missed.sum()),
        "false_warnings_other_catalog": int((alert & other).sum()),
        "false_warning_rate_other_catalog": rate((alert & other).sum(), other.sum()),
        "false_warnings_unsupported": int((alert & unsupported).sum()),
        "false_warnings_nonplant": int((alert & nonplant).sum()),
        "nonplant_false_warning_rate": rate((alert & nonplant).sum(), nonplant.sum()),
    }


def dangerous_rows(kind, pick, y, classes, forced_names):
    out = []
    name_to_index = {c["name"]: int(c["class_index"]) for c in classes}
    for name in forced_names:
        if name not in name_to_index:
            out.append({"name": name, "test_images": 0, "present_in_label_map": False})
            continue
        ci = name_to_index[name]
        rows = np.where(y == ci)[0]
        wrong = int(((kind[rows] == 0) & (pick[rows] != ci)).sum()) if len(rows) else 0
        out.append({
            "name": name,
            "present_in_label_map": True,
            "test_images": int(len(rows)),
            "app_identified_correct": int(((kind[rows] == 0) & (pick[rows] == ci)).sum()) if len(rows) else 0,
            "app_identified_wrong": wrong,
            "app_other": int((kind[rows] != 0).sum()) if len(rows) else 0,
        })
    return out


def load_thresholds(path):
    props = {}
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            props[k.strip()] = v.strip()
    th = {}
    for key in (
        "nonPlantRejectScore", "possibilityMinScore", "groupMinScore", "groupMinMargin",
        "groupMinTopScore", "groupMaxUnknownMass", "identifyMinScore", "identifyMinMargin",
        "closeMatchMinScore",
    ):
        raw = props.get("threshold." + key)
        if raw is not None:
            th[key] = float(raw)
    gate = {
        "minimum": float(props.get("gate.minimum", 0.5)),
        "margin": float(props.get("gate.margin", 0.2)),
    }
    return th, gate, props


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", type=Path, required=True)
    ap.add_argument("--species-probs", type=Path, required=True, help="npz with Pte [N,C] aligned to test rows")
    ap.add_argument("--gate-probs", type=Path, required=True, help="npz with GPte [N,4]")
    ap.add_argument("--embeddings", type=Path, required=True, help="npz with Xte [N,768]")
    ap.add_argument("--labels", type=Path, required=True, help="json with y, role, class maps")
    ap.add_argument("--hazard-head", type=Path, required=True)
    ap.add_argument("--hazard-eval", type=Path, required=True)
    ap.add_argument("--model-properties", type=Path, required=True)
    ap.add_argument("--registry", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()

    classes = read_csv(a.manifest / "classes.csv")
    meta = json.loads(a.labels.read_text(encoding="utf-8"))
    y = np.asarray(meta["y"], dtype=np.int64)
    role = np.asarray(meta["role"])
    genus_of = np.asarray(meta["genus_of"], dtype=np.int64)
    family_of = np.asarray(meta["family_of"], dtype=np.int64)
    kingdom_of = np.asarray(meta["kingdom_of"], dtype=np.int64)
    n = int(meta["n"])
    P = np.load(a.species_probs)["P"]
    GP = np.load(a.gate_probs)["GP"]
    X = np.load(a.embeddings)["X"]
    if not (len(P) == len(GP) == len(X) == len(y) == len(role)):
        raise SystemExit("held-out arrays are not aligned")

    registry = json.loads(a.registry.read_text(encoding="utf-8"))
    species = {t["name"] for t in registry["taxa"] if t["rank"] == "species"}
    genera = {t["name"] for t in registry["taxa"] if t["rank"] == "genus"}
    hazard_eval = json.loads(a.hazard_eval.read_text(encoding="utf-8"))
    if hazard_eval.get("research_only") is not True or hazard_eval.get("shipping_allowed") is not False:
        raise SystemExit("hazard head is not a research artifact")
    threshold = float(hazard_eval["threshold"])
    labels = hazard_eval["labels"]
    hazard_cols = np.array([lab not in SPECIAL for lab in labels])
    with np.load(a.hazard_head, allow_pickle=False) as z:
        mean, scale = z["mean"].astype(np.float64), z["scale"].astype(np.float64)
        weights, bias = z["weights"].astype(np.float64), z["bias"].astype(np.float64)
    scores = hazard_scores(X, mean, scale, weights, bias, hazard_cols)
    alert = scores >= threshold

    hazard_truth = np.zeros(len(y), dtype=bool)
    for i, c in enumerate(classes):
        if flag_for(c["name"], species, genera):
            hazard_truth |= (role == "target") & (y == int(c["class_index"]))

    th, gate, props = load_thresholds(a.model_properties)
    gk = decision_engine.gate_kind(GP, gate["minimum"], gate["margin"])
    kind, pick = decision_engine.simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
    kind = np.asarray(kind)
    pick = np.asarray(pick)

    # Guarded policy: withhold a confident species answer when the aggregate hazard
    # head alerts and the accepted species is not itself a catalog-flagged hazard.
    flagged = np.array([
        flag_for(c["name"], species, genera) is not None for c in sorted(classes, key=lambda r: int(r["class_index"]))
    ])
    accepted = kind == 0
    accepted_flagged = np.zeros(len(kind), dtype=bool)
    accepted_flagged[accepted] = flagged[np.clip(pick[accepted], 0, n - 1)]
    withheld = accepted & alert & ~accepted_flagged
    g_kind, g_pick = kind.copy(), pick.copy()
    g_kind[withheld] = 3
    g_pick[withheld] = -1

    forced = [c["name"] for c in classes if c.get("forced") == "1"]
    report = {
        "research_only": True,
        "shipping_allowed": False,
        "support_model": "not present in the 1.0.1-recovery research bundle; primary + hazard head only",
        "threshold_source": "PR-OPT-005 recalibrated model.properties; hazard threshold from validation-only hazard_eval.json",
        "images": int(len(y)),
        "hazard_threshold": threshold,
        "baseline_alerts": summarize_alerts(alert, hazard_truth, role),
        "baseline_recognition": decision_engine.outcome_metrics(kind, pick, y, n, genus_of, family_of, role),
        "guarded_recognition": decision_engine.outcome_metrics(g_kind, g_pick, y, n, genus_of, family_of, role),
        "withheld_correct_species": int((withheld & (pick == y) & (role == "target")).sum()),
        "withheld_wrong_species": int((withheld & (pick != y) & (kind == 0)).sum()),
        "dangerous_taxa_baseline": dangerous_rows(kind, pick, y, classes, forced),
        "dangerous_taxa_guarded": dangerous_rows(g_kind, g_pick, y, classes, forced),
        "model_sha256": props.get("model.sha256"),
        "license_reviewed": props.get("production.license_reviewed") == "true",
        "limitations": [
            "Hazard labels are source-cited catalog flags, not expert toxicity determinations.",
            "Other catalog taxa are not certified safe.",
            "Support-model agreement is not included because the recovery bundle has no support head.",
            "Shared mobile graph parity is reported separately when a shared export exists.",
            "No specialist approval.",
        ],
    }
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps({k: report[k] for k in (
        "images", "baseline_alerts", "withheld_correct_species", "withheld_wrong_species"
    )}, indent=2))


if __name__ == "__main__":
    main()
