#!/usr/bin/env python3
"""Original screen negatives and train-only botanical augmentation.
Research data: synthetic-screen metrics are not real-screen accuracy.
No raw photographs are saved. Original licenses/credits are preserved.
"""
import argparse, collections, csv, hashlib, io, json, os, random, urllib.request
from pathlib import Path
import numpy as np
import torch
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
import embed_336 as e
import embed_shard as es
import everyday_answer as ea

VERSION = "pr-round-20261231-v1"
FIELDS = "photo_id taxon_id observer_id split role lat lon month license stratum source_photo_id source image_sha256 template_group".split()
TYPES = ("terminal", "desktop", "spreadsheet", "keyboard", "green_geometry", "text_page")

def digest(value):
    return hashlib.sha256(value).hexdigest()

def screen(group, variant):
    """All variants of one layout share a split; held-out groups use fresh layouts."""
    r = random.Random(100000 + group)
    kind = TYPES[group % len(TYPES)]
    bg = tuple(r.randrange(12, 70) for _ in range(3))
    im = Image.new("RGB", (480, 400), bg)
    d = ImageDraw.Draw(im)
    x0, y0 = r.randint(10, 40), r.randint(5, 25)
    x1, y1 = r.randint(400, 469), r.randint(320, 379)
    d.rectangle((x0, y0, x1, y1), fill=(4, 5, 7))
    panel = (x0 + 8, y0 + 8, x1 - 8, y1 - 18)
    if kind in ("text_page", "spreadsheet"):
        d.rectangle(panel, fill=(225, 232, 225))
    else:
        d.rectangle(panel, fill=tuple(r.randrange(5, 50) for _ in range(3)))
    if kind == "desktop":
        for j in range(20):
            x, y = r.randint(x0 + 12, x1 - 36), r.randint(y0 + 14, y1 - 40)
            d.rectangle((x, y, x + 22, y + 20), fill=tuple(r.randrange(30, 230) for _ in range(3)))
        d.rectangle((x0 + 8, y1 - 30, x1 - 8, y1 - 18), fill=(90, 90, 95))
    elif kind == "keyboard":
        for y in range(y0 + 15, y1 - 30, 24):
            for x in range(x0 + 15, x1 - 30, 27):
                d.rounded_rectangle((x, y, x + 22, y + 18), radius=3, fill=(100, 100, 105), outline=(190, 190, 190))
    elif kind == "spreadsheet":
        for x in range(x0 + 10, x1 - 10, 32):
            d.line((x, y0 + 10, x, y1 - 25), fill=(70, 90, 70))
        for y in range(y0 + 10, y1 - 20, 17):
            d.line((x0 + 10, y, x1 - 10, y), fill=(90, 100, 90))
    elif kind == "green_geometry":
        # Manmade green shapes, never leaves or other botanical drawings.
        for j in range(55):
            x, y = r.randint(x0 + 10, x1 - 35), r.randint(y0 + 10, y1 - 40)
            d.rectangle((x, y, x + r.randint(5, 28), y + r.randint(4, 23)), fill=(r.randrange(30), r.randrange(80, 255), r.randrange(50)))
    else:
        for y in range(y0 + 18, y1 - 30, r.randint(12, 20)):
            text = "".join(r.choice("abcdefghjkmnpqrstuvwxyz0123456789<>:;=() ") for _ in range(56))
            d.text((x0 + 15, y), text, fill=(40, 240, 75) if kind == "terminal" else (30, 30, 35))
    v = random.Random(900000 + group * 10 + variant)
    im = im.rotate(v.uniform(-14, 14), resample=Image.Resampling.BILINEAR)
    im = ImageEnhance.Brightness(im).enhance(v.uniform(.45, 1.5))
    im = im.filter(ImageFilter.GaussianBlur(v.uniform(0, 1.6)))
    # Centre-square geometry matches the existing Android embedder.
    im = im.crop((40, 0, 440, 400)).resize((336, 336), Image.Resampling.BILINEAR)
    return np.asarray(im, np.uint8), kind

def synthetic_rows(groups=300, variants=4):
    rows, images = [], []
    for group in range(groups):
        split = "val" if group % 5 == 0 else "train"
        for variant in range(variants):
            image, kind = screen(group, variant)
            rows.append(dict(photo_id=str(-1000000 - group * 10 - variant), taxon_id="nonplant",
                observer_id=f"genesis-synthetic-layout-{group}", split=split, role="nonplant",
                lat="", lon="", month="0", license="genesis-original", stratum="synthetic_" + kind,
                source_photo_id="", source=VERSION, image_sha256=digest(image.tobytes()), template_group=str(group)))
            images.append(image)
    return rows, images

def botanical_rows(manifest, focus, cap):
    rows, seen = [], set()
    for folder, images, credits in ((manifest, "images.csv", "attribution.csv"), (focus, "focus_images.csv", "focus_attribution.csv")):
        attribution = {r["photo_id"]: r for r in ea.read_csv(os.path.join(folder, credits))}
        for r in ea.read_csv(os.path.join(folder, images)):
            if r["split"] != "train" or r["role"] in ("nonplant", "unsupported") or r["photo_id"] in seen:
                continue
            if r["license"].lower() not in ("cc-by", "cc0"):
                continue
            c = attribution.get(r["photo_id"], {})
            if not c.get("observer_login") or c.get("license", "").lower().replace("_", "-") != r["license"].lower():
                raise ValueError("missing or mismatched original attribution")
            seen.add(r["photo_id"])
            rows.append({**r, "taxon_id": r.get("taxon_id") or r["label"], "photographer": c["observer_login"]})
    # Stratified round robin across species/month: avoid spending every slot on a few common summer plants.
    buckets = collections.defaultdict(list)
    for r in sorted(rows, key=lambda r: digest((VERSION + r["photo_id"]).encode())):
        buckets[(r["taxon_id"], r.get("month", "0"))].append(r)
    picked = []
    for bucket in sorted(buckets, key=lambda k: digest(str(k).encode())):
        if len(picked) < cap:
            picked.append(buckets[bucket][0])
    return picked

