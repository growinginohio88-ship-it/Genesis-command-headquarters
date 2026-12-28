#!/usr/bin/env python3
"""Grow the vascular-plant catalog into a field guide of what people really meet in North America.

    extend_catalog.py --db plant_recon_content.db --facts DIR --classes classes.csv --labels labels.txt --version V [--report F]

The base catalog holds every wild vascular plant Kew lists for North America, but hardly any fungi, lichens, mosses or
garden plants, and says nothing about where or when a plant is met.  This adds, in place:
  * plants, fungi, lichens, mosses and algae seen wild or planted in the US, Canada or Mexico (na_sightings.csv.gz);
  * how often, in which states and provinces, and in which months people record each species;
  * synonyms, common names (genera too), where garden plants come from, and field-guide groups;
  * the sourced hazard registry.
It also writes the photo ID's label file: every class points at one page, and no two classes share one.

Facts come from tools/fetch_name_facts.py (WCVP, USDA PLANTS, Wikidata) and iNaturalist Open Data counts.  A plant
known under two names gets one page: the name Kew accepts, with the other as a synonym.
"""
import argparse
import collections
import csv
import gzip
import json
import re
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "tools")]
import open_names  # noqa: E402
from apply_catalog_hazards import apply_hazards  # noqa: E402
from build_na_encyclopedia import categories, form_phrase  # noqa: E402

LICHEN_CLASSES = {"Lecanoromycetes", "Arthoniomycetes", "Lichinomycetes", "Candelariomycetes", "Coniocybomycetes"}
LICHEN_ORDERS = {"Verrucariales", "Pyrenulales", "Trypetheliales", "Strigulales", "Monoblastiales", "Mycocaliciales", "Lichenostigmatales"}
LICHEN_GENERA = {"Dictyonema", "Cora", "Lichenomphalia", "Multiclavula", "Sulzbacheromyces", "Lepidostroma", "Racodium", "Cystocoleus", "Lepraria"}
MUSHROOM_CLASSES = {"Agaricomycetes", "Pezizomycetes", "Dacrymycetes", "Geoglossomycetes", "Tremellomycetes"}
WOODY = {"tree", "shrub", "grass", "fern"}
GRASSLIKE = {"Poaceae", "Cyperaceae", "Juncaceae"}
REGION = {"Europe": "EU", "Asia": "ASIA", "Africa": "AFRICA", "Australia and New Zealand": "AU_NZ", "South America": "S_AM"}
SOURCES = [
    ("inat_open", "iNaturalist Open Data: sightings", "iNaturalist, on the AWS Registry of Open Data", "https://registry.opendata.aws/inaturalist-open-data/",
     "Counts of public observations; photos are credited separately", "species list for fungi, lichens, mosses and garden plants; states, months and how often people record a species", "2026-12-27"),
    ("wikidata", "Wikidata: taxon common names", "Wikidata contributors", "https://www.wikidata.org/", "CC0 1.0", "English common names", "2026-12-27"),
]


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", s.lower().replace("×", "")).strip("_")


def rows(path):
    f = gzip.open(path, "rt", encoding="utf-8", newline="") if str(path).endswith(".gz") else open(path, encoding="utf-8", newline="")
    with f:
        return list(csv.DictReader(f))


def kind_of(r):
    """(what to call it, field-guide group) for everything that is not a flowering plant, conifer or fern."""
    p, c = r["phylum"], r["class"]
    if r["kingdom"] == "fungi":
        if c in LICHEN_CLASSES or r["order"] in LICHEN_ORDERS or r["genus"] in LICHEN_GENERA:
            return "a lichen", "lichen"
        return ("a mushroom or similar fungus", "mushroom") if c in MUSHROOM_CLASSES else ("a fungus", None)
    return {"Bryophyta": ("a moss", "moss"), "Marchantiophyta": ("a liverwort", None), "Anthocerotophyta": ("a hornwort", None),
            "Rhodophyta": ("a red alga", "aquatic"), "Chlorophyta": ("a green alga", "aquatic"), "Charophyta": ("a green alga", "aquatic")}.get(p)


def tidy(name):
    name = re.sub(r"\s+", " ", name.replace("\u2019", "'")).strip(" .,;")
    return name[:1].upper() + name[1:]


