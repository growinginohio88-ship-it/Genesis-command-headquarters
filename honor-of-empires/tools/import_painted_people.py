#!/usr/bin/env python3
"""Import the CEO's optimized Great People runtime ZIP into the game checkout.
Run from honor-of-empires: python tools/import_painted_people.py /path/to/ZIP
Validate every generic slot and hash before writing any runtime file. Named
portraits remain outside the installed game pending historical review.
"""
import argparse, collections, hashlib, json, pathlib, re, zipfile
ROOT = pathlib.Path(__file__).resolve().parents[1]
ERAS = ('ancient','bronze','iron','medieval','renaissance','industrial','modern','future')
GROUPS = ('woodland','mountain','plains','coastal','desert','arctic')
def main():
    p=argparse.ArgumentParser(); p.add_argument('archive',type=pathlib.Path); args=p.parse_args()
    with zipfile.ZipFile(args.archive) as z:
        rows=json.loads(z.read('portrait_manifest.json'))
        generic=[r for r in rows if not r.get('named')]
        expected={f'gp_{e}_{g}_{s}{i:02d}' for e in ERAS for g in GROUPS for s,n in [('m',22),('f',5)] for i in range(1,n+1)}
        if len(generic)!=len(expected) or {r['id'] for r in generic}!=expected:
            raise ValueError('Missing or repeated generic slots')
        assets={}
        for r in generic:
            k=r['id']; _,era,group,slot=k.split('_')
            if (r['era'],r['culture'],r['presentation'])!=(era,group,'male' if slot[0]=='m' else 'female') or r['file']!=k+'.webp':
                raise ValueError('Invalid manifest row: '+k)
            data=z.read('portraits/'+r['file'])
            if len(data)!=r['bytes'] or hashlib.sha256(data).hexdigest()!=r['sha256'] or data[:4]!=b'RIFF' or data[8:12]!=b'WEBP':
                raise ValueError('Invalid image: '+k)
            assets[r['file']]=data
        if len({hashlib.sha256(v).digest() for v in assets.values()})!=len(assets):
            raise ValueError('Duplicate image bytes')
    dest=ROOT/'web/src/assets/great_people'
    dest.mkdir(parents=True,exist_ok=True)
    for name,data in assets.items(): (dest/name).write_bytes(data)
    manifest=ROOT/'web/src/data/portrait_manifest.js'
    manifest.write_text('export const PORTRAIT_MANIFEST = '+json.dumps(generic,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    print(f'Imported {len(assets)} portraits, {sum(map(len,assets.values()))} bytes. Named art not shipped.')
    print('Legacy asset deletion is intentionally separate: audit all direct references, remove only GP-specific assets and run the whole game test suite before merging.')
if __name__=='__main__': main()
