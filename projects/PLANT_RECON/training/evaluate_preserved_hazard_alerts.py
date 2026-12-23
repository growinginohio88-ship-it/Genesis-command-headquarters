#!/usr/bin/env python3
"""Use frozen species and Guard heads together; calibrate caution only, not identity.
Select on validation; historical test is exploratory, never prospective safety approval."""
import argparse
import csv
import hashlib
import json
import struct
from pathlib import Path
import numpy as np
import torch
from train_recon_guard import flag_for, SPECIAL, OTHER
from audit_severe_hazard_priority import priority

BACKBONE="b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9"
HEAD="d7f1f71ad21908f06d18a1de0afad665c7efa2229069208d4bc72eb795aae364"
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def one(root,name):
    hits=list(root.rglob(name))
    assert len(hits)==1,(name,hits)
    return hits[0]
def read_csv(path):
    with path.open(newline="",encoding="utf-8") as f: return list(csv.DictReader(f))
def softmax(z):
    z=np.exp(z-z.max(axis=1,keepdims=True))
    return z/z.sum(axis=1,keepdims=True)
def logit(p):
    p=np.clip(p,1e-6,1-1e-6)
    return np.log(p/(1-p))
def guard_params(path):
    b=path.read_bytes()
    assert sha(path)==HEAD and b[:8]==b"PRGH0001" and b[8:40].hex()==BACKBONE
    dim,n,t=struct.unpack_from(">IIf",b,40)
    assert dim==768 and 4<=n<=128 and 0<t<=1
    labels=[];pos=52
    for _ in range(n):
        k=struct.unpack_from(">H",b,pos)[0];pos+=2
        labels.append(b[pos:pos+k].decode("ascii"));pos+=k
    a=np.frombuffer(b,dtype=">f4",offset=pos).astype(np.float32)
    assert len(a)==2*dim+n*dim+n and np.isfinite(a).all() and (a[dim:2*dim]>0).all()
    return t,np.array([lab not in SPECIAL for lab in labels]),(a[:dim],a[dim:2*dim],a[2*dim:-n].reshape(n,dim),a[-n:])
def summary(alert,role,truth,y):
    h=truth
    other=(role=="target")&~h;u=role=="unsupported";non=role=="nonplant"
    def stats(mask):
        n=int(mask.sum()); k=int((mask&alert).sum())
        return {"n":n,"alerts":k,"rate":k/n if n else None}
    per=[stats(h&(y==i))["rate"] for i in np.unique(y[h])]
    return {"hazard":stats(h),"other":stats(other),"unsupported":stats(u),"nonplant":stats(non),
            "missed":int((h&~alert).sum()),"macro_recall":float(np.mean(per)) if per else None}
