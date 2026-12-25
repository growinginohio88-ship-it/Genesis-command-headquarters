import csv
import tempfile
import unittest
from pathlib import Path
from audit_training_rights import audit

class RightsAuditTest(unittest.TestCase):
    def run_fixture(self, license="cc-by", credit_license="CC-BY", creator="observer", source="https://www.inaturalist.org/photos/1"):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)
            (p/"images.csv").write_text("photo_id,license\n1," + license + "\n")
            with (p/"attribution.csv").open("w", newline="") as stream:
                csv.writer(stream).writerows([["photo_id","license","observer_login","source_url"],["1",credit_license,creator,source]])
            return audit(p)

    def test_matching_metadata_not_release_approval(self):
        r = self.run_fixture()
        self.assertTrue(r["metadata_check_pass"])
        self.assertFalse(r["license_reviewed"])
        self.assertFalse(r["shipping_allowed"])

    def test_noncommercial_rejected(self):
        self.assertFalse(self.run_fixture("cc-by-nc","CC-BY-NC")["metadata_check_pass"])

    def test_missing_creator_rejected(self):
        self.assertFalse(self.run_fixture(creator="")["metadata_check_pass"])

    def test_wrong_source_rejected(self):
        self.assertFalse(self.run_fixture(source="https://example.com/photos/1")["metadata_check_pass"])

    def test_license_mismatch_rejected(self):
        self.assertFalse(self.run_fixture(credit_license="CC0")["metadata_check_pass"])

if __name__ == "__main__":
    unittest.main()
