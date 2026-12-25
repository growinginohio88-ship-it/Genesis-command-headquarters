#!/usr/bin/env python3
"""Export a research-only shared species+embedding graph from existing trained heads.

Does not retrain the species head. Photographs are downloaded only for parity and
are not written into the repository. shipping_allowed remains false.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import numpy as np
import torch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import embed_shard  # noqa: E402
import export_shared_guard  # noqa: E402
import train_model  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--shards", required=True)
    ap.add_argument("--checkpoint", required=True)
    ap.add_argument("--bundle", required=True)
    ap.add_argument("--guard-dir", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--parity-images", type=int, default=120)
    ap.add_argument("--version", default="1.0.1-recovery")
    a = ap.parse_args()

    classes, images, idx, X, G, infos, _ = train_model.load(a.manifest, a.shards, include_aug=False)
    n = len(classes)
    y, kingdom, split, role, _ = train_model.labels_for(classes, images, idx)
    state = torch.load(os.path.join(a.checkpoint, "heads.pt"), map_location="cpu", weights_only=True)
    if state.get("version") != a.version:
        raise SystemExit("checkpoint version mismatch")
    head = train_model.Head(X.shape[1], n + 2, np.zeros(X.shape[1], np.float32), np.ones(X.shape[1], np.float32))
    head.load_state_dict(state["species"])
    head.eval()
    del X, G

    sp_bb, _, export_backbones = embed_shard.build_models()
    if export_backbones["species_weights_sha256"] != infos[0]["species_weights_sha256"]:
        raise SystemExit("backbone mismatch")
    snet = train_model.SpeciesNet(sp_bb, head).eval()
    primary = Path(a.bundle) / "species.tflite"
    if not primary.is_file():
        hits = list(Path(a.bundle).rglob("species.tflite"))
        if not hits:
            raise SystemExit("species.tflite missing")
        primary = hits[0]

    te_idx = np.flatnonzero(split == "test")
    rng = np.random.default_rng(11)
    pick = rng.choice(te_idx, size=min(max(a.parity_images, 100), len(te_idx)), replace=False)
    pairs = []
    for k in pick:
        r = images[idx[k]]
        im = embed_shard.fetch(r["photo_id"], r["ext"])
        if im is not None:
            pairs.append((k, r, im))
    if len(pairs) < 100:
        raise SystemExit(f"shared export needs 100 held-out photos; downloaded {len(pairs)}")

    def converter(model, path, tag):
        train_model.to_tflite(model, path, tag)

    def quantizer(src, dst):
        train_model.quantize_int8(src, dst)

    def lite_factory(path):
        return train_model.Lite(path)

    export_shared_guard.export_research(
        snet, pairs, str(primary), infos[0]["species_weights_sha256"],
        a.guard_dir, a.out, converter, quantizer, lite_factory,
    )


if __name__ == "__main__":
    main()
