#!/usr/bin/env python3
"""Portable 16-unit ReLU nonplant head, version 2. No app activation."""
import struct
import numpy as np
DIM,HIDDEN=768,16
MAGIC=b"PRNP0002"
BYTES=24+4*(2*DIM+DIM*HIDDEN+2*HIDDEN)

def validate(p):
    q={}
    shapes={"mean":(DIM,),"std":(DIM,),"w1":(HIDDEN,DIM),"b1":(HIDDEN,),"w2":(HIDDEN,)}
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
    raw=MAGIC+struct.pack("<IIff",DIM,HIDDEN,float(threshold),q["bias"])
    raw+=b"".join(q[k].astype("<f4").tobytes() for k in ("mean","std","w1","b1","w2"))
    assert len(raw)==BYTES
    return raw

def decode(raw):
    if len(raw)!=BYTES or raw[:8]!=MAGIC:raise ValueError("invalid compact file")
    dim,hidden,threshold,bias=struct.unpack_from("<IIff",raw,8)
    if (dim,hidden)!=(DIM,HIDDEN):raise ValueError("invalid compact dimensions")
    v=np.frombuffer(raw,dtype="<f4",offset=24);at=0;q={"threshold":threshold,"bias":bias}
    for key,shape in (("mean",(DIM,)),("std",(DIM,)),("w1",(HIDDEN,DIM)),("b1",(HIDDEN,)),("w2",(HIDDEN,))):
        size=int(np.prod(shape));q[key]=v[at:at+size].reshape(shape);at+=size
    return validate(q)

def probability(p,features):
    q=validate(p);x=np.asarray(features,dtype=np.float64)
    if x.ndim not in (1,2) or x.shape[-1]!=DIM or not np.isfinite(x).all():raise ValueError("invalid compact input")
    z=(x-q["mean"].astype(np.float64))/q["std"].astype(np.float64)
    h=np.maximum(0.,z@q["w1"].astype(np.float64).T+q["b1"].astype(np.float64))
    logits=h@q["w2"].astype(np.float64)+q["bias"]
    return np.exp(-np.logaddexp(0.,-logits))
