#!/usr/bin/env python3
"""Train, evaluate, calibrate and export the Plant Recon North American recognizer.

Inputs: manifest dir (classes.csv, images.csv, stats.json) and embedding shards (shard_*.npz/json).
Steps:
  1. species head: standardised 768-d DINOv2-S features -> linear softmax over N species + unsupported + nonplant;
  2. organism gate head: 1024-d MobileNetV3-S features -> plant / fungus-or-lichen / non-target (+ fixed unknown);
  3. evaluation on held-out observers (test split), simulating the app's exact decision rules
     (AbstentionPolicy + gate rejection + kingdom check) with thresholds calibrated on the val split only;
  4. export both models to LiteRT (.tflite), dynamic int8 weights, and verify parity against PyTorch on
     re-downloaded held-out photos;
  5. write the app bundle: species.tflite, gate.tflite, labels.tsv, model.properties, classes.csv, reports.
"""
import argparse
import collections
import csv
import glob
import hashlib
import json
import math
import os
import re
import sys
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import embed_shard  # noqa: E402
import release_gate  # noqa: E402

GATE_CLASSES = ["PLANT", "FUNGUS_OR_LICHEN", "NON_TARGET", "UNKNOWN"]


def slug(name, tid):
    s = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:56]
    return s if len(s) >= 2 else f"inat_{tid}"


def sha256(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()


# ----------------------------------------------------------------------------------------- data
def load(manifest, shards_dir, include_aug=True):
    classes = list(csv.DictReader(open(os.path.join(manifest, "classes.csv"))))
    images = list(csv.DictReader(open(os.path.join(manifest, "images.csv"))))
    infos = [json.load(open(p)) for p in sorted(glob.glob(os.path.join(shards_dir, "**", "shard_*.json"), recursive=True))]
    shas = {(i["species_weights_sha256"], i["gate_weights_sha256"]) for i in infos}
    if len(shas) != 1:
        raise SystemExit(f"shards used different backbone weights: {shas}")
    idx, sp, gt, aidx, asp, agt = [], [], [], [], [], []
    for p in sorted(glob.glob(os.path.join(shards_dir, "**", "shard_*.npz"), recursive=True)):
        z = np.load(p)
        idx.append(z["idx"]); sp.append(z["species"]); gt.append(z["gate"])
        if include_aug and "aug_idx" in z.files:
            aidx.append(z["aug_idx"]); asp.append(z["aug_species"]); agt.append(z["aug_gate"])
    idx = np.concatenate(idx); sp = np.concatenate(sp); gt = np.concatenate(gt)
    order = np.argsort(idx)
    aug = None
    if aidx and sum(len(x) for x in aidx):
        aug = (np.concatenate(aidx), np.concatenate(asp), np.concatenate(agt))
    return classes, images, idx[order], sp[order], gt[order], infos, aug


def labels_for(classes, images, idx):
    cls_index = {c["taxon_id"]: int(c["class_index"]) for c in classes}
    n = len(classes)
    y = np.empty(len(idx), np.int64)
    kingdom = np.empty(len(idx), np.int64)
    split = np.empty(len(idx), object)
    role = np.empty(len(idx), object)
    true_taxon = np.empty(len(idx), object)
    for k, i in enumerate(idx):
        r = images[i]
        y[k] = cls_index[r["label"]] if r["role"] == "target" else (n if r["role"] == "unsupported" else n + 1)
        kingdom[k] = {"plantae": 0, "fungi": 1}.get(r["kingdom"], 2)
        split[k], role[k], true_taxon[k] = r["split"], r["role"], r["taxon_id"]
    return y, kingdom, split, role, true_taxon


# ---------------------------------------------------------------------------------------- heads
class Head(nn.Module):
    """Standardise -> linear. In training only: feature dropout + Gaussian noise (frozen-feature augmentation)."""

    def __init__(self, dim, out, mean, std, dropout=0.0, noise=0.0):
        super().__init__()
        self.register_buffer("mean", torch.tensor(mean))
        self.register_buffer("std", torch.tensor(std))
        self.fc = nn.Linear(dim, out)
        self.dropout, self.noise = dropout, noise

    def forward(self, f):
        z = (f - self.mean) / self.std
        if self.training:
            if self.noise > 0:
                z = z + self.noise * torch.randn_like(z)
            if self.dropout > 0:
                z = F.dropout(z, self.dropout, True)
        return self.fc(z)


def train_head(x_tr, y_tr, x_va, y_va, out, epochs, lr, wd, smoothing, batch=2048, seed=7, tag="head", dropout=0.0, noise=0.0):
    torch.manual_seed(seed)
    x_tr = torch.from_numpy(x_tr.astype(np.float32)); y_tr = torch.from_numpy(y_tr)
    x_va = torch.from_numpy(x_va.astype(np.float32)); y_va = torch.from_numpy(y_va)
    mean = x_tr.mean(0).numpy(); std = (x_tr.std(0) + 1e-4).numpy()
    head = Head(x_tr.shape[1], out, mean, std, dropout, noise)
    opt = torch.optim.AdamW(head.parameters(), lr=lr, weight_decay=wd)
    steps = epochs * math.ceil(len(x_tr) / batch)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=steps, pct_start=0.1)
    best, best_state = -1.0, None
    for ep in range(epochs):
        t0 = time.time()
        head.train()
        perm = torch.randperm(len(x_tr))
        for b in range(0, len(perm), batch):
            j = perm[b: b + batch]
            loss = F.cross_entropy(head(x_tr[j]), y_tr[j], label_smoothing=smoothing)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            sched.step()
        head.eval()
        with torch.no_grad():
            acc = (head(x_va).argmax(1) == y_va).float().mean().item()
        print(f"  [{tag}] epoch {ep + 1}/{epochs} loss {loss.item():.3f} val top-1 {acc:.4f} ({time.time() - t0:.0f}s)", flush=True)
        if acc > best:
            best, best_state = acc, {k: v.clone() for k, v in head.state_dict().items()}
    head.load_state_dict(best_state)
    return head.eval(), best


def probs(head, x, batch=8192):
    out = []
    with torch.no_grad():
        for b in range(0, len(x), batch):
            out.append(F.softmax(head(torch.from_numpy(x[b: b + batch].astype(np.float32))), 1))
    return torch.cat(out)


