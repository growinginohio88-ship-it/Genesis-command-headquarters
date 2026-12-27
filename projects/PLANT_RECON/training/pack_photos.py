#!/usr/bin/env python3
"""Download the chosen encyclopedia photos (data/plant_photos.csv) and pack them for the app.

    pack_photos.py --photos plant_photos.csv --labels labels.txt --out assets/photos [--budget 43000000]

Writes plants.pack (WebP files end to end) and plants.tsv (taxon, offset, length, licence, photo id, photographer).
Photos are cropped to 4:3 and scaled down.  Every photo gets the best quality that fits its own limit, so a busy
photo of grass cannot use up the room of ten clear ones; dangerous plants keep more pixels and more detail.
"""
import argparse
import concurrent.futures as cf
import csv
import io
import os

from PIL import Image

import photo_rights
from pick_photos import fetch

SIZE, DANGER_SIZE, DANGER_BYTES, BEST = (320, 240), (360, 270), 11_000, 45


def shrink(im, size=SIZE):
    w, h = im.size; cw, ch = (w, w * 3 // 4) if w * 3 <= h * 4 else (h * 4 // 3, h); left, top = (w - cw) // 2, (h - ch) // 2
    return im.crop((left, top, left + cw, top + ch)).resize(size, Image.LANCZOS)


def encode(im, quality):
    b = io.BytesIO(); im.save(b, "WEBP", quality=quality, method=6); return b.getvalue()


def fitted(im, limit):
    """The best quality whose file stays within `limit` bytes."""
    best = encode(im, 0); low, high = 1, BEST
    while low <= high and len(best) <= limit:
        q = (low + high) // 2; b = encode(im, q)
        if len(b) <= limit:
            best, low = b, q + 1
        else:
            high = q - 1
    return best


def main():
    ap = argparse.ArgumentParser()
    for k in ("photos", "labels", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--budget", type=int, default=43_000_000); a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    taxon = {p[1]: p[2][6:] for p in (l.rstrip("\n").split("\t") for l in open(a.labels, encoding="utf-8")) if len(p) == 3 and p[2].startswith("taxon:")}
    rows = [r for r in csv.DictReader(open(a.photos, encoding="utf-8")) if r["species"] in taxon]
    for r in rows:
        if photo_rights.license_of(r["license"]) != r["license"] or not r["photographer"].strip():
            raise SystemExit(f"photo {r['photo_id']} has no usable licence or credit")
    with cf.ThreadPoolExecutor(48) as pool:
        def load(r):
            im = fetch(r["photo_id"], r["ext"]); return im and shrink(im, DANGER_SIZE if int(r["danger"]) else SIZE)
        got = list(pool.map(load, rows))
    have = [(r, im) for r, im in zip(rows, got) if im]; print(len(have), "of", len(rows), "photos downloaded", flush=True)
    if len(have) < .99 * len(rows):
        raise SystemExit("too many photos are missing")
    with cf.ThreadPoolExecutor(os.cpu_count()) as pool:
        danger = [i for i, (r, _) in enumerate(have) if int(r["danger"])]; plain = [i for i, (r, _) in enumerate(have) if not int(r["danger"])]
        data = dict(zip(danger, pool.map(lambda i: fitted(have[i][1], DANGER_BYTES), danger))); room = a.budget * .98 - sum(map(len, data.values()))
        part = plain[::len(plain) // 300 or 1]; low, high = 1500, 12000                      # total size grows with the limit, so bisect on a sample
        while high - low > 50:
            limit = (low + high) // 2; size = sum(len(b) for b in pool.map(lambda i: fitted(have[i][1], limit), part)) * len(plain) / len(part)
            low, high = (limit, high) if size <= room else (low, limit)
        data.update(zip(plain, pool.map(lambda i: fitted(have[i][1], low), plain)))
    at, used = 0, set()
    with open(os.path.join(a.out, "plants.pack"), "wb") as pack, open(os.path.join(a.out, "plants.tsv"), "w", encoding="utf-8") as index:
        for i, (r, _) in enumerate(have):
            b = data[i]
            t = taxon[r["species"]]
            if t in used:
                continue
            used.add(t); pack.write(b); index.write("\t".join((t, str(at), str(len(b)), r["license"], r["photo_id"], " ".join(r["photographer"].split()))) + "\n"); at += len(b)
    print(len(used), "photos,", at, "bytes, limit", low, "each")
    if at > a.budget:
        raise SystemExit("over budget")


if __name__ == "__main__":
    main()
