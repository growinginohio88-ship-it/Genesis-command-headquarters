import { headcount } from '../data/numbers.js';
import { corruptionDecisionReady,applyCorruptionDecision } from './corruption.js';
/**
 * Build 1.1 statecraft systems: special national decisions, natural disasters with relief and foreign aid,
 * and casualties that thin the population. Data lives in data/expansion_11.js.
 */
import { applyR04DecisionSpecial } from './laws.js';
import { applyAdminDecisionSpecial } from './administration.js';
import { applyTaxDecisionSpecial } from './taxation.js';
import { applyProjectSpecial } from './projects.js';
import { addOpinion, opinionOf } from './opinion.js';
import { ERA_BY_ID } from '../data/rules.js';
import { DISASTER_SHIELD } from '../data/expansion_11.js';
import { terr } from './world.js';
import { civMods, capacity, knows, folkScale, isFleet } from './effects.js';
import { isZone } from './sea.js';

const eraIdx = (s, civId) => ERA_BY_ID[s.civilizations?.[civId]?.eraId]?.index ?? 0;
const owned = (s, civId) => Object.values(s.territories).filter(t => t.owner === civId);
const relKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Cost and goods multiplier for decisions that grow with the age. */
export const eraScale = (s, civId) => 1 + 0.5 * eraIdx(s, civId);
const RECENT = 10;
const struckLands = (s, civId) => owned(s, civId).filter(t => t.disaster && !t.disaster.relieved && s.turn - t.disaster.turn <= RECENT);

/* ---------- decisions with special effects ---------- */
export function checkDecisionSpecial(s, civId, d) {
  const integrity=corruptionDecisionReady(s,civId,d);if(integrity!==null)return integrity;
  switch (d.special) {
    case 'hunt_pirates': return (s.piracy?.byCiv?.[civId] || 0) >= 5 ? true : 'No pirates trouble your waters';
    case 'reduce_war_exhaustion': return (s.civilizations[civId]?.warExhaustion || 0) >= 5 ? true : 'Your people are not weary of war';
    case 'disaster_relief': return struckLands(s, civId).length ? true : 'No land of yours was struck by disaster in the last 10 turns';
    case 'request_aid': {
      if (!owned(s, civId).some(t => t.disaster && s.turn - t.disaster.turn <= RECENT)) return 'Only after a disaster in the last 10 turns';
      return aidDonors(s, civId).length ? true : 'No friendly nation will answer: make allies, friends or trade partners first';
    }
    default: return true;
  }
}

export function applyDecisionSpecial(s, civId, d, say) {
  if(applyCorruptionDecision(s,civId,d,say))return;
  const civ = s.civilizations[civId]; const st = s.resources[civId];
  switch (d.special) {
    case 'hunt_pirates': {
      const lv = s.piracy?.byCiv?.[civId] || 0;
      const fleets = Object.values(s.armies).filter(a => a.owner === civId && isFleet(a) && isZone(a.territoryId)).length;
      const cut = fleets ? 40 : 20;
      const loot = Math.round(lv * (fleets ? 1.5 : 0.6) * eraScale(s, civId));
      s.piracy.byCiv[civId] = Math.max(0, lv - cut);
      s.piracy.huntedUntil ??= {}; s.piracy.huntedUntil[civId] = s.turn + 5;
      st.gold += loot;
      say({ kind: 'navy', text: `${civ.displayName} hunt${civ.isPlayer ? '' : 's'} down the pirates: piracy ${lv}% → ${s.piracy.byCiv[civId]}%, ${loot} gold of plunder recovered${fleets ? '' : ' (with no fleet at sea, many escaped)'}.`, civIds: [civId], importance: civ.isPlayer ? 2 : 0 });
      break;
    }
    case 'letters_of_marque': {
      s.piracy ??= { active: true, globalLevel: 0, byCiv: {}, charteredUntil: {} };
      s.piracy.marque ??= {}; s.piracy.marque[civId] = s.turn + (d.turns || 8);
      say({ kind: 'navy', text: `${civ.displayName} issue${civ.isPlayer ? '' : 's'} Letters of Marque: privateers now prey on rival shipping.`, civIds: [civId], importance: 2, public: true });
      break;
    }
    case 'reduce_war_exhaustion':
      civ.warExhaustion = Math.max(0, (civ.warExhaustion || 0) - (d.amount || 15));
      break;
    case 'war_bonds': st.gold += Math.round(150 * eraScale(s, civId)); break;
    case 'disaster_relief': relieve(s, civId, say); break;
    case 'request_aid': requestAid(s, civId, say); break;
    default: if (!applyProjectSpecial(s, civId, d, say) && !applyAdminDecisionSpecial(s, civId, d, say) && !applyTaxDecisionSpecial(s, civId, d, say)) applyR04DecisionSpecial(s, civId, d, say); // R04 specials: surplus sales, frontier walls, talent, grants…
  }
}

