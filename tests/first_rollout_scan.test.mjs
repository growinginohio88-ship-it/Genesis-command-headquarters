import test from 'node:test';import assert from 'node:assert/strict';import {existsSync,readFileSync} from 'node:fs';
import {headcount} from '../honor-of-empires/web/src/data/numbers.js';
import {pruneLeagues} from '../honor-of-empires/web/src/sim/administration.js';
import {migratePortraits} from '../honor-of-empires/web/src/data/portrait_library.js';
const src=p=>readFileSync(new URL('../honor-of-empires/web/src/'+p,import.meta.url),'utf8');

test('people and soldiers are written the way a player reads them',()=>{
  for(const [k,text] of [[0,'0k'],[1.5,'1.5k'],[34.4,'34.4k'],[850,'850k'],[999.7,'1.0M'],[6000,'6.0M'],[6812.4,'6.8M'],[45600,'45.6M'],[1.2e6,'1.2B'],[-2500,'−2.5M']])assert.equal(headcount(k),text);
  assert.doesNotMatch(src('ui/game_ui.js'),/costText\([^)]*\)\}k</,'a price never ends in a stray k');
  assert.doesNotMatch(src('ui/realm_overview.js'),/\+ 'k'/);
});

test('a fallen nation leaves every pact, bloc and assembly',()=>{
  const s={civilizations:{a:{alive:true},b:{alive:false},c:{alive:true}},organisations:{o1:{id:'o1',kind:'defence',founder:'b',members:['b','a','c']},o2:{id:'o2',kind:'trade',founder:'b',members:['b']},o3:{id:'o3',kind:'world',members:['a','c']}}};
  const untouched=s.organisations.o3.members;pruneLeagues(s);
  assert.deepEqual(s.organisations.o1.members,['a','c']);assert.equal(s.organisations.o1.founder,'a');
  assert.equal(s.organisations.o2,undefined);assert.equal(s.organisations.o3.members,untouched);
});

test('a face is for life: saving, loading and deaths never change it',()=>{
  const civ={id:'x',eraId:'medieval',cultureId:'european',people:'Plains People'};
  const s={civilizations:{x:civ},greatPeople:{}};
  for(let i=0;i<40;i++)s.greatPeople['gp-'+String(i).padStart(4,'0')]={id:'gp-'+String(i).padStart(4,'0'),civId:'x',alive:true,cultureId:'european',name:'N'+i,portraitPresentation:'male'};
  migratePortraits(s);const faces=()=>Object.values(s.greatPeople).map(g=>g.portraitId);const first=faces();assert.ok(first.every(Boolean));
  for(let i=0;i<25;i++)s.greatPeople['gp-'+String(i).padStart(4,'0')].alive=false;
  migratePortraits(s);migratePortraits(JSON.parse(JSON.stringify(s)));assert.deepEqual(faces(),first);
});

test('faith carries the cross in great people, the menu, the systems page and the towns',()=>{
  assert.ok(existsSync(new URL('../honor-of-empires/web/src/assets/ui/cross.svg',import.meta.url)));
  assert.ok(existsSync(new URL('../honor-of-empires/web/src/assets/map_sprites/towns/badge_faith_cross.webp',import.meta.url)));
  assert.match(src('ui/great_people_page.js'),/k === 'faith' \? 'ui\/cross\.svg'/);
  assert.match(src('ui/ui_map.js'),/faith: 'faith'/);assert.match(src('ui/town_art.js'),/faith:'faith_cross'/);
  assert.match(src('ui/systems_map.js'),/name: 'Faith', mark: '✝'/);
});

test('fleets at sea stand on the Command map, at finite points',async()=>{
  const {ZONES}=await import('../honor-of-empires/web/src/sim/sea.js');
  assert.match(src('ui/command_room.js'),/x: z\.cx, y: z\.cy/);
  for(const z of ZONES.values())assert.ok(Number.isFinite(z.cx)&&Number.isFinite(z.cy),z.id);
});

