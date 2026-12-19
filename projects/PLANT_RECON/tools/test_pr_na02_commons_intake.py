import copy
import unittest
from pr_na02_commons_intake import check

class IntakeTests(unittest.TestCase):
    def setUp(self):
        self.page={"pageid":1,"title":"File:Example.jpg","imageinfo":[{
            "url":"https://upload.wikimedia.org/example.jpg",
            "descriptionurl":"https://commons.wikimedia.org/wiki/File:Example.jpg",
            "mime":"image/jpeg","width":1000,"height":800,"sha1":"sample",
            "extmetadata":{"Artist":{"value":"<b>Example creator</b>"},
              "Credit":{"value":"Own work"},"LicenseUrl":{"value":"https://creativecommons.org/licenses/by/4.0/"}}}]}
    def candidate(self):
        return check(self.page,"Quercus alba")
    def test_metadata_not_approval(self):
        r=self.candidate()
        self.assertEqual(r["license"],"CC-BY-4.0")
        self.assertEqual(r["review"],"pending")
        self.assertEqual(r["rights_approved"],"no")
        self.assertEqual(r["split"],"unassigned")
        self.assertFalse(r["training_approved"])
        self.assertEqual(len(r["rights_evidence_sha256"]),64)
    def test_excluded_licences(self):
        for suffix in ("by-nc/4.0/","by-sa/4.0/","by-nd/4.0/"):
            self.page["imageinfo"][0]["extmetadata"]["LicenseUrl"]["value"]="https://creativecommons.org/licenses/"+suffix
            self.assertIsNone(self.candidate())
    def test_inat_hidden_provenance(self):
        self.page["imageinfo"][0]["extmetadata"]["ImageDescription"]={"value":"Originally at https://www.inaturalist.org/observations/123"}
        self.assertIsNone(self.candidate())
    def test_import(self):
        self.page["imageinfo"][0]["extmetadata"]["Credit"]["value"]="Flickr import"
        self.assertIsNone(self.candidate())
    def test_missing_author(self):
        del self.page["imageinfo"][0]["extmetadata"]["Artist"]
        self.assertIsNone(self.candidate())
    def test_unknown_restrictions(self):
        self.page["imageinfo"][0]["extmetadata"]["Restrictions"]={"value":"other rights"}
        self.assertIsNone(self.candidate())
    def test_small_media(self):
        self.page["imageinfo"][0]["width"]=100
        self.assertIsNone(self.candidate())
    def test_oversized_original(self):
        self.page["imageinfo"][0]["size"]=13*1024*1024
        self.assertIsNone(self.candidate())
    def test_oversized_dimensions(self):
        self.page["imageinfo"][0]["width"]=10000
        self.page["imageinfo"][0]["height"]=5000
        self.assertIsNone(self.candidate())
    def test_unknown_media_host(self):
        self.page["imageinfo"][0]["url"]="https://example.org/photo.jpg"
        self.assertIsNone(self.candidate())
if __name__=="__main__": unittest.main()
