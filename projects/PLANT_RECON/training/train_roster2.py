#!/usr/bin/env python3
"""Train and judge the photo ID on the second roster (roster2.py).

  train   fit on train observers; choose every setting on half A of the validation observers; report half B
  tune    choose the settings again for a head that is already trained; same photos, same rules as train
  final   apply a frozen candidate to the sealed photos, once, with nothing left to choose

Changes from everyday_336.py:
  * place, month and abundance come from every licensed wild observation, not only the photos used for fitting;
  * abundance matters: a plant people meet every day outranks a rare one that looks the same;
  * when no species is sure enough, a sure genus is an answer ("some kind of oak");
  * garden photos labelled only "Rosa" or "Hosta" teach the genus: their loss is the total probability of its species;
  * an answer that names or lists a dangerous plant is itself a warning, so the separate danger check only has to
    catch the rest, and is tuned for that: it may be quieter on harmless plants;
  * settings are tuned on photos as people really take them, wild and garden, in or out of the roster, and must
    hold separately on the dangerous plants.
"""
import argparse
import csv
import glob
import hashlib
import itertools
import json
import math
import os
import shutil
import time

import numpy as np
import torch
import torch.nn.functional as F

import everyday_answer as ea
from decision_engine import gate_kind
from everyday_eval import wilson_low
from hazard_roster import EVERYDAY_DANGERS, hazard_levels
from train_gate_head import train_logistic

ROWS, COLS = ea.ROWS, ea.COLS
NONPLANT_MAX, MINIMUM, MARGIN = .02, .5, .2
POSSIBILITY, ALTERNATIVE = .02, .03                       # what EverydayRecognizer.kt shows
SPECIES_FLOOR, GENUS_FLOOR, HARMLESS = .98, .97, .002
ALERTED = {"iseveryday": .998, "ishigh": .995}                    # share of dangerous photos that must carry a warning


class Roster:
    def __init__(self, folder, registry):
        self.classes = ea.read_csv(os.path.join(folder, "classes.csv")); self.n = len(self.classes)
        assert [int(c["class_index"]) for c in self.classes] == list(range(self.n))
        self.index = {c["taxon_id"]: i for i, c in enumerate(self.classes)}; gid = {}
        self.genus = np.array([gid.setdefault(c["genus_id"] or "s" + c["taxon_id"], len(gid)) for c in self.classes])
        self.genus_index = gid; self.listed, high = hazard_levels(self.classes, json.load(open(registry)))
        self.everyday = np.array([c["name"] in EVERYDAY_DANGERS for c in self.classes]); self.high = high | self.everyday
        self.level = np.where(self.everyday, 2, self.high.astype(int))            # 2 everyday dangers, 1 other serious dangers
        self.kingdom = np.array([int(c["kingdom"] == "fungi") for c in self.classes])


class Photos:
    """Image features joined to their rows. `rows` is a list of (row, role)."""

    def __init__(self, roster, rows, folders):
        parts = [np.load(p) for d in folders for p in sorted(glob.glob(os.path.join(d, "**", "e336_*.npz"), recursive=True))]
        ids = np.concatenate([p["photo_id"] for p in parts]); order = np.argsort(ids, kind="stable"); ids = ids[order]
        want = np.array([int(r["photo_id"]) for r, _ in rows], np.int64); at = np.minimum(np.searchsorted(ids, want), len(ids) - 1); ok = ids[at] == want
        rows = [r for r, k in zip(rows, ok) if k]; take = order[at[ok]]
        self.x = np.empty((len(rows), 768), np.float16); start = 0
        for p in parts:                                       # one shard at a time, so nothing is held twice
            e = p["emb"]; m = (take >= start) & (take < start + len(e)); self.x[m] = e[take[m] - start]; start += len(e)
        n = roster.n; self.role = np.array([k for _, k in rows]); rows = [r for r, _ in rows]
        # 0..n-1 a species, n something else, n+1 not a plant, n+2+g known only to genus g
        self.y = np.array([n + 1 if k == "nonplant" else n + 2 + roster.genus_index[r["taxon_id"]] if k == "garden_genus" and r["taxon_id"] in roster.genus_index else roster.index.get(r["taxon_id"], n) for r, k in zip(rows, self.role)], np.int64)
        self.stratum = np.array([r.get("stratum", "existing") for r in rows])
        self.photo = [r["photo_id"] for r in rows]; self.species = np.array([r["taxon_id"] for r in rows]); self.split = np.array([r["split"] for r in rows])
        self.observer = np.array([r["observer_id"] for r in rows]); self.half = np.array([ea.half_of(o) for o in self.observer])
        self.cells = np.array([ea.cell_of(r) for r in rows]); self.months = np.array([ea.month_of(r) for r in rows])
        print(f"{len(rows):,} of {len(want):,} photos joined", {s: int((self.split == s).sum()) for s in np.unique(self.split)}, flush=True)


