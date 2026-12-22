#!/usr/bin/env python3
"""Collect licensed held-out photographs for undersampled dangerous taxa.

Does not retrain, does not write photographs into the repository, and does not
use train or validation observers. North American photographs are preferred.
When the North American observer split cannot supply three test photographs,
additional research-grade CC0/CC-BY photographs from unseen observers are kept
and marked as supplemental non-NA holdout.
"""
from __future__ import annotations

import argparse
import csv
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
import sys
sys.path.insert(0, str(HERE))
import inat_manifest  # noqa: E402

TAXA = ("Taxus baccata", "Lepiota subincarnata")
LICENSES = {"cc0", "cc-by"}
USER_AGENT = "PlantRecon-research/1.0 (offline holdout evaluation)"


def taxon_matches(taxon, target):
    name = (taxon or {}).get("name") or ""
    return name == target or name.startswith(target + " ")


def photo_ext(photo):
    url = (photo.get("url") or photo.get("original_url") or "")
    ext = Path(urllib.parse.urlparse(url).path).suffix.lstrip(".").lower()
    return ext if ext in {"jpg", "jpeg", "png"} else "jpg"


def first_licensed_photo(observation):
    for photo in observation.get("photos") or []:
        license_code = (photo.get("license_code") or "").lower()
        if license_code in LICENSES and photo.get("id") is not None:
            return photo
    return None


def observation_coords(observation):
    geo = observation.get("geojson") or {}
    coords = geo.get("coordinates") if isinstance(geo, dict) else None
    if not coords or len(coords) < 2:
        return None, None
    return float(coords[1]), float(coords[0])


def candidate_from_observation(observation, target, manifest_photos, manifest_observers):
    taxon = observation.get("taxon") or {}
    if not taxon_matches(taxon, target):
        return None
    if observation.get("quality_grade") != "research":
        return None
    user = observation.get("user") or {}
    observer = user.get("id")
    if observer is None:
        return None
    observer = str(observer)
    split = inat_manifest.split_for(observer)
    if split != "test":
        return None
    if observer in manifest_observers.get("train", set()) or observer in manifest_observers.get("val", set()):
        return None
    photo = first_licensed_photo(observation)
    if photo is None:
        return None
    photo_id = str(photo["id"])
    if photo_id in manifest_photos:
        return None
    lat, lon = observation_coords(observation)
    return {
        "taxon": target,
        "observation_id": observation.get("id"),
        "photo_id": photo_id,
        "ext": photo_ext(photo),
        "license": (photo.get("license_code") or "").lower(),
        "observer_id": observer,
        "split": split,
        "lat": lat,
        "lon": lon,
        "in_na": bool(inat_manifest.in_na(lat, lon)),
        "obscured": bool(observation.get("obscured")),
        "taxon_name": taxon.get("name"),
        "taxon_rank": taxon.get("rank"),
        "quality_grade": observation.get("quality_grade"),
    }


def select_candidates(rows, limit):
    """Prefer distinct observers, then additional photographs if still short."""
    chosen = []
    seen_obs = set()
    seen_photo = set()
    for row in rows:
        if row["observer_id"] in seen_obs or row["photo_id"] in seen_photo:
            continue
        chosen.append(row)
        seen_obs.add(row["observer_id"])
        seen_photo.add(row["photo_id"])
        if len(chosen) >= limit:
            return chosen
    for row in rows:
        if row["photo_id"] in seen_photo:
            continue
        chosen.append(row)
        seen_photo.add(row["photo_id"])
        if len(chosen) >= limit:
            break
    return chosen


def load_manifest_filters(manifest):
    photos = set()
    observers = {"train": set(), "val": set(), "test": set()}
    if not manifest:
        return photos, observers
    images = Path(manifest) / "images.csv"
    if not images.is_file():
        raise SystemExit(f"manifest images.csv missing: {images}")
    with images.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            photos.add(str(row["photo_id"]))
            split = row.get("split")
            observer = str(row.get("observer_id") or "")
            if split in observers and observer:
                observers[split].add(observer)
    return photos, observers


def fetch_json(params):
    query = urllib.parse.urlencode(params)
    request = urllib.request.Request(
        "https://api.inaturalist.org/v1/observations?" + query,
        headers={"User-Agent": USER_AGENT},
    )
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except Exception:
            if attempt == 4:
                raise
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError("unreachable")


def collect_taxon(target):
    rows = []
    id_above = 0
    while True:
        payload = fetch_json({
            "taxon_name": target,
            "quality_grade": "research",
            "photo_license": "cc0,cc-by",
            "photos": "true",
            "per_page": 200,
            "order": "asc",
            "order_by": "id",
            "id_above": id_above,
        })
        results = payload.get("results") or []
        if not results:
            break
        rows.extend(results)
        id_above = results[-1]["id"]
        if len(results) < 200:
            break
        time.sleep(1.05)
    return rows


def inventory(observations, target, manifest_photos, manifest_observers):
    splits = {"train": 0, "val": 0, "test": 0}
    na_test = 0
    eligible = []
    for observation in observations:
        taxon = observation.get("taxon") or {}
        if not taxon_matches(taxon, target):
            continue
        user = (observation.get("user") or {}).get("id")
        if user is None:
            continue
        split = inat_manifest.split_for(str(user))
        splits[split] += 1
        row = candidate_from_observation(observation, target, manifest_photos, manifest_observers)
        if row is None:
            continue
        eligible.append(row)
        if row["in_na"]:
            na_test += 1
    eligible.sort(key=lambda r: (not r["in_na"], r["obscured"], int(r["observation_id"] or 0)))
    return {
        "taxon": target,
        "research_grade_cc0_ccby_observations": len(observations),
        "matched_observations_by_split": splits,
        "eligible_unseen_test_photos": len(eligible),
        "eligible_na_test_photos": na_test,
        "eligible_non_na_test_photos": len(eligible) - na_test,
        "eligible_test_observers": len({r["observer_id"] for r in eligible}),
    }, eligible


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=12)
    args = parser.parse_args()
    photos, observers = load_manifest_filters(args.manifest)
    report = {
        "research_only": True,
        "shipping_allowed": False,
        "rule": "sha256('split-v1'+observer_id) % 20: 0-1 test; train/val observers excluded",
        "license_rule": "research-grade CC0 or CC-BY only",
        "photographs_written_to_repository": False,
        "taxa": [],
        "candidates": [],
    }
    for taxon in TAXA:
        observations = collect_taxon(taxon)
        summary, eligible = inventory(observations, taxon, photos, observers)
        selected = select_candidates(eligible, args.limit)
        summary["selected"] = len(selected)
        summary["selected_observers"] = len({r["observer_id"] for r in selected})
        summary["selected_na"] = sum(1 for r in selected if r["in_na"])
        summary["meets_three_photo_minimum"] = len(selected) >= 3
        report["taxa"].append(summary)
        report["candidates"].extend(selected)
        print(json.dumps(summary), flush=True)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
