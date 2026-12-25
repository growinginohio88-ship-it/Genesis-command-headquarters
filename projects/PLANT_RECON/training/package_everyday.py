#!/usr/bin/env python3
"""Stage the trained 336 px recognizer and its matching catalog into the app's debug assets (CI working copy only).

    package_everyday.py --embedder embedder.tflite --head everyday_head.bin --classes classes.csv --assets app/src/debug/assets --version V

Writes assets/everyday (network, head, labels, checksums) and extends assets/db with the covered species and the sourced
hazard records.  Nothing here marks the model as approved: `research_only` stays true and the release build has no loader.
"""
import argparse
import csv
import hashlib
import json
import os
import shutil
import sqlite3
import tempfile
from pathlib import Path

import joint_catalog


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    for k in ("embedder", "head", "classes", "assets", "version"):
        ap.add_argument("--" + k, required=True)
    a = ap.parse_args(); out = Path(a.assets, "everyday"); shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    classes = list(csv.DictReader(open(a.classes, encoding="utf-8"))); assert [int(c["class_index"]) for c in classes] == list(range(len(classes)))
    db = Path(a.assets, "db", "plant_recon_content.db"); props = Path(a.assets, "db", "db.properties")
    with tempfile.TemporaryDirectory() as tmp:
        plain = Path(tmp, "labels.txt"); plain.write_text("#\n" + "".join(f"{c['class_index']}\t{c['name']}\ttaxon:x\n" for c in classes))
        rows, stats = joint_catalog.integrate(db, classes, plain, Path(tmp, "report.json"))
    con = sqlite3.connect(db); species = {t for t, in con.execute("SELECT taxon_id FROM taxon WHERE rank='species'")}
    # Homonyms: when two catalog entries share a name, use the one that already carries a safety record or an unambiguous family.
    targets = [r.split("\t") for r in rows]
    for t, c in zip(targets, classes):
        if t[2] == "unsupported":
            same = con.execute("SELECT s.taxon_id, f.scientific_name FROM taxon s LEFT JOIN taxon g ON g.taxon_id=s.parent_id LEFT JOIN taxon f ON f.taxon_id=g.parent_id "
                               "WHERE s.scientific_name=? AND s.rank='species' ORDER BY s.taxon_id", (c["name"],)).fetchall()
            pick = [i for i, f in same if f == c["family"]] or [i for i, _ in same]
            t[2] = "taxon:" + pick[0]
    ids = [t[2][6:] for t in targets]; assert set(ids) <= species and len(ids) == len(classes), "a species has no page"
    con.executemany("UPDATE taxon SET coverage='recognition_supported' WHERE taxon_id=?", [(i,) for i in ids])
    version = con.execute("SELECT value FROM meta WHERE key='data_version'").fetchone()[0]; con.commit(); con.execute("VACUUM"); con.close()
    lines = props.read_text().splitlines(); keep = [l for l in lines if not l.startswith(("db.sha256", "db.dataVersion"))]
    props.write_text("\n".join(keep + [f"db.dataVersion={version}", f"db.sha256={sha(db)}"]) + "\n")
    n = len(classes); (out / "labels.txt").write_text(f"#plant-recon-labelmap format=1 version={a.version}\n" + "".join("\t".join(t) + "\n" for t in targets) + f"{n}\tother plant or fungus\tunsupported\n{n + 1}\tnot a plant\tnonplant:other\n")
    shutil.copy(a.embedder, out / "embedder.tflite"); shutil.copy(a.head, out / "everyday_head.bin")
    names = {"embedder": "embedder.tflite", "head": "everyday_head.bin", "labels": "labels.txt"}
    json.dump({"version": a.version, "input": 336, "research_only": True, "shipping_allowed": False, "files": {k: {"name": v, "sha256": sha(out / v)} for k, v in names.items()}},
              open(out / "everyday.json", "w"), indent=1)
    print({"species": n, "shared_names": len(stats["ambiguous"]), "new_species": stats["new_species"], "database": version, "bytes": sum(os.path.getsize(out / v) for v in names.values())})


if __name__ == "__main__":
    main()
