import unittest
import sqlite3
import tempfile
from pathlib import Path
import build_na_encyclopedia as b
class T(unittest.TestCase):
    def test_categories_from_kew_words_only(self):
        self.assertEqual(b.categories("shrub or tree","Rosaceae"),["shrub","tree"])
        self.assertEqual(b.categories("subshrub","Rosaceae"),[])
        self.assertEqual(b.categories("climbing shrub","Fabaceae"),["shrub","vine"])
        self.assertEqual(b.categories("hydroperennial","Poaceae"),["aquatic","grass"])
        self.assertEqual(b.categories("","Asteraceae"),[])
    def test_binomial(self):
        self.assertEqual(b.binomial("Abutilon abutiloides (Jacq.) Garcke"),"abutilon abutiloides")
        self.assertIsNone(b.binomial("Rosaceae"))
    def test_summary_uses_only_given_facts(self):
        s=b.summary("Quercus alba","Fagaceae","tree",[("75","NWY"),("72","ONT")],"native")
        self.assertEqual(s,"Quercus alba is a tree in the Fagaceae family. It grows wild in eastern Canada and the northeastern US. It is native there.")
        s=b.summary("X y","Apiaceae","",[("63","HAW")],"introduced")
        self.assertIn("a plant in the Apiaceae family. It grows wild in Hawaii. It is not native",s)
        self.assertIn("an epiphyte" if False else "a plant that grows on other plants",b.summary("A b","Orchidaceae","epiphyte",[("80","CPI")],"native"))
class Forms(unittest.TestCase):
    def test_alternatives_kept(self):
        self.assertEqual(b.form_phrase("annual or biennial"),"plant that lives for one or two years")
        self.assertEqual(b.form_phrase("shrub or tree"),"plant that can grow as a shrub or a tree")
        self.assertEqual(b.form_phrase("tree"),"tree")
        self.assertEqual(b.form_phrase("perennial or weird"),"plant")
class HazardOverlay(unittest.TestCase):
    def test_exact_catalog_match_and_preserved_safety(self):
        with tempfile.TemporaryDirectory() as tmp:
            db, _ = b.sample.build(tmp)
            con = sqlite3.connect(db)
            try:
                con.execute("PRAGMA foreign_keys=ON")
                con.executemany("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)", [
                    ("test_kalmia", "Kalmia", None, "genus", "plantae", None, None, "encyclopedia_only", "source_cited_unreviewed"),
                    ("test_parsnip", "Pastinaca sativa", None, "species", "plantae", None, None, "encyclopedia_only", "source_cited_unreviewed"),
                    ("test_unknown", "Kalmia ficta", None, "species", "plantae", "test_kalmia", None, "encyclopedia_only", "source_cited_unreviewed"),
                ])
                old = con.execute("SELECT * FROM safety WHERE taxon_id='toxicodendron_radicans'").fetchone()
                report = b.apply_hazards(con)
                self.assertGreaterEqual(report["hazard_taxa_added"], 2)
                self.assertEqual(report["expert_approvals_added"], 0)
                self.assertEqual(con.execute("SELECT hazard_status,review_status FROM safety WHERE taxon_id='test_parsnip'").fetchone(),
                                 ("documented_hazards", "source_cited_unreviewed"))
                self.assertIsNone(con.execute("SELECT * FROM safety WHERE taxon_id='test_unknown'").fetchone())
                self.assertEqual(old, con.execute("SELECT * FROM safety WHERE taxon_id='toxicodendron_radicans'").fetchone())
                self.assertEqual([], con.execute("PRAGMA foreign_key_check").fetchall())
                count = con.execute("SELECT COUNT(*) FROM hazard").fetchone()
                b.apply_hazards(con)
                self.assertEqual(count, con.execute("SELECT COUNT(*) FROM hazard").fetchone())
                con.commit()
            finally:
                con.close()
if __name__=="__main__": unittest.main()