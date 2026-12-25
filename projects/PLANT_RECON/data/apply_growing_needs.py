#!/usr/bin/env python3
"""Add USDA growing needs to a catalog as trait rows named need_*, for species the catalog already has.

Usage: python3 -I data/apply_growing_needs.py DB_DIR   (holds plant_recon_content.db and db.properties; edited in place)
Safe to run again: earlier need_* rows are replaced. A name must match exactly one species, or differ only by the
-i / -ii ending that botanists spell both ways. Nothing is guessed from a relative.
"""
import csv
import hashlib
import re
import sqlite3
import sys
from pathlib import Path

NEEDS = Path(__file__).resolve().parent / "growing_needs_usda.csv"
SOURCE = ("usda_plants_characteristics", "PLANTS Database: plant characteristics", "USDA Natural Resources Conservation Service",
          "https://plants.usda.gov/", "US Government work (public domain)", "growing requirements, read as approximate levels", "2026-12-25")
TAG = "+needs1"


def apply(con):
    species = {}
    for tid, name in con.execute("SELECT taxon_id, scientific_name FROM taxon WHERE rank='species'"):
        species.setdefault(re.sub(r"ii$", "i", name), []).append((name, tid))
    con.execute("DELETE FROM trait WHERE trait LIKE 'need\\_%' ESCAPE '\\'")
    con.execute("INSERT OR REPLACE INTO source VALUES (?,?,?,?,?,?,?)", SOURCE)
    done, missing, rows = {}, [], []
    with open(NEEDS, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            name = row["scientific_name"]
            near = species.get(re.sub(r"ii$", "i", name), [])
            exact = [t for n, t in near if n == name]
            match = exact if exact else [t for _, t in near]
            if len(match) != 1 or match[0] in done:
                missing.append(name)
                continue
            done[match[0]] = name
            values = {f"need_{k}": [row[k]] for k in ("water", "shade", "drought", "wet_soil", "fertility", "lime", "coldest_f") if row[k]}
            if row["soils"]:
                values["need_soil"] = row["soils"].split()
            if row["ph_min"]:
                values["need_ph"] = [f"{row['ph_min']}-{row['ph_max']}"]
            rows += [(match[0], k, v, SOURCE[0]) for k, vs in values.items() for v in vs]
    con.executemany("INSERT INTO trait VALUES (?,?,?,?)", rows)
    return done, missing, len(rows)


def main(folder):
    folder = Path(folder); db = folder / "plant_recon_content.db"; props = folder / "db.properties"
    con = sqlite3.connect(db)
    done, missing, count = apply(con)
    version = con.execute("SELECT value FROM meta WHERE key='data_version'").fetchone()[0].split("+needs")[0] + TAG
    con.execute("UPDATE meta SET value=? WHERE key='data_version'", (version,))
    con.commit(); con.execute("VACUUM"); bad = con.execute("PRAGMA foreign_key_check").fetchall(); con.close()
    if bad:
        raise SystemExit(f"broken references: {bad[:3]}")
    digest = hashlib.sha256(db.read_bytes()).hexdigest()
    text = props.read_text()
    text = re.sub(r"(?m)^db\.sha256=.*$", f"db.sha256={digest}", re.sub(r"(?m)^db\.dataVersion=.*$", f"db.dataVersion={version}", text))
    props.write_text(text)
    print(f"{len(done)} species, {count} values, {len(missing)} names not in the catalog, {version}")


if __name__ == "__main__":
    main(sys.argv[1])
