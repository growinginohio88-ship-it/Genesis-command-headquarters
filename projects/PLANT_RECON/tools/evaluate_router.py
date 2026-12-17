#!/usr/bin/env python3
"""Independent router candidate evaluation, never ships model or calls classification APIs."""
import argparse,csv,hashlib,json,pathlib,tempfile,time,urllib.request
from collections import defaultdict
REV="c662e59"
SHA="737cc59e597533af311d650a7b379375449c3df6e2bc0877fd79b19d68adf6c4"
CLASSES=["crop","human","insect","mushroom","plant","unhealthy_plant"]
def main():
    import numpy as np
    from PIL import Image,ImageOps
    from ai_edge_litert.interpreter import Interpreter
    p=argparse.ArgumentParser();p.add_argument("manifest",type=pathlib.Path);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args()
    base=f"https://huggingface.co/kindwise/router.tiny/resolve/{REV}/"
    def fetch(name,maxbytes):
        with urllib.request.urlopen(base+name,timeout=90) as res: data=res.read(maxbytes+1)
        if len(data)>maxbytes: raise ValueError("model budget exceeded")
        return data
    model=fetch("model.optimized.tflite",16_000_000)
    if hashlib.sha256(model).hexdigest()!=SHA: raise ValueError("router model checksum mismatch")
    if fetch("classes.txt",1024).decode().split()!=CLASSES: raise ValueError("router label order mismatch")
    it=Interpreter(model_content=model,num_threads=4);it.allocate_tensors()
    inp,out=it.get_input_details()[0],it.get_output_details()[0]
    if list(inp["shape"])!=[1,480,480,3] or inp["dtype"]!=np.float32 or list(out["shape"])!=[1,6]: raise ValueError("unexpected router tensor signature")
    rows=[]
    with a.manifest.open(newline="",encoding="utf-8") as f:
        for row in csv.DictReader(f):
            path=(a.manifest.parent/row["path"]).resolve()
            if not path.is_relative_to(a.manifest.parent.resolve()) or hashlib.sha256(path.read_bytes()).hexdigest()!=row["sha256"]: raise ValueError("pilot photo invalid")
            with Image.open(path) as im:
                im=ImageOps.fit(ImageOps.exif_transpose(im).convert("RGB"),(480,480),Image.Resampling.BOX)
                x=np.asarray(im,dtype=np.float32)[None]/255
            start=time.perf_counter();it.set_tensor(inp["index"],x);it.invoke()
            logits=it.get_tensor(out["index"])[0].astype(float)
            if not np.isfinite(logits).all(): raise ValueError("invalid logits")
            probs=1/(1+np.exp(-np.clip(logits,-80,80)))
            # Independent sigmoid outputs, not mutually exclusive probabilities.
            scores=dict(zip(CLASSES,map(float,probs)))
            plant=max(scores["plant"],scores["crop"],scores["unhealthy_plant"])
            fungi=scores["mushroom"];non=max(scores["human"],scores["insect"])
            groups={"plant":plant,"fungus":fungi,"non_target":non}
            ranked=sorted(groups,key=groups.get,reverse=True);top=ranked[0]
            pred=top if groups[top]>=.8 and groups[top]-groups[ranked[1]]>=.25 else "unknown"
            truth="non_target" if row["stratum"].startswith("nonplant") else "fungus" if row["stratum"].startswith(("fungus","lichen")) else "plant"
            rows.append(dict(id=row["observation_id"],split=row["split"],stratum=row["stratum"],truth=truth,prediction=pred,scores=scores,ms=(time.perf_counter()-start)*1000))
    if not rows: raise ValueError("no pilot rows")
    summary={}
    for split in ("calibration","test"):
        subset=[r for r in rows if r["split"]==split]
        stats=defaultdict(lambda:{"n":0,"correct":0,"abstained":0,"wrong":0})
        for row in subset:
            v=stats[row["truth"]];v["n"]+=1
            v["correct"]+=row["prediction"]==row["truth"]
            v["abstained"]+=row["prediction"]=="unknown"
            v["wrong"]+=row["prediction"] not in (row["truth"],"unknown")
        summary[split]=dict(stats)
    report=dict(model="kindwise/router.tiny",revision=REV,sha256=SHA,bytes=len(model),published_license="Apache-2.0",summary=summary,rows=rows,shipping_allowed=False,note="Exploratory fixed rule; no generic unknown class. Community labels and small sample; no object performance claim if absent. Provenance and independent validation required.")
    a.out.write_text(json.dumps(report,indent=2,allow_nan=False))
    print(json.dumps({k:v for k,v in report.items() if k!="rows"},indent=2))
if __name__=="__main__": main()
