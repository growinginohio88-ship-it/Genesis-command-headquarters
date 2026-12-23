#!/usr/bin/env python3
"""Combine the frozen OPT-017 sensitivity recipe and existing OPT-018 probes.
Research only; reused historical cohort, never claim independent acceptance."""
import argparse,csv,json,hashlib
from pathlib import Path
import numpy as np
import torch
from audit_severe_hazard_priority import priority
from evaluate_preserved_hazard_alerts import guard_params,softmax,one,BACKBONE,HEAD,summary,logit
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser()
    for k in ("manifest","shards","shared","checkpoint","probes","fusion","registry","out"):p.add_argument("--"+k,type=Path,required=True)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    classes=sorted(list(csv.DictReader(one(a.manifest,"classes.csv").open())),key=lambda c:int(c["class_index"]))
    rows=list(csv.DictReader(one(a.manifest,"images.csv").open()));n=len(classes)
    assert [int(c["class_index"]) for c in classes]==list(range(n))
    ids={c["taxon_id"]:int(c["class_index"]) for c in classes}
    registry=json.loads(a.registry.read_text());tiers=[priority(c["name"],registry["taxa"]) for c in classes]
    targets=np.array([i for i,t in enumerate(tiers) if t in ("critical","medical_review_priority")])
    mask=np.isin(np.arange(n),targets)
    roles=np.array([r["role"] for r in rows]);splits=np.array([r["split"] for r in rows])
    y=np.array([ids[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r in rows])
    truth=(roles=="target")&mask[np.clip(y,0,n-1)]
    observers={}
    for row in rows:assert row["observer_id"] and observers.setdefault(row["observer_id"],row["split"])==row["split"]
    ck=one(a.checkpoint,"heads.pt")
    state=torch.load(ck,map_location="cpu",weights_only=True);assert state["version"]=="1.0.1-recovery"
    sp=state["species"];sm,ss,sw,sb=[sp[k].detach().numpy().astype(np.float32) for k in ("mean","std","fc.weight","fc.bias")]
    assert sw.shape==(n+2,768) and (ss>0).all()
    bt,hcols,(gm,gs,gw,gb)=guard_params(one(a.shared,"hazard_head.prgh"))
    fusion_path=one(a.fusion,"preserved-alerts.json")
    f=json.loads(fusion_path.read_text());assert f["research_only"] and not f["shipping_allowed"] and f["checkpoint_sha256"]==sha(ck) and f["guard_sha256"]==HEAD
    frozen=f["results"]["caution_sensitivity"];mode,weight,penalty=frozen["recipe"];threshold=frozen["threshold"]
    assert mode in ("mass","max") and threshold is not None
    probe_path=one(a.probes,"research-probes.npz");pr=json.loads(one(a.probes,"individual-hazards.json").read_text())
    assert pr["research_only"] and not pr["shipping_allowed"] and pr["backbone_sha256"]==BACKBONE and pr["baseline_guard_sha256"]==HEAD
    with np.load(probe_path,allow_pickle=False) as z:mean,scale,W,b,old_t,indices=[z[k] for k in ("mean","scale","weights","bias","thresholds","class_indices")]
    assert W.shape==(len(indices),768) and len(b)==len(indices)==len(old_t)==pr["selected_probes"] and np.isin(indices,targets).all()
    assert all(np.isfinite(q).all() for q in (mean,scale,W,b,old_t)) and (scale>0).all()
    # Freeze baseline; all existing warnings must survive. Recalibrate probes only on validation.
    data={s:[] for s in ("val","test")};seen=set()
    shards=sorted(a.shards.rglob("shard_*.npz"));assert len(shards)==40 and len({p.name for p in shards})==40
    for path in shards:
        assert json.loads(path.with_suffix(".json").read_text())["species_weights_sha256"]==BACKBONE
        with np.load(path,allow_pickle=False) as z:
            ix=z["idx"].astype(np.int64);X=z["species"].astype(np.float32)
            assert X.shape==(len(ix),768) and np.isfinite(X).all() and (ix>=0).all() and (ix<len(rows)).all() and len(set(ix))==len(ix) and not seen.intersection(ix)
            seen.update(ix.tolist())
            for split in data:
                take=splits[ix]==split;j=ix[take];x=X[take]
                for start in range(0,len(j),512):
                    ii=j[start:start+512];q=x[start:start+512]
                    g=softmax(((q.astype(np.float64)-gm)/gs)@gw.T+gb)[:,hcols].sum(1)
                    sp=softmax(((q-sm)/ss)@sw.T+sb)
                    hazard=sp[:,:n][:,mask];mass=hazard.sum(1) if mode=="mass" else hazard.max(1)
                    baseline=(g>=bt)|(logit(g)+weight*logit(mass)-penalty*sp[:,n+1]>=threshold)
                    probe=((q-mean)/scale)@W.T+b
                    data[split].append((ii,baseline,probe,g>=bt))
    data={s:tuple(np.concatenate(v) for v in zip(*chunks)) for s,chunks in data.items()}
    j,base,z,original=data["val"]
    other=(roles[j]=="target")&~truth[j];uns=roles[j]=="unsupported";non=roles[j]=="nonplant"
    # A conservative reserve within the existing 10/10/1 percent research caps.
    caps=(.0975,.095,.009)
    limits=[max(float(base[m].mean()),cap) for m,cap in zip((other,uns,non),caps)]
    def choose():
        alert=base.copy();ts=np.full(len(indices),np.inf)
        # Prefer recovering weak critical classes; never choose thresholds using test data.
        for epoch in range(2):
            def sortkey(i):
                own=y[j]==indices[i]
                return tiers[indices[i]]!="critical",float(alert[own].mean()) if own.any() else 2.
            for i in sorted(range(len(indices)),key=sortkey):
                own=y[j]==indices[i]
                if own.sum()<5 or alert[own].mean()>=.99:continue
                best=None
                for t in np.unique(z[own&~alert,i]):
                    new=alert|(z[:,i]>=t)
                    if any(new[m].mean()>cap for m,cap in zip((other,uns,non),limits)):continue
                    gain=int((new&~alert&own).sum())
                    if not gain:continue
                    key=(gain,-int((new&~alert&~truth[j]).sum()),float(t))
                    if best is None or key>best[0]:best=(key,float(t),new)
                if best is not None:_,t,alert=best;ts[i]=min(ts[i],t)
        return ts,alert
    ts,va=choose();selected=np.isfinite(ts)
    val=summary(va,roles[j],truth[j],y[j])
    val_base=summary(base,roles[j],truth[j],y[j])
    j,base,z,original=data["test"]
    added=(z[:,selected]>=ts[selected]).any(1) if selected.any() else np.zeros(len(j),bool)
    after=base|added;assert not (base&~after).any() and not (original&~after).any()
    before=summary(base,roles[j],truth[j],y[j]);candidate=summary(after,roles[j],truth[j],y[j])
    per=[]
    for k in targets:
        own=(roles[j]=="target")&(y[j]==k);count=int(own.sum());hits=int((own&after).sum())
        per.append({"name":classes[k]["name"],"tier":tiers[k],"n":count,"fusion_alerts":int((own&base).sum()),
                    "hybrid_alerts":hits,"recall":hits/count if count else None})
    groups={}
    for tier in ("critical","medical_review_priority"):
        rr=[x for x in per if x["tier"]==tier];nn=sum(x["n"] for x in rr);hh=sum(x["hybrid_alerts"] for x in rr)
        groups[tier]={"n":nn,"alerts":hh,"recall":hh/nn if nn else None,
                      "below_target":[x["name"] for x in rr if x["recall"] is None or x["recall"]<.95]}
    missing=[t["name"] for t in registry["taxa"] if not any((t["rank"]=="species" and classes[k]["name"]==t["name"]) or (t["rank"]=="genus" and classes[k]["name"].split()[0]==t["name"]) for k in targets)]
    report={"research_only":True,"shipping_allowed":False,"checkpoint_sha256":sha(ck),"frozen_fusion_sha256":sha(fusion_path),"probe_sha256":sha(probe_path),
            "backbone_sha256":BACKBONE,"guard_sha256":HEAD,"selected_probes":int(selected.sum()),"validation_fusion":val_base,"validation_hybrid":val,
            "test_fusion":before,"test_hybrid":candidate,"by_tier":groups,"per_species":per,"missing_registry_taxa":missing,
            "recovered_beyond_fusion":int((truth[j]&~base&after).sum()),"lost_fusion_alerts":int((base&~after).sum()),
            "passed_individual_research_screen":bool(not missing and all(not g["below_target"] for g in groups.values()) and
            candidate["other"]["rate"]<=.10 and candidate["unsupported"]["rate"]<=.10 and candidate["nonplant"]["rate"]<=.01),
            "limitations":["Reused historical holdout, not independent prospective validation.","No identity promotion or approval. No mobile parity or size measurement.","Preserve all frozen fusion warnings; experimental sensitivity arm not approved."]}
    (a.out/"hybrid-hazards.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    if selected.any():np.savez_compressed(a.out/"hybrid-research-probes.npz",mean=mean,scale=scale,weights=W[selected],bias=b[selected],thresholds=ts[selected].astype(np.float32),class_indices=indices[selected])
    print(json.dumps({k:v for k,v in report.items() if k!="per_species"},indent=2))
if __name__=="__main__":main()
