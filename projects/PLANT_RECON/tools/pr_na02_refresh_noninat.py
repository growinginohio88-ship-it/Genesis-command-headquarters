#!/usr/bin/env python3
"""Refresh non-iNat live-image occurrence counts; metadata only, not photo rights.
Fetch global public GBIF facets, then join the private handoff locally.
No raw images, credentials, or private roster are sent to GBIF or GitHub.
"""
import argparse, collections, csv, datetime, json, time, urllib.parse, urllib.request
from pathlib import Path
API="https://api.gbif.org/v1/"
INAT="50c9509d-22c7-4a22-a47d-8c48425ef4a7"
PLANTNET=("7a3679ef-5582-4aaa-81f0-8c2545cafc81","14d5676a-2c54-4f94-9023-1e8dcd822aa0")
FILTER=[("basisOfRecord","HUMAN_OBSERVATION"),("mediaType","StillImage"),
        ("license","CC0_1_0"),("license","CC_BY_4_0")]
def query(endpoint,params):
    u=API+endpoint+"?"+urllib.parse.urlencode(params)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"GenesisPlantReconMetadata/1.0 (https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)"}),timeout=60) as r:
                return json.load(r)
        except (OSError,ValueError):
            if attempt==3: raise
            time.sleep(2**attempt)
def facet(scope,dataset=None):
    params=FILTER+scope+[("limit",0),("facet","speciesKey"),("facetLimit",1000)]
    if dataset: params.append(("datasetKey",dataset))
    counts={}; offset=0; total=None
    while True:
        data=query("occurrence/search",params+[("facetOffset",offset)])
        if total is None: total=data["count"]
        elif total!=data["count"]: raise ValueError("GBIF total changed during paging")
        fs=[f for f in data["facets"] if f["field"].upper().replace("_","")=="SPECIESKEY"]
        if len(fs)!=1: raise ValueError("missing species facet")
        entries=fs[0]["counts"]
        for entry in entries:
            key=str(int(entry["name"]))
            if key in counts: raise ValueError("facet paging repeated species")
            counts[key]=int(entry["count"])
        if len(entries)<1000: break
        offset+=len(entries)
        if offset>=100000: raise ValueError("facet ceiling reached; split scope")
        time.sleep(.15)
    if sum(counts.values())>total: raise ValueError("species facets exceed total")
    return counts, total
def collect(out):
    scopes={"fungi":[("kingdomKey",5)]}
    for name in ("Bryophyta","Marchantiophyta","Anthocerotophyta"):
        r=query("species/match",[("name",name),("rank","PHYLUM"),("kingdom","Plantae")])
        if r.get("matchType")!="EXACT" or r.get("rank")!="PHYLUM" or r.get("canonicalName")!=name or r.get("kingdom")!="Plantae":
            raise ValueError("unresolved phylum "+name)
        scopes[name]=[("phylumKey",r["usageKey"])]
    result={"method":"global HUMAN_OBSERVATION StillImage CC0/CC BY occurrence license proxy; direct iNat dataset and two Pl@ntNet datasets subtracted; not per-photo clearance; mirrored provenance still requires verification","created_utc":datetime.datetime.now(datetime.timezone.utc).isoformat(),"scopes":{}}
    for name,scope in scopes.items():
        all_counts,total=facet(scope)
        excluded={}
        totals={}
        for dataset in (INAT,)+PLANTNET:
            excluded[dataset],totals[dataset]=facet(scope,dataset)
        strict={}
        for key,n in all_counts.items():
            excluded_n=sum(x.get(key,0) for x in excluded.values())
            if excluded_n>n: raise ValueError("excluded count exceeds total for "+key)
            strict[key]=n-excluded_n
        if any(key not in all_counts for counts in excluded.values() for key in counts):
            raise ValueError("excluded species missing from total")
        result["scopes"][name]={"scope":scope,"total_records":total,"excluded_records":totals,"all_counts":all_counts,"excluded_counts":excluded,"strict_counts":strict}
        print(name,len(strict),"species facets; records",total,"excluded",sum(totals.values()),flush=True)
    out.write_text(json.dumps(result,separators=(",",":"))+"\n")
def tier(n):
    return "recognition_candidate" if n>=100 else "thin" if n>=30 else "sparse" if n>=5 else "encyclopedia_only"
def join(register,evidence,out):
    source=json.loads(evidence.read_text())
    counts=source["scopes"]; tally=collections.Counter()
    with register.open(newline="",encoding="utf-8") as f,out.open("x",newline="",encoding="utf-8") as g:
        reader=csv.DictReader(f)
        writer=csv.DictWriter(g,fieldnames=reader.fieldnames+["strict_live_record_proxy","strict_tier","approval_status"])
        writer.writeheader()
        seen=set()
        for row in reader:
            k=row["gbif_species_key"]
            if k in seen: raise ValueError("duplicate GBIF species key in register")
            seen.add(k)
            scope=row["group"] if row["group"] in {"Bryophyta","Marchantiophyta","Anthocerotophyta"} else "fungi"
            n=counts[scope]["strict_counts"].get(k)
            # A missing key may reflect backbone changes; never invent a zero.
            row.update(strict_live_record_proxy="" if n is None else n,strict_tier="unresolved" if n is None else tier(n),approval_status="not_photo_rights_verified")
            tally[row["strict_tier"]]+=1
            writer.writerow(row)
        print(json.dumps(dict(tally),sort_keys=True))
if __name__=="__main__":
    p=argparse.ArgumentParser()
    s=p.add_subparsers(dest="mode",required=True)
    c=s.add_parser("collect");c.add_argument("--out",type=Path,required=True)
    j=s.add_parser("join");j.add_argument("--register",type=Path,required=True);j.add_argument("--evidence",type=Path,required=True);j.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    if a.mode=="collect":collect(a.out)
    else:join(a.register,a.evidence,a.out)
