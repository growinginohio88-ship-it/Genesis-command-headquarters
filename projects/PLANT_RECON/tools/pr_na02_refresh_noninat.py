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
SPLIT_LEVELS=("orderKey","familyKey","genusKey")
PAGE=1000
def _facet_page(scope,dataset,field):
    """One un-paged facet request. A result shorter than PAGE is complete.
    GBIF orders facets by count, and ties reorder between requests, so
    facetOffset paging can repeat or skip species. We never page: when a
    facet fills the page we split the scope by a finer taxon rank instead."""
    params=FILTER+scope+[("limit",0),("facet",field),("facetLimit",PAGE)]
    if dataset: params.append(("datasetKey",dataset))
    data=query("occurrence/search",params)
    fs=[f for f in data["facets"] if f["field"].upper().replace("_","")==field.upper()]
    if len(fs)!=1: raise ValueError("missing facet "+field)
    return data["count"],[(str(int(e["name"])),int(e["count"])) for e in fs[0]["counts"]]
def _species(scope,dataset,levels,counts,stats):
    total,entries=_facet_page(scope,dataset,"speciesKey")
    time.sleep(.1)
    if len(entries)<PAGE:
        for key,n in entries:
            if key in counts: raise ValueError("species %s reached through two partitions"%key)
            counts[key]=n
        return total
    if not levels: raise ValueError("facet ceiling reached with no finer rank; split scope")
    level,rest=levels[0],levels[1:]
    _,parts=_facet_page(scope,dataset,level)
    if len(parts)>=PAGE:
        # too many sub-ranks to list once: skip this rank and try the next one
        return _species(scope,dataset,rest,counts,stats) if rest else _fail(level)
    covered=0
    for key,n in parts:
        covered+=_species(scope+[(level,key)],dataset,rest,counts,stats)
    # Records lacking this rank are not reachable by partitioning. Report them;
    # the proxy is therefore a lower bound and never invents species.
    stats["unpartitioned_records"]+=max(total-covered,0)
    return total
def _fail(level): raise ValueError("rank %s has too many values; split scope"%level)
def facet(scope,dataset=None):
    counts={}; stats={"unpartitioned_records":0}
    total=_species(scope,dataset,list(SPLIT_LEVELS),counts,stats)
    if sum(counts.values())>total: raise ValueError("species facets exceed total")
    FACET_STATS[(json.dumps(scope),dataset)]=stats
    return counts,total
FACET_STATS={}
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
        strict={}; anomalies=[]
        for key,n in all_counts.items():
            excluded_n=sum(x.get(key,0) for x in excluded.values())
            if excluded_n>n:
                anomalies.append({"species":key,"all":n,"excluded":excluded_n,"issue":"excluded exceeds total; strict set to 0"})
            strict[key]=max(n-excluded_n,0)
        for counts in excluded.values():
            for key in counts:
                if key not in all_counts:
                    anomalies.append({"species":key,"issue":"in excluded facet but not in total facet (records lack a split rank); strict set to 0"})
                    strict.setdefault(key,0)
        result["scopes"][name]={"scope":scope,"total_records":total,"excluded_records":totals,"all_counts":all_counts,"excluded_counts":excluded,"strict_counts":strict,"anomalies":anomalies,"unpartitioned_records":{str(k[1]):v["unpartitioned_records"] for k,v in FACET_STATS.items() if k[0]==json.dumps(scope)}}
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



