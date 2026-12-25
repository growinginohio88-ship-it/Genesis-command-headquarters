#!/usr/bin/env python3
"""Smoke-test exact and prefix offline lookup against the full WCVP synonym database."""
import argparse, re, sqlite3
from pathlib import Path


def exact(db, name):
    tokens = [x for x in re.split(r"[^a-z0-9]+", name.lower()) if len(x) > 1 and x not in {"or","and","not","near"}]
    expression = " ".join(f"{x}*" for x in tokens[:6])
    sql = ("SELECT DISTINCT t.scientific_name FROM taxon t JOIN taxon_name n ON n.taxon_id=t.taxon_id "
           "WHERE t.rank IN ('species','infraspecies') AND n.name=? COLLATE NOCASE "
           "AND n.name_id IN (SELECT docid FROM name_fts WHERE name_fts MATCH ?) "
           "ORDER BY t.scientific_name COLLATE NOCASE LIMIT 200")
    return db.execute(sql, (name, expression)).fetchall()


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--db", type=Path, required=True)
    a = p.parse_args()
    con = sqlite3.connect(f"file:{a.db}?mode=ro", uri=True)
    expected = exact(con, "Utricularia kaieteurensis")
    assert expected == [("Utricularia hirtella",)], f"unexpected exact WCVP alias result: {expected}"
    curated = exact(con, "Rhus radicans")
    assert curated == [("Toxicodendron radicans",)], f"curated synonym lookup changed: {curated}"
    prefix = con.execute("SELECT DISTINCT t.scientific_name FROM taxon t JOIN taxon_name n ON n.taxon_id=t.taxon_id "
                         "JOIN name_fts f ON f.docid=n.name_id WHERE name_fts MATCH ? ORDER BY t.scientific_name",
                         ("kaieteurensis*",)).fetchall()
    assert ("Utricularia hirtella",) in prefix, f"WCVP prefix lookup missing accepted taxon: {prefix}"
    assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    con.close()
    print("WCVP exact-name, prefix and curated-synonym search: PASS")


if __name__ == "__main__":
    main()
