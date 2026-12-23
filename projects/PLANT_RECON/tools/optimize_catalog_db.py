#!/usr/bin/env python3
"""Compact the offline encyclopedia without deleting species or changing query results.

Physical changes only:
- FTS4 external content over taxon_name, so names are not stored twice.
- WITHOUT ROWID on large composite-key tables.
- VACUUM.

Logical rows, taxon ids, names, profile text, attribution and safety records stay
the same. The source database is never mutated.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sqlite3
import tempfile
from pathlib import Path

WITHOUT_ROWID_TABLES = ("profile_text", "trait", "distribution", "taxon_category")
INDEX_SQL = {
    "taxon_category": "CREATE INDEX idx_category ON taxon_category(category)",
    "distribution": "CREATE INDEX idx_distribution_region ON distribution(region_code)",
    "trait": "CREATE INDEX idx_trait ON trait(trait, value)",
}
CONTENT_TABLES = (
    "meta", "source", "taxon", "taxon_name", "taxon_category", "distribution",
    "habitat", "trait", "seasonality", "profile_text", "safety", "hazard",
    "hazard_route", "hazard_affected", "lookalike", "disease_association",
    "reference_image",
)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as src:
        for chunk in iter(lambda: src.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def table_sql(con: sqlite3.Connection, name: str) -> str:
    row = con.execute(
        "SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (name,)
    ).fetchone()
    if not row or not row[0]:
        raise ValueError(f"missing table {name}")
    return row[0]


def content_fingerprint(con: sqlite3.Connection) -> dict:
    counts = {}
    hashes = {}
    for table in CONTENT_TABLES:
        rows = con.execute(f"SELECT * FROM {table} ORDER BY 1, 2").fetchall()
        counts[table] = len(rows)
        hashes[table] = hashlib.sha256(repr(rows).encode("utf-8")).hexdigest()
    counts["species"] = con.execute(
        "SELECT COUNT(*) FROM taxon WHERE rank='species'"
    ).fetchone()[0]
    counts["name_fts"] = con.execute("SELECT COUNT(*) FROM name_fts").fetchone()[0]
    return {"counts": counts, "hashes": hashes}


def search_fingerprint(con: sqlite3.Connection) -> dict:
    queries = {
        "exact_red_maple": (
            "SELECT DISTINCT t.taxon_id FROM taxon t JOIN taxon_name n ON n.taxon_id=t.taxon_id "
            "WHERE t.rank IN ('species','infraspecies') AND n.name=? COLLATE NOCASE ORDER BY 1",
            ("red maple",),
        ),
        "fts_maple": (
            "SELECT DISTINCT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id "
            "WHERE name_fts MATCH ? ORDER BY 1",
            ("maple*",),
        ),
        "fts_acer": (
            "SELECT DISTINCT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id "
            "WHERE name_fts MATCH ? ORDER BY 1",
            ("acer*",),
        ),
        "trees": (
            "SELECT t.taxon_id FROM taxon t WHERE t.rank='species' AND EXISTS ("
            "SELECT 1 FROM taxon_category c WHERE c.taxon_id=t.taxon_id AND c.category='tree') ORDER BY 1",
            (),
        ),
        "profile_acer_rubrum": (
            "SELECT section, body, source_ids FROM profile_text WHERE taxon_id=? ORDER BY 1",
            ("acer_rubrum",),
        ),
    }
    out = {}
    for name, (sql, args) in queries.items():
        rows = con.execute(sql, args).fetchall()
        out[name] = {
            "rows": len(rows),
            "sha256": hashlib.sha256(repr(rows).encode("utf-8")).hexdigest(),
        }
    return out


def rebuild_without_rowid(con: sqlite3.Connection, table: str) -> None:
    original = table_sql(con, table)
    if "WITHOUT ROWID" in original.upper():
        return
    new_name = f"{table}__opt"
    rewritten = original.replace(f"CREATE TABLE {table}", f"CREATE TABLE {new_name}", 1)
    if rewritten == original:
        rewritten = original.replace(f'CREATE TABLE "{table}"', f'CREATE TABLE "{new_name}"', 1)
    if rewritten == original:
        raise ValueError(f"could not rewrite CREATE TABLE for {table}")
    con.execute(rewritten.rstrip() + " WITHOUT ROWID")
    con.execute(f"INSERT INTO {new_name} SELECT * FROM {table}")
    con.execute(f"DROP TABLE {table}")
    con.execute(f"ALTER TABLE {new_name} RENAME TO {table}")
    index_sql = INDEX_SQL.get(table)
    if index_sql:
        con.execute(index_sql)


def rebuild_fts_external(con: sqlite3.Connection) -> None:
    mismatch = con.execute(
        "SELECT COUNT(*) FROM taxon_name WHERE name_id != rowid"
    ).fetchone()[0]
    if mismatch:
        raise ValueError("taxon_name.name_id must equal rowid before external FTS rebuild")
    con.execute("DROP TABLE IF EXISTS name_fts")
    con.execute('CREATE VIRTUAL TABLE name_fts USING fts4(content="taxon_name", name)')
    con.execute("INSERT INTO name_fts(name_fts) VALUES('rebuild')")
    con.execute("INSERT INTO name_fts(name_fts) VALUES('optimize')")
    missing = con.execute(
        "SELECT COUNT(*) FROM taxon_name n LEFT JOIN name_fts f ON f.docid=n.name_id "
        "WHERE f.docid IS NULL"
    ).fetchone()[0]
    if missing:
        raise ValueError(f"FTS rebuild missed {missing} names")


def optimize_database(source: Path, output: Path, page_size: int = 4096) -> dict:
    source = Path(source)
    output = Path(output)
    if source.resolve() == output.resolve():
        raise ValueError("output must be a new database path")
    if output.exists():
        raise ValueError("output already exists")
    output.parent.mkdir(parents=True, exist_ok=True)
    before_bytes = source.stat().st_size
    with tempfile.TemporaryDirectory(dir=output.parent, ignore_cleanup_errors=True) as tmp:
        work = Path(tmp) / output.name
        shutil.copyfile(source, work)
        src = sqlite3.connect(f"{source.resolve().as_uri()}?mode=ro", uri=True)
        try:
            before_content = content_fingerprint(src)
            before_search = search_fingerprint(src)
        finally:
            src.close()
        con = sqlite3.connect(work)
        try:
            con.execute("PRAGMA foreign_keys=OFF")
            for table in WITHOUT_ROWID_TABLES:
                rebuild_without_rowid(con, table)
            rebuild_fts_external(con)
            con.commit()
            con.execute(f"PRAGMA page_size={int(page_size)}")
            con.execute("VACUUM")
            con.execute("PRAGMA foreign_keys=ON")
            if con.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("optimized database failed integrity_check")
            if con.execute("PRAGMA foreign_key_check").fetchall():
                raise ValueError("optimized database has foreign key violations")
            after_content = content_fingerprint(con)
            after_search = search_fingerprint(con)
        finally:
            con.close()
        if before_content != after_content:
            raise ValueError("optimized database changed logical content")
        if before_search != after_search:
            raise ValueError("optimized database changed search results")
        if after_content["counts"]["species"] != before_content["counts"]["species"]:
            raise ValueError("species count changed")
        shutil.copyfile(work, output)
    after_bytes = output.stat().st_size
    return {
        "source_sha256": sha256_file(source),
        "output_sha256": sha256_file(output),
        "source_bytes": before_bytes,
        "output_bytes": after_bytes,
        "bytes_saved": before_bytes - after_bytes,
        "page_size": page_size,
        "species": after_content["counts"]["species"],
        "taxon": after_content["counts"]["taxon"],
        "taxon_name": after_content["counts"]["taxon_name"],
        "profile_text": after_content["counts"]["profile_text"],
        "safety": after_content["counts"]["safety"],
        "reference_image": after_content["counts"]["reference_image"],
        "search": after_search,
        "integrity_check": "ok",
        "foreign_key_violations": 0,
        "logical_content_unchanged": True,
        "search_results_unchanged": True,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--page-size", type=int, default=8192)
    args = parser.parse_args()
    report = optimize_database(args.db, args.out, page_size=args.page_size)
    text = json.dumps(report, indent=2) + "\n"
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(text, encoding="utf-8")
    print(text, end="")


if __name__ == "__main__":
    main()
