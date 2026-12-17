#!/usr/bin/env python3
"""R01: recheck actual frozen photo/observation metadata and preserve per-record evidence.
The platform's documented license mapping is not an independent copyright warranty.
No training approvals or safety claims are created."""
import argparse,csv,datetime,hashlib,json,pathlib,sys,time,urllib.parse
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
from gf002_stage_review import read_csv,write_csv,refresh,verify,LICENSES
POLICY="https://www.inaturalist.org/pages/search+urls"
HELP="https://help.inaturalist.org/en/support/solutions/articles/151000169918"
def check(row,ob):
    url,credit,license_url=verify(row,ob)
    if url!=row["photo_url"] or credit!=row["attribution"] or license_url!=row["license_url"]:
        raise ValueError("source URL, credit or license changed")
    photo=next(p for p in ob["photos"] if str(p["id"])==row["photo_id"])
    explicit=photo.get("license_url")
    if explicit and explicit.rstrip("/")!=license_url.rstrip("/"):
        raise ValueError("explicit license version conflicts with frozen record")
    if row["photo_source"]!="https://www.inaturalist.org/photos/"+row["photo_id"]:
        raise ValueError("photo source identity mismatch")
    if row["source"]!="https://www.inaturalist.org/observations/"+row["observation_id"]:
        raise ValueError("observation source identity mismatch")
    return {"source_license_code":photo["license_code"],"observation_license_code":ob["license_code"],
        "source_attribution":credit,"source_taxon_id":str(ob["taxon"]["id"]),
        "source_scientific_name":ob["taxon"]["name"],"source_license_url":explicit or license_url,
        "version_evidence":"explicit_photo_license_url" if explicit else "platform_documented_license_code_mapping",
        "license_policy_source":POLICY,"rights_status":"rechecked_eligible_metadata",
        "record_review":"pending"}
def select_rows(index, partition, expected_sha256=None):
    rows=read_csv(index)
    if partition=="locked_test":
        if not expected_sha256 or hashlib.sha256(index.read_bytes()).hexdigest()!=expected_sha256:
            raise ValueError("locked-test manifest hash mismatch")
        if not rows or any(r.get("split")!="test" for r in rows):
            raise ValueError("locked-test mode accepts only the frozen test partition")
        if len({r["sha256"] for r in rows})!=len(rows):
            raise ValueError("duplicate hashes in frozen test partition")
        return rows
    if partition!="research":
        raise ValueError("invalid partition")
    return [r for r in rows if r["split"] in ("train","calibration")]

def run(index,out,shard,shards,partition="research",expected_sha256=None):
    rows=select_rows(index,partition,expected_sha256)[shard::shards]
    out.mkdir(parents=True,exist_ok=False)
    result=[];stamp=datetime.datetime.now(datetime.timezone.utc).isoformat()
    for start in range(0,len(rows),10):
        batch=rows[start:start+10];inat=[r["observation_id"] for r in batch if r["observation_id"].isdigit()]
        current={};failure=""
        if inat:
            try:current=refresh(inat)
            except (ValueError,OSError,KeyError) as exc:failure=str(exc)
        for row in batch:
            e={k:row[k] for k in ("observation_id","photo_id","sha256","scientific_name","split","kind","source","photo_source","license","license_url","attribution")}
            e["checked_at"]=stamp
            try:
                if not row["observation_id"].isdigit():raise ValueError("requires separate Commons record-level review")
                if failure:raise ValueError("source request failed: "+failure)
                e.update(check(row,current.get(row["observation_id"],{})))
            except (ValueError,OSError,KeyError,StopIteration) as exc:
                e.update(rights_status="hold",record_review="pending",reason=str(exc))
            result.append(e)
        time.sleep(1.1)
    fields=sorted({k for r in result for k in r})
    write_csv(out/"rights_evidence.csv",result,fields)
    report={"input_index_sha256":hashlib.sha256(index.read_bytes()).hexdigest(),"shard":shard,"shards":shards,
        "records":len(result),"partition":partition,"statuses":dict(Counter(r["rights_status"] for r in result)),
        "version_evidence":dict(Counter(r.get("version_evidence","none") for r in result)),
        "approvals":0,"policy":POLICY,"limitations":"Source metadata and documented code mapping only, not legal certification. Explicit individual version discrepancies are held. Join with actual returned visual decisions, canonical crosswalk, image hashes, and specimen review before training."}
    (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("index",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True)
    p.add_argument("--shard",type=int,required=True);p.add_argument("--shards",type=int,default=4)
    p.add_argument("--partition",choices=("research","locked_test"),default="research")
    p.add_argument("--expected-sha256",help="Required exact manifest hash for locked-test mode")
    a=p.parse_args()
    if not 0<=a.shard<a.shards<=8:p.error("invalid shard")
    if a.partition=="locked_test" and not a.expected_sha256:p.error("locked-test manifest hash required")
    run(a.index,a.out,a.shard,a.shards,a.partition,a.expected_sha256)
