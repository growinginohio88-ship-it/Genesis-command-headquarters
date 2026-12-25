"""Stage the pinned recognition manifest taxonomy and sourced safety overlay on a CI-only DB copy.
No fuzzy matches, no reviewed status promotions, no changes to the release catalog."""
import hashlib, json, sqlite3, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"data"))
from apply_catalog_hazards import apply_hazards
import open_names  # noqa: E402

def integrate(db, classes, labels_path, report_path):
    names=open_names.load()
    con=sqlite3.connect(db)
    con.execute("PRAGMA foreign_keys=ON")
    before=con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]
    index={}
    used=set()
    for tid,name,rank,kingdom in con.execute("SELECT taxon_id,scientific_name,rank,kingdom FROM taxon"):
        index.setdefault((name,rank,kingdom),[]).append(tid)
        used.add(tid)
    source="joint_research_manifest_taxonomy"
    con.execute("INSERT OR IGNORE INTO source VALUES (?,?,?,?,?,?,?)",
        (source,"Pinned iNaturalist training manifest taxonomy","iNaturalist Open Data","https://registry.opendata.aws/inaturalist-open-data/","Taxonomy facts; rights review pending","Research-only exact class identity and taxonomy","2026-12-23"))
    stats={"new_species":0,"new_higher_taxa":0,"exact_mapped":0,"ambiguous":[], "unsupported":[]}
    def ensure(name,rank,kingdom,parent=None,common=None):
        if not name: return None
        key=(name,rank,kingdom)
        hits=index.get(key,[])
        if len(hits)==1: return hits[0]
        if len(hits)>1: return None
        tid="prj_"+hashlib.sha256(("\0".join(key)).encode()).hexdigest()[:32]
        assert tid not in used
        con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",
            (tid,name,None,rank,kingdom,parent,common,"encyclopedia_only","source_cited_unreviewed"))
        con.execute("INSERT INTO taxon_name(taxon_id,name,kind) VALUES (?,?,?)",(tid,name,"accepted"))
        if common: con.execute("INSERT INTO taxon_name(taxon_id,name,kind) VALUES (?,?,?)",(tid,common,"common"))
        if rank=="species":
            stats["new_species"]+=1
            # The existing encyclopedia schema does not support an observation-only status.
            # A training observation does not establish native/introduced/invasive/cultivated.
            # Leave distribution unknown rather than inventing a geographic status.
            con.execute("INSERT INTO profile_text VALUES (?,?,?,?)",(tid,"summary","Research catalog entry from the training taxonomy. Identity and safety information have not been independently reviewed.",source))
        else: stats["new_higher_taxa"]+=1
        index[key]=[tid];used.add(tid)
        return tid
    by_index={int(c["class_index"]):c for c in classes}
    rewritten=[]
    for line in labels_path.read_text().splitlines()[1:]:
        if not line or line.startswith("#"): continue
        i,name,target=line.split("\t"); assert int(i)==len(rewritten)
        if target.startswith("taxon:"):
            c=by_index[int(i)]
            assert c["name"]==name
            k=c["kingdom"].lower()
            assert k in ("fungi","plantae","plants"),k
            k="fungi" if k=="fungi" else "plantae"
            key=(name,"species",k)
            hits=index.get(key,[])
            if len(hits)>1:
                stats["ambiguous"].append(name);tid=None
            elif len(hits)==1:
                tid=hits[0];stats["exact_mapped"]+=1
            else:
                fam=ensure(c.get("family"),"family",k)
                gen=ensure(c.get("genus"),"genus",k,fam)
                tid=ensure(name,"species",k,gen,names.get(name))
            if tid is None:
                target="unsupported";stats["unsupported"].append(name)
            else: target="taxon:"+tid
        rewritten.append("\t".join((i,name,target)))
    # Registry warnings remain explicitly unreviewed. No absence-of-hazard claims.
    overlay=apply_hazards(con)
    con.execute("UPDATE meta SET value=value||'+joint-research-013' WHERE key='data_version'")
    con.execute("UPDATE meta SET value=value||'; exact pinned class manifest taxonomy, research hazard overlay' WHERE key='built_from'")
    con.execute("INSERT INTO name_fts(name_fts) VALUES('rebuild')")
    assert con.execute("SELECT COUNT(*) FROM name_fts").fetchone()[0] == con.execute("SELECT COUNT(*) FROM taxon_name").fetchone()[0]
    assert not con.execute("PRAGMA foreign_key_check").fetchall()
    assert con.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    after=con.execute("SELECT COUNT(*) FROM taxon WHERE rank='species'").fetchone()[0]
    assert after==before+stats["new_species"] and before>=61506
    con.commit();con.close()
    stats.update(original_species=before,staged_species=after,overlay=overlay,research_only=True,shipping_allowed=False)
    report_path.write_text(json.dumps(stats,indent=2))
    assert len(stats["unsupported"])*10<len(rewritten)
    return rewritten,stats
