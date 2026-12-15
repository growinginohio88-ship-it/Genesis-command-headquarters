#!/usr/bin/env python3
"""Compare a compact PlantNet-trained ONNX model and conservative dual-model agreement.
Research only; no network inference, no deployment assets, no automatic species confirmation."""
import argparse,csv,hashlib,json,pathlib,re,urllib.request
from collections import defaultdict
REPO="cpoisson/plantnet300k-mobilenetv3-small"
REV="b7505ed"
MODEL="plantnet_mobilenetv3.onnx"
SHA="6ffc56d953daec0c75c4cd0beefee0448ba28a2074d00933246a266b5a7df1c4"
def fetch(name,limit):
    with urllib.request.urlopen(f"https://huggingface.co/{REPO}/resolve/{REV}/{name}",timeout=90) as response:
        raw=response.read(limit+1)
    if len(raw)>limit: raise ValueError("candidate file too large")
    return raw
def canonical_label(raw):
    # The dataset may append botanical authorship. Preserve the full label in evidence;
    # remove only clearly recognizable author text, not subspecies, hybrid or cultivar names.
    parts=raw.strip().replace("_"," ").split()
    if len(parts)<2 or not re.fullmatch(r"[A-Z][A-Za-z.-]+",parts[0]) or not re.fullmatch(r"[a-z][a-z-]+",parts[1]):return raw
    if len(parts)==2:return " ".join(parts)
    tail=" ".join(parts[2:])
    if any(x in parts[2:] for x in ("subsp.","ssp.","var.","f.","forma","×","x","cv.")):return raw
    if re.match(r"^(?:\(|[A-Z])",tail):return " ".join(parts[:2])
    return raw

def main():
    import numpy as np
    import onnxruntime as ort
    from PIL import Image,ImageOps
    p=argparse.ArgumentParser()
    p.add_argument("manifest",type=pathlib.Path);p.add_argument("--iris",type=pathlib.Path,required=True)
    p.add_argument("--router",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
    a=p.parse_args()
    raw=fetch(MODEL,12_000_000)
    if hashlib.sha256(raw).hexdigest()!=SHA: raise ValueError("model checksum mismatch")
    labels=json.loads(fetch("plantnet300K_species_id_2_name.json",200_000))
    # ImageFolder uses lexical class-directory order. Reject unsupported label data rather than invent mapping.
    raw_names=[labels[k] for k in sorted(labels)]
    if len(raw_names)!=1081 or any(not isinstance(n,str) or not n.strip() for n in raw_names): raise ValueError("label map mismatch")
    names=[canonical_label(n) for n in raw_names]
    options=ort.SessionOptions();options.intra_op_num_threads=4
    session=ort.InferenceSession(raw,sess_options=options,providers=["CPUExecutionProvider"])
    inp=session.get_inputs()[0]
    if inp.type!="tensor(float)" or inp.shape[-3:]!=[3,224,224]: raise ValueError(f"unexpected input {inp.shape}")
    iris={r["observation_id"]:r for r in json.loads(a.iris.read_text())["holdout_results"]}
    router={r["id"]:r for r in json.loads(a.router.read_text())["rows"]}
    results=[]
    with a.manifest.open(newline="",encoding="utf-8") as f:
        for row in csv.DictReader(f):
            key=row["observation_id"];path=(a.manifest.parent/row["path"]).resolve()
            if not path.is_relative_to(a.manifest.parent.resolve()) or hashlib.sha256(path.read_bytes()).hexdigest()!=row["sha256"]: raise ValueError("photo integrity failure")
            with Image.open(path) as image:
                im=ImageOps.exif_transpose(image).convert("RGB")
                scale=256/min(im.size);im=im.resize(tuple(round(x*scale) for x in im.size),Image.Resampling.BILINEAR)
                x,y=(im.width-224)//2,(im.height-224)//2
                pixels=np.asarray(im.crop((x,y,x+224,y+224)),np.float32)/255
            pixels=(pixels-np.array([.485,.456,.406],np.float32))/np.array([.229,.224,.225],np.float32)
            out=np.asarray(session.run(None,{inp.name:pixels.transpose(2,0,1)[None]})[0]).reshape(-1)
            if len(out)!=1081 or not np.isfinite(out).all(): raise ValueError("invalid output")
            probs=np.exp(out-out.max());probs/=probs.sum()
            ranked=np.argsort(probs)[::-1][:5]
            top=[{"name":names[i],"raw_label":raw_names[i],"score":float(probs[i])} for i in ranked]
            first=iris[key]["top5"][0]
            # Fixed conservative comparison; neither a calibrated confidence nor a deployable rule.
            accept=(router[key]["prediction"]=="plant" and first["name"]==top[0]["name"]
                and first["score"]>=.70 and top[0]["score"]>=.70
                and first["score"]-iris[key]["top5"][1]["score"]>=.25 and top[0]["score"]-top[1]["score"]>=.25)
            results.append(dict(id=key,split=row["split"],stratum=row["stratum"],truth=row["scientific_name"],
                in_plantnet=row["scientific_name"] in names,in_iris=iris[key]["in_catalog"],
                plantnet=top,iris=first,router=router[key]["prediction"],agreement_accepted=bool(accept)))
    def metrics(rows):
        known=[r for r in rows if r["in_plantnet"]];accepted=[r for r in rows if r["agreement_accepted"]]
        return dict(n=len(rows),plantnet_known=len(known),iris_known=sum(r["in_iris"] for r in rows),
            union_known=sum(r["in_plantnet"] or r["in_iris"] for r in rows),
            plantnet_top1_known=sum(r["truth"]==r["plantnet"][0]["name"] for r in known),
            plantnet_top5_known=sum(any(v["name"]==r["truth"] for v in r["plantnet"]) for r in known),
            iris_top1=sum(r["truth"]==r["iris"]["name"] for r in rows),
            plantnet_top1_all=sum(r["truth"]==r["plantnet"][0]["name"] for r in rows),
            accepted=len(accepted),accepted_wrong=sum(r["truth"]!=r["plantnet"][0]["name"] for r in accepted))
    report=dict(model=REPO,model_file=MODEL,quantization="float32",revision=REV,sha256=SHA,bytes=len(raw),published_license="OpenRAIL; terms/provenance review required",
        label_mapping="lexical dataset ID order; conservative authorship normalization, raw labels retained; verify taxonomy before deployment",
        catalog_species=len(set(names)),summary={k:metrics([r for r in results if r["split"]==k]) for k in ("calibration","test")},
        rows=results,shipping_allowed=False)
    a.out.write_text(json.dumps(report,indent=2,allow_nan=False))
    print(json.dumps({k:v for k,v in report.items() if k!="rows"},indent=2))
if __name__=="__main__":main()
