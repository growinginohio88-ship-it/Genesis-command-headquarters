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
        res=ci.query(params,ua)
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

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output",type=Path,required=True); p.add_argument("--user-agent",required=True)
    p.add_argument("--examine-per-term",type=int,default=150); p.add_argument("--keep-per-term",type=int,default=30)
    a=p.parse_args(); seen=set(); n=0
    with a.output.open("x",encoding="utf-8") as out:
        for t in TERMS:
            k=0
            try:
                for c in search(t,a.user_agent,a.examine_per_term,a.keep_per_term):
                    if c["photo_id"] in seen or c["provider_sha1"] in seen: continue
                    seen.update((c["photo_id"],c["provider_sha1"])); out.write(json.dumps(c,ensure_ascii=False)+"\n"); k+=1
            except Exception as e: print(f"{t}: error {e}",flush=True)
            n+=k; print(f"{t}: {k}",flush=True)
    print(json.dumps({"non_target_candidates":n}))
if __name__=="__main__": main()