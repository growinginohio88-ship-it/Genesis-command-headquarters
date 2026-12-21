#!/usr/bin/env python3
"""Filter expanded metadata against recovered pilot evidence and stage bounded, actual photo batches."""
import argparse,csv,json,pathlib,sys
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import read_csv,write_csv,run

def stage(metadata,pilot,prior,out,limit):
    rows=read_csv(metadata);exclusions=read_csv(pilot);old=read_csv(prior)
    if not exclusions or any(not x.get("dhash") for x in exclusions):raise ValueError("missing complete pilot fingerprints")
    blocked_obs={x["observation_id"] for x in exclusions+old}
    blocked_photo={x["photo_id"] for x in exclusions+old}
    blocked_users={x["observer_group"] for x in exclusions if x.get("observer_group")}
    if not blocked_users:raise ValueError("missing pilot observer evidence")
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    candidates=[];issues=[];seen_obs=set();seen_photo=set()
    for row in rows:
        oid,pid=row["observation_id"],row["photo_id"]
        reason=""
        if row["review"]!="pending":reason="unexpected review state"
        elif oid in blocked_obs or pid in blocked_photo:reason="previously seen or pilot observation/photo"
        elif row["observer_group"] in blocked_users:reason="pilot observer overlap"
        elif oid in seen_obs or pid in seen_photo:reason="duplicate metadata"
        if reason:issues.append(dict(row,reason=reason));continue
        seen_obs.add(oid);seen_photo.add(pid);candidates.append(row)
    # Round-robin over species and splits, rather than exhausting a capped batch on early species.
    from collections import defaultdict,deque
    queues=defaultdict(deque)
    for row in candidates:queues[(row["scientific_name"],row["split"])].append(row)
    selected=[]
    while len(selected)<limit and queues:
        for key in sorted(list(queues)):
            if len(selected)>=limit:break
            selected.append(queues[key].popleft())
            if not queues[key]:del queues[key]
    if not rows:raise ValueError("empty input metadata")
    write_csv(out/"filtered.csv",selected,list(rows[0]))
    write_csv(out/"excluded.csv",issues,list(rows[0])+["reason"])
    report={"input":len(rows),"excluded":len(issues),"eligible_pending":len(candidates),"selected_for_actual_intake":len(selected),
        "remaining_not_downloaded":len(candidates)-len(selected),"excluded_reasons":dict(Counter(x["reason"] for x in issues))}
    (out/"filter-report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
    if not selected:raise SystemExit("no eligible new metadata")
    for start in range(0,len(selected),1000):
        part=out/f"batch-{start//1000:03d}.csv"
        write_csv(part,selected[start:start+1000],list(rows[0]))
        run(part,pilot,out/f"review-{start//1000:03d}",1000)

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("metadata",type=pathlib.Path);p.add_argument("--pilot",type=pathlib.Path,required=True)
    p.add_argument("--prior",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--limit",type=int,default=1000)
    a=p.parse_args()
    if not 1<=a.limit<=2500:p.error("limit must be 1..2500")
    stage(a.metadata,a.pilot,a.prior,a.out,a.limit)
