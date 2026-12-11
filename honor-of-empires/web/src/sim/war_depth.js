/**
 * Honor of Empires — Build 3.4 Deep Strategic Systems
 *  1. Supply Lines & Logistics Reach (2 tiles base, 4 with Supply/Logistics, coastal fleet link, global Orbital Tether)
 *  2. Naval Shore Bombardment (+15% coastal attack from offshore heavy warships)
 *  3. War Exhaustion (0–100% home-front pressure from prolonged wars & Somme-scale casualties)
 *  4. Hall of Heroes & Gold-Star Commander Skills (unlocked at 1★ Gold General / Rank 6)
 *  5. 1-Tap Army Battle Plans (Standard, Flank & Encircle, Hold the Line, Shock Assault)
 */
import { terr } from './world.js';
import { zonesOf, isZone, navalSupplyPath } from './sea.js';
import { UNIT_BY_ID, PEOPLES } from '../data/rules.js';
import { civMods } from './effects.js';
/** How fast war exhaustion builds for this nation (governments, laws, leaders, techs: warExhaustionPct). */
export function weGainMult(state, civId) { return Math.max(0.25, 1 + (civMods(state, civId).warExhaustionPct || 0) / 100); }
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';

export const BATTLE_PLANS = {
  standard: {
    id: 'standard', name: 'Standard', icon: '⚔',
    atkPct: 0, defPct: 0, siegePct: 0, casMult: 1.0,
    desc: 'Balanced formation with standard casualties.',
  },
  flank_encircle: {
    id: 'flank_encircle', name: 'Flank & Encircle', icon: '↻', requires: 'chivalry',
    atkPct: 16, cavArmorBonus: 8, defPct: -5, siegePct: 0, casMult: 1.15,
    desc: '+16% attack (+24% with Cavalry/Armor), −5% defence, +15% casualties.',
  },
  hold_line: {
    id: 'hold_line', name: 'Hold the Line', icon: '🛡', requires: 'chivalry',
    atkPct: -10, defPct: 20, siegePct: -10, casMult: 0.80,
    desc: '+20% defence, −20% casualties, −10% attack.',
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

/** One source of truth for supply effects and the supply map. Paths are actual reachable sources,
 * not decorative lines to the capital. Friendly local land remains locally supplied even if its port is blockaded.
 */
export function armySupplyStatus(state, army) {
  const tid=army?.territoryId;
  const result=(supplied,kind,path=[])=>({supplied,kind,path});
  if (!tid) return result(false,'unknown');
  const territory=state.territories?.[tid];
  if (!isZone(tid) && (territory?.orbitalBlockadeUntil || 0) > (state.turn || 0)) return result(false,'orbital_blockade',[tid]);
  if (isZone(tid)) {const path=navalSupplyPath(state,army.owner,tid);return path?result(true,'sea',path):result(false,'cut',[tid]);}
  const units=army.units||{};
  if ((units.orbital_logistics_u||0)>0) return result(true,'orbital',[tid]);
  const cid=army.owner;
  const friendly=(id)=>{
    const owner=state.territories?.[id]?.owner;
    return !!owner&&(owner===cid||state.diplomacy?.[[cid,owner].sort().join('|')]?.status==='alliance');
  };
  if (friendly(tid)) return result(true,'local',[tid]);
  const zones=zonesOf(tid)||[];
  for(const fleet of Object.values(state.armies||{})){
    if(fleet.owner!==cid||!zones.includes(fleet.territoryId))continue;
    const active=Object.entries(fleet.units||{}).filter(([,n])=>n>0);
    if(active.length&&active.every(([u])=>UNIT_BY_ID[u]?.naval)){
      const path=navalSupplyPath(state,cid,fleet.territoryId);
      if(path)return result(true,'sea',[tid,...path]);
    }
  }
  const hasLog=Object.keys(units).some(u=>units[u]>0&&LOGISTICS_IDS.has(u));
  const roadBonus=(territory?.roads||0)>=1?1:0;
  const yamBonus=CULTURAL_PILLARS[state.civilizations?.[cid]?.people]?.extraSupplyReach||0;
  const enemyWoodland=territory?.terrain==='woodland'&&PEOPLES[state.civilizations?.[territory.owner]?.people]?.effects?.enemySupplyPct;
  const maxSteps=((hasLog?4:2)+roadBonus+yamBonus)*(enemyWoodland&&territory.owner!==cid?0.8:1);
  const visited=new Set([tid]), parent=new Map();
  let frontier=[tid];
  for(let step=0;step<maxSteps&&frontier.length;step++){
    const next=[];
    for(const cur of frontier){
      for(const nb of terr(cur)?.adj||[]){
        if(visited.has(nb))continue;
        visited.add(nb); parent.set(nb,cur);
        if(friendly(nb)){
          const path=[nb];let p=nb;while(p!==tid){p=parent.get(p);path.push(p);}
          return result(true,'land',path.reverse());
        }
        if(state.territories?.[nb]?.owner)continue;
        next.push(nb);
      }
    }
    frontier=next;
  }
  return result(false,territory?.blockadedBy?'port_blockade':'cut',[tid]);
}
export function isArmyInSupply(state, army) { return armySupplyStatus(state,army).supplied; }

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
  for (const a of Object.values(state.armies || {})) {
    a.lowSupply = !isArmyInSupply(state, a);
  }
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
