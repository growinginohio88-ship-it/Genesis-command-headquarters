#!/usr/bin/env python3
"""Collect supplemental public CC0/CC-BY backyard evidence and extract exact APK features.
No raw photographs, exact locations, or personal observer IDs are retained.
Community identification and declared rights still need review; never ship these data directly.
"""
import argparse,collections,csv,hashlib,io,json,time,urllib.parse,urllib.request,zipfile
from pathlib import Path
import numpy as np
from PIL import Image
from ai_edge_litert.interpreter import Interpreter
from collect_dangerous_holdout import fetch_json,first_licensed_photo,observation_coords
from inat_manifest import in_na
from embed_shard import preprocess

MISSING_PRIORITY=("Trifolium repens","Digitaria sanguinalis","Digitaria ischaemum","Viola sororia",
 "Hedera helix","Hemerocallis fulva","Hydrangea macrophylla","Echinacea purpurea",
 "Buxus sempervirens","Syringa vulgaris","Solanum lycopersicum","Ocimum basilicum")
KNOWN_PRIORITY=("Taraxacum officinale","Plantago major","Plantago lanceolata","Glechoma hederacea",
 "Portulaca oleracea","Poa annua","Stellaria media","Trifolium pratense")
QUOTAS={"train":100,"val":50,"new_holdout":60}
# Regional ID-cursor sweeps reach beyond the same first/last national pages.
REGIONS=((24,-85,36,-65),(36,-85,50,-65),(24,-105,50,-85),
         (24,-125,50,-105),(50,-141,72,-50),(24,-170,72,-141))
HOSTS={"inaturalist-open-data.s3.amazonaws.com","static.inaturalist.org","inaturalist-open-data.s3.us-west-2.amazonaws.com"}
def one(root,name):
    hits=list(root.rglob(name));assert len(hits)==1,(name,hits);return hits[0]
def sha(data):return hashlib.sha256(data).hexdigest()
def read(p):
    with p.open(newline="",encoding="utf8") as f:return list(csv.DictReader(f))
def split_for_new(observer):
    b=int(sha(("backyard-supplement-v1:"+observer).encode())[:12],16)%10
    return "new_holdout" if b<3 else "val" if b<5 else "train"
def open_photo(photo):
    u=urllib.parse.urlsplit(photo.get("url") or "")
    if u.scheme!="https" or u.hostname not in HOSTS:return None
    if not u.path:return None
    # Only request the publicly licensed medium image, never a private upload.
    path=u.path.rsplit("/",1)[0]+"/medium."+u.path.rsplit(".",1)[-1].lower()
    if path.rsplit(".",1)[-1] not in ("jpg","jpeg","png"):return None
    url=urllib.parse.urlunsplit(("https",u.netloc,path,"",""))
    try:
        req=urllib.request.Request(url,headers={"User-Agent":"PlantRecon-research/1.0"})
        with urllib.request.urlopen(req,timeout=20) as f:
            final=urllib.parse.urlsplit(f.geturl())
            if final.scheme!="https" or final.hostname not in HOSTS:return None
            data=f.read(8_000_001)
        if not data or len(data)>8_000_000:return None
        return preprocess(data),sha(data)
    except Exception:return None

