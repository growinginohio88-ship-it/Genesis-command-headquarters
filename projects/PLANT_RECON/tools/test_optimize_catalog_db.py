#!/usr/bin/env python3
import sqlite3
import tempfile
import unittest
from pathlib import Path

import optimize_catalog_db as opt


SCHEMA = Path(__file__).resolve().parent.parent / "data" / "schema" / "v1.sql"


def build_tiny(path: Path) -> None:
    con = sqlite3.connect(path)
    con.executescript(SCHEMA.read_text(encoding="utf-8"))
    con.execute("INSERT INTO meta VALUES ('schema_version','1')")
    con.execute(
        "INSERT INTO source VALUES ('wcvp','WCVP','Kew','https://powo.science.kew.org/','CC BY 3.0','names','2026-12-19')"
    )
    con.execute(
        "INSERT INTO taxon VALUES ('acer','Acer',NULL,'genus','plantae',NULL,NULL,'encyclopedia_only','source_cited_unreviewed')"
    )
    con.execute(
        "INSERT INTO taxon VALUES ('acer_rubrum','Acer rubrum',NULL,'species','plantae','acer','Red maple','encyclopedia_only','source_cited_unreviewed')"
    )
    con.execute("INSERT INTO taxon_name VALUES (1,'acer','Acer','accepted')")
    con.execute("INSERT INTO taxon_name VALUES (2,'acer_rubrum','Acer rubrum','accepted')")
    con.execute("INSERT INTO taxon_name VALUES (3,'acer_rubrum','Red maple','common')")
    con.execute("INSERT INTO name_fts(docid, name) VALUES (1,'Acer')")
    con.execute("INSERT INTO name_fts(docid, name) VALUES (2,'Acer rubrum')")
    con.execute("INSERT INTO name_fts(docid, name) VALUES (3,'Red maple')")
    con.execute("INSERT INTO taxon_category VALUES ('acer_rubrum','tree')")
    con.execute("INSERT INTO distribution VALUES ('acer_rubrum','NA','native','wcvp')")
    con.execute("INSERT INTO trait VALUES ('acer_rubrum','growth_habit','tree','wcvp')")
    con.execute(
        "INSERT INTO profile_text VALUES ('acer_rubrum','summary','Acer rubrum is a tree.','wcvp')"
    )
    con.commit()
    con.close()


class OptimizeCatalogTests(unittest.TestCase):
    def test_optimization_preserves_content_and_search(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            root = Path(tmp)
            source = root / "source #1.db"
            output = root / "optimized.db"
            build_tiny(source)
            report = opt.optimize_database(source, output)
            self.assertTrue(report["logical_content_unchanged"])
            self.assertTrue(report["search_results_unchanged"])
            self.assertEqual(report["species"], 1)
            self.assertEqual(report["integrity_check"], "ok")
            con = sqlite3.connect(output)
            try:
                self.assertIn(
                    "WITHOUT ROWID",
                    con.execute(
                        "SELECT sql FROM sqlite_master WHERE name='profile_text'"
                    ).fetchone()[0],
                )
                self.assertIn(
                    'content="taxon_name"',
                    con.execute(
                        "SELECT sql FROM sqlite_master WHERE name='name_fts'"
                    ).fetchone()[0],
                )
                hits = con.execute(
                    "SELECT n.taxon_id FROM taxon_name n JOIN name_fts f ON f.docid=n.name_id "
                    "WHERE name_fts MATCH 'maple*'"
                ).fetchall()
                self.assertEqual(hits, [("acer_rubrum",)])
                self.assertEqual(
                    con.execute(
                        "SELECT body FROM profile_text WHERE taxon_id='acer_rubrum'"
                    ).fetchone()[0],
                    "Acer rubrum is a tree.",
                )
            finally:
                con.close()

    def test_refuses_to_overwrite_source(self):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            source = Path(tmp) / "source.db"
            build_tiny(source)
            with self.assertRaises(ValueError):
                opt.optimize_database(source, source)


if __name__ == "__main__":
    unittest.main()
