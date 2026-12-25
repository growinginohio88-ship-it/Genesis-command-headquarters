#!/usr/bin/env python3
"""PR-NA-01: versioned source inventory, NOT trained or validated recognition.
No photos, final-test records, Android assets or model work. Public checklist attribution retained."""
import csv, hashlib, io, json, pathlib, urllib.request, urllib.parse, zipfile
from collections import Counter, defaultdict
from datetime import datetime,timezone
OUT=pathlib.Path("na_inventory")
OUT.mkdir(exist_ok=False)
WCVP="https://sftp.kew.org/pub/data-repositories/WCVP/wcvp.zip"
FNA="https://ipt.pensoft.net/archive.do?r=fna-accepted-names&v=1.2"
ATTR="World Checklist of Vascular Plants (WCVP), Royal Botanic Gardens, Kew; CC BY 3.0; versioned source snapshot, filtered and transformed by Genesis Entertainment. DOI 10.34885/egs6-cp24 identifies v16; snapshot version is not inferred from that DOI."
def get(url,cap):
    req=urllib.request.Request(url,headers={"User-Agent":"GenesisEntertainment/PlantRecon-checklist-research"})
    with urllib.request.urlopen(req,timeout=90) as r:
        if urllib.parse.urlsplit(r.geturl()).scheme!="https":raise ValueError("insecure redirect")
        data=r.read(cap+1)
    if len(data)>cap:raise ValueError("download exceeds limit")
    return data
def csv_rows(z,n):
    with z.open(n) as b, io.TextIOWrapper(b,encoding="utf-8-sig",newline="") as f:
        header=f.readline()
        sep=max(("|","\t",","),key=header.count)
        f.seek(0)
        for row in csv.DictReader(f,delimiter=sep):
            yield {k.strip().lower():v.strip() if isinstance(v,str) else "" for k,v in row.items() if k}
def save(name,rows,fields):
    with (OUT/name).open("w",encoding="utf-8",newline="") as f:
        w=csv.DictWriter(f,fieldnames=fields,extrasaction="ignore");w.writeheader();w.writerows(rows)
def member(z,term):
    a=[n for n in z.namelist() if term in pathlib.PurePosixPath(n).name.lower() and n.lower().endswith((".csv",".txt"))]
    if len(a)!=1:raise ValueError("ambiguous member: "+str(a))
    return a[0]
report={"created_utc":datetime.now(timezone.utc).isoformat(),"scope":"working inventory only; native and introduced, nonextinct and nondoubtful vascular taxa in WGSRPD regions 7*, 80, 81, plus Hawaii HAW; other groups and cultivated-only species outstanding","production_approved":False,"recognition_ready_species":0,"sources":{}}
try:
    raw=get(WCVP,150_000_000)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if sum(x.file_size for x in z.infolist())>1_500_000_000:raise ValueError("expanded archive exceeds limit")
        names=member(z,"wcvp_names");dist=member(z,"wcvp_distribution")
        d=defaultdict(set);excluded=Counter();areas=Counter()
        for r in csv_rows(z,dist):
            if not {"plant_name_id","region_code_l2","area_code_l3","introduced","extinct","location_doubtful"}<=r.keys():raise ValueError("unexpected distribution schema")
            reg=r["region_code_l2"];area=r["area_code_l3"]
            if not (reg.startswith("7") or reg in {"80","81"} or area=="HAW"):continue
            if r["extinct"]!="0" or r["location_doubtful"]!="0" or r["introduced"] not in {"0","1"}:
                excluded["unconfirmed_or_extinct"]+=1;continue
            d[r["plant_name_id"]].add((reg,area,r["introduced"]))
        if not d:raise ValueError("empty continental distribution")
        # Track accepted name/parent links separately from source-level distribution.
        rows={};accepted={};links={}
        for r in csv_rows(z,names):
            if not {"plant_name_id","taxon_rank","taxon_status","taxon_name","accepted_plant_name_id","parent_plant_name_id"}<=r.keys():raise ValueError("unexpected names schema")
            pid=r["plant_name_id"];status=r["taxon_status"].lower();rank=r["taxon_rank"].lower()
            if status=="accepted":
                if rank=="species" and not r.get("hybrid_formula") and not r.get("species_hybrid") and not r.get("genus_hybrid"):
                    accepted[pid]={k:r.get(k,"") for k in ("plant_name_id","ipni_id","taxon_name","taxon_authors","family","genus","powo_id")}
                elif r.get("parent_plant_name_id") and rank!="genus":
                    links[pid]=r["parent_plant_name_id"]
            elif r.get("accepted_plant_name_id") and r["accepted_plant_name_id"]!=pid:
                links[pid]=r["accepted_plant_name_id"]
            if pid in d:rows[pid]=(r["taxon_name"],r["taxon_status"],r["taxon_rank"])
        def resolve(pid):
            seen=set()
            while pid not in accepted:
                if pid in seen or pid not in links:return None
                seen.add(pid);pid=links[pid]
            return pid
        coverage=defaultdict(set);unresolved=[]
        for pid,ds in d.items():
            target=resolve(pid)
            if target:coverage[target].update(ds)
            else:
                name,status,rank=rows.get(pid,("","",""))
                unresolved.append({"source_id":pid,"name":name,"status":status,"rank":rank,"regions":";".join(sorted({a[0] for a in ds})),"reason":"no resolved accepted nonhybrid species"})
        inv=[];distribution=[]
        for pid,ds in sorted(coverage.items(),key=lambda x:(accepted[x[0]]["taxon_name"],x[0])):
            r=accepted[pid]
            regs=sorted({a[0] for a in ds})
            inv.append(dict(r,regions=";".join(regs),area_count=len({a[1] for a in ds}),has_native=any(a[2]=="0" for a in ds),has_introduced=any(a[2]=="1" for a in ds),source="WCVP",source_license="CC-BY-3.0",recognition_status="not_validated",production_approved="no"))
            for reg in regs:areas[reg]+=1
            for reg,area,flag in sorted(ds):distribution.append(dict(plant_name_id=pid,region_code=reg,area_code=area,introduced=flag))
        if len(inv)<15000:raise ValueError("unexpectedly low coverage; no valid continental result")
        save("wcvp_vascular_inventory.csv",inv,list(inv[0]))
        save("wcvp_distribution.csv",distribution,["plant_name_id","region_code","area_code","introduced"])
        save("wcvp_unresolved_distribution.csv",unresolved,["source_id","name","status","rank","regions","reason"])
        # Keep one source-specific ID per synonym; never conflate homonyms.
        aliases=[]
        for r in csv_rows(z,names):
            if r["taxon_status"].lower()=="accepted":continue
            pid=r["plant_name_id"];cid=resolve(pid)
            if cid in coverage and r.get("taxon_name"):
                aliases.append(dict(source_id=pid,accepted_id=cid,alias=r["taxon_name"],authors=r.get("taxon_authors",""),status=r["taxon_status"]))
        save("wcvp_synonyms.csv",aliases,["source_id","accepted_id","alias","authors","status"])
        report["sources"]["WCVP"]={"status":"success","url":WCVP,"archive_sha256":hashlib.sha256(raw).hexdigest(),"archive_bytes":len(raw),"attribution":ATTR,"license":"https://creativecommons.org/licenses/by/3.0/","accepted_species":len(inv),"region_counts_nonadditive":dict(areas),"unresolved_source_distribution_ids":len(unresolved),"excluded_distribution_rows":dict(excluded),"synonym_records":len(aliases),"archive_members":z.namelist()}
