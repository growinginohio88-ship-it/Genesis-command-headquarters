#!/usr/bin/env python3
"""Regression tests for the WCVP v16 accepted-synonym index builder."""
import csv, hashlib, importlib.util, sqlite3, tempfile, unittest, zipfile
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
        rows = [
            ["plant_name_id","accepted_plant_name_id","parent_plant_name_id","taxon_name","taxon_rank","taxon_status"],
            ["1","1","","Acer rubrum","Species","Accepted"],
            ["2","2","","Acer saccharinum","Species","Unplaced"],
            ["3","3","1","Acer rubrum subsp. novum","Subspecies","Accepted"],
            ["11","1","","Acer rubrum var. drummondii","Variety","Synonym"],
            ["12","1","","Acer rubrum var. drummondii","Variety","Synonym"],
            ["13","1","","Acer rubrum var drummondii","Variety","Orthographic"],
            ["14","2","","Acer rubrum var. drummondii","Variety","Synonym"],
            ["19","1","","Acer rubrum f. \"A\"","Form","Synonym"],
            ["20","3","1","Acer rubrum subsp. novum","Subspecies","Synonym"],
            ["15","1","","Invalid Acer name","Species","Invalid"],
            ["16","1","","Misapplied Acer name","Species","Misapplied"],
            ["17","1","","Illegitimate Acer name","Species","Illegitimate"],
            ["18","999","","Unmatched accepted synonym","Species","Synonym"],
        ]
        csv_path = self.root / "wcvp_names.csv"
        with csv_path.open("w", newline="", encoding="utf-8") as f:
            # Kew's pipe-delimited file does not quote fields; preserve literal quote characters.
            for row in rows:
                f.write("|".join(row) + "\n")
        self.archive = self.root / "wcvp.zip"
        with zipfile.ZipFile(self.archive, "w", compression=zipfile.ZIP_DEFLATED) as z:
            z.write(csv_path, "wcvp_names.csv")
        self.out = self.root / "plant_recon_content.db"
        self.properties = self.root / "db.properties"
        self.report = self.root / "report.json"

    def tearDown(self):
        self.temp.cleanup()

    def build(self, **kwargs):
        return MODULE.build(self.db, self.archive, self.out, self.properties, self.report, **kwargs)

    def test_only_accepted_synonym_and_orthographic_rows_are_indexed(self):
        report = self.build(expected_accepted_species=2, expected_alias_pairs=5)
        self.assertEqual(5, report["unique_taxon_alias_pairs"])
        self.assertEqual(5, report["new_alias_rows_added"])
        self.assertEqual(1, report["ambiguous_aliases_mapped_to_multiple_taxa"])
        self.assertEqual({"Illegitimate":1,"Invalid":1,"Misapplied":1}, report["excluded_status_counts_in_scope"])
        con = sqlite3.connect(self.out)
        aliases = con.execute("SELECT taxon_id,name FROM taxon_name WHERE kind='synonym' ORDER BY taxon_id,name").fetchall()
        self.assertEqual([
            ("acer_rubrum",'Acer rubrum f. "A"'),
            ("acer_rubrum","Acer rubrum subsp. novum"),
            ("acer_rubrum","Acer rubrum var drummondii"),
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
        self.assertEqual(("2026.12.na-wcvp1+synonyms1",),
                         con.execute("SELECT value FROM meta WHERE key='data_version'").fetchone())
        source = con.execute("SELECT title,url,license FROM source WHERE source_id='wcvp'").fetchone()
        self.assertEqual((MODULE.WCVP_TITLE,MODULE.WCVP_DOI,MODULE.WCVP_LICENSE), source)
        con.close()
        props = dict(line.split("=",1) for line in self.properties.read_text().splitlines())
        self.assertEqual("plant_recon_content.db", props["db.file"])
        self.assertEqual(MODULE.sha256(self.out), props["db.sha256"])
        self.assertEqual(report["database_sha256"], hashlib.sha256(self.out.read_bytes()).hexdigest())

    def test_unmapped_species_count_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "mapped=2; expected 3"):
            self.build(expected_accepted_species=3)

    def test_expected_alias_pair_count_fails_closed(self):
        with self.assertRaisesRegex(ValueError, "alias pairs=5; expected 6"):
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
