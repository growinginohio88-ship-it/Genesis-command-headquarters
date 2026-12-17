#!/usr/bin/env python3
"""Build a debug-only offline catalog DB from a captured candidate CSV.
Keep sample entries intact; imported names are community taxonomy candidates, never recognition or safety claims."""
import argparse,csv,hashlib,json,pathlib,re,shutil,sqlite3
GROUPS={"grasses":("plantae","grass"),"ferns":("plantae","fern"),"liverworts":("plantae",None),
        "lichens":("fungi","lichen"),"conifers":("plantae",None),"mosses":("plantae","moss"),
        "flowering_plants":("plantae",None),"fungi_other":("fungi",None),"fungi_lichens":("fungi",None)}
def build(base,catalog,out):
    out.mkdir(parents=True,exist_ok=True)
    db=out/"plant_recon_content.db"
    if base.resolve()==db.resolve(): raise ValueError("preview must not overwrite original database")
    shutil.copyfile(base,db)
    con=sqlite3.connect(db);con.execute("PRAGMA foreign_keys=ON")
    count=0;skipped=0
    existing={r[0].casefold() for r in con.execute("SELECT scientific_name FROM taxon")}
    name_id=con.execute("SELECT COALESCE(MAX(name_id),0) FROM taxon_name").fetchone()[0]
    def add_name(tid,name,kind):
        nonlocal name_id
        name_id+=1
        con.execute("INSERT INTO taxon_name VALUES (?,?,?,?)",(name_id,tid,name,kind))
        con.execute("INSERT INTO name_fts(docid,name) VALUES (?,?)",(name_id,name))
    with catalog.open(newline="",encoding="utf-8") as f:
        for row in csv.DictReader(f):
            sci=row["scientific_name"].strip();common=row["common_name"].strip() or None
            ext=int(row["external_taxon_id"]);group=row["group"]
            if group not in GROUPS or ext<=0 or not re.fullmatch(r"[A-Z][A-Za-z.-]+ [a-z][A-Za-z.-]+",sci): skipped+=1;continue
            if sci.casefold() in existing: skipped+=1;continue
            if row["source"]!=f"https://www.inaturalist.org/taxa/{ext}": raise ValueError("invalid source")
            if row["recognition_status"]!="not_trained": raise ValueError("candidate status changed")
            tid=f"inat_{ext}";source=f"inat_taxon_{ext}";kingdom,category=GROUPS[group]
            if con.execute("SELECT 1 FROM taxon WHERE taxon_id=?",(tid,)).fetchone(): skipped+=1;continue
            con.execute("INSERT INTO source VALUES (?,?,?,?,?,?,?)",(source,sci+" taxonomy record","iNaturalist",row["source"],
                "Taxonomic names and identifiers (facts only)","Candidate taxon names; no copied descriptions or imagery","2026-12-15"))
            con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",(tid,sci,None,"species",kingdom,None,common,"encyclopedia_only","draft_unsourced"))
            add_name(tid,sci,"accepted")
            if common: add_name(tid,common,"common")
            if category: con.execute("INSERT INTO taxon_category VALUES (?,?)",(tid,category))
            con.execute("INSERT INTO profile_text VALUES (?,?,?,?)",(tid,"summary",
                "Catalog candidate. Name and broad group only; identification features, distribution, care and safety are not yet verified.",source))
            con.execute("INSERT INTO safety VALUES (?,?,?)",(tid,"not_assessed","draft_unsourced"))
            existing.add(sci.casefold());count+=1
    if not count: raise ValueError("no new catalog entries")
    digest=hashlib.sha256(catalog.read_bytes()).hexdigest()
    version="0.1.0-catalog-preview-"+digest[:12]
    con.execute("UPDATE meta SET value=? WHERE key='data_version'",(version,))
    con.execute("UPDATE meta SET value=? WHERE key='built_from'",("sample DB + candidate CSV sha256="+digest,))
    if con.execute("PRAGMA foreign_key_check").fetchall(): raise ValueError("foreign key error")
    con.commit();con.execute("VACUUM")
    total=con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]
    if con.execute("SELECT COUNT(*) FROM taxon WHERE taxon_id LIKE 'inat_%' AND coverage!='encyclopedia_only'").fetchone()[0]: raise ValueError("unsupported flag violation")
    if con.execute("PRAGMA integrity_check").fetchone()[0]!="ok": raise ValueError("integrity error")
    con.close()
    sha=hashlib.sha256(db.read_bytes()).hexdigest()
    (out/"db.properties").write_text(f"db.file={db.name}\ndb.schemaVersion=1\ndb.dataVersion={version}\ndb.sha256={sha}\n")
    report={"added":count,"skipped":skipped,"species_total":total,"db_bytes":db.stat().st_size,"source_csv_sha256":digest,
        "recognition_supported_added":0,"safety_reviewed_added":0,"debug_preview_only":True}
    (out.parent/"catalog-preview-report.json").write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
    return report
def main():
    p=argparse.ArgumentParser();p.add_argument("--base",type=pathlib.Path,required=True);p.add_argument("--catalog",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args();build(a.base,a.catalog,a.out)
if __name__=="__main__":main()
