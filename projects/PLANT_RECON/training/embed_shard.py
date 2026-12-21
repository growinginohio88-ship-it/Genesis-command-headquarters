#!/usr/bin/env python3
"""Download one deterministic shard of manifest images and compute frozen-backbone embeddings.

Two independent backbones:
  * species: official Meta DINOv2 ViT-S/14 checkpoint (Apache-2.0) at 224x224 -> concat(CLS, mean patch) = 768-d
  * gate:    timm MobileNetV3-Small at 224x224 -> 1024-d pre-logits (ImageNet data terms remain under review)
Preprocessing matches the Android engine: centre square crop of the short side, then an
anti-aliased bilinear resize to 224, RGB scaled to 0..1, ImageNet mean/std inside the model.

Outputs: <out>/shard_<k>.npz with species (float16), gate (float16), and row indices into images.csv,
plus <out>/shard_<k>.json (counts, failures, throughput, backbone weight SHA-256s).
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
from PIL import Image

URL = "https://inaturalist-open-data.s3.amazonaws.com/photos/{pid}/medium.{ext}"
DINOV2_REPO = "facebookresearch/dinov2"
DINOV2_REF = "7764ea0f912e53c92e82eb78a2a1631e92725fc8"
SPECIES_BACKBONE = f"{DINOV2_REPO}@{DINOV2_REF}:dinov2_vits14"
SPECIES_CHECKPOINT_URL = "https://dl.fbaipublicfiles.com/dinov2/dinov2_vits14/dinov2_vits14_pretrain.pth"
SPECIES_CHECKPOINT = os.path.basename(SPECIES_CHECKPOINT_URL)
GATE_BACKBONE = "mobilenetv3_small_100.lamb_in1k"
SIZE = 224
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def shard_of(photo_id, shards):
    return int.from_bytes(hashlib.sha256(f"shard-v1:{photo_id}".encode()).digest()[:8], "big") % shards


def decode(data):
    im = Image.open(io.BytesIO(data))
    im.draft("RGB", (SIZE * 2, SIZE * 2))
    return im.convert("RGB")


def centre(im):
    """Same geometry as the app: centre square crop of the short side, anti-aliased resize."""
    w, h = im.size
    s = min(w, h)
    left, top = (w - s) // 2, (h - s) // 2
    return np.asarray(im.crop((left, top, left + s, top + s)).resize((SIZE, SIZE), Image.BILINEAR), dtype=np.uint8)


def augmented(im, pid):
    """Second training view: deterministic random crop (60-100% of the short side) + horizontal flip."""
    rng = np.random.default_rng(int(hashlib.sha256(f"aug-v1:{pid}".encode()).hexdigest()[:8], 16))
    w, h = im.size
    s = int(min(w, h) * rng.uniform(0.6, 1.0))
    left = int(rng.uniform(0, w - s + 1))
    top = int(rng.uniform(0, h - s + 1))
    crop = im.crop((left, top, left + s, top + s)).transpose(Image.FLIP_LEFT_RIGHT)
    return np.asarray(crop.resize((SIZE, SIZE), Image.BILINEAR), dtype=np.uint8)


def preprocess(data):
    return centre(decode(data))


def fetch_views(pid, ext, want_aug):
    url = URL.format(pid=pid, ext=ext or "jpg")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                im = decode(r.read())
            return centre(im), (augmented(im, pid) if want_aug else None)
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) in (403, 404):
                return None, None
            time.sleep(1.5 * (attempt + 1))
    return None, None


def fetch(pid, ext):
    url = URL.format(pid=pid, ext=ext or "jpg")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return preprocess(r.read())
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) in (403, 404):
                return None
            time.sleep(1.5 * (attempt + 1))
    return None


def weights_sha(repo):
    from huggingface_hub import hf_hub_download
    path = hf_hub_download(repo_id=f"timm/{repo}", filename="model.safetensors")
    return path, hashlib.sha256(open(path, "rb").read()).hexdigest()


def build_models():
    import timm
    import torch
    torch.set_num_threads(os.cpu_count() or 4)

    # Use Meta's official DINOv2 checkpoint directly. The timm mirror carries conflicting
    # non-commercial metadata, so it is deliberately not used for the commercial candidate.
    species = torch.hub.load(f"{DINOV2_REPO}:{DINOV2_REF}", "dinov2_vits14", pretrained=True).eval()
    sp_path = os.path.join(torch.hub.get_dir(), "checkpoints", SPECIES_CHECKPOINT)
    if not os.path.isfile(sp_path):
        raise RuntimeError(f"Official DINOv2 checkpoint was not cached at {sp_path}")
    sp_sha = hashlib.sha256(open(sp_path, "rb").read()).hexdigest()

    gt_path, gt_sha = weights_sha(GATE_BACKBONE)
    gate = timm.create_model(GATE_BACKBONE, pretrained=True, num_classes=0,
                             pretrained_cfg_overlay=dict(file=gt_path)).eval()
    return species, gate, {"species_backbone": SPECIES_BACKBONE, "species_weights_sha256": sp_sha,
                           "gate_backbone": GATE_BACKBONE, "gate_weights_sha256": gt_sha}


def species_features(model, x):
    features = model.forward_features(x)  # official DINOv2 returns normalized CLS and patch tokens
    if not isinstance(features, dict) or "x_norm_clstoken" not in features or "x_norm_patchtokens" not in features:
        raise RuntimeError("Unexpected official DINOv2 feature output")
    torch = __import__("torch")
    return torch.cat([features["x_norm_clstoken"], features["x_norm_patchtokens"].mean(1)], dim=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--shard", type=int, required=True)
    ap.add_argument("--shards", type=int, required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--batch", type=int, default=64)
    ap.add_argument("--workers", type=int, default=48)
    ap.add_argument("--limit", type=int, default=0, help="debug: max rows")
    a = ap.parse_args()
    import torch
    os.makedirs(a.out, exist_ok=True)
    rows = []
    with open(a.images) as f:
        for i, r in enumerate(csv.DictReader(f)):
            if shard_of(r["photo_id"], a.shards) == a.shard:
                rows.append((i, r["photo_id"], r["ext"], r.get("split") == "train"))
    if a.limit:
        rows = rows[: a.limit]
    print(f"shard {a.shard}/{a.shards}: {len(rows)} images", flush=True)
    species, gate, info = build_models()
    mean = torch.tensor(MEAN).view(1, 3, 1, 1)
    std = torch.tensor(STD).view(1, 3, 1, 1)
    out_idx, out_sp, out_gt = [], [], []
    aug_idx, aug_sp, aug_gt = [], [], []
    failed = 0
    t0 = time.time()
    done = 0
    with cf.ThreadPoolExecutor(a.workers) as pool:
        for start in range(0, len(rows), a.batch * 8):
            chunk = rows[start: start + a.batch * 8]
            views = list(pool.map(lambda r: fetch_views(r[1], r[2], r[3]), chunk))
            ok = [(r[0], v[0]) for r, v in zip(chunk, views) if v[0] is not None]
            aug = [(r[0], v[1]) for r, v in zip(chunk, views) if v[1] is not None]
            failed += len(chunk) - len(ok)
            for items, d_idx, d_sp, d_gt in ((ok, out_idx, out_sp, out_gt), (aug, aug_idx, aug_sp, aug_gt)):
                for b in range(0, len(items), a.batch):
                    part = items[b: b + a.batch]
                    arr = np.stack([im for _, im in part]).astype(np.float32) / 255.0
                    x = (torch.from_numpy(arr).permute(0, 3, 1, 2) - mean) / std
                    with torch.inference_mode():
                        d_sp.append(species_features(species, x).numpy().astype(np.float16))
                        d_gt.append(gate(x).numpy().astype(np.float16))
                    d_idx.extend(i for i, _ in part)
            done += len(chunk)
            rate = done / max(1e-6, time.time() - t0)
            print(f"  {done}/{len(rows)} images, {failed} failed, {rate:.1f} img/s", flush=True)
    sp = np.concatenate(out_sp) if out_sp else np.zeros((0, 768), np.float16)
    gt = np.concatenate(out_gt) if out_gt else np.zeros((0, 1024), np.float16)
    asp = np.concatenate(aug_sp) if aug_sp else np.zeros((0, sp.shape[1]), np.float16)
    agt = np.concatenate(aug_gt) if aug_gt else np.zeros((0, gt.shape[1]), np.float16)
    np.savez(os.path.join(a.out, f"shard_{a.shard:03d}.npz"), idx=np.array(out_idx, np.int64), species=sp, gate=gt,
             aug_idx=np.array(aug_idx, np.int64), aug_species=asp, aug_gate=agt)
    info.update(shard=a.shard, shards=a.shards, assigned=len(rows), embedded=len(out_idx), augmented=len(aug_idx), failed=failed,
                seconds=round(time.time() - t0, 1), species_dim=int(sp.shape[1]), gate_dim=int(gt.shape[1]))
    json.dump(info, open(os.path.join(a.out, f"shard_{a.shard:03d}.json"), "w"), indent=2)
    print(json.dumps(info))
    if len(rows) and failed > 0.2 * len(rows):
        raise SystemExit("more than 20% of downloads failed")


if __name__ == "__main__":
    main()
