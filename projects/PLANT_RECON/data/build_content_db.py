#!/usr/bin/env python3
"""Build the shipping content database: the source-attributed sample DB extended with every species the
bundled recognition model supports, plus North American hazard records (species and genus level).

Usage: python3 -I data/build_content_db.py --classes training/results/<v>/classes.csv [--out DIR]
Deterministic for identical inputs. Writes plant_recon_content.db + db.properties (same as the sample builder).
"""
import argparse
import csv
import hashlib
import json
import os
import re
import shutil
import sqlite3
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_sample_db as base  # noqa: E402
import open_names  # noqa: E402

HAZARDS = os.path.join(HERE, "safety", "na_hazards.json")
GROUP_CATEGORY = {"grasses": "grass", "ferns": "fern", "conifers": "tree", "mosses": "moss",
                  "liverworts": "moss", "lichens": "lichen", "fungi": "mushroom"}
FUNGI_GENERA = {"Amanita", "Galerina", "Lepiota", "Gyromitra", "Omphalotus", "Chlorophyllum"}
INAT_TAXONOMY_SOURCE = {
    "id": "inat_open_data_taxonomy", "title": "iNaturalist Open Dataset taxonomy and research-grade observations",
    "publisher": "iNaturalist (AWS Open Data Sponsorship Program)", "url": "https://registry.opendata.aws/inaturalist-open-data/",
    "license": "Dataset metadata; names and taxonomy are facts (legal review pending)",
    "usage": "scientific names, genus/family placement, North American presence", "accessed": "2026-12-19"}
OPEN_NAMES_SOURCE = {
    "id": "wikidata_common_names", "title": "Wikidata English common names", "publisher": "Wikidata contributors",
    "url": "https://www.wikidata.org/", "license": "CC0 1.0",
    "usage": "English common names missing from the USDA/WCVP catalog", "accessed": "2026-12-25"}


def slug(name):
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:56]


