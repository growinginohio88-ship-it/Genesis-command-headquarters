#!/usr/bin/env python3
"""PR-027 research: raise useful offline answers across the full roster (research only).

Fits/loads a species head on the pinned DINOv2 embeddings, learns a smoothed place + month
prior from TRAIN observers, and calibrates tiered answers plus a hazard-mass warning.

Data discipline
  * weights and priors: train split only
  * every tunable (temperature, prior strength, thresholds): half A of the validation observers
  * reported numbers: half B of the validation observers (never used for any choice here)
  * the already-observed test split is opened only with --regression, for comparison with history
Nothing here is installed in the app, and the reserved holdout is not referenced.
"""
import argparse
import csv
import glob
import hashlib
import json
import math
import os
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

CELL = 2.0
ROWS, COLS = int(180 / CELL), int(360 / CELL)


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def half_of(observer):
    return hashlib.sha256(f"pr027-half:{observer}".encode()).digest()[0] & 1


class Linear(nn.Module):
    def __init__(self, dim, out):
        super().__init__()
        self.fc = nn.Linear(dim, out)

    def forward(self, z):
        return self.fc(z)


class Residual(nn.Module):
    """Linear path plus a non-linear low-rank path; small enough to share the app size budget."""

    def __init__(self, dim, out, hidden=1536, rank=384):
        super().__init__()
        self.fc = nn.Linear(dim, out)
        self.a, self.b = nn.Linear(dim, hidden), nn.Linear(hidden, rank)
        self.c = nn.Linear(rank, out, bias=False)
        nn.init.zeros_(self.c.weight)

    def forward(self, z):
        h = F.dropout(F.gelu(self.a(z)), 0.2, self.training)
        return self.fc(z) + self.c(self.b(h))


def load(manifest, shards, want_aug):
    classes = read_csv(os.path.join(manifest, "classes.csv"))
    images = read_csv(os.path.join(manifest, "images.csv"))
    paths = sorted(glob.glob(os.path.join(shards, "**", "shard_*.npz"), recursive=True))
    idx, x, ai, ax = [], [], [], []
    for p in paths:
        z = np.load(p)
        idx.append(z["idx"]); x.append(z["species"])
        if want_aug and "aug_idx" in z.files:
            ai.append(z["aug_idx"]); ax.append(z["aug_species"])
    print(f"{len(paths)} shards, {sum(map(len, idx)):,} photos", flush=True)
    aug = (np.concatenate(ai), np.concatenate(ax)) if ai else None
    return classes, images, np.concatenate(idx), np.concatenate(x), aug


def fit(kind, x, y, xv, yv, out, epochs, smoothing, batch=2048, lr=2e-3, wd=1e-4):
    torch.manual_seed(7)
    x, y = torch.from_numpy(x), torch.from_numpy(y)           # float16 storage, cast per batch
    probe = x[torch.randperm(len(x))[:200000]].float()
    mean, std = probe.mean(0), probe.std(0) + 1e-4
    net = (Residual if kind == "residual" else Linear)(x.shape[1], out)
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=wd)
    steps = epochs * math.ceil(len(x) / batch)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=steps, pct_start=0.1)
    for ep in range(epochs):
        t0 = time.time(); net.train(); perm = torch.randperm(len(x))
        for b in range(0, len(perm), batch):
            j = perm[b:b + batch]
            z = (x[j].float() - mean) / std
            z = F.dropout(z + 0.1 * torch.randn_like(z), 0.1)
            loss = F.cross_entropy(net(z), y[j], label_smoothing=smoothing)
            opt.zero_grad(set_to_none=True); loss.backward(); opt.step(); sched.step()
        if ep % 4 == 3 or ep == epochs - 1:
            acc = float((logits(net, mean, std, xv).argmax(1) == torch.from_numpy(yv)).float().mean())
            print(f"  [{kind}] epoch {ep + 1}/{epochs} loss {loss.item():.3f} tune top-1 {acc:.4f} ({time.time() - t0:.0f}s)", flush=True)
    return net.eval(), mean, std


