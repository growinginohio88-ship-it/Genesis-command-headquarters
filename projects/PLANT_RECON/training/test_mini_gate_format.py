#!/usr/bin/env python3
import unittest
import numpy as np
from mini_gate_format import DIM,BYTES,encode,decode,probability

class MiniFormatTest(unittest.TestCase):
    def model(self):
        w=np.zeros(DIM,np.float32);w[0]=1
        return dict(mean=np.zeros(DIM,np.float32),std=np.ones(DIM,np.float32),weight=w,bias=0.,threshold=.7)
    def test_round_trip_and_known_probability(self):
        p=self.model();raw=encode(p);self.assertEqual(BYTES,len(raw))
        x=np.zeros(DIM);x[0]=np.log(3)
        self.assertAlmostEqual(.75,float(probability(decode(raw),x)),places=12)
        self.assertGreaterEqual(decode(raw)["threshold"],p["threshold"])
    def test_extreme_logits_are_finite(self):
        p=self.model()
        for value in (-1000.,1000.):
            p["bias"]=value
            self.assertTrue(np.isfinite(probability(p,np.zeros(DIM))))
    def test_rejects_corrupt_or_nonfinite_model(self):
        raw=encode(self.model())
        for bad in (raw[:-1],raw+b"x",b"X"+raw[1:]):
            with self.assertRaises(ValueError):decode(bad)
        for key,value in (("std",0.),("mean",np.nan),("weight",np.inf)):
            p=self.model();p[key][0]=value
            with self.assertRaises(ValueError):encode(p)
        p=self.model();p["threshold"]=0
        with self.assertRaises(ValueError):encode(p)
    def test_rejects_invalid_inputs(self):
        for x in (np.zeros(2),np.full(DIM,np.nan),np.full(DIM,np.inf)):
            with self.assertRaises(ValueError):probability(self.model(),x)

if __name__=="__main__":unittest.main()
