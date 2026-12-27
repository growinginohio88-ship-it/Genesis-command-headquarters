#!/usr/bin/env python3
"""Look up the names the bigger catalog needs, in open sources.  Runs on CI, where the sources can be reached.

    fetch_name_facts.py --sightings data/na_sightings.csv.gz --db plant_recon_content.db --wcvp wcvp.zip --usda plantlst.txt --out DIR

  names.csv       for each plant seen in the US, Canada or Mexico that the catalog lacks: its WCVP status and accepted name
  native.csv      where each accepted species is native, by continent (WCVP)
  synonyms.csv    two-word synonyms of accepted species (WCVP) and of USDA PLANTS
  usda.csv        USDA PLANTS common names, genera included
  common.csv      English names from Wikidata (CC0) for plants and fungi people meet that still have none
"""
import argparse
import collections
import csv
import gzip
import io
import os
import re
import sqlite3
import zipfile

import open_common_names as wd

CONTINENT = {"1": "Europe", "2": "Africa", "3": "Asia", "4": "Asia", "5": "Australia and New Zealand", "6": "the Pacific islands", "7": "North America", "8": "South America"}


def table(archive, name):
    z = zipfile.ZipFile(archive); path = next(n for n in z.namelist() if n.lower().endswith(name))
    return csv.DictReader(io.TextIOWrapper(z.open(path), encoding="utf-8-sig", newline=""), delimiter="|", quoting=csv.QUOTE_NONE)


def two_words(name):
    return re.fullmatch(r"[A-Z][a-zë-]+ (× )?[a-zë-]+", name) is not None


def main():
    ap = argparse.ArgumentParser()
    for k in ("sightings", "db", "wcvp", "usda", "out"):
        ap.add_argument("--" + k, required=True)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    seen = list(csv.DictReader(gzip.open(a.sightings, "rt", encoding="utf-8"))); con = sqlite3.connect(a.db)
    have = {n: c for n, c in con.execute("SELECT scientific_name, primary_common_name FROM taxon WHERE rank='species'")}
    drafts = {n for n, in con.execute("SELECT scientific_name FROM taxon WHERE rank='species' AND kingdom='plantae' AND review_status='draft_unsourced'")}
    ask = {r["name"] for r in seen if r["kingdom"] == "plantae" and r["name"] not in have} | drafts

    info, target, by_name = {}, {}, collections.defaultdict(list)
    for r in table(a.wcvp, "wcvp_names.csv"):
        i, acc, status, rank = r["plant_name_id"], r["accepted_plant_name_id"], r["taxon_status"], r["taxon_rank"].lower()
        if status == "Accepted":
            info[i] = (r["taxon_name"], rank, r["parent_plant_name_id"], r["family"], r["lifeform_description"], r["taxon_authors"])
        elif acc and acc != i:
            target[i] = acc
        if r["taxon_name"] in ask or (status in ("Synonym", "Orthographic") and two_words(r["taxon_name"])):
            by_name[r["taxon_name"]].append((i, status))

    def species(i):
        for _ in range(8):
            if i in info:
                if info[i][1] == "species":
                    return i
                i = info[i][2]
            elif i in target:
                i = target[i]
            else:
                return None
        return None
    wanted = {i for i, v in info.items() if v[1] == "species" and v[0] in have}; found = {}
    for n in sorted(ask):
        rows = by_name.get(n, []); hits = {species(i) for i, s in rows if s == "Accepted"} or {species(i) for i, s in rows}; hits.discard(None)
        found[n] = next(iter(hits)) if len(hits) == 1 else None
        wanted |= {found[n]} - {None}
    native = collections.defaultdict(set)
    for r in table(a.wcvp, "wcvp_distribution.csv"):
        if r["introduced"] == "0" and r["extinct"] == "0" and r["location_doubtful"] == "0":
            s = species(r["plant_name_id"]) if r["plant_name_id"] in info or r["plant_name_id"] in target else None
            code = r.get("region_code_l2") or r.get("region_code") or ""
            if s in wanted and code[:1] in CONTINENT:
                native[s].add(CONTINENT[code[:1]])

    def write(name, head, rows):
        with open(os.path.join(a.out, name), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n"); w.writerow(head.split()); n = 0
            for r in rows:
                w.writerow(r); n += 1
        print(name, n, flush=True)
    write("names.csv", "name accepted family life authors", ([n, *(info[i][k] for k in (0, 3, 4, 5))] if i else [n, "", "", "", ""] for n, i in found.items()))
    write("native.csv", "name native", ([info[i][0], ";".join(sorted(native[i]))] for i in sorted(wanted, key=lambda i: info[i][0]) if native[i]))
    pairs = {}
    for n, rows in by_name.items():
        hits = {species(i) for i, _ in rows}; hits.discard(None)
        if len(hits) == 1 and two_words(n):                    # a name used for two different plants points nowhere
            t = next(iter(hits))
            if t in wanted and info[t][0] != n:
                pairs[n] = info[t][0]
    symbol, usda, usda_syn = {}, {}, []
    for r in csv.DictReader(open(a.usda, encoding="utf-8", errors="replace", newline="")):
        full = r["Scientific Name with Author"].replace("\u00d7", "× ").replace("  ", " ")
        if re.search(r"\b(var|ssp|subsp|f)\.\s", full):
            continue
        m = re.match(r"([A-Z][a-z-]+ (?:× )?[a-z-]+)", full) or re.match(r"([A-Z][a-z-]+) [A-Z(]", full)
        if m and r["Synonym Symbol"]:
            usda_syn.append((m[1], r["Symbol"]))
        elif m:
            symbol[r["Symbol"]] = m[1]
            if r["Common Name"].strip():
                usda[m[1]] = r["Common Name"].strip()
    known = {info[i][0] for i in wanted}
    for n, s in usda_syn:
        t = symbol.get(s); t = t if t in known else pairs.get(t)
        if t and n not in known and n not in pairs:
            pairs[n] = t
    write("synonyms.csv", "synonym accepted", sorted(pairs.items())); write("usda.csv", "name common", sorted(usda.items()))

    # English names, most often met first.
    genera = collections.Counter()
    for r in seen:
        genera[r["genus"]] += int(r["wild"]) + int(r["planted"])
    need = [g for g, _ in genera.most_common() if g and g not in usda] + [r["name"] for r in sorted(seen, key=lambda r: -int(r["wild"]) - int(r["planted"])) if not have.get(r["name"]) and r["name"] not in usda]
    need = list(dict.fromkeys(need))
    print(len(need), "names to look up in Wikidata", flush=True); got = collections.defaultdict(lambda: (set(), set(), set())); wd.QUERY = wd.QUERY.replace("SELECT ", "SELECT DISTINCT ")
    for i in range(0, len(need), 120):
        for b in wd.ask(need[i:i + 120]):
            items, commons, labels = got[b["sci"]["value"]]; items.add(b["item"]["value"].rsplit("/", 1)[1])
            if "common" in b:
                commons.add(b["common"]["value"])
            if "label" in b:
                labels.add(b["label"]["value"])
        wd.time.sleep(1.2)

    def choose():
        for n in sorted(got):
            items, commons, labels = got[n]
            if len(items) == 1:
                name, how = wd.choose(n, sorted(commons), sorted(labels))
                if name:
                    yield [n, name, "wikidata:" + how, next(iter(items))]
    write("common.csv", "name common_name source source_id", choose())


if __name__ == "__main__":
    main()