test('picture buttons share one emblem size and one square',()=>{
  const css=src('ui/final_polish.css'),ui=src('ui/game_ui.js');assert.ok(existsSync(new URL('../honor-of-empires/web/src/assets/ui/lens.svg',import.meta.url)));
  assert.match(css,/phase7-square>:is\(\.hammer,\.lens/);
  assert.match(ui,/p7Icon\('helmet'\)\}GARRISON/);assert.match(ui,/p7Icon\('expand'\)\}EXPAND/);
});

test('stores, prices and incomes are shown in the real quantities of the age, and only once',async()=>{
  const U=await import('../honor-of-empires/web/src/data/real_units.js');const plain=s=>s.replaceAll(U.DONE,'');
  assert.equal(U.amount('coal',64),'64');
  try{
    U.setRealUnits(U.columnOf('modern',1930,'modern'),2);
    assert.equal(plain(U.amount('coal',91)),'91M');assert.equal(plain(U.amount('gold',6851)),'685M');assert.equal(U.amount('influence',211),'211');assert.equal(U.amount('manpower',6812),'6.8M');
    for(const [a,b] of [['+2 wood/yr','+4,000 wood a turn'],['costs 1,038 gold','costs 104M gold'],['Not enough gold (60 available)','Not enough gold (6M available)'],['+10% gold','+10% gold'],['2 coal mines','2 coal mines'],['In 1930 gold ran out','In 1930 gold ran out'],['level 3 stone walls','level 3 stone walls']]){const r=U.realText(a);assert.equal(plain(r),b);assert.equal(U.realText(r),r,'never twice: '+a);}
    U.setRealUnits(U.columnOf('medieval'),1);assert.equal(plain(U.amount('stone',100)),'10k');
    // no age may make a nation look poorer than the age before
    for(const id of ['gold','food','wood','stone','iron','coal','oil']){let last=0;for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){U.setRealUnits(U.columnOf(era),1);assert.ok(U.lotOf(id)>=last,id+' '+era);last=U.lotOf(id);}}
  }finally{U.setRealUnits(null);}
});

test('a great power opens with fuller yards than a small state',async()=>{
  const {historicalRealms}=await import('../honor-of-empires/web/src/sim/world.js');const {Session,previewWorld}=await import('../honor-of-empires/web/src/sim/session.js');
  const n=historicalRealms('modern',1930).find(x=>x.name==='United States');const settings={difficulty:'Classic',aiDensity:'Full',eventsMode:'Standard',startingResources:'Standard',customTraits:[],startEra:'modern',startYear:1930,seed:5,placement:'Realistic',nationSize:'Historical',selectedNationId:n.id,people:n.people,aiMix:'Balanced Mix'};
  const p=previewWorld(settings),s=Session.newGame({settings,people:n.people,playerName:n.name,homelandId:p.eligible[0],seed:p.seed,world:p.world}),of=name=>s.state.resources[Object.values(s.state.civilizations).find(c=>c.displayName===name).id];
  assert.ok(of('United States').coal>=60);assert.ok(of('Luxembourg').coal<=10);assert.ok(of('German Reich').iron>of('Luxembourg').iron*3);
  const {folkScale}=await import('../honor-of-empires/web/src/sim/effects.js'),at=name=>{const t=Object.values(s.state.territories).find(t=>s.state.cities[t.id]?.name===name);return t.pop*folkScale(s.state,t);};
  assert.ok(at('New York')>at('California')*1.8);assert.ok(at('California')<7000);
});

test('no page is called What Affects What',()=>{
  for(const f of ['ui/realm_overview.js','ui/game_ui.js','ui/page_help.js'])assert.doesNotMatch(src(f),/what affects/i);
  assert.match(src('ui/systems_map.js'),/National Stability/);
  assert.match(src('ui/game_ui.js'),/Rename city">✎<\/button><button class="phase6-pencil see-city"/);
});

test('a province of millions is never called a village',async()=>{
  const {cityRank}=await import('../honor-of-empires/web/src/data/rules.js');
  assert.equal(cityRank(1,'medieval'),'Village');assert.equal(cityRank(1,'modern'),'Small City');assert.equal(cityRank(5,'modern'),'Metropolis');
});