# ----------------------------------------------------------------------- app decision simulation
def gate_kind(gp, minimum, margin):
    """Mirror LoadedOrganismGate.classify (4 ordered softmax classes)."""
    s, i = gp.sort(1, descending=True)
    ok = (s[:, 0] >= minimum) & (s[:, 0] - s[:, 1] >= margin)
    return torch.where(ok, i[:, 0], torch.full_like(i[:, 0], 3))


def simulate(P, gk, th, n, genus_of, family_of, kingdom_of, use_gate=True):
    if len(P) > 2048:
        parts = [simulate(P[i:i+2048], gk[i:i+2048], th, n, genus_of, family_of, kingdom_of, use_gate)
                 for i in range(0, len(P), 2048)]
        return torch.cat([p[0] for p in parts]), torch.cat([p[1] for p in parts])
    """Mirror EngineRecognizer.quickScan + AbstentionPolicy. Returns (kind, species_or_group index) per row.
    kind: 0 identified, 1 genus, 2 family, 3 inconclusive, 4 not-a-plant, 5 unsupported."""
    m = P.shape[0]
    kind = torch.full((m,), 3, dtype=torch.long)
    pick = torch.full((m,), -1, dtype=torch.long)
    sp = P[:, :n]
    top2 = sp.topk(2, dim=1)
    top, topi, second_sp = top2.values[:, 0], top2.indices[:, 0], top2.values[:, 1]
    uns, nonp = P[:, n], P[:, n + 1]
    undecided = torch.ones(m, dtype=torch.bool)
    if use_gate:
        rej_np = gk == 2
        rej_unk = gk == 3
        kind[rej_np] = 4
        undecided &= ~(rej_np | rej_unk)
    r = undecided & (nonp >= th["nonPlantRejectScore"]) & (nonp >= top)
    kind[r] = 4; undecided &= ~r
    r = undecided & (uns > top) & (uns >= th["possibilityMinScore"])
    kind[r] = 5; undecided &= ~r
    r = undecided & (nonp + uns >= top) & (nonp + uns >= th["possibilityMinScore"])
    kind[r] = 3; undecided &= ~r
    second = torch.maximum(second_sp, torch.maximum(nonp, uns))
    r = undecided & (top >= th["identifyMinScore"]) & (top - second >= th["identifyMinMargin"])
    kind[r] = 0; pick[r] = topi[r]; undecided &= ~r
    for level, mapping in ((1, genus_of), (2, family_of)):
        if not undecided.any():
            break
        g = torch.zeros(m, int(mapping.max()) + 1).index_add_(1, mapping, sp)
        gs, gi = g.max(1)
        r = undecided & (gs >= th["groupMinScore"])
        kind[r] = level; pick[r] = gi[r]; undecided &= ~r
    if use_gate:  # kingdom check: identified/group must agree with the gate's kingdom
        k_pred = torch.where(kind == 0, kingdom_of[pick.clamp(min=0)], torch.full_like(kind, -1))
        bad = (kind == 0) & (k_pred != gk)
        grp = (kind == 1) | (kind == 2)
        bad |= grp & (kingdom_of[topi] != gk)  # group answers must agree with the gate's kingdom too
        kind[bad] = 3; pick[bad] = -1
    return kind, pick


def outcome_metrics(kind, pick, y, n, genus_of, family_of, role):
    tgt = torch.from_numpy(role == "target")
    unk = torch.from_numpy(role == "unsupported")
    nonp = torch.from_numpy(role == "nonplant")
    yt = torch.from_numpy(y)
    ident = kind == 0
    correct = ident & tgt & (pick == yt)
    wrong_t = ident & tgt & (pick != yt)
    gen = kind == 1
    fam = kind == 2
    ycl = yt.clamp(max=n - 1)
    gen_ok = gen & tgt & (pick == genus_of[ycl])
    fam_ok = fam & tgt & (pick == family_of[ycl])
    T = int(tgt.sum())
    ident_any = int((ident & tgt).sum())
    d = {
        "target_images": T,
        "species_answered": ident_any, "species_correct": int(correct.sum()), "species_wrong": int(wrong_t.sum()),
        "species_precision": float(correct.sum()) / max(1, ident_any),
        "species_coverage": ident_any / max(1, T),
        "genus_answered": int((gen & tgt).sum()), "genus_correct": int(gen_ok.sum()),
        "family_answered": int((fam & tgt).sum()), "family_correct": int(fam_ok.sum()),
        "target_abstained": int(((kind >= 3) & tgt).sum()),
        "unsupported_images": int(unk.sum()), "unsupported_species_accepted": int((ident & unk).sum()),
        "unsupported_group_accepted": int(((gen | fam) & unk).sum()),
        "nonplant_images": int(nonp.sum()), "nonplant_species_accepted": int((ident & nonp).sum()),
        "nonplant_group_accepted": int(((gen | fam) & nonp).sum()),
        "nonplant_rejected": int(((kind == 4) & nonp).sum()),
    }
    d["any_answer_precision"] = (d["species_correct"] + d["genus_correct"] + d["family_correct"]) / max(
        1, d["species_answered"] + d["genus_answered"] + d["family_answered"])
    d["unsupported_false_accept_rate"] = (d["unsupported_species_accepted"] + d["unsupported_group_accepted"]) / max(1, d["unsupported_images"])
    d["nonplant_false_accept_rate"] = (d["nonplant_species_accepted"] + d["nonplant_group_accepted"]) / max(1, d["nonplant_images"])
    return d


