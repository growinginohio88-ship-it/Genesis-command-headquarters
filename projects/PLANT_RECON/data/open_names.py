"""English names for species the USDA/WCVP catalog has none for: data/common_names_open.csv.

Most rows come from Wikidata (CC0); rows marked "editorial" are names in general usage that we wrote ourselves.

The `common_name` column of classes.csv came through the iNaturalist API and must not be used.
"""
import csv
from pathlib import Path

PATH = Path(__file__).resolve().parent / "common_names_open.csv"


def load(path=PATH):
    with open(path, newline="", encoding="utf-8") as f:
        return {r["name"]: r["common_name"] for r in csv.DictReader(f)}
