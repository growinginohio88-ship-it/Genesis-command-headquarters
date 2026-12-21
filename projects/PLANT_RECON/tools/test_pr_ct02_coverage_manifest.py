import csv
import importlib.util
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pr_ct02_manifest", HERE / "pr_ct02_build_coverage_manifest.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

def write_csv(path, fields, rows):
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)

class CoverageManifestTests(unittest.TestCase):
    def test_unique_denominator_region_overlap_and_fna_crosswalk(self):
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            w, f, u, s = d/"w.csv", d/"f.csv", d/"u.csv", d/"s.csv"
            write_csv(w, ["plant_name_id","taxon_name","family","genus","regions","has_native","has_introduced","source","source_license","recognition_status","production_approved"], [
                {"plant_name_id":"1","taxon_name":"Acer saccharum Marshall","family":"Sapindaceae","genus":"Acer","regions":"75;80","has_native":"True","has_introduced":"False","source":"WCVP","source_license":"CC-BY-3.0","recognition_status":"not_validated","production_approved":"no"},
                {"plant_name_id":"2","taxon_name":"Quercus alba L.","family":"Fagaceae","genus":"Quercus","regions":"75","has_native":"True","has_introduced":"True","source":"WCVP","source_license":"CC-BY-3.0","recognition_status":"not_validated","production_approved":"no"},
            ])
            write_csv(f, ["genus","specificEpithet","taxonID","taxonRank"], [
                {"genus":"Acer","specificEpithet":"saccharum","taxonID":"10","taxonRank":"species"},
                {"genus":"Betula","specificEpithet":"papyrifera","taxonID":"11","taxonRank":"species"},
                {"genus":"Acer","specificEpithet":"saccharum","taxonID":"12","taxonRank":"variety"},
            ])
            write_csv(u, ["source_id","name","status","rank","regions","reason"], [
                {"source_id":"x","name":"Acer cf. saccharum","status":"Unplaced","rank":"Species","regions":"75","reason":"test unresolved"},
            ])
            write_csv(s, ["source_id","accepted_id","alias","status"], [
                {"source_id":"s","accepted_id":"1","alias":"Acer saccharinum","status":"Synonym"},
            ])
            m = module.build_manifest(w,f,u,s)
            self.assertEqual(1,m["synonyms"]["accepted_alias_index"]["source_rows_included"])
            self.assertEqual(1,m["synonyms"]["accepted_alias_index"]["unique_taxon_alias_pairs"])
            self.assertEqual(0,m["synonyms"]["accepted_alias_index"]["ambiguous_aliases"])
            self.assertEqual(2,m["denominator"]["wcvp_accepted_species"])
            self.assertEqual("a6e2b7a040683432de03a18fd8a1939a2fdf82585b364bfc874bdd4095c4cae1",m["denominator"]["wcvp_scope_ids_sha256"])
            self.assertEqual(sorted(module.REGIONS),m["denominator"]["scope_region_codes"])
            self.assertIn("area_code_l3=HAW",m["denominator"]["scope_filter"])
            self.assertIn("extinct=0",m["denominator"]["scope_filter"])
            self.assertEqual(2,m["geography"]["regions"]["75"]["accepted_species"])
            self.assertEqual(1,m["geography"]["regions"]["80"]["accepted_species"])
            self.assertTrue(m["denominator"]["region_counts_are_non_additive"])
            self.assertEqual(1,m["fna_crosscheck"]["exact_binomial_overlap"])
            self.assertEqual(1,m["fna_crosscheck"]["no_exact_wcvp_binomial_match"])
            self.assertFalse(m["acceptance"]["full_north_american_roster_complete"])
            self.assertEqual(0,m["review_and_recognition"]["recognition_ready_species"])
            q = module.build_unresolved_queue(w,f,u)
            self.assertEqual(2,len(q))


    def test_database_audit_reports_supplemental_entries_and_integrity(self):
        with tempfile.TemporaryDirectory() as td:
            d = Path(td)
            wcvp = d / "wcvp.csv"
            db = d / "content.db"
            write_csv(wcvp, ["taxon_name"], [{"taxon_name":"Acer saccharum Marshall"}])
            import sqlite3
            c = sqlite3.connect(db)
            c.executescript("""
                create table taxon(taxon_id text, scientific_name text, kingdom text, coverage text, review_status text, rank text);
                create table taxon_category(taxon_id text, category text);
                create table safety(taxon_id text, hazard_status text);
                create table profile_text(section text, source_ids text);
                create table reference_image(id integer);
                create table source(id integer);
                create table taxon_name(kind text);
            """)
            c.execute("insert into taxon values('a','Acer saccharum','plantae','encyclopedia_only','source_cited_unreviewed','species')")
            c.execute("insert into taxon values('m','Polytrichum commune','plantae','encyclopedia_only','draft_unsourced','species')")
            c.execute("insert into taxon_category values('m','moss')")
            c.execute("insert into safety values('m','not_assessed')")
            c.execute("insert into profile_text values('summary','source-1')")
            c.execute("insert into profile_text values('summary','')")
            c.execute("insert into taxon_name values('synonym')")
            c.commit()
            c.close()
            a = module.audit_database(db, wcvp)
            self.assertEqual(2, a["species_total"])
            self.assertEqual(1, a["wcvp_exact_binomial_overlap"])
            self.assertEqual("Polytrichum commune", a["supplemental_species_not_in_wcvp"][0]["scientific_name"])
            self.assertEqual(1, a["taxon_name_rows_by_kind"]["synonym"])
            self.assertEqual(1, a["profile_text_rows_without_source_ids"])
            self.assertEqual(0, a["reference_image_rows"])
            self.assertEqual("ok", a["integrity_check"])
            self.assertEqual(0, a["foreign_key_violations"])

    def test_duplicate_wcvp_ids_fail_closed(self):
        with tempfile.TemporaryDirectory() as td:
            d=Path(td); w,f,u,s=d/"w.csv",d/"f.csv",d/"u.csv",d/"s.csv"
            row={"plant_name_id":"1","taxon_name":"Acer saccharum Marshall","family":"Sapindaceae","genus":"Acer","regions":"75","has_native":"True","has_introduced":"False","source":"WCVP","source_license":"CC-BY-3.0","recognition_status":"not_validated","production_approved":"no"}
            write_csv(w,list(row),[row,row])
            write_csv(f,["genus","specificEpithet","taxonID","taxonRank"],[])
            write_csv(u,["source_id","name","status","rank","regions","reason"],[])
            write_csv(s,["source_id","accepted_id","alias","status"],[])
            with self.assertRaisesRegex(ValueError,"plant_name_id values must be non-empty and unique"):
                module.build_manifest(w,f,u,s)

if __name__ == "__main__":
    unittest.main()
