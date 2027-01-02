/** Report committed changes, not attack multipliers. Population is in people;
 * troops include wounded/removed strength, not necessarily KIA. Structure damage
 * is measured in actual condition points, not fictitious numbers of buildings. */
import { BUILDING_BY_ID } from '../data/rules.js';
import { folkScale } from './effects.js';
import { countArmiesMen } from './battle_reports.js';
export function strikeSnapshot(s,tid,owner=s.territories[tid]?.owner,allForces=false){
 const t=s.territories[tid],c=s.cities?.[tid];
 const forces=Object.values(s.armies||{}).filter(a=>a.territoryId===tid&&(allForces||a.owner===owner));
 const q=s.production?.[tid]?.queue?.[0];
 return {population:Math.round(Math.max(0,t?.pop||0)*folkScale(s,t,owner)*1000),troops:countArmiesMen(forces),garrison:countArmiesMen([{units:c?.garrison||{},hp:c?.garrisonHp||{}}]),walls:c?.walls||0,wallHp:c?.walls?(c.wallHp??100):0,cityDamage:c?.damage||0,buildings:[...(c?.buildings||[])],ruins:!!c?.ruins,works:{...(t?.fieldWorks||{})},roads:Math.min(1,t?.roads||0),rail:(t?.roads||0)>=2?1:0,transportDamage:t?.transportDamage||0,buildingDamage:c?.bombardBuildingDamage||0,devastation:t?.devastation||0,work:q?.yearsLeft||0,qid:q?.qid};
}
export function strikeDamage(before,after){
 const drop=(k)=>Math.max(0,before[k]-after[k]),rise=(k)=>Math.max(0,after[k]-before[k]);
 const remaining=[...after.buildings],buildings=[];for(const id of before.buildings){const i=remaining.indexOf(id);if(i<0)buildings.push(BUILDING_BY_ID[id]?.name||id);else remaining.splice(i,1);}
 const works=Object.entries(before.works).filter(([k,v])=>v&&(!after.works[k]||Number(after.works[k])<Number(v))).map(([k,v])=>({name:k.replaceAll('_',' '),levels:Math.max(1,Number(v)-(Number(after.works[k])||0))}));
 return {populationLost:drop('population'),troopsLost:drop('troops'),garrisonLost:drop('garrison'),wallLevelsLost:drop('walls'),wallDamage:drop('wallHp'),cityDamage:rise('cityDamage'),buildingsDestroyed:buildings,worksDestroyed:works,roadLevelsLost:drop('roads'),railLevelsLost:drop('rail'),transportDamage:rise('transportDamage'),buildingDamage:rise('buildingDamage'),devastation:rise('devastation'),workDelayed:before.qid===after.qid?rise('work'):0,cityRuined:!before.ruins&&after.ruins};
}
export function damageText(d,{compact=false}={}){
 if(!d)return 'Damage not recorded';
 const n=x=>Math.round(x).toLocaleString('en-US'),p=x=>Number(x.toFixed(x<1?1:0)||.1).toLocaleString('en-US'),parts=[];
 if(d.populationLost)parts.push(n(d.populationLost)+' population lost');
 if(d.troopsLost||d.garrisonLost)parts.push(n(d.troopsLost+d.garrisonLost)+' troops lost'+(!compact&&d.garrisonLost?' ('+n(d.garrisonLost)+' garrison)':''));
 if(d.cityRuined)parts.push('City ruined');
 if(d.buildingsDestroyed?.length)parts.push(n(d.buildingsDestroyed.length)+' buildings destroyed'+(compact?'':': '+d.buildingsDestroyed.join(', ')));
 if(d.worksDestroyed?.length)parts.push(d.worksDestroyed.map(w=>n(w.levels)+' '+w.name+' lost').join(', '));
 if(d.wallLevelsLost)parts.push(n(d.wallLevelsLost)+' wall levels destroyed');else if(d.wallDamage)parts.push(p(d.wallDamage)+' wall damage points');
 if(d.cityDamage&&!d.cityRuined)parts.push(p(d.cityDamage)+' city damage points');
 if(d.roadLevelsLost)parts.push(n(d.roadLevelsLost)+' road levels lost');if(d.railLevelsLost)parts.push(n(d.railLevelsLost)+' rail levels lost');
 if(d.transportDamage)parts.push(p(d.transportDamage)+' transport damage points');if(d.buildingDamage)parts.push(p(d.buildingDamage)+' building damage points');if(d.workDelayed)parts.push(p(d.workDelayed)+' construction work delayed');if(d.devastation)parts.push(p(d.devastation)+' countryside damage points');
 return (compact?parts.slice(0,3):parts).join(' · ')||'No recorded damage';
}
