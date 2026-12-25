#!/usr/bin/env python3
"""Turn the USDA PLANTS characteristics into growing_needs_usda.csv, one row per species.

Source: the Encyclopedia of Life's Darwin Core package of the USDA PLANTS Database (public domain),
https://zenodo.org/records/17903503, usda_plant_traits.tar.gz, md5 b4d01bb0a4b17c3df57c80b53f20d8df.
Usage: python3 -I data/build_growing_needs.py EXTRACTED_DIR data/growing_needs_usda.csv

USDA's own web service labels Shade Tolerance the wrong way round (it calls eastern hemlock "Low" and aspen "High",
checked 2026-12-25 on 12 trees and wildflowers). This package has it the right way round, and CHECKS below proves it on every build.
Livestock toxicity is left out on purpose: its "None" could be read as proof that a plant is safe.
"""
import collections
import csv
import re
import sys
from pathlib import Path

LEVEL = {"260413007": "none", "PATO_0002394": "low", "PATO_0000461": "medium", "PATO_0002393": "high",   # tolerance
         "C54722": "low", "C49507": "medium", "C25227": "high"}                                          # amount
FIELDS = {"MoistureUse": "water", "ShadeTolerance": "shade", "TO_0000276": "drought", "AnaerobicSoilTolerance": "wet_soil",
          "PrimaryMacronutrientRequirements": "fertility", "CalcareousSoilTolerance": "lime"}
COLUMNS = ["symbol", "scientific_name", "water", "shade", "drought", "wet_soil", "fertility", "lime", "soils", "ph_min", "ph_max", "coldest_f"]
CHECKS = {  # shade tolerance that any forestry text agrees on, plus values read from USDA's own pages
    "TSCA": {"shade": "high"}, "ACSA3": {"shade": "high"}, "FAGR": {"shade": "high"}, "POTR5": {"shade": "low"}, "PIBA2": {"shade": "low"},
    "ASTU": {"shade": "low", "water": "low", "drought": "high", "wet_soil": "none", "ph_min": "4.8", "ph_max": "6.8", "coldest_f": "-33"},
    "TYLA": {"water": "high", "drought": "none", "wet_soil": "high", "soils": "coarse fine medium"},
    "ACRU": {"water": "high", "drought": "medium", "fertility": "medium", "ph_min": "4.7", "ph_max": "7.3", "coldest_f": "-47"}}


def species_name(full):
    """Genus and epithet of a species name with its authors, or None for a name below species or a hybrid formula."""
    m = re.match(r"([A-Z][a-z-]+) (×\s?)?([a-z][a-z-]+)(?=\s|$)", full.replace(" x ", " ×"))
    if not m or m[3] in ("sp", "spp") or re.search(r"\s(ssp|subsp|var|f)\.\s", full):
        return None
    return f"{m[1]} {'×' if m[2] else ''}{m[3]}"


def tail(uri):
    return uri.rsplit("/", 1)[-1].rsplit("#", 1)[-1]


def build(folder):
    folder = Path(folder)
    with open(folder / "taxon.tab", encoding="utf-8") as f:
        next(f); names = {p[0]: species_name(p[2]) for p in (line.rstrip("\n").split("\t") for line in f) if p[4] == "species"}
    with open(folder / "occurrence_specific.tab", encoding="utf-8") as f:
        next(f); plant = {p[0]: p[1] for p in (line.split("\t", 2) for line in f)}
    rows = collections.defaultdict(dict)
    with open(folder / "measurement_or_fact_specific.tab", encoding="utf-8") as f:
        next(f)
        for line in f:
            _, occurrence, _, _, _, kind, value, _ = line.split("\t", 7)
            symbol, kind, value = plant[occurrence], tail(kind), tail(value)
            if not names.get(symbol):
                continue
            row = rows[symbol]
            if kind in FIELDS:
                row[FIELDS[kind]] = LEVEL[value]
            elif kind == "SoilPH":
                row.setdefault("ph", set()).add(round(float(value), 1))
            elif kind == "TemperatureTolerance":
                row["coldest_f"] = f"{float(value):g}"
            elif kind == "SoilRequirements" and value.endswith("SoilYes"):
                row.setdefault("soils", set()).add(value.removesuffix("SoilYes"))
    out = []
    for symbol, row in rows.items():
        ph = row.pop("ph", set())
        if not row:
            continue
        if ph and 3 <= min(ph) and max(ph) <= 11:     # one willow is listed at 2.1, which no soil supports
            row["ph_min"], row["ph_max"] = f"{min(ph):g}", f"{max(ph):g}"
        row["soils"] = " ".join(sorted(row.get("soils", ())))
        out.append({"symbol": symbol, "scientific_name": names[symbol], **row})
    by_symbol = {r["symbol"]: r for r in out}
    for symbol, want in CHECKS.items():
        got = {k: by_symbol[symbol].get(k) for k in want}
        if got != want:
            raise SystemExit(f"{symbol}: expected {want}, found {got}")
    return sorted(out, key=lambda r: (r["scientific_name"], r["symbol"]))


if __name__ == "__main__":
    rows = build(sys.argv[1])
    with open(sys.argv[2], "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, COLUMNS, restval="", lineterminator="\n"); w.writeheader(); w.writerows(rows)
    print(len(rows), "species;", {c: sum(1 for r in rows if r.get(c)) for c in COLUMNS[2:]})
