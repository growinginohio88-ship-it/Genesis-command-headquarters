#!/usr/bin/env python3
"""Compare same-size Guard heads on fixed observer-disjoint data; research only.
95% recall target; no new backbone, no extra head, no extra runtime operations. Select on validation only."""
import argparse, collections, hashlib, json, struct
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from train_recon_guard import read_csv, flag_for, metrics, SPECIAL, OTHER, UNKNOWN, NONPLANT
from export_guard_head import export

BASE_SHA="d7f1f71ad21908f06d18a1de0afad665c7efa2229069208d4bc72eb795aae364"
BACKBONE="b938bf1bc15cd2ec0feacfe3a1bb553fe8ea9ca46a7e1d8d00217f29aef60cd9"
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def one(p, pattern):
    hits=list(p.rglob(pattern))
    assert len(hits)==1, (pattern,hits)
    return hits[0]

def read_head(path):
    data=path.read_bytes()
    assert sha(path)==BASE_SHA and data[:8]==b"PRGH0001" and data[8:40].hex()==BACKBONE
    dim,n,threshold=struct.unpack_from(">IIf",data,40)
    pos=52
    labels=[]
    for _ in range(n):
        k=struct.unpack_from(">H",data,pos)[0];pos+=2
        labels.append(data[pos:pos+k].decode("ascii"));pos+=k
    a=np.frombuffer(data,dtype=">f4",offset=pos).astype(np.float32)
    assert dim==768 and len(a)==2*dim+n*dim+n and (a[dim:2*dim]>0).all()
    return labels,threshold,(a[:dim],a[dim:2*dim],a[2*dim:-n].reshape(n,dim),a[-n:])

def predict(x, params):
    mean,scale,w,b=params
    pieces=[]
    for i in range(0,len(x),2048):
        z=((x[i:i+2048].astype(np.float64)-mean)/scale)@w.T+b
        p=np.exp(z-z.max(axis=1,keepdims=True))
        pieces.append(p/p.sum(axis=1,keepdims=True))
    return np.concatenate(pieces)

def summary(y,p,names,t):
    h=np.array([n not in SPECIAL for n in names])
    risk=p[:,h].sum(1)
    alert=risk>=t
    def rate(mask):
        return float(alert[mask].mean()) if mask.any() else None
    return {"recall":rate(h[y]),"other":rate(y==names.index(OTHER)),
            "unsupported":rate(y==names.index(UNKNOWN)),"nonplant":rate(y==names.index(NONPLANT)),
            "macro_recall":float(np.mean([rate(y==i) for i in np.flatnonzero(h) if (y==i).any()])),
            "missed":int((h[y]&~alert).sum()),"hazard_n":int(h[y].sum())}

def choose(y,p,names,baseline):
    best=None
    for t in np.linspace(.01,.99,197):
        t=float(np.float32(t))
        m=summary(y,p,names,t)
        # Do not buy higher hazard recall by increasing false warnings.
        if m["other"] > .10 or m["nonplant"] > .01 or m["unsupported"] > baseline["unsupported"] + 1e-12: continue
        key=(m["recall"] >= .95, m["recall"],m["macro_recall"],-m["other"],-m["unsupported"],-m["nonplant"],t)
        if best is None or key>best[0]: best=(key,t,m)
    return best

