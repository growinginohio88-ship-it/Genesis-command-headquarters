#!/usr/bin/env python3
"""Real photos and the reference answers for EverydayPhotoTest: what the phone files say in Python, with location off.

Uses half B of the validation photos (never fitted or tuned on).  CC0 only, because the photos are copied into a test build.
"""
import argparse
import datetime
import os
import urllib.request

import numpy as np

import embed_336
import embed_shard as es
import everyday_answer as ea
import export_everyday
import train_model as tm
from everyday_336 import Roster


def main():
    ap = argparse.ArgumentParser()
    for k in ("manifest", "focus", "candidate", "registry", "embedder", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--floor", default="0.98"); ap.add_argument("--recall", default="0.998"); a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    roster = Roster(a.manifest, a.registry); head, gate, settings, rows = export_everyday.load(a.candidate, a.floor, a.recall)
    ref = export_everyday.Reference(head["state"], head["mean"], head["std"], gate, settings, rows["cells"], rows["months"], rows["y"], roster.high)
    pool = [r for r in ea.read_csv(os.path.join(a.focus, "focus_images.csv")) + ea.read_csv(os.path.join(a.manifest, "images.csv"))
            if r["split"] == "val" and ea.half_of(r["observer_id"]) == 1 and r["license"].lower() == "cc0" and r["label"] in roster.index]
    order = np.random.default_rng(11).permutation(len(pool)); seen, picked = set(), {True: [], False: []}
    for i in order:
        r = pool[i]; k = roster.index[r["label"]]; danger = bool(roster.high[k])
        if k not in seen and len(picked[danger]) < 30:
            seen.add(k); picked[danger].append((r, k))
    lite = tm.Lite(a.embedder); month = datetime.date.today().month - 1; lines = []
    for r, k in picked[True] + picked[False]:
        x = embed_336.fetch((r["photo_id"], r["ext"]))
        if x is None:
            continue
        name = f"{r['photo_id']}.{r['ext']}"
        with urllib.request.urlopen(es.URL.format(pid=r["photo_id"], ext=r["ext"]), timeout=60) as f:
            open(os.path.join(a.out, name), "wb").write(f.read())
        described = lite(x[None].astype(np.float32) / 255)[0]; described.astype("<f4").tofile(os.path.join(a.out, name + ".emb"))
        if len(lines) % 3 == 0:                       # every third photo also carries its exact pixels, to separate decoding from the network
            x.tofile(os.path.join(a.out, name + ".rgb"))
        located, plain, danger, kind = ref.read(described, -1, month); top = int(located[:roster.n].argmax()); second, first = np.sort(located[:roster.n])[-2:]
        lines.append("\t".join((name, roster.classes[k]["name"], str(int(roster.high[k])), roster.classes[top]["name"], str(int(danger >= settings["warn"])), f"{first:.4f}", f"{second:.4f}")))
    open(os.path.join(a.out, "cases.tsv"), "w").write("\n".join(lines) + "\n"); print(len(lines), "photos"); assert len(lines) >= 50


if __name__ == "__main__":
    main()
