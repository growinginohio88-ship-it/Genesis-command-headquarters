import unittest
import pr_na02_gbif_media_intake as g
def occ(**kw):
    o={"key":1,"datasetKey":"d","species":"Quercus alba","speciesKey":9,"taxonomicStatus":"ACCEPTED","taxonRank":"SPECIES","license":"http://creativecommons.org/publicdomain/zero/1.0/legalcode",
       "media":[{"type":"StillImage","identifier":"https://example.edu/a.jpg","license":"http://creativecommons.org/licenses/by/4.0/","creator":"Jane Doe"}]}
    o.update(kw); return o
class T(unittest.TestCase):
    def rows(self,o): return list(g.candidates_from_occurrence(o,{"title":"Test"}))
    def test_cc_by_4_kept_unapproved(self):
        r=self.rows(occ())[0]; self.assertEqual(r["license"],"CC-BY-4.0"); self.assertFalse(r["training_approved"]); self.assertEqual(r["rights_approved"],"no")
    def test_noncommercial_and_sharealike_rejected(self):
        for l in ("http://creativecommons.org/licenses/by-nc/4.0/","http://creativecommons.org/licenses/by-sa/4.0/","CC_BY_NC_4_0","http://creativecommons.org/licenses/by/3.0/"):
            o=occ(); o["media"][0]["license"]=l; self.assertEqual(self.rows(o),[],l)
    def test_record_license_only_when_media_blank(self):
        o=occ(); o["media"][0]["license"]=None
        self.assertEqual(self.rows(o),[])   # blank photo licence is skipped by default
        self.assertEqual(list(g.candidates_from_occurrence(o,{"title":"T"},"",True))[0]["license_level"],"record")
        o=occ(license="http://creativecommons.org/licenses/by-nc/4.0/"); o["media"][0]["license"]=None
        self.assertEqual(list(g.candidates_from_occurrence(o,{"title":"T"},"",True)),[])
    def test_inat_marker_anywhere_rejects(self):
        o=occ(); o["media"][0]["references"]="https://www.inaturalist.org/photos/1"; self.assertEqual(self.rows(o),[])
        self.assertEqual(self.rows(occ(occurrenceID="https://www.inaturalist.org/observations/1")),[])
    def test_missing_creator_or_http_rejected(self):
        o=occ(); o["media"][0]["creator"]=""; self.assertEqual(self.rows(o),[])
        o=occ(); o["media"][0]["identifier"]="ftp://example.edu/a.jpg"; self.assertEqual(self.rows(o),[])
        o=occ(); o["media"][0]["identifier"]="https://user:pw@example.edu/a.jpg"; self.assertEqual(self.rows(o),[])
    def test_unaccepted_or_non_species_rejected(self):
        self.assertEqual(self.rows(occ(taxonomicStatus="SYNONYM")),[]); self.assertEqual(self.rows(occ(taxonRank="GENUS")),[])
    def test_dataset_gate(self):
        self.assertTrue(g.dataset_ok("50c9509d-22c7-4a22-a47d-8c48425ef4a7",{}))
        self.assertTrue(g.dataset_ok("x",{"description":"mirror of iNaturalist data"}))
        self.assertIsNone(g.dataset_ok("x",{"title":"Prairie Fen"}))
class T2(unittest.TestCase):
    def test_http_upgraded_to_https_and_flagged(self):
        o=occ(); o["media"][0]["identifier"]="http://example.edu/a.jpg"
        r=list(g.candidates_from_occurrence(o,{"title":"T"}))[0]; self.assertTrue(r["media_url"].startswith("https://")); self.assertTrue(r["url_upgraded_from_http"])
    def test_default_creator_only_when_supplied(self):
        o=occ(); o["media"][0]["creator"]=None; o["media"][0]["license"]=None
        self.assertEqual(list(g.candidates_from_occurrence(o,{"title":"T"})),[])
        r=list(g.candidates_from_occurrence(o,{"title":"T"},"Marc Kummel",True))[0]; self.assertEqual(r["creator_source"],"allowlist_default"); self.assertEqual(r["license"],"CC0-1.0")
    def test_nc_sa_photo_rejected_even_if_record_is_cc0(self):
        o=occ(); o["media"][0]["license"]="http://creativecommons.org/licenses/by-nc-sa/3.0/"
        self.assertEqual(list(g.candidates_from_occurrence(o,{"title":"T"})),[])
if __name__=="__main__": unittest.main()