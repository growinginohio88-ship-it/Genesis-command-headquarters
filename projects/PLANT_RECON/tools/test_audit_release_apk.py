#!/usr/bin/env python3
"""Regression tests for the release APK size gate."""
import importlib.util
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("audit_release_apk", HERE / "audit_release_apk.py")
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class ReleaseApkSizeTests(unittest.TestCase):
    def test_apk_at_limit_is_accepted(self):
        with tempfile.TemporaryDirectory() as td:
            apk = Path(td) / "release.apk"
            apk.write_bytes(b"x" * 100)
            self.assertEqual(100, MODULE.validate_apk_size(apk, 100))

    def test_apk_over_limit_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            apk = Path(td) / "release.apk"
            apk.write_bytes(b"x" * 101)
            with self.assertRaisesRegex(ValueError, "limit is 100 bytes"):
                MODULE.validate_apk_size(apk, 100)

    def test_nonpositive_limit_is_rejected(self):
        with tempfile.TemporaryDirectory() as td:
            apk = Path(td) / "release.apk"
            apk.write_bytes(b"x")
            with self.assertRaisesRegex(ValueError, "positive number"):
                MODULE.validate_apk_size(apk, 0)


if __name__ == "__main__":
    unittest.main()
