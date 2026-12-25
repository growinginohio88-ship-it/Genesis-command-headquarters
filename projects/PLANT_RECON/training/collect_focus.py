#!/usr/bin/env python3
"""PR-027 research: many more licensed photos of dangerous plants, their lookalikes and common backyard plants.

Uses the same licence, location, observer-cap and observer-split rules as inat_manifest.py, without its
per-species ceiling, and only for a focus roster. Every photo already in the training manifest is left out.

Splits:
  train, val   observers that inat_manifest.py already assigns there
  sealed       test-bin observers who appear nowhere in the manifest; not for fitting, tuning or choosing
Observers that the earlier reserved holdout could have used are excluded by its own published rule, so that
holdout is neither opened nor contaminated.

Outputs in --out: focus_images.csv, focus_roster.csv, focus_attribution.csv, focus_stats.json. No photos are stored.
"""
import argparse
import collections
import csv
import gzip
import hashlib
import json
import os
import subprocess

import inat_manifest as im
from hazard_roster import EVERYDAY_DANGERS, hazard_levels

# Harmless plants people confuse with the dangerous ones. An engineering list for training, not advice.
LOOKALIKES = (
    "Parthenocissus quinquefolia", "Parthenocissus vitacea", "Acer negundo", "Rhus aromatica", "Rhus trilobata", "Rhus typhina",
    "Rhus glabra", "Rhus copallinum", "Rubus allegheniensis", "Amphicarpaea bracteata", "Fragaria virginiana", "Fraxinus americana",
    "Daucus carota", "Osmorhiza claytonii", "Osmorhiza longistylis", "Anthriscus sylvestris", "Cryptotaenia canadensis",
    "Achillea millefolium", "Angelica atropurpurea", "Sium suave", "Zizia aurea", "Foeniculum vulgare", "Sambucus canadensis",
    "Sambucus racemosa", "Symphytum officinale", "Verbascum thapsus", "Gleditsia triacanthos", "Allium tricoccum", "Allium canadense",
    "Allium cernuum", "Allium vineale", "Maianthemum racemosum", "Maianthemum stellatum", "Polygonatum biflorum", "Streptopus amplexifolius",
    "Vitis riparia", "Prunus serotina", "Prunus virginiana", "Vaccinium corymbosum", "Tsuga canadensis", "Abies balsamea",
    "Lonicera japonica", "Lonicera sempervirens", "Camassia quamash", "Triteleia grandiflora", "Geranium viscosissimum",
    "Xanthium strumarium", "Abutilon theophrasti", "Eutrochium purpureum", "Eupatorium perfoliatum", "Viburnum acerifolium")
QUOTA = {"danger": {"train": 1500, "val": 150, "sealed": 400}, "lookalike": {"train": 800, "val": 80, "sealed": 150},
         "common": {"train": 350, "val": 40, "sealed": 60}}

CANDIDATES = {"danger": 40000, "lookalike": 20000, "common": 8000}


def reserved_observer(observer):
    """The rule collect_backyard_supplement.py used to pick reserved-holdout observers (new observers only)."""
    return int(hashlib.sha256(("backyard-supplement-v1:" + observer).encode()).hexdigest()[:12], 16) % 10 < 3


def split_of(observer, known):
    base = im.split_for(observer)
    if observer in known:
        return base if base != "test" else None    # their photos were already observed as test photos
    if reserved_observer(observer):
        return None
    return "sealed" if base == "test" else base


def licensed_photos(spec, path):
    """Keep only CC0/CC-BY rows, as a compressed local copy; runs beside the observation scan."""
    read = f"aws s3 cp --no-sign-request --only-show-errors '{spec}' -" if spec.startswith("s3://") else f"cat '{spec}'"
    keep = r"""awk -F'\t' 'NR==1{for(i=1;i<=NF;i++)if($i=="license")c=i;if(!c)exit 3;print;next}{l=tolower($c);gsub(/[ _]/,"-",l);if(l=="cc0"||l=="cc-by")print}'"""
    return subprocess.Popen(["bash", "-o", "pipefail", "-c", f"{read} | gzip -dc | {keep} | gzip -1 > '{path}'"], env={**os.environ, "LC_ALL": "C"})


