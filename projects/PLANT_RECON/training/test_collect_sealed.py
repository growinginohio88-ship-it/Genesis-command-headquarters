#!/usr/bin/env python3
"""The final test roster may hold only test-bin observers, only unseen photos, and nothing the reserved rule claims."""
import collections, csv, json, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import collect_focus as cf
import inat_manifest as im
from test_inat_manifest import write


def main():
    d = tempfile.mkdtemp(); m = f"{d}/m"; os.mkdir(m); obs, photos = [], []
    write(f"{d}/taxa.csv.gz", ["taxon_id", "ancestry", "rank_level", "rank", "name", "active"], [(501, "1/500", 10, "species", "Toxicodendron radicans", "true")])
    for i in range(3000):
        obs.append((f"u{i}", f"o{i % 400}", 40.0, -82.0, 10, 501, "research", "2024-06-01", 1)); photos.append((i, i, f"u{i}", f"o{i % 400}", "jpg", "CC0", 5, 4, 0))
    write(f"{d}/observations.csv.gz", "observation_uuid observer_id latitude longitude positional_accuracy taxon_id quality_grade observed_on anomaly_score".split(), obs)
    write(f"{d}/photos.csv.gz", "photo_uuid photo_id observation_uuid observer_id extension license width height position".split(), photos)
    write(f"{d}/observers.csv.gz", ["observer_id", "login", "name"], [(f"o{i}", f"l{i}", "") for i in range(400)])
    open(f"{m}/classes.csv", "w").write("class_index,taxon_id,name,kingdom\n0,501,Toxicodendron radicans,plantae\n")
    open(f"{m}/images.csv", "w").write("photo_id,observation_uuid,observer_id\n" + "".join(f"{i},u{i},o{i}\n" for i in range(200)))
    json.dump({"taxa": [{"name": "Toxicodendron", "rank": "genus", "hazards": [{"severity": "severe", "affected": ["humans"]}]}]}, open(f"{d}/reg.json", "w"))
    subprocess.run([sys.executable, f"{HERE}/collect_sealed.py", "--manifest", m, "--registry", f"{d}/reg.json", "--out", f"{d}/out"]
                   + [x for k in ("taxa", "observations", "photos", "observers") for x in (f"--{k}", f"{d}/{k}.csv.gz")], check=True)
    rows = list(csv.DictReader(open(f"{d}/out/focus_images.csv"))); known = {f"o{i}" for i in range(200)}
    assert len(rows) > 100 and {r["split"] for r in rows} == {"sealed"} and not {int(r["photo_id"]) for r in rows} & set(range(200))
    for r in rows:
        assert im.split_for(r["observer_id"]) == "test" and (r["observer_id"] in known or not cf.reserved_observer(r["observer_id"]))
    assert max(collections.Counter(r["observer_id"] for r in rows).values()) <= 6
    print("collect_sealed: all checks passed", len(rows))


if __name__ == "__main__":
    main()