class Prior:
    """How usual each species is here, at this time of year, and overall. Counts are licensed wild observations by train observers."""

    def __init__(self, roster, folder):
        n = self.n = roster.n; self.cell = {}; rows = ea.read_csv(os.path.join(folder, "prior.csv"))
        s = np.array([roster.index[r["taxon_id"]] for r in rows]); c = np.array([int(r["cell"]) for r in rows]); k = np.minimum([int(r["n"]) for r in rows], 65535).astype(np.float32)
        for q in np.unique(c):
            m = c == q; v = np.zeros(n, np.float32); v[s[m]] = k[m]; self.cell[int(q)] = v
        self.rows = (c, s, k); self.total = np.bincount(s, k, n).astype(np.float32); self.month_raw = np.zeros((12, n), np.float32); self.seen = np.zeros(n, np.float32)
        for r in ea.read_csv(os.path.join(folder, "month.csv")):
            self.month_raw[int(r["month"]), roster.index[r["taxon_id"]]] = min(int(r["n"]), 65535)
        for r in ea.read_csv(os.path.join(folder, "abundance.csv")):
            self.seen[roster.index[r["taxon_id"]]] = int(r["wild"]) + 3 * int(r["planted"])       # planted photos are rarer than planted plants
        m = self.month_raw + .5 * (np.roll(self.month_raw, 1, 0) + np.roll(self.month_raw, -1, 0))
        t = np.log((m + 1) / (m.sum(0) / 12 + 1)); self.season_table = torch.from_numpy(np.concatenate([t, np.zeros((1, n), np.float32)]).astype(np.float32))
        self.common = torch.from_numpy(np.log((self.seen + 5) / (self.seen + 5).mean()).astype(np.float32)); self.memo = {}

    def near(self, cell, reach):
        row, col = divmod(cell, COLS); out = np.zeros(self.n, np.float32)
        for dr, dc in itertools.product(range(-reach, reach + 1), repeat=2):
            if 0 <= row + dr < ROWS:
                v = self.cell.get((row + dr) * COLS + (col + dc) % COLS)
                if v is not None:
                    out += v / (1 + max(abs(dr), abs(dc)))
        return out

    def place(self, cells):
        """log(share of this species' sightings that are near here); zeros when the place is unknown."""
        table, inv = np.unique(cells, return_inverse=True); out = np.zeros((len(table), self.n), np.float32)
        for i, c in enumerate(table):
            if c >= 0:
                if int(c) not in self.memo:
                    local, wide = self.near(int(c), 1), self.near(int(c), 4)
                    self.memo[int(c)] = np.log((local + .05 * (wide + .02) / (wide.sum() / self.n + .02)) / (self.total + 1) + 1e-5).astype(np.float32)
                out[i] = self.memo[int(c)]
        return torch.from_numpy(out), torch.from_numpy(inv)

    def bonus(self, cells, months, w):
        """What gets added to the species scores. w: place, month, abundance weights."""
        b = w["month"] * self.season_table[torch.from_numpy(np.where(months >= 0, months, 12))] + w["common"] * self.common
        if (cells >= 0).any():
            t, inv = self.place(cells); b = b + w["place"] * t[inv]
        return b