class Catalog:
    def __init__(self, con):
        self.con = con; self.ids = {t for t, in con.execute("SELECT taxon_id FROM taxon")}; self.at = {}
        for t, n, r, k in con.execute("SELECT taxon_id, scientific_name, rank, kingdom FROM taxon ORDER BY taxon_id DESC"):
            self.at[n, r, k] = t                               # the first id wins when two entries share a name
        self.next = con.execute("SELECT MAX(name_id) FROM taxon_name").fetchone()[0]
        self.names = set(con.execute("SELECT taxon_id, name, kind FROM taxon_name")); self.stats = collections.Counter()

    def name(self, tid, name, kind):
        if (tid, name, kind) not in self.names:
            self.next += 1; self.names.add((tid, name, kind)); self.con.execute("INSERT INTO taxon_name VALUES (?,?,?,?)", (self.next, tid, name, kind)); self.stats["names_" + kind] += 1

    def add(self, name, rank, kingdom, parent=None, authors=None):
        if (name, rank, kingdom) in self.at:
            return self.at[name, rank, kingdom]
        tid = slug(name)[:60]
        if tid in self.ids:
            tid += "_" + kingdom
        assert tid not in self.ids, tid
        self.con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)", (tid, name, authors or None, rank, kingdom, parent, None, "encyclopedia_only", "source_cited_unreviewed"))
        self.ids.add(tid); self.at[name, rank, kingdom] = tid; self.name(tid, name, "accepted"); self.stats["new_" + rank] += 1
        return tid


def merge(a, b):
    """Two names, one plant: add the counts, join the places, keep the season of the name people use more."""
    lead = a if a["n"] >= b["n"] else b
    return {**lead, "wild": a["wild"] + b["wild"], "planted": a["planted"] + b["planted"], "n": a["n"] + b["n"], "states": " ".join(sorted(set(a["states"].split()) | set(b["states"].split())))}


def extend(con, facts, classes, sightings):
    cat = Catalog(con); con.executemany("INSERT OR IGNORE INTO source VALUES (?,?,?,?,?,?,?)", SOURCES)
    con.execute("CREATE TABLE sighting (taxon_id TEXT PRIMARY KEY REFERENCES taxon(taxon_id), seen INTEGER NOT NULL, wild INTEGER NOT NULL, states TEXT NOT NULL, months TEXT NOT NULL) WITHOUT ROWID")
    accepted = {r["name"]: r for r in rows(facts / "names.csv")}; native = {r["name"]: r["native"].split(";") for r in rows(facts / "native.csv")}
    order = {c["name"]: i for i, c in enumerate(classes)}; page = {}; taken = {}; seen = {}

    # One page per plant. The photo ID's own classes choose first, exact names before renamed ones, common before rare.
    listed = {r["name"] for r in sightings}
    sightings = sightings + [dict(name=c["name"], kingdom=c["kingdom"], phylum="", **{"class": ""}, order=c["order"], family=c["family"], genus=c["genus"], wild=c["wild_us"], planted=c["planted_us"], states="", months="") for c in classes if c["name"] not in listed]
    for r in sightings:
        r["wild"], r["planted"] = int(r["wild"]), int(r["planted"]); r["n"] = r["wild"] + r["planted"]
    exact = lambda r: (r["name"], "species", r["kingdom"]) in cat.at
    for r in sorted(sightings, key=lambda r: (r["name"] not in order, not exact(r), -r["n"], r["name"])):
        name, k = r["name"], r["kingdom"]; fact = accepted.get(name) or {}; other = fact.get("accepted") or ""; tid = cat.at.get((name, "species", k))
        if not tid and other and (other, "species", k) in cat.at:
            t = cat.at[other, "species", k]
            if name not in order or t not in taken:            # otherwise the photo ID tells the two apart, so both keep a page
                tid = t; cat.name(t, name, "synonym")
        if not tid:
            use = other if other and name not in order else name
            family = fact.get("family") or r["family"] or "Unplaced"; genus = use.replace("× ", "").split()[0] if use.startswith("×") else use.split()[0]
            fam = cat.add(family, "family", k); tid = cat.add(use, "species", k, cat.add(genus, "genus", k, fam), fact.get("authors"))
            if use != name:
                cat.name(tid, name, "synonym")
            describe(con, cat, tid, use, k, family, r, fact, native.get(other) or native.get(name) or [])
        if name in order:
            assert tid not in taken, (name, taken[tid]); taken[tid] = name; page[name] = tid
        seen[tid] = merge(seen[tid], r) if tid in seen else r
    con.executemany("INSERT INTO sighting VALUES (?,?,?,?,?)", ((t, r["n"], r["wild"], " " + r["states"] + " " if r["states"] else "", r["months"]) for t, r in sorted(seen.items()) if r["n"]))
    return cat, page, seen, native