def calibrate(P, gk, y, n, genus_of, family_of, kingdom_of, role, target_precision, max_unknown_fa, max_nonplant_fa):
    best = None
    base = dict(nonPlantRejectScore=0.5, possibilityMinScore=0.05, groupMinScore=0.99)
    for idm in [x / 100 for x in range(30, 96, 5)]:
        for mg in (0.0, 0.05, 0.1, 0.2, 0.3):
            th = dict(base, identifyMinScore=idm, identifyMinMargin=mg)
            k, p = simulate(P, gk, th, n, genus_of, family_of, kingdom_of)
            met = outcome_metrics(k, p, y, n, genus_of, family_of, role)
            ok = (met["species_precision"] >= target_precision and
                  met["unsupported_species_accepted"] / max(1, met["unsupported_images"]) <= max_unknown_fa and
                  met["nonplant_species_accepted"] / max(1, met["nonplant_images"]) <= max_nonplant_fa)
            if ok and (best is None or met["species_coverage"] > best[1]["species_coverage"]):
                best = (th, met)
    if best is None:  # never silently loosen: fall back to the strictest grid point and flag it
        print("WARNING: no threshold met the precision target on validation; using strictest settings", flush=True)
        best = (dict(base, identifyMinScore=0.95, identifyMinMargin=0.3, targetMet=False), None)
    th = dict(best[0])
    met_flag = th.pop("targetMet", True)
    # close-match: smallest score whose identified answers reach 98% precision on val
    th["closeMatchMinScore"] = th["identifyMinScore"]
    for cm in [x / 100 for x in range(int(th["identifyMinScore"] * 100), 100, 2)]:
        k, p = simulate(P, gk, dict(th, identifyMinScore=cm), n, genus_of, family_of, kingdom_of)
        met = outcome_metrics(k, p, y, n, genus_of, family_of, role)
        if met["species_answered"] >= 50 and met["species_precision"] >= 0.98:
            th["closeMatchMinScore"] = cm
            break
    else:
        th["closeMatchMinScore"] = 0.99
    # genus/family fallback: lowest group threshold keeping group precision >= target on val
    for gm in [x / 100 for x in range(50, 100, 2)]:
        k, p = simulate(P, gk, dict(th, groupMinScore=gm), n, genus_of, family_of, kingdom_of)
        met = outcome_metrics(k, p, y, n, genus_of, family_of, role)
        ga = met["genus_answered"] + met["family_answered"]
        gc = met["genus_correct"] + met["family_correct"]
        if ga == 0 or gc / ga >= target_precision:
            th["groupMinScore"] = gm
            break
    else:
        th["groupMinScore"] = 0.99
    th["targetMetOnValidation"] = met_flag
    return th


# ------------------------------------------------------------------------------------ geo prior
CELL_DEG = 2.0
ROWS = int(180 / CELL_DEG)
COLS = int(360 / CELL_DEG)


