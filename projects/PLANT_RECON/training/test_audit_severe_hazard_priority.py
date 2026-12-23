import unittest
from audit_severe_hazard_priority import priority, tier, lower95, evaluate

class SeverityPriorityTest(unittest.TestCase):
    def test_fatal_genus_inherited_despite_moderate_species(self):
        rows=[{"rank":"genus","name":"Example","hazards":[{"severity":"potentially_fatal","routes":["ingestion"]}]},
              {"rank":"species","name":"Example minor","hazards":[{"severity":"moderate","routes":["skin_contact"]}]}]
        self.assertEqual(priority("Example minor",rows),"critical")
    def test_moderate_ingestion_and_unknown_are_priorities(self):
        self.assertEqual(tier([{"severity":"moderate","routes":["ingestion"]}]),"medical_review_priority")
        self.assertEqual(tier([]),"medical_review_priority")
        self.assertEqual(tier([{"severity":"mild"}]),"medical_review_priority")
    def test_minor_does_not_mean_safe(self):
        self.assertEqual(tier([{"severity":"mild","routes":["skin_contact"]}]),"lower_priority")
    def test_small_perfect_sample_not_proof(self):
        self.assertLess(lower95(5,5),.95)
        self.assertIsNone(lower95(0,0))
    def test_missing_critical_taxon_blocks_gate(self):
        registry={"version":"test","taxa":[{"rank":"species","name":"Example absent","hazards":[{"severity":"severe","routes":["ingestion"]}]}]}
        result=evaluate(registry,[{"name":"Other species"}],{"per_dangerous_or_forced_taxon":[]})
        self.assertFalse(result["exploratory_point_estimate_gate_pass"])
        self.assertEqual(len(result["priority_coverage_gaps"]),1)
        self.assertFalse(result["shipping_allowed"])
if __name__=="__main__": unittest.main()
