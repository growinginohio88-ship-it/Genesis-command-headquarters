#!/usr/bin/env python3
"""Unblind completed independent reviews. Never fabricate missing ratings."""
import argparse,csv,json,statistics
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("key",type=Path)
p.add_argument("reviews",type=Path,nargs="+")
a=p.parse_args()
def read(path):
    with path.open(newline="",encoding="utf-8-sig") as f:return list(csv.DictReader(f))
key={r["Pair ID"]:r for r in read(a.key)}
reports=[]
for file in a.reviews:
    pairs={}
    for r in read(file):
        pid=r["Pair ID"];side=r["Set"]
        if pid not in key or side not in ("A","B"):raise ValueError("Invalid pair/side")
        if side in pairs.setdefault(pid,{}):raise ValueError("Duplicate side: "+pid)
        scores=[]
        for field in ("Relevance 0-4","Context 0-4"):
            value=int(r[field])
            if not 0<=value<=4:raise ValueError("Score outside range: "+pid)
            scores.append(value)
        speaker=r["Speaker accuracy pass/fail/NA"].strip().lower()
        if speaker not in ("pass","fail","na","n/a"):raise ValueError("Missing speaker verdict: "+pid)
        pairs[pid][side]=(r,scores,speaker)
    if set(pairs)!=set(key) or any(set(x)!={"A","B"} for x in pairs.values()):
        raise ValueError("Incomplete review; all pairs and both sides required")
    for mode in ("bible","he"):
        diffs=[];context=[];new_speaker_errors=[];all_speaker_errors=[];regressions=[]
        for pid,sides in pairs.items():
            baseline=key[pid]["Baseline set"]
            b=sides[baseline];h=sides["B" if baseline=="A" else "A"]
            if b[0]["Mode"]!=mode:continue
            assert b[0]["Question"]==h[0]["Question"] and b[0]["Mode"]==h[0]["Mode"]
            delta=h[1][0]-b[1][0];cd=h[1][1]-b[1][1]
            diffs.append(delta);context.append(cd)
            if h[2]=="fail":
                all_speaker_errors.append(pid)
                if b[2]!="fail":new_speaker_errors.append(pid)
            if delta<0 or cd<0:regressions.append(pid)
        reports.append(dict(reviewer=file.name,mode=mode,pairs=len(diffs),mean_relevance_delta=statistics.mean(diffs),
            mean_context_delta=statistics.mean(context),improved=sum(x>0 for x in diffs),
            worse=sum(x<0 for x in diffs),unchanged=sum(x==0 for x in diffs),
            new_speaker_errors=new_speaker_errors,all_hybrid_speaker_errors=all_speaker_errors,
            regression_pairs=regressions))
print(json.dumps(dict(reviewers=len(a.reviews),reports=reports,
    note="Manual context and safety review of flagged passages remains required; scores are not automatic release authorization."),indent=2))
