#!/usr/bin/env python3
"""Verified import: expanded Great People and named-legend handoff.
The historical classification is a working review, not an independently sourced biography.
Usage: python tools/import_painted_people.py ZIP [--verify-only]
"""
import argparse, collections, hashlib, io, json, pathlib, re, zipfile
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[1]
ERAS = ('ancient','bronze','iron','medieval','renaissance','industrial','modern','future')
GROUPS = ('woodland','mountain','plains','coastal','desert','arctic')
EXTRA_ROLES = {
'cleric':'Veleda|Anders Paulsen|Lobsang Gyatso, 5th Dalai Lama|Kelzang Gyatso, 7th Dalai Lama|Grand Master Tenzin|Bodhi-Seer|Bessarion|Saint Sava|Tenskwatawa',
'conqueror':'Genghis Khan|Timur (Tamerlane)|Hernán Cortés|Robert Guiscard|Vytautas the Great|Ranjit Singh|Idris Alooma|Dunama Dabbalemi|Simeon I of Bulgaria|Minamoto no Yoritomo|Istemi|Laoshang',
'admiral':'Ipirvik|Arnarulunnguaq|Hans Hendrik|Kallihirua|Sultan bin Saif|Arturo Prat|Ibn Battuta',
'diplomat':'Tookoolito|Sacagawea|Tonyukuk|Lee Tai-young|Jürgen Wullenwever',
'scholar':'Tenevil|Panini|Phidias|Shen Kuo|Santiago Ramón y Cajal|Ellen Gleditsch|Ragnar Granit|Kanysh Satpayev|César Milstein|René Favaloro|Ali Ibrahim|Severo Ochoa|Margarita Salas|Sequoyah|Felipe Guaman Poma de Ayala|Wangari Maathai',
'engineer':'Alberto Santos-Dumont|Pedro Paulet|Hideo Itokawa|Mirosław Hermaszewski|Seo-Yeon|Dr. Zofia Nowak|Aputik',
'defender':'Amanirenas|Simo Häyhä|Warden Rowan|Yara-Prime|Manuelito|Caupolicán',
'agrarian':'Aiyana',
'horselord':'Bohdan Khmelnytsky|Ivan Mazepa',
'industrialist':'Talaat Harb',
'visionary':'Peter the Great|Tenzing Norgay|Pasang Lhamu|Abebe Bikila',
'unifier':'Werner Stauffacher|Joan of Arc|Simón Bolívar|Bernardo O\'Higgins',
 'tactician':'William Wallace|Adrian von Bubenberg|Date Masamune',
'administrator':'Oba Esigie|Marfa Boretskaya|Yusuf ibn Tashfin|Enrico Dandolo|Ivan the Terrible|Abbas the Great|Tokugawa Ieyasu|Frederick William, Elector of Brandenburg|Amir Kabir|Sheikh Khalid|Shogun Kenji Sato|Maximilian I of Bavaria|Antonio de Mendoza|Abiodun|Basorun Gaa|al-Mu\'izz li-Din Allah|Abd al-Rahman III|Lakandula|Rajah Sulayman|Ewuare the Great|Gediminas|Mutesa I|Mwanga II'
}
EXTRA_CULTURES={'Arab':'mesopotamian','Armenian':'anatolian','Edo':'bantu','French':'germanic','Gallo-Roman':'celtic','Greco-Roman':'aegean','Holy Roman Empire Offshoot':'germanic','Icelandic-Canadian / Arctic':'arctic','Kingdom of Prussia Offshoot':'germanic','Kurdish-Arab':'iranian','Lithuanian (Baltic)':'balkan','Low Countries':'germanic','Neo-French':'germanic','Neo-Gulf / Corporate':'mesopotamian','Neo-Swiss / European':'germanic','Old European':'balkan','Proto-Indo-European':'anatolian','Proto-Semitic':'mesopotamian','Swiss-Alpine':'germanic'}
ROLE_BY_NAME={n:t for t,ns in EXTRA_ROLES.items() for n in ns.split('|')}

def check_image(data, size):
    if data[:4]!=b'RIFF' or data[8:12]!=b'WEBP': raise ValueError('not WebP')
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if size and im.size!=size: raise ValueError(f'wrong dimensions: {im.size} != {size}')
        if im.mode not in ('RGB','RGBA'): raise ValueError('unexpected mode')
    return hashlib.sha256(data).hexdigest()

