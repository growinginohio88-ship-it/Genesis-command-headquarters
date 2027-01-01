#!/usr/bin/env python3
"""One report-only evaluation of frozen models on reviewed unseen object photos."""
import argparse,hashlib,json
from pathlib import Path
import numpy as np
from PIL import Image
from ai_edge_litert.interpreter import Interpreter
from compact_gate_format import decode,probability

def one(root,name):
    paths=list(Path(root).rglob(name))
    if len(paths)!=1:raise ValueError("ambiguous "+name)
    return paths[0]
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser()
    for key in ("intake","review","baseline","candidate","shipping","out"):p.add_argument("--"+key,required=True)
    a=p.parse_args();source=one(a.intake,"candidates.json");root=source.parent
    review=json.loads(Path(a.review).read_text());rows=json.loads(source.read_text())
    assert sha(source)==review["candidates_sha256"] and review["reviewer"]=="ChatGPT visual review"
    accepted=set(review["approved_indices"]);rejected=set(review["rejected_indices"])
    assert not accepted&rejected and accepted|rejected==set(range(len(rows)))
    chosen=[r for i,r in enumerate(rows) if i in accepted]
    assert len(chosen)>=8 and all(r["split"]=="val" and r["partition"]=="unseen_validation_only" for r in chosen)
    models={}
    for name,directory in (("baseline",a.baseline),("candidate",a.candidate)):
        path=one(directory,"mini_nonplant_gate.bin")
        meta=json.loads(one(directory,"mini_gate_metadata.json").read_text())
        assert sha(path)==meta["sha256"]
        models[name]=decode(path.read_bytes())
    graph=one(a.shipping,"embedder.tflite")
    metadata=json.loads(one(a.shipping,"everyday.json").read_text())
    assert sha(graph)==metadata["files"]["embedder"]["sha256"]=="4b82214e22e505be4e0f40b7981d5967c210ea7ab4b0752b05f9a1c21a91c823"
    runtime=Interpreter(model_path=str(graph),num_threads=4);runtime.allocate_tensors()
    inp=runtime.get_input_details()[0];outp=runtime.get_output_details()[0];results=[]
    for r in chosen:
        image=Image.open(root/r["path"]).convert("RGB");w,h=image.size;s=min(w,h)
        x=np.asarray(image.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2)).resize((336,336),Image.Resampling.BILINEAR),np.float32)/255
        runtime.set_tensor(inp["index"],x[None]);runtime.invoke();feature=runtime.get_tensor(outp["index"])[0]
        assert feature.shape==(768,) and np.isfinite(feature).all()
        record=dict(source_id=r["id"],category=r["category"],source=r["source"],license=r["license"])
        for name,model in models.items():
            score=float(probability(model,feature))
            record[name]=dict(probability=score,rejected=score>model["threshold"])
        results.append(record)
    totals={name:dict(n=len(results),rejected=sum(r[name]["rejected"] for r in results),threshold=models[name]["threshold"])
        for name in models}
    categories={c:{name:dict(n=sum(r["category"]==c for r in results),rejected=sum(r[name]["rejected"] for r in results if r["category"]==c))
        for name in models} for c in sorted(set(r["category"] for r in results))}
    report=dict(research_only=True,shipping_allowed=False,cohort="Unseen licensed validation-only objects; all prior intake authors, source IDs and near-duplicates excluded.",
        totals=totals,categories=categories,details=results,
        limits="Small external object check, not a camera field trial. No fitting or cutoff selection on this cohort. No plant examples in this additional cohort.")
    out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    (out/"independent_objects.json").write_text(json.dumps(report,indent=2))
    print("INDEPENDENT_OBJECTS "+json.dumps(report),flush=True)
if __name__=="__main__":main()
