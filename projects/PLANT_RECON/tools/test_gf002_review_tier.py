import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_review_tier import require_tier
class ReviewTierTest(unittest.TestCase):
    def setUp(self):
        self.row=dict(review_tier="ai_assisted",reviewer="Muse (AI-assisted)",split="train",kind="plant",scientific_name="Acer rubrum",
            rights_evidence_source="https://example.invalid/rights",taxonomy_evidence_source="https://example.invalid/taxonomy",
            rights_evidence_sha256="a"*64,taxonomy_evidence_sha256="b"*64,specimen_review_status="reviewed_no_known_cross_split_overlap")
    def test_ordinary(self):require_tier(self.row)
    def test_calibration(self):require_tier(dict(self.row,split="calibration"))
    def test_final_test(self):
        with self.assertRaises(ValueError):require_tier(dict(self.row,split="test"))
    def test_dangerous(self):
        for name in ("Daucus carota","Amanita muscaria","Conium maculatum"):
            with self.assertRaises(ValueError):require_tier(dict(self.row,scientific_name=name))
    def test_disputed(self):
        with self.assertRaises(ValueError):require_tier(dict(self.row,scientific_name="Pinus brachyptera"))
    def test_fungi(self):
        with self.assertRaises(ValueError):require_tier(dict(self.row,kind="fungus_or_lichen"))
    def test_evidence_missing(self):
        for key in ("rights_evidence_sha256","taxonomy_evidence_sha256","specimen_review_status","reviewer"):
            with self.assertRaises(ValueError):require_tier(dict(self.row,**{key:""}))
    def test_specialist(self):require_tier(dict(self.row,review_tier="qualified_specialist",split="test"))
if __name__=="__main__":unittest.main()
