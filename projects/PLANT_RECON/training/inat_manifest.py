#!/usr/bin/env python3
"""Build a licensed North American training manifest from the iNaturalist Open Dataset.

Inputs (tab-separated, gzip; read as files or streamed from s3://inaturalist-open-data/):
  taxa.csv.gz, observations.csv.gz, photos.csv.gz, observers.csv.gz

Rules (all enforced here, recorded in stats.json):
  * research-grade observations only, located in the US/Canada (incl. Alaska) or Hawaii boxes;
  * Plantae + Fungi (incl. lichens) species; sub-species roll up to their species;
  * photo licence CC0 or CC-BY only (commercially usable with attribution); one photo per observation;
  * at most MAX_PER_OBSERVER observations of one species from one observer;
  * splits assigned by observer (never by photo), so test photos come from unseen observers;
  * an "unsupported" pool of other plant/fungus species and a "nonplant" pool of animals for open-set training.

Outputs in --out: classes.csv, images.csv, attribution.csv, stats.json. Standard library only.
"""
import argparse
import collections
import csv
import gzip
import hashlib
import heapq
import io
import json
import os
import subprocess
import sys

PLANTAE, FUNGI, ANIMALIA = "47126", "47170", "1"
# Working North America geofence aligned to PR-NA-01. Region boxes are intentionally
# explicit so candidate coverage can be audited; full inventory work retains polygon review.
REGIONS = [
    ("US_TERRITORIES", [(17.5, 18.7, -67.5, -64.5)]),
    ("HAWAII", [(18.5, 22.5, -161.0, -154.0)]),
    ("GREENLAND", [(59.0, 84.0, -74.0, -10.0)]),
    ("MEXICO", [(14.0, 33.0, -118.0, -86.0)]),
    ("CENTRAL_AMERICA", [(7.0, 18.5, -93.0, -77.0)]),
    ("CARIBBEAN", [(10.0, 29.0, -87.0, -59.0)]),
    ("US_CANADA_ALASKA", [(24.0, 84.0, -170.0, -50.0)]),
]
BOXES = [box for _, region_boxes in REGIONS for box in region_boxes]
LICENSES = {"cc0", "cc-by"}
GROUPS = [  # first match on ancestry wins (most specific first)
    ("lichens", "54743"), ("grasses", "47434"), ("ferns", "121943"), ("conifers", "136329"),
    ("mosses", "311249"), ("liverworts", "64615"), ("monocots", "47163"), ("dicots", "47124"),
    ("fungi", FUNGI), ("other_plants", PLANTAE),
]
# Dangerous North American taxa that must be classes whenever enough licensed photos exist.
FORCE = [
    "Toxicodendron radicans", "Toxicodendron rydbergii", "Toxicodendron diversilobum", "Toxicodendron pubescens",
    "Toxicodendron vernix", "Conium maculatum", "Cicuta maculata", "Cicuta douglasii", "Cicuta bulbifera",
    "Heracleum mantegazzianum", "Pastinaca sativa", "Datura stramonium", "Datura wrightii", "Phytolacca americana",
    "Atropa belladonna", "Solanum dulcamara", "Digitalis purpurea", "Nerium oleander", "Ricinus communis",
    "Aconitum columbianum", "Veratrum viride", "Veratrum californicum", "Toxicoscordion venenosum",
    "Kalmia latifolia", "Taxus brevifolia", "Taxus canadensis", "Taxus baccata", "Podophyllum peltatum",
    "Actaea pachypoda", "Arisaema triphyllum", "Convallaria majalis", "Lantana camara", "Gelsemium sempervirens",
    "Melia azedarach", "Hippomane mancinella", "Urtica dioica", "Cnidoscolus stimulosus", "Euphorbia esula",
    "Amanita phalloides", "Amanita bisporigera", "Amanita ocreata", "Amanita muscaria", "Galerina marginata",
    "Chlorophyllum molybdites", "Omphalotus illudens", "Gyromitra esculenta", "Lepiota subincarnata",
]


def h(s, salt=""):
    return int.from_bytes(hashlib.sha256((salt + s).encode()).digest()[:8], "big")


def split_for(observer):
    b = h(observer, "split-v1") % 20
    return "test" if b < 2 else "val" if b < 3 else "train"


CELL_DEG = 2.0
ROWS = int(180 / CELL_DEG)
COLS = int(360 / CELL_DEG)