def legacy_cleanup_plan(root):
    src=root/'web/src'; assets=src/'assets'; old=assets/'portraits'; phase=assets/'phase104'
    remove=[p for p in old.glob('*.webp') if re.fullmatch(r'(?:woodland|mountain|plains|coastal|desert|arctic)_\d{2}\.webp|wo002_\w+\.webp|gp\d{2}_.+\.webp',p.name)]
    remove+=list(phase.glob('commander_*_*.webp'))
    if not remove:return []
    names={p.name for p in remove}; blockers=[]
    for f in src.rglob('*'):
        if f.suffix not in ('.js','.css','.html','.json') or 'assets' in f.relative_to(src).parts:continue
        s=f.read_text(encoding='utf8',errors='replace')
        for i,l in enumerate(s.splitlines(),1):
            refs=[n for n in names if n in l]
            # Refuse dynamic legacy resolvers as well as literal references.
            # Generated provenance metadata is not a runtime resolver.
            if refs or 'phase104/commander_' in l or (f.name != 'portrait_manifest.js' and 'portraits/' in l and not re.search(r'portraits/(?:khan|pharaoh|jarl|samurai|desert_queen)\.webp',l)):
                blockers.append(f'{f.relative_to(root)}:{i} {str(refs)[:200]}')
    if blockers: raise RuntimeError('Legacy assets still referenced:\n'+'\n'.join(blockers[:50]))
    return remove

def load(archive):
    with zipfile.ZipFile(archive) as z:
        if len(z.namelist())!=len(set(z.namelist())):raise ValueError('duplicate archive names')
        rows=json.loads(z.read('portrait_manifest.json')); catalog=json.loads(z.read('legend_catalog.json'))
        generic=[r for r in rows if not r.get('named')]; named=[r for r in rows if r.get('named')]
        expected={f'gp_{e}_{g}_{s}{i:02d}' for e in ERAS for g in GROUPS for s,n in [('m',22),('f',5)] for i in range(1,n+1)}
        if len(generic)!=1296 or {r['id'] for r in generic}!=expected or len(named)!=646 or len(catalog)!=661: raise ValueError('coverage count mismatch')
        if len({r['id'] for r in rows})!=1942 or len({r['id'] for r in catalog})!=661 or len({r['name'] for r in catalog})!=661:raise ValueError('duplicate identities')
        assets={}; hashes=set(); byid={r['id']:r for r in rows}
        for r in rows:
            k=r['id']; fn=r['file']; is_named=bool(r.get('named'))
            if fn!=k+'.webp' or not re.fullmatch(r'[a-z0-9_]+\.webp',fn):raise ValueError('unsafe filename '+fn)
            if not is_named:
                _,era,group,slot=k.split('_')
                if (r['era'],r['culture'],r['presentation'])!=(era,group,'male' if slot[0]=='m' else 'female'):raise ValueError('invalid slot '+k)
            data=z.read(('pending_named/' if is_named else 'portraits/')+fn); sha=check_image(data,(240,320) if is_named else (192,256))
            if len(data)!=r['bytes'] or sha!=r['sha256'] or sha in hashes:raise ValueError('bad bytes/hash '+k)
            hashes.add(sha);assets[k]=data
        for row in catalog:
            if row['homeEra'] not in ERAS or row['artEra'] not in ERAS or row['artGroup'] not in GROUPS or row['presentation'] not in ('male','female'):raise ValueError('invalid legend metadata '+row['name'])
            if row['artEligible']!=(row['homeEra']==row['artEra']) or row['fictional']!=(row['homeEra']=='future'):raise ValueError('invalid era gate '+row['name'])
            if row['id'] in byid and byid[row['id']].get('named')!=row['name']:raise ValueError('wrong face identity '+row['name'])
            if not row['trait'] and row['name'] in ROLE_BY_NAME:row['trait']=ROLE_BY_NAME[row['name']];row['traitBasis']='editorial_role_review'
            if not row['cultureId']:row['cultureId']=EXTRA_CULTURES.get(row['cultureLabel'])
            if not row['trait'] or not row['cultureId']:raise ValueError('unresolved role or culture: '+row['name'])
        legacy=[r for r in catalog if r.get('legacyFile')]
        if len(legacy)!=15 or set(byid)-expected!={r['id'] for r in catalog if not r.get('legacyFile')}:raise ValueError('legend asset coverage')
        return rows,catalog,assets,hashes

