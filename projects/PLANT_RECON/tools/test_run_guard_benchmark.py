import unittest
from unittest.mock import patch
from run_guard_benchmark import parse_observations, summarize, ensure_emulator, expected_cases, ROOT, PKG

class RunnerTest(unittest.TestCase):
    def setUp(self):
        self.expected={'a.webp':('plant_a','direct_serious'),'b.webp':('plant_b','no_direct_hazard')}
        self.a='CASE a.webp stratum=direct_serious truth=plant_a top=plant_a accepted=true modelAlarm=true direct=true related=false possible=false critical=true action=NAMED_HAZARD ms=20'
        self.b='CASE b.webp stratum=no_direct_hazard truth=plant_b top=null accepted=false modelAlarm=false direct=false related=false possible=false critical=false action=NORMAL ms=25'
    def test_complete(self):
        result=summarize(parse_observations(self.a+'\n'+self.b,self.expected))
        self.assertEqual(result['direct_serious']['correct_accepted'],1)
        self.assertEqual(result['no_direct_hazard']['no_match'],1)
    def test_incomplete(self):
        with self.assertRaisesRegex(ValueError,'Incomplete'):parse_observations(self.a,self.expected)
    def test_duplicate(self):
        with self.assertRaisesRegex(ValueError,'duplicate'):parse_observations(self.a+'\n'+self.a,self.expected)
    def test_wrong_truth(self):
        with self.assertRaisesRegex(ValueError,'mismatch'):parse_observations(self.a.replace('truth=plant_a','truth=wrong')+'\n'+self.b,self.expected)
    def test_malformed(self):
        with self.assertRaisesRegex(ValueError,'Invalid result'):parse_observations(self.a.replace('accepted=true','accepted=maybe')+'\n'+self.b,self.expected)
    def test_actual_photo_manifest(self):
        self.assertEqual(len(expected_cases(ROOT/'android/app/src/androidTest/assets/guard-catalog-cases/cases.tsv')),234)
    @patch('run_guard_benchmark.run',return_value='List of devices attached\nR58M123 device\n')
    def test_refuse_physical(self,m):
        with self.assertRaisesRegex(RuntimeError,'Exactly one'):ensure_emulator('adb')
    @patch('run_guard_benchmark.run',side_effect=['List of devices attached\nemulator-5554 device\nR58M123 device\n'])
    def test_refuse_multiple(self,m):
        with self.assertRaisesRegex(RuntimeError,'Exactly one'):ensure_emulator('adb')
    @patch('run_guard_benchmark.run',side_effect=['List of devices attached\nemulator-5554 device\n','1\n','package:'+PKG+'\n'])
    def test_refuse_installed(self,m):
        with self.assertRaisesRegex(RuntimeError,'already exists'):ensure_emulator('adb')
    @patch('run_guard_benchmark.run',side_effect=['List of devices attached\nemulator-5554 device\n','1\n','','1\n','1\n'])
    def test_refuse_online(self,m):
        with self.assertRaisesRegex(RuntimeError,'airplane mode'):ensure_emulator('adb')
    @patch('run_guard_benchmark.run',side_effect=['List of devices attached\nemulator-5554 device\n','1\n','','1\n','0\n'])
    def test_allow_fresh_offline_emulator(self,m):
        self.assertEqual(ensure_emulator('adb'),['adb','-s','emulator-5554'])

if __name__=='__main__': unittest.main()
