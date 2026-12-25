#!/usr/bin/env python3
"""Write the trained 336 px head for the app (EverydayHead.kt) and a parity fixture its tests check against.

    export_everyday.py head    --candidate DIR --manifest DIR --registry F --floor 0.98 --recall 0.998 --out FILE
    export_everyday.py fixture --out android/engine/src/test/resources/golden     (small synthetic model)

Matrices are int8 with one scale per row; everything else is exact.  `Reference` repeats the app's arithmetic
on the written file, so the fixture covers the format as well as the maths.
"""
import argparse
import json
import os
import struct

import numpy as np
import torch

import everyday_answer as ea

MAGIC = b"PREV0001"
SETTINGS = ("temperature", "k", "alpha", "beta", "unknown", "nonplant", "species", "warn", "gate_minimum", "gate_margin")


def matrix(w, bias=None):
    w = np.asarray(w, np.float32); scale = np.maximum(np.abs(w).max(1), 1e-12) / 127
    q = np.clip(np.rint(w / scale[:, None]), -127, 127).astype(np.int8)
    return struct.pack("<iii", *w.shape, bias is not None) + scale.astype("<f4").tobytes() + q.tobytes() + \
        (b"" if bias is None else np.asarray(bias, "<f4").tobytes())


def write(path, state, mean, std, gate, settings, cells, months, y, severe, kingdom):
    """cells, months, y: the training rows behind the place and month prior (-1 = unknown)."""
    n = len(severe); s = {k: np.asarray(v, np.float32) for k, v in state.items()}
    out = [MAGIC, struct.pack("<ii", n, 768), struct.pack("<10f", *(settings[k] for k in SETTINGS))]
    out += [np.asarray(v, "<f4").tobytes() for v in (mean, std, gate["W"], gate["b"])]
    out += [matrix(s["fc.weight"], s["fc.bias"]), matrix(s["a.weight"], s["a.bias"]), matrix(s["b.weight"], s["b.bias"]), matrix(s["c.weight"])]
    out.append(np.bincount(y, minlength=n).astype("<i4").tobytes())
    m = np.zeros((12, n), np.int64); ok = months >= 0; np.add.at(m, (months[ok], y[ok]), 1); assert m.max() < 65536
    out.append(m.astype("<u2").tobytes())
    ok = cells >= 0; pair, count = np.unique(cells[ok].astype(np.int64) * n + y[ok], return_counts=True); cell, species = pair // n, pair % n
    used, start = np.unique(cell, return_index=True); assert count.max() < 65536 and used.max() < 65536
    out.append(struct.pack("<i", len(used)))
    for c, a, b in zip(used, start, [*start[1:], len(pair)]):
        out.append(struct.pack("<HH", c, b - a) + np.stack([species[a:b], count[a:b]], 1).astype("<u2").tobytes())
    out += [np.asarray(severe, np.uint8).tobytes(), np.asarray(kingdom, np.uint8).tobytes()]
    with open(path, "wb") as f:
        f.write(b"".join(out))


class Reference:
    """The same decision in Python, with the rounded matrices the app gets."""

    def __init__(self, state, mean, std, gate, settings, cells, months, y, severe):
        self.s, self.n, self.gate, self.severe = settings, len(severe), gate, torch.from_numpy(np.asarray(severe, bool))
        rounded = {}
        for k, v in state.items():
            w = np.asarray(v, np.float32)
            if w.ndim == 2:
                scale = np.maximum(np.abs(w).max(1), 1e-12)[:, None] / 127; w = np.clip(np.rint(w / scale), -127, 127) * scale
            rounded[k] = torch.from_numpy(w.astype(np.float32))
        self.net = ea.Residual(768, self.n + 2, rounded["a.weight"].shape[0], rounded["b.weight"].shape[0]); self.net.load_state_dict(rounded); self.net.eval()
        self.mean, self.std = torch.as_tensor(mean), torch.as_tensor(std); self.prior = ea.Prior(cells, months, y, self.n)

    def read(self, x, cell, month):
        s = self.s; x = np.asarray(x, np.float32)[None]; L = ea.logits(self.net, self.mean, self.std, x)
        cells, months = np.array([cell]), np.array([month])
        located = ea.posterior(L, self.n, s["temperature"], self.prior.place(cells, s["k"]) if cell >= 0 else None, s["alpha"],
                               self.prior.season(months) if month >= 0 else None, s["beta"])[0]
        plain = ea.posterior(L, self.n, s["temperature"])[0]
        mass = float(np.clip(max(located[:self.n][self.severe].sum(), plain[:self.n][self.severe].sum()), 1e-9, 1 - 1e-7))
        g = torch.softmax(torch.from_numpy(x @ self.gate["W"] + self.gate["b"]), 1)[0].numpy(); o = np.argsort(-g)
        kind = 3 if g[o[0]] < s["gate_minimum"] or g[o[0]] - g[o[1]] < s["gate_margin"] else int(o[0])
        return located.numpy(), plain.numpy(), float(np.log(mass / (1 - mass))), kind