def run(archive, verify_only=False):
    rows,catalog,assets,hashes=load(archive)
    summary={'standard':1296,'supplied_named':646,'existing_required':15,'legend_profiles':len(catalog),'era_mismatch_quarantined':sum(not r['artEligible'] for r in catalog),'provisional_era_profiles':sum(r['eraBasis']=='source_era_provisional' for r in catalog),'editorial_roles':sum(r['traitBasis'].startswith('editorial') for r in catalog),'unique_supplied_hashes':len(hashes),'supplied_bytes':sum(map(len,assets.values()))}
    if verify_only:print(json.dumps(summary,indent=2));return
    # Validate and re-encode the fifteen legacy images before touching the old directory.
    byid={r['id']:r for r in rows}; legacy_root=ROOT/'web/src/assets/portraits'
    for row in catalog:
        if row.get('legacyFile'):
            old=legacy_root/row['legacyFile']; raw=old.read_bytes();check_image(raw,None)
            with Image.open(io.BytesIO(raw)) as im:
                if abs(im.width/im.height-0.75)>0.02:raise ValueError('legacy crop '+row['name'])
                buf=io.BytesIO();im.convert('RGB').resize((240,320),Image.Resampling.LANCZOS).save(buf,format='WEBP',quality=75,method=6)
            data=buf.getvalue(); sha=check_image(data,(240,320));
            if sha in hashes:raise ValueError('duplicate legacy face '+row['name'])
            hashes.add(sha);assets[row['id']]=data
            byid[row['id']]={'id':row['id'],'file':row['id']+'.webp','era':row['artEra'],'culture':row['artGroup'],'presentation':row['presentation'],'named':row['name'],'bytes':len(data),'sha256':sha}
    dest=ROOT/'web/src/assets/great_people'; dest.mkdir(parents=True,exist_ok=True)
    manifest=[]; quarantine=[]; cat_by_id={r['id']:r for r in catalog}
    for k,data in assets.items():
        r=byid[k]; legend=cat_by_id.get(k)
        if legend and not legend['artEligible']:
            quarantine.append((r['file'],data));continue
        if legend:r={**r,'artEligible':True,'era':legend['homeEra']}
        (dest/r['file']).write_bytes(data);manifest.append(r)
    delivery=ROOT/'deliveries/gp-review';delivery.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(delivery/'quarantined-era-art.zip','w',zipfile.ZIP_DEFLATED) as q:
        for fn,data in quarantine:q.writestr(fn,data)
    # Preserve the detailed source audit outside the installed game's asset tree.
    (delivery/'legend_catalog_full.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2),encoding='utf8')
    runtime_catalog=[{k:r[k] for k in ('id','name','originalName','nation','originalNation','cultureId','artGroup','homeEra','artEra','presentation','fictional','trait','traitBasis','eraBasis','artEligible')} for r in catalog]
    (ROOT/'web/src/data/portrait_manifest.js').write_text('export const PORTRAIT_MANIFEST = '+json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    (ROOT/'web/src/data/legend_manifest.js').write_text('export const LEGEND_MANIFEST = '+json.dumps(runtime_catalog,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    removal=legacy_cleanup_plan(ROOT)
    for p in removal:p.unlink()
    summary.update({'runtime_portraits':len(manifest),'quarantined_portraits':len(quarantine),'all_preserved_portraits':len(assets),'runtime_bytes':sum(r['bytes'] for r in manifest),'removed_old_runtime_files':len(removal),'legacy_recovered':15})
    assert summary['all_preserved_portraits']==1957 and summary['runtime_portraits']+len(quarantine)==1957
    (delivery/'import-audit.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf8');print(json.dumps(summary,indent=2))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive',type=pathlib.Path);p.add_argument('--verify-only',action='store_true');a=p.parse_args();run(a.archive,a.verify_only)
