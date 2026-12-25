#!/usr/bin/env python3
"""PR-027 research: train and judge the 336 px species head on the full roster plus the focused photos.

  train   fit on train observers; choose every threshold on half A of the validation observers; report half B
  phone   apply a frozen candidate to half B twice, with the original image network and with its phone conversion
  final   apply a frozen candidate (head.pt + config.json) to the sealed photos, once, with nothing left to choose

`train` and `phone` refuse sealed photos, and `final` refuses anything else.
"""
import argparse
import glob
import hashlib
import json
import math
import os
import time

import numpy as np
import torch
import torch.nn.functional as F

import everyday_answer as ea
import photo_rights
from decision_engine import gate_kind
from everyday_eval import choose_answers, threshold_for_recall, wilson_low
from hazard_roster import EVERYDAY_DANGERS, hazard_levels
from train_gate_head import train_logistic

PLACE = dict(k=1.0, alpha=.8, beta=.6)
FLOORS, RECALLS = (.98, .99, .995), (.99, .995, .998, .999)


class Roster:
    def __init__(self, manifest, registry):
        self.classes = ea.read_csv(os.path.join(manifest, "classes.csv")); n = self.n = len(self.classes)
        self.index = {c["taxon_id"]: k for k, c in enumerate(self.classes)}
        gid = {}; self.genus = torch.tensor([gid.setdefault(c["genus_id"] or c["class_index"], len(gid)) for c in self.classes])
        self.listed, high = hazard_levels(self.classes, json.load(open(registry)))
        self.everyday = np.array([c["name"] in EVERYDAY_DANGERS for c in self.classes])
        self.high = high | self.everyday
        self.kingdom = np.array([0 if c["kingdom"] == "plantae" else 1 for c in self.classes])
        assert [int(c["class_index"]) for c in self.classes] == list(range(n))


class Photos:
    """Embeddings joined to their rows by photo id."""

    def __init__(self, roster, tables, embeddings, files="e336_*.npz"):
        parts = [np.load(p) for p in sorted(glob.glob(os.path.join(embeddings, "**", files), recursive=True))]
        ids = np.concatenate([p["photo_id"] for p in parts]); where = {int(p): i for i, p in enumerate(ids)}
        rows = [(r, source) for source, t in tables for r in t if int(r["photo_id"]) in where]
        self.x = np.concatenate([p["emb"] for p in parts])[[where[int(r["photo_id"])] for r, _ in rows]]
        n = roster.n; rows, source = [r for r, _ in rows], [s for _, s in rows]
        self.role = np.array(["target" if s == "focus" else r["role"] for r, s in zip(rows, source)])
        self.y = np.array([roster.index[r["label"]] if role == "target" else n + (role == "nonplant") for r, role in zip(rows, self.role)], np.int64)
        self.split = np.array([r["split"] for r in rows]); self.source = np.array(source)
        self.focus_role = np.array([r["role"] if s == "focus" else "" for r, s in zip(rows, source)])
        self.half = np.array([ea.half_of(r["observer_id"]) for r in rows]); self.observer = np.array([r["observer_id"] for r in rows])
        self.cells = np.array([ea.cell_of(r) for r in rows]); self.months = np.array([ea.month_of(r) for r in rows])
        print(f"{len(rows):,} photos joined", {s: int((self.split == s).sum()) for s in np.unique(self.split)}, flush=True)


def fit(p, rows, watch, n, epochs, hidden, rank, power, batch=2048, lr=2e-3):
    """Residual head.  Extra photos of a species add variety, not prior weight: weight ~ count ** -power beyond 120."""
    torch.manual_seed(7); x, y = torch.from_numpy(p.x), torch.from_numpy(p.y); rows = torch.from_numpy(rows)
    probe = x[rows[torch.randperm(len(rows))[:200000]]].float(); mean, std = probe.mean(0), probe.std(0) + 1e-4
    count = torch.bincount(y[rows], minlength=n + 2).float(); w = (120 / count.clamp_min(120)) ** power; w[n:] = 1
    net = ea.Residual(x.shape[1], n + 2, hidden, rank); opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=epochs * math.ceil(len(rows) / batch), pct_start=.1)
    for ep in range(epochs):
        t0 = time.time(); net.train(); perm = rows[torch.randperm(len(rows))]
        for b in range(0, len(perm), batch):
            j = perm[b:b + batch]; z = (x[j].float() - mean) / std
            loss = F.cross_entropy(net(F.dropout(z + .1 * torch.randn_like(z), .1)), y[j], weight=w)
            opt.zero_grad(set_to_none=True); loss.backward(); opt.step(); sched.step()
        if ep % 4 == 3 or ep == epochs - 1 or ep == 0:
            acc = float((ea.logits(net, mean, std, p.x[watch]).argmax(1).numpy() == p.y[watch]).mean())
            print(f"  epoch {ep + 1}/{epochs} loss {loss.item():.3f} half A top-1 {acc:.4f} ({time.time() - t0:.0f}s)", flush=True)
    return net.eval(), mean, std


