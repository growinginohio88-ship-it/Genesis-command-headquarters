#!/usr/bin/env python3
"""GF-002: turn frozen candidate metadata into a real, rights-rechecked photo review queue.
Never approves training. Source photos are not app assets. Requires Pillow."""
import argparse, csv, hashlib, io, json, pathlib, re, time, urllib.parse, urllib.request
from collections import Counter
from datetime import datetime, timezone
from PIL import Image, ImageOps

HOSTS = {"inaturalist-open-data.s3.amazonaws.com", "static.inaturalist.org"}
LICENSES = {"cc0": ("CC0-1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
            "cc-by": ("CC-BY-4.0", "https://creativecommons.org/licenses/by/4.0/")}
Image.MAX_IMAGE_PIXELS = 20_000_000

def read_csv(path):
    with path.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

def write_csv(path, rows, fields):
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)

def get(url, limit, hosts):
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "PlantRecon-GF002/1.0 (botanical research; bounded review batch)"})
            with urllib.request.urlopen(request, timeout=30) as response:
                final = urllib.parse.urlsplit(response.geturl())
                if final.scheme != "https" or final.hostname not in hosts:
                    raise ValueError("unexpected redirect host")
                raw = response.read(limit + 1)
            if len(raw) > limit:
                raise ValueError("response too large")
            return raw
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

def refresh(ids):
    url = "https://api.inaturalist.org/v1/observations?" + urllib.parse.urlencode(
        {"id": ",".join(ids), "per_page": len(ids)})
    data = json.loads(get(url, 8_000_000, {"api.inaturalist.org"}))
    return {str(o["id"]): o for o in data["results"]}

def verify(row, ob):
    oid, pid = row["observation_id"], row["photo_id"]
    if not oid.isdigit() or not pid.isdigit() or str(ob.get("id")) != oid:
        raise ValueError("observation mismatch")
    taxon = ob.get("taxon") or {}
    if ob.get("quality_grade") != "research" or taxon.get("rank") != "species" or taxon.get("name") != row["scientific_name"]:
        raise ValueError("label changed or not research grade")
    if ob.get("license_code") not in LICENSES:
        raise ValueError("observation license not eligible")
    if not ob.get("observed_on") or ob["observed_on"] > "2026-11-03" or not ob.get("created_at") or ob["created_at"][:10] > "2026-11-03":
        raise ValueError("outside frozen collection window")
    user = (ob.get("user") or {}).get("id")
    observer = hashlib.sha256(("inat-observer:" + str(user)).encode()).hexdigest()[:24]
    split_num = int(hashlib.sha256(("plant-recon-gf002:" + observer).encode()).hexdigest()[:8], 16) % 100
    split = "train" if split_num < 70 else "calibration" if split_num < 85 else "test"
    if not user or observer != row["observer_group"] or split != row["split"]:
        raise ValueError("observer or split changed")
    photo = next((p for p in ob.get("photos", []) if str(p.get("id")) == pid), None)
    if not photo or photo.get("license_code") not in LICENSES or not str(photo.get("attribution") or "").strip():
        raise ValueError("photo license/attribution missing")
    license_id, license_url = LICENSES[photo["license_code"]]
    if row["license"] != license_id:
        raise ValueError("photo license changed")
    url = photo.get("url") or ""
    parts = urllib.parse.urlsplit(url)
    if parts.scheme != "https" or parts.hostname not in HOSTS or not re.fullmatch(r"/photos/" + pid + r"/square\.(jpg|jpeg|png)", parts.path, re.I):
        raise ValueError("not an eligible photo URL")
    return url.replace("/square.", "/medium."), photo["attribution"], license_url

def inspect(raw):
    with Image.open(io.BytesIO(raw)) as image:
        image.verify()
    with Image.open(io.BytesIO(raw)) as image:
        if image.format not in ("JPEG", "PNG"):
            raise ValueError("unsupported format")
        oriented = ImageOps.exif_transpose(image)
        w, h = oriented.size
        if min(w, h) < 224:
            raise ValueError("image too small")
        gray = oriented.convert("L").resize((9, 8))
        pixels = list(gray.getdata())
        signature = 0
        for y in range(8):
            for x in range(8):
                signature = (signature << 1) | int(pixels[y*9+x] > pixels[y*9+x+1])
        return w, h, signature, "jpg" if image.format == "JPEG" else "png"

