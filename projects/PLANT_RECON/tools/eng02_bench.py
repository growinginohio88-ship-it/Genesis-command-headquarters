"""PR-ENG-02 benchmark: before/after measurements for Quick Scan, Deep Scan and adaptive steps.

Reads the frozen outputs written by eng02_extract.py. Every setting (temperatures, weights,
thresholds, duplicate and contradiction limits) is chosen on the CALIBRATION partition only;
the TEST partition is used only to report. Test photographers never appear in training or
calibration (split is fixed per species + photographer).

Deep Scan stand-in: 2 or 3 test photos of the same species by the same photographer
(the closest available proxy for one plant photographed several times).

Writes <out>/eng02_report.json and <out>/eng02_per_species.csv.
"""
import argparse, collections, csv, json, sqlite3
from pathlib import Path
import numpy as np

TARGETS = (0.90, 0.95, 0.99)


def softmax(z):
    z = z - z.max(1, keepdims=True); e = np.exp(z); return e / e.sum(1, keepdims=True)


def l2(x):
    x = x.astype(np.float32); return x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)


def nll(P, y): return float(-np.log(P[np.arange(len(y)), y] + 1e-12).mean())


def fit_T(Z, y, grid=np.linspace(0.3, 5, 95)):
    return float(min(grid, key=lambda t: nll(softmax(Z / t), y)))


def score(P, kind):
    s = np.sort(P, 1)
    return s[:, -1] if kind == "max" else s[:, -1] - s[:, -2]


def threshold_for(P, y, target, kind="max", min_n=20):
    """Lowest threshold whose answered set reaches the target precision on this (calibration) data."""
    s = score(P, kind); ok = P.argmax(1) == y
    order = np.argsort(-s); cum = np.cumsum(ok[order]) / np.arange(1, len(s) + 1)
    good = [i for i in range(min_n - 1, len(s)) if cum[i] >= target]
    return float(s[order[max(good)]]) if good else 1.01


def evaluate(P, y, thr, kind="max"):
    a = score(P, kind) >= thr; ok = P.argmax(1) == y
    top3 = np.argsort(-P, 1)[:, :3]
    return {"n": int(len(y)), "top1": float(ok.mean()), "top3": float(np.mean([t in r for t, r in zip(y, top3)])),
            "threshold": thr, "answered": float(a.mean()),
            "precision_when_answering": float(ok[a].mean()) if a.any() else None,
            "wrong_answer_rate": float((a & ~ok).mean())}


def operating_points(Pc, yc, Pt, yt, kind="max"):
    return {f"target_{t:.2f}": evaluate(Pt, yt, threshold_for(Pc, yc, t, kind), kind) for t in TARGETS}


def group_scores(P, gidx, ng):
    G = np.zeros((len(P), ng), np.float32)
    for k in range(P.shape[1]): G[:, gidx[k]] += P[:, k]
    return G


def hierarchical(Pc, yc, Pt, yt, levels, target):
    """Species first; photos it abstains on may be answered at genus, then family (same precision target)."""
    out = {}; thr = threshold_for(Pc, yc, target)
    rest_c = Pc.max(1) < thr; rest_t = Pt.max(1) < thr
    out["species"] = {"answered": float((~rest_t).mean()), "precision": float((Pt.argmax(1) == yt)[~rest_t].mean())}
    for name, (gidx, ng) in levels.items():
        Gc = group_scores(Pc, gidx, ng); Gt = group_scores(Pt, gidx, ng)
        gyc = gidx[yc]; gyt = gidx[yt]
        sub = np.where(rest_c)[0]
        g_thr = threshold_for(Gc[sub], gyc[sub], target, min_n=10) if len(sub) >= 10 else 1.01
        ac = rest_c & (Gc.max(1) >= g_thr); at = rest_t & (Gt.max(1) >= g_thr)
        out[name] = {"threshold": g_thr, "extra_answered": float(at.mean()),
                     "precision": float((Gt.argmax(1) == gyt)[at].mean()) if at.any() else None}
        rest_c &= ~ac; rest_t &= ~at
    out["any_answer"] = float(1 - rest_t.mean())
    return out


def groups_of(y, observer):
    g = collections.defaultdict(list)
    for i, (a, b) in enumerate(zip(y, observer)): g[(int(a), b)].append(i)
    return g


