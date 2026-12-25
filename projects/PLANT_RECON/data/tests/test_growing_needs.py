#!/usr/bin/env python3
"""Growing needs reach the right species, never a relative, and running twice changes nothing."""
import csv, shutil, sqlite3, sys, tempfile, unittest
from pathlib import Path
HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE.parent))
import apply_growing_needs as needs
CATALOG = HERE.parents[1] / "android/app/src/debug/assets/db"


def read(con, name):
    out = {}
    for k, v in con.execute("SELECT trait, value FROM trait JOIN taxon USING (taxon_id) WHERE scientific_name=? AND trait LIKE 'need%' ORDER BY 1, 2", (name,)):
        out.setdefault(k, []).append(v)
    return out


class GrowingNeeds(unittest.TestCase):
    def test_bundled_catalog(self):
        con = sqlite3.connect(f"file:{CATALOG}/plant_recon_content.db?mode=ro", uri=True)
        self.assertEqual({"need_water": ["low"], "need_shade": ["low"], "need_drought": ["high"], "need_wet_soil": ["none"], "need_fertility": ["low"],
                          "need_lime": ["medium"], "need_soil": ["coarse", "medium"], "need_ph": ["4.8-6.8"], "need_coldest_f": ["-33"]}, read(con, "Asclepias tuberosa"))
        self.assertEqual(["high"], read(con, "Tsuga canadensis")["need_shade"])
        self.assertEqual({}, read(con, "Asclepias purpurascens"))    # a relative USDA has no values for
        tomato = read(con, "Solanum lycopersicum")
        self.assertEqual((["Killed by frost"], ["5.5-7.5"]), (tomato["need_note_cold"], tomato["need_ph"]))
        self.assertEqual(0, con.execute("SELECT count(DISTINCT s.value) FROM (SELECT DISTINCT source_ids AS value FROM trait WHERE trait LIKE 'need%') s "
                                        "WHERE NOT EXISTS (SELECT 1 FROM source WHERE instr(s.value, source_id))").fetchone()[0])
        self.assertGreater(con.execute("SELECT count(DISTINCT taxon_id) FROM trait WHERE trait LIKE 'need%'").fetchone()[0], 1600)

    def test_repeat_is_stable_and_levels_are_known(self):
        with tempfile.TemporaryDirectory() as d:
            shutil.copytree(CATALOG, d, dirs_exist_ok=True); con = sqlite3.connect(f"{d}/plant_recon_content.db")
            before = con.execute("SELECT * FROM trait ORDER BY 1,2,3").fetchall(); needs.apply(con)
            after = con.execute("SELECT * FROM trait ORDER BY 1,2,3").fetchall(); con.close(); self.assertEqual(before, after)
        with open(needs.NEEDS, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                for k in ("water", "shade", "drought", "wet_soil", "fertility", "lime"):
                    self.assertIn(row[k], ("", "none", "low", "medium", "high"))
                self.assertTrue(not row["ph_min"] or 3 <= float(row["ph_min"]) <= float(row["ph_max"]) <= 11, row)


if __name__ == "__main__":
    unittest.main()
