import hashlib
import csv, tempfile, unittest
from pathlib import Path
import numpy as np
import train_genesis_engine as t

class Pre(unittest.TestCase):
    def test_shape_and_constant(self):
        a=np.full((300,500,3),77.0); x=t.to_input(a); self.assertEqual(x.shape,(224,224,3)); self.assertTrue(np.allclose(x,77))
    def test_center_crop_ignores_border(self):
        a=np.zeros((400,400,3)); a[:,:20]=255; a[:,-20:]=255   # borders outside the 87.5% crop
        self.assertLess(t.to_input(a).max(),1e-6)
    def test_matches_kotlin_sample_formula(self):
        a=np.random.default_rng(1).uniform(0,255,(50,80,3)); x=t.to_input(a,size=8,crop=1.0)
        side=50; x0=(80-side)/2; sx=x0+(3+.5)*side/8-.5; sy=(5+.5)*side/8-.5
        xa,ya=int(sx),int(sy); fx,fy=sx-xa,sy-ya
        top=a[ya,xa]*(1-fx)+a[ya,xa+1]*fx; bot=a[ya+1,xa]*(1-fx)+a[ya+1,xa+1]*fx
        self.assertTrue(np.allclose(x[5,3],top*(1-fy)+bot*fy,atol=1e-3))
class Splits(unittest.TestCase):
    def test_deterministic_and_photographer_grouped(self):
        self.assertEqual(t.split_of("Quercus alba","Jane"),t.split_of("Quercus alba"," jane "))
        c=__import__("collections").Counter(t.split_of("Quercus alba",f"p{i}") for i in range(2000))
        self.assertTrue(0.65<c["train"]/2000<0.75 and 0.12<c["test"]/2000<0.18)
class Collect(unittest.TestCase):
    def test_rejected_dropped_and_reviewed_mode(self):
        s=Path(tempfile.mkdtemp()); src=s/"runs"/"r"/"gbif"; (src/"stage3").mkdir(parents=True); (src/"originals").mkdir()
        hashes=[hashlib.sha256(bytes([i])).hexdigest() for i in range(3)]
        f=["photo_id","scientific_name","license","attribution","observer_candidate","source","sha256","dhash","specimen_type","organs","proposed_split","training_approved"]
        with (src/"stage3"/"proposed_manifest.csv").open("w",newline="") as fh:
            w=csv.DictWriter(fh,fieldnames=f); w.writeheader()
            for i,sha in enumerate(hashes):
                w.writerow({"photo_id":str(i),"scientific_name":"Q a","license":"CC0-1.0","attribution":"x","observer_candidate":f"o{i}","source":"s","sha256":sha,
                            "dhash":f"{(0xFFFF<<(i*20))&(2**64-1):016x}","specimen_type":"live_unconfirmed","organs":"leaf","proposed_split":"train","training_approved":"false"})
                (src/"originals"/(sha+".jpg")).write_bytes(bytes([i]))
        (s/"review").mkdir()
        with (s/"review"/"review_decisions.csv").open("w",newline="") as fh:
            w=csv.DictWriter(fh,fieldnames=["photo_id","sha256","scientific_name","decision","reason","reviewer","reviewed_at","source_run","specialist_required"]); w.writeheader()
            w.writerow({"sha256":hashes[0],"decision":"wrong"}); w.writerow({"sha256":hashes[1],"decision":"approve","reviewer":"Test","reviewed_at":"2026-12-19","source_run":"r/gbif","photo_id":"1","scientific_name":"Q a","reason":"approved"})
        rows,_=t.collect(s,"research"); self.assertEqual(sorted(r["sha256"] for r in rows),sorted(hashes[1:]))
        rows,_=t.collect(s,"reviewed"); self.assertEqual([r["sha256"] for r in rows],[hashes[1]])
        (src/"originals"/(hashes[1]+".jpg")).write_bytes(b"replacement")
        self.assertFalse(t.collect(s,"reviewed")[0])
if __name__=="__main__": unittest.main()
