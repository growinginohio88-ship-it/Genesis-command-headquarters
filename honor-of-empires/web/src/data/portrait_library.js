// Painted Great People library. All slots use the eight exact game eras.
import { presentationForName } from './person_identity.js';
import { peopleOf, legendPeople } from './nation_names.js';
import { looksOf, lookOf, dressSuits, paintedFor, PAINTED_PEOPLES } from './portrait_looks.js';
import { TERRITORIES, IS_ISLES } from './active_map.js';
import { islesFace } from './isles_portraits.js';
let places=null;const countryOf=id=>(places??=new Map(TERRITORIES.map(t=>[t.id,t.country]))).get(id);
import { legendFor, legendById } from './legend_catalog.js';
import { normalizeFigureName } from './great_people.js';
// Replacement roster names are not aliases for already recruited historical people.
function savedLegend(gp){
 const exact=legendById(gp?.legendId);if(exact)return exact;
 const name=gp?.portraitName??gp?.name??'';const row=legendFor(name);
 return row&&normalizeFigureName(row.name)===normalizeFigureName(name)?row:null;
}
import { PORTRAIT_MANIFEST } from './portrait_manifest.js';
export const PORTRAIT_ERAS = ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const GROUPS = ['woodland','mountain','plains','coastal','desert','arctic'];
// Faces painted for named peoples (ART-WO-032): pools of their own, reached only through a person's people.
const PEOPLES = Object.keys(PAINTED_PEOPLES);
// The supplied paintings are tagged by six broad art groups, not 23 historical cultures.
// The mapping is explicit and remains subject to visual review.
const CULTURE_GROUP = {nile:'desert',mesopotamian:'desert',levantine:'coastal',anatolian:'mountain',aegean:'coastal',italic:'mountain',iberian:'coastal',berber:'desert',celtic:'woodland',germanic:'woodland',balkan:'mountain',steppe:'plains',iranian:'mountain',indic:'plains',sinitic:'plains',east_asian:'woodland',austronesian:'coastal',bantu:'woodland',mesoamerican:'woodland',andean:'mountain',american:'plains',arctic:'arctic',oceanian:'coastal'};
export function portraitGroup(gp,civ) {
  const culture=String(gp?.cultureId||civ?.cultureId||'').toLowerCase();
  if(GROUPS.includes(gp?.portraitCultureGroup))return gp.portraitCultureGroup;
  if(GROUPS.includes(culture))return culture;
  const people=String(civ?.people||'').toLowerCase().replace(/ people$/,'').trim();
  return CULTURE_GROUP[culture]|| (GROUPS.includes(people)?people:null);
}
/** Named paintings that do not show the person they are named after; a fitting one takes their place. */
const MISCAST=new Set(['legend_future_plains_premier_chen']);
const byId = new Map(), pools = new Map(), named = new Map();
for(const row of PORTRAIT_MANIFEST){
  if(!row.id||!row.file||!PORTRAIT_ERAS.includes(row.era)||!(GROUPS.includes(row.culture)||PEOPLES.includes(row.culture)))continue;
  if(row.named){
    const legend=legendById(row.id);
    // Keep original art files for provenance, but never select a painting from a superseded era.
    if(row.artEligible!==true||!legend?.artEligible||legend.homeEra!==row.era||MISCAST.has(row.id))continue;
    named.set(row.id,row);
  }else{
    const key=row.era+'|'+row.culture+'|'+row.presentation;
    if(!pools.has(key))pools.set(key,[]);
    pools.get(key).push(row);
  }
  byId.set(row.id,row);
}
for(const pool of pools.values())pool.sort((a,b)=>a.id.localeCompare(b.id));
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
/** The people a person belongs to: fixed at birth, so nobody changes face when a border or a capital moves. */
export function folkOf(gp,civ){
 if(gp?.historical){const row=savedLegend(gp),people=row&&legendPeople(row.nation,row.cultureId);if(people)return people;}
 if(gp?.folk)return gp.folk;
 const culture=String(gp?.cultureId||civ?.cultureId||'').toLowerCase();
 return civ?.capitalId?peopleOf(civ,countryOf(civ.capitalId),culture,hash(gp?.portraitSeed??gp?.id??'')):culture;
}
/** The paintings that suit a person: the right look first, dressed for the right climate. A small choice borrows from the age next door. */
const suited=new Map();
function castFor(folk,era,group,presentation){
 const key=[folk,era,group,presentation].join('|');if(suited.has(key))return suited.get(key);
 const looks=looksOf(folk);let out=null;
 if(looks){
  const own=e=>PEOPLES.flatMap(g=>pools.get(e+'|'+g+'|'+presentation)||[]).filter(r=>paintedFor(r.id,folk));
  const from=(e,extra)=>own(e).concat(GROUPS.filter(g=>dressSuits(folk,g)).flatMap(g=>pools.get(e+'|'+g+'|'+presentation)||[]).filter(r=>(looks+extra).includes(lookOf(r.id)||'?')));
  out=from(era,looks==='K'?'':'X');
  const i=PORTRAIT_ERAS.indexOf(era);
  for(const e of [PORTRAIT_ERAS[i+1],PORTRAIT_ERAS[i-1],PORTRAIT_ERAS[i+2],PORTRAIT_ERAS[i-2]])if(out.length<3&&e&&(PORTRAIT_ERAS.indexOf(e)>4)===(i>4))out=out.concat(from(e,''));
  if(!out.length)out=null;
 }
 suited.set(key,out);return out;
}
/** Faces for a nation whose own pool is used up: the same look, sex and dress from the ages next door, nearest first.
 *  They are taken only when every fitting face of the age is already on somebody alive, before any face is shown twice. */
