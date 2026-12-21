#!/usr/bin/env python3
"""Regression tests for the WCVP v16 region-scoped accepted-synonym index builder."""
import hashlib, importlib.util, sqlite3, tempfile, unittest, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("build_wcvp_synonym_index", HERE / "build_wcvp_synonym_index.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class WcvpSynonymIndexTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.db = self.root / "base.db"
        con = sqlite3.connect(self.db)
        con.executescript("""
            PRAGMA foreign_keys=ON;
            CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
            CREATE TABLE source(source_id TEXT PRIMARY KEY,title TEXT,publisher TEXT,url TEXT,license TEXT,usage TEXT,accessed TEXT);
            CREATE TABLE taxon(taxon_id TEXT PRIMARY KEY,scientific_name TEXT NOT NULL,rank TEXT NOT NULL);
            CREATE TABLE taxon_name(name_id INTEGER PRIMARY KEY,taxon_id TEXT NOT NULL REFERENCES taxon(taxon_id),name TEXT NOT NULL,kind TEXT NOT NULL,UNIQUE(taxon_id,name,kind));
            CREATE VIRTUAL TABLE name_fts USING fts4(name);
            INSERT INTO meta VALUES('data_version','test-v1');
            INSERT INTO meta VALUES('built_from','synthetic test database');
            INSERT INTO source VALUES('wcvp','World Checklist of Vascular Plants','Royal Botanic Gardens, Kew','https://powo.science.kew.org/','CC BY 3.0','names and taxonomy','2026-12-19');
            INSERT INTO taxon VALUES('acer_rubrum','Acer rubrum','species');
            INSERT INTO taxon VALUES('acer_saccharinum','Acer saccharinum','species');
            INSERT INTO taxon_name VALUES(1,'acer_rubrum','Acer rubrum','accepted');
            INSERT INTO name_fts(docid,name) VALUES(1,'Acer rubrum');
            INSERT INTO taxon_name VALUES(2,'acer_saccharinum','Acer saccharinum','accepted');
            INSERT INTO name_fts(docid,name) VALUES(2,'Acer saccharinum');
        """)
        con.commit()
        con.close()

        self.name_rows = [
            "plant_name_id|accepted_plant_name_id|parent_plant_name_id|taxon_name|taxon_rank|taxon_status|hybrid_formula|species_hybrid|genus_hybrid",
            "1|1||Acer rubrum|Species|Accepted",
            "2|2||Acer saccharinum|Species|Accepted",
            "3|3|1|Acer rubrum subsp. novum|Subspecies|Accepted",
            "11|1||Acer rubrum var. drummondii|Variety|Synonym",
            "12|1||Acer rubrum var. drummondii|Variety|Synonym",
            "13|1||Acer rubrum var drummondii|Variety|Orthographic",
            "14|2||Acer rubrum var. drummondii|Variety|Synonym",
            '19|1||Acer rubrum f. "A"|Form|Synonym',
            "20|3|1|Acer rubrum subsp. novum|Subspecies|Synonym",
            "41|1||Acer rubrum var. chain one|Variety|Synonym",
            "42|41||Acer rubrum var. chain two|Variety|Synonym",
            "15|1||Invalid Acer name|Species|Invalid",
            "16|1||Misapplied Acer name|Species|Misapplied",
            "17|1||Illegitimate Acer name|Species|Illegitimate",
            "18|999||Unmatched accepted synonym|Species|Synonym",
        ]
        self.distribution_rows = [
            "plant_name_id|region_code_l2|area_code_l3|introduced|extinct|location_doubtful",
            "1|73|USA|0|0|0",
            "2|75|USA|0|0|0",
        ]
        self.archive = self.root / "wcvp.zip"
        self._write_archive()
        self.out = self.root / "plant_recon_content.db"
        self.properties = self.root / "db.properties"
        self.report = self.root / "report.json"

    def _write_archive(self):
        with zipfile.ZipFile(self.archive, "w", compression=zipfile.ZIP_DEFLATED) as z:
            z.writestr("wcvp_names.csv", "\n".join(self.name_rows) + "\n")
            z.writestr("wcvp_distribution.csv", "\n".join(self.distribution_rows) + "\n")

    def tearDown(self):
        self.temp.cleanup()

    def build(self, **kwargs):
        return MODULE.build(self.db, self.archive, self.out, self.properties, self.report, **kwargs)

    def test_only_accepted_synonym_and_orthographic_rows_are_indexed(self):
        scope_hash = hashlib.sha256(b"1\n2\n").hexdigest()
        report = self.build(
            expected_accepted_species=2,
            expected_alias_pairs=7,
            expected_scope_ids_sha256=scope_hash,
        )
        self.assertEqual(2, report["accepted_wcvp_species_in_scope"])
        self.assertEqual(2, report["accepted_wcvp_species_mapped"])
        self.assertEqual(scope_hash, report["scope_ids_sha256"])
        self.assertEqual(["63","70","71","72","73","74","75","76","77","78","79","80","81"], report["scope_region_codes"])
        self.assertEqual(7, report["unique_taxon_alias_pairs"])
        self.assertEqual(7, report["new_alias_rows_added"])
        self.assertEqual(1, report["ambiguous_aliases_mapped_to_multiple_taxa"])
        self.assertEqual({"Illegitimate":1,"Invalid":1,"Misapplied":1}, report["excluded_status_counts_in_scope"])
        con = sqlite3.connect(self.out)
        aliases = con.execute("SELECT taxon_id,name FROM taxon_name WHERE kind='synonym' ORDER BY taxon_id,name").fetchall()
        self.assertEqual([
            ("acer_rubrum",'Acer rubrum f. "A"'),
            ("acer_rubrum","Acer rubrum subsp. novum"),
            ("acer_rubrum","Acer rubrum var drummondii"),
            ("acer_rubrum","Acer rubrum var. chain one"),
            ("acer_rubrum","Acer rubrum var. chain two"),
            ("acer_rubrum","Acer rubrum var. drummondii"),
            ("acer_saccharinum","Acer rubrum var. drummondii"),
        ], aliases)
        for excluded in ("Invalid Acer name","Misapplied Acer name","Illegitimate Acer name","Unmatched accepted synonym"):
            self.assertEqual(0, con.execute("SELECT COUNT(*) FROM taxon_name WHERE name=?", (excluded,)).fetchone()[0])
        exact = con.execute("SELECT DISTINCT taxon_id FROM taxon_name WHERE name=? COLLATE NOCASE ORDER BY taxon_id",
                            ("Acer rubrum var. drummondii",)).fetchall()
        self.assertEqual([("acer_rubrum",),("acer_saccharinum",)], exact)
        fts = con.execute("SELECT DISTINCT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id "
                          "WHERE name_fts MATCH ? ORDER BY n.taxon_id", ("drummondii*",)).fetchall()
        self.assertEqual([("acer_rubrum",),("acer_saccharinum",)], fts)
        self.assertEqual(("ok",), con.execute("PRAGMA integrity_check").fetchone())
        self.assertEqual([], con.execute("PRAGMA foreign_key_check").fetchall())
        self.assertEqual(("2026.12.na-wcvp1+synonyms2",),
                         con.execute("SELECT value FROM meta WHERE key='data_version'").fetchone())
        source = con.execute("SELECT title,url,license FROM source WHERE source_id='wcvp'").fetchone()
        self.assertEqual((MODULE.WCVP_TITLE,MODULE.WCVP_DOI,MODULE.WCVP_LICENSE), source)
        con.close()
        props = dict(line.split("=",1) for line in self.properties.read_text().splitlines())
        self.assertEqual("plant_recon_content.db", props["db.file"])
        self.assertEqual(MODULE.sha256(self.out), props["db.sha256"])
        self.assertEqual(report["database_sha256"], hashlib.sha256(self.out.read_bytes()).hexdigest())

    def test_global_species_without_north_american_distribution_is_not_indexed(self):
        con = sqlite3.connect(self.db)
        con.executemany("INSERT INTO taxon VALUES(?,?,?)", [
            ("taraxacum_officinale","Taraxacum officinale","species"),
            ("quercus_alba","Quercus alba","species"),
            ("quercus_rubra","Quercus rubra","species"),
            ("acer_saccharum","Acer saccharum","species"),
        ])
        con.commit()
        con.close()
        self.name_rows.extend([
            "21|21||Taraxacum officinale|Species|Accepted",
            "22|21||Taraxacum officinale var. officinale|Variety|Synonym",
            "23|23||Quercus alba|Species|Accepted",
            "24|23||Quercus alba var. alba|Variety|Synonym",
            "25|25||Quercus rubra|Species|Accepted",
            "26|25||Quercus rubra var. rubra|Variety|Synonym",
            "31|31||Acer saccharum|Species|Accepted||yes|",
        ])
        self.distribution_rows.extend([
            "21|90|BRA|0|0|0",
            "23|73|USA|0|1|0",
            "25|73|USA|0|0|1",
            "31|73|USA|0|0|0",
        ])
        self._write_archive()

        report = self.build(expected_accepted_species=2, expected_alias_pairs=7)
        self.assertEqual(2, report["accepted_wcvp_species_in_scope"])
        con = sqlite3.connect(self.out)
        for taxon_id in ("taraxacum_officinale", "quercus_alba", "quercus_rubra", "acer_saccharum"):
            self.assertIsNotNone(con.execute("SELECT 1 FROM taxon WHERE taxon_id=?", (taxon_id,)).fetchone())
            self.assertEqual(0, con.execute(
                "SELECT COUNT(*) FROM taxon_name WHERE taxon_id=? AND kind='synonym'", (taxon_id,)
            ).fetchone()[0])
        con.close()

    def test_hawaii_is_included_by_area_code(self):
        con = sqlite3.connect(self.db)
        con.execute("INSERT INTO taxon VALUES('acer_saccharum','Acer saccharum','species')")
        con.commit()
        con.close()
        self.name_rows.append("27|27||Acer saccharum|Species|Accepted")
        self.distribution_rows.append("27|63|HAW|0|0|0")
        self._write_archive()
        scope_hash = hashlib.sha256(b"1\n2\n27\n").hexdigest()
        report = self.build(expected_accepted_species=3, expected_alias_pairs=7, expected_scope_ids_sha256=scope_hash)
        self.assertEqual(3, report["accepted_wcvp_species_in_scope"])
        self.assertIn("HAW", report["scope_special_area_codes"])

    def test_archive_hash_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "archive SHA-256 mismatch"):
            self.build(expected_archive_sha256="0" * 64)

    def test_scope_id_hash_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "scope ID SHA-256 mismatch"):
            self.build(expected_accepted_species=2, expected_scope_ids_sha256="0" * 64)

    def test_unmapped_species_count_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "accepted species in North American regions=2; expected 3"):
            self.build(expected_accepted_species=3)

    def test_expected_alias_pair_count_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "alias pairs=7; expected 6"):
            self.build(expected_accepted_species=2, expected_alias_pairs=6)

    def test_missing_wcvp_provenance_fails_closed(self):
        con = sqlite3.connect(self.db)
        con.execute("DELETE FROM source WHERE source_id='wcvp'")
        con.commit()
        con.close()
        with self.assertRaisesRegex(ValueError, "missing the required WCVP"):
            self.build()


if __name__ == "__main__":
    unittest.main(verbosity=2)
