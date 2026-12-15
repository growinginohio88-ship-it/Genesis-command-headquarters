#!/usr/bin/env python3
"""Records artifact sizes and enforces the release ceiling (GF1-T09).
Usage: size_report.py --apk A --aab B --apks-total-csv C --out report.md"""
import argparse
import csv
import hashlib
import os
import zipfile

PREFERRED = 75 * 1024 * 1024
CEILING = 100 * 1024 * 1024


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


ap = argparse.ArgumentParser()
ap.add_argument("--apk", required=True)
ap.add_argument("--release-apk")
ap.add_argument("--aab", required=True)
ap.add_argument("--apks-total-csv")
ap.add_argument("--out", required=True)
a = ap.parse_args()
lines = ["# Plant Recon size report", "", "| Artifact | Bytes | MB | SHA-256 |", "|---|---:|---:|---|"]
for label, p in (("debug APK (universal, unminified)", a.apk), ("release APK (unsigned, minified, universal)", a.release_apk), ("release AAB (unsigned)", a.aab)):
    if p and os.path.exists(p):
        s = os.path.getsize(p)
        lines.append(f"| {label} | {s} | {s / 1048576:.2f} | `{sha(p)}` |")
max_download = None
if a.apks_total_csv and os.path.exists(a.apks_total_csv):
    lines += ["", "## Estimated device download (bundletool get-size total, compressed)", "", "| Device spec | MIN bytes | MAX bytes |", "|---|---:|---:|"]
    with open(a.apks_total_csv) as f:
        rows = [r for r in csv.reader(f) if len(r) == 3]
    for label, mn, mx in rows:
        lines.append(f"| {label} | {mn} | {mx} |")
        max_download = max(max_download or 0, int(mx))
lines += ["", "## Release AAB composition (compressed / uncompressed bytes)", "", "| Group | Compressed | Uncompressed |", "|---|---:|---:|"]
for k, (c, u) in sorted(breakdown(a.aab).items()):
    lines.append(f"| {k} | {c} | {u} |")
status = "UNKNOWN (no device estimate)"
if max_download is not None:
    status = ("PASS" if max_download <= PREFERRED else "WARN over 75 MB preference" if max_download <= CEILING else "FAIL over 100 MB ceiling")
    lines += ["", f"Largest estimated download: {max_download} bytes ({max_download / 1048576:.2f} MB). Headroom to 75 MB: {(PREFERRED - max_download) / 1048576:.2f} MB; to 100 MB: {(CEILING - max_download) / 1048576:.2f} MB. Status: **{status}**"]
open(a.out, "w").write("\n".join(lines) + "\n")
print("\n".join(lines))
if status.startswith("FAIL"):
    raise SystemExit(1)
