#!/usr/bin/env python3
"""PR-027 research: DINOv2 embeddings of the centre square at 336 px, for one shard of one or more photo lists.

Same geometry, pinned weights and output layout as the wide336 view in embed_views.py. Rows are keyed by
photo_id, not by position, so lists can be combined. Photos are read into memory only and never stored.
"""
import argparse
import concurrent.futures as cf
import csv
import hashlib
import io
import json
import os
import time
import urllib.request

import numpy as np
import torch
from PIL import Image

import embed_shard as es

WEIGHTS = "b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9"


def fetch(row):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(es.URL.format(pid=row[0], ext=row[1] or "jpg"), timeout=30) as r:
                im = Image.open(io.BytesIO(r.read())).convert("RGB")
            w, h = im.size; s = min(w, h); left, top = (w - s) // 2, (h - s) // 2
            return np.asarray(im.crop((left, top, left + s, top + s)).resize((336, 336), Image.BILINEAR), np.uint8)
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) in (403, 404):
                return None
            time.sleep(1.5 * (attempt + 1))
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", nargs="+", required=True); ap.add_argument("--shard", type=int, required=True)
    ap.add_argument("--shards", type=int, required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); torch.set_num_threads(os.cpu_count() or 4)
    rows = {}
    for path in a.images:
        with open(path) as f:
            rows.update((r["photo_id"], (r["photo_id"], r["ext"])) for r in csv.DictReader(f)
                        if es.shard_of(r["photo_id"], a.shards) == a.shard)
    rows = list(rows.values())[:a.limit or None]
    model = torch.hub.load(f"{es.DINOV2_REPO}:{es.DINOV2_REF}", "dinov2_vits14", pretrained=True, skip_validation=True).eval()
    with open(os.path.join(torch.hub.get_dir(), "checkpoints", es.SPECIES_CHECKPOINT), "rb") as f:
        if hashlib.sha256(f.read()).hexdigest() != WEIGHTS:
            raise SystemExit("unexpected DINOv2 weights")
    mean, std = (torch.tensor(v).view(1, 3, 1, 1) for v in (es.MEAN, es.STD)); ids, out = [], []; start = time.time()
    with cf.ThreadPoolExecutor(32) as pool:
        ahead = None                                  # download the next batch while this one is computed
        for b in range(0, len(rows), 64):
            now = ahead or [pool.submit(fetch, r) for r in rows[b:b + 64]]
            ahead = [pool.submit(fetch, r) for r in rows[b + 64:b + 128]]
            got = [(r[0], x) for r, x in zip(rows[b:b + 64], (n.result() for n in now)) if x is not None]
            if not got:
                continue
            x = torch.from_numpy(np.stack([v for _, v in got])).permute(0, 3, 1, 2).float() / 255
            with torch.inference_mode():
                out.append(es.species_features(model, (x - mean) / std).numpy().astype(np.float16))
            ids += [int(i) for i, _ in got]
            if b % 1280 == 0:
                print(f"{len(ids)}/{len(rows)}  {len(ids) / (time.time() - start):.1f}/s", flush=True)
    np.savez(os.path.join(a.out, f"e336_{a.shard:03d}.npz"), photo_id=np.array(ids, np.int64), emb=np.concatenate(out))
    info = {"weights_sha256": WEIGHTS, "size": 336, "assigned": len(rows), "embedded": len(ids), "seconds": round(time.time() - start)}
    json.dump(info, open(os.path.join(a.out, f"e336_{a.shard:03d}.json"), "w")); print(info)
    if len(ids) < .97 * len(rows):
        raise SystemExit("too many failed downloads")


if __name__ == "__main__":
    main()
