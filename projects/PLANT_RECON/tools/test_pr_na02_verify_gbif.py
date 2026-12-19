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
class Breaker(unittest.TestCase):
    def test_dead_host_skipped_and_slots_not_used(self):
        import hashlib, sys, tempfile, urllib.error
        from pathlib import Path
        d=Path(tempfile.mkdtemp()); rows=[]
        for i in range(12):
            host="down.example.org" if i<8 else "up.example.org"
            ev={"i":i}; dg=hashlib.sha256(json.dumps(ev,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
            rows.append({"photo_id":f"p{i}","scientific_name":"Quercus alba","source":"s","media_url":f"https://{host}/{i}.jpg","training_approved":False,
                         "rights_approved":"no","license":"CC0-1.0","attribution":"x","evidence":ev,"rights_evidence_sha256":dg})
        (d/"c.jsonl").write_text("\n".join(json.dumps(r) for r in rows))
        def fake(url,ua):
            if "down." in url: raise urllib.error.HTTPError(url,502,"Bad Gateway",None,None)
            return jpeg(color=(int(url.split("/")[-1].split(".")[0])*20,90,40))
        argv=["x","--candidates",str(d/"c.jsonl"),"--quarantine",str(d/"q"),"--report",str(d/"r.jsonl"),"--user-agent","ua","--limit","100","--per-species","3"]
        with mock.patch.object(v,"download",side_effect=fake), mock.patch.object(sys,"argv",argv):
            v.main()
        rep=[json.loads(l) for l in (d/"r.jsonl").read_text().splitlines()]
        self.assertEqual(sum(r.get("reason","").startswith("HTTP Error 502") for r in rep),5)        # breaker opens after 5
        self.assertEqual(sum("circuit open" in r.get("reason","") for r in rep),3)                   # rest of the dead host skipped
        self.assertEqual(sum(r.get("status")=="original_verified_pending_review" for r in rep),3)    # failures did not use the 3 slots
        self.assertTrue(all(r["training_approved"] is False for r in rep))
if __name__=="__main__": unittest.main()