def load(candidate, floor, recall):
    config = json.load(open(os.path.join(candidate, "config.json"))); head = torch.load(os.path.join(candidate, "head.pt"), map_location="cpu", weights_only=True)
    gate = dict(np.load(os.path.join(candidate, "gate_head.npz"))); rows = np.load(os.path.join(candidate, "prior_rows.npz")); th = config["answers"][floor]
    settings = {"temperature": config["temperature"], "k": config["prior"]["k"], "alpha": config["prior"]["alpha"], "beta": config["prior"]["beta"],
                "unknown": th["unknown"], "nonplant": .02, "species": th["species"], "warn": config["warn"][recall],
                "gate_minimum": float(gate["minimum"]), "gate_margin": float(gate["margin"])}
    return head, gate, settings, rows


def fixture(out):
    """A 24-species model with random weights; text only, so it diffs and needs no binary in the repository."""
    rng = np.random.default_rng(27); n = 24
    state = {k: rng.normal(size=v, scale=sc).astype(np.float32) for k, v, sc in (
        ("fc.weight", (n + 2, 768), .06), ("fc.bias", n + 2, .3), ("a.weight", (16, 768), .05), ("a.bias", 16, .2),
        ("b.weight", (8, 16), .4), ("b.bias", 8, .2), ("c.weight", (n + 2, 8), .3))}
    mean, std = rng.normal(size=768).astype(np.float32), rng.uniform(.5, 2, 768).astype(np.float32)
    gate = {"W": np.c_[rng.normal(size=(768, 3), scale=.05), np.zeros(768)].astype(np.float32), "b": np.array([.1, 0, -.1, -30], np.float32)}
    settings = dict(zip(SETTINGS, (1.1, 1.0, .8, .6, .5, .02, .4, -1.5, .5, .2)))
    rows = 4000; y = rng.integers(n, size=rows); cells = 65 * 180 + 50 + rng.integers(-3, 4, rows) + 180 * rng.integers(-3, 4, rows); cells[::50] = -1
    cells[1::40] = 65 * 180 + 179                                                      # wraps round the date line
    months = (y + rng.integers(4, size=rows)) % 12; months[::30] = -1; severe = np.arange(n) % 5 == 0; kingdom = (np.arange(n) >= 18).astype(int)
    path = os.path.join(out, "everyday_head.bin"); write(path, state, mean, std, gate, settings, cells, months, y, severe, kingdom)
    ref = Reference(state, mean, std, gate, settings, cells, months, y, severe); lines = []
    for lat, lon, month in ((None, None, -1), (41.2, -79.1, 5), (40.3, -78.7, 0), (41.0, -179.5, 11), (-60.0, 100.0, 7), (None, None, 3)):
        cell = -1 if lat is None else ea.cell_of({"lat": lat, "lon": lon}); x = np.round(mean + rng.normal(size=768) * std * 1.3, 4)
        located, plain, danger, kind = ref.read(x, cell, month); f = lambda v: " ".join(f"{q:.7g}" for q in v)
        lines += [f"{lat} {lon} {month + 1}", f(x), f(located), f(plain), f"{danger:.6f} {kind}"]
    with open(os.path.join(out, "everyday_head.txt"), "w") as fp:
        fp.write("\n".join(lines) + "\n")
    print("fixture written,", os.path.getsize(path), "bytes")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("mode", choices=["head", "fixture"]); ap.add_argument("--out", required=True)
    for k in ("candidate", "manifest", "registry", "floor", "recall"):
        ap.add_argument("--" + k)
    a = ap.parse_args()
    if a.mode == "fixture":
        return fixture(a.out)
    from everyday_336 import Roster
    roster = Roster(a.manifest, a.registry); head, gate, settings, rows = load(a.candidate, a.floor, a.recall)
    write(a.out, head["state"], head["mean"], head["std"], gate, settings, rows["cells"], rows["months"], rows["y"], roster.high, roster.kingdom)
    print(json.dumps({"bytes": os.path.getsize(a.out), "species": roster.n, **settings}))


if __name__ == "__main__":
    main()
