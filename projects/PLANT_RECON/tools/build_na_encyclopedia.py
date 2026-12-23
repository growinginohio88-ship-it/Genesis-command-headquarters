#!/usr/bin/env python3
"""PR-NA-03: offline North American encyclopedia (content DB schema v1).

Starts from the hand-sourced sample profiles (data/sample, kept exactly; they hold
the curated sample safety/hazard data) and adds every accepted North American vascular
species from the PR-NA-01 inventory. Every generated fact is taken from a cited
source; nothing is invented:
  wcvp  Kew WCVP (CC BY 3.0): names, synonyms, family, genus, NA native/introduced
        status and regions, Kew life-form words -> category/trait.
  usda  USDA NRCS PLANTS checklist (US Government, public domain): common names.
Summaries are fixed sentence templates filled only with those facts.
Sourced hazard warnings are overlaid only on exact catalog taxa; absence means NOT ASSESSED, never "safe".
"""
import argparse, collections, csv, hashlib, io, json, os, re, sqlite3, sys, zipfile
from datetime import date
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/"data")); import build_sample_db as sample
sys.path.insert(0,str(HERE)); from optimize_catalog_db import optimize_database
from apply_catalog_hazards import apply_hazards, REGISTRY

REGION={"70":"the far north (Alaska, northern Canada and Greenland)","71":"western Canada","72":"eastern Canada","73":"the northwestern US",
        "74":"the north-central US","75":"the northeastern US","76":"the southwestern US","77":"the south-central US","78":"the southeastern US",
        "79":"Mexico","80":"Central America","81":"the Caribbean"}
FORM={"tree":"tree","shrub":"shrub","subshrub":"small woody plant","perennial":"plant that lives for many years","annual":"plant that lives for one year",
      "biennial":"plant that lives for two years","climber":"climbing plant","liana":"woody climbing vine","epiphyte":"plant that grows on other plants (usually trees)",
      "geophyte":"plant that grows back each year from an underground bulb, tuber or root","succulent":"succulent (water-storing) plant","bamboo":"bamboo",
      "helophyte":"plant of marshes and wet ground","hydroperennial":"water plant","hydroannual":"water plant","hydrogeophyte":"water plant","hydrosubshrub":"water plant",
      "holoparasitic":"parasitic plant (it feeds on other plants)","hemiparasitic":"partly parasitic plant","lithophyte":"plant that grows on rocks"}
def slug(s): return re.sub(r"[^a-z0-9]+","_",s.lower()).strip("_")
def binomial(s):
    t=s.replace("×","").split()
    return " ".join(t[:2]).lower() if len(t)>=2 and t[1][:1].islower() else None
def wcvp_extra(zpath):
    z=zipfile.ZipFile(zpath); n=[x for x in z.namelist() if x.endswith("wcvp_names.csv")][0]; out={}
    for r in csv.DictReader(io.TextIOWrapper(z.open(n),encoding="utf-8"),delimiter="|"):
        if r["taxon_status"]=="Accepted" and r["taxon_rank"]=="Species": out[r["plant_name_id"]]=(r["lifeform_description"].strip(),r["climate_description"].strip())
    return out
def usda_common(path):
    acc={}; syn={}
    with open(path,encoding="utf-8",errors="replace",newline="") as f:
        for r in csv.DictReader(f):
            name=r["Scientific Name with Author"]; b=binomial(name)
            if not b or re.search(r"\b(var\.|ssp\.|subsp\.|f\.)\s",name): continue
            if r["Synonym Symbol"]: syn.setdefault(b,r["Symbol"])
            elif r["Common Name"]: acc.setdefault(b,(r["Symbol"],r["Common Name"].strip()))
    return acc,syn
def categories(life,family):
    w=set(re.findall(r"[a-z]+",life)); c=set()
    if "tree" in w: c.add("tree")
    if "shrub" in w: c.add("shrub")
    if w&{"climber","liana","climbing"}: c.add("vine")
    if any(x.startswith("hydro") for x in w) or "helophyte" in w: c.add("aquatic")
    if family=="Poaceae": c.add("grass")
    return sorted(c)
SHORT={"tree":"a tree","shrub":"a shrub","subshrub":"a small woody plant","perennial":"a plant that lives for many years","annual":"a plant that lives for one year",
       "biennial":"a plant that lives for two years","climber":"a climbing plant","liana":"a woody vine","epiphyte":"a plant growing on other plants",
       "geophyte":"a plant with an underground bulb, tuber or root","succulent":"a succulent","bamboo":"a bamboo","helophyte":"a marsh plant",
       "hydroperennial":"a water plant","hydroannual":"a water plant","hydrogeophyte":"a water plant","hydrosubshrub":"a water plant",
       "holoparasitic":"a parasitic plant","hemiparasitic":"a partly parasitic plant","lithophyte":"a plant growing on rocks"}
