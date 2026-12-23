#!/usr/bin/env python3
"""Hazard overlay taxonomy resolution. Does not approve safety records."""
import sqlite3
import tempfile
import unittest
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import apply_catalog_hazards as hazards


def _db():
    con = sqlite3.connect(":memory:")
    con.executescript(
        """
        CREATE TABLE taxon (
            taxon_id TEXT PRIMARY KEY, scientific_name TEXT, authorship TEXT, rank TEXT,
            kingdom TEXT, parent_id TEXT, primary_common_name TEXT, coverage TEXT, review_status TEXT
        );
        CREATE TABLE taxon_name (
            name_id INTEGER PRIMARY KEY, taxon_id TEXT, name TEXT, kind TEXT
        );
        CREATE TABLE safety (taxon_id TEXT PRIMARY KEY, hazard_status TEXT, review_status TEXT);
        CREATE TABLE source (
            source_id TEXT PRIMARY KEY, title TEXT, publisher TEXT, url TEXT,
            license TEXT, usage TEXT, accessed TEXT
        );
        CREATE TABLE hazard (
            hazard_id INTEGER PRIMARY KEY, taxon_id TEXT, summary TEXT, severity TEXT,
            parts TEXT, sources TEXT
        );
        CREATE TABLE hazard_route (hazard_id INTEGER, route TEXT);
        CREATE TABLE hazard_affected (hazard_id INTEGER, affected TEXT);
        """
    )
    con.execute(
        "INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
        ("atropa_bella_donna", "Atropa bella-donna", None, "species", "plantae", None, None,
         "encyclopedia_only", "source_cited_unreviewed"),
    )
    con.execute(
        "INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
        ("toxicodendron_radicans", "Toxicodendron radicans", None, "species", "plantae", None, None,
         "encyclopedia_only", "source_cited_unreviewed"),
    )
    con.execute(
        "INSERT INTO taxon_name VALUES (1,'toxicodendron_radicans','Rhus radicans','synonym')"
    )
    return con


class ResolveTaxonomy(unittest.TestCase):
    def test_exact_match(self):
        con = _db()
        tid, method, accepted = hazards.resolve_catalog_taxon(con, "Toxicodendron radicans", "species")
        self.assertEqual((tid, method, accepted), ("toxicodendron_radicans", "exact", "Toxicodendron radicans"))

    def test_verified_alias_atropa_bella_donna(self):
        con = _db()
        tid, method, accepted = hazards.resolve_catalog_taxon(con, "Atropa belladonna", "species")
        self.assertEqual(tid, "atropa_bella_donna")
        self.assertEqual(method, "verified_alias")
        self.assertEqual(accepted, "Atropa bella-donna")

    def test_catalog_synonym_same_rank(self):
        con = _db()
        tid, method, accepted = hazards.resolve_catalog_taxon(con, "Rhus radicans", "species")
        self.assertEqual((tid, method), ("toxicodendron_radicans", "catalog_synonym"))
        self.assertEqual(accepted, "Toxicodendron radicans")

    def test_common_name_is_not_used(self):
        con = _db()
        con.execute("INSERT INTO taxon_name VALUES (2,'atropa_bella_donna','deadly nightshade','common')")
        tid, method, _ = hazards.resolve_catalog_taxon(con, "deadly nightshade", "species")
        self.assertIsNone(tid)
        self.assertEqual(method, "absent_from_catalog")

    def test_absent_fungus_stays_unmatched(self):
        con = _db()
        tid, method, _ = hazards.resolve_catalog_taxon(con, "Lepiota subincarnata", "species")
        self.assertIsNone(tid)
        self.assertEqual(method, "absent_from_catalog")

    def test_overlay_records_alias_and_does_not_approve(self):
        con = _db()
        registry = {
            "version": "test",
            "sources": [{"id": "poison_org_plants", "title": "t", "publisher": "p", "license": "facts"}],
            "taxa": [{
                "name": "Atropa belladonna", "rank": "species",
                "hazards": [{
                    "summary": "Deadly nightshade is poisonous.", "severity": "severe",
                    "parts": "all parts", "routes": ["ingestion"], "affected": ["humans"],
                    "sources": "poison_org_plants",
                }],
            }],
        }
        report = hazards.apply_hazards(con, registry)
        self.assertEqual(report["hazard_taxa_added"], 1)
        self.assertEqual(report["expert_approvals_added"], 0)
        self.assertEqual(report["taxonomy_resolutions"][0]["taxon_id"], "atropa_bella_donna")
        self.assertEqual(
            con.execute("SELECT hazard_status, review_status FROM safety WHERE taxon_id='atropa_bella_donna'").fetchone(),
            ("documented_hazards", "source_cited_unreviewed"),
        )


if __name__ == "__main__":
    unittest.main()
