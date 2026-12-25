#!/usr/bin/env python3
"""Choose one encyclopedia photo for every plant the app can name.

Only training photos are read (never validation, sealed or reserved ones), and only CC0 or CC BY photos from the iNaturalist
Licensed Observation Images dataset, each with its photographer.  Photos are ranked by how clearly the finished model reads
them as their own species and how typical they look; the sharpest of the best few wins.

    pick_photos.py --manifest DIR --focus DIR --embeddings DIR --candidate DIR --registry na_hazards.json --out plant_photos.csv
"""
import argparse
import concurrent.futures as cf
import csv
import glob
import io
import os
import time
import urllib.request

import numpy as np
import torch
from PIL import Image, ImageFilter

import embed_shard as es
import everyday_336 as e3
import everyday_answer as ea
import photo_rights

FEW = 8
# Dangerous species whose automatic pick showed too little of the plant; chosen by eye from the same ranked training photos.
HAND = {
    "Amanita fulva": "743589438",
    "Amanita phalloides": "336324539",
    "Amanita bisporigera": "158850316",
    "Delphinium californicum": "72924467",
    "Euphorbia myrsinites": "272708283",
    "Gelsemium sempervirens": "62618855",
    "Heracleum mantegazzianum": "298381145",
    "Toxicodendron pubescens": "647698455",
    "Conium maculatum": "186109786",
    "Lepiota subincarnata": "104850656",
    "Toxicoscordion paniculatum": "509895700",
}


def fetch(pid, ext):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(es.URL.format(pid=pid, ext=ext or "jpg"), timeout=30) as r:
                return Image.open(io.BytesIO(r.read())).convert("RGB")
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None) in (403, 404):
                return None
            time.sleep(1 + attempt)
    return None


def clarity(im):
    """High when the middle is in focus and the surroundings are calm: a clear subject, not a wall of leaves."""
    w, h = im.size
    if min(w, h) < 240:
        return 0.0
    s = min(w, h); g = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2)).resize((300, 300), Image.LANCZOS).convert("L")
    light = np.asarray(g, np.float32); edge = np.asarray(g.filter(ImageFilter.FIND_EDGES), np.float32); inside = edge[80:220, 80:220].std()
    around = np.concatenate([edge[2:45].ravel(), edge[-45:-2].ravel(), edge[45:-45, 2:45].ravel(), edge[45:-45, -45:-2].ravel()]).std()
    washed = (light > 250).mean() + (light < 8).mean()
    return float(max(.01, np.log1p(inside) - .55 * np.log1p(around)) * (1 - washed) * (1.0 if w >= h else .93))


def main():
    ap = argparse.ArgumentParser()
    for k in ("manifest", "focus", "embeddings", "candidate", "registry", "out"):
        ap.add_argument("--" + k, required=True)
    a = ap.parse_args()
    photo_rights.collect({"base": a.manifest, "focus": a.focus})                       # stops here if any photo lacks rights or credit
    credit = {r["photo_id"]: r for d, n in ((a.manifest, "attribution.csv"), (a.focus, "focus_attribution.csv")) for r in ea.read_csv(os.path.join(d, n))}
    roster = e3.Roster(a.manifest, a.registry)
    tables = [("base", [r for r in ea.read_csv(os.path.join(a.manifest, "images.csv")) if r["split"] == "train" and r["role"] == "target"]),
              ("focus", [r for r in ea.read_csv(os.path.join(a.focus, "focus_images.csv")) if r["split"] == "train"])]
    seen, rows = set(), []
    for _, t in tables:
        for r in t:
            if r["photo_id"] not in seen and r["label"] in roster.index:
                seen.add(r["photo_id"]); rows.append(r)
    ids, emb = [], []
    for p in sorted(glob.glob(os.path.join(a.embeddings, "**", "e336_*.npz"), recursive=True)):
        z = np.load(p); keep = np.isin(z["photo_id"], np.fromiter(map(int, seen), np.int64)); ids.append(z["photo_id"][keep]); emb.append(z["emb"][keep])
    ids, emb = np.concatenate(ids), np.concatenate(emb); where = {int(p): i for i, p in enumerate(ids)}; rows = [r for r in rows if int(r["photo_id"]) in where]
    x = emb[[where[int(r["photo_id"])] for r in rows]]; y = np.array([roster.index[r["label"]] for r in rows]); print(len(rows), "photos", flush=True)
    head = torch.load(os.path.join(a.candidate, "head.pt"), map_location="cpu", weights_only=True)
    st = head["state"]; net = ea.Residual(768, roster.n + 2, st["a.weight"].shape[0], st["b.weight"].shape[0]); net.load_state_dict({k: torch.as_tensor(v).float() for k, v in st.items()}); net.eval()
    mean, std = torch.as_tensor(head["mean"]).float(), torch.as_tensor(head["std"]).float(); sure = np.empty(len(rows), np.float32)
    with torch.inference_mode():
        for b in range(0, len(rows), 8192):
            P = torch.log_softmax(net((torch.from_numpy(x[b:b + 8192].astype(np.float32)) - mean) / std), 1); sure[b:b + 8192] = P[torch.arange(len(P)), torch.from_numpy(y[b:b + 8192])].numpy()
    order = np.argsort(y, kind="stable"); cut = np.searchsorted(y[order], np.arange(roster.n + 1)); few = {}
    for k in range(roster.n):
        i = order[cut[k]:cut[k + 1]]
        if not len(i):
            continue
        v = x[i].astype(np.float32); v /= np.linalg.norm(v, axis=1, keepdims=True); c = v.mean(0); typical = v @ (c / np.linalg.norm(c))
        few[k] = i[np.argsort(-(np.exp(sure[i]) + typical))[:FEW]]
    todo = [(k, j) for k, js in few.items() for j in js]
    with cf.ThreadPoolExecutor(64) as pool:
        def judge(t):
            im = fetch(rows[t[1]]["photo_id"], rows[t[1]]["ext"]); return clarity(im) if im else 0.0
        sharp = dict(zip(todo, pool.map(judge, todo)))
    out = []
    for k, js in few.items():
        hand = HAND.get(roster.classes[k]["name"]); j = next((i for i in order[cut[k]:cut[k + 1]] if rows[i]["photo_id"] == hand), None) if hand else max(js, key=lambda j: sharp[k, j])
        if j is None:
            raise SystemExit(f"hand-picked photo {hand} is not a training photo of its species")
        if not hand and sharp[k, j] <= 0:
            continue
        r = rows[j]; c = credit[r["photo_id"]]
        out.append({"species": roster.classes[k]["name"], "photo_id": r["photo_id"], "ext": r["ext"], "license": photo_rights.license_of(r["license"]), "photographer": c["observer_login"], "danger": int(roster.high[k])})
    with open(a.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, out[0].keys(), lineterminator="\n"); w.writeheader(); w.writerows(sorted(out, key=lambda r: r["species"]))
    print(len(out), "of", roster.n, "species")


if __name__ == "__main__":
    main()