except Exception as e:report["sources"]["WCVP"]={"status":"hold","error":str(e)}
try:
    raw=get(FNA,10_000_000)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        if sum(x.file_size for x in z.infolist())>100_000_000:raise ValueError("expanded archive exceeds limit")
        # Use Darwin Core meta.xml field map; don't assume column order.
        import xml.etree.ElementTree as ET
        meta=ET.fromstring(z.read("meta.xml"))
        core=next(x for x in meta if x.tag.split("}")[-1]=="core")
        loc=next(x.text for x in core.iter() if x.tag.split("}")[-1]=="location")
        fields={int(x.attrib["index"]):x.attrib["term"].rsplit("/",1)[-1] for x in core if x.tag.split("}")[-1]=="field" and "index" in x.attrib}
        for x in core:
            if x.tag.split("}")[-1]=="id":fields.setdefault(int(x.attrib["index"]),"taxonID")
        sep=core.attrib.get("fieldsTerminatedBy","\t").replace("\\t","\t")
        skip=int(core.attrib.get("ignoreHeaderLines","0"))
        with z.open(loc) as b,io.TextIOWrapper(b,encoding="utf-8-sig",newline="") as f:
            rr=csv.reader(f,delimiter=sep)
            for _ in range(skip):next(rr)
            allrows=[{k:row[i] if i<len(row) else "" for i,k in fields.items()} for row in rr]
        ranks=Counter(r.get("taxonRank","").lower() for r in allrows)
        if len(allrows)<20000 or not ranks.get("species"):raise ValueError("unexpected FNA schema or coverage")
        save("fna_reference_checklist.csv",allrows,sorted(set().union(*(r.keys() for r in allrows))))
        report["sources"]["FNA"]={"status":"success","url":FNA,"archive_sha256":hashlib.sha256(raw).hexdigest(),"archive_bytes":len(raw),"records":len(allrows),"ranks":dict(ranks),"license":"https://creativecommons.org/licenses/by/4.0/","attribution":"Authors and Editors of Flora of North America North of Mexico; Biodiversity Data Journal, 2023; GBIF dataset 82144b54-3292-4c28-b842-1703a0ff8503. Source list retained for reconciliation, not added to WCVP count."}
except Exception as e:report["sources"]["FNA"]={"status":"hold","error":str(e)}
(OUT/"report.json").write_text(json.dumps(report,indent=2))
(OUT/"NOTICE.txt").write_text(ATTR+"\nFNA: Authors and Editors of Flora of North America North of Mexico; Biodiversity Data Journal, 2023; CC BY 4.0. Source-specific inventory only; no photos, recognition claims, or safety assessment. Unresolved species, cultivated-only taxa, bryophytes, fungi and lichens require additional inventory work. Counts from distinct authorities must not be added.\n")
print(json.dumps(report,indent=2))
