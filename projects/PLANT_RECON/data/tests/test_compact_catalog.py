#!/usr/bin/env python3
"""compact_catalog.py must restore the bundled catalogs exactly, and must notice when it does not."""
import os, shutil, sqlite3, sys, tempfile, unittest
from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent))
import compact_catalog as cc
APP = HERE.parents[1] / "android/app/src"


class CompactCatalog(unittest.TestCase):
    def round_trip(self, source, d):
        small, back = os.path.join(d, "s.db"), os.path.join(d, "b.db")
        cc.compact(source, small); shutil.copyfile(small, back); cc.expand(back); cc.assert_same(source, back)
        return small, back

    def test_bundled_catalogs(self):
        for kind in ("main", "debug"):
            db = APP / kind / "assets/db/plant_recon_content.db"
            if db.is_file():
                with self.subTest(kind), tempfile.TemporaryDirectory() as d:
                    small, _ = self.round_trip(db, d)
                    if kind == "debug":     # the 200 KB sample is mostly empty pages either way
                        self.assertLess(os.path.getsize(small), .4 * db.stat().st_size)

    def test_odd_rows_survive(self):
        with tempfile.TemporaryDirectory() as d:
            db = os.path.join(d, "a.db"); shutil.copyfile(APP / "main/assets/db/plant_recon_content.db", db); con = sqlite3.connect(db)
            # The sample predates the storage-optimized layout of the full catalog; give it that layout here.
            sql = con.execute("SELECT sql FROM sqlite_master WHERE name='profile_text'").fetchone()[0]
            con.execute("CREATE TEMP TABLE keep AS SELECT * FROM profile_text"); con.execute("DROP TABLE profile_text")
            con.execute(sql.rstrip().rstrip(";") + " WITHOUT ROWID"); con.execute("INSERT INTO profile_text SELECT * FROM keep")
            con.executemany("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)", [
                ("zzaceae", "Zzaceae", None, "family", "plantae", None, None, "encyclopedia_only", "draft_unsourced"),
                ("odd-id", "Élan ×vital", "L.", "species", "plantae", "zzaceae", "It's odd", "encyclopedia_only", "draft_unsourced"),
                ("zz_plain", "Zz plain", None, "species", "plantae", "odd-id", None, "encyclopedia_only", "draft_unsourced")])
            con.executemany("INSERT INTO taxon_name(taxon_id,name,kind) VALUES (?,?,?)", [
                ("odd-id", "Élan ×vital", "accepted"), ("odd-id", "It's odd", "common"), ("odd-id", "Élan ×vital", "synonym"), ("zz_plain", "Other", "accepted")])
            con.executemany("INSERT INTO profile_text VALUES (?,?,?,?)", [
                ("odd-id", "summary", "Élan ×vital is a herb in the Zzaceae family. It is in the Zzaceae family.", "wcvp"),
                ("zz_plain", "summary", "Zz plain is a herb in the shade in the Unknown family.", "")])
            con.execute("INSERT INTO name_fts(name_fts) VALUES('rebuild')"); con.commit(); con.close()
            small, back = self.round_trip(db, d)
            self.assertEqual(1, sqlite3.connect(small).execute("SELECT COUNT(*) FROM c_sentence").fetchone()[0])
            con = sqlite3.connect(back); con.execute("UPDATE taxon SET primary_common_name='changed' WHERE taxon_id='zz_plain'"); con.commit(); con.close()
            with self.assertRaises(ValueError):
                cc.assert_same(db, back)

    def test_lost_rows_are_refused(self):
        with tempfile.TemporaryDirectory() as d:
            small = os.path.join(d, "s.db"); cc.compact(APP / "main/assets/db/plant_recon_content.db", small)
            con = sqlite3.connect(small); con.execute("DELETE FROM c_hazard WHERE k=(SELECT MIN(k) FROM c_hazard)"); con.commit(); con.close()
            with self.assertRaises(ValueError):
                cc.expand(small)


if __name__ == "__main__":
    unittest.main()
