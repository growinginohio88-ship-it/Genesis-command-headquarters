import csv,hashlib,json,pathlib,random,sys,tempfile,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from PIL import Image
from gf002_stage_review import inspect
from gf002_audit_review import audit,PHOTO_FIELDS,TAXON_FIELDS
from gf002_export_training import export

def write(path,rows,fields):
    with path.open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
def taxon(cid,name,rank,parent):
    return dict(canonical_id=cid,scientific_name=name,rank=rank,parent_id=parent,kingdom="Plantae",
        external_id=cid,authority="test fixture",authority_url="https://example.invalid",reconciliation_status="reviewed")
class ReviewGateTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.root=pathlib.Path(self.tmp.name)
        self.taxa=self.root/"taxa.csv"
        write(self.taxa,[taxon("plantae","Plantae","kingdom",""),taxon("acer","Acer","genus","plantae"),
            taxon("acer_rubrum","Acer rubrum","species","acer")],TAXON_FIELDS)
        self.tranche=self.root/"tranche.txt";self.tranche.write_text("acer_rubrum\n")
        self.manifest=self.root/"review.csv"
        self.excluded=self.root/"pilot.csv"
        self.pilots=[dict(observation_id=str(1000+i),photo_id=str(2000+i),sha256=hashlib.sha256(str(i).encode()).hexdigest(),
            dhash=f"{i:016x}",observer_group="pilot_"+str(i),source="fixture") for i in range(101)]
        write(self.excluded,self.pilots,list(self.pilots[0]))
        self.proof=self.root/"proof.json";self.proof.write_text(json.dumps(dict(exclusion_audit_complete=True,pilot_expected=101,
            pilot_fingerprints_recovered=101,pilot_recovery_failures=[])))
        p=self.root/"fixture.png"
        rng=random.Random(1849);im=Image.frombytes("RGB",(320,320),rng.randbytes(320*320*3));im.save(p)
        raw=p.read_bytes();_,_,sig,_=inspect(raw)
        self.row={k:"fixture" for k in PHOTO_FIELDS}
        self.row.update(observation_id="1",photo_id="2",observer_group="observer",specimen_group="specimen",
            path=p.name,sha256=hashlib.sha256(raw).hexdigest(),dhash=f"{sig:016x}",scientific_name="Acer rubrum",
            canonical_id="acer_rubrum",kind="plant",split="train",license="CC0-1.0",
            license_url="https://creativecommons.org/publicdomain/zero/1.0/",source="https://example.invalid/observation",
            photo_source="https://example.invalid/photo",review="approved",review_date="2026-01-01",
            rights_approved="yes",visual_label_verified="yes",taxon_verified="yes",license_version_verified="yes")
    def tearDown(self):self.tmp.cleanup()
    def check(self,rows):
        write(self.manifest,rows,PHOTO_FIELDS)
        return audit(self.taxa,[self.manifest],self.excluded,self.tranche,self.root/"audit")
    def test_valid_image_is_counted_but_not_ready(self):
        report=self.check([self.row]);self.assertEqual(report["approved_images"],1);self.assertEqual(report["ready_taxa"],0)
    def test_pending_not_approved(self):
        self.row["review"]="pending";self.assertEqual(self.check([self.row])["approved_images"],0)
    def test_missing_signoff(self):
        self.row["rights_approved"]=""
        with self.assertRaises(ValueError):self.check([self.row])
    def test_hash_mismatch(self):
        self.row["sha256"]="f"*64
        with self.assertRaises(ValueError):self.check([self.row])
    def test_observer_overlap(self):
        self.row["observer_group"]="pilot_0"
        with self.assertRaises(ValueError):self.check([self.row])
    def test_duplicate(self):
        with self.assertRaises(ValueError):self.check([self.row,dict(self.row,observation_id="3",photo_id="4")])
    def test_export_blocks_undercoverage(self):
        write(self.manifest,[self.row],PHOTO_FIELDS)
        output=self.root/"export"
        with self.assertRaises(SystemExit):export(self.taxa,[self.manifest],self.excluded,self.proof,self.tranche,output)
        self.assertFalse((output/"training.csv").exists())
        self.assertFalse(json.loads((output/"handoff.json").read_text())["ready_for_gf003"])
    def test_research_undercoverage_fails_closed(self):
        write(self.manifest,[self.row],PHOTO_FIELDS)
        output=self.root/"research"
        with self.assertRaises(SystemExit):export(self.taxa,[self.manifest],self.excluded,self.proof,self.tranche,output,research_only=True)
        self.assertFalse((output/"research_training.csv").exists())
        decision=json.loads((output/"handoff.json").read_text())
        self.assertFalse(decision["ready_for_gf003_research"])
        self.assertFalse(decision["ready_for_gf003"])
if __name__=="__main__":unittest.main()
