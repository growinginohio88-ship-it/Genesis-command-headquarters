#!/usr/bin/env python3
"""Record actual package sizes and verify the Google Play photo-ID testing bundle."""
import argparse
import csv
import hashlib
import json
import os
import zipfile
from pathlib import Path

PREFERRED = 75_000_000
CEILING = 195_000_000
MODEL_SUFFIXES = (".tflite", ".onnx", ".npz", ".pt", ".pth", ".safetensors")
TEST_FILES = (
    "everyday/everyday.json",
    "everyday/embedder.tflite",
    "everyday/everyday_head.bin",
    "everyday/labels.txt",
    "photos/plants.pack",
    "photos/plants.tsv",
)


def sha_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha(path):
    return sha_bytes(Path(path).read_bytes())


def breakdown(path):
    groups = {}
    with zipfile.ZipFile(path) as z:
        for item in z.infolist():
            name = item.filename
            key = ("native libs" if "/lib/" in "/" + name else "dex" if name.endswith(".dex") or "/dex/" in name
                   else "assets" if "assets/" in name else "resources" if "res/" in name or name.endswith(".arsc") or name.endswith(".pb") else "other")
            compressed, uncompressed = groups.get(key, (0, 0))
            groups[key] = (compressed + item.compress_size, uncompressed + item.file_size)
    return groups


def audit_unsigned_package(path, prefix, assets_root, photo_id_test):
    """Compare packaged bytes with the exact source assets; permit only the sealed test model."""
    source = Path(assets_root) if assets_root else Path(__file__).resolve().parents[1] / "android/app/src/debug/assets"
    source_db = source / "db/plant_recon_content.db"
    source_props = source / "db/db.properties"
    if not source_db.is_file() or not source_props.is_file():
        raise SystemExit(f"{path}: source catalog is missing")
    expected_db = source_db.read_bytes()
    expected_props = source_props.read_bytes()
    properties = dict(line.split("=", 1) for line in expected_props.decode("utf-8").splitlines() if "=" in line)
    expected_hash = sha_bytes(expected_db)
    if properties.get("db.sha256") != expected_hash:
        raise SystemExit("Source catalog checksum does not match db.properties")

    expected_assets = {}
    if photo_id_test:
        manifest_path = source / "everyday/everyday.json"
        if not manifest_path.is_file():
            raise SystemExit("Photo-ID test manifest is missing")
        manifest_bytes = manifest_path.read_bytes()
        manifest = json.loads(manifest_bytes)
        if manifest.get("research_only") is not True or manifest.get("shipping_allowed") is not False:
            raise SystemExit("Photo-ID test manifest must remain research_only=true and shipping_allowed=false")
        if manifest.get("input") != 336:
            raise SystemExit("Unexpected photo-ID input size")
        files = manifest.get("files")
        if not isinstance(files, dict) or set(files) != {"embedder", "head", "labels"}:
            raise SystemExit("Photo-ID manifest has an unexpected file set")
        for key in ("embedder", "head", "labels"):
            item = files[key]
            filename = item.get("name")
            if not isinstance(filename, str) or "/" in filename or "\\" in filename:
                raise SystemExit(f"Unsafe photo-ID filename for {key}")
            data_path = source / "everyday" / filename
            if not data_path.is_file():
                raise SystemExit(f"Photo-ID asset missing: {filename}")
            data = data_path.read_bytes()
            if sha_bytes(data) != item.get("sha256"):
                raise SystemExit(f"Photo-ID source checksum mismatch: {filename}")
            expected_assets[f"everyday/{filename}"] = data
        expected_assets["everyday/everyday.json"] = manifest_bytes
        for relative in TEST_FILES[4:]:
            data_path = source / relative
            if not data_path.is_file():
                raise SystemExit(f"Photo-ID support asset missing: {relative}")
            expected_assets[relative] = data_path.read_bytes()

    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        for relative, expected in (
            ("db/plant_recon_content.db", expected_db),
            ("db/db.properties", expected_props),
        ):
            entry = prefix + relative
            if names.count(entry) != 1:
                raise SystemExit(f"{path}: missing or duplicate {entry}")
            if archive.read(entry) != expected:
                raise SystemExit(f"{path}: packaged catalog differs from source: {relative}")

        asset_names = [name[len(prefix):] for name in names if name.startswith(prefix)]
        forbidden = []
        for relative in asset_names:
            lowered = relative.lower()
            if any(part in ("/" + lowered) for part in (
                "/research/", "/research-genesis/", "/research-shared-guard/", "/models/"
            )):
                forbidden.append(relative)
            if lowered.endswith(MODEL_SUFFIXES) and relative != "everyday/embedder.tflite":
                forbidden.append(relative)
        if forbidden:
            raise SystemExit(f"{path}: unapproved model assets in release: {forbidden[:10]}")

        packaged_test_assets = [name for name in asset_names if name.startswith(("everyday/", "photos/"))]
        if not photo_id_test and packaged_test_assets:
            raise SystemExit(f"{path}: photo-ID assets present without the explicit test switch")
        if photo_id_test:
            unexpected = sorted(set(packaged_test_assets) - set(expected_assets))
            missing = sorted(set(expected_assets) - set(packaged_test_assets))
            if unexpected:
                raise SystemExit(f"{path}: unexpected photo-ID assets: {unexpected[:10]}")
            if missing:
                raise SystemExit(f"{path}: missing photo-ID assets: {missing[:10]}")
            for relative, expected in expected_assets.items():
                entry = prefix + relative
                if names.count(entry) != 1 or archive.read(entry) != expected:
                    raise SystemExit(f"{path}: packaged photo-ID asset differs from approved test source: {relative}")

    return expected_hash


