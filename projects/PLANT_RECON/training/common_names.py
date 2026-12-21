#!/usr/bin/env python3
"""Add English common names to classes.csv using the public iNaturalist API (taxon names are facts).
Batches of 30 ids, >= 1.1 s between requests, polite User-Agent. Missing names stay blank (the app then
shows the scientific name). Usage: common_names.py manifest/classes.csv"""
import csv
import json
import sys
import time
import urllib.request

API = "https://api.inaturalist.org/v1/taxa/{ids}?locale=en&preferred_place_id=1"
UA = "PlantRecon-GenesisEntertainment-training/1.0 (offline field guide; contact via GitHub repository)"


def main(path):
    rows = list(csv.DictReader(open(path)))
    fields = list(rows[0].keys())
    if "common_name" not in fields:
        fields.append("common_name")
    ids = [r["taxon_id"] for r in rows]
    names = {}
    for i in range(0, len(ids), 30):
        batch = ids[i: i + 30]
        req = urllib.request.Request(API.format(ids=",".join(batch)), headers={"User-Agent": UA})
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    for t in json.load(r).get("results", []):
                        n = (t.get("preferred_common_name") or "").strip()
                        if n:
                            names[str(t["id"])] = n[:1].upper() + n[1:]
                break
            except Exception as e:  # noqa: BLE001
                print(f"batch {i}: {e!r}; retry", flush=True)
                time.sleep(5 * (attempt + 1))
        time.sleep(1.1)
    for r in rows:
        r["common_name"] = names.get(r["taxon_id"], r.get("common_name", ""))
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    print(f"common names: {len(names)}/{len(rows)}")


if __name__ == "__main__":
    main(sys.argv[1])
