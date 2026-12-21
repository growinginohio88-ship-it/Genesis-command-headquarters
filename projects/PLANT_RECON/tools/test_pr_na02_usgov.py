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
class Flickr(unittest.TestCase):
    def fl(self,cats,lic="https://creativecommons.org/licenses/by/2.0/"):
        p=page(credit="Flickr: Some Botanist",artist="Some Botanist",short="CC BY 2.0",copyrighted="True",lic_url=lic)
        p["categories"]=[{"title":c} for c in cats]; return p
    def test_reviewed_flickr_cc_by_accepted_unapproved(self):
        r=c.check(self.fl(["Category:Flickr images reviewed by FlickreviewR 2"]),"x")
        self.assertEqual(r["provider"],"wikimedia_commons_flickr_reviewed"); self.assertFalse(r["training_approved"])
    def test_unreviewed_or_failed_review_rejected(self):
        self.assertIsNone(c.check(self.fl([]),"x"))
        self.assertIsNone(c.check(self.fl(["Category:Flickr review needed"]),"x"))
        self.assertIsNone(c.check(self.fl(["Category:Flickr images reviewed by FlickreviewR","Category:Flickr images with license problems failed"]),"x"))
    def test_reviewed_but_noncommercial_rejected(self):
        self.assertIsNone(c.check(self.fl(["Category:Flickr images reviewed by FlickreviewR"],lic="https://creativecommons.org/licenses/by-nc/2.0/"),"x"))
if __name__=="__main__": unittest.main()