parser = argparse.ArgumentParser()
parser.add_argument("--apk", required=True)
parser.add_argument("--release-apk")
parser.add_argument("--aab", required=True)
parser.add_argument("--apks-total-csv")
parser.add_argument("--test-assets", help="Exact private 0.3.0 Play-testing assets root; enables the test-only photo-ID audit.")
parser.add_argument("--out", required=True)
args = parser.parse_args()

lines = [
    "# Plant Recon size report",
    "",
    "| Artifact | Bytes | MB | SHA-256 |",
    "|---|---:|---:|---|",
]
for label, path in (
    ("debug APK (universal, unminified)", args.apk),
    ("release APK (unsigned, minified)", args.release_apk),
    ("release AAB (unsigned)", args.aab),
):
    if path:
        if not os.path.isfile(path) or os.path.getsize(path) == 0:
            raise SystemExit(f"Missing or empty artifact: {path}")
        size = os.path.getsize(path)
        if path in (args.release_apk, args.aab) and size > CEILING:
            raise SystemExit(f"{label}: {size} bytes exceeds 195 MB complete app ceiling")
        lines.append(f"| {label} | {size} | {size / 1_000_000:.2f} | {sha(path)} |")

if not args.release_apk:
    raise SystemExit("Unsigned release APK is required for package verification")

photo_id_test = args.test_assets is not None
lines += [
    "",
    "## Actual unsigned package audit",
]
if photo_id_test:
    lines += [
        "- The 336 px Everyday photo-ID model and matching plant-photo pack are included for Google Play testing only.",
        "- The model manifest is required to remain research_only=true and shipping_allowed=false.",
        "- This testing switch does not authorize a production release.",
    ]
else:
    lines.append("- Photo-ID assets are excluded from this release build.")

for label, path, prefix in (
    ("APK", args.release_apk, "assets/"),
    ("AAB", args.aab, "base/assets/"),
):
    digest = audit_unsigned_package(path, prefix, args.test_assets, photo_id_test)
    lines.append(f"- {label}: catalog SHA-256 {digest}; package contents match the recorded source assets.")

lines += [
    "",
    "This audit verifies package contents and size only. It does not grant model licensing, expert safety approval, or production-release eligibility.",
]

max_download = None
if args.apks_total_csv and os.path.exists(args.apks_total_csv):
    lines += [
        "",
        "## Estimated Google Play device download (bundletool get-size total)",
        "",
        "| Device spec | MIN bytes | MAX bytes |",
        "|---|---:|---:|",
    ]
    with open(args.apks_total_csv, newline="") as stream:
        rows = list(csv.reader(stream))
    if not rows or any(len(row) != 3 for row in rows):
        raise SystemExit("Missing or malformed device-size estimates")
    for label, minimum, maximum in rows:
        low, high = int(minimum), int(maximum)
        if not 0 < low <= high:
            raise SystemExit(f"Invalid device estimate for {label}: {low}, {high}")
        lines.append(f"| {label} | {minimum} | {maximum} |")
        max_download = max(max_download or 0, high)

lines += [
    "",
    "## Release AAB composition (compressed / uncompressed bytes)",
    "",
    "| Group | Compressed | Uncompressed |",
    "|---|---:|---:|",
]
for key, (compressed, uncompressed) in sorted(breakdown(args.aab).items()):
    lines.append(f"| {key} | {compressed} | {uncompressed} |")

status = "UNKNOWN (no device estimate)"
if max_download is not None:
    if max_download <= PREFERRED:
        status = "PASS"
    elif max_download <= CEILING:
        status = "WARN over 75 MB preference"
    else:
        status = "FAIL over 195 MB ceiling"
    lines += [
        "",
        f"Largest estimated Google Play download: {max_download} bytes ({max_download / 1_000_000:.2f} MB).",
        f"Headroom to 75 MB: {(PREFERRED - max_download) / 1_000_000:.2f} MB; to 195 MB: {(CEILING - max_download) / 1_000_000:.2f} MB.",
        f"Status: **{status}**",
    ]

Path(args.out).write_text("\n".join(lines) + "\n", encoding="utf-8")
print("\n".join(lines))
if max_download is None or status.startswith("FAIL"):
    raise SystemExit(1)
