import { militaryBranch } from '../data/military_ranks.js';
/**
 * Honor of Empires — Build 3.4 Deep Strategic Systems
 *  1. Supply Lines & Logistics Reach (2 tiles base, 4 with Supply/Logistics, coastal fleet link, global Orbital Tether)
 *  2. Naval Shore Bombardment (+15% coastal attack from offshore heavy warships)
 *  3. War Exhaustion (0–100% home-front pressure from prolonged wars & Somme-scale casualties)
 *  4. Hall of Heroes & Gold-Star Commander Skills (unlocked at 1★ Gold General / Rank 6)
 *  5. 1-Tap Army Battle Plans (Standard, Flank & Encircle, Hold the Line, Shock Assault)
 */
import { terr } from './world.js';
import { withStillWorld, stillMemo, ties } from './still.js';
import { zonesOf, isZone, navalSupplyPath, activeNavalFleet } from './sea.js';
import { UNIT_BY_ID, PEOPLES } from '../data/rules.js';
import { civMods } from './effects.js';
/** How fast war exhaustion builds for this nation (governments, laws, leaders, techs: warExhaustionPct). */
export function weGainMult(state, civId) { return Math.max(0.25, 1 + (civMods(state, civId).warExhaustionPct || 0) / 100); }
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';

/** A formation carries its own plan (27 Dec 2026): one choice for the player instead of two that sounded alike. The plan
 *  joins in when its technology is known, so the same formation grows stronger with the ages. */
export const PLAN_OF_TACTIC = {
  flank: 'flank_encircle', hold: 'hold_line', spear_wall: 'hold_line', shield_wall: 'hold_line', trench_defense: 'hold_line', defense_in_depth: 'hold_line',
  charge: 'shock_assault', armored_breakthrough: 'shock_assault', breaking_barrage: 'shock_assault', creeping_barrage: 'shock_assault',
};
export const BATTLE_PLANS = {
  standard: {
    id: 'standard', name: 'Standard', icon: '⚔',
    atkPct: 0, defPct: 0, siegePct: 0, casMult: 1.0,
    desc: 'Balanced formation with standard casualties.',
  },
  flank_encircle: {
    id: 'flank_encircle', name: 'Flank & Encircle', icon: '↻', requires: 'chivalry',
    atkPct: 16, cavArmorBonus: 8, defPct: -5, siegePct: 0, casMult: 1.15,
    desc: '+16% attack (up to +24% with Cavalry/Armor share), −5% defense, +15% casualties.',
  },
  hold_line: {
    id: 'hold_line', name: 'Hold the Line', icon: '🛡', requires: 'chivalry',
    atkPct: -10, defPct: 20, siegePct: -10, casMult: 0.80,
    desc: '+20% defense, −20% casualties, −10% attack.',
  },
  shock_assault: {
    id: 'shock_assault', name: 'Shock Assault', icon: '💥', requires: 'total_war',
    atkPct: 15, defPct: -10, siegePct: 25, casMult: 1.22,
    desc: '+15% attack, +25% siege & breakthrough, +22% casualties.',
  },
};

export const GOLD_SKILLS = {
  siege_master:    { id: 'siege_master',    name: 'Siege Master',    icon: '🏰', siegePct: 18, atkPct: 6,  defPct: 0,  casMult: 1.0,  text: '+18% Siege, +6% Attack' },
  armor_spearhead: { id: 'armor_spearhead', name: 'Blitz Commander', icon: '⚡', siegePct: 5,  atkPct: 16, defPct: 0,  casMult: 1.0,  text: '+16% Attack, +5% Siege' },
  iron_defender:   { id: 'iron_defender',   name: 'Iron Defender',   icon: '🛡', siegePct: 0,  atkPct: 0,  defPct: 18, casMult: 0.88, text: '+18% Defence, −12% Casualties' },
};

const LOGISTICS_IDS = new Set(['supply_train', 'ox_supply_train', 'quartermaster_train', 'logistics_battalion']);
const HEAVY_BOMBARD_RE = /dreadnought|battleship|aegis_cruiser|carrier|bomb_ketch|man_of_war|void_cruiser|aegis_orbital/;

