#!/usr/bin/env python3
"""Records artifact sizes and enforces the release ceiling (GF1-T09).
Usage: size_report.py --apk A --aab B --apks-total-csv C --out report.md"""
import argparse
import csv
import hashlib
import os
import zipfile
from pathlib import Path

PREFERRED = 75_000_000
CEILING = 100_000_000


def sha(p):
    return hashlib.sha256(open(p, "rb").read()).hexdigest()


def breakdown(path):
    groups = {}
    with zipfile.ZipFile(path) as z:
        for i in z.infolist():
            n = i.filename
            key = ("native libs" if "/lib/" in "/" + n else "dex" if n.endswith(".dex") or "/dex/" in n
                   else "assets" if "assets/" in n else "resources" if "res/" in n or n.endswith(".arsc") or n.endswith(".pb") else "other")
            c, u = groups.get(key, (0, 0))
            groups[key] = (c + i.compress_size, u + i.file_size)
    return groups



def audit_unsigned_catalog(path, prefix):
    """Audit actual packaged bytes, not the source tree or an estimated download."""
    if os.path.getsize(path) > CEILING:
        raise SystemExit(f"{path}: archive exceeds {CEILING} bytes")
    source = Path(__file__).resolve().parents[1] / "android/app/src/debug/assets/db"
    expected_db = source / "plant_recon_content.db"
    expected_props = (source / "db.properties").read_bytes()
    expected_hash = sha(expected_db)
    properties = dict(line.split("=", 1) for line in expected_props.decode("utf-8").splitlines() if "=" in line)
    if properties.get("db.sha256") != expected_hash:
        raise SystemExit("Source catalog checksum does not match properties")
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        assets = [n for n in names if "/assets/" in "/" + n]
        forbidden = [n for n in assets if any(part in ("/" + n).lower() for part in
                     ("/assets/research/", "/assets/research-genesis/", "/assets/models/"))
                     or n.lower().endswith((".tflite", ".onnx", ".npz", ".pt", ".pth", ".safetensors"))]
        if forbidden:
            raise SystemExit(f"{path}: unapproved model assets in unsigned release: {forbidden[:10]}")
        db_name = prefix + "db/plant_recon_content.db"
        props_name = prefix + "db/db.properties"
        for n in (db_name, props_name):
            if names.count(n) != 1:
                raise SystemExit(f"{path}: missing or duplicate {n}")
        actual_hash = hashlib.sha256(z.read(db_name)).hexdigest()
        if actual_hash != expected_hash or z.read(props_name) != expected_props:
            raise SystemExit(f"{path}: packaged catalog differs from audited source")
    return actual_hash


ap = argparse.ArgumentParser()
ap.add_argument("--apk", required=True)
ap.add_argument("--release-apk")
ap.add_argument("--aab", required=True)
ap.add_argument("--apks-total-csv")
ap.add_argument("--out", required=True)
a = ap.parse_args()
lines = ["# Plant Recon size report", "", "| Artifact | Bytes | MB | SHA-256 |", "|---|---:|---:|---|"]
for label, p in (("debug APK (universal, unminified)", a.apk), ("release APK (unsigned, minified, universal)", a.release_apk), ("release AAB (unsigned)", a.aab)):
    if p:
        if not os.path.isfile(p) or os.path.getsize(p) == 0:
            raise SystemExit(f"Missing or empty artifact: {p}")
        s = os.path.getsize(p)
        lines.append(f"| {label} | {s} | {s / 1_000_000:.2f} | `{sha(p)}` |")
if not a.release_apk:
    raise SystemExit("Unsigned release APK is required for OPT-009 package verification")
lines += ["", "## Actual unsigned package audit (research models excluded)"]
for label, path, prefix in (("APK", a.release_apk, "assets/"), ("AAB", a.aab, "base/assets/")):
    digest = audit_unsigned_catalog(path, prefix)
    lines.append(f"- {label}: full catalog SHA-256 `{digest}`; no research or unapproved model assets; archive <=100 MB.")
lines += ["", "This audit is a packaging gate only, not model eligibility or closed-testing approval."]
max_download = None
if a.apks_total_csv and os.path.exists(a.apks_total_csv):
    lines += ["", "## Estimated device download (bundletool get-size total, compressed)", "", "| Device spec | MIN bytes | MAX bytes |", "|---|---:|---:|"]
    with open(a.apks_total_csv) as f:
        rows = list(csv.reader(f))
    if not rows or any(len(row) != 3 for row in rows):
        raise SystemExit("Missing or malformed device-size estimates")
    for label, mn, mx in rows:
        lo, hi = int(mn), int(mx)
        if not 0 < lo <= hi:
            raise SystemExit(f"Invalid device estimate for {label}: {lo}, {hi}")
        lines.append(f"| {label} | {mn} | {mx} |")
        max_download = max(max_download or 0, hi)
lines += ["", "## Release AAB composition (compressed / uncompressed bytes)", "", "| Group | Compressed | Uncompressed |", "|---|---:|---:|"]
for k, (c, u) in sorted(breakdown(a.aab).items()):
    lines.append(f"| {k} | {c} | {u} |")
status = "UNKNOWN (no device estimate)"
if max_download is not None:
    status = ("PASS" if max_download <= PREFERRED else "WARN over 75 MB preference" if max_download <= CEILING else "FAIL over 100 MB ceiling")
    lines += ["", f"Largest estimated download: {max_download} bytes ({max_download / 1_000_000:.2f} MB). Headroom to 75 MB: {(PREFERRED - max_download) / 1_000_000:.2f} MB; to 100 MB: {(CEILING - max_download) / 1_000_000:.2f} MB. Status: **{status}**"]
open(a.out, "w").write("\n".join(lines) + "\n")
print("\n".join(lines))
if max_download is None or status.startswith("FAIL"):
    raise SystemExit(1)
