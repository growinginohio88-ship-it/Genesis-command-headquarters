#!/usr/bin/env python3
"""PR-027 research: joint answer + Recon Guard calibration for a saved head (research only).

Same data discipline as everyday_answer.py: weights and priors use the train split, every choice
uses validation half A, and the reported numbers use half B. Bar agreed with the owner 2026-12-25:
named species >= 98% right, right species in the top five >= 95%, dangerous plants warned >= 99%.
"""
import argparse
import json
import math
import os

import numpy as np
import torch
import torch.nn.functional as F

import everyday_answer as ea
from decision_engine import gate_kind

# Dangerous plants people are likely to meet in US and Canadian yards, trails and gardens.
# An engineering shortlist for stress testing, not a reviewed ranking.
EVERYDAY_DANGERS = ("Toxicodendron radicans", "Toxicodendron rydbergii", "Toxicodendron diversilobum", "Toxicodendron vernix",
                    "Conium maculatum", "Cicuta maculata", "Cicuta douglasii", "Digitalis purpurea", "Robinia pseudoacacia",
                    "Phytolacca americana", "Datura stramonium", "Datura wrightii", "Nerium oleander", "Ricinus communis",
                    "Convallaria majalis", "Taxus baccata", "Taxus canadensis", "Taxus brevifolia", "Podophyllum peltatum",
                    "Heracleum mantegazzianum", "Heracleum maximum", "Pastinaca sativa", "Ageratina altissima", "Actaea pachypoda", "Actaea rubra",
                    "Solanum dulcamara", "Solanum americanum", "Kalmia latifolia", "Gelsemium sempervirens", "Lantana camara",
                    "Euphorbia myrsinites", "Aconitum columbianum", "Veratrum viride", "Veratrum californicum", "Nicotiana glauca")
STRONG = {"severe", "potentially_fatal"}


def hazard_levels(classes, registry):
    """(any documented hazard, severe or fatal to people). Species records override genus records."""
    by = {(t["name"], t["rank"]): t for t in registry["taxa"]}

    def strong(t):
        if t.get("same_as_genus"):
            t = by[(t["name"].split()[0], "genus")]
        return any(h["severity"] in STRONG and "humans" in h["affected"] for h in t["hazards"])
    listed, high = [], []
    for c in classes:
        t = by.get((c["name"], "species")) or by.get((c["name"].split()[0], "genus"))
        listed.append(t is not None); high.append(t is not None and strong(t))
    return np.array(listed), np.array(high)


def threshold_for_recall(score, positive, recall):
    s = np.sort(score[positive])
    return float(s[int(math.floor((1 - recall) * len(s)))])


def wilson_low(k, n, z=1.645):
    if not n:
        return None
    p = k / n
    return (p + z * z / (2 * n) - z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n)


def choose_answers(d, passes, floor=.98, unsupported_cap=.09):
    """Widest species naming on half A that meets precision and unknown-plant limits together."""
    un, best = d["role"] == "unsupported", None
    for cap in np.r_[1.0, np.geomspace(.5, .0005, 28)]:
        usable = passes & (d["unk"] < cap) & (d["nonp"] < .02) & (d["role"] != "nonplant")
        # Precision counts unknown plants as wrong answers, so they push the threshold up too.
        start = ea.pick(d["p1"], d["ok"], floor, usable)
        for t in np.r_[start, np.linspace(start, 1, 12)[1:-1]]:
            named = usable & (d["p1"] >= t)
            if named[un].mean() <= unsupported_cap:
                share = float((named & d["tgt"]).sum() / d["tgt"].sum())
                if best is None or share > best[0]:
                    best = (share, float(cap), float(t))
                break
    return {"unknown": best[1], "species": best[2]} if best else {"unknown": 0.0, "species": 1.01}


