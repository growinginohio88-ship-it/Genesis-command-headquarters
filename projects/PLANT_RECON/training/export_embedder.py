#!/usr/bin/env python3
"""Convert the pinned DINOv2 ViT-S/14 to a 336 px photo embedder for the phone (LiteRT) and prove it is faithful.

Input NHWC float RGB in 0..1, output [1, 768] (class token + mean patch token), the same features embed_336.py wrote.
Weights are stored as int8 with float arithmetic (dynamic range), so no calibration photos are needed.
`embed` then runs the converted file on real validation photos; everyday_336.py's thresholds are checked on those.
"""
import argparse
import concurrent.futures as cf
import csv
import hashlib
import json
import os
import time

import numpy as np
import torch
import torch.nn as nn

import embed_336
import embed_shard as es
import train_model as tm


class Embedder(nn.Module):
    def __init__(self, backbone):
        super().__init__()
        self.backbone = backbone
        self.register_buffer("m", torch.tensor(es.MEAN).view(1, 3, 1, 1)); self.register_buffer("s", torch.tensor(es.STD).view(1, 3, 1, 1))

    def forward(self, x):
        return es.species_features(self.backbone, (x.permute(0, 3, 1, 2) - self.m) / self.s)


def freeze_positions(model, size):
    """Positional embeddings for one input size, computed once, so the converter never sees the resampling."""
    with torch.no_grad():
        side = size // 14; probe = torch.zeros(1, 1 + side * side, model.embed_dim); fixed = model.interpolate_pos_encoding(probe, size, size).clone()
    model.interpolate_pos_encoding = lambda x, w, h: fixed.to(x.dtype)
    return model


def export(out):
    os.makedirs(out, exist_ok=True)
    model = torch.hub.load(f"{es.DINOV2_REPO}:{es.DINOV2_REF}", "dinov2_vits14", pretrained=True, skip_validation=True).eval()
    with open(os.path.join(torch.hub.get_dir(), "checkpoints", es.SPECIES_CHECKPOINT), "rb") as f:
        if hashlib.sha256(f.read()).hexdigest() != embed_336.WEIGHTS:
            raise SystemExit("unexpected DINOv2 weights")
    x = torch.rand(1, 336, 336, 3)
    with torch.no_grad():
        before = Embedder(model)(x); net = Embedder(freeze_positions(model, 336)).eval(); after = net(x)
    assert torch.allclose(before, after, atol=1e-4), "fixed positions changed the features"
    es.SIZE = tm.embed_shard.SIZE = 336; full = os.path.join(out, "embedder_f32.tflite"); small = os.path.join(out, "embedder.tflite")
    variant = tm.to_tflite(net, full, "embedder"); tm.quantize_int8(full, small)
    lite = tm.Lite(full)(x.numpy())[0]; error = float(np.abs(lite - after.numpy()[0]).max()); print("converted, largest difference", error, flush=True)
    assert error < .02
    os.remove(full); size = os.path.getsize(small)
    info = {"file": "embedder.tflite", "bytes": size, "sha256": hashlib.sha256(open(small, "rb").read()).hexdigest(), "weights_sha256": embed_336.WEIGHTS, "variant": variant, "input": 336}
    json.dump(info, open(os.path.join(out, "embedder.json"), "w"), indent=1); print(info)
    assert size < 30_000_000


def embed(model, images, out, shard, shards, limit):
    """Validation photos only: the converted network's features, to be scored against the original's."""
    rows = [(r["photo_id"], r["ext"]) for p in images for r in csv.DictReader(open(p)) if r["split"] == "val"]
    rows = sorted(set(rows), key=lambda r: hashlib.sha256(r[0].encode()).digest())[:limit][shard::shards]; lite = tm.Lite(model); ids, emb, took = [], [], []
    with cf.ThreadPoolExecutor(16) as pool:
        for b in range(0, len(rows), 64):
            for r, x in zip(rows[b:b + 64], pool.map(embed_336.fetch, rows[b:b + 64])):
                if x is not None:
                    t = time.time(); emb.append(lite(x[None].astype(np.float32) / 255)[0].astype(np.float16)); took.append(time.time() - t); ids.append(int(r[0]))
            print(f"{len(ids)}/{len(rows)} {np.median(took):.3f}s each", flush=True)
    os.makedirs(out, exist_ok=True); np.savez(os.path.join(out, f"phone_{shard}.npz"), photo_id=np.array(ids, np.int64), emb=np.stack(emb))
    assert len(ids) > .95 * len(rows)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("mode", choices=["export", "embed"]); ap.add_argument("--out", required=True)
    ap.add_argument("--model"); ap.add_argument("--images", nargs="+"); ap.add_argument("--shard", type=int, default=0); ap.add_argument("--shards", type=int, default=1)
    ap.add_argument("--limit", type=int, default=12000); a = ap.parse_args()
    export(a.out) if a.mode == "export" else embed(a.model, a.images, a.out, a.shard, a.shards, a.limit)
