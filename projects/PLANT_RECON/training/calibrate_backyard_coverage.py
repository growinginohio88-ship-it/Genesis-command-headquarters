#!/usr/bin/env python3
"""PR-026: increase useful common-plant answers on the existing compressed APK.
Validation-only selection, historical test screen, no additional model weights.
No production or safety approval. Never select thresholds on test results."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import zipfile
import numpy as np
from compression_benchmark import sample, download, maps_from_classes
from package_joint_android import predict, load_head, one
from evaluate_guard_joint import load_thresholds, flag_for
import decision_engine as de

# Engineering seed roster, not a prevalence survey. Names absent from the
# original trained class list are explicitly reported, never inferred covered.
COMMON = set("""Taraxacum officinale
Trifolium repens
Trifolium pratense
Plantago major
Plantago lanceolata
Digitaria sanguinalis
Digitaria ischaemum
Poa annua
Glechoma hederacea
Stellaria media
Cerastium fontanum
Portulaca oleracea
Oxalis stricta
Oxalis corniculata
Lamium purpureum
Lamium amplexicaule
Capsella bursa-pastoris
Chenopodium album
Ambrosia artemisiifolia
Amaranthus retroflexus
Conyza canadensis
Erigeron canadensis
Cirsium arvense
Cirsium vulgare
Sonchus oleraceus
Galium aparine
Urtica dioica
Rumex obtusifolius
Rumex crispus
Convolvulus arvensis
Calystegia sepium
Aegopodium podagraria
Bellis perennis
Ranunculus repens
Ranunculus acris
Achillea millefolium
Veronica persica
Prunella vulgaris
Viola sororia
Viola odorata
Fragaria vesca
Rubus idaeus
Rubus fruticosus
Hedera helix
Parthenocissus quinquefolia
Toxicodendron radicans
Phytolacca americana
Digitalis purpurea
Conium maculatum
Acer rubrum
Acer saccharum
Acer platanoides
Quercus alba
Quercus robur
Betula pendula
Malus domestica
Syringa vulgaris
Rosa rugosa
Hydrangea macrophylla
Hosta plantaginea
Hemerocallis fulva
Narcissus pseudonarcissus
Lavandula angustifolia
Salvia rosmarinus
Mentha spicata
Melissa officinalis
Ocimum basilicum
Solanum lycopersicum
Helianthus annuus
Echinacea purpurea
Rudbeckia hirta
Lonicera japonica
Euonymus alatus
Buxus sempervirens
Taxus baccata
Nerium oleander
Ficus elastica
Epipremnum aureum""".splitlines())

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def csv_rows(p):
    with p.open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))

def choose_rows(rows, split, classes, forced, common, seed):
    rng = np.random.default_rng(seed)
    base = sample(rows, split, forced, seed, counts=(650, 200, 200))
    # Distinct observations within each observer-disjoint split. Prefer broad
    # everyday species coverage rather than a handful of prolific observers.
    groups = {c["taxon_id"]: [] for c in classes if c["name"] in common}
    for row in rows:
        if row["split"] == split and row["role"] == "target" and row["label"] in groups:
            groups[row["label"]].append(row)
    for label, pool in sorted(groups.items()):
        if not pool:
            continue
        unique = {}
        for i in rng.permutation(len(pool)):
            rr = pool[int(i)]
            unique.setdefault(rr["observer_id"], rr)
        base.extend(list(unique.values())[:24])
    return list({row["photo_id"]:row for row in base}.values())

def rate(k,n):
    return float(k/n) if n else None

def subset(kind,pick,y,mask):
    answered = mask & (kind == 0)
    n = int(mask.sum())
    k = int(answered.sum())
    correct = int((answered & (pick == y)).sum())
    return dict(n=n, answered=k, correct=correct, wrong=k-correct,
                precision=rate(correct,k), coverage=rate(k,n), correct_coverage=rate(correct,n))

def decide(data, th, maps, mapped, hazardous):
    cache, y, role, alert = data["cache"], data["y"], data["role"], data["alert"]
    g,f,k = maps
    kind,pick = de.decide_prepared(cache,th)
    # Match the existing aggregate-warning withholding rule conservatively.
    pre_kind,pre_pick = kind.copy(),pick.copy()
    chosen = np.clip(pick,0,len(mapped)-1)
    withheld = (kind==0) & (~mapped[chosen] | (alert & ~hazardous[chosen]))
    kind[withheld]=3;pick[withheld]=-1
    return kind,pick,pre_kind,pre_pick

def metrics(data, th, maps, mapped, hazardous, common, baseline=None):
    kind,pick,pk,pp = decide(data,th,maps,mapped,hazardous)
    y,role=data["y"],data["role"]
    target=role=="target"; yy=np.clip(y,0,len(mapped)-1)
    hazard=target & hazardous[yy]
    everyday=target & common[yy]
    met=de.outcome_metrics(kind,pick,y,len(mapped),maps[0],maps[1],role)
    met["everyday"]=subset(kind,pick,y,everyday)
    met["hazard_wrong"]=int((hazard & (kind==0) & (pick!=y)).sum())
    met["hazard_wrong_before_guard"]=int((hazard & (pk==0) & (pp!=y)).sum())
    if baseline is not None:
        bk,bp,_,_=baseline
        new=(kind==0)&((bk!=0)|(bp!=pick))
        met["new_target"]=subset(kind,pick,y,new&target)
        met["new_everyday"]=subset(kind,pick,y,new&everyday)
        met["lost_correct"]=int((target&(bk==0)&(bp==y)&~((kind==0)&(pick==y))).sum())
        met["new_hazard_wrong"]=int((new&hazard&(pick!=y)).sum())
    return met

def passes(m,b):
    # Preserve the original nonplant/unknown rejection and existing correct answers.
    # Require evidence for the incremental answers, not merely pooled precision.
    new=m["new_target"]; everyday=m["everyday"]; old=b["everyday"]
    return (m["species_precision"]>=.95 and m["group_precision"]>=.95
            and m["unsupported_false_accept_rate"]<=min(.05,b["unsupported_false_accept_rate"])
            and m["nonplant_false_accept_rate"]<=min(.01,b["nonplant_false_accept_rate"])
            and m["hazard_wrong"]==0 and m["new_hazard_wrong"]==0
            and m["hazard_wrong_before_guard"]<=b["hazard_wrong_before_guard"]
            and m["lost_correct"]==0 and new["answered"]>=30 and new["precision"]>=.95
            and everyday["answered"]>=30 and everyday["precision"]>=.95
            and everyday["correct"]>old["correct"] and m["new_everyday"]["correct"]>=10)

def main():
    ap=argparse.ArgumentParser()
    for key in ("apk","manifest","registry","out"):
        ap.add_argument("--"+key,type=Path,required=True)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    apk=one(a.apk,"app-debug.apk") if a.apk.is_dir() else a.apk
    assert apk.stat().st_size<=100_000_000
    folder=a.out/"temporary-models";folder.mkdir()
    prefix="assets/research-genesis/"
    with zipfile.ZipFile(apk) as z:
        for name in ("species.tflite","gate.tflite","hazard_head.prgh","model.properties","labels.tsv","joint_eval.json","report.json"):
            (folder/name).write_bytes(z.read(prefix+name))
    meta=json.loads((folder/"joint_eval.json").read_text())
    assert meta["research_only"] and not meta["shipping_allowed"]
    for f,k in (("species.tflite","selected_sha256"),("gate.tflite","gate_sha256"),("hazard_head.prgh","guard_head_sha256"),("labels.tsv","labels_sha256")):
        assert sha(folder/f)==meta[k], f
    th,gates,props=load_thresholds(folder/"model.properties")
    assert props["production.eligible"]=="false"
    classes=sorted(csv_rows(one(a.manifest,"classes.csv")),key=lambda c:int(c["class_index"]))
    n=len(classes); assert [int(c["class_index"]) for c in classes]==list(range(n))
    index={c["taxon_id"]:i for i,c in enumerate(classes)}
    rows=csv_rows(one(a.manifest,"images.csv"))
    observer_split={}
    for row in rows:
        assert row["observer_id"] and observer_split.setdefault(row["observer_id"],row["split"])==row["split"]
    reg=json.loads(a.registry.read_text())
    species={t["name"] for t in reg["taxa"] if t["rank"]=="species"}
    genera={t["name"] for t in reg["taxa"] if t["rank"]=="genus"}
    hazardous=np.array([bool(flag_for(c["name"],species,genera)) or c["forced"]=="1" for c in classes])
    forced={c["taxon_id"] for i,c in enumerate(classes) if hazardous[i]}
    common=np.array([c["name"] in COMMON for c in classes])
    labels=(folder/"labels.tsv").read_text().splitlines()[1:]
    mapped=np.array([line.split("\t")[2].startswith("taxon:") for line in labels[:n]])
    assert len(mapped)==n
    maps=maps_from_classes(classes)
    result={"research_only":True,"shipping_allowed":False,"source_apk_sha256":sha(apk),
            "model_hashes":{f:sha(folder/f) for f in ("species.tflite","gate.tflite","hazard_head.prgh","labels.tsv")},
            "apk_bytes":apk.stat().st_size,"baseline_thresholds":th,
            "seed_roster":sorted(COMMON),"missing_class_names":sorted(COMMON-{c["name"] for c in classes}),
            "unmapped_roster_names":[c["name"] for i,c in enumerate(classes) if common[i] and not mapped[i]],
            "limitations":["Historical observer-disjoint splits, previously used for research; not prospective safety or market prevalence evidence.",
                           "Python decision mirror; not exact Android quality preprocessing, taxonomy or notices.",
                           "Common roster is an engineering seed, not a survey. UK/global performance not established.",
                           "No new weights, no safety guarantee, no production activation."]}
    def cohort(split, seed):
        requested=choose_rows(rows,split,classes,forced,COMMON,seed)
        photos=download(requested)
        assert len(photos)>=.85*len(requested), "Too many missing photos for a valid comparison"
        y=np.array([index[r["label"]] if r["role"]=="target" else n+int(r["role"]=="nonplant") for r,_ in photos])
        role=np.array([r["role"] for r,_ in photos])
        assert all(r["split"]==split for r,_ in photos)
        assert (role=="unsupported").sum()>=100 and (role=="nonplant").sum()>=100
        full,_=predict(folder/"species.tflite",photos)
        gp,_=predict(folder/"gate.tflite",photos)
        assert full.shape==(len(photos),n+2+768) and gp.shape==(len(photos),4)
        P=full[:,:n+2]
        assert np.allclose(P.sum(1),1,atol=.001)
        alert=load_head(folder/"hazard_head.prgh")(full[:,n+2:])
        gk=de.gate_kind(gp,gates["minimum"],gates["margin"])
        cache=de.prepare_rows(P,gk,n,*maps)
        target=role=="target"; yy=np.clip(y,0,n-1)
        assert (target&hazardous[yy]).sum()>=100 and (target&common[yy]).sum()>=100
        return dict(cache=cache,y=y,role=role,alert=alert,
                    requested=len(requested),downloaded=len(photos),
                    raw_top1=rate(int((target&(P.argmax(1)==y)).sum()),int(target.sum())))
    val=cohort("val",261226)
    vb=metrics(val,th,maps,mapped,hazardous,common)
    vd=decide(val,th,maps,mapped,hazardous)
    best=None; screened=0
    for score in (.90,.85,.80,.75,.70,.65,.60,.55,.50,.45,.40,.35,.30):
        for margin in (.0,.05,.10,.15,.20,.25,.30,.40):
            c=dict(th,identifyMinScore=score,identifyMinMargin=margin)
            m=metrics(val,c,maps,mapped,hazardous,common,vd);screened+=1
            if passes(m,vb):
                key=(m["everyday"]["correct"],m["species_correct"],m["species_precision"],score,margin)
                if best is None or key>best[0]:best=(key,c,m)
    result["validation"]={"baseline":vb,"screened":screened,"requested":val["requested"],"downloaded":val["downloaded"],"raw_top1":val["raw_top1"]}
    result["candidate_thresholds"]=None if best is None else best[1]
    if best is None:
        result.update(status="no_candidate_met_validation",candidate_eligible_for_mobile_test=False)
    else:
        _,candidate,vm=best
        result["validation"]["candidate"]=vm
        test=cohort("test",271226)
        tb=metrics(test,th,maps,mapped,hazardous,common)
        td=decide(test,th,maps,mapped,hazardous)
        tm=metrics(test,candidate,maps,mapped,hazardous,common,td)
        accepted=passes(tm,tb)
        result["test"]={"baseline":tb,"candidate":tm,"requested":test["requested"],"downloaded":test["downloaded"],"raw_top1":test["raw_top1"]}
        k,p,_,_=decide(test,candidate,maps,mapped,hazardous)
        result["per_roster_taxon_test"]=[dict(name=c["name"],mapped=bool(mapped[i]),**subset(k,p,test["y"],(test["role"]=="target")&(test["y"]==i))) for i,c in enumerate(classes) if common[i]]
        result.update(status="passed_historical_screen" if accepted else "failed_historical_screen",candidate_eligible_for_mobile_test=accepted)
        if accepted:
            # Exact source graph only. Keep strong-match threshold, gate, Guard and
            # production flags unchanged. Candidate is not automatically activated.
            for key in ("identifyMinScore","identifyMinMargin"):
                props["threshold."+key]=str(candidate[key])
            props["threshold.evidence"]="PR-026 historical validation and test candidate; Android acceptance pending; research only"
            (a.out/"candidate-model.properties").write_text("".join(f"{k}={v}\n" for k,v in props.items()))
    (a.out/"backyard-coverage.json").write_text(json.dumps(result,indent=2,allow_nan=False)+"\n")
    print(json.dumps({k:v for k,v in result.items() if k not in ("seed_roster","per_roster_taxon_test","model_hashes")},indent=2,allow_nan=False),flush=True)
if __name__=="__main__":
    main()
