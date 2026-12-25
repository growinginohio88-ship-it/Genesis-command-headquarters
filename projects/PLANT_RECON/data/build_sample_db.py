#!/usr/bin/env python3
"""Build the Plant Recon sample content database (schema v1) deterministically.

Usage: python3 data/build_sample_db.py [--out DIR]
Writes plant_recon_content.db and db.properties (schema, data version, sha256) into
android/app/src/main/assets/db/ by default. Only the Python standard library is used.
"""
import argparse
import hashlib
import json
import os
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SCHEMA = os.path.join(HERE, "schema", "v1.sql")
SAMPLE = os.path.join(HERE, "sample", "sample_taxa.json")
DEFAULT_OUT = os.path.join(HERE, "..", "android", "app", "src", "main", "assets", "db")
SCHEMA_VERSION = 1
DB_NAME = "plant_recon_content.db"


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def validate(data):
    src = {s["id"] for s in data["sources"]}
    errors = []

    def check_ids(ids, where):
        for sid in filter(None, (ids or "").split(",")):
            if sid not in src:
                errors.append(f"{where}: unknown source '{sid}'")

    for sp in data["species"]:
        w = sp["id"]
        if sp["review"] != "draft_unsourced":
            for _, (body, ids) in sp["sections"].items():
                if not ids:
                    errors.append(f"{w}: sourced taxon has unsourced section")
                check_ids(ids, w)
        for d in sp["distribution"]:
            check_ids(d[2], w)
        for h in sp["safety"]["hazards"]:
            if not h["sources"]:
                errors.append(f"{w}: hazard without source")
            check_ids(h["sources"], w)
        for l in sp["safety"]["lookalikes"]:
            check_ids(l["sources"], w)
        for d in sp["diseases"]:
            check_ids(d["sources"], w)
        if sp["safety"]["status"] == "documented_hazards" and not sp["safety"]["hazards"]:
            errors.append(f"{w}: documented_hazards without hazards")
        if sp["safety"]["status"] == "no_hazard_found_in_reviewed_sources" and sp["safety"]["review"] == "draft_unsourced":
            errors.append(f"{w}: 'no hazard found' requires reviewed sources")
    return errors