/* ---------- natural disasters ---------- */
const KINDS = {
  earthquake: { loss: 0.06, name: 'An earthquake' }, plague: { loss: 0.1, name: 'Plague' },
  drought: { loss: 0.05, name: 'Drought' }, flood: { loss: 0.07, name: 'A great flood' },
};
/** How much of a disaster's harm still lands here (1 = all of it). */
export function disasterExposure(s, tid, kind) {
  const t = s.territories[tid]; const city = s.cities[tid];
  let keep = 1;
  if (city && !city.ruins) for (const b of city.buildings) keep *= 1 - (DISASTER_SHIELD[kind]?.[b] || 0);
  const cm = t.owner ? civMods(s, t.owner) : {};
  keep *= Math.max(0.2, 1 + (cm.disasterPct || 0) / 100);
  if (kind === 'earthquake' && t.owner && knows(s, t.owner, 'engineering')) keep *= 0.8;
  return keep;
}

/** Each turn: a few lands are struck. Harm is softened by buildings, laws and techs, capped so a run of bad
 *  luck cannot gut a nation, and can be largely repaired by relief and foreign aid. */
export function advanceConfiguredDisasters(s, r, years, say) {
  if ((s.settings?.naturalDisasters ?? s.meta?.settings?.naturalDisasters) === true) runDisasters(s,r,years,say);
}

export function runDisasters(s, r, years, say) {
  s.disasterLosses ??= {};
  for (const t of Object.values(s.territories)) {
    if (!t.owner || !r.chance(0.00012 * years(s, t.owner))) continue;
    const mt = terr(t.id);
    const kinds = mt.terrain === 'mountains' ? ['earthquake', 'plague'] : mt.terrain === 'desert' ? ['drought', 'plague'] : mt.fertility > 1.2 ? ['flood', 'plague', 'drought'] : ['drought', 'plague', 'flood'];
    strike(s, t, r.pick(kinds), 0.6 + r() * 1.2, r, say);
  }
  // losses fade from memory after 10 turns
  for (const [id, L] of Object.entries(s.disasterLosses)) s.disasterLosses[id] = L.filter(x => s.turn - x.turn <= RECENT);
}

function strike(s, t, kind, severity, r, say, spread = false) {
  const civId = t.owner; const civ = s.civilizations[civId]; if (!civ) return;
  // a nation that already lost more than 12% of its people in 10 turns takes only half the harm
  const recent = (s.disasterLosses[civId] || []).reduce((a, x) => a + x.pop, 0);
  const people = owned(s, civId).reduce((a, x) => a + x.pop, 0) || 1;
  const cap = recent / people > 0.12 ? 0.5 : 1;
  const k = KINDS[kind];
  const harm = k.loss * severity * disasterExposure(s, t.id, kind) * cap;
  const popLost = Math.max(0, t.pop - Math.max(0.3, t.pop * (1 - harm)));
  t.pop -= popLost;
  const rec = { kind, turn: s.turn, popLost, foodLost: 0, damage: 0, relieved: false };
  if (kind === 'earthquake' && s.cities[t.id]) { rec.damage = Math.round(25 * severity * disasterExposure(s, t.id, kind)); s.cities[t.id].damage = Math.min(100, (s.cities[t.id].damage || 0) + rec.damage); }
  if (kind === 'drought' || kind === 'flood') { const st = s.resources[civId]; rec.foodLost = Math.min(st.food, Math.round(20 * severity * disasterExposure(s, t.id, kind))); st.food -= rec.foodLost; }
  if (kind === 'flood') t.devastation = Math.min(60, (t.devastation || 0) + Math.round(10 * severity));
  t.disaster = rec;
  (s.disasterLosses[civId] ??= []).push({ turn: s.turn, pop: popLost });
  const great = severity >= 1.4;
  const shown = Math.round(popLost * folkScale(s, t, civId));
  say({ kind: 'disaster', text: `${great ? 'A great disaster: ' : ''}${k.name} strikes ${mt(t)}${civ.isPlayer ? '' : ` in ${civ.displayName}`}${spread ? ', spreading from a neighbor' : ''}. ${shown >= 1 ? `${headcount(shown)} people lost.` : ''}${civ.isPlayer ? ' Proclaim Disaster Relief to repair the damage.' : ''}`, civIds: [civId], territoryId: t.id, importance: civ.isPlayer ? (great ? 3 : 2) : 0 });
  // plague travels to neighbours unless they are quarantined, or protected by sanitation
  if (kind === 'plague' && !spread && great) {
    for (const n of terr(t.id).adj) {
      const nt = s.territories[n]; if (!nt?.owner || r() > 0.3) continue;
      if (civMods(s, nt.owner).quarantine) continue;
      strike(s, nt, 'plague', severity * 0.6, r, say, true);
    }
  }
  if (great) aidOnDisaster(s, civId, say);
  if (!civ.isPlayer && great) aiRelief(s, civId, say);
}
const mt = (t) => terr(t.id).name;

