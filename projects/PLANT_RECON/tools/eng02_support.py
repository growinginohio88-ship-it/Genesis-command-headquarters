"""PR-ENG-02: main + support model (and lookalike focus list) tooling.

  focus    run the MAIN model on its calibration photos; write the species involved in its most
           frequent confusions (training emphasis for the support model). Never uses test photos.
  ensemble run MAIN and SUPPORT TFLite models (each with its own crop, exactly as the app does)
           on the main model's calibration and test field photos. Choose the support weight and
           the abstention threshold on calibration only (out-of-fold by photographer), then
           report test ONCE: main alone vs main+support. Optionally write an app package whose
           model.properties carries support.* keys and thresholds for the COMBINED scores.

The combination is SupportFusion.combine in the app: p ~ exp((1-w) ln p_main + w ln p_support).
"""
import argparse, collections, hashlib, json, shutil
from pathlib import Path
import numpy as np
import train_genesis_engine as tg
from finetune_genesis_engine import app_input_u8

FLOOR = 1e-6


def props(model):
    return dict(l.split("=", 1) for l in (model / "model.properties").read_text(encoding="utf8").splitlines()
                if "=" in l and not l.startswith("#"))


def labels(model):
    return [l.split("\t")[1] for l in (model / "labels.txt").read_text(encoding="utf8").splitlines()
            if l.strip() and not l.startswith("#")]


def photos(store, classes):
    rows, _ = tg.collect(store, "research")
    idx = {s: i for i, s in enumerate(classes)}
    out = {"calibration": [], "test": []}
    for r in rows:
        if r["split"] in out and r["scientific_name"] in idx:
            out[r["split"]].append(r)
    return out, idx


def run(model, rows, cache):
    """Scores from the shipped TFLite file, with this model's own size and crop."""
    import tensorflow as tf
    p = props(model)
    tg.SIZE = int(p["input.width"]); tg.CROP = float(p.get("input.cropFraction", "1.0"))
    it = tf.lite.Interpreter(model_path=str(model / "model.tflite"), num_threads=4); it.allocate_tensors()
    i0 = it.get_input_details()[0]["index"]; o0 = it.get_output_details()[0]["index"]
    out = []
    for r in rows:
        x = app_input_u8(r["file"], r["sha256"], cache).astype(np.float32)[None]
        it.set_tensor(i0, x); it.invoke(); out.append(it.get_tensor(o0)[0].copy())
    return np.stack(out)


def cached_scores(model, split, rows, cache, work):
    f = work / f"{model.name}_{split}.npz"
    shas = np.array([r["sha256"] for r in rows])
    if f.exists():
        d = np.load(f)
        if np.array_equal(d["sha"], shas):
            return d["p"]
    p = run(model, rows, cache)
    np.savez_compressed(f, sha=shas, p=p)
    return p


def combine(pm, ps, w):
    if w == 0:
        return pm
    l = (1 - w) * np.log(np.maximum(pm, FLOOR)) + w * np.log(np.maximum(ps, FLOOR))
    l -= l.max(1, keepdims=True)
    e = np.exp(l)
    return e / e.sum(1, keepdims=True)


def threshold_for(conf, correct, target):
    order = np.argsort(-conf)
    prec = np.cumsum(correct[order]) / np.arange(1, len(conf) + 1)
    ok = np.where(prec >= target)[0]
    return float(conf[order][ok.max()]) if len(ok) else 1.01


def margin_ok(p, thr_margin=0.10):
    s = np.sort(p, 1)
    return (s[:, -1] - s[:, -2]) >= thr_margin


def summary(p, y, thr):
    pred = p.argmax(1); conf = p.max(1); ok = pred == y
    ans = (conf >= thr) & margin_ok(p)
    return {"top1": float(ok.mean()), "top3": float((np.argsort(-p, 1)[:, :3] == y[:, None]).any(1).mean()),
            "answered": float(ans.mean()), "precision": float(ok[ans].mean()) if ans.any() else None,
            "wrong_answers_per_100_photos": float(100 * (ans & ~ok).mean()), "threshold": thr}


