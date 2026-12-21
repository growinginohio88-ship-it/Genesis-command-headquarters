#!/usr/bin/env python3
"""Build Plant Recon's offline WCVP accepted-synonym index from Kew WCVP v16."""
from __future__ import annotations
import argparse, csv, hashlib, io, json, shutil, sqlite3, tempfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path

INCLUDED = {"synonym", "orthographic"}
WCVP_TITLE = "World Checklist of Vascular Plants (WCVP) v16, 4 June 2026"
WCVP_DOI = "https://doi.org/10.34885/egs6-cp24"
WCVP_URL = "https://kew.iro.bl.uk/bitstreams/1ca7f4eb-3ae6-41b7-98ae-af55457af489/download"
WCVP_LICENSE = "CC BY 3.0"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def open_wcvp_names(archive: Path):
    z = zipfile.ZipFile(archive)
    matches = [n for n in z.namelist() if n.lower().endswith("wcvp_names.csv")]
    if len(matches) != 1:
        z.close()
        raise ValueError(f"Expected one wcvp_names.csv in WCVP archive, found {matches[:5]}")
    text = io.TextIOWrapper(z.open(matches[0]), encoding="utf-8-sig", newline="")
    reader = csv.DictReader(text, delimiter="|", quoting=csv.QUOTE_NONE)
    required = {"plant_name_id", "accepted_plant_name_id", "taxon_name", "taxon_rank", "taxon_status"}
    missing = required - set(reader.fieldnames or [])
    if missing:
        text.close()
        z.close()
        raise ValueError(f"WCVP names table is missing columns: {sorted(missing)}")
    return z, text, reader


