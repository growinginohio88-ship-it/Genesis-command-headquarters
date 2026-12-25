#!/usr/bin/env python3
"""Synthetic end-to-end test of collect_focus.py: licences, geography, split isolation and exclusions."""
import collections, csv, json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import collect_focus as cf
import inat_manifest as im
from test_inat_manifest import write


def main():
    d = tempfile.mkdtemp(); m = f"{d}/m"; os.mkdir(m); obs, photos = [], []
    write(f"{d}/taxa.csv.gz", ["taxon_id", "ancestry", "rank_level", "rank", "name", "active"],
          [(501, "48460/47126/500", 10, "species", "Toxicodendron radicans", "true"), (502, "48460/47126/500/501", 5, "subspecies", "T r n", "true"),
           (601, "48460/47126/600", 10, "species", "Acer negundo", "true"), (602, "48460/47126/600", 10, "species", "Acer rarum", "true")])
    known = [f"k{i}" for i in range(60)]

    def add(n, taxon, tag, lic="CC-BY", lat=40.0, grade="research", people="o"):
        for i in range(n):
            u = f"{tag}{i}"; o = f"{people}{i % 60 if people == 'k' else i % 900}"; p = f"{tag}-{i}"
            obs.append((u, o, lat, -82.0, 10, taxon, grade, "2024-06-01", 1)); photos.append((p, p, u, o, "jpg", lic, 5, 4, 0)); photos.append((p + "b", p + "b", u, o, "jpg", lic, 5, 4, 1))
    add(6000, 501, "a"); add(300, 502, "b", "CC0"); add(900, 601, "c"); add(120, 501, "k", people="k"); add(9, 602, "r")
    add(400, 501, "nc", "CC-BY-NC"); add(400, 501, "far", lat=-30.0); add(400, 501, "need", grade="needs_id")
    for i in range(5):                # one photo on two observations of different species
        for taxon in (501, 601):
            obs.append((f"dup{taxon}-{i}", f"o{i}", 40.0, -82.0, 10, taxon, "research", "2024-06-01", 1)); photos.append((f"dup{i}", f"dup{i}", f"dup{taxon}-{i}", f"o{i}", "jpg", "CC0", 5, 4, 0))
    write(f"{d}/observations.csv.gz", "observation_uuid observer_id latitude longitude positional_accuracy taxon_id quality_grade observed_on anomaly_score".split(), obs)
    write(f"{d}/photos.csv.gz", "photo_uuid photo_id observation_uuid observer_id extension license width height position".split(), photos)
    write(f"{d}/observers.csv.gz", ["observer_id", "login", "name"], [(o, "login-" + o, "") for o in {r[1] for r in obs}])
    with open(f"{m}/classes.csv", "w") as f:
        f.write("class_index,taxon_id,name,kingdom\n0,501,Toxicodendron radicans,plantae\n1,601,Acer negundo,plantae\n2,602,Acer rarum,plantae\n")
    with open(f"{m}/images.csv", "w") as f:
        f.write("photo_id,observation_uuid,observer_id\n" + "".join(f"k-{i},k{i},{known[i % 60]}\n" for i in range(60)))
    json.dump({"taxa": [{"name": "Toxicodendron", "rank": "genus", "hazards": [{"severity": "severe", "affected": ["humans"]}]}]}, open(f"{d}/reg.json", "w"))
    cmd = [sys.executable, f"{HERE}/collect_focus.py", "--manifest", m, "--registry", f"{d}/reg.json", "--out", f"{d}/out", "--common", "1"]
    subprocess.run(cmd + [x for k in ("taxa", "observations", "photos", "observers") for x in (f"--{k}", f"{d}/{k}.csv.gz")], check=True)
    rows = list(csv.DictReader(open(f"{d}/out/focus_images.csv"))); count = collections.Counter((r["label"], r["split"]) for r in rows)
    assert {r["label"] for r in rows} == {"501", "601"} and {r["role"] for r in rows} == {"danger", "lookalike"}
    assert not any(r["photo_id"].startswith(("nc", "far", "need", "dup")) or r["photo_id"].endswith("b") for r in rows)
    old = {f"k-{i}" for i in range(60)}; assert not old & {r["photo_id"] for r in rows}
    side = collections.defaultdict(set)
    for r in rows:
        side[r["observer_id"]].add(r["split"]); base = im.split_for(r["observer_id"])
        if r["split"] == "sealed":
            assert base == "test" and r["observer_id"] not in known and not cf.reserved_observer(r["observer_id"])
        else:
            assert base == r["split"] and (r["observer_id"] in known or not cf.reserved_observer(r["observer_id"]))
    assert all(len(s) == 1 for s in side.values()) and any(o in known for o in side)
    assert max(collections.Counter((r["label"], r["observer_id"]) for r in rows).values()) <= 6
    assert count["501", "train"] == 1500 and count["501", "sealed"] > 50 and count["501", "val"] > 50, count
    assert all(r["observer_login"] for r in csv.DictReader(open(f"{d}/out/focus_attribution.csv")))
    assert sorted(os.listdir(f"{d}/out")) == ["focus_attribution.csv", "focus_images.csv", "focus_roster.csv", "focus_stats.json"]
    print("collect_focus: all checks passed", dict(count))


if __name__ == "__main__":
    main()
