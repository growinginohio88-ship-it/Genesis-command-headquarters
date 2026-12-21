#!/usr/bin/env python3
"""Organism-gate data (PR-NA-04): licensed photos that are NOT plants.

Searches Wikimedia Commons files for everyday subjects and keeps only files that
pass the same per-file licence check as plant photos (pr_na02_commons_intake.check:
own work or reviewed Flickr with CC0 / CC BY 4.0 / CC BY 2.0, or credited US
federal public domain; iNaturalist provenance rejected). Files whose title or
categories mention plants, fungi or people are dropped, so the non-target class
is not polluted with plants and we avoid portraits. Output rows use the label
'gate:non_target' and go to pr_na02_verify_originals.py like any candidate.
"""
import argparse, json, re, time
from pathlib import Path
import pr_na02_commons_intake as ci

TERMS=["bicycle","car","truck","train","bus","motorcycle","chair","table","sofa","lamp","cup","bottle","shoe","backpack",
       "keyboard","laptop","mobile phone","book","toy","ball","clock","kitchen","bathroom","bedroom","house facade","brick wall",
       "concrete","asphalt road","sidewalk","fence","bridge","rock","stone","pebbles","sand","beach","snow","ice","lake water",
       "clouds","sky","soil","dog","cat","horse","cow","sheep","bird","duck","insect","beetle","butterfly","spider","fish",
       "frog","lizard","snake","squirrel","tools","hammer","textile","carpet","paper","plastic","metal","glass","door","window",
       "staircase","parking lot","street","playground","office","shop interior","tractor","boat","airplane","computer mouse"]
PLANTISH=re.compile(r"plant|flower|flora|tree|forest|garden|leaf|leaves|grass|moss|fung|mushroom|lichen|botan|vegetab|fruit|herb|shrub|meadow|seed|weed|cactus|algae|bouquet|wood|park\b|crop|farm field|vineyard|orchard",re.I)
PEOPLE=re.compile(r"people|portrait|\bmen\b|women|\bman\b|woman|child|girl|boy|person|selfie|nude|naked|crowd|wedding|actor|actress|player|politician|face",re.I)

def search(term,ua,limit,keep):
    params={"action":"query","format":"json","generator":"search","gsrsearch":f"{term} filetype:bitmap","gsrnamespace":6,"gsrlimit":50,
            "prop":"imageinfo|categories","cllimit":"max","iiprop":"url|mime|size|sha1|extmetadata","maxlag":5}
    examined=kept=0
    while examined<limit and kept<keep:
        for attempt in range(6):
            try: res=ci.query(params,ua); break
            except RuntimeError as e:
                if "too-busy" not in str(e) and "maxlag" not in str(e) or attempt==5: raise
                time.sleep(20*(attempt+1))
        for page in res.get("query",{}).get("pages",{}).values():
            examined+=1
            text=page.get("title","")+" "+" ".join(c.get("title","") for c in page.get("categories",[]))
            if PLANTISH.search(text) or PEOPLE.search(text): continue
            c=ci.check(page,"gate:non_target")
            if c:
                c["gate_query"]=term; kept+=1; yield c
                if kept>=keep: return
        if "continue" not in res: return
        params.update(res["continue"]); time.sleep(1)

ROOTS=["Quality images of objects","Quality images of vehicles","Quality images of transport","Quality images of buildings","Quality images of tools",
       "Quality images of animals","Quality images of birds","Quality images of mammals","Quality images of insects","Quality images of arthropods",
       "Quality images of fish","Quality images of reptiles","Quality images of amphibians"]

def qcall(params,ua):
    for attempt in range(6):
        try: return ci.query(params,ua)
        except Exception as e:
            if attempt==5: raise
            time.sleep(15*(attempt+1))

def walk(root,ua,depth):
    """Categories under root (breadth first), skipping plant / people subcategories. No search service used."""
    seen={root}; frontier=[root]; out=[root]
    for _ in range(depth):
        nxt=[]
        for cat in frontier:
            params={"action":"query","format":"json","list":"categorymembers","cmtitle":"Category:"+cat,"cmtype":"subcat","cmlimit":500,"maxlag":5}
            for m in qcall(params,ua).get("query",{}).get("categorymembers",[]):
                name=m["title"].split(":",1)[1]
                if name in seen or PLANTISH.search(name) or PEOPLE.search(name): continue
                seen.add(name); nxt.append(name); out.append(name)
            time.sleep(1)
        frontier=nxt
    return out

def from_category(cat,ua,keep):
    params={"action":"query","format":"json","generator":"categorymembers","gcmtitle":"Category:"+cat,"gcmtype":"file","gcmlimit":50,
            "prop":"imageinfo|categories","cllimit":"max","iiprop":"url|mime|size|sha1|extmetadata","maxlag":5}
    kept=0
    while kept<keep:
        res=qcall(params,ua)
        for page in res.get("query",{}).get("pages",{}).values():
            text=page.get("title","")+" "+" ".join(c.get("title","") for c in page.get("categories",[]))
            if PLANTISH.search(text) or PEOPLE.search(text): continue
            c=ci.check(page,"gate:non_target")
            if c:
                c["gate_query"]="category:"+cat; kept+=1; yield c
                if kept>=keep: return
        if "continue" not in res: return
        params.update(res["continue"]); time.sleep(1)

def main_categories(a):
    seen=set(); n=0
    with a.output.open("x",encoding="utf-8") as out:
        for root in ROOTS:
            k=0
            for cat in walk(root,a.user_agent,a.depth):
                if k>=a.keep_per_root: break
                try:
                    for c in from_category(cat,a.user_agent,min(a.keep_per_category,a.keep_per_root-k)):
                        if c["photo_id"] in seen or c["provider_sha1"] in seen: continue
                        seen.update((c["photo_id"],c["provider_sha1"])); out.write(json.dumps(c,ensure_ascii=False)+"\n"); k+=1
                except Exception as e: print(f"{cat}: error {e}",flush=True)
            n+=k; print(f"{root}: {k}",flush=True)
    print(json.dumps({"non_target_candidates":n}))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output",type=Path,required=True); p.add_argument("--user-agent",required=True)
    p.add_argument("--examine-per-term",type=int,default=150); p.add_argument("--keep-per-term",type=int,default=30)
    p.add_argument("--categories",action="store_true",help="browse Quality images categories instead of search")
    p.add_argument("--depth",type=int,default=2); p.add_argument("--keep-per-root",type=int,default=250); p.add_argument("--keep-per-category",type=int,default=25)
    a=p.parse_args()
    if a.categories: return main_categories(a)
    seen=set(); n=0
    with a.output.open("x",encoding="utf-8") as out:
        for t in TERMS:
            k=0
            try:
                for c in search(t,a.user_agent,a.examine_per_term,a.keep_per_term):
                    if c["photo_id"] in seen or c["provider_sha1"] in seen: continue
                    seen.update((c["photo_id"],c["provider_sha1"])); out.write(json.dumps(c,ensure_ascii=False)+"\n"); k+=1
            except Exception as e: print(f"{t}: error {e}",flush=True)
            n+=k; print(f"{t}: {k}",flush=True); time.sleep(4)
    print(json.dumps({"non_target_candidates":n}))
if __name__=="__main__": main()