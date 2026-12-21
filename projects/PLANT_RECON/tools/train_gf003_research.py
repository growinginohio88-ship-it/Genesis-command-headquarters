"""GF-003 limited closed-set research model. Never a production identifier."""
import argparse, csv, hashlib, json, pathlib, sys
from collections import Counter
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
import numpy as np
from PIL import Image, ImageOps
N=32
D=24+16+48

def features(im):
    a=np.asarray(ImageOps.exif_transpose(im).convert('RGB'),dtype=np.int32)
    h,w=a.shape[:2]; s=min(h,w); xs=(w-s)//2+(np.arange(N)*2+1)*s//(2*N); ys=(h-s)//2+(np.arange(N)*2+1)*s//(2*N)
    p=a[ys[:,None],xs[None,:]]; f=[]
    for c in range(3): f.extend(np.bincount((p[:,:,c]//32).ravel(),minlength=8)/(N*N))
    lum=(p[:,:,0]*299+p[:,:,1]*587+p[:,:,2]*114)//1000
    for dif in (np.abs(np.diff(lum,axis=1)),np.abs(np.diff(lum,axis=0))): f.extend(np.bincount((dif//32).ravel(),minlength=8)/dif.size)
    for y in range(4):
        for x in range(4): f.extend(p[y*8:(y+1)*8,x*8:(x+1)*8].mean(axis=(0,1))/255)
    return np.asarray(f,dtype=np.float64)

def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def run(root,out):
    from train_botanical_models import read_manifest
    from gf002_review_tier import require_tier
    root=root.resolve(); out.mkdir(parents=True,exist_ok=False)
    for line in (root/'SHA256SUMS').read_text().splitlines():
        sha,name=line.split('  ',1); path=(root/name).resolve()
        if not path.is_relative_to(root) or digest(path)!=sha: raise ValueError('archive integrity failure')
    manifest=root/'research_training.csv'; rows=read_manifest(manifest,research_only=True)
    for r in rows: require_tier(r,research_only=True)
    counts=Counter((r['scientific_name'],r['split']) for r in rows)
    labels=sorted({r['scientific_name'] for r in rows}); ids={r['scientific_name']:r['canonical_id'] for r in rows}
    if len(labels)<2 or any(counts[l,'train']<10 or counts[l,'calibration']<3 for l in labels): raise ValueError('undercoverage')
    tr=[r for r in rows if r['split']=='train']; cal=[r for r in rows if r['split']=='calibration']
    def matrix(rs):
        ans=[]
        for r in rs:
            with Image.open(r['file']) as im: ans.append(features(im))
        return np.stack(ans)
    x=matrix(tr); y=np.eye(len(labels))[[labels.index(r['scientific_name']) for r in tr]]
    mu=x.mean(0); sd=np.maximum(x.std(0),.025); z=(x-mu)/sd
    # Fixed balanced ridge, no calibration-based model selection. Scores are not probabilities.
    weights=np.array([len(tr)/(len(labels)*counts[r['scientific_name'],'train']) for r in tr]); design=np.column_stack((np.ones(len(z)),z)); penalty=np.eye(D+1)*10; penalty[0,0]=0
    coeff=np.linalg.solve(design.T@(weights[:,None]*design)+penalty,design.T@(weights[:,None]*y)); w=coeff[1:]/sd[:,None]; b=coeff[0]-mu@w
    path=out/'model.tsv'; path.write_text('PRGF003\t1\t'+str(D)+'\t'+str(len(labels))+'\n'+'\n'.join('\t'.join([ids[l],l,format(b[i],'.17g')]+[format(v,'.17g') for v in w[:,i]]) for i,l in enumerate(labels))+'\n')
    raw=[s.split('\t') for s in path.read_text().splitlines()[1:]]; wb=np.array([[float(v) for v in r[2:]] for r in raw]); xc=matrix(cal); scores=xc@wb[:,1:].T+wb[:,0]; rank=np.argsort(-scores,axis=1,kind='stable'); truth=np.array([labels.index(r['scientific_name']) for r in cal]); cm=np.zeros((len(labels),len(labels)),dtype=int)
    for t,p in zip(truth,rank[:,0]): cm[t,p]+=1
    with (out/'calibration_predictions.csv').open('w',newline='') as f:
        writer=csv.writer(f); writer.writerow(['observation_id','truth','top1','top3','scores_not_probabilities'])
        for r,t,rr,ss in zip(cal,truth,rank,scores): writer.writerow([r['observation_id'],labels[t],labels[rr[0]],'|'.join(labels[i] for i in rr),'|'.join(format(v,'.9g') for v in ss)])
    fixture=out/'parity'; fixture.mkdir()
    for i,r in enumerate(cal):
        with Image.open(r['file']) as im:
            im=ImageOps.exif_transpose(im).convert('RGB'); a=np.asarray(im); h,w0=a.shape[:2]; s=min(h,w0); xs=(w0-s)//2+(np.arange(N)*2+1)*s//(2*N); ys=(h-s)//2+(np.arange(N)*2+1)*s//(2*N); p=a[ys[:,None],xs[None,:]]
        (fixture/f'{i:02d}.rgb').write_bytes(p.tobytes())
        (fixture/f'{i:02d}.scores').write_text('\n'.join(format(v,'.17g') for v in scores[i])+'\n')
    report=dict(scope='private closed-set research only',architecture='88-feature color/texture descriptor + balanced ridge classifier',train=len(tr),calibration=len(cal),labels=labels,calibration_top1_correct=int((rank[:,0]==truth).sum()),calibration_top3_correct=int((rank[:,:3]==truth[:,None]).any(1).sum()),confusion=cm.tolist(),model_bytes=path.stat().st_size,model_sha256=digest(path),source_manifest_sha256=digest(manifest),shipping_allowed=False,independent_test_available=False,open_set_validated=False,limitations=['Five known ordinary plant species only','No negative or specialist-reviewed independent test','Raw scores are not probabilities; no identification or safety decisions'])
    (out/'report.json').write_text(json.dumps(report,indent=2)+'\n'); print(json.dumps(report,indent=2))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root',type=pathlib.Path);p.add_argument('out',type=pathlib.Path);a=p.parse_args();run(a.root,a.out)
