#!/usr/bin/env python3
"""Build Plant Recon's offline WCVP accepted-synonym index from Kew WCVP v16.

Only Synonym and Orthographic names whose accepted target resolves to a species
with a WCVP distribution in the approved North American WGSRPD regions are
indexed. Global-only names remain out of this regional alias index.
"""
from __future__ import annotations
import argparse, csv, hashlib, io, json, shutil, sqlite3, tempfile, zipfile
from collections import Counter, defaultdict
from pathlib import Path

INCLUDED = {"synonym", "orthographic"}
SCOPE_REGION_CODES = {"63", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "80", "81"}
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


def scope_ids_sha256(ids: set[str]) -> str:
    payload = "".join(f"{value}\n" for value in sorted(ids))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def open_wcvp_table(archive: Path, filename: str, required: set[str]):
    z = zipfile.ZipFile(archive)
    matches = [n for n in z.namelist() if n.lower().endswith(filename.lower())]
    if len(matches) != 1:
        z.close()
        raise ValueError(f"Expected one {filename} in WCVP archive, found {matches[:5]}")
    # Kew uses pipe-delimited files; embedded double quotes are literal name characters.
    text = io.TextIOWrapper(z.open(matches[0]), encoding="utf-8-sig", newline="")
    reader = csv.DictReader(text, delimiter="|", quoting=csv.QUOTE_NONE)
    missing = required - set(reader.fieldnames or [])
    if missing:
        text.close()
        z.close()
        raise ValueError(f"WCVP {filename} is missing columns: {sorted(missing)}")
    return z, text, reader


def open_wcvp_names(archive: Path):
    return open_wcvp_table(
        archive,
        "wcvp_names.csv",
        {
            "plant_name_id", "accepted_plant_name_id", "parent_plant_name_id",
            "taxon_name", "taxon_rank", "taxon_status",
        },
    )


def open_wcvp_distribution(archive: Path):
    z, text, reader = open_wcvp_table(archive, "wcvp_distribution.csv", {"plant_name_id", "area_code_l3", "introduced", "extinct", "location_doubtful"})
    fields = set(reader.fieldnames or [])
    region_field = "region_code_l2" if "region_code_l2" in fields else "region_code" if "region_code" in fields else None
    if region_field is None:
        text.close()
        z.close()
        raise ValueError("WCVP wcvp_distribution.csv is missing region_code_l2")
    return z, text, reader, region_field