def main():
    ap=argparse.ArgumentParser()
    for key in ("manifest","shards","shared","registry","out"): ap.add_argument("--"+key,type=Path,required=True)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    labels,base_t,base=read_head(one(a.shared,"hazard_head.prgh"))
    ix={n:i for i,n in enumerate(labels)}
    registry=json.loads(a.registry.read_text())
    species={t["name"] for t in registry["taxa"] if t["rank"]=="species"}
    genera={t["name"] for t in registry["taxa"] if t["rank"]=="genus"}
    classes=read_csv(one(a.manifest,"classes.csv"))
    rows=read_csv(one(a.manifest,"images.csv"))
    mapping={c["taxon_id"]:flag_for(c["name"],species,genera) for c in classes}
    assert set(mapping.values())-SPECIAL==set(labels)-SPECIAL
    targets=[];splits=[];obs=set();observers={}
    for r in rows:
        sp=r["split"]; assert sp in ("train","val","test") and r["observer_id"] and r["observation_uuid"]
        assert observers.setdefault(r["observer_id"],sp)==sp
        assert r["observation_uuid"] not in obs;obs.add(r["observation_uuid"])
        role=r["role"]
        lab=mapping[r["label"]] if role=="target" else {"unsupported":UNKNOWN,"nonplant":NONPLANT}[role]
        targets.append(ix[lab]);splits.append(sp)
    targets=np.asarray(targets);splits=np.asarray(splits)
    paths=sorted(a.shards.rglob("shard_*.npz"))
    assert len(paths)==40 and len({p.name for p in paths})==40
    # Use every available original embedding; no extra photos or new embedding jobs.
    data=collections.defaultdict(list); ys=collections.defaultdict(list);seen=set()
    for p in paths:
        assert json.loads(p.with_suffix(".json").read_text())["species_weights_sha256"]==BACKBONE
        with np.load(p,allow_pickle=False) as z:
            idx=z["idx"].astype(np.int64);x=z["species"]
            assert x.shape==(len(idx),768) and np.isfinite(x).all()
            assert (idx>=0).all() and (idx<len(rows)).all() and len(set(idx))==len(idx) and not seen.intersection(idx)
            seen.update(idx.tolist())
            for sp in ("train","val","test"):
                mask=splits[idx]==sp
                data[sp].append(x[mask]);ys[sp].append(targets[idx[mask]])
    X={s:np.concatenate(data[s]) for s in data};Y={s:np.concatenate(ys[s]) for s in ys}
    del data,ys
    for s in X: assert set(Y[s])==set(range(len(labels)))
    bp=predict(X["val"],base);bm=summary(Y["val"],bp,labels,base_t)
    candidate=choose(Y["val"],bp,labels,bm)
    best=(candidate[0],candidate[1],base,"threshold_only") if candidate else None
    rng=np.random.default_rng(271223)
    h=np.array([n not in SPECIAL for n in labels])
    # Hard negatives are chosen from TRAIN ONLY by the frozen original Guard.
    train_risk=predict(X["train"],base)[:,h].sum(1)
    selected=[]
    for i,label in enumerate(labels):
        pool=np.flatnonzero(Y["train"]==i)
        if label in SPECIAL:
            random=rng.choice(pool,min(8000,len(pool)),replace=False)
            hard=pool[np.argsort(train_risk[pool])[-min(8000,len(pool)):]]
            pool=np.unique(np.concatenate([random,hard]))
        selected.extend(pool.tolist())
    selected=np.asarray(selected);rng.shuffle(selected)
    xt=X["train"][selected].astype(np.float32);yt=Y["train"][selected]
    scaler=StandardScaler().fit(xt);z=scaler.transform(xt)
    experiments=[]
    for C in (.025,.05,.1,.25):
        clf=LogisticRegression(C=C,max_iter=250,class_weight="balanced",random_state=7)
        clf.fit(z,yt)
        assert np.array_equal(clf.classes_,np.arange(len(labels)))
        params=tuple(np.asarray(v,dtype=np.float32) for v in (scaler.mean_,scaler.scale_,clf.coef_,clf.intercept_))
        p=predict(X["val"],params)
        selection=choose(Y["val"],p,labels,bm)
        experiments.append({"C":C,"validation":None if selection is None else selection[2],"threshold":None if selection is None else selection[1]})
        if selection and (best is None or selection[0]>best[0]): best=(selection[0],selection[1],params,f"hard_negative_C{C}")
    # Adjust the existing biases rather than adding a second classifier. Use only
    # validation examples for calibration. Rare hazard groups with weak recall receive
    # extra weight; the global threshold still controls the negative-cohort budgets.
    if best is None: best=((False,bm["recall"]),base_t,base,"unchanged")
    seed_candidates=[("original",base), (best[3],best[2])]
    for seed_name, seed_params in seed_candidates:
        initial=metrics(Y["val"],predict(X["val"],seed_params),labels,base_t)
        # Shrink the corrections toward zero for very small validation cohorts.
        deficit=np.array([0 if lab in SPECIAL else
            max(0., .97-initial["by_label"][lab]["alert_rate"])*
            initial["by_label"][lab]["n"]/(initial["by_label"][lab]["n"]+10)
            for lab in labels],dtype=np.float32)
        for gain in (.5,1.,2.,4.):
            mean,scale,w,b=seed_params
            params=(mean,scale,w,(b+gain*deficit).astype(np.float32))
            p=predict(X["val"],params)
            selection=choose(Y["val"],p,labels,bm)
            experiments.append({"calibration":seed_name,"gain":gain,"validation":None if selection is None else selection[2]})
            if selection and selection[0]>best[0]:
                best=(selection[0],selection[1],params,f"{seed_name}_bias_calibration_{gain}")

    _,threshold,params,recipe=best
    # Test only after the final candidate is frozen. No retry/tuning based on this test.
    baseline_test=predict(X["test"],base);candidate_test=predict(X["test"],params)
    before=summary(Y["test"],baseline_test,labels,base_t)
    after=summary(Y["test"],candidate_test,labels,threshold)
    b=metrics(Y["test"],baseline_test,labels,base_t);c=metrics(Y["test"],candidate_test,labels,threshold)
    regressions=[name for name in labels if name not in SPECIAL and c["by_label"][name]["alerts"]<b["by_label"][name]["alerts"]]
    passed=after["recall"]>=.95 and after["other"]<=.10 and after["nonplant"]<=.01 and after["unsupported"]<=before["unsupported"] and not regressions
    report={"research_only":True,"shipping_allowed":False,"selected_recipe":recipe,"target_recall":.95,"other_false_warning_cap":.10,"nonplant_false_warning_cap":.01,"baseline_threshold":base_t,
        "candidate_threshold":threshold,"validation_baseline":bm,"validation_candidates":experiments,
        "test_baseline":before,"test_candidate":after,"per_label_baseline":b["by_label"],"per_label_candidate":c["by_label"],
        "per_label_regressions":regressions,"passed_research_comparison":passed,
        "counts":{s:len(Y[s]) for s in X},"hard_negative_training_count":len(yt),
        "limitations":["Reused historical holdout for exploratory comparison after earlier experiments; no independent acceptance claim. New prospective holdout required.",
        "Hazard registry labels are not expert safety determinations. Negative classes are not proof of safety.",
        "Embedding evaluation is not Android or end-to-end poisonous-plant misidentification risk."]}
    (a.out/"comparison.json").write_text(json.dumps(report,indent=2,allow_nan=False))
    print(json.dumps({k:report[k] for k in ("selected_recipe","test_baseline","test_candidate","per_label_regressions","passed_research_comparison")},indent=2))
    if passed:
        dst=a.out/"candidate";dst.mkdir()
        mean,scale,w,bias=params
        np.savez_compressed(dst/"hazard_head_research.npz",mean=mean,scale=scale,weights=w,bias=bias)
        (dst/"hazard_eval.json").write_text(json.dumps({"research_only":True,"shipping_allowed":False,"status":"evaluated",
            "labels":labels,"missing_labels":{s:[] for s in X},"threshold":threshold,"backbone_sha256":BACKBONE,
            "validation":metrics(Y["val"],predict(X["val"],params),labels,threshold),"held_out_test":c},allow_nan=False))
        meta=export(dst,a.out/"portable")
        assert meta["bytes"]<=one(a.shared,"hazard_head.prgh").stat().st_size
if __name__=="__main__": main()
