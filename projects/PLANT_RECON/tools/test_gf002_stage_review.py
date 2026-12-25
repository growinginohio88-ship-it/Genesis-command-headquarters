import hashlib, io, pathlib, sys, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from PIL import Image
from gf002_stage_review import inspect, verify

class StageTests(unittest.TestCase):
    def setUp(self):
        observer=hashlib.sha256(b"inat-observer:42").hexdigest()[:24]
        n=int(hashlib.sha256(("plant-recon-gf002:"+observer).encode()).hexdigest()[:8],16)%100
        self.row=dict(observation_id="10",photo_id="20",scientific_name="Acer rubrum",
            observer_group=observer,split="train" if n<70 else "calibration" if n<85 else "test",license="CC0-1.0")
        self.ob=dict(id=10,user={"id":42},taxon={"rank":"species","name":"Acer rubrum"},
            quality_grade="research",license_code="cc0",observed_on="2026-01-01",created_at="2026-01-01T00:00:00Z",
            photos=[dict(id=20,license_code="cc0",attribution="Example fixture",
            url="https://inaturalist-open-data.s3.amazonaws.com/photos/20/square.jpg")])
    def test_rights(self):
        self.assertTrue(verify(self.row,self.ob)[0].endswith("medium.jpg"))
    def test_noncommercial(self):
        self.ob["photos"][0]["license_code"]="cc-by-nc"
        with self.assertRaises(ValueError): verify(self.row,self.ob)
    def test_wrong_label(self):
        self.ob["taxon"]["name"]="Acer saccharum"
        with self.assertRaises(ValueError): verify(self.row,self.ob)
    def test_observer(self):
        self.ob["user"]["id"]=43
        with self.assertRaises(ValueError): verify(self.row,self.ob)
    def test_wrong_photo(self):
        self.ob["photos"][0]["url"]=self.ob["photos"][0]["url"].replace("/20/","/21/")
        with self.assertRaises(ValueError): verify(self.row,self.ob)
    def test_decode(self):
        b=io.BytesIO();Image.new("RGB",(320,240)).save(b,"JPEG")
        self.assertEqual(inspect(b.getvalue())[:2],(320,240))
    def test_corrupt(self):
        with self.assertRaises(OSError): inspect(b"not a photo")
    def test_small(self):
        b=io.BytesIO();Image.new("RGB",(32,32)).save(b,"PNG")
        with self.assertRaises(ValueError): inspect(b.getvalue())
if __name__=="__main__": unittest.main()