def build(out_dir):
    with open(SAMPLE, encoding="utf-8") as f:
        data = json.load(f)
    errors = validate(data)
    if errors:
        raise SystemExit("sample data invalid:\n  " + "\n  ".join(errors))

    os.makedirs(out_dir, exist_ok=True)
    db_path = os.path.join(out_dir, DB_NAME)
    if os.path.exists(db_path):
        os.remove(db_path)
    con = sqlite3.connect(db_path)
    con.executescript(open(SCHEMA, encoding="utf-8").read())
    sample_sha = sha256_file(SAMPLE)
    meta = {
        "schema_version": str(SCHEMA_VERSION),
        "data_version": data["data_version"],
        "built_from": f"data/sample/sample_taxa.json sha256={sample_sha}",
        "notes": data["notes"],
    }
    con.executemany("INSERT INTO meta VALUES (?,?)", sorted(meta.items()))
    for s in sorted(data["sources"], key=lambda s: s["id"]):
        con.execute("INSERT INTO source VALUES (?,?,?,?,?,?,?)",
                    (s["id"], s["title"], s["publisher"], s["url"], s["license"], s["usage"], s["accessed"]))
    for tid, sci, rank, kingdom, parent, common in data["higher_taxa"]:
        con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
                    (tid, sci, None, rank, kingdom, parent, common, "encyclopedia_only", "draft_unsourced"))
    name_id = 0
    hazard_id = 0
    assoc_id = 0

    def add_name(tid, name, kind):
        nonlocal name_id
        name_id += 1
        con.execute("INSERT INTO taxon_name VALUES (?,?,?,?)", (name_id, tid, name, kind))
        con.execute("INSERT INTO name_fts(docid, name) VALUES (?,?)", (name_id, name))

    for tid, sci, _, _, _, common in data["higher_taxa"]:
        add_name(tid, sci, "accepted")
        if common:
            add_name(tid, common, "common")

    species = sorted(data["species"], key=lambda s: s["id"])
    for sp in species:
        con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
                    (sp["id"], sp["scientific"], sp["authorship"], "species", sp["kingdom"], sp["parent"],
                     sp["common"][0] if sp["common"] else None, "encyclopedia_only", sp["review"]))
    for sp in species:
        t = sp["id"]
        add_name(t, sp["scientific"], "accepted")
        for n in sp["synonyms"]:
            add_name(t, n, "synonym")
        for n in sp["common"]:
            add_name(t, n, "common")
        for c in sp["categories"]:
            con.execute("INSERT INTO taxon_category VALUES (?,?)", (t, c))
        for region, status, src in sp["distribution"]:
            con.execute("INSERT INTO distribution VALUES (?,?,?,?)", (t, region, status, src))
        for hab, src in sp["habitats"]:
            con.execute("INSERT INTO habitat VALUES (?,?,?)", (t, hab, src))
        for trait, value, src in sp["traits"]:
            con.execute("INSERT INTO trait VALUES (?,?,?,?)", (t, trait, value, src))
        for event, season, src in sp["seasonality"]:
            con.execute("INSERT INTO seasonality VALUES (?,?,?,?)", (t, event, season, src))
        for section, (body, src) in sorted(sp["sections"].items()):
            con.execute("INSERT INTO profile_text VALUES (?,?,?,?)", (t, section, body, src))
        sf = sp["safety"]
        con.execute("INSERT INTO safety VALUES (?,?,?)", (t, sf["status"], sf["review"]))
        for h in sf["hazards"]:
            hazard_id += 1
            con.execute("INSERT INTO hazard VALUES (?,?,?,?,?,?)",
                        (hazard_id, t, h["summary"], h["severity"], h["parts"], h["sources"]))
            for r in h["routes"]:
                con.execute("INSERT INTO hazard_route VALUES (?,?)", (hazard_id, r))
            for a in h["affected"]:
                con.execute("INSERT INTO hazard_affected VALUES (?,?)", (hazard_id, a))
        for l in sf["lookalikes"]:
            con.execute("INSERT INTO lookalike VALUES (?,?,?,?,?,?)",
                        (t, l["taxon"], l["name"], l["risk"], l["distinguishing"], l["sources"]))
        for d in sp["diseases"]:
            assoc_id += 1
            con.execute("INSERT INTO disease_association VALUES (?,?,?,?,?,?,?,?,?)",
                        (assoc_id, t, d["cause"], d["scientific"], d["type"], d["symptoms"], d["management"], d["codes"], d["sources"]))
    con.commit()
    fk = con.execute("PRAGMA foreign_key_check").fetchall()
    if fk:
        raise SystemExit(f"foreign key violations: {fk}")
    con.execute("VACUUM")
    con.close()

    digest = sha256_file(db_path)
    with open(os.path.join(out_dir, "db.properties"), "w", encoding="utf-8", newline="\n") as f:
        f.write(f"db.file={DB_NAME}\n")
        f.write(f"db.schemaVersion={SCHEMA_VERSION}\n")
        f.write(f"db.dataVersion={data['data_version']}\n")
        f.write(f"db.sha256={digest}\n")
    return db_path, digest


def logical_dump(db_path):
    """SQLite-version-independent fingerprint of the content (used by CI to detect drift)."""
    con = sqlite3.connect(db_path)
    lines = [l for l in con.iterdump() if "name_fts_" not in l]
    con.close()
    return hashlib.sha256("\n".join(lines).encode("utf-8")).hexdigest()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--print-logical-hash", action="store_true")
    a = ap.parse_args()
    path, digest = build(os.path.abspath(a.out))
    print(f"built {path} sha256={digest} size={os.path.getsize(path)}")
    if a.print_logical_hash:
        print(f"logical={logical_dump(path)}")
    sys.exit(0)