def describe(con, cat, tid, name, kingdom, family, r, fact, native):
    special = kind_of(r); life = fact.get("life") or ""; source = "inat_open"
    if special:
        what, group = special; groups = [group] if group else []
    else:
        phrase = form_phrase(life) if life else "plant"; what = ("an " if phrase[0] in "aeiou" else "a ") + phrase; groups = categories(life, family); source = "wcvp,inat_open" if fact.get("family") else source
    away = [n for n in native if n != "North America"]; here = "North America" in native
    if r["wild"] >= (2 if kingdom == "fungi" else 3):
        tail = " It is found growing wild in North America."
        tail += " It is not native there." if native and not here else ""
        status = "native" if here else "introduced" if native else None
    else:
        tail = " It is grown in gardens or indoors in North America."; status = "native" if here else "cultivated"
    if native and not here and away:
        tail += " Its home is " + (", ".join(away[:-1]) + " and " + away[-1] if len(away) > 1 else away[0]) + "."
    con.execute("INSERT INTO profile_text VALUES (?,?,?,?)", (tid, "summary", f"{name} is {what} in the {family} family.{tail}", source))
    con.executemany("INSERT OR IGNORE INTO taxon_category VALUES (?,?)", [(tid, g) for g in groups])
    if status:
        con.execute("INSERT INTO distribution VALUES (?,?,?,?)", (tid, "NA", status, source))
    if life:
        con.execute("INSERT INTO trait VALUES (?,?,?,?)", (tid, "growth_habit", life, "wcvp"))
        con.executemany("INSERT INTO trait VALUES (?,?,?,?)", [(tid, "life_cycle", w, "wcvp") for w in ("annual", "biennial", "perennial") if re.search(rf"\b{w}\b", life)])


def finish(con, cat, facts, sightings, seen, native):
    # Drafts that were waiting for a source.
    accepted = {r["name"]: r for r in rows(facts / "names.csv")}; by = {r["name"]: r for r in sightings}
    for tid, name, kingdom, family in con.execute("SELECT s.taxon_id, s.scientific_name, s.kingdom, f.scientific_name FROM taxon s JOIN taxon g ON g.taxon_id=s.parent_id LEFT JOIN taxon f ON f.taxon_id=g.parent_id WHERE s.rank='species' AND s.review_status='draft_unsourced'").fetchall():
        if name not in by:
            continue
        fact = accepted.get(name) or {}; r = by[name]
        for t in ("profile_text", "distribution", "habitat", "seasonality"):
            con.execute(f"DELETE FROM {t} WHERE taxon_id=? AND source_ids=''", (tid,))
        con.execute("DELETE FROM trait WHERE taxon_id=? AND source_ids=''", (tid,)); con.execute("DELETE FROM taxon_category WHERE taxon_id=?", (tid,))
        describe(con, cat, tid, name, kingdom, fact.get("family") or r["family"] or family, r, fact, native.get(name) or [])
        con.execute("UPDATE taxon SET review_status='source_cited_unreviewed' WHERE taxon_id=?", (tid,)); con.execute("UPDATE safety SET review_status='source_cited_unreviewed' WHERE taxon_id=?", (tid,)); cat.stats["drafts_sourced"] += 1

    # A genus or family is a name, not a claim; once its species are sourced it is no draft either.
    con.execute("UPDATE taxon SET review_status='source_cited_unreviewed' WHERE rank<>'species' AND review_status='draft_unsourced'")

    # Other names people may type. Old names of plants nobody has recorded would add 25 MB on the phone and help no one.
    species = {n: t for (n, r, k), t in cat.at.items() if r == "species" and k == "plantae"}
    for r in rows(facts / "synonyms.csv"):
        if species.get(r["accepted"]) in seen and r["synonym"] not in species:
            cat.name(species[r["accepted"]], r["synonym"], "synonym")
    usda = {r["name"]: r["common"] for r in rows(facts / "usda.csv")}; wiki = {r["name"]: r["common_name"] for r in rows(facts / "common.csv")}; ours = open_names.load()
    also = collections.defaultdict(list)
    for t, n in con.execute("SELECT taxon_id, name FROM taxon_name WHERE kind='synonym'"):
        also[t].append(n)
    for tid, name, rank in con.execute("SELECT taxon_id, scientific_name, rank FROM taxon WHERE primary_common_name IS NULL AND rank IN ('species','genus')").fetchall():
        tries = [name] + (also[tid] if rank == "species" else [])
        common = next((d[n] for n in tries for d in (ours, usda, wiki) if d.get(n)), None)
        if common and tidy(common).lower() != name.lower():
            con.execute("UPDATE taxon SET primary_common_name=? WHERE taxon_id=?", (tidy(common), tid)); cat.name(tid, tidy(common), "common"); cat.stats["common_" + rank] += 1

    # Where plants that are not from here come from, and field-guide groups people browse by.
    for tid, name in con.execute("SELECT t.taxon_id, t.scientific_name FROM taxon t JOIN distribution d ON d.taxon_id=t.taxon_id AND d.region_code='NA' WHERE t.rank='species' AND d.status IN ('introduced','cultivated')").fetchall():
        con.executemany("INSERT OR IGNORE INTO distribution VALUES (?,?,?,?)", [(tid, REGION[n], "native", "wcvp") for n in native.get(name, []) if n in REGION])
    ferns = {r["family"] for r in sightings if r["class"] == "Polypodiopsida"}; flowers = {r["family"] for r in sightings if r["class"] in ("Magnoliopsida", "Liliopsida")} - GRASSLIKE
    group = collections.defaultdict(set)
    for t, c in con.execute("SELECT taxon_id, category FROM taxon_category"):
        group[t].add(c)
    for tid, family in con.execute("SELECT s.taxon_id, f.scientific_name FROM taxon s JOIN taxon g ON g.taxon_id=s.parent_id JOIN taxon f ON f.taxon_id=g.parent_id WHERE s.rank='species' AND s.kingdom='plantae'").fetchall():
        new = "fern" if family in ferns else "wildflower" if family in flowers and not group[tid] & WOODY and tid in seen and seen[tid]["wild"] >= 3 else None
        if new and new not in group[tid]:
            con.execute("INSERT INTO taxon_category VALUES (?,?)", (tid, new)); cat.stats["group_" + new] += 1


