#!/usr/bin/env python3
"""Write the trained 336 px head for the app (EverydayHead.kt) and a parity fixture its tests check against.

    export_everyday.py head    --candidate DIR --roster DIR --registry F --out FILE
    export_everyday.py fixture --out android/engine/src/test/resources/golden     (small synthetic model)

Matrices are int8 with one scale per row; everything else is exact.  `Reference` repeats the app's arithmetic
on the written file, so the fixture covers the format as well as the maths.
"""
import argparse
import collections
import json
import os
import struct
import tempfile
import types

import numpy as np
import torch

import everyday_answer as ea
from train_roster2 import MARGIN, MINIMUM, Prior, Roster

MAGIC = b"PREV0003"
SETTINGS = ("temperature", "place", "month", "common", "nonplant", "species", "unknown", "genus", "genus_unknown", "other", "warn", "hold", "warn_off", "hold_off", "gate_minimum", "gate_margin")


def matrix(w, bias=None):
    w = np.asarray(w, np.float32); scale = np.maximum(np.abs(w).max(1), 1e-12) / 127
    q = np.clip(np.rint(w / scale[:, None]), -127, 127).astype(np.int8)
    return struct.pack("<iii", *w.shape, bias is not None) + scale.astype("<f4").tobytes() + q.tobytes() + \
        (b"" if bias is None else np.asarray(bias, "<f4").tobytes())


def write(path, state, mean, std, gate, settings, prior, genus, severe, kingdom):
    n = len(severe); s = {k: np.asarray(v, np.float32) for k, v in state.items()}; assert max(genus) < 65536
    out = [MAGIC, struct.pack("<ii", n, 768), struct.pack(f"<{len(SETTINGS)}f", *(settings[k] for k in SETTINGS))]
    out += [np.asarray(v, "<f4").tobytes() for v in (mean, std, gate["W"], gate["b"])]
    out += [matrix(s["fc.weight"], s["fc.bias"]), matrix(s["a.weight"], s["a.bias"]), matrix(s["b.weight"], s["b.bias"]), matrix(s["c.weight"])]
    out += [np.asarray(prior.total, "<i4").tobytes(), prior.common.numpy().astype("<f4").tobytes(), np.asarray(genus, "<u2").tobytes(), prior.month_raw.astype("<u2").tobytes()]
    cell, species, count = (np.asarray(v, np.int64) for v in prior.rows); o = np.lexsort((species, cell)); cell, species, count = cell[o], species[o], count[o]
    used, start = np.unique(cell, return_index=True); assert count.max() < 65536 and used.min() >= 0 and used.max() < 65536
    out.append(struct.pack("<i", len(used)))
    for c, a, b in zip(used, start, [*start[1:], len(cell)]):
        out.append(struct.pack("<HH", c, b - a) + np.stack([species[a:b], count[a:b]], 1).astype("<u2").tobytes())
    out += [np.asarray(severe, np.uint8).tobytes(), np.asarray(kingdom, np.uint8).tobytes()]
    with open(path, "wb") as f:
        f.write(b"".join(out))


class Reference:
    """The same decision in Python, with the rounded matrices the app gets."""

    def __init__(self, state, mean, std, gate, settings, prior, severe):
        self.s, self.n, self.gate, self.prior = settings, len(severe), gate, prior; self.level = torch.from_numpy(np.asarray(severe, np.int64))
        rounded = {}
        for k, v in state.items():
            w = np.asarray(v, np.float32)
            if w.ndim == 2:
                scale = np.maximum(np.abs(w).max(1), 1e-12)[:, None] / 127; w = np.clip(np.rint(w / scale), -127, 127) * scale
            rounded[k] = torch.from_numpy(w.astype(np.float32))
        self.net = ea.Residual(768, self.n + 2, rounded["a.weight"].shape[0], rounded["b.weight"].shape[0]); self.net.load_state_dict(rounded); self.net.eval()
        self.mean, self.std = torch.as_tensor(mean), torch.as_tensor(std)

    def read(self, x, cell, month):
        s, n = self.s, self.n; x = np.asarray(x, np.float32)[None]; L = ea.logits(self.net, self.mean, self.std, x) / s["temperature"]; plain = torch.softmax(L, 1)[0]
        located = torch.cat([torch.softmax(L[0, :n] + self.prior.bonus(np.array([cell]), np.array([month]), s)[0], 0) * plain[:n].sum(), plain[n:]])
        most = lambda k: float(max(located[:n][self.level == k].sum(), plain[:n][self.level == k].sum())); mass = float(np.clip(most(2) + s["other"] * most(1), 1e-9, 1 - 1e-7))
        g = torch.softmax(torch.from_numpy(x @ self.gate["W"] + self.gate["b"]), 1)[0].numpy(); o = np.argsort(-g)
        kind = 3 if g[o[0]] < s["gate_minimum"] or g[o[0]] - g[o[1]] < s["gate_margin"] else int(o[0])
        return located.numpy(), plain.numpy(), float(np.log(mass / (1 - mass))), kind


