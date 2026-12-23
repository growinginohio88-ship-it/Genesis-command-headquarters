#!/usr/bin/env python3
"""Compact common-plant head, train-only hard negatives; validation-only selection.
Historical feature research, not Android acceptance or production activation."""
import argparse,csv,json,hashlib,sqlite3,zipfile
from pathlib import Path
import numpy as np
import torch
from evaluate_preserved_hazard_alerts import guard_params,softmax,one,BACKBONE,HEAD
from evaluate_guard_joint import flag_for
import decision_engine as de

def read(p):
    with p.open(newline="",encoding="utf8") as f:return list(csv.DictReader(f))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def rate(k,n):return k/n if n else None

def main():
    p=argparse.ArgumentParser()
    for k in ("manifest","shards","checkpoint","shared","apk","registry","out"):p.add_argument("--"+k,type=Path,required=True)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    rng=np.random.default_rng(291226);torch.manual_seed(291226);torch.set_num_threads(4)
    C=sorted(read(one(a.manifest,"classes.csv")),key=lambda c:int(c["class_index"]))
    R=read(one(a.manifest,"images.csv"));n=len(C)
    assert [int(c["class_index"]) for c in C]==list(range(n))
    names={c["name"]:i for i,c in enumerate(C)};ids={c["taxon_id"]:i for i,c in enumerate(C)}
    role=np.array([r["role"] for r in R]);split=np.array([r["split"] for r in R])
    y=np.array([ids[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r in R])
    obs={}
    for r in R:assert r["observer_id"] and obs.setdefault(r["observer_id"],r["split"])==r["split"]
    reg=json.loads(a.registry.read_text())
    species={t["name"] for t in reg["taxa"] if t["rank"]=="species"};genera={t["name"] for t in reg["taxa"] if t["rank"]=="genus"}
    hazard=np.array([bool(flag_for(c["name"],species,genera)) or c["forced"]=="1" for c in C])
    plant=np.array([c["kingdom"].lower() in ("plantae","plants") for c in C])
    apk=one(a.apk,"app-debug.apk");assert apk.stat().st_size<=100000000
    with zipfile.ZipFile(apk) as z:
        pre="assets/research-genesis/"
        lab=z.read(pre+"labels.tsv");meta=json.loads(z.read(pre+"joint_eval.json"))
        props=dict(x.split("=",1) for x in z.read(pre+"model.properties").decode().splitlines() if "=" in x and not x.startswith("#"))
        dbbytes=z.read("assets/db/plant_recon_content.db")
    assert meta["research_only"] and not meta["shipping_allowed"] and meta["guard_head_sha256"]==HEAD
    assert hashlib.sha256(lab).hexdigest()==meta["labels_sha256"] and hashlib.sha256(dbbytes).hexdigest()==meta["catalog_sha256"]
    assert float(props["threshold.identifyMinScore"])==.95 and float(props["threshold.identifyMinMargin"])==0.
    labels=[l.split("\t") for l in lab.decode().splitlines()[1:]]
    assert len(labels)==n+2 and all(int(l[0])==i for i,l in enumerate(labels)) and all(labels[i][1]==c["name"] for i,c in enumerate(C))
    mapped=np.array([l[2].startswith("taxon:") for l in labels[:n]])
    tids={}
    for i,l in enumerate(labels[:n]):
        if mapped[i]:tids.setdefault(l[2][6:],[]).append(i)
    source=Path(__file__).with_name("calibrate_backyard_coverage.py").read_text()
    roster=source.split('COMMON = set("""',1)[1].split('"""',1)[0].splitlines();assert len(set(roster))==78
    db=a.out/"temporary-catalog.db";db.write_bytes(dbbytes);con=sqlite3.connect(db)
    common=set();coverage=[]
    for name in roster:
        i=names.get(name);status="exact"
        if i is None:
            found=con.execute("SELECT DISTINCT t.taxon_id FROM taxon t JOIN taxon_name m ON t.taxon_id=m.taxon_id WHERE t.rank='species' AND m.kind IN ('accepted','synonym') AND m.name=? COLLATE NOCASE",(name,)).fetchall()
            hits={i for (tid,) in found for i in tids.get(tid,[])}
            if len(found)==1 and len(hits)==1:i=next(iter(hits));status="catalog_synonym"
            else:status="missing_or_ambiguous"
        if i is not None:
            common.add(i)
            if not mapped[i]:status="unmapped"
        coverage.append(dict(requested=name,model_name=C[i]["name"] if i is not None else None,status=status))
    con.close();db.unlink()
    target=np.array(sorted(i for i in common if mapped[i] and not hazard[i] and plant[i]),dtype=int);assert len(target)>=20
    ck=one(a.checkpoint,"heads.pt");state=torch.load(ck,map_location="cpu",weights_only=True);assert state["version"]=="1.0.1-recovery"
    def params(key):return [state[key][k].detach().numpy().astype(np.float32) for k in ("mean","std","fc.weight","fc.bias")]
    sm,ss,sw,sb=params("species");gm,gs,gw,gb=params("gate")
    assert sw.shape==(n+2,768) and gw.shape[0]==3 and (ss>0).all() and (gs>0).all()
    bt,hcols,(hm,hs,hw,hb)=guard_params(one(a.shared,"hazard_head.prgh"))
    paths=sorted(a.shards.rglob("shard_*.npz"));assert len(paths)==40 and len({p.name for p in paths})==40
    parts={s:[] for s in ("train","val","test")};seen=set()
    common_genera={C[i]["genus_id"] for i in target if C[i]["genus_id"]}
    near_ids=np.array([i for i,c in enumerate(C) if c["genus_id"] in common_genera])
    for path in paths:
        assert json.loads(path.with_suffix(".json").read_text())["species_weights_sha256"]==BACKBONE
        with np.load(path,allow_pickle=False) as z:
            ix=z["idx"].astype(np.int64);X=z["species"].astype(np.float32);G=z["gate"].astype(np.float32)
            assert X.shape==(len(ix),768) and G.shape==(len(ix),len(gm)) and np.isfinite(X).all() and np.isfinite(G).all()
            assert (ix>=0).all() and (ix<len(R)).all() and len(set(ix))==len(ix) and not seen.intersection(ix);seen.update(ix.tolist())
            tr=np.flatnonzero(split[ix]=="train");pos=tr[np.isin(y[ix[tr]],target)];neg=tr[~np.isin(y[ix[tr]],target)]
            score=((X[neg]-sm)/ss)@sw[target].T+sb[target]
            hard=neg[np.argsort(score.max(1))[-min(1200,len(neg)):]]
            def sample(pool,count):return rng.choice(pool,min(count,len(pool)),replace=False)
            take=np.unique(np.concatenate((pos,hard,sample(neg,1000),sample(neg[np.isin(y[ix[neg]],near_ids)],700),sample(neg[y[ix[neg]]==n],350),sample(neg[y[ix[neg]]==n+1],350))))
            parts["train"].append((ix[take],X[take]))
            for sp in ("val","test"):
                take=np.flatnonzero(split[ix]==sp);parts[sp].append((ix[take],X[take],G[take]))
    data={s:tuple(np.concatenate(v) for v in zip(*chunks)) for s,chunks in parts.items()};del parts
    tr,X=data["train"];counts={i:int((y[tr]==i).sum()) for i in target}
    target=np.array([i for i in target if counts[i]>=20]);K=len(target);assert K>=20
    mapping=np.full(n+2,K,dtype=int);mapping[target]=np.arange(K);mapping[n]=K+1;mapping[n+1]=K+2
    yt=mapping[y[tr]];freq=np.bincount(yt,minlength=K+3);assert (freq>0).all()
    mu=X.mean(0);sd=np.maximum(X.std(0),1e-4);xt=torch.from_numpy((X-mu)/sd);tt=torch.from_numpy(yt)
    model=torch.nn.Linear(768,K+3);opt=torch.optim.AdamW(model.parameters(),lr=.003,weight_decay=.025)
    w=torch.from_numpy(np.clip(np.sqrt(freq.max()/freq),1,25).astype(np.float32))
    for ep in range(22):
        for j in torch.randperm(len(tr)).split(768):
            loss=torch.nn.functional.cross_entropy(model(xt[j]),tt[j],weight=w,label_smoothing=.01)
            opt.zero_grad();loss.backward();opt.step()
        if ep%5==4:print("epoch",ep+1,"loss",float(loss.detach()),flush=True)
    W=model.weight.detach().numpy()/sd;bias=model.bias.detach().numpy()-W@mu
    W16=W.astype(np.float16);b16=bias.astype(np.float16);assert np.isfinite(W16).all() and np.isfinite(b16).all()
    W=W16.astype(np.float32);bias=b16.astype(np.float32)
    def scores(sp):
        j,x,g=data[sp];chunks=[]
        for start in range(0,len(j),512):
            q=x[start:start+512];gg=g[start:start+512]
            pp=softmax(((q-sm)/ss)@sw.T+sb)
            gp=softmax(np.column_stack((((gg-gm)/gs)@gw.T+gb,np.full(len(q),-30,dtype=np.float32))))
            gate=de.gate_kind(gp,float(props["gate.minimum"]),float(props["gate.margin"]))
            alert=softmax(((q.astype(np.float64)-hm)/hs)@hw.T+hb)[:,hcols].sum(1)>=bt
            top=pp[:,:n].argmax(1);topscore=pp[np.arange(len(q)),top];unknown=pp[:,n]+pp[:,n+1]
            old=(gate<2)&(topscore>=.95)&(unknown<topscore)&mapped[top]&((gate==0)==plant[top])&~(alert&~hazard[top])
            zz=softmax(q@W.T+bias);winner=zz.argmax(1);pred=target[np.minimum(winner,K-1)];conf=zz[np.arange(len(q)),winner]
            ranks=(pp[:,:n]>pp[np.arange(len(q)),pred][:,None]).sum(1)
            risky=pp[:,:n][:,hazard].max(1)>=.05
            eligible=(gate==0)&(unknown<topscore)&~old&~alert&~risky&(winner<K)&(ranks<5)
            chunks.append((top,old,pred,conf,eligible))
        return (j,*[np.concatenate(v) for v in zip(*chunks)])
    def stats(j,pick,accept,mask):
        nn=int(mask.sum());ans=int((mask&accept).sum());ok=int((mask&accept&(pick==y[j])).sum())
        return dict(n=nn,answered=ans,correct=ok,wrong=ans-ok,precision=rate(ok,ans),correct_coverage=rate(ok,nn))
    def evaluate(d,ts):
        j,top,old,pred,score,eligible=d;lookup=np.full(n,np.inf);lookup[target]=ts;new=eligible&(score>=lookup[pred])
        assert not (new&old).any()
        everyday=(role[j]=="target")&np.isin(y[j],list(common));haz=(role[j]=="target")&hazard[np.clip(y[j],0,n-1)]
        return dict(everyday_baseline=stats(j,top,old,everyday),everyday_candidate=stats(j,np.where(new,pred,top),old|new,everyday),
            new_everyday=stats(j,pred,new,everyday),new_all_targets=stats(j,pred,new,role[j]=="target"),
            new_unsupported=int((new&(role[j]=="unsupported")).sum()),new_nonplant=int((new&(role[j]=="nonplant")).sum()),
            new_hazard_wrong=int((new&haz&(pred!=y[j])).sum())),new
    val=scores("val");j,top,old,pred,score,eligible=val;ts=np.full(K,np.inf,dtype=np.float32)
    for k,i in enumerate(target):
        cand=eligible&(pred==i);best=None
        # Sorted acceptance prefix: all ties included; no test-driven selection.
        for t in np.unique(score[cand&(y[j]==i)]):
            accepted=cand&(score>=t);nn=int(accepted.sum());correct=int((accepted&(y[j]==i)).sum())
            if correct<10 or correct/nn<.98 or (accepted&(role[j]!="target")).any() or (accepted&hazard[np.clip(y[j],0,n-1)]&(y[j]!=i)).any():continue
            key=(correct,-(nn-correct),float(t))
            if best is None or key>best[0]:best=(key,t)
        if best is not None:ts[k]=best[1]
    selected=np.isfinite(ts);vm,_=evaluate(val,ts)
    te=scores("test");tm,new=evaluate(te,ts);j,_,_,pred,_,_=te
    per=[]
    for k,i in enumerate(target):
        mask=new&(pred==i);cnt=int(mask.sum());ok=int((mask&(y[j]==i)).sum())
        per.append(dict(name=C[i]["name"],selected=bool(selected[k]),train_examples=counts[i],test_predictions=cnt,correct=ok,precision=rate(ok,cnt),test_coverage=stats(j,pred,new,y[j]==i)))
    q=tm["new_all_targets"];e=tm["new_everyday"]
    passed=bool(selected.any() and q["answered"]>=30 and q["precision"]>=.95 and e["correct"]>=20 and not tm["new_unsupported"] and not tm["new_nonplant"] and not tm["new_hazard_wrong"] and all(p["precision"]>=.95 for p in per if p["test_predictions"]>=20))
    report=dict(research_only=True,shipping_allowed=False,checkpoint_sha256=sha(ck),backbone_sha256=BACKBONE,guard_sha256=HEAD,source_apk_sha256=sha(apk),labels_sha256=meta["labels_sha256"],source_graph_sha256=meta["selected_sha256"],apk_bytes=apk.stat().st_size,
        roster=coverage,trained_species=K,selected_species=int(selected.sum()),train_examples=len(tr),compact_weight_bytes=int(W16.nbytes+b16.nbytes+ts.nbytes+target.astype(np.int32).nbytes),
        validation=vm,test=tm,per_candidate_precision=per,passed_historical_screen=passed,
        limitations=["Historical observer-disjoint features, not independent acceptance.","Species-only baseline mirror excludes actual group decisions, quality and Android safety rendering.","No new images or rights approval; missing taxa need further evidence."])
    (a.out/"everyday-specialist.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
    if selected.any():np.savez_compressed(a.out/"everyday-research-head.npz",weights=W16,bias=b16,thresholds=ts,class_indices=target.astype(np.int32))
    print(json.dumps({k:v for k,v in report.items() if k not in ("roster","per_candidate_precision")},indent=2),flush=True)
    print("missing roster",json.dumps([x for x in coverage if x["status"] in ("missing_or_ambiguous","unmapped")]),flush=True)
if __name__=="__main__":main()
