#!/usr/bin/env python3
"""Offline regression test for inat_manifest.py using a small synthetic iNaturalist extract."""
import csv
import gzip
import importlib.util
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def write(path, header, rows):
    with gzip.open(path, "wt") as f:
        f.write("\t".join(header) + "\n")
        for r in rows:
            f.write("\t".join(map(str, r)) + "\n")


def main():
    spec = importlib.util.spec_from_file_location("inat_manifest", os.path.join(HERE, "inat_manifest.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    assert module.cell_of(-90.0, -180.0) == 0
    assert module.cell_of(90.0, 180.0) == 16199
    assert module.region_of(45.0, -75.0) == "US_CANADA_ALASKA"
    assert module.region_of(19.4, -99.1) == "MEXICO"
    assert module.region_of(9.0, -79.5) == "CENTRAL_AMERICA"
    assert module.region_of(18.0, -66.0) == "US_TERRITORIES"
    assert module.region_of(18.0, -63.0) == "CARIBBEAN"
    assert module.region_of(64.0, -51.0) == "GREENLAND"
    assert module.region_of(20.0, -157.0) == "HAWAII"
    assert module.region_of(-10.0, -70.0) is None


    d = tempfile.mkdtemp()
    taxa = [
        (1, "48460", 70, "kingdom", "Animalia", "true"),
        (47126, "48460", 70, "kingdom", "Plantae", "true"),
        (47170, "48460", 70, "kingdom", "Fungi", "true"),
        (500, "48460/47126", 20, "genus", "Toxicodendron", "true"),
        (501, "48460/47126/500", 10, "species", "Toxicodendron radicans", "true"),
        (502, "48460/47126/500/501", 5, "subspecies", "Toxicodendron radicans negundo", "true"),
        (600, "48460/47126", 20, "genus", "Acer", "true"),
        (601, "48460/47126/600", 10, "species", "Acer negundo", "true"),
        (602, "48460/47126/600", 10, "species", "Acer rarum", "true"),
        (700, "48460/47170", 10, "species", "Amanita phalloides", "true"),
        (800, "48460/1", 10, "species", "Sciurus carolinensis", "true"),
    ]
    write(f"{d}/taxa.csv.gz", ["taxon_id", "ancestry", "rank_level", "rank", "name", "active"], taxa)
    obs, photos = [], []
    pid = 1000

    def add(n, taxon, lat=40.0, lon=-82.0, grade="research", observers=60, lic="CC-BY"):
        nonlocal pid
        for i in range(n):
            u = f"u{taxon}-{i}-{lat}"
            obs.append((u, f"o{i % observers}", lat, lon, 10, taxon, grade, "2024-06-01"))
            pid += 1
            photos.append((f"p{pid}", pid, u, f"o{i % observers}", "jpg", lic, 500, 400, 0))
            photos.append((f"q{pid}", pid + 500000, u, f"o{i % observers}", "jpg", lic, 500, 400, 1))

    add(80, 601)                      # common species
    add(20, 501)                      # forced dangerous species (below min-images, above force minimum)
    add(10, 502)                      # subspecies rolls up into 501
    add(10, 602)                      # rare -> unsupported pool
    add(50, 700, lic="CC-BY-NC")      # non-commercial licence -> excluded entirely
    add(50, 601, lat=51.5, lon=-0.1)  # London -> outside North America
    add(50, 601, grade="needs_id")    # not research grade
    add(40, 800)                      # animal -> nonplant pool
    write(f"{d}/observations.csv.gz", ["observation_uuid", "observer_id", "latitude", "longitude",
                                       "positional_accuracy", "taxon_id", "quality_grade", "observed_on"], obs)
    write(f"{d}/photos.csv.gz", ["photo_uuid", "photo_id", "observation_uuid", "observer_id", "extension",
                                 "license", "width", "height", "position"], photos)
    write(f"{d}/observers.csv.gz", ["observer_id", "login", "name"], [(f"o{i}", f"user{i}", "") for i in range(60)])
    out = f"{d}/out"
    subprocess.run([sys.executable, "-I", f"{HERE}/inat_manifest.py", "--taxa", f"{d}/taxa.csv.gz",
                    "--observations", f"{d}/observations.csv.gz", "--photos", f"{d}/photos.csv.gz",
                    "--observers", f"{d}/observers.csv.gz", "--out", out, "--min-images", "40",
                    "--max-per-observer", "2", "--pool-out", f"{d}/pool.json.gz"], check=True, capture_output=True)
    out2 = f"{d}/out2"
    subprocess.run([sys.executable, "-I", f"{HERE}/inat_manifest.py", "--pool-in", f"{d}/pool.json.gz", "--out", out2,
                    "--min-images", "40", "--max-per-observer", "2"], check=True, capture_output=True)
    for name in ("classes.csv", "images.csv", "attribution.csv", "geo_counts.csv"):
        assert open(f"{out}/{name}").read() == open(f"{out2}/{name}").read(), f"pool reuse changed {name}"
    classes = list(csv.DictReader(open(f"{out}/classes.csv")))
    images = list(csv.DictReader(open(f"{out}/images.csv")))
    stats = json.load(open(f"{out}/stats.json"))
    names = [c["name"] for c in classes]
    assert names == ["Acer negundo", "Toxicodendron radicans"], names
    assert classes[1]["forced"] == "1" and "Toxicodendron radicans" in stats["forced_added"]
    assert int(classes[0]["eligible_licensed_observations"]) == 80, classes[0]
    assert int(classes[1]["eligible_licensed_observations"]) == 30, "subspecies must roll up to species"
    assert all(i["license"] in ("cc0", "cc-by") for i in images)
    assert not any(i["taxon_id"] == "700" for i in images), "CC-BY-NC photos must be excluded"
    assert {i["label"] for i in images} == {"601", "501", "unsupported", "nonplant"}
    assert all(int(i["photo_id"]) < 500000 for i in images), "first photo per observation only"
    per_obs = {}
    for i in images:
        if i["label"] == "601":
            per_obs[i["observer_id"]] = per_obs.get(i["observer_id"], 0) + 1
    assert max(per_obs.values()) <= 2, "per-observer cap"
    splits = {}
    for i in images:
        splits.setdefault(i["observer_id"], set()).add(i["split"])
    assert all(len(s) == 1 for s in splits.values()), "an observer must never span splits"
    assert all(i["lat"] and i["lon"] and i["month"] == "6" for i in images), "location and month recorded"
    assert all(i["region"] == "US_CANADA_ALASKA" for i in images if i["lat"] and i["lon"]), "regional label recorded"
    geo = list(csv.DictReader(open(f"{out}/geo_counts.csv")))
    acer = {g["cell"]: int(g["observations"]) for g in geo if g["taxon_id"] == "601"}
    train_acer = [i for i in images if i["label"] == "601" and i["split"] == "train"]
    held_out_acer = [i for i in images if i["label"] == "601" and i["split"] != "train"]
    assert held_out_acer, "synthetic Acer sample must include held-out observers"
    assert 0 < sum(acer.values()) < 80 and len(acer) == 1, acer  # London/needs_id excluded; val/test observers excluded
    assert sum(acer.values()) >= len(train_acer), "train-split Acer images must be represented in the geo prior"
    assert not any(g["taxon_id"] == "700" for g in geo), "NC-only observations must not enter the commercial geo prior"
    assert stats.get("geo_split_basis", "").startswith("train-split"), stats.get("geo_split_basis")
    attr = list(csv.DictReader(open(f"{out}/attribution.csv")))
    assert len(attr) == len(images) and attr[0]["observer_login"].startswith("user")
    print(f"OK: {len(classes)} classes, {len(images)} images, splits by observer, licences enforced")


if __name__ == "__main__":
    main()