def main():
    ap = argparse.ArgumentParser()
    for k in ("db", "facts", "classes", "labels", "version"):
        ap.add_argument("--" + k, required=True, type=Path if k != "version" else str)
    ap.add_argument("--report", type=Path); a = ap.parse_args()
    classes = rows(a.classes); assert [int(c["class_index"]) for c in classes] == list(range(len(classes))); sightings = rows(HERE / "na_sightings.csv.gz")
    con = sqlite3.connect(a.db); con.execute("PRAGMA foreign_keys=ON"); before = con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]
    con.execute("DROP TABLE IF EXISTS name_fts")               # rebuilt once at the end
    cat, page, seen, native = extend(con, a.facts, classes, sightings); finish(con, cat, a.facts, sightings, seen, native); overlay = apply_hazards(con)
    ids = [page[c["name"]] for c in classes]; assert len(set(ids)) == len(ids); n = len(ids)
    con.executemany("UPDATE taxon SET coverage='recognition_supported' WHERE taxon_id=?", [(i,) for i in ids])
    a.labels.write_text(f"#plant-recon-labelmap format=1 version={a.version}\n" + "".join(f"{i}\t{c['name']}\ttaxon:{t}\n" for i, (c, t) in enumerate(zip(classes, ids))) + f"{n}\tother plant or fungus\tunsupported\n{n + 1}\tnot a plant\tnonplant:other\n", encoding="utf-8")
    con.execute("UPDATE meta SET value=? WHERE key='data_version'", (a.version,)); con.execute("UPDATE meta SET value=value||' + iNaturalist Open Data sightings + WCVP v16, USDA PLANTS and Wikidata names + hazard registry '||? WHERE key='built_from'", (overlay["registry_version"],))
    con.execute('CREATE VIRTUAL TABLE name_fts USING fts4(content="taxon_name", name)'); con.execute("INSERT INTO name_fts(name_fts) VALUES('rebuild')")
    assert not con.execute("PRAGMA foreign_key_check").fetchall() and con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"; con.commit(); con.execute("VACUUM")
    count = lambda s: con.execute(s).fetchone()[0]
    report = {"species_before": before, "species": count("SELECT COUNT(*) FROM taxon WHERE rank='species'"), "fungi_and_lichens": count("SELECT COUNT(*) FROM taxon WHERE rank='species' AND kingdom='fungi'"), "with_common_name": count("SELECT COUNT(*) FROM taxon WHERE rank='species' AND primary_common_name IS NOT NULL"),
              "with_states": count("SELECT COUNT(*) FROM sighting WHERE states<>''"), "photo_id": n, "photo_id_with_common_name": count("SELECT COUNT(*) FROM taxon WHERE coverage='recognition_supported' AND primary_common_name IS NOT NULL"),
              "groups": dict(con.execute("SELECT category, COUNT(*) FROM taxon_category GROUP BY 1")), "drafts_left": count("SELECT COUNT(*) FROM taxon WHERE review_status='draft_unsourced'"), "changes": dict(cat.stats), "hazards": overlay}
    con.close(); print(json.dumps(report, indent=1))
    if a.report:
        a.report.write_text(json.dumps(report, indent=1) + "\n")


if __name__ == "__main__":
    main()
