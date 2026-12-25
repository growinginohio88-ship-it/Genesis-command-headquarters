import hashlib, io, unittest
from PIL import Image
from pr_na02_commons_intake import check
from pr_na02_verify_originals import verify_candidate

def base36(n):
    out=""
    while n:
        n,r=divmod(n,36)
        out="0123456789abcdefghijklmnopqrstuvwxyz"[r]+out
    return out or "0"

class OriginalTests(unittest.TestCase):
    def setUp(self):
        buf=io.BytesIO()
        Image.new("RGB",(500,500),"green").save(buf,format="PNG")
        self.data=buf.getvalue()
        page={"pageid":99,"title":"File:Sample.png","imageinfo":[{
            "url":"https://upload.wikimedia.org/sample.png",
            "descriptionurl":"https://commons.wikimedia.org/wiki/File:Sample.png",
            "mime":"image/png","width":500,"height":500,
            "sha1":base36(int(hashlib.sha1(self.data).hexdigest(),16)),
            "extmetadata":{"Artist":{"value":"Synthetic example"},
              "Credit":{"value":"Own work"},
              "LicenseUrl":{"value":"https://creativecommons.org/licenses/by/4.0/"}}}]}
        self.row=check(page,"Quercus alba")
    def test_verified_not_approved(self):
        r=verify_candidate(self.row,self.data)
        self.assertEqual(r["sha256"],hashlib.sha256(self.data).hexdigest())
        self.assertEqual(r["status"],"original_verified_pending_review")
        self.assertFalse(r["training_approved"])
        self.assertEqual(len(r["dhash"]),16)
    def test_real_api_hex_sha1(self):
        page=self.row["evidence"]
        page["imageinfo"][0]["sha1"]=hashlib.sha1(self.data).hexdigest()
        row=check(page,"Quercus alba")
        self.assertEqual(verify_candidate(row,self.data)["status"],"original_verified_pending_review")
        with self.assertRaisesRegex(ValueError,"SHA-1 mismatch"):
            verify_candidate(row,self.data+b"extra")
    def test_wrong_bytes(self):
        with self.assertRaisesRegex(ValueError,"SHA-1 mismatch"):
            verify_candidate(self.row,self.data+b"extra")
    def test_tampered_attribution(self):
        self.row["attribution"]="wrong creator"
        with self.assertRaisesRegex(ValueError,"differs"):
            verify_candidate(self.row,self.data)
    def test_tampered_evidence(self):
        self.row["evidence"]["title"]="File:Changed.png"
        with self.assertRaisesRegex(ValueError,"digest mismatch"):
            verify_candidate(self.row,self.data)
    def test_preapproved_rejected(self):
        self.row["training_approved"]=True
        with self.assertRaisesRegex(ValueError,"not quarantined"):
            verify_candidate(self.row,self.data)
if __name__=="__main__": unittest.main()
