import io, json, unittest
from unittest import mock
from PIL import Image
import pr_na02_verify_gbif as v

def jpeg(w=500,h=500,color=(10,120,30)):
    b=io.BytesIO(); Image.new("RGB",(w,h),color).save(b,"JPEG"); return b.getvalue()
class T(unittest.TestCase):
    def test_inspect_ok_and_never_approved(self):
        r=v.inspect_image(jpeg()); self.assertFalse(r["training_approved"]); self.assertEqual(r["hash_basis"],"fixity_only_no_provider_checksum"); self.assertEqual(len(r["dhash"]),16)
    def test_small_garbage_and_wrong_format_rejected(self):
        for d in (jpeg(200,200),b"not an image",b""):
            with self.assertRaises(Exception): v.inspect_image(d)
        b=io.BytesIO(); Image.new("RGB",(500,500)).save(b,"GIF")
        with self.assertRaises(ValueError): v.inspect_image(b.getvalue())
    def test_private_and_non_https_hosts_refused(self):
        for u in ("http://example.com/a.jpg","https://user:pw@example.com/a.jpg","https://localhost/a.jpg","https://127.0.0.1/a.jpg","https://169.254.169.254/x.jpg","https://10.0.0.5/x.jpg"):
            with self.assertRaises((ValueError,OSError),msg=u): v.public_host(u)
    def test_redirect_to_private_refused(self):
        class R(io.BytesIO):
            def geturl(self): return "https://127.0.0.1/x.jpg"
            def __enter__(self): return self
            def __exit__(self,*a): pass
        with mock.patch.object(v,"public_host",side_effect=[None,ValueError("host not public")]), mock.patch.object(v.urllib.request,"urlopen",return_value=R(b"x")):
            with self.assertRaises(ValueError): v.download("https://example.com/a.jpg","ua")
    def test_check_row_gates(self):
        ev={"a":1}; import hashlib
        d=hashlib.sha256(json.dumps(ev,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
        row={"training_approved":False,"rights_approved":"no","license":"CC-BY-4.0","attribution":"x","evidence":ev,"rights_evidence_sha256":d}
        v.check_row(row)
        for k,val in (("license","CC-BY-NC-4.0"),("training_approved",True),("attribution",""),("rights_evidence_sha256","0"*64)):
            with self.assertRaises(ValueError): v.check_row({**row,k:val})
        with self.assertRaises(ValueError): v.check_row({**row,"evidence":{"a":1,"u":"https://www.inaturalist.org/x"}})
if __name__=="__main__": unittest.main()