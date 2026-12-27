#!/usr/bin/env python3
"""Choose one encyclopedia photo for every plant the app can name.

Only training photos are read (never validation, sealed or reserved ones), and only CC0 or CC BY photos from the iNaturalist
Licensed Observation Images dataset, each with its photographer.  Photos are ranked by how clearly the finished model reads
them as their own species and how typical they look; the sharpest of the best few wins.  Species that already have a photo in
--keep (checked by eye) keep it.

    pick_photos.py --manifest DIR --focus DIR --roster2 DIR --roster3 DIR --embeddings DIR... --candidate DIR --registry na_hazards.json \
                   --keep plant_photos.csv --out plant_photos.csv
"""
import argparse
import concurrent.futures as cf
import csv
import io
import os
import time
import urllib.request

import numpy as np
import torch
from PIL import Image, ImageFilter

import embed_shard as es
import everyday_answer as ea
import photo_rights
from train_roster2 import Photos, Roster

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
    "Amanita jacksonii": "325245627",
    "Amanita basii": "111240531",
    "Amanita amerivirosa": "56014240",
    "Amanita brunneolocularis": "554452086",
    "Amanita calyptratoides": "113418881",
    "Amanita cokeri": "223379195",
    "Amanita elongata": "387064722",
    "Amanita levistriata": "305300252",
    "Amanita crocea": "443885773",
    "Amanita multisquamosa": "48721762",
    "Amanita suballiacea": "420987106",
    "Amanita polypyramis": "423218094",
    "Amanita roseotincta": "11449792",
    "Amanita vernicoccora": "274818155",
    "Amanita submaculata": "670942936",
    "Amanita rhopalopus": "88980571",
    "Aristolochia coryi": "481656292",
    "Aristolochia erecta": "9993971",
    "Aristolochia watsonii": "550892024",
    "Aristolochia reticulata": "205146934",
    "Cicuta virosa": "208945287",
    "Conocybe deliquescens": "130095790",
    "Conocybe tenera": "141441729",
    "Cortinarius distans": "547420237",
    "Cortinarius glutinosoarmillatus": "6105608",
    "Cortinarius perviolaceus": "154269510",
    "Cortinarius pholideus": "735664166",
    "Cortinarius torvus": "161323329",
    "Datura quercifolia": "231333807",
    "Datura ferox": "112499133",
    "Delphinium parishii": "636236428",
    "Delphinium brachycentrum": "709599527",
    "Erythrina herbacea": "357282451",
    "Inocybe lincoffii": "398906470",
    "Inocybe subfulva": "205852788",
    "Inocybe tahquamenonensis": "81305953",
    "Inocybe insinuata": "344222569",
    "Galerina patagonica": "566116471",
    "Galerina vittiformis": "579425262",
    "Galerina hypnorum": "48132484",
    "Jatropha cardiophylla": "542794851",
    "Jatropha cathartica": "76017491",
    "Veratrum insolitum": "146737603",
    "Zamia pumila": "534124372",
    "Actaea podocarpa": "22915419",
    "Rhododendron noriakianum": "130921573",
    "Rhododendron pseudochrysanthum": "117575745",
    "Inocybe hystrix": "330668684",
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
    for k in ("manifest", "focus", "roster2", "roster3", "candidate", "registry", "keep", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--embeddings", nargs="+", required=True)
    a = ap.parse_args(); folders = {"base": a.manifest, "focus": a.focus, "roster2": a.roster2, "roster3": a.roster3}
    photo_rights.collect(folders)                                                      # stops here if any photo lacks rights or credit
    roster = Roster(a.roster3, a.registry); kept = {r["species"]: r for r in ea.read_csv(a.keep)}; kept = {k: r for k, r in kept.items() if k not in HAND or r["photo_id"] == HAND[k]}
    new = {c["taxon_id"] for c in roster.classes if c["name"] not in kept}; seen, table = set(), []
    for source, folder in folders.items():
        for r in ea.read_csv(os.path.join(folder, photo_rights.SOURCES[source][0])):
            if r["split"] == "train" and r["label"] in new and r.get("role") not in ("garden_genus", "nonplant") and r["photo_id"] not in seen:
                seen.add(r["photo_id"]); table.append(({**r, "taxon_id": r["label"]}, "target"))
    credit = {r["photo_id"]: r for source, folder in folders.items() for r in ea.read_csv(os.path.join(folder, photo_rights.SOURCES[source][1])) if r["photo_id"] in seen}
    p = Photos(roster, table, a.embeddings); by_id = {r["photo_id"]: r for r, _ in table}; rows = [by_id[i] for i in p.photo]; x, y = p.x, p.y
    head = torch.load(os.path.join(a.candidate, "head.pt"), map_location="cpu", weights_only=True); net = ea.Residual(768, roster.n + 2, head["hidden"], head["rank"]); net.load_state_dict(head["state"]); net.eval()
    sure = np.empty(len(rows), np.float32)
    for b in range(0, len(rows), 8192):
        P = torch.log_softmax(ea.logits(net, head["mean"], head["std"], x[b:b + 8192]), 1); sure[b:b + 8192] = P[torch.arange(len(P)), torch.from_numpy(y[b:b + 8192])].numpy()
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
    out = [{**r, "danger": int(roster.high[i])} for i, c in enumerate(roster.classes) if (r := kept.get(c["name"]))]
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
