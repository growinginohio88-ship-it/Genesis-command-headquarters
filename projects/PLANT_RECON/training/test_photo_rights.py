"""The photo-rights gate must stop on any photo without a commercial-use license or a credited photographer."""
import tempfile
import unittest
from pathlib import Path

import photo_rights as pr


class PhotoRightsTest(unittest.TestCase):
    def folders(self, images="1,cc-by\n2,cc0\n", credit="1,CC-BY,ann\n2,CC0,bob\n", focus="3,cc-by\n", focus_credit="3,CC-BY,Cy\n"):
        root = Path(tempfile.mkdtemp())
        for name, text in (("images", images), ("focus_images", focus)):
            (root / f"{name}.csv").write_text("photo_id,license\n" + text)
        for name, text in (("attribution", credit), ("focus_attribution", focus_credit)):
            (root / f"{name}.csv").write_text("photo_id,license,observer_login\n" + text)
        return {"base": str(root), "focus": str(root)}, root / "credits.txt"

    def stops(self, words, **changes):
        folders, _ = self.folders(**changes)
        with self.assertRaises(SystemExit) as e:
            pr.collect(folders)
        self.assertIn(words, str(e.exception))

    def test_clean_lists_pass_and_credit_everyone_once(self):
        folders, path = self.folders()
        _, by, everyone = pr.collect(folders)
        path.write_text(pr.credits_text(by, everyone))
        self.assertEqual(path.read_text(), f"{pr.BY_TITLE}\nann\nCy\n{pr.CC0_TITLE}\nbob\n")
        record = pr.check(folders, path)
        self.assertEqual(record["photographers"], 3)
        self.assertEqual(record["lists"]["base"]["photos"], {"CC-BY": 1, "CC0": 1})

    def test_missing_credit_in_the_app_stops(self):
        folders, path = self.folders()
        path.write_text(f"{pr.BY_TITLE}\nann\n")
        with self.assertRaises(SystemExit):
            pr.check(folders, path)

    def test_bad_rows_stop(self):
        self.stops("not CC0", images="1,cc-by-nc\n2,cc0\n")
        self.stops("no photographer", credit="1,CC-BY,ann\n")
        self.stops("no photographer", credit="1,CC-BY, \n2,CC0,bob\n")
        self.stops("differs", credit="1,CC0,ann\n2,CC0,bob\n")

    def test_a_photo_in_two_observations_counts_once(self):
        folders, _ = self.folders(images="1,cc-by\n1,cc-by\n2,cc0\n")
        self.assertEqual(pr.collect(folders)[0]["lists"]["base"]["photos"], {"CC-BY": 1, "CC0": 1})


if __name__ == "__main__":
    unittest.main()