const spares=new Map();
function spareFor(folk,era,group,presentation,pool){
 const key=[folk,era,group,presentation].join('|');if(spares.has(key))return spares.get(key);
 const i=PORTRAIT_ERAS.indexOf(era),seen=new Set(pool.map(r=>r.id)),out=[];
 for(const step of [1,2]){
  const rows=[PORTRAIT_ERAS[i+step],PORTRAIT_ERAS[i-step]].filter(e=>e&&(PORTRAIT_ERAS.indexOf(e)>4)===(i>4))
   .flatMap(e=>castFor(folk,e,group,presentation)||(looksOf(folk)?[]:pools.get(e+'|'+group+'|'+presentation)||[])).filter(r=>!seen.has(r.id)&&seen.add(r.id)&&Math.abs(PORTRAIT_ERAS.indexOf(r.era)-i)<=2);
  if(rows.length)out.push(rows);
 }
 spares.set(key,out);return out;
}
function identity(gp,civ) {
 const culture=gp?.cultureId||civ?.cultureId||'';
 const name=gp?.portraitName??gp?.name??'';
 const legend=gp?.historical===true?(savedLegend(gp)):null;
 const born=gp?.portraitEra||civ?.eraId||legend?.homeEra||'ancient';
 const home=legend?.homeEra;
 const validHome=home&&PORTRAIT_ERAS.indexOf(home)<=PORTRAIT_ERAS.indexOf(born);
 const era=validHome?home:born;
 const exact=validHome?named.get(legend.id):null;
 const presentation=legend?.presentation||gp?.portraitPresentation||presentationForName(culture,name)||(hash(gp?.id||gp?.serial||name)%5===0?'female':'male');
 const group=legend?.artGroup||portraitGroup(gp,civ);
 const safe=PORTRAIT_ERAS.includes(era)?era:'ancient';
 const folk=exact?null:folkOf(gp,civ),pool=exact?[exact]:(castFor(folk,safe,group,presentation)||pools.get(safe+'|'+group+'|'+presentation)||[]);
 return {group,era:safe,presentation,exact,pool,spare:exact?[]:spareFor(folk,safe,group,presentation,pool)};
}
export function choosePortrait(gp,civ,living=[],visible=[]) {
  const {pool,spare}=identity(gp,civ);
  if(!pool.length)return null;
  if([pool,...spare].some(rows=>rows.some(r=>r.id===gp?.portraitId)))return gp.portraitId;
  const own=new Map(),other=new Map();
  for(const g of living)if(g.alive!==false&&g.id!==gp.id&&g.portraitId)own.set(g.portraitId,(own.get(g.portraitId)||0)+1);
  for(const g of visible)if(g.alive!==false&&g.id!==gp.id&&g.civId!==gp.civId&&g.portraitId)other.set(g.portraitId,(other.get(g.portraitId)||0)+1);
  const seed=String(gp.portraitSeed??gp.id??gp.serial??gp.name)+'|'+String(gp.civId||'');
  const open=[pool,...spare].find(rows=>rows.some(r=>!own.has(r.id)))||pool.concat(...spare);
  return open.slice().sort((a,b)=>(own.get(a.id)||0)-(own.get(b.id)||0)||(other.get(a.id)||0)-(other.get(b.id)||0)||hash(seed+a.id)-hash(seed+b.id)||a.id.localeCompare(b.id))[0].id;
}
export function assignPortrait(gp,civ,living=[],visible=[]){
  if(!gp)return null;
  const info=identity(gp,civ);
  gp.portraitEra ||= info.era;
  gp.portraitPresentation ||= info.presentation;
  gp.portraitCultureGroup ||= info.group;
  gp.folk ||= folkOf(gp,civ);
  const id=choosePortrait(gp,civ,living,visible);
  if(id)gp.portraitId=id;
  return id;
}
/** Two people of one nation who share a painting are told apart once, when a campaign begins or an older save is opened.
 *  After that a face is for life: it must not change because someone else died or because the game was saved. */
