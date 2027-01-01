#!/usr/bin/env python3
"""Portable bounded-width ReLU nonplant head, version 2. No app activation."""
import struct
import numpy as np
DIM,HIDDEN,MAX_HIDDEN=768,16,256
MAGIC=b"PRNP0002"
def binary_bytes(hidden):
    if not 1<=hidden<=MAX_HIDDEN:raise ValueError("invalid compact hidden width")
    return 24+4*(2*DIM+DIM*hidden+2*hidden)
BYTES=binary_bytes(HIDDEN)

def validate(p):
    q={}
    w1=np.asarray(p["w1"])
    if w1.ndim!=2 or w1.shape[1]!=DIM:raise ValueError("invalid compact matrix")
    hidden=w1.shape[0];binary_bytes(hidden)
    shapes={"mean":(DIM,),"std":(DIM,),"w1":(hidden,DIM),"b1":(hidden,),"w2":(hidden,)}
    for key,shape in shapes.items():
        value=np.asarray(p[key],dtype=np.float32)
        if value.shape!=shape or not np.isfinite(value).all():raise ValueError("invalid compact head "+key)
        q[key]=value
    if not (q["std"]>0).all():raise ValueError("nonpositive compact standard deviation")
    for key in ("bias","threshold"):
        value=np.asarray(p[key])
        if value.size!=1:raise ValueError("invalid compact scalar")
        q[key]=float(value.reshape(-1)[0])
        if not np.isfinite(q[key]):raise ValueError("nonfinite compact scalar")
    if not 0<q["threshold"]<=1:raise ValueError("invalid compact threshold")
    if not np.isfinite(np.float32(q["bias"])):raise ValueError("compact bias exceeds float32")
    return q

def encode(p):
    q=validate(p);threshold=np.float32(q["threshold"])
    if float(threshold)<q["threshold"]:threshold=np.nextafter(threshold,np.float32(np.inf))
    hidden=q["w1"].shape[0]
    raw=MAGIC+struct.pack("<IIff",DIM,hidden,float(threshold),q["bias"])
    raw+=b"".join(q[k].astype("<f4").tobytes() for k in ("mean","std","w1","b1","w2"))
    assert len(raw)==binary_bytes(hidden)
    return raw

def decode(raw):
    if len(raw)<24 or len(raw)>binary_bytes(MAX_HIDDEN) or raw[:8]!=MAGIC:raise ValueError("invalid compact file")
    dim,hidden,threshold,bias=struct.unpack_from("<IIff",raw,8)
    if dim!=DIM or len(raw)!=binary_bytes(hidden):raise ValueError("invalid compact dimensions")
    v=np.frombuffer(raw,dtype="<f4",offset=24);at=0;q={"threshold":threshold,"bias":bias}
    for key,shape in (("mean",(DIM,)),("std",(DIM,)),("w1",(hidden,DIM)),("b1",(hidden,)),("w2",(hidden,))):
        size=int(np.prod(shape));q[key]=v[at:at+size].reshape(shape);at+=size
    return validate(q)

def probability(p,features):
    q=validate(p);x=np.asarray(features,dtype=np.float64)
    if x.ndim not in (1,2) or x.shape[-1]!=DIM or not np.isfinite(x).all():raise ValueError("invalid compact input")
    z=(x-q["mean"].astype(np.float64))/q["std"].astype(np.float64)
    h=np.maximum(0.,z@q["w1"].astype(np.float64).T+q["b1"].astype(np.float64))
    logits=h@q["w2"].astype(np.float64)+q["bias"]
    return np.exp(-np.logaddexp(0.,-logits))
