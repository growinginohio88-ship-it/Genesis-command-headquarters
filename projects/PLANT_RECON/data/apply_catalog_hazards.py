#!/usr/bin/env python3
"""Apply the existing sourced hazard registry to exact catalog taxa.

No new taxa, implied safety, or specialist approvals. Existing documented or
expert-reviewed records stay intact. Only explicit same_as_genus entries may
reuse genus warnings, never all species of a genus.
"""
import collections
import json
import pathlib

REGISTRY = pathlib.Path(__file__).resolve().parent / "safety" / "na_hazards.json"


def apply_hazards(con, registry=None):
    registry = registry or json.loads(REGISTRY.read_text(encoding="utf-8"))
    source_ids = {s["id"] for s in registry["sources"]}
    by_key = {(t["name"], t["rank"]): t for t in registry["taxa"]}
    if len(by_key) != len(registry["taxa"]):
        raise ValueError("duplicate hazard registry entry")
    stats = collections.Counter()
    unmatched = []
    hazard_id = con.execute("SELECT COALESCE(MAX(hazard_id), 0) FROM hazard").fetchone()[0]
    # Stage only exact scientific-name + rank matches; never resolve by common name.
    for entry in registry["taxa"]:
        name, rank = entry["name"], entry["rank"]
        rows = con.execute(
            "SELECT taxon_id FROM taxon WHERE scientific_name=? AND rank=?",
            (name, rank)).fetchall()
        if len(rows) != 1:
            unmatched.append({"name": name, "rank": rank, "matches": len(rows)})
            continue
        tid = rows[0][0]
        current = con.execute(
            "SELECT hazard_status, review_status FROM safety WHERE taxon_id=?", (tid,)).fetchone()
        if current and (current[0] != "not_assessed" or current[1] == "expert_reviewed"):
            stats["preserved_existing"] += 1
            continue
        if con.execute("SELECT 1 FROM hazard WHERE taxon_id=?", (tid,)).fetchone():
            raise ValueError("hazard rows without corresponding documented safety status: " + tid)
        entries = entry.get("hazards")
        if not entries and entry.get("same_as_genus"):
            entries = by_key[(name.split()[0], "genus")]["hazards"]
        if not entries:
            raise ValueError("missing hazard evidence: " + name)
        # Validate attribution before adding any rows for this taxon.
        for h in entries:
            cited = set(h["sources"].split(","))
            if not cited or not cited <= source_ids or not h["summary"].strip():
                raise ValueError("invalid hazard attribution: " + name)
        for s in registry["sources"]:
            con.execute("INSERT OR IGNORE INTO source VALUES (?,?,?,?,?,?,?)", (
                s["id"], s["title"], s["publisher"], s.get("url"), s["license"],
                s.get("usage", "Source-cited hazard facts; specialist review pending"),
                s.get("accessed", "2026-12-19")))
        con.execute(
            "INSERT INTO safety VALUES (?,?,?) ON CONFLICT(taxon_id) DO UPDATE SET "
            "hazard_status=excluded.hazard_status, review_status=excluded.review_status",
            (tid, "documented_hazards", "source_cited_unreviewed"))
        for h in entries:
            hazard_id += 1
            con.execute("INSERT INTO hazard VALUES (?,?,?,?,?,?)",
                        (hazard_id, tid, h["summary"], h["severity"], h["parts"], h["sources"]))
            con.executemany("INSERT INTO hazard_route VALUES (?,?)",
                            [(hazard_id, v) for v in h["routes"]])
            con.executemany("INSERT INTO hazard_affected VALUES (?,?)",
                            [(hazard_id, v) for v in h["affected"]])
        stats["hazard_taxa_added"] += 1
        stats["hazard_rows_added"] += len(entries)
    # No lookalike identification instructions imported here: qualified review pending.
    return {"registry_version": registry["version"], **dict(stats),
            "unmatched": unmatched, "expert_approvals_added": 0}

def stage_catalog(source, output, report_path):
    """Build a separate auditable catalog copy; never mutate the source."""
    import hashlib
    import shutil
    import sqlite3
    import tempfile
    source, output, report_path = map(pathlib.Path, (source, output, report_path))
    if source.resolve() == output.resolve() or output.exists():
        raise ValueError("output must be a new database")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        work = pathlib.Path(temp) / output.name
        shutil.copyfile(source, work)
        with sqlite3.connect(work) as con:
            con.execute("PRAGMA foreign_keys=ON")
            before = con.execute("SELECT COUNT(*) FROM safety").fetchone()[0]
            species = con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]
            report = apply_hazards(con)
            after = con.execute("SELECT COUNT(*) FROM safety").fetchone()[0]
            if con.execute("PRAGMA foreign_key_check").fetchall():
                raise ValueError("foreign key violations")
            if con.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("database integrity failure")
            if species != con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]:
                raise ValueError("catalog species count changed")
        report.update(species=species, safety_rows_before=before, safety_rows_after=after,
                      source_sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                      output_sha256=hashlib.sha256(work.read_bytes()).hexdigest(),
                      shipping_approved=False)
        work.replace(output)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=pathlib.Path, required=True)
    parser.add_argument("--out", type=pathlib.Path, required=True)
    parser.add_argument("--report", type=pathlib.Path, required=True)
    args = parser.parse_args()
    print(json.dumps(stage_catalog(args.db, args.out, args.report), indent=2))
