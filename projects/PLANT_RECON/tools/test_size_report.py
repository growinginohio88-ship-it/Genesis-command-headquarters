#!/usr/bin/env python3
"""Synthetic package fixtures: verify catalog and test-only model gates without an Android SDK."""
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

        self.test_assets = self.root / "test-assets"
        (self.test_assets / "db").mkdir(parents=True)
        (self.test_assets / "db/plant_recon_content.db").write_bytes(self.db)
        (self.test_assets / "db/db.properties").write_bytes(self.props)
        (self.test_assets / "everyday").mkdir()
        (self.test_assets / "photos").mkdir()
        model_files = {
            "embedder": ("embedder.tflite", b"synthetic 336px embedder"),
            "head": ("everyday_head.bin", b"synthetic quantized head"),
            "labels": ("labels.txt", b"# version=test\n0\tMaple\ttaxon:maple\n"),
        }
        file_manifest = {}
        for key, (name, data) in model_files.items():
            (self.test_assets / "everyday" / name).write_bytes(data)
            file_manifest[key] = {"name": name, "sha256": hashlib.sha256(data).hexdigest()}
        manifest = {
            "version": "everyday-test",
            "input": 336,
            "research_only": True,
            "shipping_allowed": False,
            "files": file_manifest,
        }
        (self.test_assets / "everyday/everyday.json").write_text(json.dumps(manifest), encoding="utf-8")
        (self.test_assets / "photos/plants.pack").write_bytes(b"synthetic plant photo pack")
        (self.test_assets / "photos/plants.tsv").write_bytes(b"taxon\tfile\nmaple\tmaple.webp\n")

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

    def archive(self, path, prefix, db=None, extra=None, omit_props=False, include_test_assets=False, overrides=None):
        with zipfile.ZipFile(path, "w") as archive:
            archive.writestr(prefix + "db/plant_recon_content.db", self.db if db is None else db)
            if not omit_props:
                archive.writestr(prefix + "db/db.properties", self.props)
            if include_test_assets:
                for item in self.test_assets.rglob("*"):
                    if item.is_file() and item.relative_to(self.test_assets).as_posix().startswith(("everyday/", "photos/")):
                        relative = item.relative_to(self.test_assets).as_posix()
                        data = (overrides or {}).get(relative, item.read_bytes())
                        archive.writestr(prefix + relative, data)
            if extra:
                archive.writestr(extra, b"synthetic")

    def run_report(self, photo_id_test=False):
        command = [
            sys.executable, "-I", str(self.script),
            "--apk", str(self.debug),
            "--release-apk", str(self.apk),
            "--aab", str(self.aab),
            "--apks-total-csv", str(self.csv),
            "--out", str(self.report),
        ]
        if photo_id_test:
            command += ["--test-assets", str(self.test_assets)]
        return subprocess.run(command, capture_output=True, text=True)

    def test_matching_catalog_in_apk_and_aab(self):
        r = self.run_report()
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("Actual unsigned package audit", self.report.read_text())

    def test_complete_device_download_ceiling(self):
        self.csv.write_text("synthetic,194000000,195000000\n")
        r = self.run_report()
        self.assertEqual(r.returncode, 0, r.stderr)
        self.csv.write_text("synthetic,194000000,195000001\n")
        r = self.run_report()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("FAIL over 195 MB ceiling", self.report.read_text())

    def test_complete_distribution_files_over_ceiling_rejected(self):
        for path in (self.apk, self.aab):
            with self.subTest(path=path):
                original = path.read_bytes()
                try:
                    with path.open("r+b") as stream:
                        stream.truncate(195000001)
                    r = self.run_report()
                    self.assertNotEqual(r.returncode, 0)
                    self.assertIn("exceeds 195 MB complete app ceiling", r.stderr)
                finally:
                    path.write_bytes(original)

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

    def test_test_only_photo_id_assets_are_accepted_with_preserved_flags(self):
        self.archive(self.apk, "assets/", include_test_assets=True)
        self.archive(self.aab, "base/assets/", include_test_assets=True)
        r = self.run_report(photo_id_test=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        report = self.report.read_text()
        self.assertIn("research_only=true", report)
        self.assertIn("shipping_allowed=false", report)

    def test_photo_id_assets_rejected_without_explicit_test_switch(self):
        self.archive(self.apk, "assets/", include_test_assets=True)
        self.archive(self.aab, "base/assets/", include_test_assets=True)
        r = self.run_report(photo_id_test=False)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("photo-ID assets present without the explicit test switch", r.stderr)

    def test_research_model_leak_rejected_even_in_photo_id_test_build(self):
        for path, prefix in ((self.apk, "assets/"), (self.aab, "base/assets/")):
            with self.subTest(path=path):
                self.archive(path, prefix, include_test_assets=True, extra=prefix + "research-genesis/guard.tflite")
                r = self.run_report(photo_id_test=True)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("unapproved model assets", r.stderr)

    def test_wrong_photo_id_checksum_rejected(self):
        self.archive(
            self.apk, "assets/", include_test_assets=True,
            overrides={"everyday/embedder.tflite": b"wrong model bytes"},
        )
        self.archive(self.aab, "base/assets/", include_test_assets=True)
        r = self.run_report(photo_id_test=True)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("packaged photo-ID asset differs", r.stderr)

    def test_shipping_enabled_manifest_rejected(self):
        manifest_path = self.test_assets / "everyday/everyday.json"
        original = json.loads(manifest_path.read_text())
        original["shipping_allowed"] = True
        manifest_path.write_text(json.dumps(original), encoding="utf-8")
        self.archive(self.apk, "assets/", include_test_assets=True)
        self.archive(self.aab, "base/assets/", include_test_assets=True)
        r = self.run_report(photo_id_test=True)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("research_only=true and shipping_allowed=false", r.stderr)


if __name__ == "__main__":
    unittest.main()
