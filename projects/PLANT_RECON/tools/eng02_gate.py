"""PR-ENG-02 organism-gate study. Rebuilds exactly the photo rows, splits and cached embeddings
used by train_gate.py, reproduces the shipped gate's test result, lists every non-target photo
the gate called PLANT (by category), and compares candidate heads. All choices are made on the
calibration partition; test is only reported.

Also measures the END-TO-END outcome that matters to users: whether a non-target photo that
passes the gate then receives a species answer from the species model (needs --species-model).
"""
import argparse, collections, json, random
from pathlib import Path
import numpy as np
import train_genesis_engine as tg
from train_gate import CLASSES, verified

CAT = {"animals": "animal", "fungi": "fungus/lichen"}
# Small invertebrates are usually photographed sitting ON a plant, which then fills most of the
# frame. Such photos are mixed scenes, not clean non-plant examples: they are kept out of gate
# training and reported separately, never silently dropped from the test.
INVERTEBRATE = ("anisoptera", "aphis", "araneae", "calliptamus", "carabidae", "cerambycidae", "chrysomelidae",
                "clytra", "coreus", "corizus", "crambidae", "diptera", "formica", "gastropoda", "geometridae",
                "hemiptera", "hymenoptera", "lycaenidae", "metopeurum", "odonata", "orthoptera", "pieridae",
                "rhaphigaster", "syrphus", "trombidiformes", "vespa", "insects", "butterfly", "spider")


def queries(sub):
    q = {}
    if (sub / "candidates.jsonl").exists():
        for line in (sub / "candidates.jsonl").open(encoding="utf-8"):
            r = json.loads(line); q[r["photo_id"]] = (r.get("gate_query") or r.get("scientific_name") or "").lower()
    out = {}
    for line in (sub / "verified.jsonl").open(encoding="utf-8"):
        try: r = json.loads(line)
        except ValueError: continue
        if "sha256" in r: out[r["sha256"]] = q.get(r["photo_id"], "")
    return out


def rows_like_train_gate(store, gate_data, plant_cap=3000):
    rng = random.Random(7)
    plants, _ = tg.collect(store, "research")
    plants = [r for r in plants if "/herbarium/" not in r["file"].replace("\\", "/")]
    rng.shuffle(plants)
    rows = [{"sha256": r["sha256"], "file": r["file"], "label": 0, "author": r["observer_candidate"], "group": r["scientific_name"], "cat": "plant"} for r in plants[:plant_cap]]
    for sub in sorted(gate_data.iterdir()):
        if (sub / "verified.jsonl").exists():
            qs = queries(sub)
            for r in verified(sub, 1 if sub.name.startswith("fungi") else 2):
                r["cat"] = CAT.get(sub.name, "object/scene"); r["query"] = qs.get(r["sha256"], "")
                r["mixed"] = r["label"] == 2 and any(k in r["query"] for k in INVERTEBRATE); rows.append(r)
    uniq = {}
    for r in rows: uniq.setdefault(r["sha256"], r)
    rows = list(uniq.values())
    for r in rows: r["split"] = tg.split_of(r["group"] if r["label"] != 2 else "gate", r["author"])
    return rows


def decide(P, mn, mg):
    s = np.sort(P, 1); top = P.argmax(1); ok = (s[:, -1] >= mn) & (s[:, -1] - s[:, -2] >= mg); return np.where(ok, top, 3)


def choose(Pc, Yc, target):
    best = None
    for mn in np.arange(.5, .995, .01):
        for mg in np.arange(0, .6, .05):
            d = decide(Pc, mn, mg); called = d == 0
            if called.sum() < 20: continue
            prec = (Yc[called] == 0).mean(); rec = (d[Yc == 0] == 0).mean()
            if prec >= target and (best is None or rec > best[2]): best = (float(mn), float(mg), float(rec), float(prec))
    return best or (0.99, 0.5, None, None)


