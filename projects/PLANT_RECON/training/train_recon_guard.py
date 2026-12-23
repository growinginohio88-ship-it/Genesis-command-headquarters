#!/usr/bin/env python3
"""Research-only hazard-focused classifier on existing pinned Genesis DINOv2 embeddings.

No photographs are downloaded, and no weights enter the Android assets. Catalog flags
(including hazardous genera) are labels for caution, not a claim of toxicity or safety.
"""
import argparse
import collections
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

OTHER = "__other_catalog_target__"
UNKNOWN = "__unsupported__"
NONPLANT = "__non_target__"
SPLITS = ("train", "val", "test")
SPECIAL = {OTHER, UNKNOWN, NONPLANT}


def read_csv(path):
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def flag_for(name, species, genera):
    if name in species:
        return "species:" + name
    genus = name.split(" ")[0]
    return "genus:" + genus if genus in genera else OTHER


def metrics(y, p, names, threshold):
    hazard = np.array([x not in SPECIAL for x in names])
    actual = hazard[y]
    scores = p[:, hazard].sum(axis=1)
    alert = scores >= threshold
    best = p.argmax(axis=1)
    def rate(num, den):
        return float(num / den) if den else None
    def row(mask):
        return {"n": int(mask.sum()), "alerts": int((alert & mask).sum()),
                "alert_rate": rate((alert & mask).sum(), mask.sum()),
                "top1": rate(((best == y) & mask).sum(), mask.sum())}
    return {"hazard_catalog_flags": row(actual),
            "other_catalog_targets_not_certified_safe": row(y == names.index(OTHER)),
            "unsupported": row(y == names.index(UNKNOWN)),
            "non_target": row(y == names.index(NONPLANT)),
            "by_label": {n: row(y == i) for i, n in enumerate(names)}}


