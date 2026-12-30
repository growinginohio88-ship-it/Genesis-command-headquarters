"""Stage the reviewed Batch 8 candidates on three separate integration branches.
Run from a clean checkout of the approved main SHA. Never downloads or commits masters.
"""
import argparse, collections, csv, hashlib, json, pathlib, re, shutil, subprocess
P=pathlib.Path
ap=argparse.ArgumentParser()
ap.add_argument('candidate',type=P)
ap.add_argument('part',choices=['sounds','battle','map'])
args=ap.parse_args()
candidate=args.candidate.resolve()
review=candidate/'review'
stage=candidate/'game-ready'
project=P('honor-of-empires')
assets=project/'web/src/assets'
bc=assets/'combat/bc06'
lab=project/'web/src/lab'
ui=project/'web/src/ui'
docs=project/'docs/art-manifests'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
manifest=json.loads((review/'candidate-manifest.json').read_text())
assert len(manifest)==179
assert len({r['path'] for r in manifest})==len(manifest)
for row in manifest:
    p=stage/row['path']
    assert p.is_file() and p.stat().st_size==row['bytes'] and sha(p)==row['sha256'],p
assert sum(r['bytes'] for r in manifest)==8286089
rejected=json.loads((review/'rejected-sounds.json').read_text())
assert len(rejected)==17
def copy(p,dst):
    dst.parent.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(p,dst)
def patch(path,old,new):
    s=path.read_text()
    assert s.count(old)==1,(path,old,s.count(old))
    path.write_text(s.replace(old,new))