def main():
    ap = argparse.ArgumentParser()
    for k in ("taxa", "observations", "photos", "observers", "manifest", "registry", "out"):
        ap.add_argument("--" + k, required=True)
    ap.add_argument("--common", type=int, default=600); ap.add_argument("--max-per-observer", type=int, default=6)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    local = os.path.join(a.out, "licensed_photos.tmp.gz"); obs_tmp = os.path.join(a.out, "observations.tmp.gz")
    job = licensed_photos(a.photos, local)
    with open(os.path.join(a.manifest, "classes.csv")) as f:
        classes = list(csv.DictReader(f))
    model = {c["taxon_id"]: c for c in classes}
    old_photos, old_obs, known = set(), set(), set()
    with open(os.path.join(a.manifest, "images.csv")) as f:
        for r in csv.DictReader(f):
            old_photos.add(r["photo_id"]); old_obs.add(r["observation_uuid"]); known.add(r["observer_id"])
    listed, _ = hazard_levels(classes, json.load(open(a.registry)))
    danger = {c["taxon_id"] for c, x in zip(classes, listed) if x} | {c["taxon_id"] for c in classes if c["name"] in EVERYDAY_DANGERS}
    looks = {c["taxon_id"] for c in classes if c["name"] in LOOKALIKES} - danger

    # Species roll-up for the model's own species only.
    idx, rows = im.open_rows(a.taxa); ti, ta, tr = im.need(idx, "taxon_id", "ancestry", "rank"); species = {}
    for r in rows:
        if r[ti] in model:
            species[r[ti]] = r[ti]
        elif r[tr] in ("subspecies", "variety", "form", "hybrid"):
            up = next((x for x in reversed(r[ta].split("/")) if x in model), None)
            if up:
                species[r[ti]] = up

    idx, rows = im.open_rows(a.observations)
    oi, oo, la, lo, ot, oq, od = im.need(idx, "observation_uuid", "observer_id", "latitude", "longitude", "taxon_id", "quality_grade", "observed_on")
    raw = collections.Counter(); width = max(oi, oo, la, lo, ot, oq, od); scanned = 0
    with gzip.open(obs_tmp, "wt", compresslevel=1) as f:
        for r in rows:
            scanned += 1
            if len(r) <= width or r[oq] != "research" or r[ot] not in species:
                continue
            try:
                lat, lon = float(r[la]), float(r[lo])
            except ValueError:
                continue
            if not im.in_na(lat, lon):
                continue
            sp = species[r[ot]]; raw[sp] += 1
            if r[oi] in old_obs or split_of(r[oo], known) is None:
                continue
            month = r[od][5:7] if len(r[od]) >= 7 and r[od][5:7].isdigit() else "0"
            f.write(f"{r[oi]}\t{r[oo]}\t{sp}\t{lat:.2f}\t{lon:.2f}\t{int(month)}\n")
    plants = [s for s, _ in raw.most_common() if model[s]["kingdom"] == "plantae"]
    role = {s: "common" for s in plants[:a.common]}
    role.update({s: "lookalike" for s in looks}); role.update({s: "danger" for s in danger})
    print(f"observations scanned {scanned:,}; focus roster {collections.Counter(role.values())}", flush=True)

    # A fixed hash order, so the choice does not depend on file order.  Very common species are first thinned by
    # that same hash to about CANDIDATES observations (roughly one in six has a CC0/CC-BY photo) to bound memory.
    info = {}; limit = {s: min(1.0, CANDIDATES[r] / max(1, raw[s])) * 2 ** 64 for s, r in role.items()}
    with gzip.open(obs_tmp, "rt") as f:
        for line in f:
            uuid, rest = line.rstrip("\n").split("\t", 1); sp = rest.split("\t", 2)[1]
            if sp in role and im.h(uuid, "focus-order-v1") < limit[sp]:
                info[uuid] = rest
    if job.wait() != 0:
        raise SystemExit("licensed photo filter failed")
    idx, rows = im.open_rows(local); pi, po, pe, pl, pp = im.need(idx, "photo_id", "observation_uuid", "extension", "license", "position"); best = {}
    for r in rows:
        if len(r) > max(pi, po, pe, pl, pp) and r[po] in info:
            pos = int(r[pp]) if r[pp].isdigit() else 99
            if r[po] not in best or pos < best[r[po]][0]:
                best[r[po]] = (pos, r[pi], r[pe], r[pl].strip().lower().replace(" ", "-").replace("_", "-"))
    # A few photos are attached to more than one observation; their label and observer are ambiguous, so drop them.
    pool = collections.defaultdict(list); copies = collections.Counter(b[1] for b in best.values())
    for uuid, (_, pid, ext, lic) in best.items():
        if pid not in old_photos and copies[pid] == 1:
            observer, sp, lat, lon, month = info[uuid].split("\t")
            pool[sp].append((im.h(uuid, "focus-order-v1"), uuid, pid, ext, lic, observer, lat, lon, month))
    out, summary = [], []
    for sp in sorted(role):
        used = collections.Counter(); got = collections.Counter(); have = collections.Counter()
        for _, uuid, pid, ext, lic, observer, lat, lon, month in sorted(pool[sp]):
            s = split_of(observer, known)
            if used[observer] >= a.max_per_observer:
                continue
            used[observer] += 1; have[s] += 1
            if got[s] < QUOTA[role[sp]][s]:
                got[s] += 1
                out.append((pid, ext, sp, observer, uuid, lic, s, role[sp], lat, lon, month))
        summary.append((sp, model[sp]["name"], role[sp], raw[sp], *(have[s] for s in ("train", "val", "sealed")), *(got[s] for s in ("train", "val", "sealed"))))
    assert len({r[0] for r in out}) == len(out)
    logins, wanted = {}, {r[3] for r in out}
    idx, rows = im.open_rows(a.observers); o1, o2 = im.need(idx, "observer_id", "login")
    for r in rows:
        if len(r) > o2 and r[o1] in wanted:
            logins[r[o1]] = r[o2]

    def table(name, header, data):
        with open(os.path.join(a.out, name), "w", newline="") as f:
            w = csv.writer(f); w.writerow(header); w.writerows(data)
    table("focus_images.csv", "photo_id ext label observer_id observation_uuid license split role lat lon month".split(), out)
    table("focus_roster.csv", "taxon_id name role na_observations have_train have_val have_sealed train val sealed".split(), summary)
    table("focus_attribution.csv", "photo_id observer_login license".split(), ((r[0], logins.get(r[3], ""), r[5]) for r in out))
    os.remove(local); os.remove(obs_tmp)
    stats = {"research_only": True, "shipping_allowed": False, "observations_scanned": scanned, "photos": len(out),
             "photos_on_several_observations_dropped": sum(n > 1 for n in copies.values()),
             "by_role_split": {f"{x}/{y}": n for (x, y), n in sorted(collections.Counter((r[7], r[6]) for r in out).items())}}
    json.dump(stats, open(os.path.join(a.out, "focus_stats.json"), "w"), indent=2); print(json.dumps(stats, indent=2))
    for r in sorted((r for r in summary if r[1] in EVERYDAY_DANGERS), key=lambda r: r[-3]):
        print(*r[1:], sep="\t")


if __name__ == "__main__":
    main()
