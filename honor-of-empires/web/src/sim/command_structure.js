/**
 * Honor of Empires — Build 3.2 Command Structure, Junior Commanders,
 * Tech-Driven Army Capacity, 5-Stage Visual Army Size, & Unified War Stats.
 */
import { TRAIT_BY_ID } from '../data/cultures.js';
import { FRONT, UNIT_BY_ID, TECH_BY_ID } from '../data/rules.js';
import { isDroneUnit } from './warfare_24.js';

/** Max Junior Commander slots unlocked by technology:
 *  0 in Ancient/Bronze -> 2 in Iron Age (iron_working) -> 4 in Industrial/WW2 (telegraph). */
export function maxJuniorCommanders(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('telegraph') || known.includes('combined_arms')) return 4;
  if (known.includes('iron_working') || known.includes('statecraft')) return 2;
  return 0;
}

/** Max combat unit stacks an army can hold, expanding strictly with military organization tech. */
export function maxArmyUnits(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('neural_command') || known.includes('orbital_mechanics')) return { cap: 48, label: 'Field Army', unitWord: 'divisions' };
  if (known.includes('combined_arms')) return { cap: 36, label: 'Field Army', unitWord: 'divisions' };
  if (known.includes('telegraph') || known.includes('conscription')) return { cap: 28, label: 'Army Corps', unitWord: 'divisions' };
  if (known.includes('military_drill')) return { cap: 20, label: 'Army', unitWord: 'regiments' };
  if (known.includes('feudalism')) return { cap: 16, label: 'Army', unitWord: 'banners' };
  if (known.includes('iron_working')) return { cap: 12, label: 'Legion', unitWord: 'cohorts' };
  if (known.includes('bronze_working')) return { cap: 8, label: 'Warhost', unitWord: 'warbands' };
  return { cap: 6, label: 'Warband', unitWord: 'warbands' };
}

/** Dedicated Support Unit attachment slots per army, kept outside combat stack limits once unlocked by tech. */
export function maxSupportUnits(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  if (known.includes('neural_command') || known.includes('orbital_mechanics')) return 5;
  if (known.includes('combined_arms')) return 4;
  if (known.includes('telegraph') || known.includes('conscription')) return 3;
  if (known.includes('military_drill') || known.includes('feudalism')) return 2;
  if (known.includes('totems') || known.includes('burial_rites') || known.includes('the_wheel') || known.includes('brick_kilns') || known.includes('temple_rites') || known.includes('iron_working')) return 1;
  return 0;
}

/** Tech-driven army organization capabilities for the evolving Command & Army Group UI. */
export function organizationCapabilities(state, civId) {
  const known = state?.research?.[civId]?.known || [];
  const { cap, label, unitWord } = maxArmyUnits(state, civId);
  const supportCap = maxSupportUnits(state, civId);
  const jrCap = maxJuniorCommanders(state, civId);
  const hasWings = known.includes('iron_working') || known.includes('feudalism') || known.includes('statecraft');
  const hasRegiments = known.includes('military_drill');
  const hasDivisions = known.includes('telegraph') || known.includes('conscription');
  const hasSquads = known.includes('combined_arms') || known.includes('neural_command') || known.includes('orbital_mechanics');
  const tier = hasSquads ? 4 : hasDivisions ? 3 : hasRegiments ? 2 : hasWings ? 1 : 0;
  return {
    tier, cap, label, unitWord, supportCap, jrCap,
    canSplitHalf: true,
    canDetachWing: hasWings || hasRegiments || hasDivisions || hasSquads,
    canSplitRegiments: hasRegiments || hasDivisions || hasSquads,
    canGroupOOB: hasRegiments || hasDivisions || hasSquads,
    canSplitDivisions: hasDivisions || hasSquads,
    canDetachSquad: hasDivisions || hasSquads,
    canAssignFront: known.includes('trench_warfare') || known.includes('mechanized_warfare'),
  };
}