def js(obj):return json.dumps(obj,indent=2,ensure_ascii=False)
if args.part=='sounds':
    files=sorted((stage/'combat/bc06/sfx').glob('*.ogg'))
    assert len(files)==84 and sum(p.stat().st_size for p in files)<=4500000
    installed=collections.defaultdict(list)
    for p in files:
        stem,n=p.stem.removeprefix('sfx_').rsplit('_',1)
        assert stem+'_'+n+'.wav' not in rejected
        installed[stem].append(int(n))
        copy(p,bc/'sfx'/p.name)
    for k in installed:installed[k].sort()
    (lab/'batch8_sound_manifest.js').write_text('// Batch 8: approved partial delivery. Missing slots deliberately use legacy fallback.\nexport const installedBatch8Sounds = Object.freeze('+js(dict(sorted(installed.items())))+');\n')
    with (review/'batch8-delivery-reviewed.csv').open() as f: rows=list(csv.DictReader(f))
    audio=[r for r in rows if r['file_name'].endswith('.wav')]
    assert len(audio)==101
    # Preserve the actual provenance and explicitly distinguish CEO rejections from technical intake.
    for row in audio:
        if row['file_name'] in rejected:
            row['status']='rejected'
        else:
            row['status']='retained for integration'
            row['reason']='CEO authorized partial integration; automated checks and documented CC0; independent complete listening check not claimed'
    report=docs/'batch8-sound-intake.csv'
    with report.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(audio[0]));w.writeheader();w.writerows(audio)
    licensefile=bc/'LICENSES.md'
    text=licensefile.read_text()
    text+='\n## Batch 8 recorded replacements (December 30, 2026)\n\nThe 84 retained versioned Ogg recordings are derived from Freesound sources documented as CC0 1.0 in Muse’s delivered source register. The legacy procedural/original sounds remain available as fallbacks. The 17 excluded recordings are not installed. See [per-file source and license record](../../../../../docs/art-manifests/batch8-sound-intake.csv).\n\n| Delivered recording | Source | License |\n| --- | --- | --- |\n'
    for r in audio:
        if r['status']!='rejected':
            text+='| '+r['file_name']+' | '+r['source']+' | '+r['licence']+' |\n'
    licensefile.write_text(text)
    # Existing cache test targets three single legacy cues deliberately excluded by the CEO.
    test=P('tests/batch8_sounds.test.mjs')
    patch(test,"const shot = [0, 'rifle_burst', 1, 1];","const shot = [0, 'aircraft_hit', 1, 1];")
    patch(test,"[[0, 'water_impact', 1, 1]]","[[0, 'energy_beam', 1, 1]]")
    patch(test,"[[0, 'artillery_fire', 1, 1]]","[[0, 'warning', 1, 1]]")
    # These fallback cues are intentionally not replaced until the follow-up delivery.
    # Test actual installed media as well as the version selector's independent unit tests.
    test2=P('tests/batch8_installed_media.test.mjs')
    test2.write_text("""import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {installedBatch8Sounds} from '../honor-of-empires/web/src/lab/batch8_sound_manifest.js';
import {BATCH8_SOUND_SPEC,makeSoundPicker} from '../honor-of-empires/web/src/lab/batch8_sound_variants.js';
const dir=new URL('../honor-of-empires/web/src/assets/combat/bc06/sfx/',import.meta.url);
test('installed versions resolve to Ogg binaries and excluded slots retain fallbacks',()=>{
 let count=0,bytes=0;
 for(const [name,nums] of Object.entries(installedBatch8Sounds)){
  assert.ok(BATCH8_SOUND_SPEC[name]);assert.equal(new Set(nums).size,nums.length);
  for(const v of nums){assert.ok(v>=1&&v<=BATCH8_SOUND_SPEC[name].versions);const b=readFileSync(new URL('sfx_'+name+'_'+v+'.ogg',dir));assert.equal(b.subarray(0,4).toString(),'OggS');count++;bytes+=b.length;}
 }
 assert.equal(count,84);assert.ok(bytes<=4500000);
 const pick=makeSoundPicker();for(const [name,versions] of Object.entries(installedBatch8Sounds)){const a=pick(name),b=pick(name);assert.ok(existsSync(new URL(a.url.split('/').at(-1),dir)));if(versions.length>1)assert.notEqual(a.version,b.version);}
 for(const name of ['aircraft_hit','energy_beam','warning'])assert.ok(existsSync(new URL(pick(name).url.split('/').at(-1),dir)));
});
""")
    # Route recruited units and war declarations through accepted recordings.
    sfx=ui/'sfx.js'
    patch(sfx,"export function playRecruitSfx(eraId = 'ancient', unitDef = null) {","export function playRecruitSfx(eraId = 'ancient', unitDef = null) {\n  const recorded=unitDef?.naval?'ui_recruit_ship':unitDef?.air?'ui_recruit_air':['ancient','bronze','iron','medieval','renaissance'].includes(eraId)?'ui_recruit_early':'ui_recruit_modern';\n  if(playAcceptedCue(recorded,()=>playRecruitProcedural(eraId,unitDef)))return;\n  return playRecruitProcedural(eraId,unitDef);\n}\nfunction playRecruitProcedural(eraId,unitDef){")
    patch(sfx,"let voices = [], timers = [];","// For new UI-only cues the old procedural function is the fallback, not a nonexistent legacy file.\nfunction playAcceptedCue(id,fallback,volume=.35){\n  const choice=pickBatch8Sound(id);if(choice.version===null||typeof document==='undefined'||document.hidden||typeof Audio==='undefined')return false;\n  playSample(choice.url,volume,1,()=>true,null,fallback);return true;\n}\nlet voices = [], timers = [];")
    patch(sfx,"case 'war': {\n      const ac", "case 'war': {\n      if(playAcceptedCue('war_horn',()=>dispatchSfx('war_legacy',eraId,extra)))return;\n      return dispatchSfx('war_legacy',eraId,extra);\n    }\n    case 'war_legacy': {\n      const ac")
    patch(sfx,"case 'era': {\n      // A new age:","case 'era': {\n      if(playAcceptedCue('ui_new_age',()=>dispatchSfx('era_legacy',eraId,extra)))return;\n      return dispatchSfx('era_legacy',eraId,extra);\n    }\n    case 'era_legacy': {\n      // A new age:")
    patch(sfx,"case 'triumph': {","case 'victory': return playAcceptedCue('ui_victory',()=>dispatchSfx('triumph',eraId,extra))||dispatchSfx('triumph',eraId,extra);\n    case 'defeat': return playAcceptedCue('ui_defeat',()=>playBattleImpact(eraId))||playBattleImpact(eraId);\n    case 'triumph': {")
    # Avoid double playing the nuclear cue when the replacement is installed; preserve old composition now.
    # Existing map and battle aliases are selected by batch8_sound_variants.js.
    (docs/'batch8-sound-replacement-slots.json').write_text(js(rejected)+'\n')
