#!/usr/bin/env python3
"""Portable 768-feature mini gate. Binary version 1, little endian; no pickle or runtime dependency beyond NumPy."""
import struct
import numpy as np
MAGIC=b"PRNP0001"
DIM=768
BYTES=8+4+4+4+3*DIM*4

def validate(p):
    q={k:np.asarray(p[k],dtype=np.float32).reshape(-1) for k in ("mean","std","weight")}
    if any(v.shape!=(DIM,) or not np.isfinite(v).all() for v in q.values()):
        raise ValueError("mini gate vectors must contain 768 finite values")
    if not (q["std"]>0).all():raise ValueError("mini gate standard deviation must be positive")
    q["bias"]=float(np.asarray(p["bias"]).reshape(-1)[0])
    q["threshold"]=float(np.asarray(p["threshold"]))
    if not np.isfinite(q["bias"]) or not np.isfinite(q["threshold"]) or not 0<q["threshold"]<=1:
        raise ValueError("mini gate settings are invalid")
    return q

def encode(p):
    q=validate(p)
    threshold=np.float32(q["threshold"])
    if float(threshold)<q["threshold"]:
        threshold=np.nextafter(threshold,np.float32(np.inf))
    raw=MAGIC+struct.pack("<Iff",DIM,float(threshold),q["bias"])
    raw+=b"".join(q[k].astype("<f4").tobytes() for k in ("mean","std","weight"))
    assert len(raw)==BYTES
    return raw

def decode(raw):
    if len(raw)!=BYTES or raw[:8]!=MAGIC:raise ValueError("invalid mini gate file")
    dim,threshold,bias=struct.unpack_from("<Iff",raw,8)
    if dim!=DIM:raise ValueError("invalid mini gate dimension")
    values=np.frombuffer(raw,dtype="<f4",offset=20)
    return validate(dict(mean=values[:DIM],std=values[DIM:2*DIM],weight=values[2*DIM:],bias=bias,threshold=threshold))

def probability(p,features):
    q=validate(p);x=np.asarray(features,dtype=np.float64)
    if x.ndim not in (1,2) or x.shape[-1]!=DIM or not np.isfinite(x).all():
        raise ValueError("mini gate input must contain finite 768-dimensional features")
    z=(((x-q["mean"].astype(np.float64))/q["std"].astype(np.float64))*q["weight"].astype(np.float64)).sum(axis=-1)+q["bias"]
    return np.exp(-np.logaddexp(0.,-z))
