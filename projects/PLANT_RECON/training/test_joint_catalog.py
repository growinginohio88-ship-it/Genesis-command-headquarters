"""Regression against the actual bundled encyclopedia schema, not a newer sample schema."""
import csv
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path
from joint_catalog import integrate

class JointCatalogTest(unittest.TestCase):
    def test_exact_mapping_and_missing_taxon_without_invented_distribution(self):
        base=Path(__file__).resolve().parents[1]/"android/app/src/debug/assets/db/plant_recon_content.db"
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            db=root/"catalog.db"
            shutil.copyfile(base,db)
            con=sqlite3.connect(db)
            original=con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]
            existing=con.execute("SELECT taxon_id,scientific_name FROM taxon WHERE rank='species' AND kingdom='plantae' AND scientific_name='Acer rubrum'").fetchone()
            self.assertIsNotNone(existing)
            missing="Genesis test-only specimen"
            self.assertIsNone(con.execute("SELECT 1 FROM taxon WHERE scientific_name=?",(missing,)).fetchone())
            con.close()
            labels=root/"labels.tsv"
            labels.write_text("#plant-recon-labelmap format=1 version=test\n0\tAcer rubrum\ttaxon:acer_rubrum\n1\t"+missing+"\ttaxon:missing_test\n2\tunsupported\tunsupported\n3\tnonplant\tnonplant:other\n")
            classes=[
                {"class_index":"0","name":"Acer rubrum","kingdom":"plantae","genus":"Acer","family":"Sapindaceae"},
                {"class_index":"1","name":missing,"kingdom":"fungi","genus":"Genesis test genus","family":"Genesis test family"},
            ]
            rewritten,report=integrate(db,classes,labels,root/"report.json")
            self.assertEqual(rewritten[0].split("\t")[2],"taxon:"+existing[0])
            tid=rewritten[1].split("\t")[2].removeprefix("taxon:")
            self.assertNotEqual(tid,"unsupported")
            self.assertEqual(report["new_species"],1)
            self.assertEqual(report["staged_species"],original+1)
            con=sqlite3.connect(db)
            self.assertEqual(con.execute("SELECT kingdom,review_status,coverage FROM taxon WHERE taxon_id=?",(tid,)).fetchone(),("fungi","source_cited_unreviewed","encyclopedia_only"))
            self.assertIsNone(con.execute("SELECT status FROM distribution WHERE taxon_id=?",(tid,)).fetchone())
            self.assertEqual(con.execute("PRAGMA foreign_key_check").fetchall(),[])
            self.assertEqual(con.execute("PRAGMA integrity_check").fetchone()[0],"ok")
            con.close()

if __name__=="__main__":
    unittest.main()
