#!/usr/bin/env python3
"""Build an int8 cosine reference pack from verified same-encoder training embeddings.
No image data or identification claims; use approved manifest and locked independent evaluation.
"""
import argparse,csv,hashlib,json,pathlib,re,struct
from collections import defaultdict
import numpy as np

def build(manifest, out, encoder_sha, dimension):
    if not re.fullmatch(r'[0-9a-f]{64}',encoder_sha) or not 16<=dimension<=2048: raise ValueError('invalid encoder contract')
    rows=list(csv.DictReader(manifest.open(newline='',encoding='utf-8')))
    if not rows: raise ValueError('empty manifest')
    groups=defaultdict(list); obs=set(); digests=set()
    for r in rows:
        required=('taxon_id','view','observation_id','observer_group','embedding_path','embedding_sha256','photo_sha256','encoder_sha256','split','license','attribution','source','review')
        if any(not r.get(k,'').strip() for k in required): raise ValueError('incomplete provenance')
        if r['review']!='approved' or r['split']!='train' or r['license'] not in ('CC0-1.0','CC-BY-4.0','owned','public-domain') or r['encoder_sha256']!=encoder_sha: raise ValueError('unapproved or incompatible reference')
        if not re.fullmatch(r'[a-z0-9_:-]{1,128}',r['taxon_id']) or r['view'] not in ('whole','leaf','flower','fruit','bark','stem','seed','root','fungus','other'): raise ValueError('invalid reference key')
        if not re.fullmatch(r'[0-9a-f]{64}',r['photo_sha256']): raise ValueError('invalid photo hash')
        if r['observation_id'] in obs or r['photo_sha256'] in digests: raise ValueError('duplicate observation or photo')
        obs.add(r['observation_id']);digests.add(r['photo_sha256'])
        p=(manifest.parent/r['embedding_path']).resolve()
        if not p.is_relative_to(manifest.parent.resolve()) or p.stat().st_size>32768: raise ValueError('invalid embedding path or size')
        raw=p.read_bytes()
        if hashlib.sha256(raw).hexdigest()!=r['embedding_sha256']: raise ValueError('embedding integrity failure')
        v=np.load(p,allow_pickle=False)
        if v.shape!=(dimension,) or v.dtype.kind!='f' or not np.isfinite(v).all(): raise ValueError('invalid embedding vector')
        norm=np.linalg.norm(v.astype(np.float64))
        if norm<=1e-9: raise ValueError('zero embedding')
        groups[(r['taxon_id'],r['view'])].append((r['observer_group'],v.astype(np.float64)/norm))
    pack=[]; counts=defaultdict(int); seen=set(); skipped=[]
    for (taxon,view),items in sorted(groups.items()):
        by_observer=defaultdict(list)
        for observer,vec in items: by_observer[observer].append(vec)
        if len(by_observer)<3: skipped.append([taxon,view,'fewer than three distinct observers']);continue
        if counts[taxon]>=8: skipped.append([taxon,view,'view limit']);continue
        centroid=np.mean([np.mean(v,axis=0) for v in by_observer.values()],axis=0)
        norm=np.linalg.norm(centroid)
        if norm<=1e-9: raise ValueError('zero centroid')
        centroid/=norm
        quant=np.clip(np.rint(centroid/max(abs(centroid))*127),-127,127).astype(np.int8)
        if (taxon,quant.tobytes()) in seen: skipped.append([taxon,view,'duplicate quantized view']);continue
        seen.add((taxon,quant.tobytes()));counts[taxon]+=1
        encoded=taxon.encode();pack.append(struct.pack('>H',len(encoded))+encoded+quant.tobytes())
    if len(counts)<2: raise ValueError('at least two taxa with sufficient reference evidence required')
    data=struct.pack('>4sHI',b'PRV1',dimension,len(pack))+b''.join(pack)
    if len(data)>25_000_000: raise ValueError('reference budget exceeded')
    out.mkdir(parents=True,exist_ok=True);(out/'references.prv').write_bytes(data)
    report=dict(format='PRV1',encoder_sha256=encoder_sha,dimension=dimension,taxa=len(counts),references=len(pack),bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),source_manifest_sha256=hashlib.sha256(manifest.read_bytes()).hexdigest(),skipped=skipped,shipping_allowed=False,note='No calibrated accuracy or open-set rejection established.')
    (out/'references.json').write_text(json.dumps(report,indent=2)+'\n');return report

def main():
    p=argparse.ArgumentParser();p.add_argument('manifest',type=pathlib.Path);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--encoder-sha',required=True);p.add_argument('--dimension',type=int,required=True);a=p.parse_args();print(json.dumps(build(a.manifest,a.out,a.encoder_sha,a.dimension),indent=2))
if __name__=='__main__':main()
