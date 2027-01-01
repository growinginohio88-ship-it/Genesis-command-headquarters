#!/usr/bin/env python3
"""One predeclared-width candidate, train-only fitting and validation-A calibration.
Validation B is report-only; no sweep, checkpoint selection or test-split scoring.
"""
import argparse,hashlib,json,os,time
from pathlib import Path
import numpy as np
import torch
import torch.nn.functional as F
import mini_nonplant_gate as mg
from compact_gate_format import encode,decode,probability,HIDDEN,MAX_HIDDEN,binary_bytes

class Compact(torch.nn.Module):
    def __init__(self,hidden=HIDDEN):
        super().__init__();self.first=torch.nn.Linear(768,hidden);self.last=torch.nn.Linear(hidden,1)
    def forward(self,x):
        h=F.dropout(F.relu(self.first(x)),.1,training=self.training)
        return self.last(h).squeeze(1)

def predict(model,features):
    return np.concatenate([probability(model,features[k:k+2048]).reshape(-1) for k in range(0,len(features),2048)])
def calibrate(scores,masks):
    limits={}
    for name,mask in masks.items():
        if mask.any():limits[name]=float(np.quantile(scores[mask],.999 if name=="hazard" else .995,method="higher"))
    return max(limits.values()),limits
def metric(scores,threshold,mask):
    n=int(mask.sum());k=int(((scores>threshold)&mask).sum())
    return dict(n=n,rejected=k,rate=k/n if n else None)
def main():
    p=argparse.ArgumentParser()
    for key in ("roster","manifest","focus","registry","out"):p.add_argument("--"+key,required=True)
    p.add_argument("--more",nargs="*",default=[]);p.add_argument("--embeddings",nargs="+",required=True);p.add_argument("--epochs",type=int,default=16)
    p.add_argument("--hidden",type=int,choices=(16,128,256),default=HIDDEN)
    a=p.parse_args();out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
    torch.set_num_threads(min(4,os.cpu_count() or 2));torch.manual_seed(428)
    roster,data=mg.load(a);n=roster.n
    tr=np.flatnonzero(data.split=="train");A=np.flatnonzero((data.split=="val")&(data.half==0));B=np.flatnonzero((data.split=="val")&(data.half==1))
    assert not set(data.observer[tr])&set(data.observer[A]) and not set(data.observer[tr])&set(data.observer[B])
    y=(data.y==n+1).astype(np.float32);known=data.y<n;ids=np.clip(data.y,0,n-1)
    fungi=known&(roster.kingdom[ids]==1);plants=known&(roster.kingdom[ids]==0)
    hazard=known&roster.high[ids];genus=data.role=="garden_genus"
    rng=np.random.default_rng(428);probe=data.x[rng.choice(tr,min(30000,len(tr)),replace=False)].astype(np.float32)
    mean,std=probe.mean(0),probe.std(0)+1e-4
    weights=np.ones(len(y),np.float32);weights[fungi|genus]=2.;weights[hazard]=4.
    counts={str(k):int(((data.stratum[tr]==k)&(y[tr]==1)).sum()) for k in np.unique(data.stratum[tr][y[tr]==1])}
    for name,count in counts.items():weights[(data.stratum==name)&(y==1)]=np.clip(float(y[tr].sum())/(len(counts)*count),.25,30.)
    positive_weight=float(weights[tr][y[tr]==0].sum()/weights[tr][y[tr]==1].sum())
    net=Compact(a.hidden);optimizer=torch.optim.AdamW(net.parameters(),lr=.002,weight_decay=.002)
    scheduler=torch.optim.lr_scheduler.CosineAnnealingLR(optimizer,T_max=a.epochs)
    started=time.monotonic()
    for epoch in range(a.epochs):
        net.train();order=rng.permutation(tr);total=0.;batches=0
        for at in range(0,len(order),4096):
            j=order[at:at+4096];x=torch.from_numpy((data.x[j].astype(np.float32)-mean)/std)
            x=F.dropout(x+.02*torch.randn_like(x),.03,training=True)
            truth=torch.from_numpy(y[j]);target=.01+.98*truth
            losses=F.binary_cross_entropy_with_logits(net(x),target,reduction="none")
            w=torch.from_numpy(weights[j])*torch.where(truth>0,positive_weight,1.)
            loss=(losses*w).sum()/w.sum()
            if not torch.isfinite(loss):raise ValueError("nonfinite compact training loss")
            optimizer.zero_grad(set_to_none=True);loss.backward();torch.nn.utils.clip_grad_norm_(net.parameters(),2.);optimizer.step()
            total+=float(loss);batches+=1
        scheduler.step()
        print("COMPACT_EPOCH",epoch+1,"of",a.epochs,"loss",round(total/batches,5),"seconds",round(time.monotonic()-started),flush=True)
    net.eval()
    model=dict(mean=mean,std=std,w1=net.first.weight.detach().numpy(),b1=net.first.bias.detach().numpy(),
        w2=net.last.weight.detach().numpy()[0],bias=net.last.bias.detach().numpy()[0],threshold=.5)
    pa=predict(model,data.x[A]);threshold,limits=calibrate(pa,dict(botanical=y[A]==0,plants=plants[A],fungi=fungi[A],genus=genus[A],hazard=hazard[A]))
    model["threshold"]=threshold;model=decode(encode(model))
    file=out/"mini_nonplant_gate.npz";np.savez_compressed(file,**model)
    (out/"mini_nonplant_gate.bin").write_bytes(encode(model))
    pb=predict(model,data.x[B]);threshold=model["threshold"]
    report=dict(research_only=True,shipping_allowed=False,architecture=f"768-{a.hidden}-ReLU-1",epochs=a.epochs,train_rows=len(tr),
        weighting="botanical 1x, fungi/genus 2x, severe/everyday hazard 4x; capped inverse nonplant-stratum weights, weighted class balance",
        calibration_A=limits,threshold=threshold,validation_B=dict(botanical=metric(pb,threshold,y[B]==0),fungi=metric(pb,threshold,fungi[B]),
            hazard=metric(pb,threshold,hazard[B]),nonplant=metric(pb,threshold,y[B]==1)),
        nonplant_strata={str(k):metric(pb,threshold,(data.stratum[B]==k)&(y[B]==1)) for k in np.unique(data.stratum[B][y[B]==1])},
        npz_bytes=file.stat().st_size,binary_bytes=(out/"mini_nonplant_gate.bin").stat().st_size,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
        real_object_source_rows=dict(train=int(sum(str(data.stratum[i]).startswith("real_item:") and ":train_variation" not in str(data.stratum[i]) for i in tr)),validation=int(sum(str(data.stratum[i]).startswith("real_item:") for i in np.concatenate((A,B))))),
        limits=["Reviewed real-object photos remain a small pilot; augmented views are not additional independent photos.",
                "Historical validation B is a regression comparison, not a new field trial. No test images are fitted or scored."])
    if report["binary_bytes"]!=binary_bytes(a.hidden) or report["binary_bytes"]>1_000_000:raise ValueError("head exceeded bounded portable model budget")
    (out/"training_report.json").write_text(json.dumps(report,indent=2))
    print("COMPACT_TRAINING "+json.dumps(report),flush=True)
if __name__=="__main__":main()