def cell_of(lat, lon):
    """Global 2-degree grid cell id (0..16199), shared with train_model.py and the app's GeoPrior."""
    row = min(ROWS - 1, max(0, int((lat + 90.0) // CELL_DEG)))
    col = min(COLS - 1, max(0, int((lon + 180.0) // CELL_DEG)))
    return row * COLS + col


def region_of(lat, lon):
    if lat is None or lon is None:
        return None
    for region, boxes in REGIONS:
        if any(a <= lat <= b and c <= lon <= d for a, b, c, d in boxes):
            return region
    return None


def in_na(lat, lon):
    return region_of(lat, lon) is not None


def open_rows(spec):
    """spec: local path to .csv.gz, or s3://... streamed via the AWS CLI. Yields (header, iterator)."""
    if spec.startswith("s3://"):
        p = subprocess.Popen(f"aws s3 cp --no-sign-request --only-show-errors '{spec}' - | gzip -dc",
                             shell=True, stdout=subprocess.PIPE, bufsize=1 << 20)
        f = io.TextIOWrapper(p.stdout, encoding="utf-8", errors="replace", newline="")
    else:
        f = gzip.open(spec, "rt", encoding="utf-8", errors="replace", newline="")
    header = f.readline().rstrip("\r\n").split("\t")
    print(f"{spec}: columns {header}", flush=True)
    idx = {n: i for i, n in enumerate(header)}

    def it():
        for line in f:
            yield line.rstrip("\r\n").split("\t")
    return idx, it()


def need(idx, *names):
    missing = [n for n in names if n not in idx]
    if missing:
        raise SystemExit(f"missing columns {missing}; have {sorted(idx)}")
    return [idx[n] for n in names]


def make_helpers(taxa):
    def lineage(tid):
        anc = taxa.get(tid, ("", "", ""))[2]
        return [x for x in anc.split("/") if x] + [tid]

    def kingdom(tid):
        lin = lineage(tid)
        if PLANTAE in lin:
            return "plantae"
        if FUNGI in lin:
            return "fungi"
        if ANIMALIA in lin:
            return "animalia"
        return None
    return lineage, kingdom


def scan(a, stats):
    # ---- taxa
    idx, rows = open_rows(a.taxa)
    ti, ta, tr, tn, tact = need(idx, "taxon_id", "ancestry", "rank", "name", "active")
    taxa = {}
    for r in rows:
        if len(r) <= max(ti, ta, tr, tn, tact):
            continue
        taxa[r[ti]] = (r[tn], r[tr], r[ta])
    print(f"taxa: {len(taxa)}", flush=True)
    by_name = {}
    for tid, (name, rank, _) in taxa.items():
        if rank == "species":
            by_name.setdefault(name, tid)

    def lineage(tid):
        anc = taxa.get(tid, ("", "", ""))[2]
        return [x for x in anc.split("/") if x] + [tid]

    species_of = {}

    def to_species(tid):
        if tid in species_of:
            return species_of[tid]
        t = taxa.get(tid)
        res = None
        if t is not None:
            if t[1] == "species":
                res = tid
            elif t[1] in ("subspecies", "variety", "form", "hybrid"):
                for anc in reversed(lineage(tid)[:-1]):
                    if taxa.get(anc, ("", ""))[1] == "species":
                        res = anc
                        break
        species_of[tid] = res
        return res

    def kingdom(tid):
        lin = lineage(tid)
        if PLANTAE in lin:
            return "plantae"
        if FUNGI in lin:
            return "fungi"
        if ANIMALIA in lin:
            return "animalia"
        return None

    # ---- observations
    idx, rows = open_rows(a.observations)
    oi, oobs, olat, olon, otax, oq = need(idx, "observation_uuid", "observer_id", "latitude", "longitude", "taxon_id", "quality_grade")
    odate = idx.get("observed_on", -1)
    geo = collections.Counter()  # (species, cell) -> eligible CC0/CC-BY photo observations only
    raw_n_obs = collections.Counter()
    keep = {}  # species -> heap of (-hash, uuid, observer)
    animal_heap = []  # (-hash, uuid, observer, species)
    animal_per_taxon = collections.Counter()
    seen = rg = na = 0
    for r in rows:
        seen += 1
        if seen % 20_000_000 == 0:
            print(f"  observations scanned {seen:,}; NA research-grade target {na:,}", flush=True)
        if len(r) <= max(oi, oobs, olat, olon, otax, oq) or r[oq] != "research":
            continue
        rg += 1
        try:
            lat, lon = float(r[olat]), float(r[olon])
        except ValueError:
            continue
        if not in_na(lat, lon):
            continue
        sp = to_species(r[otax])
        if sp is None:
            continue
        k = kingdom(sp)
        hv = h(r[oi])
        month = 0
        if odate >= 0 and len(r) > odate and len(r[odate]) >= 7:
            try:
                month = int(r[odate][5:7])
            except ValueError:
                month = 0
        if k in ("plantae", "fungi"):
            na += 1
            raw_n_obs[sp] += 1
            heap = keep.setdefault(sp, [])
            item = (-hv, r[oi], r[oobs], round(lat, 2), round(lon, 2), month)
            if len(heap) < a.reservoir:
                heapq.heappush(heap, item)
            elif item > heap[0]:
                heapq.heapreplace(heap, item)
        elif k == "animalia" and animal_per_taxon[sp] < 40:
            animal_per_taxon[sp] += 1
            item = (-hv, r[oi], r[oobs], sp, round(lat, 2), round(lon, 2), month)
            if len(animal_heap) < a.nonplant_images * 4:
                heapq.heappush(animal_heap, item)
            elif item > animal_heap[0]:
                heapq.heapreplace(animal_heap, item)
    stats.update(observations_scanned=seen, research_grade=rg, na_research_grade_plant_fungi=na,
                 species_with_na_research_grade_observations=len(raw_n_obs))
    print(f"observations: {seen:,} scanned, {na:,} NA RG plant/fungi across {len(raw_n_obs):,} species", flush=True)

    obs_info = {}
    for sp, heap in keep.items():
        for _, uuid, observer, lat, lon, month in heap:
            obs_info[uuid] = (sp, observer, lat, lon, month)
    for _, uuid, observer, sp, lat, lon, month in animal_heap:
        obs_info[uuid] = ("nonplant:" + sp, observer, lat, lon, month)
    del keep, animal_heap

    # ---- photos
    idx, rows = open_rows(a.photos)
    pi, pobs, pext, plic, ppos = need(idx, "photo_id", "observation_uuid", "extension", "license", "position")
    best = {}  # uuid -> (position, photo_id, ext, license)
    lic_counts = collections.Counter()
    seen = 0
    for r in rows:
        seen += 1
        if seen % 50_000_000 == 0:
            print(f"  photos scanned {seen:,}; matched {len(best):,}", flush=True)
        if len(r) <= max(pi, pobs, pext, plic, ppos):
            continue
        uuid = r[pobs]
        if uuid not in obs_info:
            continue
        lic = r[plic].strip().lower().replace(" ", "-").replace("_", "-")
        lic_counts[lic] += 1
        if lic not in LICENSES:
            continue
        try:
            pos = int(r[ppos] or 0)
        except ValueError:
            pos = 99
        cur = best.get(uuid)
        if cur is None or pos < cur[0]:
            best[uuid] = (pos, r[pi], r[pext], lic)
    stats.update(photos_scanned=seen, candidate_photo_licenses=dict(lic_counts.most_common()))
    print(f"photos: {seen:,} scanned; eligible observations {len(best):,}; licences {dict(lic_counts.most_common(8))}", flush=True)

    # ---- per-species eligible observations with observer caps
    per_species = collections.defaultdict(list)
    nonplant = []
    for uuid, (pos, pid, ext, lic) in best.items():
        sp, observer, lat, lon, month = obs_info[uuid]
        row = (h(uuid, "order"), pid, ext, lic, uuid, observer, lat, lon, month)
        if sp.startswith("nonplant:"):
            nonplant.append(row + (sp[9:],))
        else:
            per_species[sp].append(row)
    capped = {}
    for sp, lst in per_species.items():
        lst.sort()
        c = collections.Counter()
        out = []
        for row in lst:
            if c[row[5]] < a.max_per_observer:
                c[row[5]] += 1
                out.append(row)
        capped[sp] = out

    # Rank classes and build the geo prior only from observations with an eligible CC0/CC-BY photo.
    # Each observation contributes once; the per-observer cap is shared with the training manifest.
    n_obs = collections.Counter()
    geo = collections.Counter()
    for sp, lst in capped.items():
        n_obs[sp] = len(lst)
        for row in lst:
            if split_for(row[5]) != "train":
                continue
            geo[(sp, cell_of(float(row[6]), float(row[7])))] += 1
    stats.update(eligible_licensed_observations=sum(n_obs.values()),
                 species_with_eligible_licensed_observations=len(n_obs),
                 geo_license_basis="one CC0/CC-BY photo per capped research-grade observation",
                 geo_split_basis="train-split observers only; validation and test observers excluded")

    # ---- observer logins for every candidate (attribution)
    needed = {r[5] for lst in capped.values() for r in lst} | {r[5] for r in nonplant}
    logins = {}
    idx, rows = open_rows(a.observers)
    oi2, ol = need(idx, "observer_id", "login")
    for r in rows:
        if len(r) > max(oi2, ol) and r[oi2] in needed:
            logins[r[oi2]] = r[ol]
    keep_taxa = set()
    for sp in capped:
        keep_taxa.update(lineage(sp))
    taxa_small = {t: taxa[t] for t in keep_taxa if t in taxa}
    by_name_small = {n: by_name[n] for n in FORCE if n in by_name}
    geo_small = {}
    for (sp, cell), cnt in geo.items():
        if sp in capped:
            geo_small.setdefault(sp, {})[cell] = cnt
    if a.pool_out:
        with gzip.open(a.pool_out, "wt") as f:
            json.dump({"taxa": taxa_small, "by_name": by_name_small, "n_obs": {k: n_obs[k] for k in capped},
                       "capped": capped, "nonplant": nonplant, "logins": logins, "geo": geo_small,
                       "stats": dict(stats)}, f)
        print(f"pool saved: {a.pool_out} ({os.path.getsize(a.pool_out):,} bytes)", flush=True)
    return taxa_small, by_name_small, n_obs, capped, nonplant, logins, geo_small


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--taxa", default="")
    ap.add_argument("--observations", default="")
    ap.add_argument("--photos", default="")
    ap.add_argument("--observers", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--classes", type=int, default=5000)
    ap.add_argument("--min-images", type=int, default=40)
    ap.add_argument("--force-min-images", type=int, default=12)
    ap.add_argument("--reservoir", type=int, default=320, help="observations kept per species before licence filtering")
    ap.add_argument("--max-train", type=int, default=150)
    ap.add_argument("--max-val", type=int, default=15)
    ap.add_argument("--max-test", type=int, default=25)
    ap.add_argument("--max-per-observer", type=int, default=6)
    ap.add_argument("--unsupported-species", type=int, default=4000)
    ap.add_argument("--unsupported-per-species", type=int, default=6)
    ap.add_argument("--nonplant-images", type=int, default=24000)
    ap.add_argument("--pool-out", default="", help="save the scanned candidate pool (gzip JSON) for reuse")
    ap.add_argument("--pool-in", default="", help="reuse a saved pool instead of scanning the metadata")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    stats = collections.OrderedDict()

    if a.pool_in:
        pool = json.load(gzip.open(a.pool_in, "rt"))
        taxa = {k: tuple(v) for k, v in pool["taxa"].items()}
        by_name = pool["by_name"]
        capped = {k: [tuple(r) for r in v] for k, v in pool["capped"].items()}
        n_obs = collections.Counter({sp: len(rows) for sp, rows in capped.items()})
        nonplant = [tuple(r) for r in pool["nonplant"]]
        logins = pool["logins"]
        # Rebuild from the licensed, capped observation rows instead of trusting older cached
        # pools whose geo counts may have included NC-only observations.
        geo_counts = collections.defaultdict(collections.Counter)
        for sp, rows in capped.items():
            for row in rows:
                if split_for(row[5]) != "train":
                    continue
                geo_counts[sp][cell_of(float(row[6]), float(row[7]))] += 1
        geo = {sp: dict(cells) for sp, cells in geo_counts.items()}
        stats.update(pool["stats"])
        stats.update(eligible_licensed_observations=sum(n_obs.values()),
                     species_with_eligible_licensed_observations=len(n_obs),
                     geo_license_basis="one CC0/CC-BY photo per capped research-grade observation",
                     geo_split_basis="train-split observers only; validation and test observers excluded")
        stats["pool_reused_from"] = os.path.basename(a.pool_in)
        print(f"reused pool: {len(capped)} species, {len(nonplant)} nonplant", flush=True)
    else:
        taxa, by_name, n_obs, capped, nonplant, logins, geo = scan(a, stats)
    lineage, kingdom = make_helpers(taxa)
    forced_ids = {by_name[n] for n in FORCE if n in by_name}
    ranked = sorted(capped, key=lambda s: (-n_obs[s], s))
    classes = [s for s in ranked if len(capped[s]) >= a.min_images][: a.classes]
    cls_set = set(classes)
    forced_added, forced_missing = [], []
    for n in FORCE:
        sid = by_name.get(n)
        if sid is None or len(capped.get(sid, [])) < a.force_min_images:
            if sid not in cls_set:
                forced_missing.append({"name": n, "eligible_images": len(capped.get(sid, [])) if sid else 0})
            continue
        if sid not in cls_set:
            classes.append(sid)
            cls_set.add(sid)
            forced_added.append(n)
    stats.update(classes=len(classes), forced_added=forced_added, forced_missing=forced_missing)

    # ---- assign splits and write images
    images = []
    per_class_counts = {}
    for sid in classes:
        quota = {"train": a.max_train, "val": a.max_val, "test": a.max_test}
        got = collections.Counter()
        for _, pid, ext, lic, uuid, observer, lat, lon, month in capped[sid]:
            s = split_for(observer)
            if got[s] < quota[s]:
                got[s] += 1
                images.append((pid, ext, sid, sid, observer, uuid, lic, s, "target", kingdom(sid), lat, lon, month, region_of(lat, lon) or ""))
        per_class_counts[sid] = got
    unsupported = [s for s in ranked if s not in cls_set and len(capped[s]) >= 3][: a.unsupported_species]
    for sid in unsupported:
        got = collections.Counter()
        for _, pid, ext, lic, uuid, observer, lat, lon, month in capped[sid][: a.unsupported_per_species]:
            images.append((pid, ext, "unsupported", sid, observer, uuid, lic, split_for(observer), "unsupported", kingdom(sid), lat, lon, month, region_of(lat, lon) or ""))
    nonplant.sort()
    for _, pid, ext, lic, uuid, observer, lat, lon, month, sp in nonplant[: a.nonplant_images]:
        images.append((pid, ext, "nonplant", sp, observer, uuid, lic, split_for(observer), "nonplant", "animalia", lat, lon, month, region_of(lat, lon) or ""))

    with open(os.path.join(a.out, "images.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["photo_id", "ext", "label", "taxon_id", "observer_id", "observation_uuid", "license", "split", "role", "kingdom", "lat", "lon", "month", "region"])
        w.writerows(images)

    def group_of(tid):
        lin = set(lineage(tid))
        return next((g for g, gid in GROUPS if gid in lin), "other")

    def anc_at(tid, rank):
        for x in reversed(lineage(tid)):
            if taxa.get(x, ("", ""))[1] == rank:
                return x, taxa[x][0]
        return "", ""

    with open(os.path.join(a.out, "classes.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["class_index", "taxon_id", "name", "kingdom", "group", "genus_id", "genus", "family_id", "family",
                    "order", "eligible_licensed_observations", "n_train", "n_val", "n_test", "forced"])
        for i, sid in enumerate(classes):
            g_id, g = anc_at(sid, "genus")
            f_id, fam = anc_at(sid, "family")
            _, order = anc_at(sid, "order")
            c = per_class_counts[sid]
            w.writerow([i, sid, taxa[sid][0], kingdom(sid), group_of(sid), g_id, g, f_id, fam, order, n_obs[sid],
                        c["train"], c["val"], c["test"], int(sid in forced_ids)])

    with open(os.path.join(a.out, "attribution.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["photo_id", "license", "observer_login", "source_url"])
        for pid, ext, _, _, observer, uuid, lic, *_ in images:
            w.writerow([pid, lic.upper(), logins.get(observer, observer), f"https://www.inaturalist.org/photos/{pid}"])

    with open(os.path.join(a.out, "geo_counts.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["taxon_id", "cell", "observations"])
        for sid in classes:
            for cell, cnt in sorted(geo.get(sid, {}).items()):
                w.writerow([sid, cell, cnt])
    roles = collections.Counter((r[8], r[7]) for r in images)
    groups = collections.Counter(group_of(s) for s in classes)
    stats.update(
        images=len(images), images_by_role_split={f"{k[0]}/{k[1]}": v for k, v in sorted(roles.items())},
        classes_by_group=dict(groups.most_common()), unsupported_species=len(unsupported),
        nonplant_images=min(len(nonplant), a.nonplant_images), licences_used=sorted(LICENSES),
        na_boxes=BOXES, na_regions={name: boxes for name, boxes in REGIONS}, geo_cell_degrees=CELL_DEG, split_rule="sha256('split-v1'+observer_id) % 20: 0-1 test, 2 val, else train",
        params={k: v for k, v in vars(a).items() if k not in ("taxa", "observations", "photos", "observers", "out")},
    )
    json.dump(stats, open(os.path.join(a.out, "stats.json"), "w"), indent=2)
    print(json.dumps({k: v for k, v in stats.items() if k != "candidate_photo_licenses"}, indent=2)[:4000])


if __name__ == "__main__":
    main()
