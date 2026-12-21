#!/usr/bin/env python3
"""Build a conservative PR-CT-02 coverage manifest from private WCVP/FNA snapshots."""
from __future__ import annotations
import argparse, csv, hashlib, json, sqlite3
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

REGIONS = {
    "63": "North-Central Pacific (Hawaii)",
    "70": "Subarctic America (Alaska, Greenland, Nunavut, Northwest Territories, Yukon)",
    "71": "Western Canada", "72": "Eastern Canada", "73": "Northwestern U.S.A.",
    "74": "North-Central U.S.A.", "75": "Northeastern U.S.A.",
    "76": "Southwestern U.S.A.", "77": "South-Central U.S.A.",
    "78": "Southeastern U.S.A.", "79": "Mexico", "80": "Central America", "81": "Caribbean",
}

def rows(path: Path, required: set[str]) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        missing = required - set(reader.fieldnames or [])
        if missing:
            raise ValueError(f"{path.name}: missing columns {sorted(missing)}")
        return list(reader)

def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def binomial(name: str) -> str:
    p = name.strip().split()
    return " ".join(p[:2]).casefold() if len(p) >= 2 else ""

def build_unresolved_queue(wcvp_path: Path, fna_path: Path, unresolved_path: Path) -> list[dict[str, str]]:
    wcvp = rows(wcvp_path, {"taxon_name"})
    fna = rows(fna_path, {"genus", "specificEpithet", "taxonID", "taxonRank"})
    unresolved = rows(unresolved_path, {"source_id", "name", "status", "rank", "regions", "reason"})
    accepted = {binomial(r["taxon_name"]) for r in wcvp if binomial(r["taxon_name"])}
    out = []
    for r in unresolved:
        out.append({"record_type":"wcvp_unresolved_distribution", "organism_group":"vascular_plant", "source":"WCVP", "source_id":r["source_id"], "name":r["name"], "status":r["status"], "rank":r["rank"], "regions":r["regions"], "reason":r["reason"], "source_license":"CC BY 3.0", "resolution_status":"open"})
    unmatched: dict[str, set[str]] = {}
    for r in fna:
        if r["taxonRank"].strip().casefold() != "species":
            continue
        name = f"{r['genus'].strip()} {r['specificEpithet'].strip()}".strip()
        key = name.casefold()
        if r["genus"].strip() and r["specificEpithet"].strip() and key not in accepted:
            unmatched.setdefault(key, set()).add(r["taxonID"].strip())
    for name, ids in sorted(unmatched.items()):
        out.append({"record_type":"fna_no_exact_wcvp_binomial_match", "organism_group":"vascular_plant", "source":"Flora of North America", "source_id":";".join(sorted(x for x in ids if x)), "name":name, "status":"unresolved_exact_name_crosswalk", "rank":"species", "regions":"", "reason":"No exact genus + specific-epithet match in this WCVP snapshot; may be synonymy, authority, hybrid or taxonomic-concept difference. Not automatically a missing species.", "source_license":"CC BY 4.0", "resolution_status":"open"})
    return out