elif args.part=='battle':
    files=sorted((stage/'combat/bc06/miniatures').rglob('*.webp'))
    assert len(files)==94 and sum(p.stat().st_size for p in files)<=6000000
    for p in files:
        dst=bc/'miniatures'/p.parent.name/p.name
        assert dst.exists()
        copy(p,dst)
    # Update the existing exact hash audit, leaving unrelated rows untouched.
    mf=docs/'alpha11-art-manifest.csv'
    with mf.open() as f:rows=list(csv.DictReader(f))
    total=0;count=0
    for r in rows:
        if r['export_path'].startswith('miniatures/'):
            p=bc/r['export_path'];r.update(width='1024',height='256',bytes=str(p.stat().st_size),sha256=sha(p));count+=1
        total+=int(r['bytes'])
    assert count==94
    with mf.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
    audit=P('tests/alpha11_art_audit.test.mjs')
    patch(audit,'assert.equal(total,7802984);',f'assert.equal(total,{total});')
    mf=bc/'manifest.csv'
    with mf.open() as f:rows=list(csv.DictReader(f))
    count=0
    for r in rows:
        if r['filename'].startswith('miniatures/'):
            p=bc/r['filename'];r.update(width='1024',height='256',bytes=str(p.stat().st_size),pivot_x='128',pivot_y='243' if '/land/' in r['filename'] else '128',source='Muse image generation (Muse Power)',notes='Batch 8 shared crop; four 256x256 poses; damage pose gated by actual loss');count+=1
    # The legacy BC06 manifest lists 76 strips; the exact binary audit lists all 94.
    # Add the later canonical units rather than silently leaving them undocumented.
    existing={r['filename'] for r in rows}
    assert count==76
    for p in files:
        filename='miniatures/'+p.parent.name+'/'+p.name
        if filename in existing:continue
        domain=p.parent.name
        ident=p.stem
        stem=ident.removeprefix(domain+'_')
        era,role=stem.split('_',1) if domain=='land' else ('',stem)
        rows.append(dict(asset_id=ident,domain=domain,era=era,role=role,filename=filename,format='webp',width='1024',height='256',frames='4',fps='8',loop='yes',pivot_x='128',pivot_y='243' if domain=='land' else '128',bytes=str(p.stat().st_size),source='Muse image generation (Muse Power)',license='Original AI artwork — Genesis Entertainment, Muse delivery credits',status='NEW',notes='Batch 8 shared crop; four 256x256 poses; damage pose gated by actual loss'))
    assert sum(r['filename'].startswith('miniatures/') for r in rows)==94
    with mf.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
    # Conservative vehicle classification: damage pose never appears for healthy groups.
    f=lab/'bc06_assets.js'
    patch(f,"/** One figure from a miniature sheet, standing with its feet on 0,0 (foot = how far down the picture they are). */","""/** Batch 8 land art is grounded at 243/256; naval/air/orbital art is centered. */
export const batch8Foot=url=>url.includes('/miniatures/land/')?243/256:.5;
export function batch8Vehicle(url){return !url.includes('/miniatures/land/')||/(?:chariot|siege|cannon|artillery|rail_gun|armor|landship|mechanized|hover_tank|mech|drone|support)\\.webp$/.test(url);}
export function batch8PoseViews(url,damaged=false){return batch8Vehicle(url)?'0 0 96 96;96 0 96 96;192 0 96 96;'+(damaged?'288':'0')+' 0 96 96':'0 0 96 96;96 0 96 96;192 0 96 96;288 0 96 96';}
/** One figure from a miniature sheet, standing with its feet on 0,0. */""")
    patch(f,"foot=visual.foot??.5;","foot=batch8Foot(url);")
    patch(f,'viewBox" values="0 0 96 96;96 0 96 96;192 0 96 96;288 0 96 96" calcMode=',"""viewBox" values="'+batch8PoseViews(url,visual.damaged===true)+'" calcMode=""")
    f=lab/'battle_overhead.js'
    patch(f,'function figure(domain,era,g,x,y,size,animate,dug){','function figure(domain,era,g,x,y,size,animate,dug,damaged=false){')
    patch(f,'inFiringBay:dug})','inFiringBay:dug,damaged})')
    patch(f,'figure(domain,unitEra,g,p[0],p[1],kit.size,animate,dug)','figure(domain,unitEra,g,p[0],p[1],kit.size,animate,dug,g.after<g.before||afterReady<beforeReady)')
    f=ui/'siege_field.js'
    patch(f,"import { assetFor }","import { assetFor, batch8Foot, batch8Vehicle }")
    patch(f,'192 0 96 96;288 0 96 96" calcMode="discrete" dur="${loop}s"','192 0 96 96;${batch8Vehicle(url)?0:288} 0 96 96" calcMode="discrete" dur="${loop}s"')
    s=f.read_text()
    s,n=re.subn(r'\(\(STANDS\[url\.match\(.*?\)\?\.\[1\]\] \|\| 91\) / 96 - 0\.02\)',r'(batch8Foot(url) - 0.02)',s,count=1)
    assert n==1,'siege baseline'
    f.write_text(s)
    f=ui/'field_formation.js'
    patch(f,"import { assetFor }","import { assetFor, batch8Foot }")
    patch(f,"(y - s * .66).toFixed(1)","(y - s * batch8Foot(src)).toFixed(1)")
    patch(f,"y + dy - s * .66","y + dy - s * batch8Foot(foe)")
    # Report the visual review honestly: contact sheets reviewed as previews, in-game checks remain necessary.
    (docs/'batch8-battle-install.json').write_text(js([r for r in manifest if '/miniatures/' in r['path']])+'\n')
    P('tests/batch8_pose_selection.test.mjs').write_text("""import test from 'node:test';
import assert from 'node:assert/strict';
import {batch8Foot,batch8Vehicle,batch8PoseViews} from '../honor-of-empires/web/src/lab/bc06_assets.js';
test('damaged vehicle pose cannot appear until loss is reported',()=>{
 for(const url of ['/miniatures/land/land_modern_armor.webp','/miniatures/naval/naval_battleship.webp','/miniatures/air/air_prop_fighter.webp','/miniatures/orbital/orbital_cruiser.webp']){
  assert.ok(batch8Vehicle(url));assert.ok(!batch8PoseViews(url,false).includes('288'));assert.ok(batch8PoseViews(url,true).includes('288'));
 }
 assert.equal(batch8Foot('/miniatures/land/land_ancient_spear.webp'),243/256);
 assert.equal(batch8Foot('/miniatures/air/air_prop_fighter.webp'),.5);
});
""")
elif args.part=='map':
    p=stage/'map_armies/hoe-army-culture-atlas.webp'
    assert p.stat().st_size<=2000000
    copy(p,assets/'map_armies'/p.name)
    (docs/'batch8-map-install.json').write_text(js([r for r in manifest if r['path'].startswith('map_armies/')])+'\n')