def fit(p, rows, watch, roster, epochs, hidden, rank, power, minutes, batch=2048, lr=2e-3, resume=""):
    """Residual head. Extra photos of a species add variety, not weight: weight ~ count ** -power beyond 120."""
    n = roster.n; genus = torch.from_numpy(roster.genus); torch.manual_seed(7); x, y, rows = torch.from_numpy(p.x), torch.from_numpy(p.y), torch.from_numpy(rows)
    probe = x[rows[torch.randperm(len(rows))[:200000]]].float(); mean, std = probe.mean(0), probe.std(0) + 1e-4
    count = torch.bincount(y[rows], minlength=n + 2 + len(roster.genus_index)).float(); w = (120 / count.clamp_min(120)) ** power; w[n:n + 2] = 1

    def loss_of(out, t):
        lp = F.log_softmax(out, 1); only = t >= n + 2; hit = lp.gather(1, t.clamp_max(n + 1)[:, None])[:, 0]
        if only.any():
            hit = hit.clone(); hit[only] = lp[only][:, :n].masked_fill(genus[None] != (t[only] - n - 2)[:, None], -1e9).logsumexp(1)
        return -(w[t] * hit).sum() / w[t].sum()
    net = ea.Residual(768, n + 2, hidden, rank)
    if resume:
        saved = torch.load(os.path.join(resume, "head.pt"), map_location="cpu", weights_only=True)
        if saved["hidden"] != hidden or saved["rank"] != rank:
            raise ValueError("resume architecture does not match")
        net.load_state_dict(saved["state"])
        mean, std = saved["mean"], saved["std"]
    steps = math.ceil(len(rows) / batch); t0 = time.time()
    for b in range(20):                                       # time the real step, so the schedule ends inside the job's limit
        j = rows[b * batch:(b + 1) * batch]; loss_of(net((x[j].float() - mean) / std), y[j]).backward(); t0 = time.time() if b == 4 else t0
    pace = (time.time() - t0) / 15 * steps / 60 * 1.15; epochs = max(1, min(epochs, int(minutes / pace))); print(f"  about {pace:.0f} minutes an epoch, {epochs} epochs", flush=True)
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=1e-4); opt.zero_grad(set_to_none=True)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=epochs * steps, pct_start=.1)
    for ep in range(epochs):
        t0 = time.time(); net.train(); perm = rows[torch.randperm(len(rows))]
        for b in range(0, len(perm), batch):
            j = perm[b:b + batch]; z = (x[j].float() - mean) / std
            loss = loss_of(net(F.dropout(z + .1 * torch.randn_like(z), .1)), y[j])
            opt.zero_grad(set_to_none=True); loss.backward(); opt.step(); sched.step()
        acc = float((ea.logits(net, mean, std, p.x[watch]).argmax(1).numpy() == p.y[watch]).mean())
        print(f"  epoch {ep + 1}/{epochs} loss {loss.item():.3f} half A top-1 {acc:.4f} ({time.time() - t0:.0f}s)", flush=True)
    return net.eval(), mean, std, epochs