def make_sets(y, observer, size, seed=7):
    rng = np.random.default_rng(seed)
    return [tuple(rng.choice(v, size, replace=False)) for v in groups_of(y, observer).values()
            if len(v) >= size for _ in range(min(3, len(v) // size))]


class DeepFusion:
    """Multi-photo evidence: sum of per-photo log-scores (product of experts), with near-duplicate
    photos counted once and clearly contradicting photos refused."""

    def __init__(self, T, Td, dup_cos, contra_eps):
        self.T, self.Td, self.dup, self.eps = T, Td, dup_cos, contra_eps

    def fuse(self, Z, E):
        keep = []
        for i in range(len(Z)):
            if all(float(E[i] @ E[j]) < self.dup for j in keep): keep.append(i)
        Pi = softmax(Z[keep] / self.T)
        tops = Pi.argmax(1)
        # contradiction: some photo gives (almost) no support to another photo's best match
        contra = len(keep) > 1 and any(Pi[a, tops[b]] < self.eps for a in range(len(keep)) for b in range(len(keep)) if a != b)
        logp = np.log(Pi + 1e-9).sum(0)
        return softmax((logp / self.Td)[None])[0], contra, len(keep)


def deep_eval(sets, Z, E, y, fusion, thr):
    P, C, K = [], [], []
    for s in sets:
        p, c, k = fusion.fuse(Z[list(s)], E[list(s)]); P.append(p); C.append(c); K.append(k)
    P = np.stack(P); C = np.array(C); yy = np.array([y[s[0]] for s in sets])
    a = (P.max(1) >= thr) & ~C; ok = P.argmax(1) == yy
    return P, yy, C, {"sets": len(sets), "top1": float(ok.mean()), "answered": float(a.mean()),
                      "precision_when_answering": float(ok[a].mean()) if a.any() else None,
                      "wrong_answer_rate": float((a & ~ok).mean()), "refused_as_contradictory": float(C.mean()),
                      "photos_counted_mean": float(np.mean(K))}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--frozen", type=Path, required=True); ap.add_argument("--model", type=Path, required=True)
    ap.add_argument("--db", type=Path, required=True); ap.add_argument("--labels", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args(); a.out.mkdir(parents=True, exist_ok=True)
    have_train = (a.frozen / "train.npz").exists()
    L = {s: np.load(a.frozen / f"{s}.npz") for s in (("train",) if have_train else ()) + ("calibration", "test")}
    classes = json.loads((a.frozen / "classes.json").read_text())
    T0 = json.loads((a.model / "report.json").read_text())["head"]["temperature"]
    ca, te = L["calibration"], L["test"]; tr = L.get("train")
    yc, yt = ca["y"], te["y"]; ytr = tr["y"] if have_train else np.array([], int); n = len(classes)
    R = {"partitions": {"train": int(len(ytr)), "calibration": int(len(yc)), "test": int(len(yt))},
         "rule": "settings chosen on calibration only; test used only for reporting"}

    # ---------- Quick Scan variants (score vectors) ----------
    Zc = {v: ca[f"logit_{v}"] for v in "cfz"}; Zt = {v: te[f"logit_{v}"] for v in "cfz"}
    Ec = {v: l2(ca[f"emb_{v}"]) for v in "cfz"}; Et = {v: l2(te[f"emb_{v}"]) for v in "cfz"}
    Etr = l2(tr["emb_c"]) if have_train else None
    variants = {}
    variants["baseline (1 view, shipped)"] = (softmax(Zc["c"] / T0), softmax(Zt["c"] / T0), {"T": T0, "inferences": 1})
    for vs in ("cf", "cfz"):
        zc = sum(Zc[v] for v in vs) / len(vs); zt = sum(Zt[v] for v in vs) / len(vs); T = fit_T(zc, yc)
        variants[f"test-time views {'+'.join(vs)}"] = (softmax(zc / T), softmax(zt / T), {"T": T, "inferences": len(vs)})
    # class prototypes from training embeddings (176 x 1280; ~0.45 MB at float16)
    proto = l2(np.stack([Etr[ytr == k].mean(0) for k in range(n)])) if have_train else None
    for vs in (("c", "cf") if have_train else ()):
        zc = sum(Zc[v] for v in vs) / len(vs); zt = sum(Zt[v] for v in vs) / len(vs)
        ec = l2(sum(Ec[v] for v in vs)); et = l2(sum(Et[v] for v in vs))
        best = None
        for w in (0, 5, 10, 20, 30, 40):
            for T in np.linspace(0.3, 3, 28):
                v = nll(softmax((zc + w * ec @ proto.T) / T), yc)
                if best is None or v < best[0]: best = (v, w, T)
        _, w, T = best
        variants[f"prototype fusion views {'+'.join(vs)}"] = (softmax((zc + w * ec @ proto.T) / T), softmax((zt + w * et @ proto.T) / T),
                                                             {"T": float(T), "proto_weight": w, "inferences": len(vs)})
    R["quick_scan"] = {}
    for name, (Pc, Pt, info) in variants.items():
        R["quick_scan"][name] = {"settings": info, "calibration_nll": nll(Pc, yc),
                                 "test_at_shipped_target_0.90": evaluate(Pt, yt, threshold_for(Pc, yc, 0.90)),
                                 "operating_points_maxprob": operating_points(Pc, yc, Pt, yt, "max"),
                                 "operating_points_margin": operating_points(Pc, yc, Pt, yt, "margin")}
    # pick the winner on CALIBRATION NLL only
    win = min(variants, key=lambda k: R["quick_scan"][k]["calibration_nll"])
    R["quick_scan_selected_on_calibration"] = win
    Pc, Pt, winfo = variants[win]

    # ---------- hierarchy (genus, family) from the encyclopedia ----------
    db = sqlite3.connect(a.db)
    ids = [l.split("\t")[2].strip().replace("taxon:", "") for l in a.labels.read_text(encoding="utf8").splitlines() if l.strip() and not l.startswith("#")]
    def ancestor(t, rank):
        while t:
            r = db.execute("select rank,parent_id from taxon where taxon_id=?", (t,)).fetchone()
            if not r: return None
            if r[0] == rank: return t
            t = r[1]
    levels = {}
    for rank in ("genus", "family"):
        anc = [ancestor(t, rank) or f"?{i}" for i, t in enumerate(ids)]; u = sorted(set(anc))
        levels[rank] = (np.array([u.index(x) for x in anc]), len(u))
    R["hierarchy"] = {f"target_{t:.2f}": {"baseline": hierarchical(variants["baseline (1 view, shipped)"][0], yc, variants["baseline (1 view, shipped)"][1], yt, levels, t),
                                          "selected": hierarchical(Pc, yc, Pt, yt, levels, t)} for t in (0.95, 0.99)}

    # ---------- Deep Scan ----------
    Tq = winfo["T"]; use_cf = "c+f" in win
    def view(Z, E):
        if use_cf: return (Z["c"] + Z["f"]) / 2, l2(E["c"] + E["f"])
        return Z["c"], E["c"]
    zc, ec = view(Zc, Ec); zt, et = view(Zt, Et)
    if "prototype" in win:
        zc = zc + winfo["proto_weight"] * ec @ proto.T; zt = zt + winfo["proto_weight"] * et @ proto.T
    # duplicate limit: between a photo and its own zoomed view (same shot) vs different shots of one plant
    same_shot = np.sum(Ec["c"] * Ec["z"], 1)
    cal_pairs2 = make_sets(yc, ca["observer"], 2)
    diff_shot = np.array([float(Ec["c"][i] @ Ec["c"][j]) for i, j in cal_pairs2])
    dup = float(np.quantile(same_shot, 0.05))
    R["deep_scan_duplicate_limit"] = {"cosine": dup, "same_shot_median": float(np.median(same_shot)),
                                      "different_shot_same_plant_median": float(np.median(diff_shot)),
                                      "different_shots_counted_as_duplicate": float((diff_shot >= dup).mean())}
    # contradiction limit + fusion temperature, on calibration pairs
    rng = np.random.default_rng(11)
    mixed_c = [(i, j) for i, j in zip(rng.integers(0, len(yc), 3000), rng.integers(0, len(yc), 3000)) if yc[i] != yc[j]]
    choice = None
    for eps in (0.0, 0.001, 0.003, 0.01, 0.03):
        for Td in (1.0, 1.5, 2.0, 3.0):
            f = DeepFusion(Tq, Td, dup, eps)
            Pp, yp, Cp, _ = deep_eval(cal_pairs2, zc, ec, yc, f, 2.0)
            thr = threshold_for(np.where(Cp[:, None], 0, Pp), yp, 0.99, min_n=20)
            _, _, _, same = deep_eval(cal_pairs2, zc, ec, yc, f, thr)
            _, _, _, mix = deep_eval(mixed_c, zc, ec, yc, f, thr)
            key = (same["answered"] - 5 * mix["answered"])   # reward coverage, punish answering mixed photos
            if choice is None or key > choice[0]: choice = (key, eps, Td, thr)
    _, eps, Td, dthr = choice
    fusion = DeepFusion(Tq, Td, dup, eps)
    R["deep_scan_settings"] = {"contradiction_eps": eps, "fusion_temperature": Td, "threshold_target_0.99": dthr, "quick_view": win}
    R["deep_scan"] = {}
    for size in (2, 3):
        sets = make_sets(yt, te["observer"], size)
        if not sets: continue
        # research baseline: mean of probabilities, quick-scan threshold (as in report.json)
        P0 = np.stack([softmax(te["logit_c"][list(s)] / T0).mean(0) for s in sets]); y0 = np.array([yt[s[0]] for s in sets])
        a0 = P0.max(1) >= 0.56; ok0 = P0.argmax(1) == y0
        base = {"sets": len(sets), "top1": float(ok0.mean()), "answered": float(a0.mean()),
                "precision_when_answering": float(ok0[a0].mean()) if a0.any() else None, "wrong_answer_rate": float((a0 & ~ok0).mean())}
        _, _, _, new = deep_eval(sets, zt, et, yt, fusion, dthr)
        R["deep_scan"][f"{size}_photos"] = {"baseline_mean_probabilities": base, "new_fusion": new}
    # robustness: duplicates and mixed specimens on TEST
    single = (softmax(zt / Tq).max(1) >= threshold_for(softmax(zc / Tq), yc, 0.99))
    dup_sets_Z = [np.stack([zt[i], zt[i]]) for i in range(len(yt))]
    dup_sets_E = [np.stack([et[i], et[i]]) for i in range(len(yt))]
    dup_ans_new = np.mean([(lambda r: r[0].max() >= dthr and not r[1])(fusion.fuse(Z, E)) for Z, E in zip(dup_sets_Z, dup_sets_E)])
    nodedupe = DeepFusion(Tq, Td, 2.0, eps)
    dup_ans_nodedupe = np.mean([(lambda r: r[0].max() >= dthr and not r[1])(nodedupe.fuse(Z, E)) for Z, E in zip(dup_sets_Z, dup_sets_E)])
    mixed_t = [(i, j) for i, j in zip(rng.integers(0, len(yt), 4000), rng.integers(0, len(yt), 4000)) if yt[i] != yt[j]]
    _, _, _, mixnew = deep_eval(mixed_t, zt, et, yt, fusion, dthr)
    Pm0 = np.stack([softmax(te["logit_c"][[i, j]] / T0).mean(0) for i, j in mixed_t])
    R["deep_scan_robustness"] = {
        "same_photo_twice_answered_new": float(dup_ans_new), "same_photo_twice_answered_without_dedupe": float(dup_ans_nodedupe),
        "single_photo_answered_at_0.99": float(single.mean()),
        "two_different_species_answered_new": mixnew["answered"],
        "two_different_species_answered_baseline": float((Pm0.max(1) >= 0.56).mean())}

    # ---------- adaptive: ask for one more photo when Quick Scan abstains ----------
    qthr = threshold_for(Pc, yc, 0.95)
    g = groups_of(yt, te["observer"]); rng2 = np.random.default_rng(5)
    abst = [i for i in range(len(yt)) if Pt[i].max() < qthr]
    res = collections.Counter()
    for i in abst:
        others = [j for j in g[(int(yt[i]), te["observer"][i])] if j != i]
        if not others: res["no_second_photo_available"] += 1; continue
        j = int(rng2.choice(others)); p, c, _ = fusion.fuse(np.stack([zt[i], zt[j]]), np.stack([et[i], et[j]]))
        if c: res["refused_contradiction"] += 1
        elif p.max() >= dthr: res["resolved_correct" if p.argmax() == yt[i] else "resolved_wrong"] += 1
        else: res["still_uncertain"] += 1
    R["adaptive_extra_photo"] = {"quick_scan_threshold_target_0.95": qthr, "quick_abstained": len(abst), **dict(res)}

    # ---------- adaptive: growth-form question from the encyclopedia (WCVP life form) ----------
    def form(t):
        v = " ".join(r[0] for r in db.execute("select value from trait where taxon_id=? and trait='growth_habit'", (t,)))
        s = set()
        if "tree" in v: s.add("tree")
        if "shrub" in v: s.add("shrub")
        if any(k in v for k in ("liana", "climber", "scrambling")): s.add("vine")
        if any(k in v for k in ("annual", "perennial", "biennial", "geophyte", "helophyte", "epiphyte", "hydro", "parasite")) and not s & {"tree"}: s.add("non-woody")
        return s
    F = [form(t) for t in ids]; answers = ["tree", "shrub", "vine", "non-woody"]
    asked = resolved = wrong = 0; amb = 0
    for i in abst:
        top = np.argsort(-Pt[i])[:5]
        cand_forms = [F[k] for k in top if F[k]]
        if len({frozenset(f) for f in cand_forms}) < 2 or not F[yt[i]]: continue
        asked += 1; ans = sorted(F[yt[i]])[0]   # simulated truthful answer from the species' own record
        mask = np.array([1.0 if (not F[k] or ans in F[k]) else 0.05 for k in range(n)])
        p = Pt[i] * mask; p /= p.sum()
        if p.max() >= qthr: resolved += 1; wrong += int(p.argmax() != yt[i])
    R["adaptive_growth_form_question"] = {"species_with_form_record": int(sum(1 for f in F if f)), "asked": asked,
                                          "resolved": resolved, "resolved_wrong": wrong,
                                          "note": "simulated: the answer is taken from the true species' WCVP life form; real users may answer wrongly"}

    # ---------- hazardous species ----------
    haz = {t for (t,) in db.execute("select taxon_id from hazard")} | {t for (t,) in db.execute("select taxon_id from lookalike where risk='dangerous'")}
    haz_idx = [k for k, t in enumerate(ids) if t in haz]
    pred = Pt.argmax(1)
    R["hazard"] = {"species_in_model_with_records": [ids[k] for k in haz_idx]}
    for k in haz_idx:
        called = pred == k; truly = yt == k
        R["hazard"][ids[k]] = {"test_photos": int(truly.sum()), "found_top1": int((called & truly).sum()),
                               "other_species_called_this": int((called & ~truly).sum()),
                               "this_called_other": collections.Counter(classes[p] for p in pred[truly & ~called]).most_common(3)}
    # stricter bar for these species: threshold at 0.99 target
    st = threshold_for(Pc, yc, 0.99); at = np.isin(pred, haz_idx) & (Pt.max(1) >= st)
    R["hazard"]["strict_threshold"] = st
    R["hazard"]["answers_given_strict"] = int(at.sum()); R["hazard"]["wrong_strict"] = int((at & (pred != yt)).sum())

    # ---------- per species at the 0.95 target ----------
    thr = threshold_for(Pc, yc, 0.95); a95 = Pt.max(1) >= thr
    with open(a.out / "eng02_per_species.csv", "w", newline="", encoding="utf8") as fh:
        w = csv.writer(fh); w.writerow(["species", "test_photos", "train_photos", "top1", "answered", "precision_when_answering"])
        ntr = np.bincount(ytr, minlength=n)
        for k in range(n):
            m = yt == k
            if not m.any(): w.writerow([classes[k], 0, int(ntr[k]), "", "", ""]); continue
            ok = pred[m] == k; am = a95[m]
            w.writerow([classes[k], int(m.sum()), int(ntr[k]), f"{ok.mean():.3f}", f"{am.mean():.3f}", f"{ok[am].mean():.3f}" if am.any() else ""])
    (a.out / "eng02_report.json").write_text(json.dumps(R, indent=1))
    if have_train: np.save(a.out / "prototypes_f16.npy", proto.astype(np.float16))
    print(json.dumps({k: R[k] for k in R if k != "quick_scan"}, indent=1))
    for k, v in R["quick_scan"].items():
        print(k, v["settings"], "calNLL %.3f" % v["calibration_nll"], {t: (round(o["answered"], 3), o["precision_when_answering"] and round(o["precision_when_answering"], 3)) for t, o in v["operating_points_maxprob"].items()},
              "top1 %.3f top3 %.3f" % (v["test_at_shipped_target_0.90"]["top1"], v["test_at_shipped_target_0.90"]["top3"]))


if __name__ == "__main__":
    main()