def folds(groups, k=5):
    u = sorted(set(groups)); rng = np.random.RandomState(7); rng.shuffle(u)
    g = {x: i % k for i, x in enumerate(u)}
    return np.array([g[x] for x in groups])


def cmd_focus(a):
    classes = labels(a.main)
    ph, idx = photos(a.store, classes)
    rows = ph["calibration"]; y = np.array([idx[r["scientific_name"]] for r in rows])
    p = cached_scores(a.main, "calibration", rows, a.input_cache, a.work)
    pred = p.argmax(1); wrong = pred != y
    pairs = collections.Counter(tuple(sorted((int(t), int(q)))) for t, q in zip(y[wrong], pred[wrong]))
    focus = set()
    for (i, j), n in pairs.most_common():
        if n < a.min_errors:
            break
        focus |= {classes[i], classes[j]}
    hazard = [s.strip() for s in a.hazard.split(",") if s.strip()] if a.hazard else []
    focus |= {s for s in hazard if s in idx}
    a.out.write_text("\n".join(sorted(focus)) + "\n", encoding="utf8")
    print(f"calibration errors {int(wrong.sum())}/{len(y)}; {len(focus)} focus species written to {a.out}")
    for (i, j), n in pairs.most_common(20):
        print(f"  {n:3d}  {classes[i]} <-> {classes[j]}")


def cmd_ensemble(a):
    classes = labels(a.main)
    if labels(a.support) != classes:
        raise SystemExit("support model species list/order differs from the main model: not compatible")
    ph, idx = photos(a.store, classes)
    yc = np.array([idx[r["scientific_name"]] for r in ph["calibration"]])
    yt = np.array([idx[r["scientific_name"]] for r in ph["test"]])
    pmc = cached_scores(a.main, "calibration", ph["calibration"], a.input_cache, a.work)
    pmt = cached_scores(a.main, "test", ph["test"], a.input_cache, a.work)
    psc = cached_scores(a.support, "calibration", ph["calibration"], a.input_cache, a.work)
    pst = cached_scores(a.support, "test", ph["test"], a.input_cache, a.work)
    fold = folds([r.get("observer_candidate") or r["sha256"] for r in ph["calibration"]])
    weights = [0.0, 0.2, 0.3, 0.4, 0.5, 0.6]
    rep = {"main": str(a.main.name), "support": str(a.support.name), "calibration_photos": int(len(yc)),
           "test_photos": int(len(yt)), "targets": {}}
    for target in (0.90, 0.95):
        # out-of-fold: the threshold used on each fold comes from the other folds
        cal_rows = {}
        for w in weights:
            pc = combine(pmc, psc, w); ans = np.zeros(len(yc), bool)
            for k in range(fold.max() + 1):
                tr = fold != k
                thr = threshold_for(pc[tr].max(1), pc[tr].argmax(1) == yc[tr], target)
                ans[~tr] = (pc[~tr].max(1) >= thr) & margin_ok(pc[~tr])
            ok = pc.argmax(1) == yc
            cal_rows[w] = {"oof_answered": float(ans.mean()), "oof_precision": float(ok[ans].mean()) if ans.any() else 0.0,
                           "top1": float(ok.mean())}
        eligible = [w for w in weights if cal_rows[w]["oof_precision"] >= target - 0.005] or weights
        best = max(eligible, key=lambda w: (cal_rows[w]["oof_answered"], cal_rows[w]["top1"]))
        out = {"calibration": {str(w): r for w, r in cal_rows.items()}, "chosen_weight": best}
        for name, w in (("main_alone", 0.0), ("main_plus_support", best)):
            pc = combine(pmc, psc, w); thr = threshold_for(pc.max(1), pc.argmax(1) == yc, target)
            out[name] = summary(combine(pmt, pst, w), yt, thr)
        out["support_alone"] = summary(pst, yt, threshold_for(psc.max(1), psc.argmax(1) == yc, target))
        rep["targets"][str(target)] = out
        print(f"target {target}: weight {best}")
        for name in ("main_alone", "support_alone", "main_plus_support"):
            r = out[name]
            print(f"  {name:18s} top1 {r['top1']:.3f} top3 {r['top3']:.3f} answered {r['answered']:.3f} "
                  f"precision {r['precision']} wrong/100 {r['wrong_answers_per_100_photos']:.2f}")
    a.work.mkdir(parents=True, exist_ok=True)
    (a.work / "eng02_support_report.json").write_text(json.dumps(rep, indent=1))
    if a.package:
        package(a, rep)


