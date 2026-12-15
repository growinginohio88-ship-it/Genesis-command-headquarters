#!/usr/bin/env python3
"""Discover candidate species from licensed research-grade North American observations.
Outputs priorities, never changes recognition-supported flags or asserts native status."""
import argparse,csv,datetime,json,pathlib,time,urllib.parse,urllib.request
# Prioritize neglected branches independently of popularity of flowering plants.
# Specific groups first: a broad flowering/fungal query must not crowd out specialists.
GROUPS={"grasses":47434,"ferns":121943,"liverworts":64615,"lichens":54743,"conifers":136329,"mosses":311249,"flowering_plants":47125,"fungi_other":47170}
def fetch(params):
    url="https://api.inaturalist.org/v1/observations/species_counts?"+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={"User-Agent":"PlantRecon-research-catalog/0.1"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=45) as res: raw=res.read(10_000_001)
            if len(raw)>10_000_000: raise ValueError("response too large")
            return json.loads(raw),url
        except OSError:
            if attempt==2: raise
            time.sleep(2**attempt)
def main():
    p=argparse.ArgumentParser();p.add_argument("--out",type=pathlib.Path,required=True)
    p.add_argument("--per-group",type=int,default=200,choices=range(1,501));a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    found={}; reports=[]
    for group,taxon_id in GROUPS.items():
        result,url=fetch(dict(taxon_id=taxon_id,quality_grade="research",rank="species",
            license="cc0,cc-by",photo_license="cc0,cc-by",swlat=15,swlng=-168,nelat=72,nelng=-52,
            per_page=a.per_group,locale="en"))
        n=0
        # Validate the source parent before trusting counts (a mistaken ID can yield an apparently valid catalog).
        if not result.get("results"): raise ValueError("No results for taxon group "+group)
        for item in result.get("results",[]):
            t=item.get("taxon") or {}
            if t.get("rank")!="species" or t.get("is_active") is False or not t.get("name") or not t.get("id"): continue
            key=int(t["id"])
            if key in found: continue
            if taxon_id not in (t.get("ancestor_ids") or []) and t.get("ancestor_ids"): continue
            found[key]={"external_taxon_id":key,"scientific_name":t["name"],"common_name":t.get("preferred_common_name") or "",
                "group":group,"eligible_observation_count":int(item["count"]),"source":f"https://www.inaturalist.org/taxa/{key}",
                "recognition_status":"not_trained","taxonomy_status":"candidate_needs_authoritative_reconciliation"}
            n+=1
        reports.append({"group":group,"query":url,"returned":len(result.get("results",[])),"new_candidates":n,
                        "reported_total":result.get("total_results")})
        time.sleep(1)
    rows=sorted(found.values(),key=lambda x:(x["group"],-x["eligible_observation_count"],x["scientific_name"]))
    if not rows: raise SystemExit("No candidate taxa")
    with (a.out/"candidate_taxa.csv").open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
    report={"retrieved":datetime.date.today().isoformat(),"candidate_count":len(rows),"groups":reports,
            "warning":"Bounding box is a discovery proxy, not national distribution or native status. Counts are not downloaded/training-ready photos. Reconcile names and stable taxonomy with authoritative ITIS/COL records; validate individual photo rights and botanical labels. No coverage claim."}
    (a.out/"catalog-report.json").write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
if __name__=="__main__": main()
