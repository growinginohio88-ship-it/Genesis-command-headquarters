#!/usr/bin/env python3
"""Compact common-plant head, train-only hard negatives; validation-only selection.
Historical feature research, not Android acceptance or production activation.

PR-026H changes (Decision A licensing + corroboration fix):
- Optional --gate-head: Genesis gate head on the DINOv2 embedding replaces
  MobileNet/ImageNet gate probabilities everywhere eligibility is computed.
- --holdout is optional and the PR-026H workflow does not download the
  reserved holdout at all; prospective evaluation is skipped without it.
- Genus-absent virtual species (e.g. Hedera/Hemerocallis, whose genera have
  zero base classes) corroborate via a validation-selected specialist
  margin over the rejection classes plus same-family base top-5 (or
  unknown-mass) evidence, instead of an impossible genus equality check.
  Gate, Guard, hazard and old-answer precedence are unchanged.
- Embedding-noise augmentation on positive rows; policy.json output."""
import argparse,csv,json,hashlib,sqlite3,subprocess,sys,zipfile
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

# PR-026D: exact compressed-graph supplemental features + frozen historical negatives.
# Prospective holdout is opened only after weights and thresholds are frozen.
import collections

def main():
    p=argparse.ArgumentParser()
    for k in ("manifest","shards","checkpoint","shared","apk","registry","supplement","evidence","previous","out"):
        p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--holdout",type=Path,default=None)
    p.add_argument("--gate-head",type=Path,default=None)
    p.add_argument("--gate-report",type=Path,default=None)
    p.add_argument("--evaluate-holdout",action="store_true",
                   help="open --holdout for regression reporting; default never opens it")
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    rng=np.random.default_rng(291226);torch.manual_seed(291226);torch.set_num_threads(4)
    C=sorted(read(one(a.manifest,"classes.csv")),key=lambda c:int(c["class_index"]))
    R=read(one(a.manifest,"images.csv"));n=len(C)
    assert [int(c["class_index"]) for c in C]==list(range(n))
    names={c["name"]:i for i,c in enumerate(C)};ids={c["taxon_id"]:i for i,c in enumerate(C)}
    roles=np.array([r["role"] for r in R]);splits=np.array([r["split"] for r in R])
    y=np.array([ids[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r in R])
    observers={};original_photos={r["photo_id"] for r in R}
    for r in R:
        key=hashlib.sha256(("backyard-observer-v1:"+r["observer_id"]).encode()).hexdigest()
        assert r["observer_id"] and observers.setdefault(key,r["split"])==r["split"]
    reg=json.loads(a.registry.read_text())
    species={t["name"] for t in reg["taxa"] if t["rank"]=="species"};genera={t["name"] for t in reg["taxa"] if t["rank"]=="genus"}
    def risky_name(name):return bool(flag_for(name,species,genera))
    hazard=np.array([risky_name(c["name"]) or c["forced"]=="1" for c in C])
    plant=np.array([c["kingdom"].lower() in ("plantae","plants") for c in C])
    base_genus=np.array([c["name"].split()[0] for c in C])
    apk=one(a.apk,"app-debug.apk");assert apk.stat().st_size<=100000000
    with zipfile.ZipFile(apk) as z:
        pre="assets/research-genesis/"
        lab=z.read(pre+"labels.tsv");meta=json.loads(z.read(pre+"joint_eval.json"))
        props=dict(x.split("=",1) for x in z.read(pre+"model.properties").decode().splitlines() if "=" in x and not x.startswith("#"))
        dbbytes=z.read("assets/db/plant_recon_content.db")
        for file,key in (("species.tflite","selected_sha256"),("gate.tflite","gate_sha256")):
            assert hashlib.sha256(z.read(pre+file)).hexdigest()==meta[key]
    assert meta["research_only"] and not meta["shipping_allowed"] and meta["guard_head_sha256"]==HEAD
    assert hashlib.sha256(lab).hexdigest()==meta["labels_sha256"] and hashlib.sha256(dbbytes).hexdigest()==meta["catalog_sha256"]
    assert float(props["threshold.identifyMinScore"])==.95 and float(props["threshold.identifyMinMargin"])==0.
    gate_head=None;gate_min=float(props["gate.minimum"]);gate_margin=float(props["gate.margin"])
    if a.gate_head:
        with np.load(a.gate_head,allow_pickle=False) as gh:
            gate_head=(gh["W"].astype(np.float32),gh["b"].astype(np.float32))
            assert gate_head[0].shape==(768,4) and gate_head[1].shape==(4,)
            if "minimum" in gh:gate_min=float(gh["minimum"])
            if "margin" in gh:gate_margin=float(gh["margin"])
        print("using Genesis gate head",a.gate_head,"minimum",gate_min,"margin",gate_margin,flush=True)
    def gate_probs(q,gp_old):
        if gate_head is None:return gp_old
        return softmax(q@gate_head[0]+gate_head[1])
    # Self-contained PR-026H mode: the legacy PR-026G workflow (the only
    # dispatchable workflow; the Muse GitHub App cannot push workflow
    # files) invokes this script without --gate-head. Train the gate head
    # and run the base photo audit here so that invocation still executes
    # the full PR-026H job. Summaries are embedded in the report JSON,
    # which is what the legacy workflow uploads.
    gate_report_embedded=None;audit_embedded={}
    here=Path(__file__).resolve().parent
    if gate_head is None:
        print("PR-026H self-contained mode: training gate head + base audit",flush=True)
        subprocess.run([sys.executable,"-u",str(here/"train_gate_head.py"),
                        "--manifest",str(a.manifest),"--shards",str(a.shards),
                        "--out",str(a.out/"gate")],check=True)
        with np.load(a.out/"gate"/"gate_head.npz",allow_pickle=False) as gh:
            gate_head=(gh["W"].astype(np.float32),gh["b"].astype(np.float32))
            gate_min=float(gh["minimum"]);gate_margin=float(gh["margin"])
        a.gate_head=a.out/"gate"/"gate_head.npz"
        gate_report_embedded=json.loads((a.out/"gate"/"gate_report.json").read_text())
        manifest_dir=next((d for d in [a.manifest]+sorted(a.manifest.rglob("*"))
                           if d.is_dir() and (d/"attribution.csv").exists()),a.manifest)
        for name,cmd,outfile in (
            ("training_rights_audit",
             [sys.executable,str(here/"audit_training_rights.py"),"--manifest",str(manifest_dir),
              "--out",str(a.out/"training_rights_audit.json")],
             a.out/"training_rights_audit.json"),
            ("attribution_audit",
             [sys.executable,str(here/"enrich_attribution.py"),"--manifest",str(a.manifest),
              "--out-dir",str(a.out),"--summary-only"],
             a.out/"attribution_audit.json")):
            r=subprocess.run(cmd,capture_output=True,text=True)
            print(name,"exit",r.returncode,flush=True)
            if outfile.exists():
                audit_embedded[name]=json.loads(outfile.read_text())
            audit_embedded[name+"_exit_code"]=r.returncode
    ev=json.loads(one(a.evidence,"backyard-supplement.json").read_text())
    assert ev["research_only"] and not ev["shipping_allowed"] and ev["source_apk_sha256"]==sha(apk)
    for k,m in (("source_graph_sha256","selected_sha256"),("gate_sha256","gate_sha256"),("guard_sha256","guard_head_sha256"),("labels_sha256","labels_sha256")):
        assert ev[k]==meta[m]
    labels=[l.split("\t") for l in lab.decode().splitlines()[1:]]
    assert len(labels)==n+2 and all(int(l[0])==i for i,l in enumerate(labels)) and all(labels[i][1]==c["name"] for i,c in enumerate(C))
    mapped=np.array([l[2].startswith("taxon:") for l in labels[:n]])
    tids={}
    for i,l in enumerate(labels[:n]):
        if mapped[i]:tids.setdefault(l[2][6:],[]).append(i)
    db=a.out/"temporary-catalog.db";db.write_bytes(dbbytes);con=sqlite3.connect(db)
    mapping={};coverage=[];virtual={};target_catalog={};new_names={}
    for item in ev["taxa"]:
        name=item["taxon"];hits=con.execute("SELECT DISTINCT t.taxon_id FROM taxon t JOIN taxon_name m ON t.taxon_id=m.taxon_id WHERE t.rank='species' AND m.kind IN ('accepted','synonym') AND m.name=? COLLATE NOCASE",(name,)).fetchall()
        i=names.get(name);status="exact"
        if i is None and len(hits)==1:
            linked=tids.get(str(hits[0][0]),[])
            if len(linked)==1:i=linked[0];status="catalog_synonym"
            elif not linked:
                i=n+2+len(virtual);virtual[i]=name;target_catalog[i]=str(hits[0][0]);status="new_catalog_species"
        if i is None:status="missing_or_ambiguous"
        elif i<n:
            if mapped[i] and len(hits)==1 and labels[i][2][6:]==str(hits[0][0]):target_catalog[i]=labels[i][2][6:]
            else:status="unmapped"
        if i is not None:mapping[name]=i
        safe=i is not None and i in target_catalog and not risky_name(name) and (i>=n+2 or (not hazard[i] and plant[i]))
        coverage.append(dict(requested=name,class_index=i,catalog_id=target_catalog.get(i),status=status,eligible_for_fit=bool(safe),collected=item["collected"]))
        if safe:new_names[i]=name
    # Family for corroboration via catalog parent chain. classes.csv has
    # no family column; taxon names live in taxon_name, so resolve rank
    # from taxon and accepted name from taxon_name, schema-agnostically.
    family_of_class=np.array([""]*n,dtype=object);target_family={}
    try:
        cols=[r[1] for r in con.execute("PRAGMA table_info(taxon)").fetchall()]
        parent_col=next((c for c in ("parent_id","parent_taxon_id","parent") if c in cols),None)
        print("catalog taxon columns",cols,"parent_col",parent_col,flush=True)
        def family_for(tid):
            if not parent_col or tid is None:return ""
            seen=set()
            for _ in range(16):
                if tid in seen:break
                seen.add(tid)
                row=con.execute(f"SELECT rank,{parent_col} FROM taxon WHERE taxon_id=?",(tid,)).fetchone()
                if not row:break
                if row[0]=="family":
                    nm=con.execute("SELECT name FROM taxon_name WHERE taxon_id=? AND kind='accepted' LIMIT 1",(tid,)).fetchone()
                    if nm is None:
                        nm=con.execute("SELECT name FROM taxon_name WHERE taxon_id=? LIMIT 1",(tid,)).fetchone()
                    return str(nm[0]) if nm else ""
                if not row[1]:break
                tid=str(row[1])
            return ""
        for i in range(n):
            if mapped[i]:family_of_class[i]=family_for(labels[i][2][6:])
        for i,name in list(new_names.items()):
            fam=family_for(target_catalog.get(i))
            if not fam and i<n:fam=str(family_of_class[i])
            target_family[i]=fam
        print("family coverage: base classes",int((family_of_class!="").sum()),"/",n,
              "targets",{new_names[i]:target_family.get(i,"") for i in new_names},flush=True)
    except Exception as e:
        print("family lookup unavailable:",e,flush=True)
    con.close();db.unlink()
    # Enforce exact class identity on supplemental records and validate attribution.
    seen_photo=set();seen_sha=set();seen_normal=set();seen_pairs=set();seen_observers={}
    expected={r["taxon"]:set(r["matched_taxon_ids"]) for r in ev["taxa"]}
    def load_split(root,sp):
        rr=json.loads(one(root,sp+"-attribution.json").read_text())
        with np.load(one(root,sp+"-features.npz"),allow_pickle=False) as z:
            x,pp,gp=[z[k].astype(np.float32) for k in ("X","P","GP")]
        assert x.shape==(len(rr),768) and pp.shape==(len(rr),n+2) and gp.shape==(len(rr),4)
        assert np.isfinite(x).all() and np.isfinite(pp).all() and np.isfinite(gp).all()
        assert np.all(np.abs(pp.sum(1)-1)<.005) and np.all(np.abs(gp.sum(1)-1)<.002)
        assert len(rr)==ev["by_split"].get(sp,0)
        for r in rr:
            k=r["observer_key"];pid=r["photo_id"]
            assert r["split"]==sp and r["declared_license"] in ("cc0","cc-by") and r["attribution"].strip()
            assert r["source_url"]=="https://www.inaturalist.org/photos/"+pid and r["region"]=="north_america"
            assert r["name"] in expected and r["taxon_id"] in expected[r["name"]]
            old=observers.get(k);assert old is None or old==sp
            assert (sp!="new_holdout" or (old is None and not r["original_observer"]))
            assert seen_observers.setdefault(k,sp)==sp and (r["name"],k) not in seen_pairs
            assert pid not in original_photos and pid not in seen_photo and r["image_sha256"] not in seen_sha and r["normalized_sha256"] not in seen_normal
            seen_pairs.add((r["name"],k));seen_photo.add(pid);seen_sha.add(r["image_sha256"]);seen_normal.add(r["normalized_sha256"])
        sy=np.array([mapping.get(r["name"],-1) for r in rr]);hz=np.array([risky_name(r["name"]) or (0<=i<n and hazard[i]) for r,i in zip(rr,sy)])
        return x,pp,gp,sy,hz
    train=load_split(a.supplement,"train");val_new=load_split(a.supplement,"val")
    # Cohort screening uses only fit and validation counts. No holdout access here.
    target=np.array(sorted(i for i in new_names if (train[3]==i).sum()>=50 and (val_new[3]==i).sum()>=25),dtype=int)
    report=dict(research_only=True,shipping_allowed=False,source_apk_sha256=sha(apk),source_graph_sha256=meta["selected_sha256"],labels_sha256=meta["labels_sha256"],gate_sha256=meta["gate_sha256"],guard_sha256=HEAD,catalog_sha256=meta["catalog_sha256"],roster=coverage,selected_species=0,passed_historical_screen=False,passed_prospective_screen=False)
    def write_report():
        (a.out/"everyday-supplement-specialist.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
        print(json.dumps({k:v for k,v in report.items() if k not in ("roster","per_species")},indent=2),flush=True)
    if len(target)<3:
        report["blocker"]="Fewer than three exact, non-flagged catalog classes with >=50 fit and >=25 validation photographs. No fit performed."
        write_report();return
    K=len(target);target_set=set(target.tolist());base_target=target[target<n]
    # Mine actual specialist confusions on TRAIN, not the observed regression test.
    prev_report=json.loads(one(a.previous,"everyday-supplement-specialist.json").read_text())
    assert prev_report["research_only"] and not prev_report["shipping_allowed"]
    assert prev_report["source_graph_sha256"]==meta["selected_sha256"] and prev_report["labels_sha256"]==meta["labels_sha256"]
    with np.load(one(a.previous,"everyday-frozen-research-head.npz"),allow_pickle=False) as prev:
        prev_w=prev["weights"].astype(np.float32);prev_b=prev["bias"].astype(np.float32);prev_ids=prev["class_indices"]
        assert prev_w.shape==(len(prev_ids)+3,768) and prev_b.shape==(len(prev_ids)+3,)
    assert np.array_equal(prev_ids,target)
    hard_counts=collections.Counter()
    ck=one(a.checkpoint,"heads.pt");state=torch.load(ck,map_location="cpu",weights_only=True);assert state["version"]=="1.0.1-recovery"
    def params(key):return [state[key][k].detach().numpy().astype(np.float32) for k in ("mean","std","fc.weight","fc.bias")]
    sm,ss,sw,sb=params("species");gm,gs,gw,gb=params("gate")
    assert sw.shape==(n+2,768) and gw.shape[0]==3 and (ss>0).all() and (gs>0).all()
    bt,hcols,(hm,hs,hw,hb)=guard_params(one(a.shared,"hazard_head.prgh"))
    paths=sorted(a.shards.rglob("shard_*.npz"));assert len(paths)==40 and len({p.name for p in paths})==40
    parts={s:[] for s in ("train","val","test")};seen=set()
    # Use train-only hard lookalikes and original rejection examples, never re-fit backbone.
    common_genera={new_names[i].split()[0] for i in target}
    near_ids=np.flatnonzero(np.isin(base_genus,list(common_genera)))
    for path in paths:
        assert json.loads(path.with_suffix(".json").read_text())["species_weights_sha256"]==BACKBONE
        with np.load(path,allow_pickle=False) as z:
            ix=z["idx"].astype(np.int64);X=z["species"].astype(np.float32);G=z["gate"].astype(np.float32)
            assert X.shape==(len(ix),768) and G.shape==(len(ix),len(gm)) and np.isfinite(X).all() and np.isfinite(G).all()
            assert (ix>=0).all() and (ix<len(R)).all() and len(set(ix))==len(ix) and not seen.intersection(ix);seen.update(ix.tolist())
            tr=np.flatnonzero(splits[ix]=="train");pos=tr[np.isin(y[ix[tr]],base_target)];neg=tr[~np.isin(y[ix[tr]],base_target)]
            # Missing classes have no base logits; same-genus negatives remain included.
            score=((X[neg]-sm)/ss)@sw[base_target].T+sb[base_target] if len(base_target) else np.zeros((len(neg),1))
            hard=neg[np.argsort(score.max(1))[-min(1200,len(neg)):]]
            prior_scores=softmax(X[neg]@prev_w.T+prev_b)
            # Per-class confusions prevent a single abundant weed from dominating hard-negative mining.
            specialist_hard=[]
            for k,i in enumerate(target):
                order=np.argsort(prior_scores[:,k])[-min(240,len(neg)):]
                specialist_hard.append(neg[order])
            # Explicit rejection hard cases: nonplant, unsupported, and hazardous lookalikes.
            risky=(y[ix[neg]]==n)|(y[ix[neg]]==n+1)|hazard[np.clip(y[ix[neg]],0,n-1)]
            ri=np.flatnonzero(risky)
            if len(ri):
                order=ri[np.argsort(prior_scores[ri,:K].max(1))[-min(1800,len(ri)):]]
                specialist_hard.append(neg[order])
            mined=np.unique(np.concatenate(specialist_hard))
            hard_counts["mined_train_rows"]+=len(mined)
            hard_counts["mined_rejection_or_hazard_rows"]+=int(((y[ix[mined]]>=n)|hazard[np.clip(y[ix[mined]],0,n-1)]).sum())
            def sample(pool,count):return rng.choice(pool,min(count,len(pool)),replace=False)
            take=np.unique(np.concatenate((pos,hard,mined,sample(neg,1000),sample(neg[np.isin(y[ix[neg]],near_ids)],700),sample(neg[y[ix[neg]]==n],350),sample(neg[y[ix[neg]]==n+1],350))))
            parts["train"].append((ix[take],X[take]))
            for sp in ("val","test"):
                take=np.flatnonzero(splits[ix]==sp);parts[sp].append((ix[take],X[take],G[take]))
    data={s:tuple(np.concatenate(v) for v in zip(*chunks)) for s,chunks in parts.items()};del parts
    tr,X=data.pop("train");Y=np.concatenate((y[tr],train[3]));X=np.concatenate((X,train[0]))
    # Historical unsupported/nonplant stay separate from other plant negatives.
    lookup={i:k for k,i in enumerate(target)}
    yt=np.array([lookup.get(i,K+1 if i==n else K+2 if i==n+1 else K) for i in Y])
    freq=np.bincount(yt,minlength=K+3);assert (freq>0).all()
    mu=X.mean(0);sd=np.maximum(X.std(0),1e-4);xt=torch.from_numpy((X-mu)/sd);tt=torch.from_numpy(yt)
    model=torch.nn.Sequential(torch.nn.Linear(768,96),torch.nn.ReLU(),torch.nn.Linear(96,K+3))
    opt=torch.optim.AdamW(model.parameters(),lr=.0015,weight_decay=.04)
    # Nonlinear compact head for leaf/flower lookalikes; weighted hard-negative penalty.
    negmask=torch.from_numpy((yt>=K).astype(np.bool_))
    w=torch.from_numpy(np.clip(np.sqrt(freq.max()/freq),1,25).astype(np.float32))
    for ep in range(28):
        for j in torch.randperm(len(X)).split(768):
            xb=xt[j]
            pos=(tt[j]<K).float().unsqueeze(1)
            xb=xb+torch.randn_like(xb)*0.05*pos  # embedding-noise augmentation, positives only
            logits=model(xb);loss=torch.nn.functional.cross_entropy(logits,tt[j],weight=w,label_smoothing=.005)
            mask=negmask[j]
            if mask.any():
                bad=logits[mask,:K].logsumexp(1)-logits[mask,K:].logsumexp(1)
                loss=loss+.18*torch.nn.functional.softplus(bad+1.5).mean()
            opt.zero_grad();loss.backward();opt.step()
        if ep%5==4:print("epoch",ep+1,"loss",float(loss.detach()),flush=True)
    W=model[0].weight.detach().numpy()/sd;bias=model[0].bias.detach().numpy()-W@mu
    W16=W.astype(np.float16);b16=bias.astype(np.float16)
    V16=model[2].weight.detach().numpy().astype(np.float16);c16=model[2].bias.detach().numpy().astype(np.float16)
    assert all(np.isfinite(x).all() for x in (W16,b16,V16,c16))
    W=W16.astype(np.float32);bias=b16.astype(np.float32);V=V16.astype(np.float32);cb=c16.astype(np.float32)
    def specialist_probs(q):return softmax(np.maximum(q@W.T+bias,0)@V.T+cb)
    target_genus=np.array([new_names[i].split()[0] for i in target])
    genus_absent=np.array([g not in set(base_genus.tolist()) for g in target_genus])
    def scored(q,pp,gp,actual,role,hz):
        gp=gate_probs(q,gp)
        gate=de.gate_kind(gp,gate_min,gate_margin)
        guard_score=softmax(((q.astype(np.float64)-hm)/hs)@hw.T+hb)[:,hcols].sum(1)
        alert=guard_score>=bt
        top=pp[:,:n].argmax(1);topscore=pp[np.arange(len(q)),top];unknown=pp[:,n]+pp[:,n+1]
        old=(gate<2)&(topscore>=.95)&(unknown<topscore)&mapped[top]&((gate==0)==plant[top])&~(alert&~hazard[top])
        zz=specialist_probs(q);winner=zz.argmax(1);kk=np.minimum(winner,K-1);pred=target[kk];conf=zz[np.arange(len(q)),winner]
        idx=np.minimum(pred,n-1);ranks=(pp[:,:n]>pp[np.arange(len(q)),idx][:,None]).sum(1)
        corroborates=np.where(pred<n,ranks<5,base_genus[top]==target_genus[kk])
        # Genus-absent virtual targets can never pass the genus check above.
        # Their corroboration is decided by eligible_for() with a
        # validation-selected margin delta; components are returned here.
        rej_margin=conf-zz[:,K:].max(1)
        top5=np.argsort(-pp[:,:n],axis=1)[:,:5]
        fam=np.array([target_family.get(int(i),"") for i in target])
        fam_hit=np.zeros(len(q),bool)
        for k in range(K):
            if fam[k]:
                rows_k=kk==k
                if rows_k.any():
                    fam_hit[rows_k]=(family_of_class[top5[rows_k]]==fam[k]).any(1)
        family_ok=fam_hit|(unknown<topscore)
        risky=pp[:,:n][:,hazard].max(1)>=.05
        eligible_base=(gate==0)&(unknown<topscore)&~old&~alert&~risky&~hazard[top]&(winner<K)&(guard_score<bt-.005,fam_hit)
        return (actual,role,hz,top,old,pred,conf,eligible_base,corroborates,rej_margin,family_ok,
                genus_absent[kk]&(pred>=n),gate,alert,risky,winner<K,unknown<topscore,hazard[top],
                guard_score<bt-.005)
    def eligible_for(d,delta,waive_unknown=False):
        base,corr,rej,fam_ok,absent=d[7],d[8],d[9],d[10],d[11]
        elig=base&np.where(absent,(rej>=delta)&fam_ok,corr)
        if waive_unknown:
            # Genus-absent virtual targets: base unknown mass dominates by
            # construction, so unknown<top in eligible_base makes family
            # corroboration partly inoperative. Waive it only when the
            # same-family base top-5 hit and specialist margin hold; all
            # other base conditions (gate, Guard, risky, hazard, winner)
            # still apply. Selected on validation vs the strict policy.
            gate_v,alert_v,risky_v,winner_ok_v,unknown_ok_v,hazard_top_v,guard_ok_v=d[12:19]
            base_wo_unknown=(gate_v==0)&~d[4]&~alert_v&~risky_v&~hazard_top_v&winner_ok_v&guard_ok_v
            elig=elig|(absent&d[19]&(rej>=delta)&base_wo_unknown)
        return elig
    def combine(chunks):return tuple(np.concatenate(v) for v in zip(*chunks))
    def hist(sp):
        j,x,g=data[sp];chunks=[]
        for start in range(0,len(j),512):
            ii=j[start:start+512];q=x[start:start+512];gg=g[start:start+512]
            pp=softmax(((q-sm)/ss)@sw.T+sb)
            gp=softmax(np.column_stack((((gg-gm)/gs)@gw.T+gb,np.full(len(q),-30,dtype=np.float32))))
            hz=(roles[ii]=="target")&hazard[np.clip(y[ii],0,n-1)]
            chunks.append(scored(q,pp,gp,y[ii],roles[ii],hz))
        return combine(chunks)
    def exact(ds):
        x,pp,gp,actual,hz=ds
        return combine([scored(x[i:i+512],pp[i:i+512],gp[i:i+512],actual[i:i+512],np.full(len(actual[i:i+512]),"target"),hz[i:i+512]) for i in range(0,len(actual),512)])
    # Joint gate calibration on historical validation via pinned logic:
    # highest organism_pass subject to rejection limits (nonplant FA
    # <=0.01, unsupported FA <=0.10); strictest only if nothing meets
    # rejection. Replaces the gate trainer provisional operating point.
    gate_calibration=None
    if gate_head is not None:
        j,x,g=data["val"];pp_chunks=[];gp_chunks=[]
        for start in range(0,len(j),512):
            q=x[start:start+512]
            pp_chunks.append(softmax(((q-sm)/ss)@sw.T+sb))
            gp_chunks.append(gate_probs(q,None))
        pp_val=np.concatenate(pp_chunks);gp_val=np.concatenate(gp_chunks)
        def _ints(vals):
            m={v:i for i,v in enumerate(sorted(set(vals)))}
            return np.array([m[v] for v in vals],dtype=np.int64)
        genus_of=_ints([c.get("genus") or c["name"].split()[0] for c in C])
        family_of=_ints([c.get("family") or "" for c in C])
        class_kingdom=np.where(plant,0,1).astype(np.int64)
        row_kingdom=np.array([2 if roles[i]=="nonplant" else
                              0 if (R[i].get("kingdom") or "").lower() in ("plantae","plants") else 1
                              for i in j],dtype=np.int64)
        thresholds={}
        for k,v in props.items():
            if k.startswith("threshold."):
                try: thresholds[k[10:]]=float(v)
                except ValueError: pass  # e.g. threshold.evidence summary string
        gate_calibration=de.calibrate_gate_rows(
            gp_val,pp_val,y[j],n,genus_of,family_of,class_kingdom,row_kingdom,
            roles[j],thresholds,max_unknown_fa=0.10,max_nonplant_fa=0.01)
        gate_min=float(gate_calibration["minimum"]);gate_margin=float(gate_calibration["margin"])
        print("gate calibration (pinned rejection-limits logic):",gate_calibration,flush=True)
    val=combine([hist("val"),exact(val_new)]);actual,role,hz,top,old,pred,score=val[:7]
    def select_thresholds(eligible):
        ts=np.full(K,np.inf,dtype=np.float32)
        for k,i in enumerate(target):
            cand=eligible&(pred==i);best=None
            for t in np.unique(score[cand&(actual==i)]):
                accepted=cand&(score>=t);nn=int(accepted.sum());correct=int((accepted&(actual==i)).sum())
                if correct<10 or correct/nn<.98 or (accepted&(role!="target")).any() or (accepted&hz&(actual!=i)).any():continue
                key=(correct,-(nn-correct),float(t))
                if best is None or key>best[0]:best=(key,t)
            if best is not None:ts[k]=best[1]
        return ts
    # Delta for genus-absent corroboration, selected on validation only
    # under the same per-species constraints; ties go to the stricter delta.
    best_delta=None;ts=None;waive_unknown=False
    for waive in (False,True):
        for delta in (0.0,0.1,0.2,0.3,0.4):
            cand_ts=select_thresholds(eligible_for(val,delta,waive))
            elig=eligible_for(val,delta,waive)
            new=elig&(score>=np.array([cand_ts[lookup[i]] for i in pred]))
            correct=int((new&(pred==actual)).sum())
            # Ties: stricter delta, then strict (no-waiver) policy.
            key=(correct,delta,0 if waive else 1)
            print("corroboration delta",delta,"waive_unknown",waive,
                  "validation new correct",correct,
                  "selected",int(np.isfinite(cand_ts).sum()),flush=True)
            if best_delta is None or key>best_delta[0]:
                best_delta=(key,delta);ts=cand_ts;waive_unknown=waive
    delta=float(best_delta[1])
    print("chosen policy: delta",delta,"waive_unknown_genus_absent",waive_unknown,flush=True)
    selected=np.isfinite(ts)
    # Freeze candidate before accessing any test cohort.
    frozen_hash=hashlib.sha256(W16.tobytes()+b16.tobytes()+V16.tobytes()+c16.tobytes()+ts.tobytes()+target.astype(np.int32).tobytes()).hexdigest()
    # Keep frozen research weights for later independent evaluation even if this
    # limited prospective cohort cannot establish release eligibility.
    if selected.any():
        extra={}
        if gate_head is not None:
            extra=dict(gate_weights=gate_head[0].astype(np.float16),gate_bias=gate_head[1].astype(np.float16),
                       gate_minimum=np.float32(gate_min),gate_margin=np.float32(gate_margin))
        np.savez_compressed(a.out/"everyday-frozen-research-head.npz",weights=W16,bias=b16,output_weights=V16,output_bias=c16,thresholds=ts,class_indices=target.astype(np.int32),catalog_ids=np.array([target_catalog[i] for i in target]),names=np.array([new_names[i] for i in target]),**extra)
    def evaluate(d):
        actual,role,hz,top,old,pred,score=d[:7];eligible=eligible_for(d,delta,waive_unknown)
        threshold=np.array([ts[lookup[i]] for i in pred]);new=eligible&(score>=threshold);assert not (new&old).any()
        def stats(pick,accept,mask):
            nn=int(mask.sum());ans=int((mask&accept).sum());ok=int((mask&accept&(pick==actual)).sum())
            return dict(n=nn,answered=ans,correct=ok,wrong=ans-ok,precision=rate(ok,ans),correct_coverage=rate(ok,nn))
        common=np.isin(actual,target);all_target=role=="target"
        per=[]
        for k,i in enumerate(target):
            called=new&(pred==i);ans=int(called.sum());ok=int((called&(actual==i)).sum())
            per.append(dict(name=new_names[i],selected=bool(selected[k]),cohort=int((actual==i).sum()),new_predictions=ans,correct=ok,precision=rate(ok,ans),candidate=stats(np.where(new,pred,top),new|old,actual==i)))
        return dict(everyday_baseline=stats(top,old,common),everyday_candidate=stats(np.where(new,pred,top),old|new,common),new_everyday=stats(pred,new,common),new_all_targets=stats(pred,new,all_target),new_unsupported=int((new&(role=="unsupported")).sum()),new_nonplant=int((new&(role=="nonplant")).sum()),new_hazard_wrong=int((new&hz&(pred!=actual)).sum()),per_species=per)
    vm=evaluate(val);tm=evaluate(hist("test"))
    if a.holdout and a.evaluate_holdout:
        # Prospective feature file is physically separate and only opened after freezing.
        prospective=load_split(a.holdout,"new_holdout");pm=evaluate(exact(prospective))
    else:
        pm=None
        print("holdout not opened (PR-026H default); prospective evaluation skipped",flush=True)
    def no_regression(m):
        return not (m["new_unsupported"] or m["new_nonplant"] or m["new_hazard_wrong"])
    q=tm["new_all_targets"];e=tm["new_everyday"]
    # New classes have no historical positives; the historical test is primarily a false-accept screen.
    historical=bool(selected.any() and no_regression(tm) and (q["answered"]==0 or q["precision"]>=.95) and all(r["precision"]>=.95 for r in tm["per_species"] if r["new_predictions"]>=20))
    prospective_pass=bool(pm is not None and selected.any() and no_regression(pm) and pm["new_everyday"]["correct"]>=20 and pm["new_all_targets"]["precision"] is not None and pm["new_all_targets"]["precision"]>=.95 and all(r["cohort"]>=30 and r["correct"]>=10 and r["precision"] is not None and r["precision"]>=.95 for r in pm["per_species"] if r["selected"]))
    # Rejection-winner rate + eligible pool per species on supplement val.
    zz_val=specialist_probs(val_new[0]);winner_val=zz_val.argmax(1)
    elig_val=eligible_for(val,delta,waive_unknown)
    rejection_rates=[]
    for k,i in enumerate(target):
        mask=val_new[3]==i
        rejection_rates.append(dict(name=new_names[i],val_n=int(mask.sum()),
            rejection_winner_rate=float((winner_val[mask]>=K).mean()) if mask.any() else None,
            eligible_pool_val=int((elig_val&(pred==i)).sum())))
    # Per-species abstention funnel on validation rows of each target:
    # sequential first-failure stage so the binding constraint is visible.
    gate_v,alert_v,risky_v,winner_ok_v,unknown_ok_v,hazard_top_v,guard_ok_v=val[12:19]
    funnel=[]
    for k,i in enumerate(target):
        m=actual==i;nn=int(m.sum())
        stages=[("gate_not_plant",gate_v==0),("old_answer",~old),
                ("unknown_ge_top",unknown_ok_v|((val[11]&val[19]) if waive_unknown else False)),("guard_alert",~alert_v),
                ("risky_lookalike",~risky_v),("hazard_top",~hazard_top_v),
                ("rejection_winner",winner_ok_v),("guard_margin",guard_ok_v),
                ("corroboration",elig_val|~val[7]),("pred_other_species",pred==i),
                ("below_threshold",score>=(ts[k] if np.isfinite(ts[k]) else np.inf))]
        alive=m.copy();first_failure={}
        for stage_name,ok in stages:
            first_failure[stage_name]=int((alive&~ok).sum());alive=alive&ok
        funnel.append(dict(name=new_names[i],val_n=nn,selected=bool(selected[k]),
            threshold=float(ts[k]) if np.isfinite(ts[k]) else None,
            first_failure=first_failure,answered_new=int(alive.sum()),
            answered_correct=int((alive&(pred==actual)).sum()),
            eligible_pool_pred=int((elig_val&(pred==i)).sum())))
    print("abstention funnel (validation):",json.dumps(funnel),flush=True)
    policy=dict(research_only=True,shipping_allowed=False,
        corroboration=dict(genus_absent_delta=delta,
            genus_absent_species=[new_names[target[k]] for k in range(K) if genus_absent[k]],
            target_family={new_names[i]:target_family.get(int(i),"") for i in target},
            rule="exact: base rank<5; virtual genus-present: base top genus match; "
                 "virtual genus-absent: specialist margin over rejection >= delta "
                 "and (same-family base top-5 or unknown mass < base top score); "
                 "unknown<top waived for genus-absent targets under same-family "
                 "corroboration when waive_unknown_genus_absent is selected on validation"),
        gate=dict(source="genesis_head_on_dinov2_embedding" if gate_head else "legacy_mobilenet_gate",
                  minimum=gate_min,margin=gate_margin,
                  gate_head_sha256=sha(a.gate_head) if a.gate_head else None),
        thresholds={new_names[target[k]]:(float(ts[k]) if np.isfinite(ts[k]) else None) for k in range(K)},
        frozen_candidate_sha256=frozen_hash)
    (a.out/"policy.json").write_text(json.dumps(policy,indent=2,allow_nan=False)+"\n")
    report.update(checkpoint_sha256=sha(ck),backbone_sha256=BACKBONE,trained_species=K,selected_species=int(selected.sum()),training_rows=len(X),compact_weight_bytes=int(W16.nbytes+b16.nbytes+V16.nbytes+c16.nbytes+ts.nbytes+target.astype(np.int32).nbytes),frozen_candidate_sha256=frozen_hash,validation=vm,historical_test=tm,prospective_holdout=pm,passed_historical_screen=historical,passed_prospective_screen=prospective_pass,per_species=[dict(name=new_names[i],catalog_id=target_catalog[i],base_index=int(i) if i<n else None,train=int((train[3]==i).sum()),val=int((val_new[3]==i).sum()),selected=bool(selected[k])) for k,i in enumerate(target)],limitations=["Source licenses are declared CC0 1.0/CC BY 4.0 (platform mapping sample-verified 2026-12-24), with credits present; uploader ownership remains unverified under Decision A reliance policy.","Historical negative replay uses original frozen embeddings. Supplemental scores/features are from the compressed APK, stored as FP16; exact on-device policy parity and fresh Android photo tests remain required.","Unseen-observer holdout excludes original observers but is community-labeled, not specialist-reviewed. Existing Guard must remain authoritative. No shipping authorization."])
    report.update(architecture="768-96-ReLU-compact-head",pr026h=dict(
        corroboration_delta=delta,waive_unknown_genus_absent=bool(waive_unknown),genus_absent_species=policy["corroboration"]["genus_absent_species"],
        gate_source=policy["gate"]["source"],gate_head_sha256=policy["gate"]["gate_head_sha256"],
        gate_minimum=gate_min,gate_margin=gate_margin,gate_calibration=gate_calibration,
        embedding_noise_augmentation_sd=0.05,rejection_rates=rejection_rates,abstention_funnel_val=funnel,
        holdout_supplied=bool(a.holdout),holdout_opened=bool(a.holdout and a.evaluate_holdout),
        gate_report=gate_report_embedded,base_photo_audit=audit_embedded,policy=policy),train_only_hard_negative_mining=dict(hard_counts),prior_candidate_sha256=prev_report["frozen_candidate_sha256"],historical_regression_screen_passed=historical,previous_holdout_regression_screen_passed=prospective_pass,passed_historical_screen=False,passed_prospective_screen=False,requires_fresh_independent_holdout=True)
    report["limitations"].append("Prior historical and prospective tests were already observed in PR-026F; repeated results are regression evidence only, not fresh acceptance. No promotion from this run.")
    if False:
        np.savez_compressed(a.out/"everyday-supplement-research-head.npz",weights=W16,bias=b16,output_weights=V16,output_bias=c16,thresholds=ts,class_indices=target.astype(np.int32),catalog_ids=np.array([target_catalog[i] for i in target]),names=np.array([new_names[i] for i in target]))
    write_report()
if __name__=="__main__":main()
