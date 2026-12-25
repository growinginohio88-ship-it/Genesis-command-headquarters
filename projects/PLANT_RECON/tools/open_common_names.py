#!/usr/bin/env python3
"""English common names for model species that have none in the bundled USDA/WCVP catalog, from Wikidata (CC0).

No iNaturalist website or API data is read.  Input: a list of scientific names (one per line).
Output CSV: name, common_name, source, source_id.  Species without a clear English name are left out, and the
app then shows the scientific name.

Order of preference: taxon common name (P1843, English); then the item's English label, but only when it is
a real vernacular name rather than a scientific one.
"""
import csv
import json
import re
import sys
import time
import urllib.parse
import urllib.request

URL = "https://query.wikidata.org/sparql"
AGENT = "PlantRecon-research/1.0 (offline field guide build)"
QUERY = """SELECT ?sci ?item ?common ?label WHERE {
  VALUES ?sci { %s }
  ?item wdt:P225 ?sci .
  OPTIONAL { ?item wdt:P1843 ?common . FILTER(LANG(?common) = "en") }
  OPTIONAL { ?item rdfs:label ?label . FILTER(LANG(?label) = "en") }
}"""


def clean(text):
    text = re.sub(r"\s+", " ", (text or "").replace("\u2019", "'")).strip(" .,;")
    return text[:1].upper() + text[1:]


def usable(text, sci):
    """A vernacular name: Latin letters, no scientific epithet, no list of names, sensible length."""
    low = text.lower()
    genus, *rest = sci.lower().split()
    return (3 <= len(text) <= 48 and re.fullmatch(r"[A-Za-zÀ-ÿ'\- .]+", text) is not None and low != genus
            and not any(re.search(rf"\b{re.escape(w)}\b", low) for w in rest)
            and not re.search(r"\b(spp?|var|subsp|ssp)\b\.?", low))


def choose(sci, commons, labels):
    names = {}
    for n in map(clean, commons):
        if usable(n, sci):
            names.setdefault(n.lower(), n)
    label = next((n for n in map(clean, labels) if usable(n, sci)), None)
    if label and label.lower() in names:  # the two agree: the best-known name
        return names[label.lower()], "P1843"
    if names:
        return min(names.values(), key=lambda n: (len(n.split()) == 1, len(n), n)), "P1843"
    return (label, "label") if label else (None, None)


def ask(names):
    values = " ".join(json.dumps(n) for n in names)
    body = urllib.parse.urlencode({"query": QUERY % values, "format": "json"}).encode()
    headers = {"User-Agent": AGENT, "Accept": "application/sparql-results+json"}
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL, body, headers), timeout=90) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:  # noqa: BLE001
            print(f"retry after {e!r}", flush=True)
            time.sleep(10 * (attempt + 1))
    raise SystemExit("Wikidata did not answer")


def main(source, target):
    with open(source, encoding="utf-8") as f:
        names = [n.strip() for n in f if n.strip()]
    found = {}
    for i in range(0, len(names), 60):
        for b in ask(names[i:i + 60]):
            items, commons, labels = found.setdefault(b["sci"]["value"], (set(), set(), set()))
            items.add(b["item"]["value"].rsplit("/", 1)[1])
            if "common" in b:
                commons.add(b["common"]["value"])
            if "label" in b:
                labels.add(b["label"]["value"])
        time.sleep(1.5)
    count = 0
    with open(target, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["name", "common_name", "source", "source_id"])
        for n in sorted(names):
            items, commons, labels = found.get(n, (set(), set(), set()))
            if len(items) != 1:  # absent, or a name shared by two taxa
                continue
            name, how = choose(n, sorted(commons), sorted(labels))
            if name:
                w.writerow([n, name, "wikidata:" + how, next(iter(items))])
                count += 1
    print(f"{count} of {len(names)} species have an open English name; {len(names) - len(found)} not found in Wikidata")


if __name__ == "__main__":
    main(*sys.argv[1:3])
