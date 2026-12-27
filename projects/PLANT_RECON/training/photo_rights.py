#!/usr/bin/env python3
"""Photo-rights gate for anything meant to ship.

Every photo used to fit or tune a model must
  * come from the iNaturalist Licensed Observation Images dataset on AWS (the base manifest, the focused roster or the second roster and its garden photos),
    never from the iNaturalist website or API;
  * carry a CC0 or CC BY license in both its photo row and its attribution row, and the two must agree;
  * name its photographer, who must appear in the credits file bundled with the app.

`check` stops the run otherwise and returns a record (counts and list hashes) that is stored with the model.

    python photo_rights.py --manifest DIR --focus DIR --roster2 DIR --roster3 DIR --credits PHOTO_CONTRIBUTORS.txt [--write]
"""
import argparse
import csv
import hashlib
import json
import os

ALLOWED = {"cc0": "CC0", "cc-by": "CC-BY"}
SOURCES = {"base": ("images.csv", "attribution.csv"), "focus": ("focus_images.csv", "focus_attribution.csv"),
           "roster2": ("images.csv", "attribution.csv"), "roster3": ("images.csv", "attribution.csv")}
BY_TITLE = "# Photographers whose CC BY 4.0 photos were used"
CC0_TITLE = "# Photographers whose CC0 photos were used"


def license_of(text):
    return ALLOWED.get(text.strip().lower().replace("_", "-"))


def rows(path):
    with open(path, newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def collect(folders):
    """folders: {"base": dir, "focus": dir}. Returns (record, CC BY photographers, all photographers)."""
    record, by, everyone, seen = {"dataset": "iNaturalist Open Data (AWS)", "lists": {}}, set(), set(), set()
    for source, folder in folders.items():
        images, credits = (os.path.join(folder, n) for n in SOURCES[source])
        credit, count = {r["photo_id"]: r for r in rows(credits)}, {}
        for r in rows(images):
            pid, lic = r["photo_id"], license_of(r["license"])
            c = credit.get(pid)
            if lic is None:
                raise SystemExit(f"photo {pid} in {source} has license {r['license']!r}, not CC0 or CC BY")
            if c is None or not c["observer_login"].strip():
                raise SystemExit(f"photo {pid} in {source} has no photographer credit")
            if license_of(c["license"]) != lic:
                raise SystemExit(f"photo {pid} in {source}: license differs between photo list and credits")
            if pid in seen:  # one photo can belong to several observations
                continue
            seen.add(pid)
            login = c["observer_login"].strip()
            everyone.add(login)
            if lic == "CC-BY":
                by.add(login)
            count[lic] = count.get(lic, 0) + 1
        record["lists"][source] = {"photos": count, "images_sha256": sha256(images), "attribution_sha256": sha256(credits)}
    record["photographers"] = len(everyone)
    return record, by, everyone


def credits_text(by, everyone):
    order = lambda names: sorted(names, key=lambda s: (s.lower(), s))
    return "\n".join([BY_TITLE, *order(by), CC0_TITLE, *order(everyone - by)]) + "\n"


def check(folders, credits_path):
    record, by, everyone = collect(folders)
    with open(credits_path, encoding="utf-8") as f:
        listed = {n for n in f.read().split("\n") if n and not n.startswith("# ")}
    if everyone - listed:
        raise SystemExit(f"{len(everyone - listed)} photographers are missing from {credits_path}; run with --write")
    record["credits_sha256"] = sha256(credits_path)
    return record


def main():
    ap = argparse.ArgumentParser()
    for k in ("manifest", "focus", "credits"):
        ap.add_argument("--" + k, required=True)
    for k in ("roster2", "roster3"):
        ap.add_argument("--" + k)
    ap.add_argument("--write", action="store_true", help="rebuild the bundled credits file")
    a = ap.parse_args()
    folders = {k: v for k, v in {"base": a.manifest, "focus": a.focus, "roster2": a.roster2, "roster3": a.roster3}.items() if v}
    if a.write:
        _, by, everyone = collect(folders)
        with open(a.credits, "w", encoding="utf-8", newline="\n") as f:
            f.write(credits_text(by, everyone))
    print(json.dumps(check(folders, a.credits), indent=1))


if __name__ == "__main__":
    main()