def altered_plant(row, index):
    pid, ext = row["photo_id"], row.get("ext") or "jpg"
    # Only the licensed AWS data source used by the existing manifest.
    url = es.URL.format(pid=pid, ext=ext)
    req = urllib.request.Request(url, headers={"User-Agent": "Genesis-PlantRecon-Training/1.0"})
    with urllib.request.urlopen(req, timeout=25) as response:
        data = response.read(8000001)
    if len(data) > 8000000:
        raise ValueError("oversize image")
    im = Image.open(io.BytesIO(data)).convert("RGB")
    r = random.Random(int(pid)); mode = index % 4
    w, h = im.size; side = int(min(w, h) * r.uniform(.72, 1.0))
    left, top = r.randrange(w - side + 1), r.randrange(h - side + 1)
    im = im.crop((left, top, left + side, top + side)).resize((336, 336), Image.Resampling.BILINEAR)
    if mode == 0:
        im = ImageEnhance.Brightness(im).enhance(.55)
    elif mode == 1:
        im = im.filter(ImageFilter.GaussianBlur(.9))
    elif mode == 2:
        im = im.rotate(r.uniform(-15, 15), resample=Image.Resampling.BILINEAR)
    else:
        im = ImageEnhance.Contrast(im).enhance(.65)
    out = dict(photo_id=str(-2000000 - index), taxon_id=row["taxon_id"], observer_id=row["observer_id"],
        split="train", role="target", lat=row.get("lat", ""), lon=row.get("lon", ""), month=row.get("month", "0"),
        license=row["license"], stratum=("low_light", "mild_blur", "angle", "low_contrast")[mode],
        source_photo_id=pid, source="iNaturalist Open Data AWS", image_sha256=digest(data), template_group="",
        photographer=row["photographer"])
    return out, np.asarray(im, np.uint8)

def main():
    p = argparse.ArgumentParser()
    for k in ("manifest", "focus", "out"):
        p.add_argument("--" + k, required=True)
    p.add_argument("--plants", type=int, default=2400)
    a = p.parse_args(); out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(min(4, os.cpu_count() or 2))
    model = torch.hub.load(f"{es.DINOV2_REPO}:{es.DINOV2_REF}", "dinov2_vits14", pretrained=True, skip_validation=True).eval()
    checkpoint = Path(torch.hub.get_dir()) / "checkpoints" / es.SPECIES_CHECKPOINT
    if digest(checkpoint.read_bytes()) != e.WEIGHTS:
        raise ValueError("backbone weights mismatch")
    mean, std = [torch.tensor(v).view(1, 3, 1, 1) for v in (es.MEAN, es.STD)]
    rows, features, errors = [], [], []
    def batch(items):
        if not items:
            return
        x = torch.from_numpy(np.stack([im for _, im in items])).permute(0, 3, 1, 2).float() / 255
        with torch.inference_mode():
            z = es.species_features(model, (x - mean) / std).numpy().astype(np.float16)
        if z.shape != (len(items), 768) or not np.isfinite(z).all():
            raise ValueError("invalid feature shape or value")
        rows.extend(r for r, _ in items); features.extend(z)
    sr, si = synthetic_rows()
    for at in range(0, len(sr), 16):
        batch(list(zip(sr[at:at + 16], si[at:at + 16])))
        if at % 160 == 0:
            print("screen examples embedded", min(at + 16, len(sr)), flush=True)
    originals = botanical_rows(a.manifest, a.focus, a.plants); pending = []
    for i, row in enumerate(originals):
        try:
            pending.append(altered_plant(row, i))
        except Exception as error:
            errors.append({"photo_id": row["photo_id"], "error": type(error).__name__})
        if len(pending) >= 16:
            batch(pending); pending = []
        if i % 160 == 0:
            print("plant augmentation", i, "of", len(originals), flush=True)
    batch(pending)
    if len(rows) - len(sr) < .9 * len(originals):
        raise ValueError("more than 10 percent of plant photos failed")
    assert len({r["photo_id"] for r in rows}) == len(rows)
    groups = collections.defaultdict(set)
    for r in rows:
        groups[r["observer_id"]].add(r["split"])
    assert all(len(v) == 1 for v in groups.values())
    with (out / "images.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS); writer.writeheader()
        writer.writerows({k: r.get(k, "") for k in FIELDS} for r in rows)
    with (out / "attribution.json").open("w") as f:
        json.dump([{k: r.get(k, "") for k in ("photo_id", "source_photo_id", "source", "license", "photographer", "image_sha256")} for r in rows], f)
    np.savez_compressed(out / "e336_round.npz", photo_id=np.array([int(r["photo_id"]) for r in rows], np.int64), emb=np.stack(features))
    report = dict(research_only=True, shipping_allowed=False, version=VERSION, backbone_sha256=e.WEIGHTS,
        generated_screen_examples=len(sr), augmented_plant_examples=len(rows)-len(sr), failures=errors,
        counts=dict(collections.Counter(r["stratum"] + "/" + r["split"] for r in rows)),
        images_sha256=digest((out / "images.csv").read_bytes()),
        limitations=["Synthetic screens do not establish real-monitor accuracy.",
                      "Plant augmentation is train-only; no seasonal or botanical label is invented.",
                      "The image backbone stays frozen; this run trains the organism and species heads."])
    (out / "preparation.json").write_text(json.dumps(report, indent=2))
    print(json.dumps(report), flush=True)

if __name__ == "__main__":
    main()