def main():
    p=argparse.ArgumentParser()
    for k in ("manifest","apk","previous","prior","out"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--pages",type=int,default=12);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    classes=read(one(a.manifest,"classes.csv"));by_name={c["name"]:c for c in classes}
    rows=read(one(a.manifest,"images.csv"));photos={r["photo_id"] for r in rows}
    original_observers={}
    for row in rows:assert row["observer_id"] and original_observers.setdefault(row["observer_id"],row["split"])==row["split"]
    previous=json.loads(one(a.previous,"everyday-specialist.json").read_text())
    assert previous["research_only"] and not previous["shipping_allowed"]
    missing={r["requested"] for r in previous["roster"] if r["status"] in ("missing_or_ambiguous","unmapped")}
    requested=[x for x in MISSING_PRIORITY if x in missing]+[x for x in KNOWN_PRIORITY if x in by_name]
    apk=one(a.apk,"app-debug.apk");apk_bytes=apk.read_bytes();assert len(apk_bytes)<=100000000
    with zipfile.ZipFile(io.BytesIO(apk_bytes)) as z:
        prefix="assets/research-genesis/"
        meta=json.loads(z.read(prefix+"joint_eval.json"))
        model=z.read(prefix+"species.tflite");gate=z.read(prefix+"gate.tflite")
    assert meta["research_only"] and not meta["shipping_allowed"]
    assert sha(model)==meta["selected_sha256"] and sha(gate)==meta["gate_sha256"]
    rt=Interpreter(model_content=model,num_threads=4);rt.allocate_tensors()
    gt=Interpreter(model_content=gate,num_threads=2);gt.allocate_tensors()
    def infer(runtime,x):
        inp=runtime.get_input_details()[0];out=runtime.get_output_details()[0]
        assert inp["dtype"]==np.float32 and out["dtype"]==np.float32
        runtime.set_tensor(inp["index"],(x.astype(np.float32)/255)[None])
        runtime.invoke();return runtime.get_tensor(out["index"])[0].copy()
    used_sha=set();used_normalized=set();used_obs=set();features=[];base_scores=[];gate_scores=[];records=[];summary=[]
    # Reuse successful PR-026C feature bytes, not the photographs or fitting.
    prior=json.loads(one(a.prior,"backyard-supplement.json").read_text())
    assert prior["research_only"] and not prior["shipping_allowed"]
    assert prior["source_apk_sha256"]==sha(apk_bytes) and prior["source_graph_sha256"]==meta["selected_sha256"]
    assert prior["gate_sha256"]==meta["gate_sha256"] and prior["guard_sha256"]==meta["guard_head_sha256"] and prior["labels_sha256"]==meta["labels_sha256"]
    original_by_key={sha(("backyard-observer-v1:"+k).encode()):v for k,v in original_observers.items()}
    prior_observers={}; prior_pairs=set()
    for sp in QUOTAS:
        rr=json.loads(one(a.prior,sp+"-attribution.json").read_text())
        with np.load(one(a.prior,sp+"-features.npz"),allow_pickle=False) as zz:
            x,pp,gp=zz["X"],zz["P"],zz["GP"]
            assert x.shape==(len(rr),768) and pp.shape==(len(rr),len(classes)+2) and gp.shape==(len(rr),4)
            assert np.isfinite(x).all() and np.isfinite(pp).all() and np.isfinite(gp).all()
            for i,r in enumerate(rr):
                key=r["observer_key"]; old=original_by_key.get(key)
                assert r["split"]==sp and r["declared_license"] in ("cc0","cc-by") and r["attribution"].strip()
                assert (old is None or old==sp) and (sp!="new_holdout" or old is None)
                assert prior_observers.setdefault(key,sp)==sp
                assert r["photo_id"] not in photos and r["image_sha256"] not in used_sha and r["normalized_sha256"] not in used_normalized
                pair=(r["name"],key);assert pair not in prior_pairs;prior_pairs.add(pair)
                photos.add(r["photo_id"]);used_sha.add(r["image_sha256"]);used_normalized.add(r["normalized_sha256"])
                features.append(x[i].copy());base_scores.append(pp[i].copy());gate_scores.append(gp[i].copy());records.append(r)
    assert len(records)==prior["collected"]
    retained=len(records)
    print("Retained original supplement feature rows",retained,flush=True)
    # New observers use one fixed split across the complete cohort; prior train/val observers
    # may contribute only to that same split, never to the prospective holdout.
    # Original test observers are entirely excluded.
    for name in requested:
        old_rows=[r for r in records if r["name"]==name]
        counts=collections.Counter(r["split"] for r in old_rows);before=counts.copy()
        attempted=collections.Counter();errors=[];seen_people={r["observer_key"] for r in old_rows};taxon_ids={r["taxon_id"] for r in old_rows}
        skipped=collections.Counter()
        # Regional first. Do not quietly substitute global data for US yards.
        for south,west,north,east in REGIONS:
            if all(counts[k]>=v for k,v in QUOTAS.items()):break
            cursor=None
            for page in range(1,a.pages+1):
                if all(counts[k]>=v for k,v in QUOTAS.items()):break
                query={"taxon_name":name,"quality_grade":"research","photo_license":"cc0,cc-by",
                    "photos":"true","per_page":200,"order_by":"id","order":"desc",
                    "swlat":south,"swlng":west,"nelat":north,"nelng":east}
                if cursor is not None:query["id_below"]=cursor
                if name in by_name:query["taxon_id"]=by_name[name]["taxon_id"]
                try:results=fetch_json(query).get("results") or []
                except Exception as e:errors.append(type(e).__name__);break
                if not results:break
                next_cursor=min(int(o["id"]) for o in results)
                if cursor is not None and next_cursor>=cursor:
                    errors.append("nonadvancing_id_cursor");break
                cursor=next_cursor
                for o in results:
                    tax=o.get("taxon") or {}
                    # Exact species only, including when the requested name is absent.
                    # Ambiguous names and subspecies are not silently rolled up here.
                    if tax.get("name")!=name or tax.get("rank")!="species" or o.get("quality_grade")!="research":continue
                    if not tax.get("id") or (name in by_name and str(tax["id"])!=str(by_name[name]["taxon_id"])):continue
                    taxon_ids.add(str(tax["id"]))
                    lat,lon=observation_coords(o)
                    if lat is None or lon is None or not in_na(lat,lon) or o.get("obscured"):continue
                    # Public coordinate used only for coarse continental US/Canada filter.
                    if not (24<=lat<=72 and -170<=lon<=-50):continue
                    user=str((o.get("user") or {}).get("id") or "");oid=str(o.get("id") or "")
                    key=sha(("backyard-observer-v1:"+user).encode())
                    if not user or not oid or key in seen_people or oid in used_obs:continue
                    old_split=original_observers.get(user)
                    if old_split=="test":skipped["original_test"]+=1;continue
                    sp=old_split if old_split in ("train","val") else split_for_new(user)
                    if key in prior_observers:assert prior_observers[key]==sp
                    if counts[sp]>=QUOTAS[sp]:skipped["quota_"+sp]+=1;continue
                    photo=first_licensed_photo(o)
                    if not photo:continue
                    pid=str(photo["id"]);credit=(photo.get("attribution") or "").strip()
                    if pid in photos or not credit:continue
                    attempted[sp]+=1
                    got=open_photo(photo)
                    if got is None:continue
                    image,digest=got;norm=sha(image.tobytes())
                    if digest in used_sha or norm in used_normalized:continue
                    full=infer(rt,image);g=infer(gt,image)
                    assert full.shape==(len(classes)+2+768,) and g.shape==(4,)
                    assert np.isfinite(full).all() and np.isfinite(g).all()
                    assert abs(float(full[:-768].sum())-1)<.002 and abs(float(g.sum())-1)<.002
                    # No raw image or exact coordinates in outputs. Attribution uses public photo credit.
                    features.append(full[-768:].astype(np.float16));base_scores.append(full[:-768].astype(np.float16));gate_scores.append(g.astype(np.float32))
                    records.append({"name":name,"taxon_id":str(tax["id"]),"split":sp,"photo_id":pid,
                        "observer_key":sha(("backyard-observer-v1:"+user).encode()),
                        "declared_license":str(photo["license_code"]).lower(),"attribution":credit,
                        "source_url":"https://www.inaturalist.org/photos/"+pid,"image_sha256":digest,"normalized_sha256":norm,
                        "original_observer":old_split is not None,"region":"north_america"})
                    seen_people.add(key);used_obs.add(oid);photos.add(pid);used_sha.add(digest);used_normalized.add(norm);counts[sp]+=1
                if len(results)<200:break
                time.sleep(1.1)
        item={"taxon":name,"existing_model_class":name in by_name,"matched_taxon_ids":sorted(taxon_ids),
              "collected":{k:counts[k] for k in QUOTAS},"additional":{k:counts[k]-before[k] for k in QUOTAS},"download_attempts":dict(attempted),"skipped":dict(skipped),"errors":errors,
              "meets_quota":all(counts[k]>=v for k,v in QUOTAS.items())}
        summary.append(item);print(json.dumps(item),flush=True)
    assert len(features)==len(records)
    assert all(r["split"]!="new_holdout" or not r["original_observer"] for r in records)
    observers={}
    for r in records:assert observers.setdefault(r["observer_key"],r["split"])==r["split"]
    result={"research_only":True,"shipping_allowed":False,"source_apk_sha256":sha(apk_bytes),
            "source_graph_sha256":meta["selected_sha256"],"gate_sha256":meta["gate_sha256"],
            "guard_sha256":meta["guard_head_sha256"],"labels_sha256":meta["labels_sha256"],
            "target_taxa":len(requested),"retained_prior":retained,"additional":len(records)-retained,"collection_method":"bounded regional ID-cursor expansion","collected":len(records),"by_split":dict(collections.Counter(r["split"] for r in records)),
            "taxa":summary,"limitations":["Public declared CC0/CC-BY and community identifications only; ownership, exact license version and botanical review required.",
            "Excludes original photo IDs, test observers, repeated observer per species, and duplicate downloaded/normalized bytes; original image near-duplicates not yet audited.",
            "New holdout reserved for later frozen evaluation; no new accuracy results, no trained candidate, and no claim of independent expert review.",
            "No raw photos or exact locations retained. A public source photo credit is retained for attribution."]}
    (a.out/"backyard-supplement.json").write_text(json.dumps(result,indent=2)+"\n")
    if records:
        # Keep prospective holdout physically separate from fit and calibration files.
        for sp in QUOTAS:
            ix=[i for i,r in enumerate(records) if r["split"]==sp]
            if not ix:continue
            np.savez_compressed(a.out/(sp+"-features.npz"),X=np.stack([features[i] for i in ix]),
                P=np.stack([base_scores[i] for i in ix]),GP=np.stack([gate_scores[i] for i in ix]))
            (a.out/(sp+"-attribution.json")).write_text(json.dumps([records[i] for i in ix],indent=2)+"\n")
    print(json.dumps({k:v for k,v in result.items() if k!="taxa"},indent=2),flush=True)
if __name__=="__main__":main()
