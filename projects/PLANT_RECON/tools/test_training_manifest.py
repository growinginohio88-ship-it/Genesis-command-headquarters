#!/usr/bin/env python3
import csv, hashlib, pathlib, sys, tempfile, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from train_botanical_models import read_manifest, label_for
class ManifestTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=pathlib.Path(self.tmp.name)
        self.rows=[]
        for i,split in enumerate(("train","calibration","test")):
            raw=f"fixture {i}".encode();name=f"{i}.jpg";(self.root/name).write_bytes(raw)
            self.rows.append(dict(observation_id=str(i),observer_group=str(i),path=name,sha256=hashlib.sha256(raw).hexdigest(),
                scientific_name="Acer rubrum",kind="plant",split=split,license="CC0-1.0",attribution="fixture",
                source="fixture",review="approved"))
    def tearDown(self): self.tmp.cleanup()
    def read(self):
        p=self.root/"manifest.csv"
        with p.open("w",newline="") as f:
            w=csv.DictWriter(f,fieldnames=list(self.rows[0]));w.writeheader();w.writerows(self.rows)
        return read_manifest(p)
    def test_clean_split(self): self.assertEqual(len(self.read()),3)
    def test_nc_photo_rejected(self):
        self.rows[0]["license"]="CC-BY-NC-4.0"
        with self.assertRaises(ValueError): self.read()
    def test_review_required(self):
        self.rows[0]["review"]="unreviewed"
        with self.assertRaises(ValueError): self.read()
    def test_observer_leakage(self):
        self.rows[1]["observer_group"]=self.rows[0]["observer_group"]
        with self.assertRaises(ValueError): self.read()
    def test_photo_digest_verified(self):
        self.rows[0]["sha256"]="0"*64
        with self.assertRaises(ValueError): self.read()
    def test_unknown_not_species(self):
        self.rows[0]["kind"]="unknown"
        self.assertEqual(label_for(self.rows[0],"species"),"__unsupported__")
if __name__=="__main__": unittest.main()