/** 5-Stage visual army size tier (1..5) based on combat units relative to tech-driven army cap (excludes separate support slots). */
export function armySizeTier(state, army) {
  if (!army?.units) return 1;
  const cnt = Object.entries(army.units).reduce((a, [u, b]) => a + (UNIT_BY_ID[u]?.role === 'support' ? 0 : (b || 0)), 0);
  if (cnt <= 1) return 1;
  const { cap } = maxArmyUnits(state, army.owner);
  const ratio = cnt / Math.max(4, cap);
  if (ratio >= 0.80) return 5;
  if (ratio >= 0.58) return 4;
  if (ratio >= 0.36) return 3;
  if (ratio >= 0.18) return 2;
  return 1;
}

/** Assign a Great Person as an off-map Junior Commander (commands assigned subordinate formations). */
export function assignJuniorCommander(state, civId, armyId, gpId) {
  const cap = maxJuniorCommanders(state, civId);
  if (cap <= 0) return { ok: false, reason: 'Requires Iron Working (Iron Age) to unlock Junior Commanders.' };
  const army = state.armies?.[armyId];
  const gp = state.greatPeople?.[gpId];
  if (!army || army.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!gp || gp.civId !== civId || !gp.alive) return { ok: false, reason: 'Commander not available.' };
  if (gp.role && gp.role!=='none' && gp.role!=='junior_commander') return {ok:false,reason:'Return this officer to reserve before reassignment.'};
  if (gp.assignment && gp.assignment!==armyId) return {ok:false,reason:'Return this officer to reserve before reassignment.'};
  if (army.generalId === gpId) return { ok: false, reason: 'Already commanding this army as Main General.' };
  army.juniorIds = [...new Set(army.juniorIds || [])].filter(id => id!==army.generalId&&validOfficer(state,army,id)&&state.greatPeople[id].role==='junior_commander');
  if (army.juniorIds.includes(gpId)) return { ok: false, reason: 'Already assigned as a Junior Commander here.' };
  if (army.juniorIds.length >= cap) return { ok: false, reason: `Maximum ${cap} Junior Commanders reached (${cap === 2 ? 'research Telegraph for 4' : 'cap reached'}).` };

  // Release from any prior assignment
  for (const other of Object.values(state.armies || {})) {
    if (other.generalId === gpId) other.generalId = null;
    if (other.juniorIds?.includes(gpId)) other.juniorIds = other.juniorIds.filter(x => x !== gpId);
  }
  gp.role = 'junior_commander';
  gp.assignment = armyId;
  army.juniorIds.push(gpId);
  return { ok: true, summary: `${gp.name} assigned as Junior Commander of ${army.name} (assigned a subordinate command).` };
}

/** Remove a Junior Commander from an army. */
export function removeJuniorCommander(state, civId, armyId, gpId) {
  const army = state.armies?.[armyId];
  if (!army || army.owner !== civId) return { ok: false, reason: 'Army not found.' };
  army.juniorIds = (army.juniorIds || []).filter(x => x !== gpId);
  const gp = state.greatPeople?.[gpId];
  if (gp && gp.civId===civId && gp.assignment === armyId && gp.role==='junior_commander') { gp.role = 'none'; gp.assignment = null; }
  return { ok: true, summary: 'Junior Commander reassigned to reserve.' };
}

/** Aggregate combat bonus % from attached Junior Commanders (weighted by assigned personnel). */
export function juniorCommandersBonusPct(state, army, { attacking = false, siege = false } = {}) {
  if (!army?.juniorIds?.length) return 0;
  let total = 0;
  for (const gpId of army.juniorIds) {
    const gp = state.greatPeople?.[gpId];
    if (!gp || !gp.alive) continue;
    const g = TRAIT_BY_ID[gp.trait]?.general || {};
    const cRank = Math.max(1, Math.min(10, gp.commanderRank || (1 + Math.floor((gp.xp || 0) / 2))));
    const raw = (cRank - 1) * 3 + (attacking ? (g.attackPct || 0) : (g.defensePct || 0)) + (siege ? (g.siege || 0) : 0);
    total += raw * officerForceShare(state,army,gpId);
  }
  return Math.round(total);
}