@torch.no_grad()
def answer(p, rows, roster, model, prior, w, T, located=True, chunk=4096):
    """What the app would know about each photo. located=False: the user keeps location off."""
    net, mean, std, gate = model; n = roster.n; high = torch.from_numpy(roster.high); level = torch.from_numpy(roster.level); G = int(roster.genus.max()) + 1; genus = torch.from_numpy(roster.genus); out = []
    for b in range(0, len(rows), chunk):
        r = rows[b:b + chunk]; L = ea.logits(net, mean, std, p.x[r]) / T; base = F.softmax(L, 1); known = base[:, :n].sum(1, keepdim=True)
        cells = p.cells[r] if located else np.full(len(r), -1)
        # Place, month and abundance reorder species; they never change how much goes to "something else".
        P = F.softmax(L[:, :n] + prior.bonus(cells, p.months[r], w), 1) * known
        v, i = P.topk(5, 1); g, gi = torch.zeros(len(r), G).index_add_(1, genus, P).max(1); y = torch.from_numpy(p.y[r])
        mass = {k: torch.maximum(P[:, level == k].sum(1), base[:, :n][:, level == k].sum(1)).numpy() for k in (1, 2)}
        gp = F.softmax(torch.from_numpy(p.x[r].astype(np.float32) @ gate["W"] + gate["b"]), 1).numpy(); kind = gate_kind(gp, MINIMUM, MARGIN)
        # What the answer itself already says: a dangerous plant in the list of possibilities, or as "could also be" beside a name.
        severe = high[i]; listed = (severe & (v >= POSSIBILITY)).any(1); beside = (severe & (v >= ALTERNATIVE))[:, 1:4].any(1)
        out.append(dict(listed=listed.numpy(), beside=beside.numpy(), top=i[:, 0].numpy(), p1=v[:, 0].numpy(), in3=(i[:, :3] == y[:, None]).any(1).numpy(), in5=(i == y[:, None]).any(1).numpy(), genus=gi.numpy(), gp=g.numpy(),
                        unk=base[:, n].numpy(), nonp=base[:, n + 1].numpy(), other_mass=mass[1], everyday_mass=mass[2], passes=kind == roster.kingdom[i[:, 0].numpy()], rejected=(kind == 2) | (base[:, n + 1].numpy() >= .5)))
    d = {k: np.concatenate([o[k] for o in out]) for k in out[0]}; y = p.y[rows]; yc = np.clip(y, 0, n - 1)
    d.update(stratum=p.stratum[rows], y=y, role=p.role[rows], observer=p.observer[rows], plant=y != n + 1, loose=p.role[rows] == "garden_genus", tgt=y < n, ok=d["top"] == y, gok=(y < n) & (d["genus"] == roster.genus[yc]), ishigh=(y < n) & roster.high[yc], iseveryday=(y < n) & roster.everyday[yc])
    return d


def shown(d, th):
    """0 species named, 1 genus named, 2 list of possibilities, 3 not a plant or nothing to offer."""
    clear = d["passes"] & (d["nonp"] < NONPLANT_MAX); kind = np.full(len(d["y"]), 2); kind[d["rejected"]] = 3
    kind[clear & (d["gp"] >= th["genus"]) & (d["unk"] < th["genus_unknown"])] = 1
    kind[clear & (d["p1"] >= th["species"]) & (d["unk"] < th["unknown"])] = 0
    kind[d["rejected"]] = 3  # Match decisive Android non-target rejection.
    return kind


def pick(score, good, floor, usable, minimum=150):
    """Lowest score whose accepted rows are right at least `floor` of the time; 0 when they all may be accepted."""
    o = np.argsort(-score[usable], kind="stable"); s, g = score[usable][o], good[usable][o]; k = np.arange(1, len(g) + 1)
    hit = np.flatnonzero((np.cumsum(g) / k >= floor) & (k >= minimum)); return 1.01 if not len(hit) else 0. if hit[-1] == len(g) - 1 else float(s[hit[-1]])


def choose(d, roster):
    """Both answers must reach their floor on ordinary photos and, separately, on photos of dangerous plants (when 150 or more are left to judge)."""
    real = np.isin(d["role"], ("natural", "garden")) | (d["role"] == "nonplant"); garden = real | d["loose"]; clear = d["passes"] & (d["nonp"] < NONPLANT_MAX); groups = (real, d["ishigh"]); best = None
    for u in (.03, .05, .08, .12, .2, .3, .5, 1.01):
        use = clear & (d["unk"] < u); t = max(pick(d["p1"], d["ok"], SPECIES_FLOOR, use & g) for g in groups if g is real or (use & g).sum() >= 150); share = float((use & (d["p1"] >= t) & d["ok"])[real & d["plant"]].mean())
        if best is None or share > best[0]:
            best = (share, u, t)
    th = {"unknown": best[1], "species": best[2]}; named = clear & (d["unk"] < th["unknown"]) & (d["p1"] >= th["species"]); best = None
    for u in (.05, .1, .2, .3, .5, 1.01):
        use = clear & ~named & (d["unk"] < u); t = max(pick(d["gp"], d["gok_any"], GENUS_FLOOR, use & g) for g in (garden, d["ishigh"]) if g is garden or (use & g).sum() >= 150); share = float((use & (d["gp"] >= t) & d["gok_any"])[garden & d["plant"]].mean())
        if best is None or share > best[0]:
            best = (share, u, t)
    return {**th, "genus_unknown": best[1], "genus": best[2]}