def answer(p, rows, roster, net, mean, std, gate, prior, T, located=True):
    """What the app would know about each photo.  located=False: the user kept location off, so only the month helps."""
    n = roster.n; listed, high = torch.from_numpy(roster.listed), torch.from_numpy(roster.high); out = []
    none = np.zeros(n, bool)
    for b in range(0, len(rows), 8192):
        r = rows[b:b + 8192]; L = ea.logits(net, mean, std, p.x[r])
        where = dict(place=prior.place(p.cells[r], PLACE["k"]) if located else None, alpha=PLACE["alpha"], season=prior.season(p.months[r]), beta=PLACE["beta"])
        P, plain = ea.posterior(L, n, T, **where), ea.posterior(L, n, T)
        d = ea.summarise(P, p.y[r], p.role[r], n, roster.genus, listed, roster.listed, none)
        # Place may rank species but must never talk the app out of a warning.
        d["highmass"] = np.maximum(P[:, :n][:, high].sum(1).numpy(), plain[:, :n][:, high].sum(1).numpy())
        gp = F.softmax(torch.from_numpy(p.x[r].astype(np.float32) @ gate["W"] + gate["b"]), 1).numpy()
        d["passes"] = gate_kind(gp, float(gate["minimum"]), float(gate["margin"])) == roster.kingdom[d["top"]]
        out.append(d)
    d = {k: np.concatenate([o[k] for o in out]) for k in out[0]}; yc = np.clip(d["y"], 0, n - 1)
    d["ishigh"] = d["tgt"] & roster.high[yc]; d["iseveryday"] = d["tgt"] & roster.everyday[yc]
    d["score"] = np.log(np.clip(d["highmass"], 1e-9, 1 - 1e-7) / (1 - np.clip(d["highmass"], 1e-9, 1 - 1e-7)))
    d["source"], d["focus_role"], d["observer"] = p.source[rows], p.focus_role[rows], p.observer[rows]
    return d


def named(d, th):
    return d["passes"] & (d["unk"] < th["unknown"]) & (d["nonp"] < .02) & (d["p1"] >= th["species"])


def share(a, b):
    k, m = int(a.sum()), int(b.sum())
    return {"of": m, "count": k, "rate": round(k / m, 5) if m else None, "low95": round(wilson_low(k, m), 5) if m else None}


def measure(d, config, roster, mask):
    tgt = d["tgt"] & mask; res = {"photos": int(tgt.sum()), "people": len(set(d["observer"][tgt]))}
    res.update({k: round(float(d[q][tgt].mean()), 4) for k, q in (("top1", "ok"), ("top3", "in3"), ("top5", "in5"))} if tgt.any() else {})
    name = lambda i: roster.classes[int(i)]["name"]
    for floor, th in config["answers"].items():
        nm = named(d, th) & mask
        res["named_" + floor] = {"share": round(float(nm[tgt].mean()), 4), "right": share(nm & d["ok"], nm & tgt),
                                 "unknown_plants_named": share(nm & (d["role"] == "unsupported"), mask & (d["role"] == "unsupported")),
                                 "nonplant_named": share(nm & (d["role"] == "nonplant"), mask & (d["role"] == "nonplant"))}
    for recall, t in config["warn"].items():
        warn = d["score"] >= t; kept = named(d, config["answers"]["0.98"]) & mask & (~warn | roster.high[d["top"]]); hi, ev = d["ishigh"] & mask, d["iseveryday"] & mask; missed = np.flatnonzero(ev & ~warn); worst = {}
        for i in missed:
            worst.setdefault(name(d["y"][i]), []).append(name(d["top"][i]))
        harmless = named(d, config["answers"]["0.98"]) & ~roster.high[d["top"]] & ~warn
        res["warn_" + recall] = {"dangerous_warned": share(hi & warn, hi), "everyday_dangerous_warned": share(ev & warn, ev),
                                 "everyday_missed": {k: v for k, v in sorted(worst.items())},
                                 "dangerous_named_harmless_unwarned": int((hi & harmless).sum()), "everyday_named_harmless_unwarned": int((ev & harmless).sum()),
                                 # The app withholds a harmless name whenever the danger check fires.
                                 "named_after_guard": {"share": round(float(kept[tgt].mean()), 4) if tgt.any() else None, "right": share(kept & d["ok"], kept & tgt)},
                                 "extra_warnings": share(tgt & ~hi & warn, tgt & ~hi)}
    return res


