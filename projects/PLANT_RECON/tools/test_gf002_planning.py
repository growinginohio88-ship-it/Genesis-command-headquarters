import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_audit_review import validate_taxa
from gf002_plan_tranche import choose,crosswalk
def taxon(cid,name,rank,parent):
    return dict(canonical_id=cid,scientific_name=name,rank=rank,parent_id=parent,kingdom="Plantae",
        external_id=cid,authority="fixture",authority_url="https://example.invalid",reconciliation_status="reviewed")
def candidate(id,name,group,count):
    return dict(external_taxon_id=str(id),scientific_name=name,group=group,eligible_observation_count=str(count),recognition_status="not_trained")
class Tests(unittest.TestCase):
    def setUp(self):
        self.rows=[taxon("plantae","Plantae","kingdom",""),taxon("acer","Acer","genus","plantae"),
            taxon("acer_rubrum","Acer rubrum","species","acer")]
    def test_valid(self):self.assertEqual(len(validate_taxa(self.rows)),3)
    def test_orphan(self):
        self.rows[2]["parent_id"]="missing"
        with self.assertRaises(ValueError):validate_taxa(self.rows)
    def test_cycle(self):
        self.rows[1]["parent_id"]="acer_rubrum"
        with self.assertRaises(ValueError):validate_taxa(self.rows)
    def test_duplicate(self):
        with self.assertRaises(ValueError):validate_taxa(self.rows+self.rows)
    def test_unreviewed(self):
        self.rows[2]["reconciliation_status"]="pending"
        with self.assertRaises(ValueError):validate_taxa(self.rows)
    def test_name_mismatch(self):
        self.rows[2]["scientific_name"]="Quercus alba"
        with self.assertRaises(ValueError):validate_taxa(self.rows)
    def test_plan(self):
        a=candidate(1,"Conium maculatum","flowering_plants",1)
        b=candidate(2,"Acer rubrum","flowering_plants",100)
        self.assertEqual(choose([b,a])[0],a)
        with self.assertRaises(ValueError):choose([a,a])
    def test_crosswalk_exact(self):
        row=candidate(2,"Acer rubrum","flowering_plants",100)
        data=dict(matchType="EXACT",status="ACCEPTED",rank="SPECIES",canonicalName="Acer rubrum",
            kingdom="Plantae",usageKey=1,family="Sapindaceae",genus="Acer")
        result=crosswalk(row,lambda n:(data,"https://example.invalid"))
        self.assertEqual(result["crosswalk_status"],"exact_candidate")
        self.assertEqual(result["review_status"],"pending")
        self.assertEqual(result["canonical_id"],"")
        data["status"]="SYNONYM"
        self.assertEqual(crosswalk(row,lambda n:(data,"https://example.invalid"))["crosswalk_status"],"unresolved")
if __name__=="__main__":unittest.main()
