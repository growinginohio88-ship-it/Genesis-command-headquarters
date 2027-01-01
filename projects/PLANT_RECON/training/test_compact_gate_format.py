#!/usr/bin/env python3
import unittest
import numpy as np
from compact_gate_format import DIM,HIDDEN,BYTES,MAX_HIDDEN,binary_bytes,encode,decode,probability
class CompactFormatTests(unittest.TestCase):
    def model(self,hidden=HIDDEN):
        w1=np.zeros((hidden,DIM),np.float32);w1[0,0]=1;w1[1,0]=-1
        w2=np.zeros(hidden,np.float32);w2[:2]=[1,-1]
        return dict(mean=np.zeros(DIM,np.float32),std=np.ones(DIM,np.float32),w1=w1,
            b1=np.zeros(hidden,np.float32),w2=w2,bias=0.,threshold=.7)
    def test_relu_score_for_both_signs_and_round_trip(self):
        p=decode(encode(self.model()));self.assertEqual(BYTES,len(encode(p)))
        for value,expected in ((np.log(3),.75),(-np.log(3),.25)):
            x=np.zeros(DIM);x[0]=value
            self.assertAlmostEqual(expected,float(probability(p,x)),places=12)
    def test_wider_heads_round_trip_and_size_bound(self):
        for hidden in (16,128,MAX_HIDDEN):
            raw=encode(self.model(hidden));p=decode(raw)
            self.assertEqual(len(raw),binary_bytes(hidden))
            self.assertLess(len(raw),1_000_000)
            self.assertEqual(p["w1"].shape,(hidden,DIM))
            x=np.zeros(DIM);x[0]=np.log(3)
            self.assertAlmostEqual(.75,float(probability(p,x)),places=12)
        with self.assertRaises(ValueError):encode(self.model(MAX_HIDDEN+1))
        raw=bytearray(encode(self.model()));raw[12:16]=(MAX_HIDDEN+1).to_bytes(4,"little")
        with self.assertRaises(ValueError):decode(raw)
    def test_corrupt_models_are_rejected(self):
        raw=encode(self.model())
        for bad in (raw[:-1],raw+b"x",b"X"+raw[1:]):
            with self.assertRaises(ValueError):decode(bad)
        for key in ("w1","w2","mean","b1"):
            p=self.model();p[key].flat[0]=np.nan
            with self.assertRaises(ValueError):encode(p)
        p=self.model();p["std"][0]=0
        with self.assertRaises(ValueError):encode(p)
    def test_bad_inputs_and_extreme_logits(self):
        p=self.model()
        with self.assertRaises(ValueError):probability(p,np.full(DIM,np.inf))
        with self.assertRaises(ValueError):probability(p,np.zeros(3))
        for bias in (1000.,-1000.):
            p["bias"]=bias
            self.assertTrue(np.isfinite(probability(p,np.zeros(DIM))))
if __name__=="__main__":unittest.main()