def build(db: Path, archive: Path, out: Path, properties_out: Path,
          report_out: Path | None = None, expected_accepted_species: int | None = None,
          expected_alias_pairs: int | None = None, expected_archive_sha256: str | None = None):
    archive_sha = sha256(archive)
    if expected_archive_sha256 and archive_sha.lower() != expected_archive_sha256.lower():
        raise ValueError(f"WCVP archive SHA-256 mismatch: {archive_sha} != {expected_archive_sha256}")
    out.parent.mkdir(parents=True, exist_ok=True)
    properties_out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        work_db = Path(td) / "plant_recon_content.db"
        shutil.copyfile(db, work_db)
        con = sqlite3.connect(work_db)
        con.execute("PRAGMA foreign_keys=ON")
        if not con.execute("SELECT 1 FROM source WHERE source_id='wcvp'").fetchone():
            raise ValueError("The content database is missing the required WCVP source record.")
        con.execute(
            "UPDATE source SET title=?,publisher=?,url=?,license=?,usage=?,accessed=? WHERE source_id='wcvp'",
            (WCVP_TITLE, "Royal Botanic Gardens, Kew", WCVP_DOI, WCVP_LICENSE,
             "Accepted names, accepted synonyms and orthographic variants, families and North American distribution; attribution required.",
             "2026-12-21"),
        )
        taxa = {name: tid for name, tid in con.execute("SELECT scientific_name,taxon_id FROM taxon WHERE rank='species'")}
        z, text, reader = open_wcvp_names(archive)
        accepted, total_rows = {}, 0
        try:
            for row in reader:
                total_rows += 1
                if row["plant_name_id"].strip() == row["accepted_plant_name_id"].strip() and row["taxon_rank"].strip().casefold() == "species":
                    name = row["taxon_name"].strip()
                    if name in taxa:
                        pid = row["plant_name_id"].strip()
                        if not pid or pid in accepted:
                            raise ValueError(f"Empty or duplicate accepted WCVP plant_name_id: {pid!r}")
                        accepted[pid] = taxa[name]
        finally:
            text.close()
            z.close()
        if expected_accepted_species is not None and len(accepted) != expected_accepted_species:
            raise ValueError(f"WCVP accepted species mapped={len(accepted)}; expected {expected_accepted_species}")
        if not accepted:
            raise ValueError("No accepted WCVP species mapped to the Plant Recon catalog.")

        counts, excluded, pairs = Counter(), Counter(), set()
        ambiguous = defaultdict(set)
        z, text, reader = open_wcvp_names(archive)
        try:
            for row in reader:
                status = row["taxon_status"].strip()
                plant_id = row["plant_name_id"].strip()
                accepted_id = row["accepted_plant_name_id"].strip()
                tid = accepted.get(accepted_id)
                if not tid or plant_id == accepted_id:
                    continue
                key = status.casefold()
                if key not in INCLUDED:
                    excluded[status] += 1
                    continue
                alias = row["taxon_name"].strip()
                if not alias:
                    raise ValueError(f"WCVP synonym {row['plant_name_id']} has an empty taxon_name")
                counts[status] += 1
                pairs.add((tid, alias))
                ambiguous[alias.casefold()].add(tid)
        finally:
            text.close()
            z.close()
        if expected_alias_pairs is not None and len(pairs) != expected_alias_pairs:
            raise ValueError(f"WCVP accepted alias pairs={len(pairs)}; expected {expected_alias_pairs}")

        existing = {(tid, name) for tid, name in con.execute("SELECT taxon_id,name FROM taxon_name WHERE kind='synonym'")}
        next_id = con.execute("SELECT COALESCE(MAX(name_id),0)+1 FROM taxon_name").fetchone()[0]
        added = 0
        for tid, alias in sorted(pairs, key=lambda x: (x[0], x[1].casefold(), x[1])):
            if (tid, alias) in existing:
                continue
            con.execute("INSERT INTO taxon_name(name_id,taxon_id,name,kind) VALUES (?,?,?,'synonym')", (next_id, tid, alias))
            con.execute("INSERT INTO name_fts(docid,name) VALUES (?,?)", (next_id, alias))
            next_id += 1
            added += 1

        version = "2026.12.na-wcvp1+synonyms1"
        con.execute("UPDATE meta SET value=? WHERE key='data_version'", (version,))
        built_from = con.execute("SELECT value FROM meta WHERE key='built_from'").fetchone()[0]
        marker = f"; WCVP v16 archive sha256={archive_sha}; indexed statuses=Synonym,Orthographic; new_alias_rows={added}"
        if "WCVP v16 archive sha256=" not in built_from:
            con.execute("UPDATE meta SET value=? WHERE key='built_from'", (built_from + marker,))
        con.commit()
        integrity = con.execute("PRAGMA integrity_check").fetchone()[0]
        fk = len(con.execute("PRAGMA foreign_key_check").fetchall())
        if integrity != "ok" or fk:
            raise ValueError(f"SQLite integrity failure: {integrity}; foreign key violations={fk}")
        con.execute("VACUUM")
        con.close()

        db_sha = sha256(work_db)
        shutil.copyfile(work_db, out)
        properties_out.write_text(
            "db.file=plant_recon_content.db\n"
            "db.schemaVersion=1\n"
            f"db.dataVersion={version}\n"
            f"db.sha256={db_sha}\n",
            encoding="utf-8", newline="\n",
        )
        report = {
            "wcvp_version": "16 (2026-06-04)", "wcvp_doi": WCVP_DOI, "wcvp_archive_url": WCVP_URL,
            "wcvp_archive_bytes": archive.stat().st_size, "wcvp_archive_sha256": archive_sha,
            "wcvp_names_rows": total_rows, "accepted_wcvp_species_mapped": len(accepted),
            "accepted_synonym_source_rows": sum(counts.values()),
            "accepted_synonym_status_counts": dict(sorted(counts.items())),
            "unique_taxon_alias_pairs": len(pairs), "new_alias_rows_added": added,
            "ambiguous_aliases_mapped_to_multiple_taxa": sum(len(v) > 1 for v in ambiguous.values()),
            "excluded_status_counts_in_scope": dict(sorted(excluded.items())),
            "database_file_bytes": out.stat().st_size, "database_sha256": db_sha,
            "data_version": version, "integrity_check": integrity, "foreign_key_violations": fk,
        }
        if report_out:
            report_out.parent.mkdir(parents=True, exist_ok=True)
            report_out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        return report


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--db", type=Path, required=True)
    p.add_argument("--wcvp-zip", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--properties-out", type=Path, required=True)
    p.add_argument("--report-out", type=Path)
    p.add_argument("--expected-accepted-species", type=int)
    p.add_argument("--expected-alias-pairs", type=int)
    p.add_argument("--expected-archive-sha256")
    a = p.parse_args()
    print(json.dumps(build(a.db, a.wcvp_zip, a.out, a.properties_out, a.report_out,
                           a.expected_accepted_species, a.expected_alias_pairs, a.expected_archive_sha256), indent=2))
