#!/usr/bin/env python3
"""Stage the trained 336 px recognizer and its matching catalog into the app's debug assets (CI working copy only).

    package_everyday.py --embedder embedder.tflite --head everyday_head.bin --classes classes.csv --facts DIR --assets app/src/debug/assets \\
                        --version V --data-version V [--report F]

Writes assets/everyday (network, head, labels, checksums) and grows assets/db with data/extend_catalog.py, which also writes the
labels, so every species the photo ID can name has its own page.  Nothing here marks the model as approved: `research_only`
stays true, and a release build carries it only when the owner's testing switch is used.
"""
import argparse
import csv
import hashlib
import json
import os
import shutil
import sqlite3
import struct
import subprocess
import sys
from pathlib import Path

EXTEND = Path(__file__).resolve().parents[1] / "data/extend_catalog.py"


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    for k in ("embedder", "head", "classes", "facts", "assets", "version", "data-version"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--report"); a = ap.parse_args(); out = Path(a.assets, "everyday"); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    db, props, labels = Path(a.assets, "db", "plant_recon_content.db"), Path(a.assets, "db", "db.properties"), out / "labels.txt"
    n = sum(1 for _ in csv.DictReader(open(a.classes, encoding="utf-8"))); magic, count = struct.unpack("<8si", open(a.head, "rb").read(12))
    if magic != b"PREV0002" or count != n:
        raise SystemExit(f"the head knows {count} species, the list has {n}")
    subprocess.run([sys.executable, "-u", EXTEND, "--db", db, "--facts", a.facts, "--classes", a.classes, "--labels", labels, "--version", a.data_version, *(["--report", a.report] if a.report else [])], check=True)
    text = labels.read_text(encoding="utf-8").split("\n", 1); labels.write_text(f"#plant-recon-labelmap format=1 version={a.version}\n" + text[1], encoding="utf-8")
    con = sqlite3.connect(db); pages = {t for t, in con.execute("SELECT taxon_id FROM taxon WHERE rank='species'")}; con.close()
    targets = [line.split("\t")[2] for line in text[1].splitlines()]
    if len(targets) != n + 2 or not {t[6:] for t in targets[:n]} <= pages:
        raise SystemExit("a species has no page")
    lines = [l for l in props.read_text().splitlines() if not l.startswith(("db.sha256", "db.dataVersion"))]
    props.write_text("\n".join(lines + [f"db.dataVersion={a.data_version}", f"db.sha256={sha(db)}"]) + "\n")
    shutil.copy(a.embedder, out / "embedder.tflite"); shutil.copy(a.head, out / "everyday_head.bin")
    names = {"embedder": "embedder.tflite", "head": "everyday_head.bin", "labels": "labels.txt"}
    with open(out / "everyday.json", "w") as f:
        json.dump({"version": a.version, "input": 336, "research_only": True, "shipping_allowed": False, "files": {k: {"name": v, "sha256": sha(out / v)} for k, v in names.items()}}, f, indent=1)
    print({"species": n, "database": a.data_version, "bytes": sum(os.path.getsize(out / v) for v in names.values())})


if __name__ == "__main__":
    main()