def audit_database(db_path: Path, wcvp_path: Path | None = None) -> dict:
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    def counts(query):
        return {str(r[0]): int(r[1]) for r in conn.execute(query)}
    species = conn.execute("select taxon_id, scientific_name, kingdom, coverage, review_status from taxon where rank='species' order by scientific_name").fetchall()
    supplemental = []
    wcvp_binomials = set()
    if wcvp_path:
        wcvp_binomials = {binomial(r["taxon_name"]) for r in rows(wcvp_path, {"taxon_name"}) if binomial(r["taxon_name"])}
        for r in species:
            if binomial(r["scientific_name"]) not in wcvp_binomials:
                cats = [x[0] for x in conn.execute("select category from taxon_category where taxon_id=? order by category", (r["taxon_id"],))]
                hazard = conn.execute("select hazard_status from safety where taxon_id=?", (r["taxon_id"],)).fetchone()
                supplemental.append({"scientific_name":r["scientific_name"],"kingdom":r["kingdom"],"categories":cats,"coverage":r["coverage"],"review_status":r["review_status"],"hazard_status":hazard[0] if hazard else "no safety row; treat as not assessed"})
    overlap = sum(1 for r in species if binomial(r["scientific_name"]) in wcvp_binomials) if wcvp_path else None
    integrity = conn.execute("pragma integrity_check").fetchone()[0]
    foreign_keys = len(conn.execute("pragma foreign_key_check").fetchall())
    safety = counts("select hazard_status,count(*) from safety group by hazard_status")
    profile_sections = counts("select section,count(*) from profile_text group by section")
    profile_total, profile_no_sources = conn.execute("select count(*),sum(case when trim(source_ids)='' then 1 else 0 end) from profile_text").fetchone()
    categories = counts("select category,count(distinct taxon_id) from taxon_category group by category")
    result = {
        "file_name":db_path.name,"bytes":db_path.stat().st_size,"sha256":digest(db_path),
        "species_total":len(species),"species_by_kingdom":counts("select kingdom,count(*) from taxon where rank='species' group by kingdom"),
        "species_by_review_status":counts("select review_status,count(*) from taxon where rank='species' group by review_status"),
        "species_by_coverage":counts("select coverage,count(*) from taxon where rank='species' group by coverage"),
        "taxon_name_rows_by_kind":counts("select kind,count(*) from taxon_name group by kind"),
        "profile_text_sections":profile_sections,"profile_text_rows":int(profile_total),"profile_text_rows_without_source_ids":int(profile_no_sources or 0),
        "safety_rows":sum(safety.values()),"safety_rows_by_hazard_status":safety,
        "reference_image_rows":int(conn.execute("select count(*) from reference_image").fetchone()[0]),
        "source_rows":int(conn.execute("select count(*) from source").fetchone()[0]),
        "category_species_counts":categories,"integrity_check":integrity,"foreign_key_violations":foreign_keys,
        "wcvp_exact_binomial_overlap":overlap,"supplemental_species_not_in_wcvp":supplemental if wcvp_path else None,
        "synonym_scope_note":"WCVP v16 Synonym and Orthographic names are indexed for mapped accepted species; accepted infraspecific targets roll up to their species. Invalid, illegitimate and misapplied names are excluded. The 61,502-species WCVP inventory remains a partial North American roster; nonvascular and other supplemental groups need separate sources."
    }
    conn.close()
    return result

def _alias_targets(synonyms):
    out = defaultdict(set)
    for row in synonyms:
        if row["status"].strip() in {"Synonym", "Orthographic"}:
            out[row["alias"].strip().casefold()].add(row["accepted_id"].strip())
    return out


