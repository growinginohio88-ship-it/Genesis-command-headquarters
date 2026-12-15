#!/usr/bin/env python3
"""GF-002: acquire open-set negative candidate metadata from a frozen botanical catalog and animals.
No data is auto-approved. Unknown botanical taxa are absent from the entire selected tranche."""
import argparse,csv,hashlib,json,pathlib,sys,time,urllib.parse
from collections import Counter,defaultdict
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from collect_training_candidates import FIELDS,fetch,split_for
from gf002_plan_tranche import choose,read
TARGET={"train":140,"calibration":30,"test":30}
ANIMALS=[47158,40151,3,26036,20978,47115,47119] # candidate animal parents; checked against response ancestry
def candidate(ob, kind, oid_set, pid_set, blocked, observers, counts, taxon_id=None,parent=None):
    oid=str(ob.get("id") or "");user=(ob.get("user") or {}).get("id");t=ob.get("taxon") or {}
    if not oid or not user or oid in oid_set or t.get("rank")!="species" or not t.get("name"):return None
    if taxon_id is not None and t.get("id")!=taxon_id:return None
    if parent is not None and parent not in (t.get("ancestor_ids") or []):return None
    if ob.get("quality_grade")!="research" or ob.get("license_code") not in ("cc0","cc-by"):return None
    day=ob.get("observed_on") or "";created=ob.get("created_at") or ""
    if not day or not created or day>"2026-11-03" or created[:10]>"2026-11-03":return None
    group=hashlib.sha256(("inat-observer:"+str(user)).encode()).hexdigest()[:24]
    split=split_for(group)
    if group in blocked or group in observers[kind] or counts[(kind,split)]>=TARGET[split]:return None
    for photo in ob.get("photos",[]):
        pid=str(photo.get("id") or "");lic=photo.get("license_code");credit=photo.get("attribution");url=photo.get("url") or ""
        parts=urllib.parse.urlsplit(url)
        if not pid or pid in pid_set or lic not in ("cc0","cc-by") or not credit:continue
        if parts.scheme!="https" or parts.hostname not in ("inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org") or "/square." not in parts.path:continue
        row=dict(observation_id=oid,observer_group=group,path="",sha256="",scientific_name=t["name"],kind=kind,split=split,
            license="CC0-1.0" if lic=="cc0" else "CC-BY-4.0",attribution=credit,source="https://www.inaturalist.org/observations/"+oid,
            review="pending",photo_url=url.replace("/square.","/medium."),photo_id=pid,observed_on=day)
        oid_set.add(oid);pid_set.add(pid);observers[kind].add(group);counts[(kind,split)]+=1
        return row
    return None
def collect(catalog,prior,pilots,out,attempted=(),topup=False):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    all_taxa=read(catalog);tranche=choose(all_taxa)
    target_ids={int(x["external_taxon_id"]) for x in tranche};target_names={x["scientific_name"].casefold() for x in tranche}
    # Spread unknowns across groups rather than treat a single excluded taxon as the entire class.
    groups=defaultdict(list)
    for x in all_taxa:
        if int(x["external_taxon_id"]) not in target_ids and x["scientific_name"].casefold() not in target_names:
            groups[x["group"]].append(x)
    sources=[]
    for group,items in sorted(groups.items()):
        items=sorted(items,key=lambda x:(-int(x["eligible_observation_count"]),x["scientific_name"]))
        sources.extend(("unknown",int(x["external_taxon_id"]),None) for x in items[:5])
    sources.extend(("non_target",None,parent) for parent in ANIMALS)
    excluded=[x for p in pilots for x in read(p)]
    prior_rows=read(prior)
    previous=[row for path in attempted for row in read(path)]
    oid_set={x["observation_id"] for x in excluded+prior_rows+previous}
    pid_set={x["photo_id"] for x in excluded+prior_rows+previous if x.get("photo_id")}
    blocked={x["observer_group"] for x in excluded if x.get("observer_group")}
    observers=defaultdict(set);counts=Counter();rows=[];failures=[];per_taxon=Counter()
    if topup:
        for row in prior_rows:
            if row["kind"] not in ("unknown","non_target"):continue
            counts[(row["kind"],row["split"])]+=1
            observers[row["kind"]].add(row["observer_group"])
            per_taxon[(row["kind"],row["scientific_name"])]+=1
        for row in previous:
            observers[row["kind"]].add(row["observer_group"])
    for kind,exact,parent in sources:
        if all(counts[(kind,s)]>=n for s,n in TARGET.items()):continue
        # Avoid accidental negative labels from aliases by also excluding all known tranche names.
        params=dict(taxon_id=exact or parent,quality_grade="research",rank="species",license="cc0,cc-by",
            photo_license="cc0,cc-by",d2="2026-11-03",created_d2="2026-11-03T23:59:59Z",
            swlat=15,swlng=-168,nelat=72,nelng=-52,per_page=20,order_by="id",order="desc")
        try:
            for page in range(11,26) if topup and parent else range(4,12) if topup else range(1,11 if parent else 4):
                if all(counts[(kind,s)]>=n for s,n in TARGET.items()):break
                batch=fetch(dict(params,page=page))
                if not batch:break
                for ob in batch:
                    t=ob.get("taxon") or {};name=t.get("name","")
                    if not name or t.get("id") in target_ids or name.casefold() in target_names or per_taxon[(kind,name)]>=8:continue
                    # Animalia ancestor is mandatory for negative animals.
                    if kind=="non_target" and 1 not in (t.get("ancestor_ids") or []):continue
                    row=candidate(ob,kind,oid_set,pid_set,blocked,observers,counts,exact,parent)
                    if row:rows.append(row);per_taxon[(kind,name)]+=1
                time.sleep(1.1)
                if len(batch)<20:break
        except (OSError,ValueError,KeyError) as exc:failures.append({"kind":kind,"taxon_id":exact or parent,"error":str(exc)})
    with (out/"negative-candidates.csv").open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(rows)
    report={"candidate_count":len(rows),"approved":0,"target":TARGET,
        "counts":{k:{s:counts[(k,s)] for s in TARGET} for k in ("unknown","non_target")},
        "distinct_taxa":{k:len({r["scientific_name"] for r in rows if r["kind"]==k}) for k in ("unknown","non_target")},
        "failures":failures,"limitations":["Animal examples are not evidence of everyday-object rejection.",
        "Unknown names may be taxonomic synonyms of targets: authority reconciliation remains mandatory.",
        "All rows pending; metadata only, requires actual image intake and visual/rights review."]}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
    if not rows:raise SystemExit("no eligible negative candidates")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("catalog",type=pathlib.Path);p.add_argument("prior",type=pathlib.Path)
    p.add_argument("--pilot",action="append",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    p.add_argument("--attempted",type=pathlib.Path,action="append",default=[]);p.add_argument("--topup",action="store_true")
    a=p.parse_args()
    if a.topup: TARGET.update(train=160,calibration=40,test=40)
    collect(a.catalog,a.prior,a.pilot,a.out,a.attempted,a.topup)
