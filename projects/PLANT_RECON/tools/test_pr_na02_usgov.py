import unittest
import pr_na02_commons_intake as c
def page(credit="U.S. Fish and Wildlife Service",artist="USFWS Mountain-Prairie",short="Public domain",copyrighted="False",lic_url=""):
    em={"Credit":{"value":credit},"Artist":{"value":artist},"LicenseShortName":{"value":short},"Copyrighted":{"value":copyrighted},"LicenseUrl":{"value":lic_url}}
    return {"pageid":7,"title":"File:Sagittaria latifolia.jpg","imageinfo":[{"extmetadata":em,"mime":"image/jpeg","width":2000,"height":1500,"size":900000,
        "descriptionurl":"https://commons.wikimedia.org/wiki/File:S.jpg","url":"https://upload.wikimedia.org/wikipedia/commons/a/ab/S.jpg","sha1":"a"*40}]}
class T(unittest.TestCase):
    def test_usgov_candidate_unapproved(self):
        r=c.check(page(),"Sagittaria latifolia"); self.assertEqual(r["license"],"public-domain"); self.assertFalse(r["training_approved"]); self.assertEqual(r["rights_approved"],"no")
    def test_requires_agency_and_pd_and_not_copyrighted(self):
        self.assertIsNone(c.check(page(credit="John Smith",artist="John Smith"),"x"))
        self.assertIsNone(c.check(page(short="CC BY-SA 4.0"),"x"))
        self.assertIsNone(c.check(page(copyrighted="True"),"x"))
    def test_inat_still_excluded(self):
        p=page(); p["imageinfo"][0]["extmetadata"]["Credit"]["value"]="U.S. Fish and Wildlife Service via inaturalist.org"; self.assertIsNone(c.check(p,"x"))
if __name__=="__main__": unittest.main()