/** Real land sources and a bounded corridor. Frozen UI snapshots may safely cache paths;
 * mutable combat state is always queried fresh after ownership or army movement changes. */
const supplyCache=new WeakMap();
const DEPOTS=new Set(['storehouse','barracks','harbor']);
function calculateArmySupply(state,army) {
  const tid=army?.territoryId,cid=army?.owner;
  const result=(supplied,kind,path=[])=>({supplied,kind,path});
  if(!tid||!cid)return result(false,'unknown');
  if(isZone(tid)){const path=navalSupplyPath(state,cid,tid);return path?result(true,'sea',path):result(false,'cut',[tid]);}
  const territory=state.territories?.[tid];
  if(!territory)return result(false,'unknown');
  if((territory.orbitalBlockadeUntil||0)>(state.turn||0))return result(false,'orbital_blockade',[tid]);
  const relations=new Map();
  const relation=id=>{if(id===cid)return 'own';let r=relations.get(id);if(r===undefined){r=state.diplomacy?.[cid<id?cid+'|'+id:id+'|'+cid]?.status??null;relations.set(id,r);}return r;};
  const friendly=id=>['own','alliance'].includes(relation(state.territories?.[id]?.owner));
  const hostile=stillMemo(state,'hostile:'+cid,()=>{const hostile=new Set(),known=ties(state);if(known&&!known.war.has(cid))return hostile;for(const a of Object.values(state.armies||{}))if(a.owner!==cid&&relation(a.owner)==='war'&&Object.entries(a.units||{}).some(([u,n])=>n>0&&!UNIT_BY_ID[u]?.naval&&!UNIT_BY_ID[u]?.air))hostile.add(a.territoryId);return hostile;});
  const blocked=id=>hostile.has(id)||(state.territories?.[id]?.orbitalBlockadeUntil||0)>(state.turn||0);
  const source=id=>{
    if(!friendly(id)||blocked(id))return false;
    const t=state.territories[id],city=state.cities?.[id];
    if(city?.ruins||city?.siege)return false;
    if(state.civilizations?.[t.owner]?.capitalId===id&&city)return true;
    return !!city?.buildings?.some(b=>DEPOTS.has(b)&&(b!=='harbor'||!t.blockadedBy));
  };
  if(source(tid))return result(true,'local',[tid]);
  if((army.dropSupplyUntil||0)>state.turn)return result(true,'orbital',[tid]);
  if(territory.terrain==='desert'&&Object.entries(army.units||{}).every(([u,n])=>!(n>0)||UNIT_BY_ID[u]?.desertSupply))return result(true,'local',[tid]);
  if(army.returnSupplyUntil>state.turn&&state.civilizations?.[cid]?.exile?.armyId===army.id)return result(true,'orbital',[tid]);
  const units=army.units||{};
  if((units.orbital_logistics_u||0)>0&&state.research?.[cid]?.known?.includes('orbital_logistics')&&(state.space?.[cid]?.colonies||[]).some(col=>col.arriveTurn<=state.turn)&&(state.resources?.[cid]?.helium3||0)>0)return result(true,'orbital',[tid]);
  const hasLog=Object.keys(units).some(u=>units[u]>0&&LOGISTICS_IDS.has(u));
  const yam=CULTURAL_PILLARS[state.civilizations?.[cid]?.people]?.extraSupplyReach||0;
  const woodland=territory.terrain==='woodland'&&PEOPLES[state.civilizations?.[territory.owner]?.people]?.effects?.enemySupplyPct;
  const exposed=Math.max(1,Math.floor(((hasLog?4:2)+(territory.roads>=1?1:0)+yam)*(woodland&&territory.owner!==cid?0.8:1)));
  // Coastal expeditions retain the existing real sea-lane and operational harbor rules.
  const zones=zonesOf(tid)||[];
  if(zones.length)for(const fleet of Object.values(state.armies||{})){
    if(!['own','alliance'].includes(relation(fleet.owner))||!zones.includes(fleet.territoryId)||!activeNavalFleet(fleet))continue;
    const path=navalSupplyPath(state,cid,fleet.territoryId);if(path)return result(true,'sea',[tid,...path]);
  }
  // An expedition can cross a limited number of neutral tiles; connected friendly corridors
  // may stretch across the homeland. Hostile control/armies and orbital blockades cut them.
  const queue=[{id:tid,open:friendly(tid)?0:1,depth:0}],visited=new Map([[tid,friendly(tid)?0:1]]),parent=new Map();
  let found=null;
  for(let i=0;i<queue.length&&i<1600;i++){
    const {id,open,depth}=queue[i];if(depth>=64)continue;
    for(const n of terr(id)?.adj||[]){
      const t=state.territories?.[n];
      if(!t||blocked(n)||(!friendly(n)&&t.owner))continue;
      const nextOpen=open+(friendly(n)?0:1);
      if(nextOpen>exposed||(visited.get(n)??Infinity)<=nextOpen)continue;
      visited.set(n,nextOpen);parent.set(n,id);
      if(source(n)){found=n;break;}
      queue.push({id:n,open:nextOpen,depth:depth+1});
    }
    if(found)break;
  }
  if(found){const path=[found],seen=new Set(path);while(path[0]!==tid){const n=parent.get(path[0]);if(!n||seen.has(n))break;seen.add(n);path.unshift(n);}if(path[0]===tid)return result(true,'land',path);}
  return result(false,territory.blockadedBy?'port_blockade':'cut',[tid]);
}
export function armySupplyStatus(state,army){
  if(!Object.isFrozen(state))return calculateArmySupply(state,army);
  let cache=supplyCache.get(state);if(!cache){cache=new WeakMap();supplyCache.set(state,cache);}
  if(!army||typeof army!=='object')return calculateArmySupply(state,army);
  if(!cache.has(army))cache.set(army,calculateArmySupply(state,army));return cache.get(army);
}
export function isArmyInSupply(state, army) {return armySupplyStatus(state,army).supplied;}
/** Stored supply reserve drains across two turns, resets on relief, never double ticks. */
export function refreshArmySupply(state,army){
  const supplied=isArmyInSupply(state,army),turn=state.turn||0;
  if(supplied){army.supplyCutTurns=0;army.lowSupply=false;}
  else {if(army.lastSupplyTurn!==turn)army.supplyCutTurns=Math.min(3,(army.supplyCutTurns||0)+1);army.lowSupply=true;}
  army.lastSupplyTurn=turn;return supplied;
}