def cell_of(lat, lon):
    row = min(ROWS - 1, max(0, int((lat + 90.0) // CELL_DEG)))
    col = min(COLS - 1, max(0, int((lon + 180.0) // CELL_DEG)))
    return row * COLS + col


def build_presence(manifest, classes, min_count=2):
    """Per class: set of cells whose 3x3 neighbourhood holds >= min_count licensed photo observations.
    min_count >= 2 means a single (possibly held-out) observation cannot create presence by itself."""
    path = os.path.join(manifest, "geo_counts.csv")
    if not os.path.exists(path):
        return None
    cls_index = {c["taxon_id"]: int(c["class_index"]) for c in classes}
    counts = collections.defaultdict(collections.Counter)
    for r in csv.DictReader(open(path)):
        ci = cls_index.get(r["taxon_id"])
        if ci is not None:
            counts[ci][int(r["cell"])] += int(r["observations"])
    presence = []
    for ci in range(len(classes)):
        hood = collections.Counter()
        for cell, n in counts[ci].items():
            row, col = divmod(cell, COLS)
            for dr in (-1, 0, 1):
                neighbour_row = row + dr
                if not 0 <= neighbour_row < ROWS:
                    continue
                for dc in (-1, 0, 1):
                    hood[neighbour_row * COLS + (col + dc) % COLS] += n
        presence.append(sorted(c for c, n in hood.items() if n >= min_count and c >= 0))
    return presence


def geo_weights(presence, cells, n, eps):
    """[rows, n] multiplicative weights: 1 where the species is recorded nearby, eps elsewhere."""
    by_cell = collections.defaultdict(list)
    for ci, cs in enumerate(presence):
        for c in cs:
            by_cell[c].append(ci)
    w = torch.full((len(cells), n), float(eps))
    for r, c in enumerate(cells):
        if c is None:
            w[r] = 1.0
        elif by_cell.get(c):
            w[r, torch.tensor(by_cell[c])] = 1.0
    return w


def apply_geo(P, w, n):
    Q = P.clone()
    Q[:, :n] = Q[:, :n] * w
    return Q / Q.sum(1, keepdim=True)


def write_geo(path, presence, eps):
    import struct
    with open(path, "wb") as f:
        f.write(b"PRGEO1\0\0")
        f.write(struct.pack("<iffi", 1, CELL_DEG, float(eps), len(presence)))
        for cs in presence:
            f.write(struct.pack("<i", len(cs)))
            f.write(struct.pack(f"<{len(cs)}H", *cs))


# --------------------------------------------------------------------------------------- export
class SpeciesNet(nn.Module):
    """Input NHWC float32 RGB in 0..1 (as produced by the app's Preprocessor). Output probabilities."""

    def __init__(self, backbone, head):
        super().__init__()
        self.backbone, self.head = backbone, head
        self.register_buffer("m", torch.tensor(embed_shard.MEAN).view(1, 3, 1, 1))
        self.register_buffer("s", torch.tensor(embed_shard.STD).view(1, 3, 1, 1))

    def forward(self, x):
        x = (x.permute(0, 3, 1, 2) - self.m) / self.s
        return F.softmax(self.head(embed_shard.species_features(self.backbone, x)), dim=1)


class GateNet(nn.Module):
    def __init__(self, backbone, head):
        super().__init__()
        self.backbone, self.head = backbone, head
        self.register_buffer("m", torch.tensor(embed_shard.MEAN).view(1, 3, 1, 1))
        self.register_buffer("s", torch.tensor(embed_shard.STD).view(1, 3, 1, 1))

    def forward(self, x):
        x = (x.permute(0, 3, 1, 2) - self.m) / self.s
        logits = self.head(self.backbone(x))
        unknown = torch.full_like(logits[:, :1], -30.0)  # fixed "unknown" slot; low gate confidence maps to UNKNOWN
        return F.softmax(torch.cat([logits, unknown], dim=1), dim=1)


class _ErfGelu(nn.Module):
    """Exact GELU, erf from the Abramowitz-Stegun 7.1.26 rational form (max error 1.5e-7) built only
    from mul/add/div/exp/abs/where, because the converter's own erf lowering emits an op (fma) that its
    serializer rejects on some toolchain versions."""

    def forward(self, x):
        z = x * 0.7071067811865476
        a = torch.abs(z)
        t = 1.0 / (1.0 + 0.3275911 * a)
        poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
        e = 1.0 - poly * torch.exp(-a * a)
        return 0.5 * x * (1.0 + torch.where(z >= 0, e, -e))


class _TanhGelu(nn.Module):
    def forward(self, x):
        return 0.5 * x * (1.0 + torch.tanh(0.7978845608028654 * (x + 0.044715 * x * x * x)))


def _swap_gelu(module, repl):
    import copy
    m = copy.deepcopy(module)
    n = 0
    for name, child in list(m.named_modules()):
        for cname, c in list(child.named_children()):
            if isinstance(c, nn.GELU):
                setattr(child, cname, repl()); n += 1
    return m, n


EXPORT_VARIANT = {}


def to_tflite(module, path, tag="model"):
    """Convert to LiteRT. Tries the stock graph first; if the converter's serializer rejects it, retries
    with an explicit GELU so the failure is recoverable. The variant used is recorded in the report and
    the TFLite-vs-PyTorch parity check below still has to pass on real photos."""
    try:
        import litert_torch as conv
    except ImportError:
        import ai_edge_torch as conv
    sample = (torch.rand(1, embed_shard.SIZE, embed_shard.SIZE, 3),)
    attempts = [("stock", lambda: (module, 0)),
                ("erf-gelu", lambda: _swap_gelu(module, _ErfGelu)),
                ("tanh-gelu", lambda: _swap_gelu(module, _TanhGelu))]
    last = None
    for name, make in attempts:
        try:
            m, n = make()
            if name != "stock" and n == 0:
                continue
            conv.convert(m.eval(), sample).export(path)
            EXPORT_VARIANT[tag] = name
            print(f"exported {tag} with variant {name}", flush=True)
            return name
        except Exception as e:  # noqa: BLE001
            last = e
            print(f"export {tag} variant {name} failed: {str(e)[:300]!r}", flush=True)
    raise RuntimeError(f"all export variants failed for {tag}") from last


def quantize_int8(src, dst):
    try:
        from ai_edge_quantizer import quantizer, recipe
        qt = quantizer.Quantizer(src)
        qt.load_quantization_recipe(recipe.dynamic_wi8_afp32())
    except ImportError:
        from litert_quantizer import quantizer
        qt = quantizer.Quantizer(src)
        qt.load_quantization_recipe("dynamic_wi8_afp32")
    res = qt.quantize()
    if hasattr(res, "export_model"):
        try:
            res.export_model(dst, overwrite=True)
        except TypeError:
            res.export_model(dst)
    else:
        open(dst, "wb").write(bytes(res.quantized_model))


class Lite:
    def __init__(self, path):
        try:
            from ai_edge_litert.interpreter import Interpreter
        except ImportError:
            from tensorflow.lite import Interpreter  # type: ignore
        self.it = Interpreter(model_path=path, num_threads=4)
        self.it.allocate_tensors()
        self.i = self.it.get_input_details()[0]
        self.o = self.it.get_output_details()[0]

    def __call__(self, x):
        self.it.set_tensor(self.i["index"], x.astype(np.float32))
        self.it.invoke()
        return self.it.get_tensor(self.o["index"])


# ----------------------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--shards", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--epochs", type=int, default=24)
    ap.add_argument("--lr", type=float, default=2e-3)
    ap.add_argument("--wd", type=float, default=5e-4)
    ap.add_argument("--smoothing", type=float, default=0.1)
    ap.add_argument("--target-precision", type=float, default=0.95)
    ap.add_argument("--max-unknown-false-accept", type=float, default=0.10)
    ap.add_argument("--max-nonplant-false-accept", type=float, default=0.01)
    ap.add_argument("--parity-images", type=int, default=600)
    ap.add_argument("--min-dangerous-test-images", type=int, default=3)
    ap.add_argument("--license-reviewed", action="store_true", help="only after documented commercial rights clearance")
    ap.add_argument("--version", default="1.0.0")
    ap.add_argument("--feat-dropout", type=float, default=0.1)
    ap.add_argument("--feat-noise", type=float, default=0.1)
    ap.add_argument("--stage", choices=("all", "fit", "finish"), default="all")
    ap.add_argument("--checkpoint", default="checkpoint")
    a = ap.parse_args()
    if a.min_dangerous_test_images < 1:
        ap.error("--min-dangerous-test-images must be at least 1")
    os.makedirs(a.out, exist_ok=True)
    torch.set_num_threads(os.cpu_count() or 4)
    report = collections.OrderedDict()

    classes, images, idx, X, G, infos, aug = load(a.manifest, a.shards, include_aug=a.stage != "finish")
    n = len(classes)
    y, kingdom, split, role, true_taxon = labels_for(classes, images, idx)
    print(f"{len(idx):,} embedded images; {n} species classes", flush=True)
    report["data"] = {
        "embedded_images": int(len(idx)), "species_classes": n,
        "images_by_split_role": dict(collections.Counter(f"{s}/{r}" for s, r in zip(split, role))),
        "download_failures": int(sum(i["failed"] for i in infos)),
        "backbones": {k: infos[0][k] for k in ("species_backbone", "species_weights_sha256", "gate_backbone", "gate_weights_sha256")},
        "manifest_stats": json.load(open(os.path.join(a.manifest, "stats.json"))),
    }
    tr, va, te = (split == "train"), (split == "val"), (split == "test")

    # taxonomy index maps for group fallback / kingdom check
    gid = {}; fid = {}
    genus_of = torch.tensor([gid.setdefault(c["genus_id"] or f"g{c['class_index']}", len(gid)) for c in classes])
    family_of = torch.tensor([fid.setdefault(c["family_id"] or f"f{c['class_index']}", len(fid)) for c in classes])
    kingdom_of = torch.tensor([0 if c["kingdom"] == "plantae" else 1 for c in classes])

    # Bind checkpoints to the exact manifest and all embedding shard bytes.
    fingerprint = hashlib.sha256()
    for name in ("classes.csv", "images.csv", "stats.json", "geo_counts.csv"):
        p = os.path.join(a.manifest, name)
        if os.path.isfile(p):
            fingerprint.update(name.encode()); fingerprint.update(sha256(p).encode())
    for p in sorted(glob.glob(os.path.join(a.shards, "**", "shard_*.*"), recursive=True)):
        fingerprint.update(os.path.basename(p).encode()); fingerprint.update(sha256(p).encode())
    binding = fingerprint.hexdigest()
    checkpoint = os.path.join(a.checkpoint, "heads.pt")
    if a.stage == "finish":
        state = torch.load(checkpoint, map_location="cpu", weights_only=True)
        if state["binding"] != binding or state["version"] != a.version:
            raise RuntimeError("Checkpoint does not match exact input artifacts/version")
        head = Head(X.shape[1], n + 2, np.zeros(X.shape[1], np.float32), np.ones(X.shape[1], np.float32))
        gate_head = Head(G.shape[1], 3, np.zeros(G.shape[1], np.float32), np.ones(G.shape[1], np.float32))
        head.load_state_dict(state["species"]); gate_head.load_state_dict(state["gate"])
        head.eval(); gate_head.eval()
        val_top1, gate_val = state["val_top1"], state["gate_val"]
        report["data"]["augmented_training_views"] = state["augmented_views"]
    else:
        # ---- training set: centre views + augmented second views (training photos only)
        X_tr, G_tr, y_tr, k_tr = X[tr], G[tr], y[tr], kingdom[tr]
        if aug is not None:
            a_idx, a_sp, a_gt = aug
            ay, ak, asplit, _, _ = labels_for(classes, images, a_idx)
            keep_aug = asplit == "train"
            X_tr = np.concatenate([X_tr, a_sp[keep_aug]]); G_tr = np.concatenate([G_tr, a_gt[keep_aug]])
            y_tr = np.concatenate([y_tr, ay[keep_aug]]); k_tr = np.concatenate([k_tr, ak[keep_aug]])
            report["data"]["augmented_training_views"] = int(keep_aug.sum())
        print(f"training rows (incl. augmented views): {len(y_tr):,}", flush=True)
        # ---- species head
        head, val_top1 = train_head(X_tr, y_tr, X[va], y[va], n + 2, a.epochs, a.lr, a.wd, a.smoothing, tag="species",
                                    dropout=a.feat_dropout, noise=a.feat_noise)
        # ---- gate head (3 trained classes, 4th fixed)
        gate_head, gate_val = train_head(G_tr, k_tr, G[va], kingdom[va], 3, max(8, a.epochs // 2), a.lr, a.wd, 0.05, tag="gate",
                                         dropout=a.feat_dropout, noise=a.feat_noise)

        os.makedirs(a.checkpoint, exist_ok=True)
        torch.save({"binding": binding, "version": a.version,
                    "species": head.state_dict(), "gate": gate_head.state_dict(),
                    "val_top1": val_top1, "gate_val": gate_val,
                    "augmented_views": report["data"].get("augmented_training_views", 0)}, checkpoint + ".tmp")
        os.replace(checkpoint + ".tmp", checkpoint)
        print("Saved trained heads before calibration or conversion", flush=True)
        del X_tr, G_tr, y_tr, k_tr
        if aug is not None:
            del a_idx, a_sp, a_gt, ay, ak, asplit, keep_aug
    del aug
    import gc
    gc.collect()
    if a.stage == "fit":
        return
    Pva, Pte = probs(head, X[va], batch=1024), probs(head, X[te], batch=1024)

    def gate_probs(x):
        lg = []
        with torch.no_grad():
            for b in range(0, len(x), 8192):
                l = gate_head(torch.from_numpy(x[b: b + 8192].astype(np.float32)))
                lg.append(F.softmax(torch.cat([l, torch.full_like(l[:, :1], -30.0)], 1), 1))
        return torch.cat(lg)
    GPva, GPte = gate_probs(G[va]), gate_probs(G[te])
    del X, G
    if a.stage == "finish":
        del state
    gc.collect()

    # gate thresholds: strictest minimum that keeps >= 98% of val plant/fungus photos passing with the right kingdom
    gate_th = {"minimum": 0.5, "margin": 0.2}
    org = torch.from_numpy(kingdom[va] < 2)
    for mn in [x / 100 for x in range(95, 49, -5)]:
        gk = gate_kind(GPva, mn, 0.2)
        if (gk[org] == torch.from_numpy(kingdom[va])[org]).float().mean() >= 0.98:
            gate_th["minimum"] = mn
            break
    gk_va = gate_kind(GPva, gate_th["minimum"], gate_th["margin"])
    gk_te = gate_kind(GPte, gate_th["minimum"], gate_th["margin"])

    # ---- raw accuracy (no abstention) on held-out observers
    tgt_te = role[te] == "target"
    yt = torch.from_numpy(y[te][tgt_te])
    target_rows = np.flatnonzero(tgt_te)
    top5 = torch.cat([Pte[target_rows[i:i+2048], :n].topk(5, 1).indices
                      for i in range(0, len(target_rows), 2048)])
    raw = {
        "species_top1": float((top5[:, 0] == yt).float().mean()),
        "species_top3": float((top5[:, :3] == yt[:, None]).any(1).float().mean()),
        "species_top5": float((top5 == yt[:, None]).any(1).float().mean()),
        "genus_top1": float((genus_of[top5[:, 0]] == genus_of[yt]).float().mean()),
        "test_target_images": int(len(yt)), "val_top1_all_labels": val_top1, "gate_val_accuracy": gate_val,
    }
    per_group = collections.defaultdict(lambda: [0, 0, 0])
    for t, pred in zip(yt.tolist(), top5.tolist()):
        g = classes[t]["group"]
        per_group[g][0] += 1
        per_group[g][1] += int(pred[0] == t)
        per_group[g][2] += int(t in pred)
    raw["by_group"] = {g: {"images": v[0], "top1": v[1] / v[0], "top5": v[2] / v[0]} for g, v in sorted(per_group.items())}
    report["raw_accuracy_test"] = raw
    print(json.dumps(raw, indent=1), flush=True)

    # ---- offline location prior (presence map), eps chosen on validation only
    presence = build_presence(a.manifest, classes)

    def cells_for(rows_mask):
        out = []
        for k in np.where(rows_mask)[0]:
            r = images[idx[k]]
            try:
                out.append(cell_of(float(r["lat"]), float(r["lon"])))
            except (KeyError, ValueError, TypeError):
                out.append(None)
        return out
    geo_eps = None
    if presence:
        cells_va, cells_te = cells_for(va), cells_for(te)
        tgt_va = torch.from_numpy(role[va] == "target")
        yv = torch.from_numpy(y[va])[tgt_va]
        scores = {}
        for eps in (1.0, 0.3, 0.1, 0.03, 0.01):
            hits = total = 0
            for i in range(0, len(Pva), 2048):
                q = apply_geo(Pva[i:i+2048], geo_weights(presence, cells_va[i:i+2048], n, eps), n)
                mask = tgt_va[i:i+2048]
                hits += int((q[mask, :n].argmax(1) == torch.from_numpy(y[va][i:i+2048])[mask]).sum())
                total += int(mask.sum())
            scores[eps] = hits / max(1, total)
        geo_eps = max(scores, key=lambda e: (scores[e], e))
        def geo_batched(P, cells):
            out = torch.empty_like(P)
            for i in range(0, len(P), 2048):
                out[i:i+2048] = apply_geo(P[i:i+2048], geo_weights(presence, cells[i:i+2048], n, geo_eps), n)
            return out
        Pva_g, Pte_g = geo_batched(Pva, cells_va), geo_batched(Pte, cells_te)
        t5g = torch.cat([Pte_g[target_rows[i:i+2048], :n].topk(5, 1).indices
                         for i in range(0, len(target_rows), 2048)])
        report["geo_prior"] = {
            "cell_degrees": CELL_DEG, "min_neighbourhood_observations": 2, "val_top1_by_epsilon": scores, "epsilon": geo_eps,
            "test_species_top1_with_location": float((t5g[:, 0] == yt).float().mean()),
            "test_species_top5_with_location": float((t5g == yt[:, None]).any(1).float().mean()),
            "classes_with_presence": int(sum(1 for c in presence if c)),
            "mean_cells_per_class": float(np.mean([len(c) for c in presence])),
        }
        print("geo prior", json.dumps(report["geo_prior"]), flush=True)

    # ---- calibrate on val, report on test
    th = calibrate(Pva, gk_va, y[va], n, genus_of, family_of, kingdom_of, role[va],
                   a.target_precision, a.max_unknown_false_accept, a.max_nonplant_false_accept)
    if geo_eps is not None and geo_eps < 1.0:
        th_g = calibrate(Pva_g, gk_va, y[va], n, genus_of, family_of, kingdom_of, role[va],
                         a.target_precision, a.max_unknown_false_accept, a.max_nonplant_false_accept)
        report["thresholds_without_location"] = dict(th)
        report["thresholds_with_location"] = dict(th_g)
        for key in ("identifyMinScore", "identifyMinMargin", "closeMatchMinScore", "groupMinScore"):
            th[key] = max(th[key], th_g[key])  # one threshold set must hold with and without location
        th["targetMetOnValidation"] = th["targetMetOnValidation"] and th_g["targetMetOnValidation"]
    th.update(deepScanMinImages=2)
    k_te, p_te = simulate(Pte, gk_te, th, n, genus_of, family_of, kingdom_of)
    app_test = outcome_metrics(k_te, p_te, y[te], n, genus_of, family_of, role[te])
    if geo_eps is not None and geo_eps < 1.0:
        kg, pg = simulate(Pte_g, gk_te, th, n, genus_of, family_of, kingdom_of)
        report["app_behaviour_test_with_location"] = outcome_metrics(kg, pg, y[te], n, genus_of, family_of, role[te])
        print("with location", json.dumps(report["app_behaviour_test_with_location"], indent=1), flush=True)
    report["thresholds"] = th
    report["gate_thresholds"] = gate_th
    report["app_behaviour_test"] = app_test
    print("thresholds", th, "gate", gate_th, flush=True)
    print(json.dumps(app_test, indent=1), flush=True)

    # ---- dangerous taxa: recall and what they are mistaken for (raw top-1 and app behaviour)
    danger = []
    te_idx = np.where(te)[0]
    for c in classes:
        if c["forced"] != "1":
            continue
        ci = int(c["class_index"])
        rows = np.where(y[te] == ci)[0]
        if len(rows) == 0:
            danger.append({"name": c["name"], "test_images": 0})
            continue
        P_d = Pte[torch.from_numpy(rows)]
        t1 = P_d[:, :n].argmax(1)
        top3 = P_d[:, :n].topk(3, 1).indices
        conf = collections.Counter(classes[int(i)]["name"] for i in t1.tolist() if int(i) != ci)
        kd = k_te[torch.from_numpy(rows)]; pk = p_te[torch.from_numpy(rows)]
        entry = {
            "name": c["name"], "test_images": int(len(rows)),
            "top1": float((t1 == ci).float().mean()), "in_top3": float((top3 == ci).any(1).float().mean()),
            "app_identified_correct": int(((kd == 0) & (pk == ci)).sum()),
            "app_identified_wrong": int(((kd == 0) & (pk != ci)).sum()),
            "app_other": int((kd != 0).sum()), "confused_with": conf.most_common(4),
        }
        if geo_eps is not None and geo_eps < 1.0:
            kd_loc = kg[torch.from_numpy(rows)]
            pk_loc = pg[torch.from_numpy(rows)]
            entry["app_identified_wrong_with_location"] = int(((kd_loc == 0) & (pk_loc != ci)).sum())
        danger.append(entry)
    # how often a dangerous species' photo is confidently identified as a non-dangerous species
    report["dangerous_taxa_test"] = danger
    test_metrics = {"without_location": app_test}
    if "app_behaviour_test_with_location" in report:
        test_metrics["with_location"] = report["app_behaviour_test_with_location"]
    eligibility = release_gate.evaluate_release_gate(
        validation_target_met=bool(th.get("targetMetOnValidation", False)),
        license_reviewed=a.license_reviewed,
        test_metrics=test_metrics,
        dangerous_taxa=danger,
        target_precision=a.target_precision,
        max_unsupported_false_accept=a.max_unknown_false_accept,
        max_nonplant_false_accept=a.max_nonplant_false_accept,
        min_dangerous_test_images=a.min_dangerous_test_images,
    )
    report["production_eligibility"] = eligibility
    print(json.dumps(danger, indent=1)[:6000], flush=True)
    print("PRODUCTION ELIGIBILITY", json.dumps(eligibility, indent=1), flush=True)

    # Save evaluation independently of converter success.
    with open(os.path.join(a.out, "eval_report_pre_export.json"), "w") as f:
        json.dump(report, f, indent=2, default=str)
    del Pva, Pte
    if presence:
        del Pva_g, Pte_g
    gc.collect()
    # ---- export
    import timm
    try:
        timm.layers.set_fused_attn(False)
    except Exception:  # noqa: BLE001
        pass
    sp_bb, gt_bb, export_backbones = embed_shard.build_models()
    for key in ("species_backbone", "species_weights_sha256", "gate_backbone", "gate_weights_sha256"):
        if export_backbones[key] != infos[0][key]:
            raise RuntimeError(f"Export backbone differs from embedding backbone: {key}")
    for blk in getattr(sp_bb, "blocks", []):
        if hasattr(blk, "attn") and hasattr(blk.attn, "fused_attn"):
            blk.attn.fused_attn = False
    snet, gnet = SpeciesNet(sp_bb, head).eval(), GateNet(gt_bb, gate_head).eval()
    f32_sp, f32_gt = os.path.join(a.out, "species_f32.tflite"), os.path.join(a.out, "gate_f32.tflite")
    to_tflite(snet, f32_sp, "species")
    to_tflite(gnet, f32_gt, "gate")
    sp_path, gt_path = os.path.join(a.out, "species.tflite"), os.path.join(a.out, "gate.tflite")
    quant = "dynamic-range int8 weights, float32 activations"
    try:
        quantize_int8(f32_sp, sp_path)
        quantize_int8(f32_gt, gt_path)
    except Exception as e:  # noqa: BLE001
        print(f"int8 quantization failed ({e!r}); shipping float32", flush=True)
        os.replace(f32_sp, sp_path); os.replace(f32_gt, gt_path)
        quant = "float32"

    # ---- parity on re-downloaded held-out photos (same preprocessing as training)
    rng = np.random.default_rng(11)
    pick_rows = rng.choice(te_idx, size=min(a.parity_images, len(te_idx)), replace=False)
    pairs = []
    for k in pick_rows:
        r = images[idx[k]]
        im = embed_shard.fetch(r["photo_id"], r["ext"])
        if im is not None:
            pairs.append((k, r, im))
    n_par = len(pairs)
    torch_sp, torch_gt = [], []
    with torch.no_grad():
        for _, _, im in pairs:
            x = torch.from_numpy((im.astype(np.float32) / 255.0)[None])
            torch_sp.append(snet(x).numpy()[0]); torch_gt.append(gnet(x).numpy()[0])

    def run_parity(path, refs):
        lite = Lite(path)
        agree = 0; max_diff = 0.0; lat = []; outs = []
        for (k, r, im), ref in zip(pairs, refs):
            x = (im.astype(np.float32) / 255.0)[None]
            t0 = time.time(); o = lite(x)[0]; lat.append((time.time() - t0) * 1000)
            outs.append(o)
            agree += int(ref.argmax() == o.argmax())
            max_diff = max(max_diff, float(np.abs(ref - o).max()))
        return {"top1_agreement": agree / max(1, len(pairs)), "max_abs_prob_diff": max_diff,
                "median_ms_ci_cpu": float(np.median(lat)) if lat else None}, outs

    variants = {}
    chosen = {}
    for tag, q, f32, refs in (("species", sp_path, f32_sp, torch_sp), ("gate", gt_path, f32_gt, torch_gt)):
        res_q, outs_q = run_parity(q, refs) if os.path.exists(q) and q != f32 else (None, None)
        variants[tag] = {"int8": res_q}
        if res_q is not None and res_q["top1_agreement"] >= 0.97:
            chosen[tag] = (q, "int8", outs_q, res_q)
            continue
        if not os.path.exists(f32):
            raise SystemExit(f"{tag}: quantized model failed parity and no float32 model exists")
        res_f, outs_f = run_parity(f32, refs)
        variants[tag]["float32"] = res_f
        print(f"{tag}: int8 parity {res_q} -> falling back to float32 {res_f}", flush=True)
        if res_f["top1_agreement"] < 0.97:
            report["tflite_parity"] = {"images": n_par, "variants": variants}
            raise SystemExit(f"TFLite parity check failed for {tag} (float32 too): {variants[tag]}")
        os.replace(f32, q)  # ship the float32 file under the same name
        chosen[tag] = (q, "float32", outs_f, res_f)
    report["export_precision"] = {t: chosen[t][1] for t in chosen}
    prec = report["export_precision"]
    quant = "; ".join(f"{t}: " + ("dynamic-range int8 weights, float32 activations" if prec[t] == "int8" else "float32") for t in ("species", "gate"))
    pl_all, gl_all = chosen["species"][2], chosen["gate"][2]
    correct_lite = correct_torch = n_tgt = 0
    for (k, r, im), pt, pl in zip(pairs, torch_sp, pl_all):
        if r["role"] == "target":
            n_tgt += 1
            correct_lite += int(pl[:n].argmax() == y[k])
            correct_torch += int(pt[:n].argmax() == y[k])
    parity = {
        "images": n_par, "species_top1_agreement": chosen["species"][3]["top1_agreement"],
        "gate_top1_agreement": chosen["gate"][3]["top1_agreement"],
        "max_abs_prob_diff": chosen["species"][3]["max_abs_prob_diff"],
        "gate_max_abs_prob_diff": chosen["gate"][3]["max_abs_prob_diff"],
        "target_images": n_tgt,
        "tflite_top1": correct_lite / max(1, n_tgt), "torch_top1_same_images": correct_torch / max(1, n_tgt),
        "tflite_ms_median_ci_cpu": chosen["species"][3]["median_ms_ci_cpu"],
        "variants": variants,
    }
    report["tflite_parity"] = parity
    print("parity", parity, flush=True)
    if n_par < 100 or parity["species_top1_agreement"] < 0.97 or parity["gate_top1_agreement"] < 0.97:
        raise SystemExit("TFLite parity check failed")

    # ---- device acceptance set: held-out-observer test photos, checksummed now so the emulator test is locked
    dev_rows = []
    rng2 = np.random.default_rng(23)
    forced = {int(c["class_index"]) for c in classes if c["forced"] == "1"}
    test_target = [k for k in te_idx if role[k] == "target"]
    by_cls = collections.defaultdict(list)
    for k in test_target:
        by_cls[int(y[k])].append(k)
    chosen = [rng2.choice(v) for c, v in sorted(by_cls.items()) if c in forced]
    others = [c for c in sorted(by_cls) if c not in forced]
    rng2.shuffle(others)
    chosen += [rng2.choice(by_cls[c]) for c in others[: max(0, 60 - len(chosen))]]
    for r in ("unsupported", "nonplant"):
        pool = [k for k in te_idx if role[k] == r]
        chosen += list(rng2.choice(pool, size=min(15, len(pool)), replace=False)) if pool else []
    for k in chosen:
        r = images[idx[k]]
        url = embed_shard.URL.format(pid=r["photo_id"], ext=r["ext"] or "jpg")
        try:
            import urllib.request as ur
            with ur.urlopen(url, timeout=30) as resp:
                raw = resp.read()
        except Exception:  # noqa: BLE001
            continue
        truth = classes[int(y[k])]["name"] if r["role"] == "target" else r["taxon_id"]
        dev_rows.append({"case_id": r["photo_id"], "truth": truth, "stratum": r["role"], "photo_id": r["photo_id"],
                         "ext": r["ext"] or "jpg", "license": r["license"], "sha256": hashlib.sha256(raw).hexdigest(),
                         "lat": r.get("lat", ""), "lon": r.get("lon", "")})
    with open(os.path.join(a.out, "device_test.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(dev_rows[0].keys()))
        w.writeheader()
        w.writerows(dev_rows)
    report["device_test_set"] = dict(collections.Counter(d["stratum"] for d in dev_rows))

    # ---- bundle
    label_version = "na-" + hashlib.sha256("|".join(c["taxon_id"] for c in classes).encode()).hexdigest()[:12]
    lab_path = os.path.join(a.out, "labels.tsv")
    with open(lab_path, "w", newline="\n") as f:
        f.write(f"#plant-recon-labelmap format=1 version={label_version}\n")
        for c in classes:
            f.write(f"{c['class_index']}\t{c['name']}\ttaxon:{slug(c['name'], c['taxon_id'])}\n")
        f.write(f"{n}\tunsupported plant or fungus\tunsupported\n")
        f.write(f"{n + 1}\tnot a plant (animals)\tnonplant:animals and other non-plant subjects\n")
    evidence = (f"Validation precision target met: {bool(th.get('targetMetOnValidation', False))}; "
                f"validation split {int(va.sum())} images; held-out test split {int(te.sum())} images: "
                f"species precision {app_test['species_precision']:.3f}, coverage {app_test['species_coverage']:.3f}. "
                f"Production eligible: {eligibility['eligible']}. See eval_report.json")
    props = {
        "model.id": "plant-recon-na", "model.version": a.version, "model.file": "species.tflite",
        "model.sha256": sha256(sp_path), "labels.file": "labels.tsv", "labels.version": label_version,
        "labels.sha256": sha256(lab_path), "runtime": "litert", "input.width": embed_shard.SIZE,
        "input.height": embed_shard.SIZE, "input.scaling": "ZERO_TO_ONE", "input.cropFraction": "1.0",
        "output.activation": "PROBABILITIES", "quantization": quant,
        "license": "Genesis Entertainment model; official Meta DINOv2 ViT-S/14 checkpoint at 7764ea0f912e53c92e82eb78a2a1631e92725fc8 (Apache-2.0; LVD-142M pretraining-data rights review pending); trained on CC0/CC-BY iNaturalist photos (attribution.csv)",
        "provenance": f"iNaturalist Open Dataset research-grade North American observations; backbone sha256 {infos[0]['species_weights_sha256']}",
        "db.minSchemaVersion": 1, "synthetic": "false", "threshold.evidence": evidence,
        "production.eligible": str(eligibility["eligible"]).lower(),
        "production.license_reviewed": str(a.license_reviewed).lower(),
        "production.reasons": " | ".join(eligibility["reasons"]) if eligibility["reasons"] else "All release gates passed",
        **{f"threshold.{k}": f"{v:.2f}" if isinstance(v, float) else v for k, v in th.items() if k != "targetMetOnValidation"},
        "gate.file": "gate.tflite", "gate.sha256": sha256(gt_path), "gate.width": embed_shard.SIZE,
        "gate.height": embed_shard.SIZE, "gate.scaling": "ZERO_TO_ONE", "gate.activation": "PROBABILITIES",
        "gate.minimum": f"{gate_th['minimum']:.2f}", "gate.margin": f"{gate_th['margin']:.2f}",
        "gate.license": "Genesis Entertainment model; MobileNetV3-Small weights Apache-2.0 (timm); ImageNet-1k pretraining data terms require review; trained on CC0/CC-BY iNaturalist photos",
        "gate.evidence": f"Minimum chosen so >=98% of validation plant/fungus photos pass with the correct kingdom; val accuracy {gate_val:.3f}",
    }
    if presence and geo_eps is not None and geo_eps < 1.0:
        geo_path = os.path.join(a.out, "geo_prior.bin")
        write_geo(geo_path, presence, geo_eps)
        props.update({"geo.file": "geo_prior.bin", "geo.sha256": sha256(geo_path), "geo.cellDegrees": f"{CELL_DEG}",
                      "geo.epsilon": f"{geo_eps}", "geo.evidence": f"Presence map from research-grade NA observations with CC0/CC-BY photo evidence (>=2 in 3x3 neighbourhood); epsilon chosen on validation; test top-1 {report['geo_prior']['test_species_top1_with_location']:.3f} with location"})
    with open(os.path.join(a.out, "model.properties"), "w", newline="\n") as f:
        for k, v in props.items():
            f.write(f"{k}={v}\n")
    with open(os.path.join(a.out, "classes.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(list(classes[0].keys()) + ["slug"])
        for c in classes:
            w.writerow(list(c.values()) + [slug(c["name"], c["taxon_id"])])
    for name in ("species_f32.tflite", "gate_f32.tflite"):
        p = os.path.join(a.out, name)
        if os.path.exists(p):
            os.remove(p)
    report["export_variant"] = dict(EXPORT_VARIANT)
    report["artifacts"] = {f: {"bytes": os.path.getsize(os.path.join(a.out, f)), "sha256": sha256(os.path.join(a.out, f))}
                           for f in ("species.tflite", "gate.tflite", "labels.tsv", "model.properties", "geo_prior.bin")
                           if os.path.exists(os.path.join(a.out, f))}
    try:
        import importlib.metadata as md
        report["toolchain"] = {p: md.version(p) for p in ("torch", "timm", "litert-torch", "ai-edge-litert", "ai-edge-quantizer")
                               if _has(md, p)}
    except Exception:  # noqa: BLE001
        pass
    json.dump(report, open(os.path.join(a.out, "eval_report.json"), "w"), indent=2, default=str)
    print("ARTIFACTS", json.dumps(report["artifacts"]), flush=True)


def _has(md, p):
    try:
        md.version(p)
        return True
    except Exception:  # noqa: BLE001
        return False


if __name__ == "__main__":
    main()