def build(db: Path, archive: Path, out: Path, properties_out: Path,
          report_out: Path | None = None, expected_accepted_species: int | None = None,
          expected_alias_pairs: int | None = None, expected_archive_sha256: str | None = None,
          expected_scope_ids_sha256: str | None = None):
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
            (
                WCVP_TITLE, "Royal Botanic Gardens, Kew", WCVP_DOI, WCVP_LICENSE,
                "Accepted names, accepted synonyms and orthographic variants, families and North American distribution; attribution required.",
                "2026-12-21",
            ),
        )
        taxa = {
            name: tid
            for name, tid in con.execute("SELECT scientific_name,taxon_id FROM taxon WHERE rank='species'")
        }

        # Keep every accepted name's parent link and every name-to-accepted-name
        # mapping. WCVP distribution is recorded against names, including synonyms.
        accepted_info = {}
        accepted_targets = {}
        accepted_species_names = {}
        hybrid_species_ids = set()
        z, text, reader = open_wcvp_names(archive)
        total_rows = 0
        try:
            for row in reader:
                total_rows += 1
                plant_id = row["plant_name_id"].strip()
                if not plant_id:
                    continue
                accepted_id = row["accepted_plant_name_id"].strip()
                status = row["taxon_status"].strip().casefold()
                if status == "accepted":
                    accepted_targets[plant_id] = plant_id
                    rank = row["taxon_rank"].strip().casefold()
                    parent_id = row["parent_plant_name_id"].strip()
                    accepted_info[plant_id] = (rank, parent_id)
                    if rank == "species":
                        hybrid = any((row.get(key) or "").strip() for key in ("hybrid_formula", "species_hybrid", "genus_hybrid"))
                        if hybrid:
                            hybrid_species_ids.add(plant_id)
                        else:
                            accepted_species_names[plant_id] = row["taxon_name"].strip()
                elif accepted_id and accepted_id != plant_id:
                    accepted_targets[plant_id] = accepted_id
        finally:
            text.close()
            z.close()

        species_cache = {}

        def species_for(accepted_id: str):
            cur = accepted_id
            path = []
            seen = set()
            target = None
            while cur:
                if cur in species_cache:
                    target = species_cache[cur]
                    break
                if cur in seen:
                    break
                seen.add(cur)
                info = accepted_info.get(cur)
                if info is None:
                    # WCVP sometimes points a synonym at another synonym.
                    # Follow that accepted-name chain before giving up.
                    next_id = accepted_targets.get(cur)
                    if next_id and next_id != cur:
                        path.append(cur)
                        cur = next_id
                        continue
                    break
                rank, parent_id = info
                if rank == "species":
                    target = cur
                    species_cache[cur] = cur
                    break
                path.append(cur)
                cur = parent_id
            for name_id in path:
                species_cache[name_id] = target
            return target

        # Derive the regional accepted-species denominator from the official
        # WCVP distribution table, not from every species in the global names file.
        scope_species_ids = set()
        distribution_rows = 0
        z, text, reader, region_field = open_wcvp_distribution(archive)
        try:
            for row in reader:
                distribution_rows += 1
                region = row.get(region_field, "").strip()
                area = row.get("area_code_l3", "").strip().upper()
                # Match the inventory's approved geography: WGSRPD 70-79,
                # 80-81, plus Hawaii by its HAW area code.
                if not (region.startswith("7") or region in {"80", "81"} or area == "HAW"):
                    continue
                # Keep native and introduced records; exclude extinct and
                # doubtful records exactly as the source inventory pipeline does.
                if row["extinct"].strip() != "0" or row["location_doubtful"].strip() != "0":
                    continue
                if row["introduced"].strip() not in {"0", "1"}:
                    continue
                plant_id = row["plant_name_id"].strip()
                accepted_id = accepted_targets.get(plant_id)
                if not accepted_id:
                    continue
                species_id = species_for(accepted_id)
                if species_id and species_id not in hybrid_species_ids:
                    scope_species_ids.add(species_id)
        finally:
            text.close()
            z.close()

        if not scope_species_ids:
            raise ValueError("WCVP distribution produced no accepted species in the North American scope.")
        actual_scope_sha = scope_ids_sha256(scope_species_ids)
        if expected_scope_ids_sha256 and actual_scope_sha.lower() != expected_scope_ids_sha256.lower():
            raise ValueError(
                f"WCVP North American scope ID SHA-256 mismatch: {actual_scope_sha} != {expected_scope_ids_sha256}"
            )
        if expected_accepted_species is not None and len(scope_species_ids) != expected_accepted_species:
            raise ValueError(
                f"WCVP accepted species in North American regions={len(scope_species_ids)}; expected {expected_accepted_species}"
            )

        species_to_taxon = {}
        missing_scope_species = []
        for species_id in sorted(scope_species_ids):
            name = accepted_species_names.get(species_id)
            tid = taxa.get(name) if name else None
            if not tid:
                missing_scope_species.append(name or f"WCVP ID {species_id}")
            else:
                species_to_taxon[species_id] = tid
        if missing_scope_species:
            raise ValueError(
                f"{len(missing_scope_species)} in-scope WCVP accepted species are missing from the app database: "
                f"{missing_scope_species[:10]}"
            )
        if len(species_to_taxon) != len(scope_species_ids):
            raise ValueError("Not every in-scope accepted WCVP species mapped to exactly one app taxon.")

        counts, excluded, pairs = Counter(), Counter(), set()
        ambiguous = defaultdict(set)
        z, text, reader = open_wcvp_names(archive)
        try:
            for row in reader:
                status = row["taxon_status"].strip()
                plant_id = row["plant_name_id"].strip()
                accepted_id = row["accepted_plant_name_id"].strip()
                if not accepted_id or plant_id == accepted_id:
                    continue
                species_id = species_for(accepted_id)
                tid = species_to_taxon.get(species_id)
                if not tid:
                    continue
                key = status.casefold()
                if key not in INCLUDED:
                    excluded[status] += 1
                    continue
                alias = row["taxon_name"].strip()
                if not alias:
                    raise ValueError(f"WCVP synonym {plant_id} has an empty taxon_name")
                counts[status] += 1
                pairs.add((tid, alias))
                ambiguous[alias.casefold()].add(tid)
        finally:
            text.close()
            z.close()

        if expected_alias_pairs is not None and len(pairs) != expected_alias_pairs:
            raise ValueError(f"WCVP accepted alias pairs={len(pairs)}; expected {expected_alias_pairs}")

        existing = {
            (tid, name)
            for tid, name in con.execute("SELECT taxon_id,name FROM taxon_name WHERE kind='synonym'")
        }
        next_id = con.execute("SELECT COALESCE(MAX(name_id),0)+1 FROM taxon_name").fetchone()[0]
        added = 0
        for tid, alias in sorted(pairs, key=lambda x: (x[0], x[1].casefold(), x[1])):
            if (tid, alias) in existing:
                continue
            con.execute(
                "INSERT INTO taxon_name(name_id,taxon_id,name,kind) VALUES (?,?,?,'synonym')",
                (next_id, tid, alias),
            )
            con.execute("INSERT INTO name_fts(docid,name) VALUES (?,?)", (next_id, alias))
            next_id += 1
            added += 1

        version = "2026.12.na-wcvp1+synonyms2"
        con.execute("UPDATE meta SET value=? WHERE key='data_version'", (version,))
        built_from = con.execute("SELECT value FROM meta WHERE key='built_from'").fetchone()[0]
        marker = (
            f"; WCVP v16 archive sha256={archive_sha}; "
            f"North American accepted species IDs sha256={actual_scope_sha}; "
            f"indexed statuses=Synonym,Orthographic; new_alias_rows={added}"
        )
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
            "wcvp_version": "16 (2026-06-04)",
            "wcvp_doi": WCVP_DOI,
            "wcvp_archive_url": WCVP_URL,
            "wcvp_archive_bytes": archive.stat().st_size,
            "wcvp_archive_sha256": archive_sha,
            "wcvp_names_rows": total_rows,
            "wcvp_distribution_rows": distribution_rows,
            "scope_region_codes": sorted(SCOPE_REGION_CODES),
            "scope_special_area_codes": ["HAW"],
            "distribution_filter": "WGSRPD 70-79 and 80-81 or area HAW; introduced 0/1; extinct=0; location_doubtful=0",
            "accepted_wcvp_species_in_scope": len(scope_species_ids),
            "scope_ids_sha256": actual_scope_sha,
            "accepted_wcvp_species_mapped": len(species_to_taxon),
            "accepted_synonym_source_rows": sum(counts.values()),
            "accepted_synonym_status_counts": dict(sorted(counts.items())),
            "unique_taxon_alias_pairs": len(pairs),
            "new_alias_rows_added": added,
            "ambiguous_aliases_mapped_to_multiple_taxa": sum(len(v) > 1 for v in ambiguous.values()),
            "excluded_status_counts_in_scope": dict(sorted(excluded.items())),
            "database_file_bytes": out.stat().st_size,
            "database_sha256": db_sha,
            "data_version": version,
            "integrity_check": integrity,
            "foreign_key_violations": fk,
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
    p.add_argument("--expected-scope-ids-sha256")
    a = p.parse_args()
    print(json.dumps(build(
        a.db, a.wcvp_zip, a.out, a.properties_out, a.report_out,
        a.expected_accepted_species, a.expected_alias_pairs, a.expected_archive_sha256,
        a.expected_scope_ids_sha256,
    ), indent=2))
