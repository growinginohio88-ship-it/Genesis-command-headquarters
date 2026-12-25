#!/usr/bin/env python3
"""Download the chosen encyclopedia photos (data/plant_photos.csv) and pack them for the app.

    pack_photos.py --photos plant_photos.csv --labels labels.txt --out assets/photos [--budget 38000000]

Writes plants.pack (WebP files end to end) and plants.tsv (taxon, offset, length, licence, photo id, photographer).
Photos are cropped to 4:3 and scaled down; the best quality that fits the budget is used, and dangerous
plants keep more detail.
"""
import argparse
import concurrent.futures as cf
import csv
import io
import os

from PIL import Image

import photo_rights
from pick_photos import fetch

SIZE = (360, 270)


def shrink(im):
    w, h = im.size; cw, ch = (w, w * 3 // 4) if w * 3 <= h * 4 else (h * 4 // 3, h); left, top = (w - cw) // 2, (h - ch) // 2
    return im.crop((left, top, left + cw, top + ch)).resize(SIZE, Image.LANCZOS)


def encode(im, quality):
    b = io.BytesIO(); im.save(b, "WEBP", quality=quality, method=6); return b.getvalue()


def main():
    ap = argparse.ArgumentParser()
    for k in ("photos", "labels", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--budget", type=int, default=38_000_000); a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    taxon = {p[1]: p[2][6:] for p in (l.rstrip("\n").split("\t") for l in open(a.labels, encoding="utf-8")) if len(p) == 3 and p[2].startswith("taxon:")}
    rows = [r for r in csv.DictReader(open(a.photos, encoding="utf-8")) if r["species"] in taxon]
    for r in rows:
        if photo_rights.license_of(r["license"]) != r["license"] or not r["photographer"].strip():
            raise SystemExit(f"photo {r['photo_id']} has no usable licence or credit")
    with cf.ThreadPoolExecutor(48) as pool:
        got = list(pool.map(lambda r: (lambda im: im and shrink(im))(fetch(r["photo_id"], r["ext"])), rows))
    have = [(r, im) for r, im in zip(rows, got) if im]; print(len(have), "of", len(rows), "photos downloaded", flush=True)
    if len(have) < .99 * len(rows):
        raise SystemExit("too many photos are missing")
    with cf.ThreadPoolExecutor(os.cpu_count()) as pool:
        part = have[::len(have) // 200 or 1]; low, high = 5, 80                              # size grows with quality, so bisect on a sample
        while low < high:
            q = (low + high + 1) // 2; size = sum(len(b) for b in pool.map(lambda t: encode(t[1], q), part)) * len(have) / len(part)
            low, high = (q, high) if size <= a.budget * .96 else (low, q - 1)
        data = list(pool.map(lambda t: encode(t[1], low + 25 * int(t[0]["danger"])), have))              # dangerous plants keep more detail
    at, used = 0, set()
    with open(os.path.join(a.out, "plants.pack"), "wb") as pack, open(os.path.join(a.out, "plants.tsv"), "w", encoding="utf-8") as index:
        for (r, _), b in zip(have, data):
            t = taxon[r["species"]]
            if t in used:
                continue
            used.add(t); pack.write(b); index.write("\t".join((t, str(at), str(len(b)), r["license"], r["photo_id"], " ".join(r["photographer"].split()))) + "\n"); at += len(b)
    print(len(used), "photos,", at, "bytes, quality", low)
    if at > a.budget:
        raise SystemExit("over budget")


if __name__ == "__main__":
    main()
