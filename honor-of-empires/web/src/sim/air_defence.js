/**
 * Honor of Empires — guns that shoot upwards.
 * Anti-aircraft emplacements, anti-aircraft regiments, shield generators and escort ships destroy enemy aircraft that
 * raid, fight or fly support within their reach; orbital cannon do the same to enemy craft in orbit. A gun only ever
 * fires at a nation its owner is at war with: own and allied aircraft are never at risk. Pure rules, no turn order here.
 */
import { UNIT_BY_ID } from '../data/rules.js';
import { FIELD_WORK_BY_ID, fieldWorkTier } from './field_works.js';
import { airRoleProfile, navalRole } from './military_industry.js';

const knows = (s, civ, tech) => !!s.research?.[civ]?.known?.includes(tech);
const relationOf = (s, a, b) => s.diplomacy?.[[a, b].sort().join('|')]?.status;

export const AIR_DEFENCE = {
  neighbour: 0.5,        // guns reach half as well over the next territory; missiles and lasers reach it in full
  shield: 60,            // a working shield generator
  unitShare: 0.25,       // of attack + defence, for each anti-aircraft regiment
  shipShare: 0.12,       // the same for escort ships at sea
  maxLoss: 0.15,         // most a raid, a battle or a dogfight can cost the aircraft of one base in a turn
  lossScale: 0.3,
};
export const ORBITAL_DEFENCE = { maxLoss: 0.1, lossScale: 0.16, barrageShare: 0.5, dropShare: 0.75 };

/** Aircraft that fly low enough for guns on the ground. Craft in orbit are the orbital cannon's business. */
export const flakCanReach = u => !!u?.air && !/battlestation|orbital_bomber|orbital_gunship|starfighter/.test(u.id) && Object.values(airRoleProfile(u)).some(v => v > 0);

/** Anti-aircraft strength of one group of troops. */
export function unitAirDefence(s, civId, units, hp = {}) {
  let p = 0;
  for (const [id, n] of Object.entries(units || {})) {
    const u = UNIT_BY_ID[id]; if (!u || n <= 0 || (u.requires && !knows(s, civId, u.requires))) continue;
    const share = u.role === 'aa' ? AIR_DEFENCE.unitShare : u.naval && navalRole(u) === 'screen' && knows(s, civId, 'aviation') ? AIR_DEFENCE.shipShare : 0;
    if (share) p += n * Math.max(0, Math.min(1, hp?.[id] ?? 1)) * (u.attack + u.defense) * share;
  }
  return p;
}

/**
 * Everything on the ground (or at sea) that can fire at aircraft of `enemyId` over `tid` for `civId`.
 * adjacent: the neighbouring territories. Allies of civId that are themselves at war with the enemy fire too.
 * Returns { power, sites: [{ tid, owner, tier, power }] }, strongest first; tier 0 guns, 1 missiles, 2 lasers.
 */
export function airDefenceAt(s, civId, enemyId, tid, adjacent = []) {
  const fires = id => !!id && id !== enemyId && relationOf(s, id, enemyId) === 'war' && (id === civId || relationOf(s, id, civId) === 'alliance');
  const sites = [], add = (site, owner, tier, power) => { if (power > 0) sites.push({ tid: site, owner, tier, power }); };
  const near = new Set([tid, ...adjacent]);
  for (const id of near) {
    const t = s.territories?.[id], owner = t?.owner; if (!fires(owner)) continue;
    const here = id === tid;
    if (t.fieldWorks?.aa_nest) {
      const tier = fieldWorkTier(s, owner, 'aa_nest');
      add(id, owner, tier.level, tier.power * (here || tier.level > 0 ? 1 : AIR_DEFENCE.neighbour));
    }
    if (!here) continue;
    if (t.fieldWorks?.laser_bunker) add(id, owner, 2, FIELD_WORK_BY_ID.laser_bunker.airDefPct);
    const city = s.cities?.[id];
    if (city && !city.ruins) {
      if (city.buildings?.includes('shield_generator') && (city.shieldDisabledUntil || 0) <= (s.turn || 0)) add(id, owner, 2, AIR_DEFENCE.shield);
      add(id, owner, fieldWorkTier(s, owner, 'aa_nest').level, unitAirDefence(s, owner, city.garrison));
    }
  }
  for (const a of Object.values(s.armies || {})) if (a.territoryId === tid && fires(a.owner)) add(tid, a.owner, fieldWorkTier(s, a.owner, 'aa_nest').level, unitAirDefence(s, a.owner, a.units, a.hp));
  sites.sort((x, y) => y.power - x.power || (x.tid < y.tid ? -1 : 1));
  return { power: sites.reduce((n, x) => n + x.power, 0), sites };
}

/** Share of the aircraft over the guns that is shot down in a turn. */
export function flakLossShare(guns, aircraft, { maxLoss, lossScale } = AIR_DEFENCE) {
  const g = Math.max(0, Number(guns) || 0), a = Math.max(0, Number(aircraft) || 0);
  return g && a ? Math.min(maxLoss, lossScale * g / (g + a)) : 0;
}

/** Remember which guns fired, for the map and the report. Only this turn's fire is kept. */
export function noteAirDefenceFire(s, site, target, enemyId, lost, kind = 'air') {
  s.airDefenceFire = (s.airDefenceFire || []).filter(x => x.turn === s.turn);
  const same = s.airDefenceFire.find(x => x.tid === site.tid && x.target === target && x.enemyId === enemyId && x.kind === kind);
  if (same) same.lost += lost;
  else if (s.airDefenceFire.length < 60) s.airDefenceFire.push({ turn: s.turn, kind, tid: site.tid, target, owner: site.owner, enemyId, tier: site.tier, lost });
}

/** A nation's orbital cannon that can fire this turn. */
export function orbitalGuns(s, civId) {
  const tier = fieldWorkTier(s, civId, 'orbital_gun'), sites = [];
  for (const t of Object.values(s.territories || {})) if (t.owner === civId && t.fieldWorks?.orbital_gun && (t.gunsSilencedUntil || 0) <= (s.turn || 0)) sites.push({ tid: t.id, owner: civId, tier: tier.level, power: tier.power });
  return { power: sites.reduce((n, x) => n + x.power, 0), sites };
}
/** The orbital cannon that covers a territory: its own, or one next door of the same owner. */
export function orbitalGunOver(s, tid, adjacent = []) {
  const owner = s.territories?.[tid]?.owner; if (!owner) return null;
  return [tid, ...adjacent].find(id => { const t = s.territories?.[id]; return t?.owner === owner && t.fieldWorks?.orbital_gun && (t.gunsSilencedUntil || 0) <= (s.turn || 0); }) || null;
}
