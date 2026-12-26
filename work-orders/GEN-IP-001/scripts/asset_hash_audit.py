#!/usr/bin/env python3
"""GEN-IP-001 read-only SHA-256 and manifest reconciliation audit."""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
import subprocess
from collections import Counter
from pathlib import Path

AUDIO_EXT = {".ogg", ".webm", ".wav", ".mp3", ".m4a", ".flac", ".opus"}
FONT_EXT = {".woff", ".woff2", ".ttf", ".otf"}

def tracked_paths(root: Path) -> list[str]:
    raw = subprocess.check_output(["git", "ls-files", "-z"], cwd=root)
    return [p.decode("utf-8", "surrogateescape") for p in raw.split(b"\0") if p]

def hashes(path: Path) -> dict:
    size = path.stat().st_size
    sha256 = hashlib.sha256()
    md5 = hashlib.md5()
    git_sha1 = hashlib.sha1(f"blob {size}\0".encode("ascii"))
    with path.open("rb") as f:
        first = f.read(128)
        f.seek(0)
        lfs_pointer = first.startswith(b"version https://git-lfs.github.com/spec/v1")
        while True:
            block = f.read(1024 * 1024)
            if not block:
                break
            sha256.update(block)
            md5.update(block)
            git_sha1.update(block)
    return {
        "bytes": size,
        "sha256": sha256.hexdigest(),
        "md5": md5.hexdigest(),
        "git_blob_sha1": git_sha1.hexdigest(),
        "git_lfs_pointer": lfs_pointer,
    }

def csv_rows(path: Path) -> list[dict]:
    with path.open("r", newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))

