#!/usr/bin/env python3
"""Deterministic, credited catalog-photo diagnostic (not an independent holdout).
Never infer 'non-toxic' from absent records. Does not change the release pack.
"""
import argparse, hashlib, shutil, sqlite3, tempfile
from collections import defaultdict, Counter
from pathlib import Path
from PIL import Image
from io import BytesIO


def prepare(root, out):
    out.mkdir(parents=True, exist_ok=True)
    assets = root / 'release-assets'
    with tempfile.TemporaryDirectory() as work:
        db = Path(work)/'catalog.db'
        shutil.copyfile(assets/'db/plant_recon_content.db', db)
        with sqlite3.connect(db) as c:
            if c.execute("SELECT 1 FROM sqlite_master WHERE name='expand_step'").fetchone():
                for (sql,) in c.execute('SELECT sql FROM expand_step ORDER BY k').fetchall(): c.execute(sql)
            taxa = {r[0]:r[1:] for r in c.execute('SELECT taxon_id,parent_id,kingdom FROM taxon')}
            levels={'low':0,'moderate':1,'severe':2,'potentially_fatal':3}
            worst=defaultdict(lambda:-1)
            for taxon, severity in c.execute('SELECT taxon_id,severity FROM hazard'):
                worst[taxon]=max(worst[taxon],levels[severity])
    labels={s.split('\t')[2][6:] for s in (assets/'everyday/labels.txt').read_text().splitlines() if '\ttaxon:' in s}
    buckets=defaultdict(list)
    for line in (assets/'photos/plants.tsv').read_text().splitlines():
        tid, offset, length, license, pid, photographer=line.split('\t')
        if tid not in labels or tid not in taxa or taxa[tid][1]!='plantae': continue
        anc=taxa[tid][0]; seen=set(); inherited=-1
        while anc and anc not in seen and anc in taxa:
            seen.add(anc); inherited=max(inherited,worst[anc]); anc=taxa[anc][0]
        own=worst[tid]
        group='direct_serious' if own>=2 else 'related_serious' if inherited>=2 else 'direct_mild_moderate' if own>=0 else 'no_direct_record'
        buckets[group].append((tid,int(offset),int(length),license,pid,photographer))
    quotas={'direct_serious':60,'related_serious':60,'direct_mild_moderate':40,'no_direct_record':80}
    rows=[]
    with (assets/'photos/plants.pack').open('rb') as pack:
        for group, quota in quotas.items():
            selected=sorted(buckets[group], key=lambda r:hashlib.sha256(('pr033-guard-r3:'+r[0]).encode()).digest())[:quota]
            for tid,offset,length,license,pid,photographer in selected:
                pack.seek(offset); data=pack.read(length)
                assert len(data)==length and license in ('CC0','CC-BY') and photographer
                with Image.open(BytesIO(data)) as im: im.load(); ext=im.format.lower()
                name=tid+'.'+ext; (out/name).write_bytes(data)
                rows.append((name,tid,group,license,pid,photographer,hashlib.sha256(data).hexdigest()))
    (out/'cases.tsv').write_text(''.join('\t'.join(row)+'\n' for row in rows))
    print('Available catalog strata:',{k:len(v) for k,v in buckets.items()})
    print('Selected diagnostic photos:',dict(Counter(r[2] for r in rows)))
    print('Not independent: training overlap unknown; catalog strata are not expert toxicity labels.')

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]); p.add_argument('--out',type=Path,required=True)
    a=p.parse_args(); prepare(a.root,a.out)
