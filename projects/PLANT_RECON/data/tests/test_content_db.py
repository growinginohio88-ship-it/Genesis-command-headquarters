#!/usr/bin/env python3
"""Content DB builder: model classes become recognition-supported taxa with hierarchy, names and the
genus-level hazard safety net. Run: python3 -I data/tests/test_content_db.py"""
import os
import sqlite3
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import build_content_db  # noqa: E402

CLASSES = """class_index,taxon_id,name,kingdom,group,genus_id,genus,family_id,family,order,na_observations,n_train,n_val,n_test,forced,slug,common_name
0,1,Acer rubrum,plantae,dicots,10,Acer,11,Sapindaceae,Sapindales,9000,100,10,10,0,acer_rubrum,Red maple
1,2,Toxicodendron radicans,plantae,dicots,20,Toxicodendron,21,Anacardiaceae,Sapindales,8000,100,10,10,1,toxicodendron_radicans,Eastern poison ivy
2,3,Amanita bisporigera,fungi,fungi,30,Amanita,31,Amanitaceae,Agaricales,700,60,5,5,1,amanita_bisporigera,Eastern destroying angel
3,4,Polytrichum juniperinum,plantae,mosses,40,Polytrichum,41,Polytrichaceae,Polytrichales,500,60,5,5,0,polytrichum_juniperinum,Juniper haircap moss
"""


class ContentDbTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        d = tempfile.mkdtemp()
        p = os.path.join(d, "classes.csv")
        with open(p, "w", encoding="utf-8") as f:
            f.write(CLASSES)
        cls.path, cls.info = build_content_db.build(p, os.path.join(d, "out"))
        cls.con = sqlite3.connect(cls.path)

    @classmethod
    def tearDownClass(cls):
        cls.con.close()

    def q(self, sql, *a):
        return self.con.execute(sql, a).fetchall()

    def test_every_class_is_recognition_supported_species_with_parent(self):
        rows = self.q("SELECT taxon_id, rank, parent_id, coverage FROM taxon WHERE taxon_id IN ('acer_rubrum','amanita_bisporigera','polytrichum_juniperinum','toxicodendron_radicans')")
        self.assertEqual(4, len(rows))
        for tid, rank, parent, cov in rows:
            self.assertEqual(("species", "recognition_supported"), (rank, cov), tid)
            self.assertIsNotNone(parent, tid)
        self.assertEqual(4, self.info["recognition_supported"])

    def test_genus_hazard_safety_net_present(self):
        status = dict(self.q("SELECT taxon_id, hazard_status FROM safety"))
        for g in ("amanita", "toxicodendron", "cicuta", "conium", "datura", "taxus"):
            self.assertEqual("documented_hazards", status.get(g), g)
        self.assertEqual("amanita", self.q("SELECT parent_id FROM taxon WHERE taxon_id='amanita_bisporigera'")[0][0])

    def test_curated_sample_record_not_overwritten(self):
        n = self.q("SELECT COUNT(*) FROM hazard WHERE taxon_id='toxicodendron_radicans'")[0][0]
        self.assertEqual(2, n)

    def test_every_hazard_cites_known_sources(self):
        known = {r[0] for r in self.q("SELECT source_id FROM source")}
        for (ids,) in self.q("SELECT source_ids FROM hazard UNION ALL SELECT source_ids FROM lookalike"):
            self.assertTrue(set(filter(None, ids.split(","))) <= known, ids)

    def test_no_safe_or_edible_claims(self):
        for (s,) in self.q("SELECT summary FROM hazard"):
            low = s.lower()
            self.assertNotIn("edible", low)
            self.assertFalse("safe" in low and "not" not in low, s)

    def test_common_names_searchable_and_categories(self):
        hits = self.q("SELECT DISTINCT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id WHERE name_fts MATCH ?", "name:destroy*")
        self.assertEqual([("amanita_bisporigera",)], hits)
        self.assertIn(("polytrichum_juniperinum",), self.q("SELECT taxon_id FROM taxon_category WHERE category='moss'"))

    def test_existing_curated_taxa_receive_model_names_and_presence(self):
        hits = self.q(
            "SELECT DISTINCT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id WHERE name_fts MATCH ?",
            "name:eastern* AND name:poison*",
        )
        self.assertEqual([("toxicodendron_radicans",)], hits)
        self.assertIn(("NA", "recorded"), self.q(
            "SELECT region_code, status FROM distribution WHERE taxon_id='toxicodendron_radicans'"
        ))

    def test_foreign_keys_and_integrity(self):
        self.assertEqual([], self.q("PRAGMA foreign_key_check"))
        self.assertEqual([("ok",)], self.q("PRAGMA integrity_check"))


if __name__ == "__main__":
    unittest.main(verbosity=1)