def find_path(index: dict, candidates: list[str], prefix: str | None = None) -> tuple[str | None, str]:
    clean = [c.replace("\\", "/").lstrip("./") for c in candidates if c]
    exact = list(dict.fromkeys(c for c in clean if c in index))
    if len(exact) == 1:
        return exact[0], "EXACT"
    if len(exact) > 1:
        return None, "AMBIGUOUS_EXACT"
    matches = []
    for path in index:
        if prefix and not path.startswith(prefix):
            continue
        if any(path.endswith(c) for c in clean):
            matches.append(path)
    if len(matches) == 1:
        return matches[0], "UNIQUE_SUFFIX"
    if len(matches) > 1:
        return None, "AMBIGUOUS_SUFFIX"
    return None, "MISSING"

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", choices=["hoe", "retail"], required=True)
    ap.add_argument("--repo-root", default=".")
    ap.add_argument("--output-dir", required=True)
    args = ap.parse_args()
    root = Path(args.repo_root).resolve()
    out = Path(args.output_dir).resolve()
    out.mkdir(parents=True, exist_ok=True)

    all_tracked = tracked_paths(root)
    if args.project == "hoe":
        selected = []
        for rel in all_tracked:
            p = Path(rel)
            if rel.startswith("honor-of-empires/web/src/assets/"):
                selected.append(rel)
            elif rel.startswith("honor-of-empires/web/src/audio/") and p.suffix.lower() in AUDIO_EXT:
                selected.append(rel)
            elif rel.startswith("honor-of-empires/web/src/fonts/") and p.suffix.lower() in FONT_EXT:
                selected.append(rel)
            elif rel.startswith("honor-of-empires/web/src/data/") and p.suffix.lower() in {".png", ".webp", ".svg", ".bin"}:
                selected.append(rel)
    else:
        selected = [rel for rel in all_tracked if rel.startswith("Assets/")]

    inventory = {}
    inventory_rows = []
    for rel in sorted(set(selected)):
        p = root / rel
        if not p.is_file():
            continue
        h = hashes(p)
        row = {
            "repo_path": rel,
            "file_class": "unity_meta" if rel.endswith(".meta") else "content",
            **h,
        }
        inventory[rel] = row
        inventory_rows.append(row)

    manifest_rows = []
    def check(manifest: str, entry: str, candidates: list[str],
              expected_sha256: str = "", expected_md5: str = "",
              expected_git_sha1: str = "", expected_bytes: str = "",
              note: str = "", prefix: str | None = None):
        path, match = find_path(inventory, candidates, prefix)
        actual = inventory.get(path) if path else None
        status = match
        if actual:
            hash_tests = []
            size_test = None
            if expected_sha256:
                hash_tests.append(actual["sha256"].lower() == expected_sha256.lower())
            if expected_md5:
                hash_tests.append(actual["md5"].lower() == expected_md5.lower())
            if expected_git_sha1:
                hash_tests.append(actual["git_blob_sha1"].lower() == expected_git_sha1.lower())
            if expected_bytes not in ("", None):
                try:
                    size_test = actual["bytes"] == int(expected_bytes)
                except (TypeError, ValueError):
                    size_test = False
            if actual["git_lfs_pointer"]:
                status = "LFS_POINTER_NOT_BINARY"
            elif hash_tests and not all(hash_tests):
                status = "HASH_MISMATCH"
            elif hash_tests and all(hash_tests) and size_test is False:
                status = "HASH_MATCH_SIZE_METADATA_DRIFT"
            elif size_test is False:
                status = "SIZE_MISMATCH_NO_HASH"
            elif hash_tests or size_test is True:
                status = "PASS"
            else:
                status = "PRESENT_NO_EXPECTED_HASH"
        manifest_rows.append({
            "project": "Honor of Empires" if args.project == "hoe" else "Retail Baron",
            "manifest": manifest,
            "entry": entry,
            "repo_path": path or "",
            "path_match": match,
            "expected_sha256": expected_sha256,
            "actual_sha256": actual["sha256"] if actual else "",
            "expected_md5": expected_md5,
            "actual_md5": actual["md5"] if actual else "",
            "expected_git_blob_sha1": expected_git_sha1,
            "actual_git_blob_sha1": actual["git_blob_sha1"] if actual else "",
            "expected_bytes": expected_bytes or "",
            "actual_bytes": actual["bytes"] if actual else "",
            "status": status,
            "notes": note,
        })

    if args.project == "hoe":
        base = root / "honor-of-empires"
        docs = base / "docs/art-manifests"

        p = docs / "WO-019_manifest.csv"
        for r in csv_rows(p):
            check("WO-019_manifest.csv", r.get("subject", "") + "/" + r.get("people", "") + "/" + r.get("era_band", ""),
                  ["honor-of-empires/" + r["target_runtime_path"]],
                  expected_sha256=r.get("runtime_sha256", ""),
                  expected_bytes=r.get("runtime_size_bytes", ""),
                  note="Current runtime SHA-256 and byte-size check.")

        p = docs / "WO-020_manifest.csv"
        for r in csv_rows(p):
            check("WO-020_manifest.csv", r.get("unit_id", ""),
                  ["honor-of-empires/web/" + r["target_runtime_path"]],
                  expected_sha256=r.get("runtime_sha256", ""),
                  expected_bytes=r.get("runtime_size_bytes", ""),
                  note="Includes RE-HOME rows; compare every recorded target.")

        p = docs / "alpha11-art-manifest.csv"
        for r in csv_rows(p):
            export = r["export_path"]
            if export.startswith("grounds/"):
                candidate = "honor-of-empires/web/src/assets/combat/backgrounds/" + export[len("grounds/"):]
            else:
                candidate = "honor-of-empires/web/src/assets/combat/bc06/" + export
            check("alpha11-art-manifest.csv", export, [candidate],
                  expected_sha256=r.get("sha256", ""),
                  expected_bytes=r.get("bytes", ""),
                  note="Uses the exact mapping in tests/alpha11_art_audit.test.mjs.")

        p = docs / "WO-021c_manifest.csv"
        for r in csv_rows(p):
            if r.get("file", "").endswith("_base.svg"):
                check("WO-021c_manifest.csv", r.get("file", ""), [],
                      note="Reference-only base SVG; excluded from runtime.")
                manifest_rows[-1]["status"] = "REFERENCE_ONLY"
            else:
                check("WO-021c_manifest.csv", r.get("file", ""),
                      ["honor-of-empires/web/src/assets/glyphs/" + r["file"]],
                      expected_md5=r.get("md5", ""),
                      note="Manifest supplies MD5, not SHA-256.")

        p = docs / "phase102-runtime-inventory.json"
        j = json.loads(p.read_text(encoding="utf-8"))
        for e in j.get("entries", []):
            check("phase102-runtime-inventory.json", e["path"],
                  ["honor-of-empires/web/src/assets/phase102/" + e["path"]],
                  expected_git_sha1=e.get("gitBlob", ""),
                  expected_bytes=e.get("bytes", ""),
                  note="Recomputes the Git blob SHA-1 and byte size from checked-out bytes.")

        p = docs / "phase104/PHASE-10.4_manifest.json"
        j = json.loads(p.read_text(encoding="utf-8"))
        for e in j.get("assets", []):
            check("PHASE-10.4_manifest.json", e["path"],
                  ["honor-of-empires/web/src/assets/phase104/" + e["path"]],
                  expected_sha256=e.get("sha256", ""),
                  expected_bytes=e.get("size_bytes", ""),
                  note="Compares exact path, SHA-256 and byte size.")

        p = base / "web/src/assets/advisors/manifest.json"
        j = json.loads(p.read_text(encoding="utf-8"))
        for a in j.get("assets", []):
            for part in ("body", "face"):
                v = a[part]
                check("advisors/manifest.json", a["stem"] + "/" + part,
                      ["honor-of-empires/web/src/assets/advisors/" + v["file"]],
                      expected_sha256=v.get("sha256", ""),
                      expected_bytes=v.get("bytes", ""),
                      note="Muse source claim; provider terms and assignment are separate legal checks.")

        p = base / "web/src/assets/cinematics/wo026/manifest.json"
        j = json.loads(p.read_text(encoding="utf-8"))
        for c in j.get("clips", []):
            folder = "honor-of-empires/web/src/assets/cinematics/wo026/"
            check("WO-026 manifest.json", c["id"] + "/clip", [folder + c["clip"]],
                  expected_sha256=c.get("clip_sha256", ""),
                  expected_bytes=c.get("bytes", ""),
                  note="Clip binary hash check.")
            check("WO-026 manifest.json", c["id"] + "/poster", [folder + c["poster"]],
                  expected_sha256=c.get("poster_sha256", ""),
                  note="Poster binary hash check.")

        p = base / "web/src/assets/combat/bc06/manifest.csv"
        for r in csv_rows(p):
            filename = r["filename"]
            candidate = filename if filename.startswith("honor-of-empires/") else "honor-of-empires/web/src/assets/combat/bc06/" + filename
            check("BC-06 manifest.csv", r.get("asset_id", ""),
                  [candidate],
                  expected_bytes=r.get("bytes", ""),
                  note="BC-06 has no per-file SHA-256; checks declared path and byte count only. Some rows are auxiliary previews or legacy reuse.")

        p = docs / "WO-025_specialized_building_art.json"
        j = json.loads(p.read_text(encoding="utf-8"))
        for a in j.get("assets", []):
            check("WO-025_specialized_building_art.json", a.get("building_id", ""),
                  [a.get("runtime_path", "")],
                  note="Manifest does not record a hash.")

        p = base / "deliveries/2026-12-04/ART-WO-025/ART_MANIFEST.csv"
        for r in csv_rows(p):
            folder = "honor-of-empires/deliveries/2026-12-04/ART-WO-025/"
            for field, sha_field in (("master_file", "master_sha256"), ("derivative_file", "derivative_sha256")):
                if r.get(field):
                    check("ART-WO-025 delivery ART_MANIFEST.csv", r.get("asset_id", "") + "/" + field,
                          [folder + r[field]],
                          expected_sha256=r.get(sha_field, ""),
                          expected_bytes=r.get("master_bytes" if field == "master_file" else "derivative_bytes", ""),
                          note="Delivery/source master and derivative path reconciliation.")

    else:
        # Procedural model count sheets: filename and byte-size checks.
        count_files = [
            "Assets/_Project/Art/Drive/WO-01-03_counts.csv",
            "Assets/_Project/Art/Drive/WO-04-05_counts.csv",
            "Assets/_Project/Art/Drive/WO-06_counts.csv",
        ]
        for rel in count_files:
            for r in csv_rows(root / rel):
                check(Path(rel).name, r.get("work_order", "") + "/" + r.get("file", ""),
                      [r.get("file", "")],
                      expected_bytes=r.get("bytes", ""),
                      note="Procedural GLB count-sheet filename and byte-size check.",
                      prefix="Assets/")

        rel = "Assets/_Project/Art/Drive/WO-08_UI_Kit_HUD_TownMap/out/manifest.csv"
        for r in csv_rows(root / rel):
            for name in (r.get("files", "") or "").split(";"):
                name = name.strip()
                if not name:
                    continue
                if name.endswith("/"):
                    check("WO-08 UI manifest.csv", r.get("asset", "") + "/" + name,
                          [], note="Directory reference, not a file.")
                    manifest_rows[-1]["status"] = "DIRECTORY_REFERENCE"
                else:
                    check("WO-08 UI manifest.csv", r.get("asset", "") + "/" + name,
                          ["Assets/_Project/Art/Drive/WO-08_UI_Kit_HUD_TownMap/out/" + name],
                          note="UI file path check; manifest has no per-file hash.")

        rel = "Assets/_Project/Characters/Cast282/manifest.json"
        j = json.loads((root / rel).read_text(encoding="utf-8"))
        texture_names = set()
        for character in j:
            for value in (character.get("textures") or {}).values():
                if isinstance(value, str) and value:
                    texture_names.add(value)
            if character.get("hairTexture"):
                texture_names.add(character["hairTexture"])
        for name in sorted(texture_names):
            check("Cast282/manifest.json", name, [name, Path(name).name],
                  note="Character texture source reference; no SHA-256 in manifest.",
                  prefix="Assets/")

        rel = "Assets/_Project/Art/Drive/POLISH_AAA/RB_MasterManifest.csv"
        for r in csv_rows(root / rel):
            path = r.get("path", "")
            check("RB_MasterManifest.csv", path,
                  ["Assets/_Project/Art/Drive/POLISH_AAA/" + path],
                  expected_bytes=r.get("bytes", ""),
                  note="Deliverable manifest path and byte-size check; no SHA-256.")

    inv_fields = ["repo_path", "file_class", "bytes", "sha256", "md5", "git_blob_sha1", "git_lfs_pointer"]
    with (out / "sha256_file_inventory.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=inv_fields)
        w.writeheader()
        for r in inventory_rows:
            w.writerow({k: r[k] for k in inv_fields})

    check_fields = ["project", "manifest", "entry", "repo_path", "path_match",
                    "expected_sha256", "actual_sha256", "expected_md5", "actual_md5",
                    "expected_git_blob_sha1", "actual_git_blob_sha1", "expected_bytes",
                    "actual_bytes", "status", "notes"]
    with (out / "manifest_hash_reconciliation.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=check_fields)
        w.writeheader()
        w.writerows(manifest_rows)

    summary = {
        "project": args.project,
        "tracked_asset_files_hashed": len(inventory_rows),
        "lfs_pointer_files": sum(1 for r in inventory_rows if r["git_lfs_pointer"]),
        "manifest_checks": len(manifest_rows),
        "manifest_status_counts": dict(Counter(r["status"] for r in manifest_rows)),
        "hash_mismatches": sum(1 for r in manifest_rows if r["status"] == "HASH_MISMATCH"),
        "hash_match_size_metadata_drift": sum(1 for r in manifest_rows if r["status"] == "HASH_MATCH_SIZE_METADATA_DRIFT"),
        "size_mismatches": sum(1 for r in manifest_rows if r["status"] == "SIZE_MISMATCH_NO_HASH"),
        "missing_manifest_paths": sum(1 for r in manifest_rows if r["status"] in {"MISSING", "AMBIGUOUS_SUFFIX", "AMBIGUOUS_EXACT"}),
        "scope_note": "Hashes identify the checked-out Git commit's files. They do not prove copyright ownership or prove that the same files are inside a published APK/AAB.",
    }
    (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))
    return 1 if summary["hash_mismatches"] else 0

if __name__ == "__main__":
    raise SystemExit(main())
