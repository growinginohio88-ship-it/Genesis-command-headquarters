#!/usr/bin/env python3
"""Verify real GF-002 catalog artifact against the original source DB and golden queries."""
import argparse,hashlib,json,pathlib,sqlite3,sys,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"tools"))
sys.path.insert(0,str(ROOT/"data"/"tests"))
sys.path.insert(0,str(ROOT/"data"))
from test_sample_db import golden_cases
from build_sample_db import logical_dump
from build_catalog_preview import build
def check(base,preview,catalog,out):
    a=sqlite3.connect(base);b=sqlite3.connect(preview)
    def q(db,sql,args=()):return db.execute(sql,args).fetchall()
    for db in (a,b):
        assert q(db,"PRAGMA integrity_check")==[("ok",)]
        assert not q(db,"PRAGMA foreign_key_check")
        assert q(db,"SELECT value FROM meta WHERE key='schema_version'")==[("1",)]
    for table in ("hazard","hazard_route","hazard_affected","lookalike","disease_association"):
        assert set(q(a,"SELECT * FROM "+table))==set(q(b,"SELECT * FROM "+table)),table
    assert set(q(a,"SELECT * FROM safety"))<=set(q(b,"SELECT * FROM safety"))
    assert not q(b,"SELECT taxon_id FROM taxon WHERE coverage='recognition_supported'")
    assert not q(b,"SELECT taxon_id FROM safety WHERE taxon_id LIKE 'inat_%' AND hazard_status!='not_assessed'")
    count=q(b,"SELECT COUNT(*) FROM taxon WHERE rank='species'")[0][0]
    assert count>1000
    cases=golden_cases()
    for c in cases:
        args=c["args"].split("\t") if c.get("args") else []
        got={r[0] for r in q(b,c["sql"],args)};want=set(filter(None,c.get("expect","").split(",")))
        assert want<=got,c["id"]
        # Candidate records have no new safety or trait claims, so compound queries cannot change.
        if "hazard" in c["sql"] or "habitat" in c["sql"] or "trait" in c["sql"]:assert got==want,c["id"]
    for name in ("sugar maple","poison hemlock","Polystichum","Cladonia","Sphagnum"):
        fts=" ".join(x+"*" for x in name.lower().split())
        assert q(b,"SELECT n.taxon_id FROM name_fts JOIN taxon_name n ON n.name_id=name_fts.docid WHERE name_fts MATCH ?",(fts,)),name
    with tempfile.TemporaryDirectory() as tmp:
        rebuilt=pathlib.Path(tmp)/"db";build(base,catalog,rebuilt)
        assert logical_dump(str(preview))==logical_dump(str(rebuilt/"plant_recon_content.db"))
    a.close();b.close()
    report={"species":count,"db_bytes":preview.stat().st_size,"sha256":hashlib.sha256(preview.read_bytes()).hexdigest(),
        "golden_queries":len(cases),"fts_checks":5,"integrity":"pass","foreign_keys":"pass","safety_preserved":True,
        "new_safety_claims":0,"recognition_supported":0,"deterministic_logical_rebuild":True,"preview_only":True}
    out.write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser()
    for k in ("base","preview","catalog","out"):p.add_argument("--"+k,type=pathlib.Path,required=True)
    a=p.parse_args();check(a.base,a.preview,a.catalog,a.out)