@torch.no_grad()
def logits(net, mean, std, x, batch=4096):
    net.eval()
    return torch.cat([net((torch.from_numpy(x[b:b + batch]).float() - mean) / std) for b in range(0, len(x), batch)])


def cell_of(r):
    try:
        lat, lon = float(r["lat"]), float(r["lon"])
    except (KeyError, TypeError, ValueError):
        return -1
    return min(ROWS - 1, max(0, int((lat + 90) // CELL))) * COLS + min(COLS - 1, max(0, int((lon + 180) // CELL)))


def month_of(r):
    try:
        m = int(r["month"])
    except (KeyError, TypeError, ValueError):
        return -1
    return m - 1 if 1 <= m <= 12 else -1


class Prior:
    """log P(species near here / species overall) and the same for month, from train rows only."""

    def __init__(self, cells, months, y, n):
        self.n = n
        self.total = np.bincount(y, minlength=n).astype(np.float32)
        ok = cells >= 0
        self.count = {}
        for c, s in zip(cells[ok], y[ok]):
            self.count.setdefault(int(c), []).append(int(s))
        self.count = {c: np.bincount(v, minlength=n).astype(np.float32) for c, v in self.count.items()}
        m = np.zeros((12, n), np.float32)
        ok = months >= 0
        np.add.at(m, (months[ok], y[ok]), 1)
        self.month = m + 0.5 * (np.roll(m, 1, 0) + np.roll(m, -1, 0))

    def near(self, cell, reach):
        row, col = divmod(cell, COLS)
        out = np.zeros(self.n, np.float32)
        for dr in range(-reach, reach + 1):
            for dc in range(-reach, reach + 1):
                if 0 <= row + dr < ROWS:
                    v = self.count.get((row + dr) * COLS + (col + dc) % COLS)
                    if v is not None:
                        out += v / (1 + max(abs(dr), abs(dc)))
        return out

    def place(self, cells, k):
        table, inv = np.unique(cells, return_inverse=True)
        rows = np.zeros((len(table), self.n), np.float32)
        for i, c in enumerate(table):
            if c >= 0:
                local, wide = self.near(int(c), 1), self.near(int(c), 4)
                share = (local + k * (wide + 0.02) / (wide.sum() / self.n + 0.02) * 0.05) / (self.total + 1)
                rows[i] = np.log(share + 1e-5)
        return torch.from_numpy(rows), torch.from_numpy(inv)

    def season(self, months):
        t = np.log((self.month + 1.0) / (self.month.sum(0) / 12 + 1.0))
        t = np.concatenate([t, np.zeros((1, self.n), np.float32)]).astype(np.float32)
        return torch.from_numpy(t), torch.from_numpy(np.where(months >= 0, months, 12))


def posterior(L, n, T, place=None, alpha=0.0, season=None, beta=0.0, rows=None):
    Z = L / T
    Z = Z.clone()
    if place is not None and alpha:
        Z[:, :n] += alpha * place[0][place[1][rows] if rows is not None else place[1]]
    if season is not None and beta:
        Z[:, :n] += beta * season[0][season[1][rows] if rows is not None else season[1]]
    # The prior reorders species; it must not change how much mass goes to unsupported/non-plant.
    base = F.softmax(L / T, 1)
    known = base[:, :n].sum(1, keepdim=True)
    return torch.cat([F.softmax(Z[:, :n], 1) * known, base[:, n:]], 1)


def summarise(P, y, role, n, genus, haz, danger, common):
    """Per-row quantities; everything later is thresholding of these."""
    out = {k: [] for k in ("top", "p1", "in3", "in5", "p3", "g", "gp", "unk", "nonp", "haz", "hazshow")}
    G = int(genus.max()) + 1
    for b in range(0, len(P), 4096):
        q = P[b:b + 4096]; yy = torch.from_numpy(y[b:b + 4096])
        v, i = q[:, :n].topk(5, 1)
        gm = torch.zeros(len(q), G).index_add_(1, genus, q[:, :n])
        gv, gi = gm.max(1)
        out["top"].append(i[:, 0]); out["p1"].append(v[:, 0])
        out["in3"].append((i[:, :3] == yy[:, None]).any(1)); out["in5"].append((i == yy[:, None]).any(1))
        out["p3"].append(v[:, :3].sum(1)); out["g"].append(gi); out["gp"].append(gv)
        out["unk"].append(q[:, n]); out["nonp"].append(q[:, n + 1])
        out["haz"].append(q[:, :n][:, haz].sum(1)); out["hazshow"].append(haz[i[:, :3]].any(1))
    d = {k: torch.cat(v).numpy() for k, v in out.items()}
    tgt = role == "target"; yc = np.clip(y, 0, n - 1)
    d.update(y=y, role=role, tgt=tgt, ok=tgt & (d["top"] == y), gok=tgt & (d["g"] == genus.numpy()[yc]),
             ishaz=tgt & haz.numpy()[yc], isdanger=tgt & danger[yc], common=tgt & common[yc],
             pickdanger=danger[d["top"]])
    return d


def tiers(d, th):
    """0 species, 1 genus, 2 shortlist of three, 3 no answer."""
    blocked = (d["nonp"] >= th["nonplant"]) | (d["unk"] >= th["unknown"])
    kind = np.full(len(d["p1"]), 3)
    kind[~blocked & (d["p3"] >= th["shortlist"])] = 2
    kind[~blocked & (d["gp"] >= th["genus"])] = 1
    kind[~blocked & (d["p1"] >= th["species"])] = 0
    return kind


def pick(score, good, floor, usable, minimum=200):
    """Lowest threshold whose accepted rows keep precision >= floor."""
    o = np.argsort(-score[usable], kind="stable")
    s, g = score[usable][o], good[usable][o]
    prec = np.cumsum(g) / np.arange(1, len(g) + 1)
    hit = np.flatnonzero((prec >= floor) & (np.arange(1, len(g) + 1) >= minimum))
    return float(s[hit[-1]]) if len(hit) else 1.01


def calibrate(d, species_floor, genus_floor, list_floor):
    th = {}
    nt = d["role"] == "nonplant"; un = d["role"] == "unsupported"
    grid = np.linspace(.02, .9, 89)
    th["nonplant"] = float(max([t for t in grid if (d["nonp"][nt] < t).mean() <= .01] or [grid[0]]))
    th["unknown"] = 1.0
    for t in np.linspace(.9, .02, 89):       # largest cap that keeps wrong-roster answers under 10%
        th["unknown"] = float(t)
        blocked = (d["nonp"] >= th["nonplant"]) | (d["unk"] >= t)
        usable = ~blocked & (d["role"] != "nonplant")
        th["species"] = pick(d["p1"], d["ok"], species_floor, usable)
        rest = usable & (d["p1"] < th["species"])
        th["genus"] = pick(d["gp"], d["gok"], genus_floor, rest)
        rest &= d["gp"] < th["genus"]
        th["shortlist"] = pick(d["p3"], d["in3"] & d["tgt"], list_floor, rest)
        if (tiers(d, th)[un] <= 1).mean() <= .10:
            break
    return th


def report(d, th, mask=None):
    kind = tiers(d, th); m = d["tgt"] if mask is None else d["tgt"] & mask
    N = max(1, int(m.sum())); r = {"photos": N}
    r["top1"], r["top3"], r["top5"] = (round(float(d[k][m].mean()), 4) for k in ("ok", "in3", "in5"))
    for name, k, good in (("species", 0, d["ok"]), ("genus", 1, d["gok"]), ("shortlist", 2, d["in3"])):
        s = m & (kind == k)
        r[name] = {"share": round(float(s.sum() / N), 4), "right": round(float(good[s].mean()), 4) if s.any() else None}
    r["any_answer"] = round(float((m & (kind < 3)).sum() / N), 4)
    if mask is None:
        for role in ("unsupported", "nonplant"):
            s = d["role"] == role
            r[role] = {"photos": int(s.sum()), "named": round(float((kind[s] <= 1).mean()), 4), "shortlist": round(float((kind[s] == 2).mean()), 4)}
        dn = d["isdanger"]
        r["hazard_rows"] = int(dn.sum())
        r["hazard_named_as_harmless_species"] = int((dn & (kind == 0) & ~d["pickdanger"]).sum())
    return r


def hazard(da, db, recalls=(.98, .99, .995)):
    """Warn when total probability on listed hazard species reaches t, or one is on the shortlist."""
    out = {}
    for rec in recalls:
        s = np.sort(da["haz"][da["ishaz"]])
        t = float(s[int((1 - rec) * len(s))])
        res = {"threshold": round(t, 5)}
        for name, rule in (("mass", db["haz"] >= t), ("mass_or_listed", (db["haz"] >= t) | db["hazshow"])):
            res[name] = {"caught": round(float(rule[db["ishaz"]].mean()), 4), "missed": int((~rule & db["ishaz"]).sum()),
                         "of": int(db["ishaz"].sum()), "extra_warnings": round(float(rule[db["tgt"] & ~db["ishaz"]].mean()), 4),
                         "extra_warnings_nonplant": round(float(rule[db["role"] == "nonplant"].mean()), 4)}
        out[str(rec)] = res
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True); ap.add_argument("--shards", required=True)
    ap.add_argument("--registry", required=True); ap.add_argument("--checkpoint", default="")
    ap.add_argument("--head", choices=["existing", "linear", "residual"], required=True)
    ap.add_argument("--epochs", type=int, default=16); ap.add_argument("--smoothing", type=float, default=0.0)
    ap.add_argument("--regression", action="store_true"); ap.add_argument("--out", required=True)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    torch.set_num_threads(os.cpu_count() or 4)
    classes, images, idx, X, aug = load(a.manifest, a.shards, a.head != "existing")
    n = len(classes); ci = {c["taxon_id"]: k for k, c in enumerate(classes)}
    assert [int(c["class_index"]) for c in classes] == list(range(n))
    lab = np.array([ci[r["label"]] if r["role"] == "target" else n + (r["role"] == "nonplant") for r in images], np.int64)
    split = np.array([r["split"] for r in images]); role = np.array([r["role"] for r in images])
    region = np.array([r.get("region", "") for r in images]); cells = np.array([cell_of(r) for r in images]); months = np.array([month_of(r) for r in images])
    half = np.array([half_of(r["observer_id"]) for r in images])
    print("regions", dict(zip(*np.unique(region, return_counts=True))), flush=True)
    gid = {}; genus = torch.tensor([gid.setdefault(c["genus_id"] or c["class_index"], len(gid)) for c in classes])
    reg = json.load(open(a.registry))["taxa"]
    hs = {t["name"] for t in reg if t["rank"] == "species"}; hg = {t["name"] for t in reg if t["rank"] == "genus"}
    danger = np.array([c["name"] in hs or c["name"].split()[0] in hg for c in classes]); haz = torch.from_numpy(danger)
    seen = np.array([int(c["eligible_licensed_observations"]) for c in classes])
    common = seen >= np.sort(seen)[-min(500, n)]
    print(f"{n} species, {int(danger.sum())} on the hazard list", flush=True)
    tr = split[idx] == "train"; va = split[idx] == "val"
    A = va & (half[idx] == 0); B = va & (half[idx] == 1)
    if a.head == "existing":
        s = torch.load(os.path.join(a.checkpoint, "heads.pt"), map_location="cpu", weights_only=True)["species"]
        net = Linear(X.shape[1], n + 2); net.fc.weight.data = s["fc.weight"]; net.fc.bias.data = s["fc.bias"]
        mean, std = s["mean"].float(), s["std"].float()
    else:
        xt, yt = X[tr], lab[idx[tr]]
        if aug is not None:
            keep = split[aug[0]] == "train"
            xt = np.concatenate([xt, aug[1][keep]]); yt = np.concatenate([yt, lab[aug[0][keep]]]); del aug
        print(f"fitting {a.head} on {len(xt):,} views", flush=True)
        net, mean, std = fit(a.head, xt, yt, X[A], lab[idx[A]], n + 2, a.epochs, a.smoothing); del xt, yt
        torch.save({"head": a.head, "state": net.state_dict(), "mean": mean, "std": std}, os.path.join(a.out, "head.pt"))
    t_rows = idx[tr & (lab[idx] < n)]
    prior = Prior(cells[t_rows], months[t_rows], lab[t_rows], n)

    def view(mask):
        r = idx[mask]
        return logits(net, mean, std, X[mask]), r
    LA, ra = view(A); yA = torch.from_numpy(lab[ra])
    T = min((float(F.cross_entropy(LA / t, yA)), t) for t in (.4, .5, .6, .7, .8, .9, 1., 1.1, 1.25, 1.5, 1.75))[1]
    ti = torch.from_numpy(np.flatnonzero(role[ra] == "target")); ti = ti[::max(1, len(ti) // 12000)]
    best = None
    season = prior.season(months[ra])
    for k in (.3, 1., 3., 10.):
        place = prior.place(cells[ra], k)
        for alpha in (0., .4, .6, .8, 1.):
            for beta in ((0., .3, .6) if alpha else (0.,)):
                P = posterior(LA[ti], n, T, place, alpha, season, beta, ti)
                nll = float(F.nll_loss(torch.log(P + 1e-12), yA[ti]))
                if best is None or nll < best[0]:
                    best = (nll, k, alpha, beta)
    _, k, alpha, beta = best
    res = {"research_only": True, "shipping_allowed": False, "head": a.head, "temperature": T,
           "prior": {"k": k, "place_weight": alpha, "month_weight": beta},
           "head_parameters": sum(p.numel() for p in net.parameters())}

    def rows(L, r, located):
        kw = dict(place=prior.place(cells[r], k), alpha=alpha, season=prior.season(months[r]), beta=beta) if located else {}
        parts = []
        for b in range(0, len(r), 8192):         # chunked: full posteriors do not fit comfortably in runner memory
            j = np.arange(b, min(b + 8192, len(r)))
            P = posterior(L[b:b + 8192], n, T, rows=torch.from_numpy(j), **kw)
            parts.append(summarise(P, lab[r[j]], role[r[j]], n, genus, haz, danger, common))
        return {q: np.concatenate([d[q] for d in parts]) for q in parts[0]}
    LB, rb = view(B)
    LR = view(split[idx] == "test") if a.regression else None
    for located in (False, True):
        da, db = rows(LA, ra, located), rows(LB, rb, located); block = {}
        for name, floors in (("strict_98", (.98, .98, .95)), ("everyday_95", (.95, .95, .90))):
            th = calibrate(da, *floors)
            block[name] = {"thresholds": {q: round(v, 4) for q, v in th.items()}, "all": report(db, th), "500_commonest": report(db, th, db["common"])}
            block[name]["by_region"] = {g: report(db, th, region[rb] == g) for g in np.unique(region[rb]) if g}
            if LR is not None:
                block[name]["historical_test_regression"] = report(rows(LR[0], LR[1], located), th)
        block["hazard"] = hazard(da, db)
        res["with_place_and_month" if located else "photo_only"] = block
    json.dump(res, open(os.path.join(a.out, "report.json"), "w"), indent=1)
    print("RESULT " + json.dumps(res), flush=True)


if __name__ == "__main__":
    main()
