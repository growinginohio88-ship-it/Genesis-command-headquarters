"""Synthetic scorer contract checks; no botanical accuracy evidence."""
import csv
import hashlib
import tempfile
import unittest
from pathlib import Path
from PIL import Image
from score_gf003_rejection import score

class ScorerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        p = self.root/"a.png"
        Image.new("RGB",(64,64),(0,0,0)).save(p)
        self.model = self.root/"model.tsv"
        self.model.write_text("PRGF003\t1\t88\t2\n"+"\t".join(["pr_gbif_1","Acer rubrum","0.8"]+["0"]*88)+"\n"+"\t".join(["pr_gbif_2","Pinus strobus","0.2"]+["0"]*88)+"\n")
        self.row = [hashlib.sha256(p.read_bytes()).hexdigest(),"group-1","Acer rubrum","a.png","evaluation","independent_review_pass","approved"]
        self.manifest = self.root/"manifest.csv"
        self.output = self.root/"scores.csv"
    def write(self,row):
        with self.manifest.open("w",newline="") as f:
            w=csv.writer(f)
            w.writerow("photo_sha256,group_id,truth,file,split,review_status,rights_status".split(","))
            w.writerow(row)
    def run_score(self):
        score(self.model,self.manifest,self.root,"evaluation",self.output)
    def test_rank(self):
        self.write(self.row)
        self.run_score()
        with self.output.open() as f:
            r=next(csv.DictReader(f))
        self.assertEqual(r["top1"],"Acer rubrum")
        self.assertEqual(float(r["top_score"]),.8)
    def test_rejections(self):
        for i,val in [(0,"0"*64),(5,"research_review_pass"),(6,"pending"),(3,"../outside.png"),(4,"calibration")]:
            with self.subTest(field=i):
                row=self.row.copy()
                row[i]=val
                self.write(row)
                with self.assertRaises(ValueError):
                    self.run_score()
                self.assertFalse(self.output.exists())

if __name__=="__main__":
    unittest.main()