def main():
    p=argparse.ArgumentParser()
    for key in ("manifest","shards","checkpoint","shared","registry","out"): p.add_argument("--"+key,type=Path,required=True)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    classes=sorted(read_csv(one(a.manifest,"classes.csv")),key=lambda c:int(c["class_index"]))
    rows=read_csv(one(a.manifest,"images.csv"))
    n=len(classes)
    assert [int(c["class_index"]) for c in classes]==list(range(n))
    ids={c["taxon_id"]:int(c["class_index"]) for c in classes}
    reg=json.loads(a.registry.read_text())
    species={t["name"] for t in reg["taxa"] if t["rank"]=="species"}
    genera={t["name"] for t in reg["taxa"] if t["rank"]=="genus"}
    mask=np.array([flag_for(c["name"],species,genera)!=OTHER for c in classes])
    assert mask.any()
    critical=np.array([priority(c['name'],reg['taxa'])=='critical' for c in classes])
    medical=np.array([priority(c['name'],reg['taxa'])=='medical_review_priority' for c in classes])
    assert critical.any() and medical.any()
    roles=np.array([r["role"] for r in rows]);splits=np.array([r["split"] for r in rows])
    y=np.array([ids[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r in rows])
    truth=(roles=="target")&mask[np.clip(y,0,n-1)]
    critical_truth=truth&critical[np.clip(y,0,n-1)]
    medical_truth=truth&medical[np.clip(y,0,n-1)]
    observers={}
    for r in rows:
        assert r["observer_id"] and observers.setdefault(r["observer_id"],r["split"])==r["split"]
    ck=one(a.checkpoint,"heads.pt")
    cksha=sha(ck)
    state=torch.load(ck,map_location="cpu",weights_only=True)
    assert state["version"]=="1.0.1-recovery"
    sp=state["species"]
    sm,ss,sw,sb=[sp[k].detach().numpy().astype(np.float32) for k in ("mean","std","fc.weight","fc.bias")]
    assert sw.shape==(n+2,768) and (ss>0).all()
    bt,hcols,(gm,gs,gw,gb)=guard_params(one(a.shared,"hazard_head.prgh"))
    # Stream held-out features. Retain compact aggregate scores, not images or all class probabilities.
    paths=sorted(a.shards.rglob("shard_*.npz"));assert len(paths)==40 and len({p.name for p in paths})==40
    scores={s:[] for s in ("val","test")};seen=set()
    for path in paths:
        assert json.loads(path.with_suffix(".json").read_text())["species_weights_sha256"]==BACKBONE
        with np.load(path,allow_pickle=False) as z:
            idx=z["idx"].astype(np.int64);x=z["species"]
            assert x.shape==(len(idx),768) and np.isfinite(x).all()
            assert (idx>=0).all() and (idx<len(rows)).all() and len(set(idx))==len(idx) and not seen.intersection(idx)
            seen.update(idx.tolist())
            for split in scores:
                take=splits[idx]==split
                ix=idx[take];features=x[take].astype(np.float32)
                for start in range(0,len(ix),512):
                    j=ix[start:start+512];f=features[start:start+512]
                    g=softmax(((f.astype(np.float64)-gm)/gs)@gw.T+gb)[:,hcols].sum(1)
                    sp=softmax(((f-sm)/ss)@sw.T+sb)
                    hazard=sp[:,:n][:,mask]
                    scores[split].append((j,g,hazard.sum(1),hazard.max(1),sp[:,n+1]))
    data={}
    for split,chunks in scores.items():
        j,g,mxmass,mx,non=[np.concatenate(v) for v in zip(*chunks)]
        assert len(j)>0 and len(set(j))==len(j)
        data[split]=(j,g,mxmass,mx,non)
    def score(g,m,mx,non,recipe):
        mode,weight,penalty=recipe
        if mode=="guard":return logit(g)
        a=logit(m if mode=="mass" else mx)
        return logit(g)+weight*a-penalty*non
    def by_priority(alert,j):
        out={}
        for tier,truth_mask in (("critical",critical_truth),("medical_review_priority",medical_truth)):
            cohort=truth_mask[j]
            count=int(cohort.sum()); hits=int((cohort&alert).sum())
            out[tier]={"n":count,"alerts":hits,"rate":hits/count if count else None}
        return out

    # Preserve original Guard alerts unconditionally. Added warnings only; never promote identities.
    j,g,m,mx,non=data["val"]
    base_alert=g>=bt
    base=summary(base_alert,roles[j],truth[j],y[j])
    recipes=[("guard",0.,0.)]+[(mode,w,p) for mode in ("mass","max") for w in (.25,.5,1.,2.,4.) for p in (0.,1.,2.)]
    # An unsupported specimen can be hazardous. Keep the prior strict no-regression screen;
    # also report a separate sensitivity analysis with an explicit 10% unsupported warning cap.
    # Neither permits any new supported identity or claims that an unsupported plant is safe.
    limits={"strict":base["unsupported"]["rate"],"caution_sensitivity":.10}
    best={k:None for k in limits}
    other=(roles[j]=="target")&~truth[j];u=roles[j]=="unsupported";nt=roles[j]=="nonplant"
    for recipe in recipes:
        sc=score(g,m,mx,non,recipe)
        # All existing alerts survive, so only newly warned negatives consume budget.
        grid=np.unique(np.concatenate((np.linspace(-16,24,241),[np.inf],
            np.quantile(sc[other],[.95,.97,.98,.99,.995,.999]),
            np.quantile(sc[nt],[.99,.995,.999]),np.quantile(sc[u],[.95,.97,.99,.995,.999]))))
        for t in grid:
            alert=base_alert|(sc>=t)
            met=summary(alert,roles[j],truth[j],y[j])
            if met["other"]["rate"]>.10 or met["nonplant"]["rate"]>.01:continue
            pri=by_priority(alert,j)
            key=(pri["critical"]["rate"],pri["medical_review_priority"]["rate"],met["macro_recall"],-met["other"]["rate"],-met["unsupported"]["rate"],-met["nonplant"]["rate"])
            for name,cap in limits.items():
                if met["unsupported"]["rate"]<=cap and (best[name] is None or key>best[name][0]):
                    best[name]=(key,recipe,float(t),met,pri)
    results={}
    for name,chosen in best.items():
        if chosen is None:results[name]={"status":"no_candidate"};continue
        _,recipe,threshold,val,vpri=chosen
        j,g,m,mx,non=data["test"]
        original=g>=bt;candidate=original|(score(g,m,mx,non,recipe)>=threshold)
        assert not (original&~candidate).any()
        before=summary(original,roles[j],truth[j],y[j]);after=summary(candidate,roles[j],truth[j],y[j])
        bpri=by_priority(original,j);apri=by_priority(candidate,j)
        per=[]
        for i,c in enumerate(classes):
            if not mask[i]:continue
            hit=truth[j]&(y[j]==i)
            per.append({"name":c["name"],"tier":priority(c["name"],reg["taxa"]),"n":int(hit.sum()),
                        "baseline_alerts":int((hit&original).sum()),"candidate_alerts":int((hit&candidate).sum())})
        cap=before["unsupported"]["rate"] if name=="strict" else .10
        passed=all(apri[t]["rate"]>=.95 for t in apri) and after["other"]["rate"]<=.10 and after["nonplant"]["rate"]<=.01 and after["unsupported"]["rate"]<=cap
        per_fail=[x["name"] for x in per if x["tier"]!="lower_priority" and (not x["n"] or x["candidate_alerts"]/x["n"]<.95)]
        results[name]={"recipe":recipe,"threshold":threshold if np.isfinite(threshold) else None,
                       "validation":val,"validation_priority":vpri,"baseline":before,"candidate":after,
                       "baseline_priority":bpri,"candidate_priority":apri,"per_taxon":per,"per_taxon_below_target":per_fail,
                       "recovered_hazards":int((truth[j]&~original&candidate).sum()),"lost_baseline_alerts":int((original&~candidate).sum()),
                       "passed_pooled_research_screen":passed,"passed_per_taxon_screen":passed and not per_fail}
    report={"research_only":True,"shipping_allowed":False,"checkpoint_sha256":cksha,"guard_sha256":HEAD,"backbone_sha256":BACKBONE,
            "results":results,"limitations":["No test-driven threshold selection within this experiment; repeated historical cohort is exploratory.",
            "No candidate is approved by pooled results. Missing registry taxa, tiny per-class cohorts, prospective validation and exact Android tests remain.",
            "The sensitivity arm is not a release gate change. Unsupported warnings are not accepted identifications. No safety certification."]}
    (a.out/"preserved-alerts.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    print(json.dumps({k:{a:b for a,b in v.items() if a!="per_taxon"} for k,v in results.items()},indent=2))
if __name__=="__main__":main()
