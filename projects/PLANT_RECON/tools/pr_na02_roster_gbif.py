#!/usr/bin/env python3
"""PR-NA-02: build a species roster CSV for photo acquisition, metadata only.
Uses ONE un-paged GBIF facet (top N species by still-image observation count in
North America). Names only; no photo or record from any dataset is used, and
direct iNaturalist records are excluded from the ranking query. Ranking by
record count is a prioritisation aid, not a statement about recognisability.
"""
import argparse, csv, json, time, urllib.parse, urllib.request
from pathlib import Path
API="https://api.gbif.org/v1/"
UA="GenesisPlantReconMetadata/1.0 (https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)"
def get(path,params=()):
    u=API+path+("?"+urllib.parse.urlencode(list(params)) if params else "")
    for a in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA}),timeout=60) as r: return json.load(r)
        except OSError:
            if a==3: raise
            time.sleep(2**a)
def main():
    p=argparse.ArgumentParser(); p.add_argument("--n",type=int,default=300); p.add_argument("--out",type=Path,required=True)
    p.add_argument("--kingdom-key",type=int,default=6,help="6=Plantae, 5=Fungi")
    a=p.parse_args()
    if not 1<=a.n<=1000: p.error("n must be 1..1000 (single facet page; no paging)")
    inat="50c9509d-22c7-4a22-a47d-8c48425ef4a7"
    base=[("continent","NORTH_AMERICA"),("mediaType","StillImage"),("basisOfRecord","HUMAN_OBSERVATION"),
          ("kingdomKey",a.kingdom_key),("license","CC0_1_0"),("license","CC_BY_4_0"),("limit",0),("facet","speciesKey"),("facetLimit",a.n)]
    # GBIF has no "not dataset" filter; subtract the iNat facet from the same scope.
    allc={int(e["name"]):e["count"] for e in get("occurrence/search",base)["facets"][0]["counts"]}
    inatc={int(e["name"]):e["count"] for e in get("occurrence/search",base+[("datasetKey",inat)])["facets"][0]["counts"]}
    ranked=sorted(((k,n-inatc.get(k,0)) for k,n in allc.items() if n-inatc.get(k,0)>0),key=lambda x:-x[1])
    rows=[]
    for k,n in ranked:
        s=get(f"species/{k}")
        if s.get("rank")!="SPECIES" or s.get("taxonomicStatus")!="ACCEPTED": continue
        name=s["canonicalName"]; rows.append({"scientific_name":name,"commons_category":name,"gbif_species_key":k,"non_inat_cc_image_records":n})
        time.sleep(.05)
    with a.out.open("x",newline="",encoding="utf-8") as f:
        w=csv.DictWriter(f,fieldnames=["scientific_name","commons_category","gbif_species_key","non_inat_cc_image_records"]); w.writeheader(); w.writerows(rows)
    print(json.dumps({"requested":a.n,"ranked_after_inat_subtraction":len(ranked),"written":len(rows)}))
if __name__=="__main__": main()