export function migratePortraits(state,civId=null){
  const groups=new Map();
  for(const g of Object.values(state.greatPeople||{})){
    if(g.historical){const legend=savedLegend(g);if(legend){state.recruitedLegendIds??={};state.recruitedLegendIds[legend.id]=true;}}
    if(!g.alive||(civId!==null&&g.civId!==civId))continue;
    if(!groups.has(g.civId))groups.set(g.civId,[]);
    groups.get(g.civId).push(g);
  }
  for(const [id,people] of groups){
    const civ=state.civilizations?.[id];if(!civ)continue;
    people.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    const allocated=[];
    for(const g of people){
      if(!state.facesSettled&&g.portraitId&&allocated.some(p=>p.portraitId===g.portraitId)){
        const {pool,spare}=identity(g,civ);
        if(pool.concat(...spare).some(row=>!allocated.some(p=>p.portraitId===row.id)))delete g.portraitId;
      }
      assignPortrait(g,civ,allocated);allocated.push(g);
    }
  }
  if(civId===null)state.facesSettled=true;
}
export function portraitDescriptor(gp,civ){
  const painted=IS_ISLES&&islesFace(gp?.portraitName??gp?.name,gp?.age);
  if(painted)return {src:painted,group:portraitGroup(gp,civ),faceIdx:1,variant:0,uniqueIndex:hash(painted),style:'',named:true,artGap:false};
  const {group,pool:first,spare}=identity(gp,civ),pool=first.concat(...spare);
  const id=pool.some(r=>r.id===gp?.portraitId)?gp.portraitId:choosePortrait(gp||{},civ);
  const row=byId.get(id);
  return {src:row?'./src/assets/great_people/'+row.file:'./src/assets/great_people/vacant.webp',group,faceIdx:row?pool.indexOf(row)+1:0,variant:0,uniqueIndex:row?hash(row.id):0,style:'',named:!!row?.named,artGap:!row};
}
export const paintingPresentation=id=>byId.get(id)?.presentation||null;
