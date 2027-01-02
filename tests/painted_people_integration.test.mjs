import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PORTRAIT_MANIFEST } from '../honor-of-empires/web/src/data/portrait_manifest.js';
import { LEGEND_MANIFEST } from '../honor-of-empires/web/src/data/legend_manifest.js';
import { legendFor, legendTrait, legendEraEligible, eligibleLegends, legendCandidate } from '../honor-of-empires/web/src/data/legend_catalog.js';
import { assignPortrait, portraitDescriptor, PORTRAIT_ERAS, migratePortraits } from '../honor-of-empires/web/src/data/portrait_library.js';
import { CULTURE_NAMES } from '../honor-of-empires/web/src/data/great_people.js';
import { personAttributes } from '../honor-of-empires/web/src/sim/person_attributes.js';
const groups=['woodland','mountain','plains','coastal','desert','arctic'];
const root='honor-of-empires/web/src/assets/great_people/';
const all=new Map(PORTRAIT_MANIFEST.map(r=>[r.id,r]));
test('full imported library is present and contains no exact duplicates',()=>{
  const generic=PORTRAIT_MANIFEST.filter(r=>!r.named&&r.order!=='ART-WO-032'),peoples=PORTRAIT_MANIFEST.filter(r=>r.order==='ART-WO-032');
  assert.equal(peoples.length,174);
  assert.equal(generic.length,1296);assert.equal(LEGEND_MANIFEST.length,661);
  const legends=new Map(LEGEND_MANIFEST.map(r=>[r.id,r]));
  const named=PORTRAIT_MANIFEST.filter(r=>r.named);
  const retained=named.filter(r=>!legends.get(r.id)?.artEligible);
  // Five superseded paintings remain on disk for provenance but are not eligible for use.
  assert.deepEqual(retained.map(r=>r.id).sort(),[
    'legend_bronze_mountain_topa_inca_yupanqui','legend_bronze_mountain_viracocha_inca',
    'legend_industrial_arctic_georgy_zhukov','legend_industrial_coastal_isoroku_yamamoto',
    'legend_industrial_plains_dwight_d_eisenhower'
  ].sort());
  assert.equal(named.length-retained.length,LEGEND_MANIFEST.filter(r=>r.artEligible).length);
  assert.equal(PORTRAIT_MANIFEST.length,generic.length+peoples.length+named.length);
  for(const r of named)assert.ok(legends.has(r.id),r.id);
  assert.equal(all.size,PORTRAIT_MANIFEST.length);
  const hashes=new Set();
  for(const row of PORTRAIT_MANIFEST){
    const file=readFileSync(root+row.file),hash=createHash('sha256').update(file).digest('hex');
    assert.equal(file.toString('ascii',8,12),'WEBP');assert.equal(file.length,row.bytes);assert.equal(hash,row.sha256);assert.ok(!hashes.has(hash));hashes.add(hash);
  }
  for(const e of PORTRAIT_ERAS)for(const g of groups)for(const s of ['male','female'])assert.equal(generic.filter(r=>r.era===e&&r.culture===g&&r.presentation===s).length,s==='male'?22:5);
});
test('faces painted for a people are given to that people only (ART-WO-032)',()=>{
 const used=folk=>{const out=new Set();for(const era of PORTRAIT_ERAS)for(const sex of ['male','female'])for(let i=0;i<60;i++){const gp={id:folk+i,civId:'n',folk,cultureId:'sinitic',portraitPresentation:sex,alive:true,portraitSeed:i},living=[];assignPortrait(gp,{cultureId:'sinitic',eraId:era},living);out.add(gp.portraitId);}return [...out];};
 const korean=used('korean'),japanese=used('japanese'),indian=used('indian'),english=used('english'),american=used('american_us');
 assert.ok(korean.includes('gp_industrial_east_asian_m11'));assert.ok(!japanese.includes('gp_industrial_east_asian_m11'),'a Korean hat stays Korean');
 assert.ok(indian.some(x=>x.includes('_south_asian_')));assert.ok(!indian.some(x=>/_(east_asian|southeast_asian|african)_/.test(x)));
 for(const list of [english,american])assert.ok(!list.some(x=>/_(east_asian|south_asian|southeast_asian|middle_eastern|african)_/.test(x)));
});
// A people with no painted face in an age borrows its own people's face from the next age, never another people's.
const nearAge=(a,b)=>{const i=PORTRAIT_ERAS.indexOf(a),j=PORTRAIT_ERAS.indexOf(b);return Math.abs(i-j)<=2&&(i>4)===(j>4)};
test('all 661 legends have an eligible home-era script and a historically informed game trait',()=>{
 for(const row of LEGEND_MANIFEST){
  assert.ok(legendTrait(row),row.name);assert.ok(CULTURE_NAMES[row.cultureId],row.name);
  assert.equal(legendFor(row.name).id,row.id);
  for(const era of PORTRAIT_ERAS){
    const h=PORTRAIT_ERAS.indexOf(row.homeEra),e=PORTRAIT_ERAS.indexOf(era);
    assert.equal(legendEraEligible(row,era),row.fictional?era==='future':e>=h&&e<=h+1&&era!=='future',row.name+' '+era);
  }
  const candidates=eligibleLegends({era:row.homeEra,cultureId:row.cultureId,nationNames:[row.nation],used:new Set()});
  assert.ok([...candidates.roster,...candidates.local].some(r=>r.id===row.id),row.name);
  const blocked=eligibleLegends({era:row.homeEra,cultureId:row.cultureId,nationNames:[row.nation],used:new Set([row.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()])});
  const c=legendCandidate(row,123);
  assert.equal(c.portraitEra,row.homeEra);assert.equal(c.portraitPresentation,row.presentation);
  const gp={...c,id:'gp-123',civId:'x',alive:true,careerXp:30};
  assert.deepEqual(personAttributes(gp),personAttributes(c));
  assignPortrait(gp,{cultureId:row.cultureId,eraId:row.homeEra});
  const art=portraitDescriptor(gp,{cultureId:row.cultureId,eraId:row.homeEra});
  const actual=all.get(gp.portraitId);
  assert.ok(actual,row.name);assert.ok(row.artEligible?actual.era===row.homeEra:nearAge(actual.era,row.homeEra),row.name+' '+actual.era);assert.equal(actual.presentation,row.presentation);
  if(row.id==='legend_future_plains_premier_chen'){assert.equal(art.named,false);continue}// his painting shows somebody else
  assert.equal(art.named,row.artEligible,row.name);
  if(row.artEligible)assert.equal(gp.portraitId,row.id);
  else assert.ok(gp.folk,row.name+' has a people whose look decides the face');
 }
});
test('60 consecutive recruits per culture and era use unused faces first and preserve their identity',()=>{
 for(const cultureId of Object.keys(CULTURE_NAMES))for(const era of PORTRAIT_ERAS)for(const presentation of ['male','female']){
  const civ={cultureId,eraId:era},living=[],counts=new Map();let repeated=false;
  for(let i=0;i<60;i++){
   const gp={id:'person-'+i,civId:'nation',cultureId,portraitPresentation:presentation,alive:true,portraitSeed:i};
   assert.ok(assignPortrait(gp,civ,living));if(counts.has(gp.portraitId))repeated=true;else assert.ok(!repeated,'a new face appeared after a repeat');counts.set(gp.portraitId,(counts.get(gp.portraitId)||0)+1);living.push(gp);
   const a=portraitDescriptor(gp,civ),row=all.get(gp.portraitId);
   assert.ok(row&&!row.named);assert.ok(nearAge(row.era,era));assert.equal(row.presentation,presentation);assert.equal(a.style,'');
   assert.equal(portraitDescriptor({...gp,name:'renamed',role:'general'},{...civ,eraId:'future'}).src,a.src);
  }
  assert.ok(Math.max(...counts.values())-Math.min(...counts.values())<=1);
 }
});
test('old saves migrate deterministic faces; historical persons from later ages never leak into early-era saves',()=>{
 const make=()=>({greatPeople:Object.fromEntries(Array.from({length:8},(_,i)=>['g'+i,{id:'g'+i,civId:'a',cultureId:'italic',portraitPresentation:'male',alive:true,name:'Marcus Fabius'}])),civilizations:{a:{cultureId:'italic',eraId:'iron'}}});
 const a=make(),b=make();migratePortraits(a);migratePortraits(b);
 assert.deepEqual(a,b);assert.equal(new Set(Object.values(a.greatPeople).map(g=>g.portraitId)).size,8);
 const bad={historical:true,name:'Marie Curie',portraitEra:'ancient',cultureId:'germanic',id:'old-save'};
 const art=portraitDescriptor(bad,{cultureId:'germanic',eraId:'ancient'});
 assert.ok(!art.named);assert.ok(art.src.includes('gp_ancient_'));
});
test('known historical issues are not silently reintroduced',()=>{
 assert.equal(legendFor('Qajaa').name,'Eberbing');
 assert.equal(legendFor('Eberbing').homeEra,'industrial');
 assert.equal(legendFor('Narmer').homeEra,'bronze');
 assert.equal(legendFor('Yang Liwei').name,'Qian Xuesen');
 assert.equal(legendTrait(legendFor('Julius Caesar')),'tactician');
 assert.equal(legendTrait(legendFor('Marie Curie')),'scholar');
 assert.equal(legendTrait(legendFor('Isoroku Yamamoto')),'admiral');
 assert.ok(!existsSync('honor-of-empires/web/src/assets/portraits/woodland_01.webp'));
});
