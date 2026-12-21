#!/usr/bin/env python3
"""Plan GF-002 first tranche using real candidate metadata; resolve proposed crosswalks against GBIF.
Candidates are not approved taxa, and observation counts are not reviewed image counts."""
import argparse,csv,json,pathlib,time,urllib.parse,urllib.request
from collections import Counter,defaultdict
MINIMUM={"train":50,"calibration":10,"test":10}
GROUPS={"grasses":12,"ferns":8,"liverworts":4,"lichens":8,"conifers":8,"mosses":6,"flowering_plants":44,"fungi_other":10}
PRIORITY={"Conium maculatum","Cicuta maculata","Daucus carota","Toxicodendron radicans","Amanita phalloides","Acer saccharum","Solanum lycopersicum"}
def read(path):
    with path.open(newline="",encoding="utf-8") as f:return list(csv.DictReader(f))
def write(path,rows):
    if not rows:raise ValueError("no output rows")
    with path.open("w",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
def choose(rows):
    by=defaultdict(list);ids=set();names=set()
    for row in rows:
        name=row["scientific_name"].strip();cid=int(row["external_taxon_id"])
        if cid in ids or name.casefold() in names:raise ValueError("catalog ID/name collision; resolve before planning")
        ids.add(cid);names.add(name.casefold())
        if row["group"] in GROUPS and row["recognition_status"]=="not_trained":
            by[row["group"]].append(row)
    result=[]
    for group,count in GROUPS.items():
        ranked=sorted(by[group],key=lambda x:(x["scientific_name"] not in PRIORITY,-int(x["eligible_observation_count"]),x["scientific_name"]))
        result.extend(ranked[:count])
    return result
def match(name):
    params={"name":name,"rank":"SPECIES","strict":"true","verbose":"false"}
    url="https://api.gbif.org/v1/species/match?"+urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"PlantRecon-GF002/1.0 (taxonomy reconciliation candidates)"})
            with urllib.request.urlopen(req,timeout=20) as res:
                if urllib.parse.urlsplit(res.geturl()).hostname!="api.gbif.org":raise ValueError("unexpected host")
                raw=res.read(1_000_001)
            if len(raw)>1_000_000:raise ValueError("response too large")
            return json.loads(raw),url
        except OSError:
            if attempt==2:raise
            time.sleep(2**attempt)
def crosswalk(row,match_func=match):
    name=row["scientific_name"];expected="Fungi" if row["group"] in ("lichens","fungi_other") else "Plantae"
    fields=dict(inat_taxon_id=row["external_taxon_id"],scientific_name=name,group=row["group"],expected_kingdom=expected,
        gbif_usage_key="",gbif_accepted_usage_key="",gbif_name="",gbif_status="",gbif_match_type="",gbif_rank="",
        gbif_kingdom="",gbif_phylum="",gbif_class="",gbif_order="",gbif_family="",gbif_genus="",gbif_source="",
        crosswalk_status="unresolved",review_status="pending",canonical_id="",note="")
    try:
        data,url=match_func(name);fields["gbif_source"]=url
        for k,src in (("usage_key","usageKey"),("accepted_usage_key","acceptedUsageKey"),("name","canonicalName"),
                      ("status","status"),("match_type","matchType"),("rank","rank"),("kingdom","kingdom"),
                      ("phylum","phylum"),("class","class"),("order","order"),("family","family"),("genus","genus")):
            fields["gbif_"+k]=data.get(src,"")
        if (data.get("matchType")=="EXACT" and data.get("status")=="ACCEPTED" and data.get("rank")=="SPECIES"
            and data.get("canonicalName")==name and data.get("kingdom")==expected and data.get("usageKey")
            and all(data.get(k) for k in ("family","genus"))):
            fields["crosswalk_status"]="exact_candidate"
        else:fields["note"]="Synonym, nonexact, rank, kingdom or hierarchy discrepancy; authoritative review required."
    except (ValueError,OSError,KeyError) as exc:fields["note"]=str(exc)
    return fields
def run(catalog,queue,out,resolve):
    if out.exists():raise ValueError("output must be new")
    out.mkdir(parents=True)
    records=read(catalog);candidates=choose(records);photos=read(queue)
    counts=Counter((p["scientific_name"],p["split"]) for p in photos if p["review"]=="pending")
    planned=[];cross=[]
    for x in candidates:
        name=x["scientific_name"];n={s:counts[(name,s)] for s in MINIMUM}
        planned.append(dict(external_taxon_id=x["external_taxon_id"],scientific_name=name,group=x["group"],
            eligible_observation_count=x["eligible_observation_count"],priority_lookalike_or_reference=name in PRIORITY,
            **{"pending_"+s:n[s] for s in MINIMUM},**{"approved_"+s:0 for s in MINIMUM},
            **{"minimum_"+s:m for s,m in MINIMUM.items()},**{"metadata_gap_"+s:max(0,m-n[s]) for s,m in MINIMUM.items()},
            status="candidate_not_training_ready"))
        if resolve:
            cross.append(crosswalk(x));time.sleep(.3)
    # Shared authoritative IDs must not silently resolve to multiple different candidate taxa.
    if cross:
        duplicates=Counter(str(x["gbif_usage_key"]) for x in cross if x["gbif_usage_key"])
        for x in cross:
            if x["gbif_usage_key"] and duplicates[str(x["gbif_usage_key"])]>1:
                x["crosswalk_status"]="collision";x["note"]="GBIF usage key shared by multiple candidate taxa."
        write(out/"crosswalk_review.csv",cross)
    write(out/"first_tranche_plan.csv",planned)
    by_group=Counter(x["group"] for x in planned)
    report={"catalog_candidate_rows":len(records),"tranche_candidates":len(planned),"approved_taxa":0,
        "group_targets":GROUPS,"group_selected":dict(by_group),"group_shortfalls":{k:max(0,v-by_group[k]) for k,v in GROUPS.items()},
        "minimum_per_taxon":MINIMUM,"target_approved_images":sum(MINIMUM.values())*sum(GROUPS.values()),
        "pending_metadata_in_tranche":sum(sum(x["pending_"+s] for s in MINIMUM) for x in planned),
        "crosswalk_status":dict(Counter(x["crosswalk_status"] for x in cross)),
        "notes":["All candidates remain unreviewed; no approved images or stable canonical IDs are invented.",
        "Group quotas are provisional sampling priorities, not verified regional distribution or taxonomy.",
        "GBIF exact matches are crosswalk suggestions, not authority review. Synonyms and conflicts need reconciliation.",
        "Negative, unfamiliar, poor-image and reference panels are additional to the 7000-image target."]}
    (out/"plan.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("catalog",type=pathlib.Path);p.add_argument("queue",type=pathlib.Path)
    p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--resolve",action="store_true")
    a=p.parse_args();run(a.catalog,a.queue,a.out,a.resolve)