/** Check if friendly/allied heavy warships offshore provide Shore Bombardment (+15% coastal attack). */
export function hasShoreBombardment(state, civId, tid) {
  if (!tid || isZone(tid)) return false;
  const zs = zonesOf(tid) || [];
  if (!zs.length) return false;
  for (const f of Object.values(state.armies || {})) {
    if (!zs.includes(f.territoryId)) continue;
    const allied = f.owner === civId || state.diplomacy?.[[civId, f.owner].sort().join('|')]?.status === 'alliance';
    if (!allied) continue;
    if (Object.entries(f.units || {}).some(([u, n]) => n > 0 && UNIT_BY_ID[u]?.naval && HEAVY_BOMBARD_RE.test(u))) {
      return true;
    }
  }
  return false;
}

/** Set an army's 1-tap Tactical Battle Plan (via commitImmediate). */
export function setArmyBattlePlan(state, civId, armyId, planId) {
  const a = state.armies?.[armyId];
  if (!a || a.owner !== civId) return { ok: false, reason: 'Army not found.' };
  if (!BATTLE_PLANS[planId]) return { ok: false, reason: 'Unknown battle plan.' };
  const plan = BATTLE_PLANS[planId];
  if(planId!=='standard' && Object.entries(a.units||{}).some(([u,n])=>n>0&&(UNIT_BY_ID[u]?.naval||UNIT_BY_ID[u]?.air)))return {ok:false,reason:'Land battle plans do not apply to fleets or air groups.'};
  if (plan.requires && !state.research?.[civId]?.known?.includes(plan.requires)) return { ok: false, reason: `Requires ${plan.requires.replaceAll('_', ' ')}.` };
  a.battlePlan = planId;
  return { ok: true, summary: `${a.name} battle plan set to ${plan.name}.` };
}