CYCLE={frozenset({"annual","biennial"}):"plant that lives for one or two years",frozenset({"annual","perennial"}):"plant that lives for one year or longer",
       frozenset({"biennial","perennial"}):"plant that lives for two years or longer",frozenset({"annual","biennial","perennial"}):"plant that lives for one year or longer"}
def head(part):
    for word in reversed(part.split()):
        if word in FORM: return word
    return None
def form_phrase(life):
    """Every alternative Kew lists is kept ('shrub or tree' -> both); nothing is dropped."""
    heads=[]
    for part in life.split(" or "):
        h=head(part)
        if h is None: return "plant"
        if h not in heads: heads.append(h)
    if not heads: return "plant"
    if len(heads)==1: return FORM[heads[0]]
    if frozenset(heads) in CYCLE: return CYCLE[frozenset(heads)]
    return "plant that can grow as "+" or ".join(SHORT[h] for h in heads)
def summary(sci,family,life,areas,status):
    a=sorted({REGION[r] for r,_ in areas if r in REGION})+(["Hawaii"] if any(ar=="HAW" for _,ar in areas) else [])
    where=(", ".join(a[:-1])+" and "+a[-1]) if len(a)>1 else (a[0] if a else "North America")
    art="an" if form_phrase(life)[0] in "aeiou" else "a"
    s=f"{sci} is {art} {form_phrase(life)} in the {family} family. It grows wild in {where}. "
    s+={"native":"It is native there.","introduced":"It is not native there; it was brought in from somewhere else.",
        "mixed":"It is native to some of these places and was brought in to others."}[status]
    return s
