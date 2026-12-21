#!/usr/bin/env python3
"""PR-NA-02: collect GBIF still-image metadata from explicitly allow-listed
non-iNaturalist, non-Pl@ntNet datasets. Metadata only; nothing is approved.
Fail closed: a dataset that is on the deny list, not on the allow list, whose
GBIF metadata mentions iNaturalist/Pl@ntNet/Naturalista, or whose record or
media carries such a marker, yields nothing. Only CC0 and CC BY 4.0 are kept,
judged per media item. A blank media licence falls back to the record licence
ONLY for datasets marked record_licence_covers_media=yes in the allowlist after a
human has read the publisher terms; otherwise the photo is skipped.
"""
import argparse, csv, hashlib, http.client, json, re, time, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path
API="https://api.gbif.org/v1/"
DENY={"50c9509d-22c7-4a22-a47d-8c48425ef4a7","7a3679ef-5582-4aaa-81f0-8c2545cafc81","14d5676a-2c54-4f94-9023-1e8dcd822aa0"}
MARKER=re.compile(r"inaturalist|inat\.org|plantnet|pl@ntnet|naturalista",re.I)
def norm_license(v):
    v=(v or "").lower()
    if re.search(r"publicdomain/zero/1\.0|cc0|cc_0|zero/1\.0",v): return "CC0-1.0"
    if re.search(r"licenses/by/4\.0|^cc[-_ ]?by[-_ ]?4",v) and not re.search(r"-nc|-sa|-nd|_nc|_sa|_nd|by-n|by-s",v): return "CC-BY-4.0"
    return None
def get(path,params=(),ua="GenesisPlantReconMetadata/1.0"):
    u=API+path+("?"+urllib.parse.urlencode(list(params)) if params else "")
    for a in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":ua}),timeout=60) as r: return json.load(r)
        except (OSError,http.client.HTTPException,ValueError):
            if a==3: raise
            time.sleep(2*2**a)
def dataset_ok(key,meta):
    if key in DENY: return "deny-listed dataset"
    if MARKER.search(json.dumps(meta)): return "dataset metadata mentions iNaturalist/Pl@ntNet/Naturalista"
    return None
def candidates_from_occurrence(occ,meta,default_creator="",allow_record_licence=False):
    """Yield candidate rows; each media item judged on its own licence."""
    if MARKER.search(json.dumps(occ,ensure_ascii=False)): return
    if occ.get("taxonomicStatus")!="ACCEPTED" or occ.get("taxonRank")!="SPECIES" or not occ.get("speciesKey"): return
    for i,m in enumerate(occ.get("media",[])):
        if m.get("type")!="StillImage": continue
        lic=norm_license(m.get("license")) or (norm_license(occ.get("license")) if (allow_record_licence and not m.get("license")) else None)
        url=m.get("identifier","")
        u=urllib.parse.urlsplit(url); upgraded=False
        if u.scheme=="http" and u.hostname:   # provider lists http; the verifier must still reach it over https
            url=urllib.parse.urlunsplit(("https",)+tuple(u)[1:]); u=urllib.parse.urlsplit(url); upgraded=True
        if not lic or u.scheme!="https" or not u.hostname or u.username or u.password: continue
        creator=(m.get("creator") or m.get("rightsHolder") or occ.get("recordedBy") or default_creator or "").strip()
        if not creator: continue
        evidence={"occurrence_key":occ["key"],"dataset_key":occ["datasetKey"],"media":m,"record_license":occ.get("license"),
                  "dataset_title":meta.get("title"),"occurrence_id":occ.get("occurrenceID")}
        ev=json.dumps(evidence,sort_keys=True,ensure_ascii=False,separators=(",",":"))
        pid=f"gbif:{occ['key']}:{i}"
        yield {"scientific_name":occ["species"],"photo_id":pid,"source":m.get("references") or f"https://www.gbif.org/occurrence/{occ['key']}",
            "photo_source":m.get("references") or f"https://www.gbif.org/occurrence/{occ['key']}","media_url":url,
            "license":lic,"license_level":"media" if m.get("license") else "record","attribution":creator+"; "+(meta.get("title") or ""),
            "observer_candidate":creator,"provider":"gbif:"+occ["datasetKey"],"provider_sha1":None,
            "rights_evidence_sha256":hashlib.sha256(ev.encode()).hexdigest(),"evidence":evidence,
            "checked_at":datetime.now(timezone.utc).isoformat(),"rights_status":"metadata_candidate",
            "rights_approved":"no","review":"pending","split":"unassigned","training_approved":False,"specimen_hint":occ.get("basisOfRecord"),"url_upgraded_from_http":upgraded,
            "creator_source":"media" if (m.get("creator") or m.get("rightsHolder")) else "record" if occ.get("recordedBy") else "allowlist_default"}
def collect(dataset,ua,kingdom_key,default_creator="",allow_record_licence=False,species_keys=None,per_species_cap=150,limit=300,cap=100000):
    meta=get("dataset/"+dataset,ua=ua)
    why=dataset_ok(dataset,meta)
    if why: raise ValueError(dataset+": "+why)
    scopes=[[("speciesKey",k)] for k in species_keys] if species_keys else [[]]
    for scope in scopes:
        offset=0; seen=set(); kept=0
        while offset<cap:
            page=get("occurrence/search",[("datasetKey",dataset),("mediaType","StillImage"),("kingdomKey",kingdom_key),("limit",limit),("offset",offset)]+scope,ua)
            for occ in page["results"]:
                if occ["key"] in seen: continue
                seen.add(occ["key"])
                for c in candidates_from_occurrence(occ,meta,default_creator,allow_record_licence):
                    if species_keys and kept>=per_species_cap: break
                    yield c; kept+=1
            if page.get("endOfRecords") or not page["results"] or (species_keys and kept>=per_species_cap): break
            offset+=limit; time.sleep(.1)
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--allowlist",type=Path,required=True,help="CSV: dataset_key,default_creator,record_licence_covers_media,note (human-chosen collection scope, not photo approval)")
    p.add_argument("--output",type=Path,required=True); p.add_argument("--kingdom-key",type=int,default=6)
    p.add_argument("--roster",type=Path,help="CSV with gbif_species_key; restricts collection to these species")
    p.add_argument("--per-species-cap",type=int,default=150)
    p.add_argument("--user-agent",default="GenesisPlantReconMetadata/1.0 (https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)")
    a=p.parse_args(); stats={}
    keys=None
    if a.roster:
        with a.roster.open(newline="",encoding="utf-8") as r: keys=[row["gbif_species_key"] for row in csv.DictReader(r)]
    with a.allowlist.open(newline="",encoding="utf-8") as f, a.output.open("x",encoding="utf-8") as out:
        for row in csv.DictReader(f):
            k=row["dataset_key"].strip(); n=0
            try:
                for c in collect(k,a.user_agent,a.kingdom_key,(row.get("default_creator") or "").strip(),
                                 (row.get("record_licence_covers_media") or "").strip().lower()=="yes",keys,a.per_species_cap): out.write(json.dumps(c,ensure_ascii=False)+"\n"); n+=1
                stats[k]=n
            except ValueError as e: stats[k]="REFUSED: "+str(e)
            except (OSError,http.client.HTTPException) as e: stats[k]="ERROR after retries (partial output kept, rerun): "+repr(e)[:120]
    print(json.dumps(stats,indent=1))
if __name__=="__main__": main()