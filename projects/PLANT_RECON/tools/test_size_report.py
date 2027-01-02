#!/usr/bin/env python3
"""Synthetic package fixtures: verify catalog and photo-ID model gates without an Android SDK."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile

HERE = Path(__file__).resolve().parent


class PackageAudit(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        source = self.root / "android/app/src/debug/assets/db"
        source.mkdir(parents=True)
        self.db = b"synthetic catalog test fixture"
        self.props = ("db.file=plant_recon_content.db\ndb.sha256=" +
                      hashlib.sha256(self.db).hexdigest() + "\n").encode()
        (source / "plant_recon_content.db").write_bytes(self.db)
        (source / "db.properties").write_bytes(self.props)

        self.photo_id_assets = self.root / "test-assets"
        (self.photo_id_assets / "db").mkdir(parents=True)
        (self.photo_id_assets / "db/plant_recon_content.db").write_bytes(self.db)
        (self.photo_id_assets / "db/db.properties").write_bytes(self.props)
        (self.photo_id_assets / "everyday").mkdir()
        (self.photo_id_assets / "photos").mkdir()
        model_files = {
            "embedder": ("embedder.tflite", b"synthetic 336px embedder"),
            "head": ("everyday_head.bin", b"synthetic quantized head"),
            "labels": ("labels.txt", b"# version=test\n0\tMaple\ttaxon:maple\n"),
        }
        file_manifest = {}
        for key, (name, data) in model_files.items():
            (self.photo_id_assets / "everyday" / name).write_bytes(data)
            file_manifest[key] = {"name": name, "sha256": hashlib.sha256(data).hexdigest()}
        manifest = {
            "version": "everyday-test",
            "input": 336,
            "research_only": True,
            "shipping_allowed": False,
            "files": file_manifest,
        }
        (self.photo_id_assets / "everyday/everyday.json").write_text(json.dumps(manifest), encoding="utf-8")
        (self.photo_id_assets / "photos/plants.pack").write_bytes(b"synthetic plant photo pack")
        (self.photo_id_assets / "photos/plants.tsv").write_bytes(b"taxon\tfile\nmaple\tmaple.webp\n")

        (self.root / "tools").mkdir()
        self.script = self.root / "tools/size_report.py"
        shutil.copyfile(HERE / "size_report.py", self.script)
        self.apk = self.root / "release.apk"
        self.aab = self.root / "release.aab"
        self.debug = self.root / "debug.apk"
        self.debug.write_bytes(b"synthetic debug size")
        self.csv = self.root / "sizes.csv"
        self.csv.write_text("synthetic,10,20\n")
        self.report = self.root / "report.md"
        self.archive(self.apk, "assets/")
        self.archive(self.aab, "base/assets/")

    def archive(self, path, prefix, db=None, extra=None, omit_props=False, include_photo_id_assets=False, overrides=None):
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr(prefix + "db/plant_recon_content.db", self.db if db is None else db)
            if not omit_props:
                archive.writestr(prefix + "db/db.properties", self.props)
            if include_photo_id_assets:
                for item in self.photo_id_assets.rglob("*"):
                    if item.is_file() and item.relative_to(self.photo_id_assets).as_posix().startswith(("everyday/", "photos/")):
                        relative = item.relative_to(self.photo_id_assets).as_posix()
                        data = (overrides or {}).get(relative, item.read_bytes())
                        archive.writestr(prefix + relative, data)
            if extra:
                archive.writestr(extra, b"synthetic")

    def run_report(self, with_photo_id=False):
        command = [
            sys.executable, "-I", str(self.script),
            "--apk", str(self.debug),
            "--release-apk", str(self.apk),
            "--aab", str(self.aab),
            "--apks-total-csv", str(self.csv),
            "--out", str(self.report),
        ]
        if with_photo_id:
            command += ["--photo-id-assets", str(self.photo_id_assets)]
        return subprocess.run(command, capture_output=True, text=True)

    def test_matching_catalog_in_apk_and_aab(self):
        r = self.run_report()
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("Actual unsigned package audit", self.report.read_text())

    def test_wrong_catalog_bytes_rejected(self):
        self.archive(self.aab, "base/assets/", db=b"wrong")
        r = self.run_report()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("packaged catalog differs", r.stderr)

    def test_missing_properties_rejected(self):
        self.archive(self.apk, "assets/", omit_props=True)
        r = self.run_report()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("missing or duplicate", r.stderr)

    def test_photo_id_assets_are_accepted_with_preserved_flags(self):
        self.archive(self.apk, "assets/", include_photo_id_assets=True)
        self.archive(self.aab, "base/assets/", include_photo_id_assets=True)
        r = self.run_report(with_photo_id=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        report = self.report.read_text()
        self.assertIn("research_only=true", report)
        self.assertIn("shipping_allowed=false", report)

    def test_photo_id_assets_rejected_when_not_declared(self):
        self.archive(self.apk, "assets/", include_photo_id_assets=True)
        self.archive(self.aab, "base/assets/", include_photo_id_assets=True)
        r = self.run_report(with_photo_id=False)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("photo-ID assets present without --photo-id-assets", r.stderr)

    def test_research_model_leak_rejected_even_in_photo_id_build(self):
        for path, prefix in ((self.apk, "assets/"), (self.aab, "base/assets/")):
            with self.subTest(path=path):
                self.archive(path, prefix, include_photo_id_assets=True, extra=prefix + "research-genesis/guard.tflite")
                r = self.run_report(with_photo_id=True)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("unapproved model assets", r.stderr)

    def test_wrong_photo_id_checksum_rejected(self):
        self.archive(
            self.apk, "assets/", include_photo_id_assets=True,
            overrides={"everyday/embedder.tflite": b"wrong model bytes"},
        )
        self.archive(self.aab, "base/assets/", include_photo_id_assets=True)
        r = self.run_report(with_photo_id=True)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("packaged photo-ID asset differs", r.stderr)

    def test_shipping_enabled_manifest_rejected(self):
        manifest_path = self.photo_id_assets / "everyday/everyday.json"
        original = json.loads(manifest_path.read_text())
        original["shipping_allowed"] = True
        manifest_path.write_text(json.dumps(original), encoding="utf-8")
        self.archive(self.apk, "assets/", include_photo_id_assets=True)
        self.archive(self.aab, "base/assets/", include_photo_id_assets=True)
        r = self.run_report(with_photo_id=True)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("research_only=true and shipping_allowed=false", r.stderr)


if __name__ == "__main__":
    unittest.main()