def fit_hazard(x, y, epochs=6, batch=4096):
    torch.manual_seed(11)
    x, y = torch.from_numpy(x), torch.from_numpy(y.astype(np.float32))
    p = x[torch.randperm(len(x))[:200000]].float(); mean, std = p.mean(0), p.std(0) + 1e-4
    net = torch.nn.Sequential(torch.nn.Linear(x.shape[1], 64), torch.nn.GELU(), torch.nn.Linear(64, 1))
    opt = torch.optim.AdamW(net.parameters(), lr=2e-3, weight_decay=1e-3)
    weight = torch.tensor(min(20., float((y == 0).sum() / max(1, (y == 1).sum()))))
    for _ in range(epochs):
        perm = torch.randperm(len(x))
        for b in range(0, len(perm), batch):
            j = perm[b:b + batch]
            loss = F.binary_cross_entropy_with_logits(net((x[j].float() - mean) / std)[:, 0], y[j], pos_weight=weight)
            opt.zero_grad(set_to_none=True); loss.backward(); opt.step()
    net.eval()

    @torch.no_grad()
    def score(z):
        return torch.cat([net((torch.from_numpy(z[b:b + 8192]).float() - mean) / std)[:, 0] for b in range(0, len(z), 8192)]).numpy()
    return net, score