def package(a, rep):
    """App folder: main files + support.tflite; thresholds for the combined scores at the main target."""
    t = rep["targets"][f"{a.target:.2f}"]; w = t["chosen_weight"]
    if w == 0:
        raise SystemExit("calibration chose weight 0: the support model does not help; nothing packaged")
    out = a.package; out.mkdir(parents=True, exist_ok=False)
    for f in ("model.tflite", "labels.txt", "model.properties", "report.json"):
        shutil.copy2(a.main / f, out / f)
    shutil.copy2(a.support / "model.tflite", out / "support.tflite")
    sp = props(a.support); mp = props(a.main)
    sha = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()
    thr = t["main_plus_support"]["threshold"]
    lines = []
    for l in (out / "model.properties").read_text(encoding="utf8").splitlines():
        if l.startswith("threshold.identifyMinScore="): l = f"threshold.identifyMinScore={thr:.3f}"
        elif l.startswith("threshold.closeMatchMinScore="): l = f"threshold.closeMatchMinScore={max(thr, 0.5):.3f}"
        elif l.startswith("threshold.evidence="):
            l = (f"threshold.evidence=calibration partition, target precision {a.target}, COMBINED main+support scores "
                 f"(support weight {w}); research mode; NOT release-calibrated")
        lines.append(l)
    lines += [f"support.file=support.tflite", f"support.sha256={sha(out / 'support.tflite')}",
              f"support.width={sp['input.width']}", f"support.height={sp['input.height']}",
              f"support.scaling={sp['input.scaling']}", f"support.activation={sp['output.activation']}",
              f"support.cropFraction={sp['input.cropFraction']}", f"support.weight={w}",
              f"support.labelsSha256={mp['labels.sha256']}", f"support.license={sp['license']}",
              f"support.evidence=weight and thresholds chosen out-of-fold on calibration field photos; see eng02_support_report.json"]
    (out / "model.properties").write_text("\n".join(lines) + "\n", encoding="utf8")
    (out / "eng02_support_report.json").write_text(json.dumps(rep, indent=1))
    print("packaged", out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("focus", "ensemble"):
        s = sub.add_parser(name)
        s.add_argument("--store", type=Path, required=True); s.add_argument("--main", type=Path, required=True)
        s.add_argument("--input-cache", type=Path, required=True); s.add_argument("--work", type=Path, required=True)
    f = sub.choices["focus"]
    f.add_argument("--out", type=Path, required=True); f.add_argument("--min-errors", type=int, default=3)
    f.add_argument("--hazard", default="Conium maculatum,Daucus carota,Toxicodendron radicans,Cicuta maculata,Heracleum mantegazzianum,Pastinaca sativa")
    e = sub.choices["ensemble"]
    e.add_argument("--support", type=Path, required=True); e.add_argument("--package", type=Path)
    e.add_argument("--target", type=float, default=0.90)
    a = ap.parse_args(); a.work.mkdir(parents=True, exist_ok=True)
    {"focus": cmd_focus, "ensemble": cmd_ensemble}[a.cmd](a)


if __name__ == "__main__":
    main()
