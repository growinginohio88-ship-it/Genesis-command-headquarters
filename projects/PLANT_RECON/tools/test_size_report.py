#!/usr/bin/env python3
"""Synthetic archive fixtures: verify packaging gates without real models or Android SDK."""
import hashlib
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

    def archive(self, path, prefix, db=None, extra=None, omit_props=False):
        with zipfile.ZipFile(path, "w") as z:
            z.writestr(prefix + "db/plant_recon_content.db", self.db if db is None else db)
            if not omit_props:
                z.writestr(prefix + "db/db.properties", self.props)
            if extra:
                z.writestr(extra, b"synthetic")

    def run_report(self):
        return subprocess.run([sys.executable, "-I", str(self.script),
                               "--apk", str(self.debug), "--release-apk", str(self.apk),
                               "--aab", str(self.aab), "--apks-total-csv", str(self.csv),
                               "--out", str(self.report)], capture_output=True, text=True)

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

    def test_model_leak_rejected_in_either_archive(self):
        for path, prefix in ((self.apk, "assets/"), (self.aab, "base/assets/")):
            with self.subTest(path=path):
                self.archive(path, prefix, extra=prefix+"research-genesis/guard.tflite")
                r = self.run_report()
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("unapproved model assets", r.stderr)
                self.archive(path, prefix)

if __name__ == "__main__":
    unittest.main()