def build_manifest(wcvp_path: Path, fna_path: Path, unresolved_path: Path, synonyms_path: Path) -> dict:
    w = rows(wcvp_path, {"plant_name_id","taxon_name","family","genus","regions","has_native","has_introduced","source","source_license","recognition_status","production_approved"})
    f = rows(fna_path, {"genus","specificEpithet","taxonID","taxonRank"})
    u = rows(unresolved_path, {"source_id","name","status","rank","regions","reason"})
    s = rows(synonyms_path, {"source_id","accepted_id","alias","status"})
    ids = [r["plant_name_id"].strip() for r in w]
    if not all(ids) or len(ids) != len(set(ids)):
        raise ValueError("WCVP plant_name_id values must be non-empty and unique")
    region_counts, outside = Counter(), Counter()
    for r in w:
        for code in filter(None, (x.strip() for x in r["regions"].split(";"))):
            (region_counts if code in REGIONS else outside)[code] += 1
    truth = lambda x: x.strip().casefold() in {"true","1","yes","y"}
    native = sum(truth(r["has_native"]) for r in w)
    introduced = sum(truth(r["has_introduced"]) for r in w)
    both = sum(truth(r["has_native"]) and truth(r["has_introduced"]) for r in w)
    wb = {binomial(r["taxon_name"]) for r in w if binomial(r["taxon_name"])}
    fs = [r for r in f if r["taxonRank"].strip().casefold() == "species"]
    fb = {f"{r['genus'].strip()} {r['specificEpithet'].strip()}".casefold() for r in fs if r["genus"].strip() and r["specificEpithet"].strip()}
    fna_only = fb - wb
    file_hashes = {p.name:{"bytes":p.stat().st_size,"sha256":digest(p)} for p in (wcvp_path,fna_path,unresolved_path,synonyms_path)}
    return {
        "schema_version":1, "generated_utc":datetime.now(timezone.utc).isoformat(),
        "program":"Plant Recon PR-CT-02 / PR-NA-01", "status":"PARTIAL_WORKING_INVENTORY_NOT_PRODUCT_COMPLETE",
        "denominator":{"description":"Unique accepted vascular-plant species from native or introduced, nonextinct and nondoubtful WCVP distributions in WGSRPD regions 70-81 plus Hawaii (area code HAW).","scope_filter":"WGSRPD regions 70-79, 80-81, or area_code_l3=HAW; introduced=0/1; extinct=0; location_doubtful=0","wcvp_accepted_species":len(ids),"wcvp_scope_ids_sha256":hashlib.sha256(("".join(x+"\n" for x in sorted(ids))).encode("utf-8")).hexdigest(),"scope_region_codes":sorted(REGIONS),"families":len({r['family'] for r in w if r['family']}),"genera":len({r['genus'] for r in w if r['genus']}),"region_counts_are_non_additive":True},
        "geography":{"scheme":"WGSRPD level-2 region codes","scheme_reference":"https://raw.githubusercontent.com/tdwg/wgsrpd/master/109-488-1-ED/2nd%20Edition/TDWG_geo2.pdf","regions":{c:{"name":n,"accepted_species":region_counts.get(c,0)} for c,n in REGIONS.items()},"other_codes":dict(sorted(outside.items())),"note":"Region counts overlap; region 63 is Hawaii and is reported separately."},
        "organism_groups":{"vascular_plants":{"records":len(ids),"app_db_supplemental_entries":1,"status":"WCVP working inventory plus one draft supplemental vascular-plant entry"},"bryophytes":{"records_in_inputs":0,"app_db_supplemental_entries":1,"status":"one moss entry in app DB; not a bryophyte inventory"},"fungi_mushrooms":{"records_in_inputs":0,"app_db_supplemental_entries":1,"status":"one mushroom entry in app DB; not a fungal inventory"},"lichens":{"records_in_inputs":0,"app_db_supplemental_entries":1,"status":"one lichen entry in app DB; not a lichen inventory"},"cultivated_garden_and_crops":{"status":"not separately reconciled"}},
        "distribution_status":{"native_records":native,"introduced_records":introduced,"both_flags":both,"note":"Flags are not mutually exclusive."},
        "fna_crosscheck":{"records":len(f),"ranks":dict(sorted(Counter(r['taxonRank'] for r in f).items())),"species_records":len(fs),"exact_binomial_overlap":len(fb & wb),"no_exact_wcvp_binomial_match":len(fna_only),"note":"Literal binomial match only; unmatched names require taxonomy crosswalk and are not automatically missing species."},
        "unresolved_wcvp_distribution":{"rows":len(u),"unique_names":len({r['name'] for r in u}),"status_counts":dict(sorted(Counter(r['status'] for r in u).items())),"rank_counts":dict(sorted(Counter(r['rank'] for r in u).items()))},
        "synonyms":{
            "rows":len(s),
            "unique_aliases":len({r["alias"] for r in s}),
            "status_counts":dict(sorted(Counter(r["status"] for r in s).items())),
            "accepted_alias_index":{
                "included_statuses":["Synonym","Orthographic"],
                "source_rows_included":sum(1 for r in s if r["status"].strip() in {"Synonym","Orthographic"}),
                "unique_taxon_alias_pairs":len({(r["accepted_id"].strip(),r["alias"].strip()) for r in s if r["status"].strip() in {"Synonym","Orthographic"}}),
                "ambiguous_aliases":sum(1 for ids in _alias_targets(s).values() if len(ids)>1),
                "excluded_status_counts":dict(sorted(Counter(r["status"] for r in s if r["status"].strip() not in {"Synonym","Orthographic"}).items()))
            }
        },
        "source_candidates":[
            {"name":"VASCAN — Database of Vascular Plants of Canada","dataset_doi":"10.5886/zw3aqw","version":"37.14 (2024-01-08)","license":"CC0 1.0","scope":"Canada, Greenland and Saint Pierre and Miquelon vascular plants","status":"candidate_not_ingested","next_action":"Acquire archive, hash, crosswalk accepted names and distributions against WCVP."},
            {"name":"USDA PLANTS Database","dataset_doi":"10.15468/t40oqu","version":"2026-11-29","license":"CC0 1.0 for checklist data; images require separate rights review","scope":"United States and territories; vascular and nonvascular plants, lichens, distribution, crop metadata and synonyms","status":"candidate_not_ingested","next_action":"Acquire archive, hash, derive separate territory and organism-group counts, crosswalk names and synonyms; do not import images without per-image rights."},
            {"name":"GRIN Taxonomy — U.S. National Plant Germplasm System","dataset_doi":"10.15468/ao14pp","version":"GBIF checklist record","license":"CC0 1.0","scope":"Worldwide economic plants, major/minor crops and wild or weedy relatives","status":"candidate_not_ingested","next_action":"Use for cultivated, crop and economic-plant crosswalk; do not treat as a complete cultivar registry."},
            {"name":"Bryophyte Portal species inventories","dataset_doi":None,"version":"regional checklists; snapshot not yet selected","license":"varies by checklist/dataset; CC BY-NC records excluded absent permission","scope":"North American mosses, liverworts and hornworts","status":"candidate_not_ingested","next_action":"Build regional checklist crosswalk; confirm commercial rights for each dataset."},
            {"name":"Consortium of Lichen Herbaria / Lichen Portal","dataset_doi":None,"version":"continental US+Canada checklist v24; Mexico checklist","license":"not established for bulk commercial reuse","scope":"Lichens and lichenicolous fungi","status":"candidate_not_ingested","next_action":"Obtain checklist and written license/permission; create voucher-backed crosswalk."},
            {"name":"USDA-ARS U.S. National Fungus Collections (BPI)","dataset_doi":"10.15468/w78rwb","version":"GBIF occurrence dataset","license":"CC0 1.0 on GBIF dataset record; access restrictions noted","scope":"North American fungal specimen and host-range occurrences","status":"candidate_not_ingested","next_action":"Use as occurrence evidence, not as a complete fungi checklist; confirm download/access terms."},
            {"name":"AbaMap — UNAM Institute of Biology","dataset_doi":None,"version":"Villaseñor 2016 checklist with later additions including 2022","license":"not established for bulk commercial reuse","scope":"Mexican vascular plants and state-level distribution","status":"candidate_not_ingested","next_action":"Confirm commercial reuse rights and obtain a versioned export before ingestion."},
            {"name":"CONABIO REMIB / SNIB","dataset_doi":None,"version":"snapshot not yet selected","license":"not established for bulk commercial reuse","scope":"Mexican and regional biodiversity specimen/occurrence records","status":"candidate_not_ingested","next_action":"Use as voucher/occurrence evidence only after license review; do not treat occurrence exports as an accepted-name checklist."}
        ],
        "source_provenance":{"WCVP":{"version":"v16 (4 June 2026)","doi":"10.34885/egs6-cp24","license":"CC BY 3.0","archive_sha256":"d32ea2b3a85e489b14e83bcc9eae7274532e1d113753f7be290d4b2dfde573fa","attribution_required":True,"image_rights_included":False},"Flora of North America":{"license":"CC BY 4.0","archive_sha256":"aaa255cce1f2e24cbcbbea1b76e1a3540d28da6aee721cd12f9d8f2bc6a5aa10","attribution_required":True,"image_rights_included":False},"input_files":file_hashes,"wcvp_license_counts":dict(sorted(Counter(r['source_license'] for r in w).items())),"license_scope_note":"Checklist licenses do not clear photos, pretraining data, weights or derived metadata."},
        "review_and_recognition":{"recognition_status":dict(sorted(Counter(r['recognition_status'] for r in w).items())),"production_approval":dict(sorted(Counter(r['production_approved'] for r in w).items())),"recognition_ready_species":0,"production_approved":False},
        "known_reconciliation":{"app_db_species_count":61506,"wcvp_species_count":len(ids),"additional_db_records_outside_wcvp":4,"reconciled_composition":["Polytrichum commune — moss/bryophyte, draft_unsourced","Taraxacum officinale — vascular plant, draft_unsourced and absent from this WCVP geofence snapshot","Amanita phalloides — mushroom/fungus, source_cited_unreviewed","Flavoparmelia caperata — lichen/fungus, draft_unsourced"],"note":"The app DB count is a broader organism-group count, not a WCVP-only denominator. Exact binomial comparison found all 61,502 WCVP working-inventory names in the DB plus these four supplemental entries. The synonym builder derives this same accepted-species ID set from the official WCVP distribution table and verifies its sorted-ID SHA-256; global-only supplemental records such as Taraxacum officinale remain in the encyclopedia but do not receive North American aliases."},
        "remaining_gaps":["VASCAN and Canada-specific crosswalk.","Mexico/Central America/Caribbean regional checklists beyond this WCVP snapshot.","Bryophytes, fungi and lichens inventories beyond the four supplemental app entries.","Cultivated/garden/crop inclusion policy.","Every in-scope taxon still needs an accepted entry or unresolved record.","Non-WCVP supplemental groups (bryophytes, fungi and lichens) still need separate synonym sources.","The current DB has no reference-image rows and only 13 safety rows; missing safety data must remain not assessed.","Profile provenance, safety, photo rights and specialist review remain separate gates."],
        "acceptance":{"reproducible_source_snapshot_manifest":True,"full_north_american_roster_complete":False,"every_in_scope_taxon_accounted_for":False,"profile_provenance_complete":False,"database_integrity_verified":False,"offline_search_verified":False}
    }

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--wcvp",type=Path,required=True); p.add_argument("--fna",type=Path,required=True)
    p.add_argument("--unresolved",type=Path,required=True); p.add_argument("--synonyms",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True); p.add_argument("--unresolved-out",type=Path); p.add_argument("--database",type=Path)
    a=p.parse_args(); m=build_manifest(a.wcvp,a.fna,a.unresolved,a.synonyms)
    if a.database:
        m["database_audit"] = audit_database(a.database, a.wcvp)
    if a.unresolved_out:
        q=build_unresolved_queue(a.wcvp,a.fna,a.unresolved); a.unresolved_out.parent.mkdir(parents=True,exist_ok=True)
        fields=["record_type","organism_group","source","source_id","name","status","rank","regions","reason","source_license","resolution_status"]
        with a.unresolved_out.open("w",encoding="utf-8",newline="") as f:
            wr=csv.DictWriter(f,fieldnames=fields); wr.writeheader(); wr.writerows(q)
        m["unresolved_queue"]={"file_name":a.unresolved_out.name,"rows":len(q),"bytes":a.unresolved_out.stat().st_size,"sha256":digest(a.unresolved_out),"record_types":dict(sorted(Counter(r['record_type'] for r in q).items()))}
    a.out.parent.mkdir(parents=True,exist_ok=True); a.out.write_text(json.dumps(m,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print(json.dumps({"status":m["status"],"wcvp_species":m["denominator"]["wcvp_accepted_species"],"fna_unmatched":m["fna_crosscheck"]["no_exact_wcvp_binomial_match"],"unresolved_queue_rows":m.get("unresolved_queue",{}).get("rows")},indent=2))

if __name__ == "__main__": main()