def run(candidates, pilot, out, limit):
    if out.exists():
        raise ValueError("output must be new")
    out.mkdir(parents=True)
    (out/"images").mkdir()
    rows = read_csv(candidates)
    holdout = read_csv(pilot)
    if not rows or not holdout:
        raise ValueError("missing frozen inputs")
    pilot_ids = {x["observation_id"] for x in holdout}
    pilot_hashes = {x["sha256"] for x in holdout}
    seen_obs, seen_photo, seen_hash = set(), set(), set(pilot_hashes)
    signatures, kept, rejected = [], [], []
    for offset in range(0, min(limit, len(rows)), 10):
        batch = rows[offset:min(offset+10,limit)]
        try:
            current = refresh([x["observation_id"] for x in batch])
        except (OSError, ValueError, KeyError) as exc:
            for row in batch:
                rejected.append(dict(row, reason="metadata fetch failed: "+str(exc)))
            continue
        for row in batch:
            try:
                oid, pid = row["observation_id"], row["photo_id"]
                if row["review"] != "pending" or oid in pilot_ids or oid in seen_obs or pid in seen_photo:
                    raise ValueError("duplicate, pilot overlap or non-pending input")
                url, credit, license_url = verify(row, current.get(oid, {}))
                raw = get(url, 4_000_000, HOSTS)
                digest = hashlib.sha256(raw).hexdigest()
                if digest in seen_hash:
                    raise ValueError("exact image duplicate or pilot overlap")
                w, h, signature, ext = inspect(raw)
                if any((signature ^ prev).bit_count() <= 5 for prev in signatures):
                    raise ValueError("possible perceptual duplicate; quarantine for manual review")
                filename = "images/" + digest + "." + ext
                (out/filename).write_bytes(raw)
                kept.append(dict(row, path=filename, sha256=digest, attribution=credit, photo_url=url,
                    license_url=license_url, photo_source="https://www.inaturalist.org/photos/"+pid,
                    width=w, height=h, dhash=f"{signature:016x}", rights_checked_at=datetime.now(timezone.utc).isoformat(),
                    review="pending", reviewer="", review_date="", visual_label_verified="", rights_approved="",
                    taxon_verified="", specimen_group="", organ="", quality_notes=""))
                seen_obs.add(oid);seen_photo.add(pid);seen_hash.add(digest);signatures.append(signature)
            except (OSError, ValueError, KeyError, Image.DecompressionBombError) as exc:
                rejected.append(dict(row, reason=str(exc)))
            time.sleep(.25)
        time.sleep(.5)
    extras = ["license_url","photo_source","width","height","dhash","rights_checked_at","reviewer","review_date",
              "visual_label_verified","rights_approved","taxon_verified","specimen_group","organ","quality_notes"]
    write_csv(out/"review.csv", kept, list(rows[0])+extras)
    write_csv(out/"quarantine.csv", rejected, list(rows[0])+["reason"])
    coverage = Counter((x["scientific_name"], x["split"]) for x in kept)
    report = {"candidate_rows":len(rows), "attempted":min(limit,len(rows)), "downloaded_review_pending":len(kept),
        "quarantined":len(rejected), "approved":0, "species_with_photos":len({x["scientific_name"] for x in kept}),
        "by_split":dict(Counter(x["split"] for x in kept)), "coverage":[{"species":s,"split":p,"count":n} for (s,p),n in sorted(coverage.items())],
        "candidate_csv_sha256":hashlib.sha256(candidates.read_bytes()).hexdigest(),
        "pilot_csv_sha256":hashlib.sha256(pilot.read_bytes()).hexdigest(),
        "limits":"Community labels only. License version and rights review, visual/specimen review, cross-pilot near-duplicate and observer audit remain required. No training approval."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
    (out/"DATASET_NOTICE.txt").write_text("GF-002 review-only corpus. Photo credits, original source URLs and reported licenses are in review.csv. Original medium-resolution bytes are unmodified. Do not train or publish until individual rights and botanical review. iNaturalist photo terms: https://help.inaturalist.org/en/support/solutions/articles/151000169918\n")
    print(json.dumps(report,indent=2))
    if not kept:
        raise SystemExit("no actual photos staged")

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("candidates",type=pathlib.Path);p.add_argument("pilot",type=pathlib.Path)
    p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--limit",type=int,default=1000)
    a=p.parse_args()
    if not 1 <= a.limit <= 1000: p.error("limit must be 1..1000")
    run(a.candidates,a.pilot,a.out,a.limit)