def score(d, other):
    m = np.clip(d["everyday_mass"].astype(np.float64) + other * d["other_mass"], 1e-9, 1 - 1e-7); return np.log(m / (1 - m))


def told(d, kind, roster):
    """The answer on the screen already warns: it names a dangerous plant or lists one."""
    severe = roster.high[d["top"]]; return np.select([kind == 0, kind == 1, kind == 2], [severe | d["beside"], severe, d["listed"]], False)


def alarm_at(d, th, other, roster):
    """Highest danger score at which the check and the answer together still warn on enough dangerous photos."""
    s = np.where(told(d, shown(d, th), roster), 20., score(d, other)); return min(float(np.sort(s[d[k]])[int((1 - r) * d[k].sum())]) for k, r in ALERTED.items())


def choose_alarm(da, off, th, roster):
    """The weight for rarely met dangers, and one pair of thresholds each for location on and off."""
    best = None
    for other in (1., .7, .5, .3, .2, .1, .05):
        at = [alarm_at(d, th, other, roster) for d in (da, off)]; cost = 0.
        for d, w in zip((da, off), at):
            safe = np.isin(d["role"], ("natural", "garden")) & d["tgt"] & ~d["ishigh"]; cost += float((score(d, other) >= w)[safe].mean())
        if best is None or cost < best[0]:
            best = (cost, other, at)
    other, (on, no) = best[1:]
    for d in (da, off):
        d["score"] = score(d, other)
    return {"other": other, "warn": on, "hold": hold_at(da, th, on, roster), "warn_off": no, "hold_off": hold_at(off, th, no, roster)}


def share(a, b):
    k, m = int(a.sum()), int(b.sum()); return {"of": m, "count": k, "rate": round(k / m, 4) if m else None, "low95": round(wilson_low(k, m), 4) if m else None}


def hold_at(d, th, warn_at, roster):
    """Where a warning beside the name is not enough. Lowest-scoring dangerous photos that would get a harmless name may slip under it, up to HARMLESS of all."""
    wrong = np.sort(d["score"][d["ishigh"] & (shown(d, th) <= 1) & ~roster.high[d["top"]]]); spare = int(HARMLESS * d["ishigh"].sum())
    return max(warn_at, float(wrong[spare])) if len(wrong) > spare else max(warn_at, 0.)