def report(d, config, roster):
    masks = {"base_roster": d["source"] == "base", "focus_danger": d["focus_role"] == "danger",
             "focus_lookalike": d["focus_role"] == "lookalike", "focus_common": d["focus_role"] == "common", "everything": np.ones(len(d["y"]), bool)}
    return {k: measure(d, config, roster, m) for k, m in masks.items() if m.any()}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("mode", choices=["train", "phone", "final"])
    for k in ("manifest", "focus", "embeddings", "registry", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--candidate", default="", help="final: directory written by train")
    ap.add_argument("--epochs", type=int, default=16); ap.add_argument("--hidden", type=int, default=1536)
    ap.add_argument("--rank", type=int, default=384); ap.add_argument("--power", type=float, default=.5)
    ap.add_argument("--phone", default="", help="phone: features written by export_embedder.py embed")
    ap.add_argument("--credits", default="", help="train: the photographer credits bundled with the app")
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); torch.set_num_threads(os.cpu_count() or 4)
    roster = Roster(a.manifest, a.registry); focus = ea.read_csv(os.path.join(a.focus, "focus_images.csv")); n = roster.n
    unlocated = None
    if a.mode != "train":
        if a.mode == "final" and {r["split"] for r in focus} != {"sealed"}:
            raise SystemExit("final needs the sealed roster only")
        config = json.load(open(os.path.join(a.candidate, "config.json"))); head = os.path.join(a.candidate, "head.pt")
        if hashlib.sha256(open(head, "rb").read()).hexdigest() != config["head_sha256"]:
            raise SystemExit("head does not match its frozen configuration")
        s = torch.load(head, map_location="cpu", weights_only=True); net = ea.Residual(768, n + 2, s["hidden"], s["rank"]); net.load_state_dict(s["state"])
        z = np.load(os.path.join(a.candidate, "prior_rows.npz")); prior = ea.Prior(z["cells"], z["months"], z["y"], n)
        gate = np.load(os.path.join(a.candidate, "gate_head.npz")); judge = lambda p, rows, **k: answer(p, rows, roster, net.eval(), s["mean"], s["std"], gate, prior, config["temperature"], **k)
        if a.mode == "phone":
            tables = [("base", [r for r in ea.read_csv(os.path.join(a.manifest, "images.csv")) if r["split"] == "val"]), ("focus", [r for r in focus if r["split"] == "val"])]
            phone = Photos(roster, tables, a.phone, "phone_*.npz"); have = {int(i) for f in glob.glob(os.path.join(a.phone, "**", "phone_*.npz"), recursive=True) for i in np.load(f)["photo_id"]}
            tables = [(k, [r for r in t if int(r["photo_id"]) in have]) for k, t in tables]; full = Photos(roster, tables, a.embeddings); assert len(full.y) == len(phone.y)
            rows = np.flatnonzero(phone.half == 1); x, y = full.x[rows].astype(np.float32), phone.x[rows].astype(np.float32)
            cosine = (x * y).sum(1) / np.linalg.norm(x, axis=1) / np.linalg.norm(y, axis=1); one, two = judge(full, rows), judge(phone, rows); th, t = config["answers"]["0.98"], config["warn"]["0.998"]
            res = {"photos": len(rows), "cosine_median": float(np.median(cosine)), "cosine_p1": float(np.quantile(cosine, .01)), "same_top1": float((one["top"] == two["top"]).mean()),
                   "same_warning": float(((one["score"] >= t) == (two["score"] >= t)).mean()), "warnings_lost_on_dangerous": int((one["ishigh"] & (one["score"] >= t) & (two["score"] < t)).sum()),
                   "original": report(one, config, roster), "phone": report(two, config, roster)}
            json.dump(res, open(os.path.join(a.out, "phone.json"), "w"), indent=1); print("RESULT " + json.dumps(res)); return
        p = Photos(roster, [("focus", focus)], a.embeddings); rows = np.arange(len(p.y)); d, unlocated = judge(p, rows), judge(p, rows, located=False)
    else:
        # Fitting and tuning use only these two licensed AWS lists: gate, species head, place prior and thresholds.
        rights = photo_rights.check({"base": a.manifest, "focus": a.focus}, a.credits)
        focus = [r for r in focus if r["split"] in ("train", "val")]           # the sealed rows never enter this process
        base = [r for r in ea.read_csv(os.path.join(a.manifest, "images.csv")) if r["split"] in ("train", "val")]
        p = Photos(roster, [("base", base), ("focus", focus)], a.embeddings)
        assert set(np.unique(p.split)) <= {"train", "val"} and not set(p.observer[p.split == "train"]) & set(p.observer[p.split == "val"])
        tr = np.flatnonzero(p.split == "train"); A = np.flatnonzero((p.split == "val") & (p.half == 0)); B = np.flatnonzero((p.split == "val") & (p.half == 1))
        kind = np.where(p.y < n, roster.kingdom[np.clip(p.y, 0, n - 1)], 2); g_rows = tr[p.role[tr] != "unsupported"]
        W, b = train_logistic(p.x, g_rows, kind[g_rows], epochs=20)
        gate = {"W": np.c_[W, np.zeros(768, np.float32)], "b": np.r_[b, np.float32(-30)], "minimum": .5, "margin": .2}
        np.savez(os.path.join(a.out, "gate_head.npz"), **gate)
        t_rows = tr[p.y[tr] < n]; prior = ea.Prior(p.cells[t_rows], p.months[t_rows], p.y[t_rows], n)
        np.savez_compressed(os.path.join(a.out, "prior_rows.npz"), cells=p.cells[t_rows], months=p.months[t_rows], y=p.y[t_rows])
        print(f"fitting on {len(tr):,} photos", flush=True)
        net, mean, std = fit(p, tr, A[p.source[A] == "base"], n, a.epochs, a.hidden, a.rank, a.power); head = os.path.join(a.out, "head.pt")
        torch.save({"state": net.state_dict(), "mean": mean, "std": std, "hidden": a.hidden, "rank": a.rank}, head)
        LA, yA = ea.logits(net, mean, std, p.x[A]), torch.from_numpy(p.y[A])
        T = min((float(F.cross_entropy(LA / t, yA)), t) for t in (.6, .7, .8, .9, 1., 1.1, 1.25, 1.5, 1.75, 2.))[1]; del LA
        da = answer(p, A, roster, net, mean, std, gate, prior, T); on_base = da["source"] == "base"
        # Naming thresholds must hold on the ordinary mix and, separately, on the common and dangerous plants.
        answers = {}
        for f in FLOORS:
            th = choose_answers({k: v[on_base] for k, v in da.items()}, da["passes"][on_base], f)
            usable = da["passes"] & (da["unk"] < th["unknown"]) & (da["nonp"] < .02) & (da["source"] == "focus")
            answers[str(f)] = {**th, "species": max(th["species"], ea.pick(da["p1"], da["ok"], f, usable))}
        config = {"research_only": True, "shipping_allowed": False, "input": 336, "temperature": T, "prior": PLACE, "answers": answers,
                  "warn": {str(r): threshold_for_recall(da["score"], da["ishigh"], r) for r in RECALLS},
                  "fit": {"photos": len(tr), "epochs": a.epochs, "power": a.power}, "photo_rights": rights, "head_sha256": hashlib.sha256(open(head, "rb").read()).hexdigest()}
        json.dump(config, open(os.path.join(a.out, "config.json"), "w"), indent=1)
        print("RESULT_A " + json.dumps(report(da, config, roster)["everything"]), flush=True)
        d = answer(p, B, roster, net, mean, std, gate, prior, T); unlocated = answer(p, B, roster, net, mean, std, gate, prior, T, located=False)
    res = {"research_only": True, "shipping_allowed": False, "mode": a.mode, "config": config, "results": report(d, config, roster),
           "results_location_off": report(unlocated, config, roster)}
    json.dump(res, open(os.path.join(a.out, a.mode + ".json"), "w"), indent=1); print("RESULT " + json.dumps(res["results"]) + "\nLOCATION_OFF " + json.dumps(res["results_location_off"]), flush=True)


if __name__ == "__main__":
    main()