/** Auto-promote highest-ranked Junior Commander if the Main General dies or is missing. */
export function promoteJuniorIfGeneralLost(state, army, newsFn) {
  if (!army?.juniorIds?.length) return;
  const cur = army.generalId ? state.greatPeople?.[army.generalId] : null;
  if (cur && cur.alive) return;
  const aliveJrs = army.juniorIds.map(id => state.greatPeople?.[id]).filter(g => g && g.alive);
  if (!aliveJrs.length) { army.juniorIds = []; return; }
  aliveJrs.sort((a, b) => (b.commanderRank || 1) - (a.commanderRank || 1) || (b.xp || 0) - (a.xp || 0));
  const heir = aliveJrs[0];
  army.juniorIds = army.juniorIds.filter(id => id !== heir.id);
  army.generalId = heir.id;
  heir.role = 'general';
  heir.assignment = army.id;
  newsFn?.({ kind: 'military', text: `${heir.name} steps up from Junior Command to lead ${army.name}!`, civIds: [army.owner], importance: 2 });
}

/** Record battle wins, defeats, KIA inflicted/suffered & captives on Nation, Army, General & Junior Commanders. */
export function recordBattleStats(state, { attArmies, defArmies, attackerId=null,defenderId=null,attackerWins, attKia, defKia, captives }) {
  const bump = (obj, won, kiaInflicted, kiaSuffered, caps) => {
    if (!obj) return;
    obj.stats = {wins:0,defeats:0,kiaInflicted:0,kiaSuffered:0,captives:0,...obj.stats};
    if (won) obj.stats.wins++;
    else obj.stats.defeats++;
    obj.stats.kiaInflicted += Math.round(kiaInflicted || 0);
    obj.stats.kiaSuffered += Math.round(kiaSuffered || 0);
    obj.stats.captives += Math.round(caps || 0);
  };
  const attCivs = new Set([...attArmies.map(a=>a.owner),attackerId].filter(Boolean));
  const defCivs = new Set([...defArmies.map(a=>a.owner),defenderId].filter(Boolean));
  for (const cid of attCivs) bump(state.civilizations?.[cid], attackerWins, defKia, attKia, attackerWins ? captives : 0);
  for (const cid of defCivs) bump(state.civilizations?.[cid], !attackerWins, attKia, defKia, !attackerWins ? captives : 0);

  const shareA = Math.max(1, attArmies.length);
  const shareD = Math.max(1, defArmies.length);
  // Senior staff receive credit once per battle, proportional to participating subordinate armies.
  for(const [forces,won,inflicted,suffered,cap] of [[attArmies,attackerWins,defKia,attKia,attackerWins?captives:0],[defArmies,!attackerWins,attKia,defKia,!attackerWins?captives:0]])for(const f of Object.values(state.fronts||{})){
    const commander=frontCommander(state,f),count=forces.filter(a=>a.owner===f.owner&&f.armies?.includes(a.id)).length;if(!commander||!count)continue;
    const share=count/Math.max(1,forces.length);bump(commander,won,inflicted*share,suffered*share,cap*share);
    commander.xp=(commander.xp||0)+(won?.7:.25);commander.commanderRank=Math.max(1,Math.min(10,1+Math.floor(commander.xp/2)));
  }
  for (const a of attArmies) {
    bump(a, attackerWins, defKia / shareA, attKia / shareA, attackerWins ? captives / shareA : 0);
    if (a.generalId) bump(state.greatPeople?.[a.generalId], attackerWins, defKia / shareA, attKia / shareA, attackerWins ? captives / shareA : 0);
    for (const jid of a.juniorIds || []) {
      const j = state.greatPeople?.[jid];
      if (j && j.alive) {
        bump(j, attackerWins, (defKia / shareA) * officerForceShare(state,a,jid), (attKia / shareA) * officerForceShare(state,a,jid), 0);
        j.xp = (j.xp || 0) + (attackerWins ? 1.0 : 0.4);
        j.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(j.xp / 2)));
      }
    }
  }
  for (const d of defArmies) {
    bump(d, !attackerWins, attKia / shareD, defKia / shareD, !attackerWins ? captives / shareD : 0);
    if (d.generalId) bump(state.greatPeople?.[d.generalId], !attackerWins, attKia / shareD, defKia / shareD, !attackerWins ? captives / shareD : 0);
    for (const jid of d.juniorIds || []) {
      const j = state.greatPeople?.[jid];
      if (j && j.alive) {
        bump(j, !attackerWins, (attKia / shareD) * officerForceShare(state,d,jid), (defKia / shareD) * officerForceShare(state,d,jid), 0);
        j.xp = (j.xp || 0) + (!attackerWins ? 1.0 : 0.4);
        j.commanderRank = Math.max(1, Math.min(10, 1 + Math.floor(j.xp / 2)));
      }
    }
  }
}