/** Relief restores most of what was lost in recently struck lands. */
function relieve(s, civId, say) {
  const lands = struckLands(s, civId); let back = 0;
  for (const t of lands) {
    const d = t.disaster; const add = d.popLost * 0.6;
    t.pop = Math.min(Math.max(t.pop, capacity(s, t.id)), t.pop + add); back += add * folkScale(s, t, civId);
    if (d.damage && s.cities[t.id]) s.cities[t.id].damage = Math.max(0, (s.cities[t.id].damage || 0) - d.damage * 0.6);
    t.devastation = Math.max(0, (t.devastation || 0) - 10);
    s.resources[civId].food += d.foodLost * 0.6;
    d.relieved = true;
  }
  const civ = s.civilizations[civId];
  say({ kind: 'disaster', text: `Relief reaches ${lands.length} stricken land${lands.length === 1 ? '' : 's'} of ${civ.displayName}: ${headcount(back)} people saved or resettled.`, civIds: [civId], importance: civ.isPlayer ? 2 : 0 });
}
function aiRelief(s, civId, say) {
  const st = s.resources[civId]; const k = eraScale(s, civId);
  if (st.gold >= 60 * k * 2 && st.food >= 40 * k * 2 && struckLands(s, civId).length) { st.gold -= 60 * k; st.food -= 40 * k; relieve(s, civId, say); }
}

/** Nations willing to help: allies, trade partners and friends (opinion 20+), not at war with you. */
function aidDonors(s, civId) {
  const out = [];
  for (const [k, rel] of Object.entries(s.diplomacy || {})) {
    if (!k.split('|').includes(civId) || rel.status === 'war') continue;
    const other = k.split('|').find(x => x !== civId); const oc = s.civilizations[other];
    if (!oc?.alive || oc.isTribe) continue;
    const warmth = rel.status === 'alliance' ? 1 : rel.trade ? 0.6 : opinionOf(s, other, civId) >= 20 ? 0.4 : 0;
    if (warmth) out.push({ id: other, warmth, rel });
  }
  return out;
}
function sendAid(s, civId, donors, share, say, asked) {
  const civ = s.civilizations[civId]; const k = eraScale(s, civId); let gold = 0, food = 0;
  for (const dn of donors) {
    const ds = s.resources[dn.id]; if (!ds) continue;
    const g = Math.min(ds.gold * 0.1, 60 * k) * dn.warmth * share; const f = Math.min(Math.max(0, ds.food) * 0.1, 40 * k) * dn.warmth * share;
    if (g < 1 && f < 1) continue;
    ds.gold -= g; ds.food -= f; gold += g; food += f;
    addOpinion(s, civId, dn.id, 'aid', 5); // the helped nation thinks better of its donors
  }
  if (gold < 1 && food < 1) return;
  s.resources[civId].gold += gold; s.resources[civId].food += food;
  say({ kind: 'diplomacy', text: `${asked ? 'Answering your appeal, f' : 'F'}oreign aid reaches ${civ.displayName}: ${Math.round(gold)} gold and ${Math.round(food)} food from ${donors.length} nation${donors.length === 1 ? '' : 's'}.`, civIds: [civId, ...donors.map(d => d.id)], importance: civ.isPlayer ? 2 : 0 });
}
function requestAid(s, civId, say) { sendAid(s, civId, aidDonors(s, civId), 1, say, true); }
/** After a great disaster, allies send something unasked (the player's own gifts stay the player's choice). */
function aidOnDisaster(s, civId, say) {
  const allies = aidDonors(s, civId).filter(d => d.rel.status === 'alliance' && !s.civilizations[d.id].isPlayer);
  if (allies.length) sendAid(s, civId, allies, 0.5, say, false);
}

/** Battle deaths thin the nation's population (spread over its lands by population). */
export function casualtiesToPopulation(s, civId, kia) {
  const civ = s.civilizations?.[civId]; if (!civ || !kia) return;
  // the dead are counted against the people who really live there, so a thousand killed is a thousand fewer
  const lands = owned(s, civId); const people = lands.reduce((a, t) => a + t.pop * folkScale(s, t, civId), 0); if (!people) return;
  const share = kia / 1000 / people;
  for (const t of lands) t.pop = Math.max(Math.min(0.3, t.pop), t.pop * (1 - share));
}