def build(classes_path, out_dir):
    tmp = tempfile.mkdtemp()
    db_path, _ = base.build(tmp)
    con = sqlite3.connect(db_path)
    con.execute("PRAGMA foreign_keys = ON")
    with open(HAZARDS, encoding="utf-8") as f:
        hz = json.load(f)
    for s in [INAT_TAXONOMY_SOURCE, OPEN_NAMES_SOURCE] + hz["sources"]:
        con.execute("INSERT OR IGNORE INTO source VALUES (?,?,?,?,?,?,?)",
                    (s["id"], s["title"], s["publisher"], s.get("url"), s["license"],
                     s.get("usage", "facts paraphrased; no text copied"), s.get("accessed", "2026-12-19")))
    existing = {r[0]: r[1] for r in con.execute("SELECT taxon_id, kingdom FROM taxon")}
    name_id = con.execute("SELECT COALESCE(MAX(name_id), 0) FROM taxon_name").fetchone()[0]

    def add_name(tid, name, kind):
        nonlocal name_id
        if not name:
            return
        if con.execute("SELECT 1 FROM taxon_name WHERE taxon_id=? AND name=? AND kind=?", (tid, name, kind)).fetchone():
            return
        name_id += 1
        con.execute("INSERT INTO taxon_name VALUES (?,?,?,?)", (name_id, tid, name, kind))
        con.execute("INSERT INTO name_fts(docid, name) VALUES (?,?)", (name_id, name))

    def higher(name, rank, kingdom, parent):
        if not name:
            return None
        tid = slug(name)
        if tid in existing and existing[tid] != kingdom:
            tid = f"{tid}_{kingdom}"
        if tid not in existing:
            con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
                        (tid, name, None, rank, kingdom, parent, None, "encyclopedia_only", "source_cited_unreviewed"))
            existing[tid] = kingdom
            add_name(tid, name, "accepted")
        return tid

    if classes_path:
        with open(classes_path, newline="", encoding="utf-8") as f:
            classes = list(csv.DictReader(f))
    else:
        classes = []
    supported = 0
    names = open_names.load()
    for c in sorted(classes, key=lambda r: int(r["class_index"])):
        kingdom = "fungi" if c["kingdom"] == "fungi" else "plantae"
        fam = higher(c["family"], "family", kingdom, None)
        gen = higher(c["genus"], "genus", kingdom, fam)
        tid = c.get("slug") or slug(c["name"])
        common = names.get(c["name"])
        if tid in existing:
            # Existing curated taxa still need the model's accepted/common names and NA presence.
            # Preserve curated names and safety data; only fill missing taxonomy fields.
            con.execute(
                "UPDATE taxon SET coverage='recognition_supported', "
                "primary_common_name=COALESCE(primary_common_name, ?), parent_id=COALESCE(parent_id, ?) "
                "WHERE taxon_id=?",
                (common, gen, tid),
            )
            add_name(tid, c["name"], "accepted")
            add_name(tid, common, "common")
            con.execute("INSERT OR IGNORE INTO distribution VALUES (?,?,?,?)",
                        (tid, "NA", "recorded", "inat_open_data_taxonomy"))
            cat = GROUP_CATEGORY.get(c.get("group", ""))
            if cat:
                con.execute("INSERT OR IGNORE INTO taxon_category VALUES (?,?)", (tid, cat))
        else:
            con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
                        (tid, c["name"], None, "species", kingdom, gen, common, "recognition_supported", "source_cited_unreviewed"))
            existing[tid] = kingdom
            add_name(tid, c["name"], "accepted")
            add_name(tid, common, "common")
            con.execute("INSERT INTO distribution VALUES (?,?,?,?)", (tid, "NA", "recorded", "inat_open_data_taxonomy"))
            cat = GROUP_CATEGORY.get(c.get("group", ""))
            if cat:
                con.execute("INSERT OR IGNORE INTO taxon_category VALUES (?,?)", (tid, cat))
        supported += 1

    # hazards: genus records first (species may copy them), then species
    hazard_id = con.execute("SELECT COALESCE(MAX(hazard_id), 0) FROM hazard").fetchone()[0]
    by_name = {t["name"]: t for t in hz["taxa"]}
    applied, skipped = [], []

    def write_safety(tid, entries):
        nonlocal hazard_id
        if con.execute("SELECT hazard_status FROM safety WHERE taxon_id=?", (tid,)).fetchone() == ("documented_hazards",):
            return False  # keep curated sample record
        con.execute("INSERT OR REPLACE INTO safety VALUES (?,?,?)", (tid, "documented_hazards", "source_cited_unreviewed"))
        for h in entries:
            hazard_id += 1
            con.execute("INSERT INTO hazard VALUES (?,?,?,?,?,?)", (hazard_id, tid, h["summary"], h["severity"], h["parts"], h["sources"]))
            for r in h["routes"]:
                con.execute("INSERT INTO hazard_route VALUES (?,?)", (hazard_id, r))
            for a in h["affected"]:
                con.execute("INSERT INTO hazard_affected VALUES (?,?)", (hazard_id, a))
        return True

    for t in sorted(hz["taxa"], key=lambda t: (t["rank"] != "genus", t["name"])):
        name, rank = t["name"], t["rank"]
        kingdom = "fungi" if name.split()[0] in FUNGI_GENERA else "plantae"
        entries = t.get("hazards") or (by_name[name.split()[0]]["hazards"] if t.get("same_as_genus") else [])
        if rank == "genus":
            tid = slug(name)
            if tid not in existing:
                tid = higher(name, "genus", kingdom, None)
        else:
            tid = slug(name)
            if tid not in existing:
                gen = slug(name.split()[0]) if slug(name.split()[0]) in existing else None
                con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
                            (tid, name, None, "species", kingdom, gen, None, "encyclopedia_only", "source_cited_unreviewed"))
                existing[tid] = kingdom
                add_name(tid, name, "accepted")
        (applied if write_safety(tid, entries) else skipped).append(name)
        for lk in t.get("lookalikes", []):
            lk_id = slug(lk["taxon_name"]) if lk.get("taxon_name") and slug(lk["taxon_name"]) in existing else None
            con.execute("INSERT OR IGNORE INTO lookalike VALUES (?,?,?,?,?,?)",
                        (tid, lk_id, lk["name"], lk["risk"], lk["distinguishing"], lk["sources"]))

    with open(base.SAMPLE, encoding="utf-8") as f:
        sample_version = base.json.load(f)["data_version"]
    data_version = f"{sample_version}+na{supported}-{hz['version']}"
    if classes_path:
        with open(classes_path, "rb") as f:
            classes_sha = hashlib.sha256(f.read()).hexdigest()
    else:
        classes_sha = "none"
    con.execute("UPDATE meta SET value=? WHERE key='data_version'", (data_version,))
    con.execute("UPDATE meta SET value=value||? WHERE key='built_from'",
                (f"; classes.csv sha256={classes_sha}; na_hazards.json sha256={base.sha256_file(HAZARDS)}",))
    con.commit()
    fk = con.execute("PRAGMA foreign_key_check").fetchall()
    if fk:
        raise SystemExit(f"foreign key violations: {fk[:5]}")
    con.execute("VACUUM")
    con.close()

    os.makedirs(out_dir, exist_ok=True)
    final = os.path.join(out_dir, base.DB_NAME)
    with open(db_path, "rb") as src, open(final, "wb") as dst:
        dst.write(src.read())
    digest = base.sha256_file(final)
    with open(os.path.join(out_dir, "db.properties"), "w", newline="\n") as f:
        f.write(f"db.file={base.DB_NAME}\ndb.schemaVersion={base.SCHEMA_VERSION}\ndb.dataVersion={data_version}\ndb.sha256={digest}\n")
    shutil.rmtree(tmp, ignore_errors=True)
    return final, {"recognition_supported": supported, "hazard_taxa_applied": len(applied),
                   "hazard_taxa_kept_sample": skipped, "data_version": data_version, "bytes": os.path.getsize(final)}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--classes", default="")
    ap.add_argument("--out", default=base.DEFAULT_OUT)
    a = ap.parse_args()
    path, info = build(a.classes, os.path.abspath(a.out))
    print(path, json.dumps(info))
