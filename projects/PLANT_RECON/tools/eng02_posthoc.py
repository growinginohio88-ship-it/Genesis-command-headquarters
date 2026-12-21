"""PR-ENG-02 post-hoc accuracy experiments on frozen model outputs.

Uses the saved logits/embeddings from eng02_extract.py (calibration + test).
Nothing here retrains the network. Every tuned value (fusion weight, abstention
threshold) is chosen on OUT-OF-FOLD calibration scores (folds grouped by
photographer), then applied once to the test split.

Methods
  base   : shipped classifier, temperature T, max-prob abstention
  proto  : classifier + cosine similarity to per-species prototypes
           (mean embedding of calibration photos, all three views)
  probe  : classifier + logistic-regression probe on embeddings
"""
import argparse, json, os
os.environ.setdefault("OMP_NUM_THREADS", "1")
import numpy as np

VIEWS = ("c", "f", "z")


def softmax(x):
    x = x - x.max(1, keepdims=True)
    e = np.exp(x)
    return e / e.sum(1, keepdims=True)


def norm(e):
    e = e.astype(np.float32)
    return e / (np.linalg.norm(e, axis=1, keepdims=True) + 1e-8)


def folds_by_group(groups, k=5):
    uniq = sorted(set(groups))
    rng = np.random.RandomState(7)
    rng.shuffle(uniq)
    gid = {g: i % k for i, g in enumerate(uniq)}
    return np.array([gid[g] for g in groups])


def threshold_for(conf, correct, target):
    order = np.argsort(-conf)
    c = correct[order].astype(np.float64)
    prec = np.cumsum(c) / np.arange(1, len(c) + 1)
    ok = np.where(prec >= target)[0]
    if len(ok) == 0:
        return 1.01
    # largest prefix whose running precision stays at/above target from there on
    best = ok.max()
    return float(conf[order][best])


def summary(prob, y, thr):
    pred = prob.argmax(1)
    conf = prob.max(1)
    top3 = (np.argsort(-prob, 1)[:, :3] == y[:, None]).any(1)
    ans = conf >= thr
    return {
        "top1": float((pred == y).mean()),
        "top3": float(top3.mean()),
        "answered": float(ans.mean()),
        "precision": float((pred[ans] == y[ans]).mean()) if ans.any() else None,
        "threshold": thr,
    }


def prototypes(emb, y, n_cls):
    P = np.zeros((n_cls, emb.shape[1]), np.float32)
    have = np.zeros(n_cls, bool)
    for c in range(n_cls):
        m = y == c
        if m.any():
            P[c] = emb[m].mean(0)
            have[c] = True
    return norm(P), have


def proto_scores(logit, emb, P, have, T, w, tau=0.05):
    sim = emb @ P.T
    sim[:, ~have] = sim.min()  # no evidence for species without prototypes
    return softmax(logit / T + w * sim / tau)


def stack_views(d):
    emb = np.concatenate([norm(d["emb_" + v]) for v in VIEWS])
    y = np.concatenate([d["y"]] * len(VIEWS))
    return emb, y


def fit_probe(emb, y, n_cls, C):
    from sklearn.linear_model import LogisticRegression
    clf = LogisticRegression(C=C, max_iter=300)
    clf.fit(emb, y)
    W = np.zeros((n_cls, emb.shape[1]), np.float32)
    b = np.full(n_cls, -30.0, np.float32)
    W[clf.classes_] = clf.coef_
    b[clf.classes_] = clf.intercept_
    return W, b


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frozen", required=True)
    ap.add_argument("--T", type=float, default=0.7)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    cal = np.load(os.path.join(a.frozen, "calibration.npz"))
    tst = np.load(os.path.join(a.frozen, "test.npz"))
    n = cal["logit_c"].shape[1]
    yc, yt = cal["y"], tst["y"]
    fold = folds_by_group(list(cal["observer"]))
    ec, et = norm(cal["emb_c"]), norm(tst["emb_c"])
    lc, lt = cal["logit_c"], tst["logit_c"]
    report = {"n_cal": int(len(yc)), "n_test": int(len(yt)), "targets": {}}

    # ---- base
    pb_c = softmax(lc / a.T)
    pb_t = softmax(lt / a.T)

    # ---- prototype fusion, out-of-fold on calibration
    def oof_proto(w):
        out = np.zeros_like(pb_c)
        for k in range(fold.max() + 1):
            tr = fold != k
            d = {key: cal[key][tr] for key in ("emb_c", "emb_f", "emb_z", "y")}
            E, Y = stack_views(d)
            P, have = prototypes(E, Y, n)
            out[~tr] = proto_scores(lc[~tr], ec[~tr], P, have, a.T, w)
        return out

    E_all, Y_all = stack_views({k: cal[k] for k in ("emb_c", "emb_f", "emb_z", "y")})
    P_all, have_all = prototypes(E_all, Y_all, n)

    # ---- probe, out-of-fold on calibration
    def oof_probe(w, C):
        out = np.zeros_like(pb_c)
        for k in range(fold.max() + 1):
            tr = fold != k
            d = {key: cal[key][tr] for key in ("emb_c", "emb_f", "emb_z", "y")}
            E, Y = stack_views(d)
            W, b = fit_probe(E, Y, n, C)
            out[~tr] = softmax(lc[~tr] / a.T + w * (ec[~tr] @ W.T + b))
        return out

    cands = {"base": (pb_c, pb_t)}
    for w in (0.25, 0.5, 1.0, 2.0):
        cands[f"proto_w{w}"] = (oof_proto(w), proto_scores(lt, et, P_all, have_all, a.T, w))
    for C in (0.5, 2.0):
        W, b = fit_probe(E_all, Y_all, n, C)
        for w in (0.5, 1.0):
            cands[f"probe_C{C}_w{w}"] = (oof_probe(w, C), softmax(lt / a.T + w * (et @ W.T + b)))

    for target in (0.90, 0.95):
        rows = {}
        for name, (pc, pt) in cands.items():
            thr = threshold_for(pc.max(1), pc.argmax(1) == yc, target)
            cal_cov = float((pc.max(1) >= thr).mean())
            rows[name] = {"cal_oof_answered": cal_cov, "cal_oof_top1": float((pc.argmax(1) == yc).mean()),
                          "test": summary(pt, yt, thr)}
        report["targets"][str(target)] = rows
    # selection is by calibration only: best out-of-fold coverage at the target
    for target, rows in report["targets"].items():
        best = max(rows, key=lambda r: (rows[r]["cal_oof_answered"], rows[r]["cal_oof_top1"]))
        report.setdefault("selected_by_calibration", {})[target] = best
    with open(a.out, "w") as f:
        json.dump(report, f, indent=1)
    for target, rows in report["targets"].items():
        print("target", target, "selected:", report["selected_by_calibration"][target])
        for name, r in rows.items():
            t = r["test"]
            print(f"  {name:18s} calOOF top1 {r['cal_oof_top1']:.3f} ans {r['cal_oof_answered']:.3f} | "
                  f"TEST top1 {t['top1']:.3f} top3 {t['top3']:.3f} ans {t['answered']:.3f} prec {t['precision']}")


if __name__ == "__main__":
    main()