/** Determine Intelligence Tier (1..3) that player has on a foreign nation for the Known Nations Stats tab. */
export function intelTierFor(state, playerId, targetId) {
  if (playerId === targetId) return 3;
  const key = [playerId, targetId].sort().join('|');
  const rel = state.diplomacy?.[key];
  const spyUntil = state.spyReveals?.[playerId]?.[targetId];
  const spyOn = spyUntil != null && spyUntil > (state.turn || 0);
  const known = state.research?.[playerId]?.known || [];
  if (spyOn || rel?.intelligenceSharing || rel?.status === 'alliance' || known.includes('satellite_recon') || known.includes('orbital_mechanics')) return 3;
  if (rel?.trade || known.includes('radar') || known.includes('statecraft')) return 2;
  return 1;
}

const ERA_MEN = { ancient: 500, bronze: 600, iron: 800, medieval: 1000, renaissance: 2000, industrial: 10000, modern: 12000, future: 10000 };
export const menPerUnit = (u) => { if (isDroneUnit(u)) return 0; const d = UNIT_BY_ID[u]; return d?.men ?? (d?.levy ? 1000 : ERA_MEN[TECH_BY_ID[d?.requires]?.era] ?? 500); };

/** Technology sets organizational capacity; existing recruits retain their own equipment-era scale. */
export function formationLabel(state,army){
  const ids=Object.keys(army?.units||{}).filter(u=>army.units[u]>0);
  if(army?.levyUntil||ids.length&&ids.every(u=>UNIT_BY_ID[u]?.levy))return 'Levies';
  if(ids.length&&ids.every(u=>UNIT_BY_ID[u]?.naval))return 'Fleet';
  if(ids.length&&ids.every(isDroneUnit))return 'Drone Group';
  if(ids.length&&ids.every(u=>UNIT_BY_ID[u]?.air))return 'Air Group';
  const label=maxArmyUnits(state,army?.owner).label,men=armyPersonnel(army);
  if(label==='Army Corps'||label==='Field Army')return men>=80000?'Field Army':men>=20000?'Army Corps':'Army';
  return label;
}
export function recruitFormation(unitId){
  const d=UNIT_BY_ID[unitId];if(!d)return 'Formation';
  if(d.naval)return 'Naval unit';if(d.air)return 'Air wing';if(d.levy||unitId==='militia')return 'Levy';
  // Preserve historically named equipment formations; a phalanx is a specific spear formation, not a universal command tier.
  if(unitId==='hoplites'||unitId==='phalangites'||/phalanx/i.test(d.name))return 'Phalanx';
  if(/cohort/i.test(d.name)||unitId==='legionaries'||unitId==='praetorian_guard')return 'Cohort';
  const explicit=d.name.match(/\b(company|battalion|regiment|brigade|division|corps|squadron|banner|retinue)\b/i);
  const era=d.era||TECH_BY_ID[d.requires]?.era||'ancient',men=menPerUnit(unitId);
  if(explicit&&!['industrial','modern','future'].includes(era))return explicit[0][0].toUpperCase()+explicit[0].slice(1).toLowerCase();
  if(era==='ancient')return 'Warband';if(era==='bronze')return 'Warband';if(era==='iron')return 'Cohort';
  if(era==='medieval')return 'Company';if(era==='renaissance')return men>=1000?'Regiment':'Battalion';
  return men>=8000?'Division':men>=3000?'Brigade':men>=800?'Battalion':'Company';
}
/** Keep the cultural name, but reconcile inconsistent modern echelon words to paid headcount. */
export function recruitDisplayName(unitId,name){const d=UNIT_BY_ID[unitId],text=name||d?.name||unitId;if(!d||d.naval||d.air||d.levy)return text;const era=d.era||TECH_BY_ID[d.requires]?.era;return ['industrial','modern','future'].includes(era)?text.replace(/\b(company|battalion|regiment|brigade|division|corps)\b/i,recruitFormation(unitId)):text;}
export function armyPersonnel(army,ready=false){
  return Object.entries(army?.units||{}).reduce((n,[u,count])=>n+Math.round(Math.max(0,count)*menPerUnit(u)*(ready?Math.max(0,Math.min(1,army.hp?.[u]??1)):1)),0);
}
function validOfficer(state,army,id){const p=state.greatPeople?.[id];return !!(p?.alive&&p.civId===army.owner&&p.assignment===army.id);}
export function commandGroups(state,army){
  if(!army)return [];
  const cap=maxJuniorCommanders(state,army.owner),label=formationLabel(state,army),max=['Fleet','Air Group','Drone Group'].includes(label)?Math.max(8,Math.ceil(maxArmyUnits(state,army.owner).cap/2)):maxArmyUnits(state,army.owner).cap;
  const entries=Object.entries(army.units||{}).filter(([id,n])=>UNIT_BY_ID[id]&&Number.isFinite(n)&&n>0);
  const count=entries.reduce((n,[,v])=>n+Math.floor(v),0);
  const officers=[...new Set(army.juniorIds||[])].filter(id=>id!==army.generalId&&validOfficer(state,army,id)).slice(0,cap);
  const needed=Math.min(cap+1,Math.max(1,Math.ceil(count/Math.max(1,Math.ceil(max/(cap+1))))));
  const slots=Math.min(Math.max(1,count),Math.max(needed,officers.length+1));
  const groups=Array.from({length:slots},(_,i)=>({id:i,officerId:i===0?(validOfficer(state,army,army.generalId)?army.generalId:null):(officers[i-1]||null),units:{},personnel:0,ready:0,stacks:0}));
  // Assign whole paid stacks, balanced by actual personnel. No extra unit state or duplication.
  entries.sort((a,b)=>menPerUnit(b[0])-menPerUnit(a[0])||a[0].localeCompare(b[0]));
  for(const [u,n] of entries)for(let i=0;i<Math.floor(n);i++){
    const g=groups.reduce((best,x)=>x.personnel<best.personnel||x.personnel===best.personnel&&x.stacks<best.stacks?x:best,groups[0]);
    g.units[u]=(g.units[u]||0)+1;g.stacks++;g.personnel+=menPerUnit(u);
  }
  const allocated={};
  for(const g of groups)for(const [u,n] of Object.entries(g.units)){const before=allocated[u]||0,per=menPerUnit(u)*Math.max(0,Math.min(1,army.hp?.[u]??1));g.ready+=Math.round((before+n)*per)-Math.round(before*per);allocated[u]=before+n;}
  return groups;
}
export function officerForceShare(state,army,id){
  const groups=commandGroups(state,army),total=groups.reduce((n,g)=>n+g.personnel,0),stacks=groups.reduce((n,g)=>n+g.stacks,0);
  const g=groups.find(g=>g.officerId===id);return g?(total>0?g.personnel/total:stacks>0?g.stacks/stacks:0):0;
}
export function commandCoordinationPenalty(state,army){
  const groups=commandGroups(state,army);
  if(groups.length<=1||formationLabel(state,army)==='Levies')return 0;
  const people=groups.reduce((n,g)=>n+g.personnel,0),key=people?'personnel':'stacks',total=groups.reduce((n,g)=>n+g[key],0);if(!total)return 0;
  // Only vacant subordinate commands incur a bounded coordination penalty.
  return Math.min(8,8*groups.slice(1).filter(g=>!g.officerId).reduce((n,g)=>n+g[key],0)/total);
}
/** AI may fill vacant subordinate commands with existing reserve personnel only. */
export function staffAiCommands(state){
  const reserve=new Map();
  for(const gp of Object.values(state.greatPeople||{}))if(gp.alive&&(!gp.role||gp.role==='none')&&!gp.assignment){
    const list=reserve.get(gp.civId)||[];list.push(gp);reserve.set(gp.civId,list);
  }
  for(const list of reserve.values())list.sort((a,b)=>(b.commanderRank||1)-(a.commanderRank||1)||(b.xp||0)-(a.xp||0)||a.id.localeCompare(b.id));
  for(const army of Object.values(state.armies||{})){
    if((state.civilizations?.[army.owner]?.isPlayer&&!state.civilizations[army.owner].gpAutomation)||!army.generalId||!['Warband','Warhost','Legion','Army','Army Corps','Field Army','Fleet','Air Group'].includes(formationLabel(state,army)))continue;
    const list=reserve.get(army.owner);if(!list?.length)continue;
    const vacancies=commandGroups(state,army).slice(1).filter(g=>!g.officerId).length;
    for(let i=0;i<vacancies&&list.length;i++)assignJuniorCommander(state,army.owner,army.id,list.shift().id);
  }
}