def report(dt, Yt):
    called = dt == 0
    return {"plant_precision": float((Yt[called] == 0).mean()), "plant_recall": float((dt[Yt == 0] == 0).mean()),
            "non_target_called_plant": int(((Yt == 2) & called).sum()), "non_target_total": int((Yt == 2).sum()),
            "fungus_called_plant": int(((Yt == 1) & called).sum()),
            "confusion_rows_true_cols_decided": [[int(((Yt == i) & (dt == j)).sum()) for j in range(4)] for i in range(4)]}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--store", type=Path, required=True); ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--species-model", type=Path); ap.add_argument("--input-cache", type=Path)
    a = ap.parse_args(); a.out.mkdir(parents=True, exist_ok=True)
    rows = rows_like_train_gate(a.store, a.store / "gate_data")
    cache = dict(np.load(a.store / "cache" / "gate_emb_mnv3large_224_c1.npz"))
    kinds = ["blur", "dark", "bright", "noise", "zoom"]
    X = collections.defaultdict(list); Y = collections.defaultdict(list); M = collections.defaultdict(list)
    for i, r in enumerate(rows):
        keys = [(r["sha256"], r["label"])] + ([(r["sha256"] + "_u_" + kinds[i % 5], 3)] if i % 3 == 0 else [])
        for k, lab in keys:
            if k in cache: X[r["split"]].append(cache[k]); Y[r["split"]].append(lab); M[r["split"]].append(r if lab != 3 else {**r, "cat": "unusable (synthetic)"})
    X = {k: tg.l2(np.array(v, np.float32)) for k, v in X.items()}; Y = {k: np.array(v) for k, v in Y.items()}
    from sklearn.linear_model import LogisticRegression
    from sklearn.neural_network import MLPClassifier
    R = {"counts": {s: dict(collections.Counter(CLASSES[c] for c in Y[s])) for s in Y}}
    mixed = {s: np.array([bool(m.get("mixed")) and y == 2 for m, y in zip(M[s], Y[s])]) for s in Y}
    R["mixed_scene_photos"] = {s: int(v.sum()) for s, v in mixed.items()}
    heads = {"baseline logistic C=10 (shipped)": (lambda: LogisticRegression(C=10, max_iter=4000, class_weight="balanced"), False),
             "logistic C=10, mixed scenes kept out of training": (lambda: LogisticRegression(C=10, max_iter=4000, class_weight="balanced"), True),
             "logistic C=3, mixed scenes kept out of training": (lambda: LogisticRegression(C=3, max_iter=4000, class_weight="balanced"), True),
             "mlp 512, mixed scenes kept out of training": (lambda: MLPClassifier((512,), alpha=1e-3, max_iter=300, early_stopping=True, random_state=7), True)}
    Xc, Yc, Xt, Yt = X["calibration"], Y["calibration"], X["test"], Y["test"]
    cc, ct = ~mixed["calibration"], ~mixed["test"]
    res = {}
    for name, (make, clean) in heads.items():
        keep = ~mixed["train"] if clean else np.ones(len(Y["train"]), bool)
        m = make().fit(X["train"][keep], Y["train"][keep])
        Pc = m.predict_proba(Xc); Pt = m.predict_proba(Xt)
        out = {}
        for target in (0.98, 0.99, 0.995):
            mn, mg, rec, prec = choose(Pc[cc], Yc[cc], target)   # thresholds from clear calibration photos
            dt = decide(Pt, mn, mg)
            out[f"calibration_target_{target}"] = {"minimum": mn, "margin": mg, "calibration_recall": rec, "calibration_precision": prec,
                                                   "test_all_photos_original_labels": report(dt, Yt),
                                                   "test_clear_photos": report(dt[ct], Yt[ct]),
                                                   "test_mixed_scenes_called_plant": f"{int((dt[mixed['test']] == 0).sum())}/{int(mixed['test'].sum())}"}
        res[name] = (out, Pt)
        print(name, {k: (round(v["test_clear_photos"]["plant_precision"], 4), round(v["test_clear_photos"]["plant_recall"], 4), v["test_clear_photos"]["non_target_called_plant"], v["test_mixed_scenes_called_plant"]) for k, v in out.items()}, flush=True)
    R["heads"] = {k: v[0] for k, v in res.items()}
    # shipped decision rule (minimum .5, margin 0 on temperature .9 logistic) -> list false plants
    base = heads["baseline logistic C=10 (shipped)"][0]().fit(X["train"], Y["train"])
    Z = Xt @ base.coef_.T + base.intercept_; Pt = tg.softmax(Z / 0.9); dt = decide(Pt, 0.5, 0.0)
    R["shipped_rule_reproduced"] = report(dt, Yt)
    fp = [(M["test"][i], float(Pt[i, 0])) for i in np.where((Yt == 2) & (dt == 0))[0]]
    R["false_plants_by_category"] = dict(collections.Counter(m["group"] for m, _ in fp))
    with open(a.out / "gate_false_plants.tsv", "w", encoding="utf8") as fh:
        fh.write("sha256\tsearch_group\tgate_plant_prob\tfile\n")
        for m, p in sorted(fp, key=lambda t: -t[1]): fh.write(f"{m['sha256']}\t{m['group']}\t{p:.3f}\t{m['file']}\n")
    # end-to-end: what does the species model say about photos the gate wrongly passed?
    if a.species_model:
        import tensorflow as tf
        from finetune_genesis_engine import app_input_u8
        props = dict(l.split("=", 1) for l in (a.species_model / "model.properties").read_text().splitlines() if "=" in l and not l.startswith("#"))
        tg.SIZE = int(props["input.width"])
        it = tf.lite.Interpreter(model_path=str(a.species_model / "model.tflite"), num_threads=4); it.allocate_tensors()
        i0 = it.get_input_details()[0]["index"]; o0 = it.get_output_details()[0]["index"]
        thr = json.loads((a.species_model / "report.json").read_text())["test"]["abstain_threshold"]
        tops = []
        for m, _ in fp:
            x = np.clip(np.rint(tg.to_input(tg.load_rgb(m["file"]))), 0, 255).astype(np.float32)[None]
            it.set_tensor(i0, x); it.invoke(); tops.append(float(it.get_tensor(o0)[0].max()))
        tops = np.array(tops)
        R["end_to_end_false_plants"] = {"passed_gate": len(fp), "species_answer_at_shipped_threshold": int((tops >= thr).sum()),
                                        "species_top_score_median": float(np.median(tops)) if len(tops) else None}
    (a.out / "eng02_gate_report.json").write_text(json.dumps(R, indent=1))
    print(json.dumps({k: R[k] for k in ("shipped_rule_reproduced", "false_plants_by_category") + (("end_to_end_false_plants",) if a.species_model else ())}, indent=1))


if __name__ == "__main__":
    main()
