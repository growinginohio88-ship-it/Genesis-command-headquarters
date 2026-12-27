#!/usr/bin/env python3
"""Growing the bundled catalog: one page per plant, sourced groups and names, and labels that match the pages."""
import csv
import shutil
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import extend_catalog as xc

DB = HERE.parents[1] / "android/app/src/debug/assets/db/plant_recon_content.db"
SEEN = "name kingdom phylum class order family genus wild planted states months".split()
CLASS = "class_index taxon_id name kingdom group genus_id genus family_id family order wild_us planted_us danger n_train n_val first_roster".split()


def seen(name, wild, planted, states="", months="", kingdom="plantae", phylum="Tracheophyta", cls="Magnoliopsida", order="", family=""):
    return dict(zip(SEEN, (name, kingdom, phylum, cls, order, family, name.split()[0], str(wild), str(planted), states, months)))


def write(path, head, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(head.split()); w.writerows(rows)


class ExtendCatalog(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory(); d = Path(cls.dir.name); db = d / "c.db"; shutil.copyfile(DB, db)
        write(d / "names.csv", "name accepted family life authors", [["Testa gardenia", "Testa gardenia", "Rosaceae", "perennial", "L."], ["Acer oldname", "Acer rubrum", "Sapindaceae", "tree", "L."], ["Testa twina", "Testa gardenia", "Rosaceae", "perennial", "L."]])
        write(d / "native.csv", "name native", [["Testa gardenia", "Asia;Europe"]]); write(d / "synonyms.csv", "synonym accepted", [["Testa vetus", "Testa gardenia"]])
        write(d / "usda.csv", "name common", [["Testa gardenia", "test\u2019s  flower"], ["Testa", "testflower"]]); write(d / "common.csv", "name common_name source source_id", [["Fungus testus", "Test cap", "wikidata", "Q1"]])
        rows = [seen("Acer rubrum", 100, 5, "OH PA", "4-10"), seen("Acer oldname", 10, 0, "NY", "5"), seen("Testa gardenia", 0, 40, "CA", "3-6"), seen("Testa twina", 5, 1, "CA", "4"),
                seen("Fungus testus", 50, 0, "OH", "9", "fungi", "Basidiomycota", "Agaricomycetes", "Agaricales", "Agaricaceae"), seen("Lichenus testus", 50, 0, "OH", "9", "fungi", "Ascomycota", "Lecanoromycetes", "Lecanorales", "Parmeliaceae"),
                seen("Muscus testus", 50, 0, "OH", "9", "plantae", "Bryophyta", "Bryopsida", "Hypnales", "Hypnaceae")]
        names = ["Acer rubrum", "Testa gardenia", "Testa twina", "Fungus testus"]
        with open(d / "classes.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, CLASS, restval=""); w.writeheader(); w.writerows({"class_index": i, "name": n, "kingdom": "fungi" if "Fungus" in n else "plantae"} for i, n in enumerate(names))
        real = xc.rows
        with mock.patch.object(xc, "rows", lambda p: [dict(r) for r in rows] if "na_sightings" in str(p) else real(p)), mock.patch.object(sys, "argv", ["x", "--db", str(db), "--facts", str(d), "--classes", str(d / "classes.csv"), "--labels", str(d / "labels.txt"), "--version", "test"]), mock.patch("builtins.print"):
            xc.main()
        cls.con = sqlite3.connect(db); cls.labels = (d / "labels.txt").read_text().splitlines()

    @classmethod
    def tearDownClass(cls):
        cls.con.close(); cls.dir.cleanup()

    def one(self, sql, *args):
        row = self.con.execute(sql, args).fetchone(); return row and (row[0] if len(row) == 1 else row)

    def test_two_names_of_one_plant_share_a_page_and_their_counts(self):
        self.assertIsNone(self.one("SELECT 1 FROM taxon WHERE scientific_name='Acer oldname'"))
        self.assertEqual(self.one("SELECT t.scientific_name FROM taxon_name n JOIN taxon t USING(taxon_id) WHERE n.name='Acer oldname' AND n.kind='synonym'"), "Acer rubrum")
        self.assertEqual(self.one("SELECT seen, wild, states, months FROM sighting WHERE taxon_id='acer_rubrum'"), (115, 110, " NY OH PA ", "4-10"))

    def test_names_the_photo_id_tells_apart_keep_their_own_pages(self):
        targets = [line.split("\t") for line in self.labels[1:]]
        self.assertEqual([t[2] for t in targets], ["taxon:acer_rubrum", "taxon:testa_gardenia", "taxon:testa_twina", "taxon:fungus_testus", "unsupported", "nonplant:other"])
        self.assertEqual(self.one("SELECT COUNT(*) FROM taxon WHERE coverage='recognition_supported' AND rank='species' AND taxon_id IN ('acer_rubrum','testa_gardenia','testa_twina','fungus_testus')"), 4)

    def test_garden_plant_says_where_it_comes_from(self):
        self.assertEqual(self.one("SELECT body FROM profile_text WHERE taxon_id='testa_gardenia' AND section='summary'").split(" family.")[1],
                         " It is grown in gardens or indoors in North America. Its home is Asia and Europe.")
        self.assertEqual(set(self.con.execute("SELECT region_code, status FROM distribution WHERE taxon_id='testa_gardenia'")), {("NA", "cultivated"), ("EU", "native"), ("ASIA", "native")})

    def test_groups_and_common_names(self):
        for taxon, group in (("fungus_testus", "mushroom"), ("lichenus_testus", "lichen"), ("muscus_testus", "moss")):
            self.assertEqual(self.one("SELECT category FROM taxon_category WHERE taxon_id=?", taxon), group)
        self.assertEqual(self.one("SELECT primary_common_name FROM taxon WHERE taxon_id='fungus_testus'"), "Test cap")
        self.assertEqual(self.one("SELECT primary_common_name FROM taxon WHERE taxon_id='testa_gardenia'"), "Test's flower")
        self.assertEqual(self.one("SELECT t.scientific_name FROM name_fts f JOIN taxon_name n ON n.name_id=f.docid JOIN taxon t USING(taxon_id) WHERE name_fts MATCH 'vetus'"), "Testa gardenia")

    def test_hazards_are_applied_but_never_marked_as_expert_approved(self):
        self.assertGreater(self.one("SELECT COUNT(DISTINCT taxon_id) FROM hazard"), 150)
        self.assertEqual(self.one("SELECT COUNT(*) FROM safety WHERE review_status LIKE '%expert%approved%'"), 0)


if __name__ == "__main__":
    unittest.main()