/** Unlock a Gold-Star Specialty Skill when a Commander reaches Rank 6 (1★ Gold General). */
export function ensureGoldCommanderSkill(gp) {
  if (!gp || gp.goldSkill) return;
  const rank = gp.commanderRank || 1;
  if (rank < 6) return;
  const keys = Object.keys(GOLD_SKILLS);
  const hash = String(gp.id || gp.name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  gp.goldSkill = keys[hash % keys.length];
}

/** Archive a fallen/retired ranked Commander into the nation's permanent Hall of Heroes. */
export function archiveFallenHero(state, gp, yearStr = '') {
  if (!gp || !gp.civId) return;
  const rank = gp.commanderRank || 1;
  const wins = gp.stats?.wins || 0;
  if (rank < 2 && wins < 1 && !gp.historical) return;
  state.hallOfHeroes ??= {};
  state.hallOfHeroes[gp.civId] ??= [];
  if (state.hallOfHeroes[gp.civId].some(h => h.id === gp.id)) return;
  state.hallOfHeroes[gp.civId].unshift({
    id: gp.id,
    name: gp.name,
    trait: gp.trait,
    commanderRank: rank,
    rankTrack: gp.role==='junior_commander'?'officer':'commander',
    rankEra: state.civilizations?.[gp.civId]?.eraId,
    rankCulture: state.civilizations?.[gp.civId]?.cultureId,
    rankGovernment: state.civilizations?.[gp.civId]?.government,
    rankBranch: militaryBranch(state.armies?.[gp.assignment],UNIT_BY_ID),
    goldSkill: gp.goldSkill || null,
    wins,
    defeats: gp.stats?.defeats || 0,
    kiaInflicted: gp.stats?.kiaInflicted || 0,
    year: yearStr || `Turn ${state.turn || 0}`,
  });
  if (state.hallOfHeroes[gp.civId].length > 30) state.hallOfHeroes[gp.civId].length = 30;
}

/** Update War Exhaustion (0–100) for all living nations each turn + mark low-supply armies. */
export function updateWarDepthTurn(state) {
  // 1. Update army supply flags
  withStillWorld(state, () => { for (const a of Object.values(state.armies || {})) refreshArmySupply(state,a); });
  // 2. Update War Exhaustion (0..100)
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive || civ.isTribe) continue;
    const atWarNow = Object.entries(state.diplomacy || {}).some(([k, r]) => r.status === 'war' && k.split('|').includes(civ.id));
    let we = civ.warExhaustion || 0;
    if (atWarNow) {
      const hasMedia = Object.values(state.cities || {}).some(c => state.territories?.[c.territoryId]?.owner === civ.id && c.buildings?.includes('media_network'));
      const highFervor = (state.religion?.[civ.id]?.fervor || 0) >= 70;
      we = Math.min(100, we + (hasMedia ? 1.5 : 2.5) * (highFervor ? 0.5 : 1) * weGainMult(state, civ.id));
    } else {
      // the same things that steady a nation at war help it recover in peace
      we = Math.max(0, we - 5 * Math.min(2, 2 - weGainMult(state, civ.id)));
    }
    civ.warExhaustion = Math.round(we * 10) / 10;
  }
}

/** Add War Exhaustion from battle casualties (scales by era so Somme-level losses visibly strain the home front). */
export function addBattleWarExhaustion(state, civId, kia) {
  const civ = state.civilizations?.[civId];
  if (!civ || !kia) return;
  const late = ['industrial', 'modern', 'future'].includes(civ.eraId);
  const divisor = late ? 22000 : 3500;
  const delta = Math.min(12, kia / divisor) * weGainMult(state, civId);
  civ.warExhaustion = Math.min(100, Math.round(((civ.warExhaustion || 0) + delta) * 10) / 10);
}
