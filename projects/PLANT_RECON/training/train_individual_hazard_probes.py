#!/usr/bin/env python3
"""Train small per-species caution probes on frozen embeddings; retain every baseline warning.
Research only. Train/validation select; historical test is never used to select a candidate."""
import argparse, csv, json, hashlib
from pathlib import Path
import numpy as np
import torch
from audit_severe_hazard_priority import priority
from evaluate_preserved_hazard_alerts import guard_params, softmax, one, BACKBONE, HEAD, summary
def main():
    p=argparse.ArgumentParser()
    for k in ("manifest","shards","shared","registry","out"): p.add_argument("--"+k,type=Path,required=True)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    classes=sorted(list(csv.DictReader(one(a.manifest,"classes.csv").open())),key=lambda c:int(c["class_index"]))
    rows=list(csv.DictReader(one(a.manifest,"images.csv").open()))
    n=len(classes);ids={c["taxon_id"]:int(c["class_index"]) for c in classes}
    assert [int(c["class_index"]) for c in classes]==list(range(n))
    registry=json.loads(a.registry.read_text());tiers=[priority(c["name"],registry["taxa"]) for c in classes]
    targets=np.array([i for i,t in enumerate(tiers) if t in ("critical","medical_review_priority")])
    is_hazard=np.isin(np.arange(n),targets)
    roles=np.array([r["role"] for r in rows]);splits=np.array([r["split"] for r in rows])
    y=np.array([ids[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r in rows])
    truth=(roles=="target")&is_hazard[np.clip(y,0,n-1)]
    observers={}
    for row in rows: assert row["observer_id"] and observers.setdefault(row["observer_id"],row["split"])==row["split"]
    bt,hcols,(gm,gs,gw,gb)=guard_params(one(a.shared,"hazard_head.prgh"))
    rng=np.random.default_rng(281226)
    torch.manual_seed(281226);torch.set_num_threads(4)
    shards=sorted(a.shards.rglob("shard_*.npz"));assert len(shards)==40 and len({x.name for x in shards})==40
    parts={k:[] for k in ("train","val","test")};seen=set()
    for path in shards:
        assert json.loads(path.with_suffix(".json").read_text())["species_weights_sha256"]==BACKBONE
        with np.load(path,allow_pickle=False) as z:
            ix=z["idx"].astype(np.int64);X=z["species"].astype(np.float32)
            assert X.shape==(len(ix),768) and np.isfinite(X).all() and (ix>=0).all() and (ix<len(rows)).all()
            assert len(set(ix))==len(ix) and not seen.intersection(ix);seen.update(ix.tolist())
            for split in parts:
                take=np.flatnonzero(splits[ix]==split)
                if split=="train":
                    positive=take[truth[ix[take]]];negative=take[~truth[ix[take]]]
                    # Sample negatives and deliberately include hard TRAIN negatives.
                    risk=softmax(((X[negative].astype(np.float64)-gm)/gs)@gw.T+gb)[:,hcols].sum(1)
                    hard=negative[np.argsort(risk)[-min(400,len(negative)):]]
                    random=rng.choice(negative,min(1000,len(negative)),replace=False)
                    take=np.unique(np.concatenate((positive,hard,random)))
                parts[split].append((ix[take],X[take]))
    data={s:(np.concatenate([z[0] for z in v]),np.concatenate([z[1] for z in v])) for s,v in parts.items()}
    del parts
    tr,X=data["train"];counts=np.array([(y[tr]==k).sum() for k in targets])
    # Missing training classes cannot silently receive a fabricated detector.
    trained=targets[counts>=5];assert len(trained)>0
    mean=X.mean(0);scale=np.maximum(X.std(0),1e-4);Z=torch.from_numpy((X-mean)/scale)
    Y=torch.from_numpy((y[tr,None]==trained[None,:]).astype(np.float32))
    weight=torch.clamp((len(tr)-Y.sum(0))/Y.sum(0),1,2500)
    model=torch.nn.Linear(768,len(trained));opt=torch.optim.AdamW(model.parameters(),lr=.006,weight_decay=.02)
    for ep in range(24):
        for ix in torch.randperm(len(tr)).split(512):
            logits=model(Z[ix]);loss=torch.nn.functional.binary_cross_entropy_with_logits(logits,Y[ix],pos_weight=weight)
            opt.zero_grad();loss.backward();opt.step()
        if ep%8==7: print("probe epoch",ep+1,"loss",float(loss.detach()),flush=True)
    model.eval()
    def scores(split):
        j,x=data[split]
        original=softmax(((x.astype(np.float64)-gm)/gs)@gw.T+gb)[:,hcols].sum(1)>=bt
        with torch.no_grad(): z=model(torch.from_numpy((x-mean)/scale)).numpy()
        return j,z,original
    j,z,original=scores("val");va_truth=truth[j];va_role=roles[j];va_y=y[j]
    other=(va_role=="target")&~va_truth;uns=va_role=="unsupported";non=va_role=="nonplant"
    base=summary(original,va_role,va_truth,va_y)
    thresholds=np.full(len(trained),np.inf);alert=original.copy()
    # Greedy per-species rescue. Candidate scores are calibrated exclusively on validation.
    # Rank by the weakest individual recall first, then critical tier, not by class frequency.
    def recall(k,alerts):
        m=va_y==k;return float(alerts[m].mean()) if m.any() else None
    for iteration in range(3):
        order=sorted(range(len(trained)),key=lambda i:(tiers[trained[i]]!="critical",recall(trained[i],alert) if recall(trained[i],alert) is not None else 2))
        changed=0
        for i in order:
            k=trained[i];own=va_y==k
            if own.sum()<5 or recall(k,alert)>=.99:continue
            # threshold candidates come from currently missed validation positives;
            # include all score ties and never turn off an existing warning.
            candidates=np.unique(z[own&~alert,i])
            best=None
            for t in candidates:
                new=alert|(z[:,i]>=t)
                if new[other].mean()>.10 or new[non].mean()>.01 or new[uns].mean()>.10:continue
                gain=int((new&~alert&own).sum())
                if not gain:continue
                false_new=int((new&~alert&~va_truth).sum())
                key=(gain,-false_new,float(t))
                if best is None or key>best[0]:best=(key,t,new)
            if best is not None:
                _,t,alert=best;thresholds[i]=min(thresholds[i],t);changed+=1
        if not changed:break
    selected=np.isfinite(thresholds)
    # Freeze selection before reading test scores. No per-test retuning.
    j,z,original=scores("test")
    add=(z[:,selected]>=thresholds[selected]).any(1) if selected.any() else np.zeros(len(j),bool)
    after=original|add;assert not (original&~after).any()
    per=[]
    for k in targets:
        mask=y[j]==k;nn=int(mask.sum());before=int((mask&original).sum());hits=int((mask&after).sum())
        ci=np.flatnonzero(trained==k)
        per.append({"name":classes[k]["name"],"tier":tiers[k],"test_n":nn,"baseline_alerts":before,"candidate_alerts":hits,
                    "recall":hits/nn if nn else None,"train_n":int(counts[np.flatnonzero(targets==k)[0]]),
                    "probe_selected":bool(len(ci) and selected[ci[0]])})
    def tier_metrics(t):
        rr=[x for x in per if x["tier"]==t];nn=sum(x["test_n"] for x in rr);k=sum(x["candidate_alerts"] for x in rr)
        return {"n":nn,"alerts":k,"recall":k/nn if nn else None,"baseline_alerts":sum(x["baseline_alerts"] for x in rr),
                "below_target":[x["name"] for x in rr if x["recall"] is None or x["recall"]<.95]}
    candidate=summary(after,roles[j],truth[j],y[j]);baseline=summary(original,roles[j],truth[j],y[j])
    by_tier={t:tier_metrics(t) for t in ("critical","medical_review_priority")}
    # Include missing registry taxa explicitly (no matching class is not a pass).
    missing=[t["name"] for t in registry["taxa"] if not any((t["rank"]=="species" and classes[k]["name"]==t["name"]) or
               (t["rank"]=="genus" and classes[k]["name"].split()[0]==t["name"]) for k in targets)]
    approx_bytes=int(2*(768*int(selected.sum())+int(selected.sum()))+4*1536+4*int(selected.sum()))
    report={"research_only":True,"shipping_allowed":False,"backbone_sha256":BACKBONE,"baseline_guard_sha256":HEAD,
        "trained_probes":len(trained),"selected_probes":int(selected.sum()),"estimated_fp16_parameter_bytes":approx_bytes,
        "validation_baseline":base,"baseline":baseline,"candidate":candidate,"by_tier":by_tier,"per_species":per,"missing_registry_taxa":missing,
        "lost_baseline_alerts":int((original&~after).sum()),"recovered_hazards":int((truth[j]&~original&after).sum()),
        "passed_individual_research_screen":bool(not missing and all(not t["below_target"] for t in by_tier.values()) and
            candidate["other"]["rate"]<=.10 and candidate["unsupported"]["rate"]<=.10 and candidate["nonplant"]["rate"]<=.01),
        "limitations":["Historical holdout already used; new independent validation mandatory.",
           "Per-species probes produce caution only, never identity. No absent warning proves safety.",
           "FP16 byte estimate excludes format and APK overhead; quantization and Android performance untested.",
           "Registry classifications not specialist approved. Missing classes require new training evidence."]}
    (a.out/"individual-hazards.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    # Preserve numeric research weights only, with exact class mapping and validation thresholds.
    # These are not installed in any Android build.
    if selected.any():
        np.savez_compressed(a.out/"research-probes.npz",mean=mean,scale=scale,
            weights=model.weight.detach().numpy()[selected],bias=model.bias.detach().numpy()[selected],
            thresholds=thresholds[selected].astype(np.float32),class_indices=trained[selected])
    print(json.dumps({k:v for k,v in report.items() if k!="per_species"},indent=2))
if __name__=="__main__":main()
