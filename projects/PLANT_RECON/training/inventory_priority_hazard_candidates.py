#!/usr/bin/env python3
"""Bounded metadata inventory for new high-risk training and independent review candidates.
No photographs, identities, exact locations or observation IDs in output; no rights or safety approval."""
import argparse,csv,hashlib,json,time
from pathlib import Path
from collect_dangerous_holdout import fetch_json,first_licensed_photo,observation_coords
from audit_severe_hazard_priority import one
import inat_manifest
def main():
    p=argparse.ArgumentParser()
    for k in ("manifest","registry","fusion","out"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--max-taxa",type=int,default=12);p.add_argument("--pages",type=int,default=3)
    a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    with one(a.manifest,"images.csv").open() as f:rows=list(csv.DictReader(f))
    photos={str(r["photo_id"]) for r in rows};observers={str(r["observer_id"]) for r in rows}
    registry=json.loads(a.registry.read_text())
    report=json.loads(one(a.fusion,"preserved-alerts.json").read_text())
    per=report["results"]["caution_sensitivity"]["per_taxon"]
    target=[("Atropa belladonna","species","missing_class"),("Zigadenus","genus","missing_class")]
    weak=[x for x in per if x["tier"]=="critical" and (not x["n"] or x["candidate_alerts"]/x["n"]<.95)]
    weak.sort(key=lambda x:(x["n"]>0,x["candidate_alerts"]/x["n"] if x["n"] else 0,-x["n"],x["name"]))
    for x in weak:target.append((x["name"],"species","critical_coverage_or_recall"))
    # Ensure known medically important regression gets included before remaining queue.
    target.insert(2,("Gelsemium sempervirens","species","medical_priority"))
    target=list(dict.fromkeys(target))[:a.max_taxa]
    global_seen=set();result=[]
    for name,rank,reason in target:
        unique=set();role_counts={"train_candidate":0,"validation_candidate":0,"new_holdout_candidate":0}
        na_counts={k:0 for k in role_counts};page_count=0;checked=0;errors=[]
        # Search the product region directly before spending the query budget on global records.
        # The box encloses the existing region boxes; the exact project filter is applied below.
        # Search opposite chronological ends to reduce recency bias without unbounded paging.
        na_box={"swlat":7,"swlng":-170,"nelat":84,"nelng":-10}
        scopes=[("na_recent",{"order":"desc",**na_box}),("na_older",{"order":"asc",**na_box}),
                ("global_recent",{"order":"desc"}),("global_older",{"order":"asc"})]
        scope_counts={name:0 for name,_ in scopes}
        for scope,filters in scopes:
            for page in range(1,a.pages+1):
                try:
                    payload=fetch_json({"taxon_name":name,"quality_grade":"research","photo_license":"cc0,cc-by",
                        "photos":"true","per_page":100,"page":page,"order_by":"id",**filters})
                except Exception as e:
                    errors.append({"scope":scope,"error":type(e).__name__});break
                obs=payload.get("results") or [];page_count+=1;checked+=len(obs);scope_counts[scope]+=len(obs)
                for o in obs:
                    tax=o.get("taxon") or {};actual=tax.get("name") or ""
                    exact=actual==name or (rank=="species" and actual.startswith(name+" ")) or (rank=="genus" and actual.split(" ")[0]==name)
                    if not exact or o.get("quality_grade")!="research":continue
                    person=str((o.get("user") or {}).get("id") or "")
                    if not person or person in observers or person in unique or person in global_seen:continue
                    lat,lon=observation_coords(o)
                    is_na=inat_manifest.in_na(lat,lon)
                    if scope.startswith("na_") and not is_na:continue
                    photo=first_licensed_photo(o)
                    if photo is None or str(photo["id"]) in photos:continue
                    # One candidate per entirely unseen observer, globally across taxa.
                    # Fixed split independent of scores; labels still need expert review.
                    bucket=int(hashlib.sha256(("opt020-v1:"+person).encode()).hexdigest(),16)%10
                    role="new_holdout_candidate" if bucket<3 else "validation_candidate" if bucket<5 else "train_candidate"
                    unique.add(person);global_seen.add(person);photos.add(str(photo["id"]))
                    role_counts[role]+=1
                    if is_na:na_counts[role]+=1
                if len(obs)<100:break
                time.sleep(1.1)
        item={"taxon":name,"rank":rank,"reason":reason,"observations_checked":checked,"pages":page_count,
              "unique_new_observers":len(unique),"candidate_counts":role_counts,"north_america_candidate_counts":na_counts,
              "observations_by_query_scope":scope_counts,"query_errors":errors,"source":"https://api.inaturalist.org/v1/observations"}
        result.append(item);print(json.dumps(item),flush=True)
    out={"research_only":True,"shipping_allowed":False,"scope":"bounded regional-first metadata availability audit",
         "taxa":result,"unique_new_observers":len(global_seen),
         "limitations":["Excludes original manifest observers and photos; prior supplemental overlap and visual near-duplicates not yet audited.",
             "Research-grade community labels and declared CC0/CC BY categories require verification, attribution and expert review before use.",
             "No candidate manifest, image downloads, trained weights, or independently validated test results produced.",
             "Regional bounding-box queries precede global queries; counts are deduplicated by observer and photo, but query totals may overlap.",
             "Not exhaustive; no query results cannot establish absence of available evidence."]}
    (a.out/"targeted-hazard-inventory.json").write_text(json.dumps(out,indent=2,allow_nan=False)+"\n")
if __name__=="__main__":main()
