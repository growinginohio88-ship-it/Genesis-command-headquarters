#!/usr/bin/env python3
"""PR-027 research: extra inference views of validation photos on the pinned DINOv2 backbone.

Asks whether the phone can answer better by looking at more detail, with no new weights:
  wide336  the same centre square at 336 px instead of 224
  zoom224  the middle 65% of that square at 224 px
"""
import argparse
import concurrent.futures as cf
import csv
import io
import json
import os
import urllib.request

import numpy as np
import torch
from PIL import Image

import embed_shard as es


def views(im):
    w, h = im.size; s = min(w, h); z = int(s * .65)

    def crop(side, size):
        left, top = (w - side) // 2, (h - side) // 2
        return np.asarray(im.crop((left, top, left + side, top + side)).resize((size, size), Image.BILINEAR), np.uint8)
    return {"wide336": crop(s, 336), "zoom224": crop(z, 224)}


def fetch(row):
    for _ in range(4):
        try:
            with urllib.request.urlopen(es.URL.format(pid=row[1], ext=row[2] or "jpg"), timeout=30) as r:
                return views(Image.open(io.BytesIO(r.read())).convert("RGB"))
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) in (403, 404):
                return None
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True); ap.add_argument("--shard", type=int, required=True)
    ap.add_argument("--shards", type=int, required=True); ap.add_argument("--out", required=True)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); torch.set_num_threads(os.cpu_count() or 4)
    with open(a.images) as f:
        rows = [(i, r["photo_id"], r["ext"]) for i, r in enumerate(csv.DictReader(f))
                if r["split"] == "val" and es.shard_of(r["photo_id"], a.shards) == a.shard]
    model = torch.hub.load(f"{es.DINOV2_REPO}:{es.DINOV2_REF}", "dinov2_vits14", pretrained=True,
                           skip_validation=True).eval()  # pinned commit; the check only spends GitHub API quota
    path = os.path.join(torch.hub.get_dir(), "checkpoints", es.SPECIES_CHECKPOINT)
    import hashlib
    sha = hashlib.sha256(open(path, "rb").read()).hexdigest()
    if sha != "b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9":
        raise SystemExit("unexpected DINOv2 weights")
    mean, std = (torch.tensor(v).view(1, 3, 1, 1) for v in (es.MEAN, es.STD))
    idx, out = [], {"wide336": [], "zoom224": []}
    with cf.ThreadPoolExecutor(32) as pool:
        for b in range(0, len(rows), 64):
            part = rows[b:b + 64]; got = [(r[0], v) for r, v in zip(part, pool.map(fetch, part)) if v]
            if not got:
                continue
            idx += [i for i, _ in got]
            for k in out:
                x = torch.from_numpy(np.stack([v[k] for _, v in got])).permute(0, 3, 1, 2).float() / 255
                with torch.inference_mode():
                    out[k].append(es.species_features(model, (x - mean) / std).numpy().astype(np.float16))
            if b % 640 == 0:
                print(f"{len(idx)}/{len(rows)}", flush=True)
    np.savez(os.path.join(a.out, f"views_{a.shard:03d}.npz"), idx=np.array(idx), **{k: np.concatenate(v) for k, v in out.items()})
    json.dump({"weights_sha256": sha, "assigned": len(rows), "embedded": len(idx)}, open(os.path.join(a.out, f"views_{a.shard:03d}.json"), "w"))
    if len(idx) < .97 * len(rows):
        raise SystemExit("too many failed downloads")


if __name__ == "__main__":
    main()
