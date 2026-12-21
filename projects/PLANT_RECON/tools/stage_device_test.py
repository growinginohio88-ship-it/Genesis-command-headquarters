#!/usr/bin/env python3
"""Stage the locked held-out device test photos (training/results/<v>/device_test.csv) for the emulator.
Each photo is re-downloaded from the iNaturalist Open Data bucket and must match its recorded SHA-256.
Writes photo_XXXX.jpg + cases.tsv (id, truth, stratum, filename, sha256) in --out."""
import argparse
import csv
import hashlib
import pathlib
import time
import urllib.request

URL = "https://inaturalist-open-data.s3.amazonaws.com/photos/{pid}/medium.{ext}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("device_test", type=pathlib.Path)
    ap.add_argument("--out", type=pathlib.Path, required=True)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    cases = []
    for row in csv.DictReader(a.device_test.open()):
        if row["license"].lower() not in ("cc0", "cc-by"):
            raise SystemExit(f"unapproved licence {row['license']}")
        raw = None
        for attempt in range(4):
            try:
                with urllib.request.urlopen(URL.format(pid=row["photo_id"], ext=row["ext"]), timeout=45) as r:
                    raw = r.read(8_000_000)
                break
            except OSError:
                time.sleep(2 ** attempt)
        if raw is None or hashlib.sha256(raw).hexdigest() != row["sha256"]:
            raise SystemExit(f"photo {row['photo_id']} missing or changed")
        name = f"photo_{len(cases):04d}.jpg"
        (a.out / name).write_bytes(raw)
        fields = [row["case_id"], row["truth"], row["stratum"], name, row["sha256"], row.get("lat", ""), row.get("lon", "")]
        if any("\t" in v or "\n" in v for v in fields):
            raise SystemExit("invalid metadata")
        cases.append("\t".join(fields))
    if len(cases) < 30:  # cases.tsv: id, truth, stratum, file, sha256, lat, lon
        raise SystemExit("too few device test photos")
    (a.out / "cases.tsv").write_text("\n".join(cases) + "\n", encoding="utf-8")
    print(f"staged {len(cases)} locked held-out photos")


if __name__ == "__main__":
    main()
