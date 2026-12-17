#!/usr/bin/env python3
"""Make a private debug comparison APK's model/catalog assets. Not a release-model installer."""
import argparse, hashlib, json, pathlib, re, shutil, sqlite3, sys, tempfile, urllib.request
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from evaluate_iris9 import download as download_iris, REVISION as IRIS_REV, MODEL_SHA as IRIS_SHA
from stage_real_photo_path import ROUTER_REV, ROUTER_SHA, get
IRIS_SOURCE=f"https://huggingface.co/brunopaiva15/iris/tree/{IRIS_REV}"
ROUTER_SOURCE=f"https://huggingface.co/kindwise/router.tiny/tree/{ROUTER_REV}"
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def prepare(db_dir, research_dir):
    db=db_dir/"plant_recon_content.db"
    if not db.is_file():raise ValueError("build catalog preview first")
    if research_dir.exists():raise ValueError("research assets must be built in a clean directory")
    research_dir.mkdir(parents=True)
    with tempfile.TemporaryDirectory() as tmp:
        work=pathlib.Path(tmp);download_iris(work)
        ids=(work/"labels.txt").read_text().split()
        meta=json.loads((work/"model.json").read_text())
        names=[meta["species"][k] for k in ids]
        if len(names)!=1569 or len(set(names))!=1569 or any(not isinstance(n,str) or "\t" in n or "\n" in n for n in names):raise ValueError("unexpected Iris label map")
        shutil.copyfile(work/"plants.tflite",research_dir/"species.tflite")
        shutil.copyfile(work/"README.md",research_dir/"iris-model-card.md")
    router_base=f"https://huggingface.co/kindwise/router.tiny/resolve/{ROUTER_REV}/"
    router=get(router_base+"model.optimized.tflite",16_000_000)
    if hashlib.sha256(router).hexdigest()!=ROUTER_SHA:raise ValueError("router hash mismatch")
    if get(router_base+"classes.txt",1024).decode().split()!=["crop","human","insect","mushroom","plant","unhealthy_plant"]:raise ValueError("router classes changed")
    (research_dir/"router.tflite").write_bytes(router)
    (research_dir/"router-model-card.md").write_bytes(get(router_base+"README.md",200_000))
    (research_dir/"Apache-2.0.txt").write_bytes(get("https://www.apache.org/licenses/LICENSE-2.0.txt",100_000))
    notice=("PRIVATE RESEARCH PREVIEW — NOT VALIDATED FOR IDENTIFICATION OR SAFETY\n"
       "Unmodified Iris 9 model by brunopaiva15; publisher model license CC BY 4.0.\n"
       f"Source: {IRIS_SOURCE}\nLicense: https://creativecommons.org/licenses/by/4.0/\n"
       "Unmodified router.tiny by Kindwise; publisher model license Apache 2.0.\n"
       f"Source: {ROUTER_SOURCE}\nLicense copy included.\n"
       "The candidate models' training provenance, taxonomic mapping, commercial redistribution and accuracy still require review. "
       "This package is for internal research, not public release or food, medical or toxicity decisions. "
       "Neither model has been endorsed by Genesis as a validated identifier.\n")
    (research_dir/"NOTICE.txt").write_text(notice,encoding="utf-8")
    con=sqlite3.connect(db);con.execute("PRAGMA foreign_keys=ON")
    existing={r[0]:r[1] for r in con.execute("SELECT scientific_name,taxon_id FROM taxon WHERE rank='species'")}
    name_id=con.execute("SELECT COALESCE(MAX(name_id),0) FROM taxon_name").fetchone()[0]
    source="iris9_research_labels"
    con.execute("INSERT INTO source VALUES (?,?,?,?,?,?,?)",(source,"Iris 9 label catalog","brunopaiva15",IRIS_SOURCE,
        "Model card: CC BY 4.0; provenance under review","Unverified scientific-name labels; no descriptions or images copied","2026-12-15"))
    mappings=[];added=0
    for i,name in enumerate(names):
        tid=existing.get(name)
        # Only exact existing species or strict binomial model labels. No guessed synonyms,
        # native distribution, safety, morphology or recognition_supported flag.
        if tid is None and re.fullmatch(r"[A-Z][A-Za-z.-]+ [a-z][A-Za-z.-]+",name):
            tid="iris_"+hashlib.sha256(name.encode()).hexdigest()[:24]
            con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",(tid,name,None,"species","plantae",None,None,"encyclopedia_only","draft_unsourced"))
            name_id+=1
            con.execute("INSERT INTO taxon_name VALUES (?,?,?,?)",(name_id,tid,name,"accepted"))
            con.execute("INSERT INTO name_fts(docid,name) VALUES (?,?)",(name_id,name))
            con.execute("INSERT INTO profile_text VALUES (?,?,?,?)",(tid,"summary","Experimental model label. Taxonomy, description, distribution and safety have not been independently verified.",source))
            con.execute("INSERT INTO safety VALUES (?,?,?)",(tid,"not_assessed","draft_unsourced"))
            existing[name]=tid;added+=1
        mappings.append(f"{i}\t{name}\t"+("taxon:"+tid if tid else "unsupported"))
    mapped=sum(x.split("\t")[-1].startswith("taxon:") for x in mappings)
    if mapped<1000:raise ValueError("insufficient exact model-label mappings")
    labels=research_dir/"labels.tsv";labels.write_text("#plant-recon-labelmap format=1 version=iris9-research-only\n"+"\n".join(mappings)+"\n",encoding="utf-8")
    version="0.1.0-research-preview-"+digest(labels)[:12]
    con.execute("UPDATE meta SET value=? WHERE key='data_version'",(version,))
    con.execute("UPDATE meta SET value=value||? WHERE key='built_from'",("; Iris label mapping sha256="+digest(labels),))
    if con.execute("PRAGMA foreign_key_check").fetchall():raise ValueError("invalid catalog foreign keys")
    if con.execute("SELECT COUNT(*) FROM taxon WHERE taxon_id LIKE 'iris_%' AND coverage!='encyclopedia_only'").fetchone()[0]:raise ValueError("unsafe recognition flag")
    con.commit();con.execute("VACUUM")
    if con.execute("PRAGMA integrity_check").fetchone()[0]!="ok":raise ValueError("invalid catalog")
    count=con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0];con.close()
    (db_dir/"db.properties").write_text(f"db.file={db.name}\ndb.schemaVersion=1\ndb.dataVersion={version}\ndb.sha256={digest(db)}\n")
    (research_dir/"research.properties").write_text(f"purpose=private-research-only\ndataVersion={version}\nlabels.sha256={digest(labels)}\n")
    report={"catalog_species":count,"model_label_records_added":added,"model_output_labels":len(names),"mapped_comparison_labels":mapped,
        "species_model_bytes":(research_dir/"species.tflite").stat().st_size,"router_model_bytes":(research_dir/"router.tflite").stat().st_size,
        "database_bytes":db.stat().st_size,"shipping_allowed":False,"recognition_supported_added":0,"research_only":True}
    (research_dir.parent/"research-preview-report.json").write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
def main():
    p=argparse.ArgumentParser();p.add_argument("--db",type=pathlib.Path,required=True);p.add_argument("--research",type=pathlib.Path,required=True);a=p.parse_args();prepare(a.db,a.research)
if __name__=="__main__":main()
