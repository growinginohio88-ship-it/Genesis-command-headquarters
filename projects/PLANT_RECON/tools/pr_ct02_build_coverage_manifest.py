#!/usr/bin/env python3
"""Build a conservative PR-CT-02 coverage manifest from private WCVP/FNA snapshots."""
from __future__ import annotations
import argparse, csv, hashlib, json
from collections import Counter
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
        "denominator":{"description":"Unique accepted vascular-plant species in this WCVP snapshot for WGSRPD regions 63 and 70-81.","wcvp_accepted_species":len(ids),"families":len({r['family'] for r in w if r['family']}),"genera":len({r['genus'] for r in w if r['genus']}),"region_counts_are_non_additive":True},
        "geography":{"scheme":"WGSRPD level-2 region codes","scheme_reference":"https://raw.githubusercontent.com/tdwg/wgsrpd/master/109-488-1-ED/2nd%20Edition/TDWG_geo2.pdf","regions":{c:{"name":n,"accepted_species":region_counts.get(c,0)} for c,n in REGIONS.items()},"other_codes":dict(sorted(outside.items())),"note":"Region counts overlap; region 63 is Hawaii and is reported separately."},
        "organism_groups":{"vascular_plants":{"records":len(ids),"status":"working inventory present"},"bryophytes":{"records_in_inputs":0,"status":"not inventoried"},"fungi_mushrooms":{"records_in_inputs":0,"status":"not inventoried"},"lichens":{"records_in_inputs":0,"status":"not inventoried"},"cultivated_garden_and_crops":{"status":"not separately reconciled"}},
        "distribution_status":{"native_records":native,"introduced_records":introduced,"both_flags":both,"note":"Flags are not mutually exclusive."},
        "fna_crosscheck":{"records":len(f),"ranks":dict(sorted(Counter(r['taxonRank'] for r in f).items())),"species_records":len(fs),"exact_binomial_overlap":len(fb & wb),"no_exact_wcvp_binomial_match":len(fna_only),"note":"Literal binomial match only; unmatched names require taxonomy crosswalk and are not automatically missing species."},
        "unresolved_wcvp_distribution":{"rows":len(u),"unique_names":len({r['name'] for r in u}),"status_counts":dict(sorted(Counter(r['status'] for r in u).items())),"rank_counts":dict(sorted(Counter(r['rank'] for r in u).items()))},
        "synonyms":{"rows":len(s),"unique_aliases":len({r['alias'] for r in s}),"status_counts":dict(sorted(Counter(r['status'] for r in s).items()))},
        "source_provenance":{"WCVP":{"license":"CC BY 3.0","archive_sha256":"d32ea2b3a85e489b14e83bcc9eae7274532e1d113753f7be290d4b2dfde573fa","attribution_required":True,"image_rights_included":False},"Flora of North America":{"license":"CC BY 4.0","archive_sha256":"aaa255cce1f2e24cbcbbea1b76e1a3540d28da6aee721cd12f9d8f2bc6a5aa10","attribution_required":True,"image_rights_included":False},"input_files":file_hashes,"wcvp_license_counts":dict(sorted(Counter(r['source_license'] for r in w).items())),"license_scope_note":"Checklist licenses do not clear photos, pretraining data, weights or derived metadata."},
        "review_and_recognition":{"recognition_status":dict(sorted(Counter(r['recognition_status'] for r in w).items())),"production_approval":dict(sorted(Counter(r['production_approved'] for r in w).items())),"recognition_ready_species":0,"production_approved":False},
        "known_reconciliation":{"app_db_species_count_reported":61506,"wcvp_species_count":len(ids),"difference":61506-len(ids),"note":"App count is quoted from BETA_PROTOTYPE_STATUS.md and not independently rebuilt from bundled SQLite here."},
        "remaining_gaps":["VASCAN and Canada-specific crosswalk.","Mexico/Central America/Caribbean regional checklists beyond this WCVP snapshot.","Bryophytes, fungi and lichens inventories.","Cultivated/garden/crop inclusion policy.","Every in-scope taxon still needs an accepted entry or unresolved record.","Profile provenance, safety, photo rights and specialist review remain separate gates."],
        "acceptance":{"reproducible_source_snapshot_manifest":True,"full_north_american_roster_complete":False,"every_in_scope_taxon_accounted_for":False,"profile_provenance_complete":False,"database_integrity_verified":False,"offline_search_verified":False}
    }

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--wcvp",type=Path,required=True); p.add_argument("--fna",type=Path,required=True)
    p.add_argument("--unresolved",type=Path,required=True); p.add_argument("--synonyms",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True); p.add_argument("--unresolved-out",type=Path)
    a=p.parse_args(); m=build_manifest(a.wcvp,a.fna,a.unresolved,a.synonyms)
    if a.unresolved_out:
        q=build_unresolved_queue(a.wcvp,a.fna,a.unresolved); a.unresolved_out.parent.mkdir(parents=True,exist_ok=True)
        fields=["record_type","organism_group","source","source_id","name","status","rank","regions","reason","source_license","resolution_status"]
        with a.unresolved_out.open("w",encoding="utf-8",newline="") as f:
            wr=csv.DictWriter(f,fieldnames=fields); wr.writeheader(); wr.writerows(q)
        m["unresolved_queue"]={"file_name":a.unresolved_out.name,"rows":len(q),"bytes":a.unresolved_out.stat().st_size,"sha256":digest(a.unresolved_out),"record_types":dict(sorted(Counter(r['record_type'] for r in q).items()))}
    a.out.parent.mkdir(parents=True,exist_ok=True); a.out.write_text(json.dumps(m,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print(json.dumps({"status":m["status"],"wcvp_species":m["denominator"]["wcvp_accepted_species"],"fna_unmatched":m["fna_crosscheck"]["no_exact_wcvp_binomial_match"],"unresolved_queue_rows":m.get("unresolved_queue",{}).get("rows")},indent=2))

if __name__ == "__main__": main()