def main():
    ap = argparse.ArgumentParser()
    for k in ("manifest", "shards", "registry", "head", "gate", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--views", default="", help="directory of views_*.npz from embed_views.py")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); torch.set_num_threads(os.cpu_count() or 4)
    classes, images, idx, X, aug = ea.load(a.manifest, a.shards, True)
    n = len(classes); ci = {c["taxon_id"]: k for k, c in enumerate(classes)}
    lab = np.array([ci[r["label"]] if r["role"] == "target" else n + (r["role"] == "nonplant") for r in images], np.int64)
    split = np.array([r["split"] for r in images]); role = np.array([r["role"] for r in images])
    cells = np.array([ea.cell_of(r) for r in images]); months = np.array([ea.month_of(r) for r in images])
    half = np.array([ea.half_of(r["observer_id"]) for r in images])
    gid = {}; genus = torch.tensor([gid.setdefault(c["genus_id"] or c["class_index"], len(gid)) for c in classes])
    listed, high = hazard_levels(classes, json.load(open(a.registry)))
    seen = np.array([int(c["eligible_licensed_observations"]) for c in classes]); common = seen >= np.sort(seen)[-min(500, n)]
    print(f"{n} species: {int(listed.sum())} with any warning, {int(high.sum())} severe or fatal to people", flush=True)
    s = torch.load(a.head, map_location="cpu", weights_only=True)
    net = (ea.Residual if s["head"].startswith("residual") else ea.Linear)(X.shape[1], n + 2); net.load_state_dict(s["state"])
    g = np.load(a.gate); W, bias = g["W"], g["b"]; gmin, gmar = float(g["minimum"]), float(g["margin"])
    kingdom = np.array([0 if c["kingdom"] == "plantae" else 1 for c in classes])
    tr = split[idx] == "train"; A = (split[idx] == "val") & (half[idx] == 0); B = (split[idx] == "val") & (half[idx] == 1)
    C = split[idx] == "test"
    t_rows = idx[tr & (lab[idx] < n)]; prior = ea.Prior(cells[t_rows], months[t_rows], lab[t_rows], n)
    keep = split[aug[0]] == "train"
    hx, hl = np.concatenate([X[tr], aug[1][keep]]), np.concatenate([lab[idx[tr]], lab[aug[0][keep]]]); del aug
    flag = np.r_[high, False, False]
    hnet, hscore = fit_hazard(hx, flag[hl]); del hx

    extra = {}
    if a.views:
        import glob
        parts = [np.load(p) for p in sorted(glob.glob(os.path.join(a.views, "**", "views_*.npz"), recursive=True))]
        vi = np.concatenate([p["idx"] for p in parts]); where = np.full(len(images), -1); where[vi] = np.arange(len(vi))
        have = where[idx] >= 0; print(f"extra views for {int((have & (A | B)).sum())} of {int((A | B).sum())} validation photos", flush=True)
        A, B = A & have, B & have                 # every combination is judged on identical photos
        for k in ("wide336", "zoom224"):
            v = np.concatenate([p[k] for p in parts]); extra[k] = {id(m): v[where[idx[m]]] for m in (A, B)}

    def quantised(weight, mode):
        if mode == "fp16":
            return weight.half().float()
        if mode == "int8" and weight.dim() == 2:   # symmetric, one scale per output row
            scale = weight.abs().amax(1, keepdim=True).clamp_min(1e-9) / 127
            return (weight / scale).round().clamp(-127, 127) * scale
        return weight

    def features(mask, combo):
        return [X[mask] if k == "centre224" else extra[k][id(mask)] for k in combo]

    def rows(mask, T, combo):
        r = idx[mask]; feats = features(mask, combo)
        L = torch.stack([ea.logits(net, s["mean"], s["std"], x) for x in feats]).mean(0)
        kw = dict(place=prior.place(cells[r], 1.0), alpha=.8, season=prior.season(months[r]), beta=.6)
        located, plain = [], []
        for b in range(0, len(r), 8192):
            j = np.arange(b, min(b + 8192, len(r)))
            for out, k in ((located, kw), (plain, {})):
                P = ea.posterior(L[b:b + 8192], n, T, rows=torch.from_numpy(j), **k)
                d = ea.summarise(P, lab[r[j]], role[r[j]], n, genus, torch.from_numpy(listed), listed, common)
                d["highmass"] = P[:, :n][:, torch.from_numpy(high)].sum(1).numpy(); out.append(d)
        D, Q = ({q: np.concatenate([d[q] for d in part]) for q in part[0]} for part in (located, plain))
        yc = np.clip(D["y"], 0, n - 1)
        # Location may rank species but must never talk the app out of a warning.
        D["highmass"] = np.maximum(D["highmass"], Q["highmass"]); D["ishigh"] = D["tgt"] & high[yc]
        D["head"] = np.mean([hscore(x) for x in feats], 0)
        gp = F.softmax(torch.from_numpy(X[mask].astype(np.float32) @ W + bias), 1).numpy()
        D["passes"] = gate_kind(gp, gmin, gmar) == kingdom[D["top"]]
        return D

    full = {k: v.clone() for k, v in net.state_dict().items()}
    plans = [("centre224", ["centre224"], "full"), ("centre224_fp16", ["centre224"], "fp16"), ("centre224_int8", ["centre224"], "int8")]
    if extra:
        plans += [("wide336", ["wide336"], "full"), ("centre224+wide336", ["centre224", "wide336"], "full"),
                  ("centre224+zoom224", ["centre224", "zoom224"], "full"), ("all_views", ["centre224", "wide336", "zoom224"], "full")]
    results = {}
    for name, combo, mode in plans:
        net.load_state_dict({k: quantised(v, mode) for k, v in full.items()})
        results[name] = evaluate(rows, features, A, B, combo, net, s, lab, idx, classes, high, C if name == "centre224" else None)
        print("RESULT " + json.dumps({name: results[name]}), flush=True)
    res = {"research_only": True, "shipping_allowed": False, "head": s["head"], "configurations": results,
           "caveat": "half B has now informed more than one report; qualification still needs fresh independent photos"}
    torch.save(hnet.state_dict(), os.path.join(a.out, "hazard_head.pt"))
    json.dump(res, open(os.path.join(a.out, "eval.json"), "w"), indent=1)


def evaluate(rows, features, A, B, combo, net, s, lab, idx, classes, high, C=None):
    LA = torch.stack([ea.logits(net, s["mean"], s["std"], x) for x in features(A, combo)]).mean(0)
    yA = torch.from_numpy(lab[idx[A]])
    T = min((float(F.cross_entropy(LA / t, yA)), t) for t in (.6, .7, .8, .9, 1., 1.1, 1.25, 1.5))[1]; del LA
    da = rows(A, T, combo); db = rows(B, T, combo)
    history = rows(C, T, combo) if C is not None else None
    th = choose_answers(da, da["passes"])

    def named(d):
        return d["passes"] & (d["unk"] < th["unknown"]) & (d["nonp"] < .02) & (d["p1"] >= th["species"])

    def combined(d, w):
        m = np.clip(d["highmass"], 1e-7, 1 - 1e-7)
        return np.log(m / (1 - m)) + w * d["head"]
    guard = {}
    for recall in (.99, .995, .998):
        options = []
        for w in (0., .25, .5, 1., 2.):
            t = threshold_for_recall(combined(da, w), da["ishigh"], recall)
            options.append((float((combined(da, w) >= t)[da["tgt"] & ~da["ishigh"]].mean()), w, t))
        _, w, t = min(options)
        warn = combined(db, w) >= t; hi = db["ishigh"]; nb = named(db)
        guard[str(recall)] = {
            "head_weight": w, "threshold": round(t, 4), "severe_photos": int(hi.sum()), "missed": int((hi & ~warn).sum()),
            "caught": round(float(warn[hi].mean()), 4), "caught_95pct_lower_bound": round(wilson_low(int((hi & warn).sum()), int(hi.sum())), 4),
            "extra_warnings_other_plants": round(float(warn[db["tgt"] & ~hi].mean()), 4),
            "warned_unknown_plants": round(float(warn[db["role"] == "unsupported"].mean()), 4),
            "warned_nonplant_after_gate": round(float((warn & db["passes"])[db["role"] == "nonplant"].mean()), 4),
            "severe_named_as_something_harmless_with_no_warning": int((hi & nb & ~high[db["top"]] & ~warn).sum())}
        guard[str(recall)]["missed_species"] = sorted(classes[int(db["y"][i])]["name"] for i in np.flatnonzero(hi & ~warn))
        if history is not None:       # already-observed test photos: a regression view only, no choice depends on it
            w2 = combined(history, w) >= t; h2 = history["ishigh"]; n2 = named(history); table = {}
            for name in EVERYDAY_DANGERS:
                k = next((i for i, c in enumerate(classes) if c["name"] == name), None)
                m = history["tgt"] & (history["y"] == k) if k is not None else np.zeros(len(w2), bool)
                if m.any():
                    table[name] = {"photos": int(m.sum()), "warned": int((m & w2).sum()), "named_harmless_no_warning": int((m & n2 & ~high[history["top"]] & ~w2).sum())}
            guard[str(recall)]["historical_test"] = {
                "severe_photos": int(h2.sum()), "missed": int((h2 & ~w2).sum()), "caught": round(float(w2[h2].mean()), 4),
                "extra_warnings_other_plants": round(float(w2[history["tgt"] & ~h2].mean()), 4),
                "severe_named_as_something_harmless_with_no_warning": int((h2 & n2 & ~high[history["top"]] & ~w2).sum()), "everyday_dangers": table}
    nb, tgt = named(db), db["tgt"]
    return {"temperature": T, "answer_thresholds": th,
            "photos": int(tgt.sum()), "top1": round(float(db["ok"][tgt].mean()), 4), "top3": round(float(db["in3"][tgt].mean()), 4), "top5": round(float(db["in5"][tgt].mean()), 4),
            "named_share": round(float(nb[tgt].mean()), 4), "named_right": round(float(db["ok"][nb & tgt].mean()), 4),
            "named_right_500_commonest": round(float(db["ok"][nb & db["common"]].mean()), 4), "named_share_500_commonest": round(float(nb[db["common"]].mean()), 4),
            "unknown_plants_named": round(float(nb[db["role"] == "unsupported"].mean()), 4), "nonplant_named": round(float(nb[db["role"] == "nonplant"].mean()), 4),
            "gate_passes_real_plants": round(float(db["passes"][tgt].mean()), 4), "recon_guard": guard}


if __name__ == "__main__":
    main()
