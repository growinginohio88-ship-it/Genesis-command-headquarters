#!/usr/bin/env python3
"""PR-NA-02 local run: acquire, verify and stage photos into a private store
(e.g. a Google Drive for desktop folder). Nothing is approved for training.

Store layout (one folder per run, never overwritten):
  <store>/runs/<run_id>/
      gbif/originals/<sha256>.jpg      verified original bytes (fixity hash)
      commons/originals/<sha256>.jpg   verified original bytes (provider SHA-1 checked)
      */candidates.jsonl, */verified.jsonl, */stage3/   evidence and proposals
      RUN.json                         inputs, versions, counts
The store must be private. Do not share it or publish its contents.
"""
import argparse, datetime, json, platform, subprocess, sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
def step(args):
    print("+"," ".join(map(str,args)),flush=True)
    return subprocess.run([sys.executable,*map(str,args)],cwd=HERE).returncode
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--store",type=Path,required=True); p.add_argument("--roster",type=Path,required=True)
    p.add_argument("--allowlist",type=Path,default=HERE.parent/"data"/"pr_na02_gbif_dataset_allowlist.csv")
    p.add_argument("--gbif-limit",type=int,default=4000); p.add_argument("--commons-limit",type=int,default=1500)
    p.add_argument("--per-species",type=int,default=60)
    p.add_argument("--herbarium-allowlist",type=Path,help="optional: also collect herbarium specimen photos into a separate folder")
    p.add_argument("--herbarium-per-species",type=int,default=30)
    p.add_argument("--user-agent",default="GenesisPlantReconResearch/0.1 (https://github.com/growinginohio88-ship-it/Genesis-command-headquarters)")
    a=p.parse_args()
    run=a.store/"runs"/datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    (run/"gbif").mkdir(parents=True); (run/"commons").mkdir(parents=True)
    count=lambda f: sum(1 for _ in f.open(encoding="utf-8")) if f.exists() else 0
    rc={}
    rc["gbif_intake"]=step(["pr_na02_gbif_media_intake.py","--allowlist",a.allowlist,"--roster",a.roster,"--per-species-cap",150,"--output",run/"gbif"/"candidates.jsonl"])
    rc["gbif_verify"]=step(["pr_na02_verify_gbif.py","--candidates",run/"gbif"/"candidates.jsonl","--quarantine",run/"gbif"/"originals",
                            "--report",run/"gbif"/"verified.jsonl","--limit",a.gbif_limit,"--per-species",a.per_species,"--user-agent",a.user_agent])
    rc["gbif_stage3"]=step(["pr_na02_stage3.py","--candidates",run/"gbif"/"candidates.jsonl","--verified",run/"gbif"/"verified.jsonl","--out",run/"gbif"/"stage3"])
    rc["commons_intake"]=step(["pr_na02_commons_intake.py","--taxa",a.roster,"--output",run/"commons"/"candidates.jsonl","--max-files-per-taxon",200,"--user-agent",a.user_agent])
    rc["commons_verify"]=step(["pr_na02_verify_originals.py","--candidates",run/"commons"/"candidates.jsonl","--quarantine",run/"commons"/"originals",
                               "--report",run/"commons"/"verified.jsonl","--limit",a.commons_limit,"--user-agent",a.user_agent])
    rc["commons_stage3"]=step(["pr_na02_stage3.py","--candidates",run/"commons"/"candidates.jsonl","--verified",run/"commons"/"verified.jsonl","--out",run/"commons"/"stage3"])
    if a.herbarium_allowlist:
        (run/"herbarium").mkdir()
        rc["herbarium_intake"]=step(["pr_na02_gbif_media_intake.py","--allowlist",a.herbarium_allowlist,"--roster",a.roster,"--per-species-cap",60,"--output",run/"herbarium"/"candidates.jsonl"])
        rc["herbarium_verify"]=step(["pr_na02_verify_gbif.py","--candidates",run/"herbarium"/"candidates.jsonl","--quarantine",run/"herbarium"/"originals",
                                     "--report",run/"herbarium"/"verified.jsonl","--limit",a.gbif_limit,"--per-species",a.herbarium_per_species,"--user-agent",a.user_agent])
        rc["herbarium_stage3"]=step(["pr_na02_stage3.py","--candidates",run/"herbarium"/"candidates.jsonl","--verified",run/"herbarium"/"verified.jsonl","--out",run/"herbarium"/"stage3"])
    summary={"run":run.name,"python":platform.python_version(),"roster":str(a.roster),"allowlist":str(a.allowlist),"return_codes":rc,
             "candidates":{s:count(run/s/"candidates.jsonl") for s in ("gbif","commons","herbarium")},
             "verified_report_rows":{s:count(run/s/"verified.jsonl") for s in ("gbif","commons","herbarium")},
             "original_files":{s:len(list((run/s/"originals").glob("*"))) if (run/s/"originals").exists() else 0 for s in ("gbif","commons","herbarium")},
             "training_approved":0}
    for s in ("gbif","commons","herbarium"):
        c=run/s/"stage3"/"coverage.json"
        if c.exists():
            d=json.loads(c.read_text()); summary[s+"_stage3"]={k:d.get(k) for k in ("species_meeting_target","images_proposed","herbarium_images","images_quarantined","images_approved")}
    (run/"RUN.json").write_text(json.dumps(summary,indent=1)); print(json.dumps(summary,indent=1))
if __name__=="__main__": main()