/** Army groups are persistent front records. Multiple groups divide one enemy border into disjoint sectors. */
export function frontSectorAssignment(fronts,territoryIds,point){
  const active=fronts.filter(f=>f.armies?.length).slice().sort((a,b)=>a.id.localeCompare(b.id));
  const result=Object.fromEntries(active.map(f=>[f.id,[]]));if(!active.length)return result;
  const anchors=active.map(f=>point(f.sectorAnchor));
  for(const [i,id] of [...new Set(territoryIds)].sort().entries()){
    const p=point(id);let best=Infinity,choices=[];
    for(let j=0;j<active.length;j++){
      const a=anchors[j],dist=p&&a?Math.hypot(p.lx-a.lx,p.ly-a.ly):Infinity;
      if(dist<best){best=dist;choices=[j];}else if(dist===best)choices.push(j);
    }
    const selected=choices[i%choices.length]??i%active.length;
    result[active[selected].id].push(id);
  }
  return result;
}
export function frontCommander(state,front){
  const gp=state.greatPeople?.[front?.commanderId];return gp?.alive&&gp.civId===front.owner&&gp.role==='front_commander'&&gp.assignment===front.id?gp:null;
}
export function frontCommandCapacity(state,front){
  const gp=frontCommander(state,front),known=state.research?.[front.owner]?.known||[];
  return 3+(known.includes('combined_arms')?2:0)+(known.includes('neural_command')?2:0)+Math.floor((gp?.commanderRank||1)/3);
}
/** The staff plan of an army's front (Total War): extra strength in the attack only. See FRONT.plan. */
export function frontPlanMultiplier(state,army){
  const f=army&&Object.values(state.fronts||{}).find(x=>x.owner===army.owner&&x.armies?.includes(army.id));
  return 1+Math.max(0,Math.min(FRONT.plan.max,Number(f?.plan)||0))/100;
}
export function frontCommandMultiplier(state,army){
  const f=Object.values(state.fronts||{}).find(x=>x.owner===army.owner&&x.armies?.includes(army.id));if(!f)return 1;
  const count=f.armies.filter(id=>state.armies[id]?.owner===f.owner).length,gp=frontCommander(state,f);
  const over=Math.max(0,count-frontCommandCapacity(state,f));
  return 1-Math.min(.08,over*.015)-(!gp&&count>2?.03:0)+(gp?Math.min(.04,Math.max(0,(gp.commanderRank||1)-1)*.004):0);
}
export function releaseFrontCommander(state,front){
  const gp=state.greatPeople?.[front?.commanderId];if(gp?.assignment===front.id&&gp.role==='front_commander'){gp.role='none';gp.assignment=null;}if(front)delete front.commanderId;
}
export function staffFrontCommands(state){
  for(const front of Object.values(state.fronts||{})){
    if(!front.armies?.some(id=>state.armies[id]?.owner===front.owner)){releaseFrontCommander(state,front);continue;}
    if(frontCommander(state,front))continue;delete front.commanderId;
    const civ=state.civilizations?.[front.owner];if(!civ||!civ.alive||(civ.isPlayer&&!civ.gpAutomation)||front.armies.length<2)continue;
    const gp=Object.values(state.greatPeople||{}).filter(p=>p.alive&&p.civId===front.owner&&(!p.role||p.role==='none')&&!p.assignment).sort((a,b)=>(b.commanderRank||1)-(a.commanderRank||1)||a.id.localeCompare(b.id))[0];
    if(gp){gp.role='front_commander';gp.assignment=front.id;front.commanderId=gp.id;}
  }
}