def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--inventory",type=Path,required=True); p.add_argument("--wcvp-zip",type=Path,required=True)
    p.add_argument("--usda-list",type=Path,required=True); p.add_argument("--out",type=Path,required=True)
    p.add_argument("--synonyms",action="store_true",help="include ~338k synonyms (+~66 MB raw); off for the base app")
    p.add_argument("--climate",action="store_true",help="include WCVP climate words (+~7 MB raw)"); p.add_argument("--accessed",default=date.today().isoformat())
    p.add_argument("--hazards",action="store_true",help="apply the unreviewed hazard overlay; research only, not shipping approved")
    a=p.parse_args(); a.out.mkdir(parents=True,exist_ok=False)
    db_path,_=sample.build(str(a.out)); con=sqlite3.connect(db_path); con.execute("PRAGMA foreign_keys=ON")
    con.executemany("INSERT INTO source VALUES (?,?,?,?,?,?,?)",[
        ("wcvp","World Checklist of Vascular Plants (WCVP)","Royal Botanic Gardens, Kew","https://powo.science.kew.org/","CC BY 3.0 (attribution required)",
         "names, families, North American distribution and life-form words; summaries are fixed templates filled with these facts",a.accessed),
        ("usda_plants","The PLANTS Database","USDA, NRCS, National Plant Data Team, Greensboro, NC, USA","https://plants.usda.gov/","US Government work (public domain)",
         "English common names",a.accessed)])
    existing={r[0] for r in con.execute("SELECT taxon_id FROM taxon")}
    name_id=con.execute("SELECT coalesce(max(name_id),0) FROM taxon_name").fetchone()[0]
    def add_name(t,n,k):
        nonlocal name_id
        if con.execute("SELECT 1 FROM taxon_name WHERE taxon_id=? AND name=? AND kind=?",(t,n,k)).fetchone(): return
        name_id+=1; con.execute("INSERT INTO taxon_name VALUES (?,?,?,?)",(name_id,t,n,k)); con.execute("INSERT INTO name_fts(docid,name) VALUES (?,?)",(name_id,n))
    inv=list(csv.DictReader((a.inventory/"wcvp_vascular_inventory.csv").open(encoding="utf-8")))
    dist=collections.defaultdict(list)
    for r in csv.DictReader((a.inventory/"wcvp_distribution.csv").open(encoding="utf-8")): dist[r["plant_name_id"]].append((r["region_code"],r["area_code"],r["introduced"]))
    syn=collections.defaultdict(list)
    for r in csv.DictReader((a.inventory/"wcvp_synonyms.csv").open(encoding="utf-8")): syn[r["accepted_id"]].append(r["alias"])
    extra=wcvp_extra(a.wcvp_zip); acc,usyn=usda_common(a.usda_list); usda_by_symbol={v[0]:v[1] for v in acc.values()}
    stats=collections.Counter(); seen_ids={}
    for r in sorted(inv,key=lambda r:r["taxon_name"]):
        sci=r["taxon_name"]; tid=slug(sci); fam=r["family"]; gen=r["genus"]
        if tid in seen_ids: raise SystemExit(f"id collision {tid}: {sci} / {seen_ids[tid]}")
        seen_ids[tid]=sci
        for hid,hname,rank,parent in ((slug(fam),fam,"family",None),(slug(gen),gen,"genus",slug(fam))):
            if hid not in existing:
                con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",(hid,hname,None,rank,"plantae",parent,None,"encyclopedia_only","source_cited_unreviewed"))
                add_name(hid,hname,"accepted"); existing.add(hid); stats[rank+"_added"]+=1
        if tid in existing: stats["kept_hand_sourced_profile"]+=1; continue
        common=None; b=binomial(sci)
        if b in acc: common=acc[b][1]
        else:
            for s in syn[r["plant_name_id"]]:
                sb=binomial(s)
                if sb in acc: common=acc[sb][1]; break
                if sb in usyn and usyn[sb] in usda_by_symbol: common=usda_by_symbol[usyn[sb]]; break
        if common: common=common[0].upper()+common[1:]; stats["with_common_name"]+=1
        con.execute("INSERT INTO taxon VALUES (?,?,?,?,?,?,?,?,?)",(tid,sci,r["taxon_authors"] or None,"species","plantae",slug(gen),common,"encyclopedia_only","source_cited_unreviewed"))
        existing.add(tid); stats["species_added"]+=1
        add_name(tid,sci,"accepted")
        if common: add_name(tid,common,"common")
        if a.synonyms:
            for s in syn[r["plant_name_id"]]: add_name(tid,s,"synonym"); stats["synonyms"]+=1
        life,climate=extra.get(r["plant_name_id"],("",""))
        for c in categories(life,fam): con.execute("INSERT INTO taxon_category VALUES (?,?)",(tid,c)); stats["cat_"+c]+=1
        if life: con.execute("INSERT INTO trait VALUES (?,?,?,?)",(tid,"growth_habit",life,"wcvp")); stats["with_life_form"]+=1
        for lc in ("annual","biennial","perennial"):
            if re.search(r"\b"+lc+r"\b",life): con.execute("INSERT INTO trait VALUES (?,?,?,?)",(tid,"life_cycle",lc,"wcvp"))
        if climate and a.climate: con.execute("INSERT INTO trait VALUES (?,?,?,?)",(tid,"climate",climate,"wcvp"))
        areas=[(rg,ar) for rg,ar,_ in dist[r["plant_name_id"]]]; intro={i for *_,i in dist[r["plant_name_id"]]}
        status="introduced" if intro=={"1"} else "native" if intro=={"0"} else "mixed"
        con.execute("INSERT INTO distribution VALUES (?,?,?,?)",(tid,"NA","introduced" if status=="introduced" else "native","wcvp"))
        con.execute("INSERT INTO profile_text VALUES (?,?,?,?)",(tid,"summary",summary(sci,fam,life,areas,status),"wcvp")); stats["status_"+status]+=1
    safety_report = apply_hazards(con) if a.hazards else None
    con.execute("DELETE FROM meta WHERE key IN ('data_version','built_from','notes')")
    ver="2026.12.na-wcvp1-hazards1" if a.hazards else "2026.12.na-wcvp1"
    built=f"sample profiles + WCVP sha256={hashlib.sha256(a.wcvp_zip.read_bytes()).hexdigest()} + USDA PLANTS sha256={hashlib.sha256(a.usda_list.read_bytes()).hexdigest()}"
    if a.hazards: built += f" + hazard registry sha256={hashlib.sha256(REGISTRY.read_bytes()).hexdigest()}"
    notes=("Generated entries: source_cited_unreviewed; exact-match sourced hazards are unreviewed. Absence = not assessed. Hand-sourced sample profiles kept unchanged."
           if a.hazards else
           "Generated entries: source_cited_unreviewed; no safety assessment (absence = not assessed). Hand-sourced sample profiles kept unchanged.")
    con.executemany("INSERT INTO meta VALUES (?,?)",[("data_version",ver),("built_from",built),("notes",notes)])
    con.commit()
    fk=con.execute("PRAGMA foreign_key_check").fetchall()
    if fk: raise SystemExit(f"foreign key violations: {fk[:5]}")
    con.execute("INSERT INTO name_fts(name_fts) VALUES('optimize')"); con.commit(); con.execute("VACUUM"); con.close()
    optimized=a.out/"plant_recon_content.optimized.db"
    optimize_database(Path(db_path), optimized, page_size=8192)
    os.replace(optimized, db_path)
    digest=sample.sha256_file(db_path)
    (a.out/"db.properties").write_text(f"db.file={sample.DB_NAME}\ndb.schemaVersion={sample.SCHEMA_VERSION}\ndb.dataVersion={ver}\ndb.sha256={digest}\n",encoding="utf-8",newline="\n")
    stats["db_bytes"]=os.path.getsize(db_path); print(json.dumps(dict(sorted(stats.items())),indent=1))
    if safety_report is not None:
        (a.out/"hazard-overlay-report.json").write_text(json.dumps(safety_report, indent=2)+"\n", encoding="utf-8")
if __name__=="__main__": main()