def select_threshold(y, p, names):
    # Tune only on validation. A failure to meet the exploratory budget is reported, not hidden.
    best = None
    for t in np.linspace(.01, 1., 100):
        m = metrics(y, p, names, float(t))
        recall = m["hazard_catalog_flags"]["alert_rate"]
        other = m["other_catalog_targets_not_certified_safe"]["alert_rate"]
        non = m["non_target"]["alert_rate"]
        unsupported = m["unsupported"]["alert_rate"]
        if unsupported is None or unsupported > .10:
            continue
        if recall is None or other is None or non is None or other > .10 or non > .01:
            continue
        key = (recall, -other, -unsupported, -non, float(t))
        if best is None or key > best[0]:
            best = (key, float(t))
    return None if best is None else best[1]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--manifest", type=Path, required=True)
    a.add_argument("--shards", type=Path, required=True)
    a.add_argument("--registry", type=Path, required=True)
    a.add_argument("--out", type=Path, required=True)
    a.add_argument("--expected-shards", type=int, default=40)
    a.add_argument("--tune", action="store_true")
    a = a.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    registry = json.loads(a.registry.read_text(encoding="utf-8"))
    species = {t["name"] for t in registry["taxa"] if t["rank"] == "species"}
    genera = {t["name"] for t in registry["taxa"] if t["rank"] == "genus"}
    classes = read_csv(a.manifest / "classes.csv")
    images = read_csv(a.manifest / "images.csv")
    by_id = {c["taxon_id"]: flag_for(c["name"], species, genera) for c in classes}
    if len(by_id) != len(classes):
        raise ValueError("duplicate manifest class taxon")
    # All splits are fixed before any features or classifier scores are read.
    buckets = collections.defaultdict(list)
    observer_splits = {}
    observations = set()
    for i, row in enumerate(images):
        s = row["split"]
        if s not in SPLITS or not row["observer_id"] or not row["observation_uuid"]:
            raise ValueError("invalid split or missing observation/observer")
        if observer_splits.setdefault(row["observer_id"], s) != s:
            raise ValueError("observer leakage across splits")
        if row["observation_uuid"] in observations:
            raise ValueError("repeated observation")
        observations.add(row["observation_uuid"])
        role = row["role"]
        if role == "target":
            label = by_id[row["label"]]
        elif role == "unsupported":
            label = UNKNOWN
        elif role == "nonplant":
            label = NONPLANT
        else:
            raise ValueError("unexpected manifest role")
        buckets[s, label].append(i)
    expected = sorted(set(by_id.values()) - SPECIAL)
    if not expected:
        raise ValueError("no hazard catalog labels matched")
    names = sorted(set(expected) | SPECIAL)
    label_idx = {n: i for i, n in enumerate(names)}
    # Cap only broad background buckets; retain all matched hazard images. Deterministic
    # manifest sampling, not model-score mining. Report the sampled denominators.
    rng = np.random.default_rng(20261222)
    selected = {}
    for (s, name), inds in sorted(buckets.items()):
        cap = (12000 if a.tune else 4000) if name in SPECIAL and (s == "train" or not a.tune) else len(inds)
        keep = rng.choice(inds, size=min(cap, len(inds)), replace=False)
        selected.update({int(i): (s, label_idx[name]) for i in keep})
    shards = sorted(a.shards.glob("**/shard_*.npz"))
    if len(shards) != a.expected_shards or len({p.name for p in shards}) != len(shards):
        raise ValueError("missing or repeated embedding shards")
    versions = set()
    seen = set()
    features = collections.defaultdict(list)
    targets = collections.defaultdict(list)
    for path in shards:
        info = json.loads(path.with_suffix(".json").read_text())
        versions.add(info["species_weights_sha256"])
        with np.load(path, allow_pickle=False) as z:
            indices = z["idx"]
            x = z["species"]
            if indices.ndim != 1 or x.ndim != 2 or x.shape != (len(indices), 768):
                raise ValueError("unexpected embedding shape")
            for j, i in enumerate(indices):
                i = int(i)
                if not 0 <= i < len(images) or i in seen:
                    raise ValueError("invalid/duplicate embedding index")
                seen.add(i)
                if i in selected:
                    split, target = selected[i]
                    if not np.isfinite(x[j]).all():
                        raise ValueError("nonfinite embedding")
                    features[split].append(x[j].astype(np.float32, copy=True))
                    targets[split].append(target)
    if len(versions) != 1 or any(len(v) != 64 for v in versions):
        raise ValueError("backbone identity mismatch")
    X = {s: np.stack(features[s]) for s in SPLITS}
    Y = {s: np.asarray(targets[s], dtype=np.int64) for s in SPLITS}
    missing = {s: [n for i, n in enumerate(names) if not np.any(Y[s] == i)] for s in SPLITS}
    if missing["train"]:
        # Explicitly block instead of silently shrinking the requested label set.
        report = {"research_only": True, "shipping_allowed": False, "status": "blocked_missing_training_labels",
                  "missing_labels": missing, "counts": {s: len(Y[s]) for s in SPLITS},
                  "registry_version": registry["version"]}
        (a.out / "hazard_eval.json").write_text(json.dumps(report, indent=2))
        return
    scaler = StandardScaler().fit(X["train"])
    x_train = scaler.transform(X["train"])
    x_val = scaler.transform(X["val"])
    trials = []
    best = None
    for c in ((.01, .05, .15, .5) if a.tune else (.5,)):
        model = LogisticRegression(C=c, max_iter=500, class_weight="balanced", random_state=7)
        model.fit(x_train, Y["train"])
        if not np.array_equal(model.classes_, np.arange(len(names))):
            raise ValueError("classifier label mismatch")
        prob = model.predict_proba(x_val)
        t = select_threshold(Y["val"], prob, names)
        trial = {"C": c, "threshold": t}
        trials.append(trial)
        if t is None:
            continue
        scores = metrics(Y["val"], prob, names, t)
        trial["validation"] = scores
        key = (scores["hazard_catalog_flags"]["alert_rate"],
               -scores["other_catalog_targets_not_certified_safe"]["alert_rate"],
               -scores["unsupported"]["alert_rate"], -scores["non_target"]["alert_rate"])
        if best is None or key > best[0]:
            best = (key, model, prob, t, c)
    if best is None:
        raise ValueError("No eligible validation threshold")
    _, clf, p_val, threshold, selected_c = best
    # The test is never used to choose thresholds or weights.
    p_test = clf.predict_proba(scaler.transform(X["test"]))
    report = {"research_only": True, "shipping_allowed": False,
              "status": "evaluated" if threshold is not None else "no_validation_threshold",
              "registry_version": registry["version"], "registry_sha256": hashlib.sha256(a.registry.read_bytes()).hexdigest(),
              "backbone_sha256": next(iter(versions)), "embedding_shards": len(shards),
              "labels": names, "missing_labels": missing, "counts": {s: len(Y[s]) for s in SPLITS},
              "validation_trials": trials, "selected_C": selected_c,
              "threshold": threshold, "validation": None, "held_out_test": None,
              "limitations": ["Registry labels are source-cited and not expert-reviewed.",
                  "Other catalog taxa are not certified safe; unsupported taxa may include dangerous plants.",
                  "This is an embedding-head experiment, not end-to-end mobile performance.",
                  "Background cohorts are sampled; compare paired results on identical photos.",
                  "No near-duplicate audit, runtime parity or rights clearance established here."]}
    if threshold is not None:
        report["validation"] = metrics(Y["val"], p_val, names, threshold)
        report["held_out_test"] = metrics(Y["test"], p_test, names, threshold)
    # Numeric arrays only; no personal data, training photos, exact locations or pickled models.
    np.savez_compressed(a.out / "hazard_head_research.npz", mean=scaler.mean_.astype(np.float32),
                        scale=scaler.scale_.astype(np.float32), weights=clf.coef_.astype(np.float32),
                        bias=clf.intercept_.astype(np.float32))
    (a.out / "hazard_eval.json").write_text(json.dumps(report, indent=2, allow_nan=False))
    print(json.dumps({k: report[k] for k in ("status", "counts", "threshold", "missing_labels")}, indent=2))


if __name__ == "__main__":
    main()