def report(d, th, alarm, roster, located=True):
    end = "" if located else "_off"; d["score"] = score(d, alarm["other"]); kind = shown(d, th); check = d["score"] >= alarm["warn" + end]; hold = alarm["hold" + end]; out = {}
    # A strong alarm keeps a harmless name back and shows the list with a warning instead; a weaker one warns beside the name.
    held = (kind <= 1) & (d["score"] >= hold) & ~roster.high[d["top"]]; kind = np.where(held, 2, kind)
    warn = check | told(d, kind, roster)                      # what the person sees, from the check or from the answer itself
    masks = {"wild": d["role"] == "natural", "garden": d["role"] == "garden", "every_species": d["role"] == "target", "danger": d["ishigh"], "everyday_danger": d["iseveryday"], "everything": ~d["loose"]}
    masks.update({"sealed_" + r: d["role"] == r for r in ("each",) if (d["role"] == r).any()})
    for name, m in masks.items():
        pl = m & d["plant"]; known = pl & d["tgt"]
        if not pl.any():
            continue
        out[name] = {"photos": int(pl.sum()), "people": len(set(d["observer"][pl])), "species_in_app": round(float(d["tgt"][pl].mean()), 4), "top1": round(float(d["ok"][pl].mean()), 4), "top5": round(float((d["in5"] & d["tgt"])[pl].mean()), 4),
                     "named": round(float((kind == 0)[pl].mean()), 4), "named_right": share(pl & (kind == 0) & d["ok"], pl & (kind == 0)), "genus": round(float((kind == 1)[pl].mean()), 4), "genus_right": share(pl & (kind == 1) & d["gok_any"], pl & (kind == 1)),
                     "useful": round(float(((kind == 0) & d["ok"] | (kind == 1) & d["gok_any"] | (kind == 2) & d["in5"] & d["tgt"])[pl].mean()), 4),
                     "harmless_name_with_warning": share(known & ~d["ishigh"] & (kind <= 1) & warn, known & ~d["ishigh"]), "held_back": round(float(held[pl].mean()), 4), "harmless_also_warned": share(known & ~d["ishigh"] & warn, known & ~d["ishigh"])}
    for name in ("ishigh", "iseveryday"):
        hi = d[name]; out["warned_" + name] = share(hi & warn, hi); wrong = hi & (kind <= 1) & ~roster.high[d["top"]]; out["harmless_name_" + name] = share(wrong, hi); out["harmless_name_no_warning_" + name] = int((wrong & ~warn).sum())
    if d["loose"].any():                                      # the label is only a genus, so that is all that can be judged
        g = d["loose"]; said = g & (kind <= 1); out["garden_genus"] = {"photos": int(g.sum()), "species_answer": round(float((kind == 0)[g].mean()), 4), "genus_answer": round(float((kind == 1)[g].mean()), 4), "right_genus": share(said & d["gok_any"], said), "best_guess_genus": round(float(d["gok_any"][g].mean()), 4)}
    un = d["plant"] & ~d["tgt"] & ~d["loose"]; out["other_species_named"] = share(un & (kind == 0), un); non = ~d["plant"]
    if non.any():
        out["nonplant_named"] = share(non & (kind <= 1), non)
        out["nonplant_species_shown"] = share(non & (kind < 3), non)
        out["nonplant_by_stratum"] = {
            str(k): share(non & (d["stratum"] == k) & (kind < 3), non & (d["stratum"] == k))
            for k in np.unique(d["stratum"][non])
        }
    out["plant_rejected"] = share(d["plant"] & (kind == 3), d["plant"])
    miss = {}
    for i in np.flatnonzero(d["ishigh"] & ~warn):
        miss.setdefault(roster.classes[int(d["y"][i])]["name"], []).append(roster.classes[int(d["top"][i])]["name"])
    out["missed"] = dict(sorted(miss.items())); return out