def load(candidate):
    config = json.load(open(os.path.join(candidate, "config.json"))); head = torch.load(os.path.join(candidate, "head.pt"), map_location="cpu", weights_only=True)
    gate = dict(np.load(os.path.join(candidate, "gate_head.npz")))
    settings = {"temperature": config["temperature"], **config["weights"], "nonplant": config["nonplant"], **config["answers"], **config["alarm"], "gate_minimum": MINIMUM, "gate_margin": MARGIN}
    return head, gate, settings


def fixture(out):
    """A 24-species model with random weights; text only, so it diffs and needs no binary in the repository."""
    rng = np.random.default_rng(27); n = 24
    state = {k: rng.normal(size=v, scale=sc).astype(np.float32) for k, v, sc in (
        ("fc.weight", (n + 2, 768), .06), ("fc.bias", n + 2, .3), ("a.weight", (16, 768), .05), ("a.bias", 16, .2),
        ("b.weight", (8, 16), .4), ("b.bias", 8, .2), ("c.weight", (n + 2, 8), .3))}
    mean, std = rng.normal(size=768).astype(np.float32), rng.uniform(.5, 2, 768).astype(np.float32)
    gate = {"W": np.c_[rng.normal(size=(768, 3), scale=.05), np.zeros(768)].astype(np.float32), "b": np.array([.1, 0, -.1, -30], np.float32)}
    settings = dict(zip(SETTINGS, (1.1, .8, .6, .3, .02, .4, .5, .6, .5, .5, -1.5, -.5, -1.6, -.6, .5, .2)))
    rows = 4000; y = rng.integers(n, size=rows); cells = 65 * 180 + 50 + rng.integers(-3, 4, rows) + 180 * rng.integers(-3, 4, rows)
    cells[1::40] = 65 * 180 + 179                                                      # wraps round the date line
    months = (y + rng.integers(4, size=rows)) % 12; severe = np.where(np.arange(n) % 5 == 0, 1 + np.arange(n) % 2, 0); kingdom = (np.arange(n) >= 18).astype(int); genus = np.arange(n) // 3
    with tempfile.TemporaryDirectory() as tmp:                                         # the same reader the training uses
        def table(name, head, values):
            with open(os.path.join(tmp, name), "w") as f:
                f.write(head + "\n" + "".join(",".join(map(str, v)) + "\n" for v in values))
        table("prior.csv", "taxon_id,cell,n", [(s, c, k) for (s, c), k in sorted(collections.Counter(zip(y.tolist(), cells.tolist())).items())])
        table("month.csv", "taxon_id,month,n", [(s, m, k) for (s, m), k in sorted(collections.Counter(zip(y.tolist(), months.tolist())).items())])
        table("abundance.csv", "taxon_id,wild,planted", [(i, int(10 ** (i % 5)), i % 3) for i in range(n)])
        prior = Prior(types.SimpleNamespace(n=n, index={str(i): i for i in range(n)}), tmp)
    path = os.path.join(out, "everyday_head.bin"); write(path, state, mean, std, gate, settings, prior, genus, severe, kingdom)
    ref = Reference(state, mean, std, gate, settings, prior, severe); lines = []
    for lat, lon, month in ((None, None, -1), (41.2, -79.1, 5), (40.3, -78.7, 0), (41.0, -179.5, 11), (-60.0, 100.0, 7), (None, None, 3)):
        cell = -1 if lat is None else ea.cell_of({"lat": lat, "lon": lon}); x = np.round(mean + rng.normal(size=768) * std * 1.3, 4)
        located, plain, danger, kind = ref.read(x, cell, month); f = lambda v: " ".join(f"{q:.7g}" for q in v)
        lines += [f"{lat} {lon} {month + 1}", f(x), f(located), f(plain), f"{danger:.6f} {kind}"]
    with open(os.path.join(out, "everyday_head.txt"), "w") as fp:
        fp.write("\n".join(lines) + "\n")
    print("fixture written,", os.path.getsize(path), "bytes")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("mode", choices=["head", "fixture"]); ap.add_argument("--out", required=True)
    for k in ("candidate", "roster", "registry"):
        ap.add_argument("--" + k)
    a = ap.parse_args()
    if a.mode == "fixture":
        return fixture(a.out)
    roster = Roster(a.roster, a.registry); head, gate, settings = load(a.candidate)
    write(a.out, head["state"], head["mean"], head["std"], gate, settings, Prior(roster, a.roster), roster.genus, roster.level, roster.kingdom)
    print(json.dumps({"bytes": os.path.getsize(a.out), "species_count": roster.n, **settings}))


if __name__ == "__main__":
    main()
