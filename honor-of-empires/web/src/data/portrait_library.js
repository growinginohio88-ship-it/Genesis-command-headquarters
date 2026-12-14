// Painted Great People library. All slots use the eight exact game eras.
import { presentationForName } from './person_identity.js';
import { PORTRAIT_MANIFEST } from './portrait_manifest.js';
export const PORTRAIT_ERAS = ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const GROUPS = ['woodland','mountain','plains','coastal','desert','arctic'];
// The supplied paintings are tagged by six broad art groups, not 23 historical cultures.
// The mapping is explicit and remains subject to visual review.
const CULTURE_GROUP = {nile:'desert',mesopotamian:'desert',levantine:'coastal',anatolian:'mountain',aegean:'coastal',italic:'mountain',iberian:'coastal',berber:'desert',celtic:'woodland',germanic:'woodland',balkan:'mountain',steppe:'plains',iranian:'mountain',indic:'plains',sinitic:'plains',east_asian:'woodland',austronesian:'coastal',bantu:'woodland',mesoamerican:'woodland',andean:'mountain',american:'plains',arctic:'arctic',oceanian:'coastal'};
export function portraitGroup(gp,civ) {
  const culture=String(gp?.cultureId||civ?.cultureId||'').toLowerCase();
  if(GROUPS.includes(culture))return culture;
  const people=String(civ?.people||'').toLowerCase().replace(/ people$/,'').trim();
  return CULTURE_GROUP[culture]|| (GROUPS.includes(people)?people:null);
}
const byId = new Map(), pools = new Map(), named = new Map();
for(const row of PORTRAIT_MANIFEST){
  if(!row.id||!row.file||!PORTRAIT_ERAS.includes(row.era)||!GROUPS.includes(row.culture))continue;
  if(row.named){
    if(row.reviewed!==true||row.era_verified!==true||!row.historical_culture_id)continue;
    named.set(row.historical_culture_id+'|'+row.named,row);
  }else{
    const key=row.era+'|'+row.culture+'|'+row.presentation;
    if(!pools.has(key))pools.set(key,[]);
    pools.get(key).push(row);
  }
  byId.set(row.id,row);
}
for(const pool of pools.values())pool.sort((a,b)=>a.id.localeCompare(b.id));
function hash(s){let h=2166136261;for(const c of String(s)){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
function identity(gp,civ) {
  const culture=gp?.cultureId||civ?.cultureId||'';
  const name=gp?.portraitName??gp?.name??'';
  const n=gp?.historical===true?named.get(culture+'|'+name):null;
  const era=gp?.portraitEra||civ?.eraId||'ancient';
  const exact=n&&PORTRAIT_ERAS.indexOf(n.era)<=PORTRAIT_ERAS.indexOf(era)?n:null;
  const presentation=gp?.portraitPresentation||presentationForName(culture,name)||(hash(gp?.id||name)%5===0?'female':'male');
  const group=portraitGroup(gp,civ);
  return {group,era,presentation,exact,pool:exact?[exact]:(pools.get(era+'|'+group+'|'+presentation)||[])};
}
export function choosePortrait(gp,civ,living=[],visible=[]) {
  const {pool}=identity(gp,civ);
  if(!pool.length)return null;
  if(pool.some(r=>r.id===gp?.portraitId))return gp.portraitId;
  const own=new Map(),other=new Map();
  for(const g of living)if(g.alive!==false&&g.id!==gp.id&&g.portraitId)own.set(g.portraitId,(own.get(g.portraitId)||0)+1);
  for(const g of visible)if(g.alive!==false&&g.id!==gp.id&&g.civId!==gp.civId&&g.portraitId)other.set(g.portraitId,(other.get(g.portraitId)||0)+1);
  const seed=String(gp.id||gp.name)+'|'+String(gp.civId||'');
  return pool.slice().sort((a,b)=>(own.get(a.id)||0)-(own.get(b.id)||0)||(other.get(a.id)||0)-(other.get(b.id)||0)||hash(seed+a.id)-hash(seed+b.id)||a.id.localeCompare(b.id))[0].id;
}
export function assignPortrait(gp,civ,living=[],visible=[]){
  if(!gp)return null;
  gp.portraitEra ||= civ?.eraId||'ancient';
  const id=choosePortrait(gp,civ,living,visible);
  if(id)gp.portraitId=id;
  return id;
}
export function migratePortraits(state,civId=null){
  const groups=new Map();
  for(const g of Object.values(state.greatPeople||{})){
    if(!g.alive||(civId!==null&&g.civId!==civId))continue;
    if(!groups.has(g.civId))groups.set(g.civId,[]);
    groups.get(g.civId).push(g);
  }
  for(const [id,people] of groups){
    const civ=state.civilizations?.[id];if(!civ)continue;
    people.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    for(const g of people)assignPortrait(g,civ,people);
  }
}
export function portraitDescriptor(gp,civ){
  const {group,pool}=identity(gp,civ);
  const id=pool.some(r=>r.id===gp?.portraitId)?gp.portraitId:choosePortrait(gp||{},civ);
  const row=byId.get(id);
  return {src:row?'./src/assets/great_people/'+row.file:'',group,faceIdx:row?pool.indexOf(row)+1:0,variant:0,uniqueIndex:row?hash(row.id):0,style:'',named:!!row?.named,artGap:!row};
}
export const paintingPresentation=id=>byId.get(id)?.presentation||null;
