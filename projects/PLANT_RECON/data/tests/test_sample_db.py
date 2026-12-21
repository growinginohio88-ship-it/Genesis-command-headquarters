#!/usr/bin/env python3
"""Offline checks for the sample content DB: builds it, then runs the golden encyclopedia SQL
(emitted by the Kotlin QueryCompiler, verified in QueryTest.kt) against the real database.
Run: python3 -I data/tests/test_sample_db.py"""
import os
import sqlite3
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.dirname(HERE))
import build_sample_db  # noqa: E402

GOLDEN = os.path.join(ROOT, "android", "engine", "src", "test", "resources", "golden", "encyclopedia_queries.txt")
ASSET_DIR = os.path.join(ROOT, "android", "app", "src", "main", "assets", "db")


def golden_cases():
    cases, cur = [], None
    for line in open(GOLDEN, encoding="utf-8").read().splitlines():
        if line.startswith("### "):
            cur = {"id": line[4:].strip()}
            cases.append(cur)
        elif line.startswith("#") or not line.strip():
            continue
        else:
            k, _, v = line.partition(":")
            cur[k] = v[1:] if v.startswith(" ") else v
    return cases


class SampleDbTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp()
        cls.path, cls.sha = build_sample_db.build(cls.tmp)
        cls.con = sqlite3.connect(cls.path)

    @classmethod
    def tearDownClass(cls):
        cls.con.close()

    def q(self, sql, args=()):
        return self.con.execute(sql, args).fetchall()

    def test_golden_queries_return_expected_taxa(self):
        cases = golden_cases()
        self.assertGreaterEqual(len(cases), 6)
        for c in cases:
            args = c["args"].split("\t") if c.get("args") else []
            got = sorted(r[0] for r in self.q(c["sql"], args))
            want = sorted(filter(None, c.get("expect", "").split(",")))
            self.assertEqual(want, got, c["id"])

    def test_meta_and_versions(self):
        meta = dict(self.q("SELECT key, value FROM meta"))
        self.assertEqual("1", meta["schema_version"])
        self.assertTrue(meta["data_version"])

    def test_every_hazard_and_lookalike_is_sourced(self):
        known = {r[0] for r in self.q("SELECT source_id FROM source")}
        for (ids,) in self.q("SELECT source_ids FROM hazard UNION ALL SELECT source_ids FROM lookalike UNION ALL SELECT source_ids FROM disease_association"):
            parts = [p for p in ids.split(",") if p]
            self.assertTrue(parts)
            self.assertTrue(set(parts) <= known, ids)

    def test_missing_vs_absent_hazard_are_distinct(self):
        statuses = dict(self.q("SELECT taxon_id, hazard_status FROM safety"))
        self.assertEqual("not_assessed", statuses["acer_saccharum"])
        self.assertEqual("documented_hazards", statuses["conium_maculatum"])
        # No record claims absence of hazard without reviewed sources.
        self.assertEqual([], self.q("SELECT taxon_id FROM safety WHERE hazard_status='no_hazard_found_in_reviewed_sources' AND review_status='draft_unsourced'"))

    def test_dangerous_lookalikes_present_for_wild_carrot(self):
        rows = self.q("SELECT lookalike_taxon_id FROM lookalike WHERE taxon_id='daucus_carota' AND risk='dangerous'")
        self.assertEqual({"conium_maculatum", "cicuta_maculata"}, {r[0] for r in rows})

    def test_coverage_flags_are_honest(self):
        # No validated model ships in GF-001, so nothing may claim recognition support.
        self.assertEqual([], self.q("SELECT taxon_id FROM taxon WHERE coverage='recognition_supported'"))

    def test_bundled_asset_matches_source_content(self):
        bundled = os.path.join(ASSET_DIR, build_sample_db.DB_NAME)
        self.assertTrue(os.path.exists(bundled), "run data/build_sample_db.py")
        self.assertEqual(build_sample_db.logical_dump(self.path), build_sample_db.logical_dump(bundled),
                         "bundled DB is stale; rerun data/build_sample_db.py")
        props = dict(l.strip().split("=", 1) for l in open(os.path.join(ASSET_DIR, "db.properties")) if "=" in l)
        self.assertEqual(build_sample_db.sha256_file(bundled), props["db.sha256"])

    def test_fts_prefix_and_synonym(self):
        rows = self.q("SELECT DISTINCT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id WHERE name_fts MATCH ?", ("lycopersicon*",))
        self.assertEqual([("solanum_lycopersicum",)], rows)


if __name__ == "__main__":
    unittest.main(verbosity=1)