def genus_truth(d, p, rows, roster, genus_of):
    """A genus answer is also right for a species outside the roster when the genus is right."""
    name = {g: c["genus_id"] for g, c in zip(roster.genus, roster.classes)}
    genus_of = {**genus_of, **{g: g for g in roster.genus_index}}
    d["gok_any"] = np.array([name.get(int(g), "?") != "" and name.get(int(g)) == genus_of.get(s, "-") for g, s in zip(d["genus"], p.species[rows])]) & d["plant"]
    return d


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("mode", choices=["train", "tune", "final", "evaluate"])
    for k in ("roster", "registry", "genera", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--more", nargs="*", default=[]); ap.add_argument("--manifest"); ap.add_argument("--focus"); ap.add_argument("--embeddings", nargs="+", required=True); ap.add_argument("--candidate", default="")
    ap.add_argument("--epochs", type=int, default=12); ap.add_argument("--minutes", type=float, default=270); ap.add_argument("--hidden", type=int, default=3072); ap.add_argument("--rank", type=int, default=512); ap.add_argument("--power", type=float, default=.5); ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--resume", default="", help="continue a verified checkpoint with its original normalization")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); torch.set_num_threads(os.cpu_count() or 4)
    roster = Roster(a.roster, a.registry); n = roster.n; prior = Prior(roster, a.roster); genus_of = dict(csv.reader(open(a.genera)))
    if a.mode != "train":
        c = json.load(open(os.path.join(a.candidate, "config.json"))); head = os.path.join(a.candidate, "head.pt")
        if hashlib.sha256(open(head, "rb").read()).hexdigest() != c["head_sha256"]:
            raise SystemExit("head does not match its frozen configuration")
        s = torch.load(head, map_location="cpu", weights_only=True); net = ea.Residual(768, n + 2, s["hidden"], s["rank"]); net.load_state_dict(s["state"]); mean, std, gate = s["mean"], s["std"], np.load(os.path.join(a.candidate, "gate_head.npz")); model = (net.eval(), mean, std, gate)
    if a.mode == "final":
        role = {"wild": "natural"}; rows = [(r, role.get(r["role"], r["role"])) for r in ea.read_csv(os.path.join(a.roster, "sealed", "images.csv"))]; assert {r["split"] for r, _ in rows} == {"test"}
        p = Photos(roster, rows, a.embeddings); every = np.arange(len(p.y)); res = {}
        for key, on in (("location_on", True), ("location_off", False)):
            res[key] = report(genus_truth(answer(p, every, roster, model, prior, c["weights"], c["temperature"], on), p, every, roster, genus_of), c["answers"], c["alarm"], roster, on)
        json.dump(res, open(os.path.join(a.out, "final.json"), "w"), indent=1); print("RESULT " + json.dumps(res)); return
    use = lambda t: [r for r in t if r["split"] in (("train", "val") if a.mode == "train" else ("val",))]; rows = []
    for r in use(ea.read_csv(os.path.join(a.manifest, "images.csv"))):
        rows.append((r, "nonplant" if r["role"] == "nonplant" else "target" if r["taxon_id"] in roster.index else "unsupported"))
    for r in use(ea.read_csv(os.path.join(a.focus, "focus_images.csv"))):
        rows.append(({**r, "taxon_id": r["label"]}, "target"))
    for folder in [*a.more, a.roster]:                        # --more: earlier rosters this one extends
        rows += [(r, "unsupported" if r["taxon_id"] not in roster.index and r["role"] == "target" else r["role"]) for r in use(ea.read_csv(os.path.join(folder, "images.csv")))]
    p = Photos(roster, rows, a.embeddings); del rows
    tr = np.flatnonzero(p.split == "train"); A = np.flatnonzero((p.split == "val") & (p.half == 0)); B = np.flatnonzero((p.split == "val") & (p.half == 1)); assert not set(p.observer[tr]) & set(p.observer[A]) and not set(p.observer[A]) & set(p.observer[B])
    real = np.isin(p.role[A], ("natural", "garden")) & (p.y[A] < n + 2)
    if a.mode == "evaluate":
        result = {}
        for key, on in (("half_b", True), ("half_b_location_off", False)):
            d = genus_truth(answer(p, B, roster, model, prior, c["weights"], c["temperature"], on), p, B, roster, genus_of)
            result[key] = report(d, c["answers"], c["alarm"], roster, on)
        result["config"] = c
        json.dump(result, open(os.path.join(a.out, "evaluate.json"), "w"), indent=1)
        print("FROZEN_EVALUATION " + json.dumps(result), flush=True)
        return
    if a.mode == "train":
        if a.resume:
            resume_config = json.load(open(os.path.join(a.resume, "config.json")))
            if hashlib.sha256(open(os.path.join(a.resume, "head.pt"), "rb").read()).hexdigest() != resume_config["head_sha256"]:
                raise ValueError("resume checkpoint checksum mismatch")
        if a.limit:
            tr = np.random.default_rng(1).choice(tr, a.limit, replace=False)
        kind = np.where(p.y < n, roster.kingdom[np.clip(p.y, 0, n - 1)], np.where(p.y > n + 1, 0, 2)); g_rows = tr[p.role[tr] != "unsupported"]
        W, b = train_logistic(p.x, g_rows, kind[g_rows], epochs=20 if not a.limit else 2); gate = {"W": np.c_[W, np.zeros(768, np.float32)], "b": np.r_[b, np.float32(-30)], "minimum": MINIMUM, "margin": MARGIN}; np.savez(os.path.join(a.out, "gate_head.npz"), **gate)
        print(f"fitting on {len(tr):,} photos of {n:,} species", flush=True)
        net, mean, std, a.epochs = fit(p, tr, A[real], roster, a.epochs, a.hidden, a.rank, a.power, a.minutes, resume=a.resume); model = (net, mean, std, gate); head = os.path.join(a.out, "head.pt")
        torch.save({"state": net.state_dict(), "mean": mean, "std": std, "hidden": a.hidden, "rank": a.rank}, head)
        made = {"photos": len(tr), "epochs": a.epochs, "hidden": a.hidden, "rank": a.rank, "power": a.power}
    else:
        made = c["fit"]
        for name in ("head.pt", "gate_head.npz"):
            shutil.copy(os.path.join(a.candidate, name), a.out)
        head = os.path.join(a.out, "head.pt")
    # Everything below is chosen on half A only.
    R = A[real & (p.y[A] <= n)]; T_rows = A[p.y[A] <= n]; L = ea.logits(net, mean, std, p.x[R]); y = torch.from_numpy(p.y[R]); T = min((float(F.cross_entropy(L / t, y)), t) for t in (.8, .9, 1., 1.1, 1.25, 1.4, 1.6, 1.8, 2.))[1]
    K = np.flatnonzero(p.y[R] < n)[:9000]; Lk, yk = L[K][:, :n] / T, y[K]; place, inv = prior.place(p.cells[R][K]); season = prior.season_table[torch.from_numpy(np.where(p.months[R][K] >= 0, p.months[R][K], 12))]; tried = []
    for w in itertools.product((.2, .35, .5, .75, 1., 1.25), (.3, .6, .9), (0, .15, .3, .45, .6, .8, 1.)):
        on = Lk + w[1] * season + w[2] * prior.common; both = F.cross_entropy(on + w[0] * place[inv], yk) + .5 * F.cross_entropy(on, yk); tried.append((float(both), w))
    weights = dict(zip(("place", "month", "common"), min(tried)[1])); print("temperature", T, "weights", weights, "loss", min(tried)[0], flush=True); del L, Lk, place, season
    judge = lambda rows, on: genus_truth(answer(p, rows, roster, model, prior, weights, T, on), p, rows, roster, genus_of)
    da, off = judge(A, True), judge(A, False)
    # One set of settings has to work with location on and off, so take the stricter of the two.
    one, two = choose(da, roster), choose(off, roster); th = {k: (min if "unknown" in k else max)(one[k], two[k]) for k in one}
    alarm = choose_alarm(da, off, th, roster)
    c = {"species": n, "input": 336, "temperature": T, "weights": weights, "answers": th, "alarm": alarm, "nonplant": NONPLANT_MAX, "floors": {"species": SPECIES_FLOOR, "genus": GENUS_FLOOR, "warn": ALERTED, "harmless": HARMLESS}, "fit": made, "research_only": True, "shipping_allowed": False,
         "head_sha256": hashlib.sha256(open(head, "rb").read()).hexdigest()}
    json.dump(c, open(os.path.join(a.out, "config.json"), "w"), indent=1)
    res = {"config": c, "half_a": report(da, th, alarm, roster), "half_b": report(judge(B, True), th, alarm, roster), "half_b_location_off": report(judge(B, False), th, alarm, roster, False)}
    json.dump(res, open(os.path.join(a.out, "train.json"), "w"), indent=1); print("RESULT " + json.dumps(res), flush=True)


if __name__ == "__main__":
    main()
