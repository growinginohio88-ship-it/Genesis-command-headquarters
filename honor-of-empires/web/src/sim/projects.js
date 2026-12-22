/**
 * R04b — National projects: permanent great works and old-resource drives (data/projects_r04b.js).
 */
import { DECISION_BY_ID, ERA_BY_ID } from '../data/rules.js';
import { OLD_RESOURCE_RESERVE } from '../data/projects_r04b.js';
import { STRATEGIC_BY_ID } from '../data/resources.js';
import { terr } from './world.js';
import { canCanalDecision, applyCanalDecision, aiCanalValue } from './canals.js';

const eraIdx = (state, civId) => ERA_BY_ID[state.civilizations?.[civId]?.eraId]?.index ?? 0;
export const projectsOf = (state, civId) => state.lawsAndDecisions?.[civId]?.projects || [];

/** Permanent effects of every great work a nation has built (read by civMods). */
export function projectEffects(state, civId) {
  const m = {};
  for (const id of projectsOf(state, civId)) for (const [k, v] of Object.entries(DECISION_BY_ID[id]?.effects || {})) if (typeof v === 'number') m[k] = (m[k] || 0) + v;
  return m;
}
const surplus = (state, civId, res) => Math.max(0, Math.floor((state.resources?.[civId]?.[res] || 0) - OLD_RESOURCE_RESERVE));

/** Extra validation for projects and drives. true or a reason. */
export function checkProject(state, civId, d) {
  if (d.canal) return canCanalDecision(state, civId, d);
  if (d.project && projectsOf(state, civId).includes(d.id)) return 'Already built';
  if (d.special === 'convert_old') {
    if (eraIdx(state, civId) < (ERA_BY_ID[d.minEra]?.index ?? 0)) return `Your armies still need ${STRATEGIC_BY_ID[d.resource]?.name ?? d.resource} until the ${ERA_BY_ID[d.minEra]?.name ?? d.minEra}`;
    if (!surplus(state, civId, d.resource)) return `No ${STRATEGIC_BY_ID[d.resource]?.name ?? d.resource} above a reserve of ${OLD_RESOURCE_RESERVE}`;
  }
  if (d.special === 'build_roads' && !roadCandidates(state, civId).length) return 'Every province already has a road';
  if (d.special === 'build_rail' && !railCandidates(state, civId).length) return 'No province with a road is waiting for a railway';
  return true;
}
const owned = (state, civId) => Object.values(state.territories).filter(t => t.owner === civId);
const capId = (state, civId) => state.civilizations[civId]?.capitalId;
const byDistance = (state, civId) => { const c = terr(capId(state, civId)); return (a, b) => (c ? Math.hypot(terr(a.id).lx - c.lx, terr(a.id).ly - c.ly) - Math.hypot(terr(b.id).lx - c.lx, terr(b.id).ly - c.ly) : 0) || (a.id < b.id ? -1 : 1); };
const roadCandidates = (state, civId) => owned(state, civId).filter(t => !(t.roads > 0)).sort(byDistance(state, civId));
const railCandidates = (state, civId) => owned(state, civId).filter(t => t.roads === 1).sort(byDistance(state, civId));

/** Apply a project or drive when proclaimed. Returns true when handled. */
export function applyProjectSpecial(state, civId, d, say) {
  const civ = state.civilizations[civId]; const st = state.resources[civId];
  if (d.project) { const LD = state.lawsAndDecisions[civId]; LD.projects = [...new Set([...(LD.projects || []), d.id])]; }
  if (d.canal) return applyCanalDecision(state, civId, d, say);
  switch (d.special) {
    case 'build_roads': { const list = roadCandidates(state, civId).slice(0, d.amount || 6); for (const t of list) t.roads = 1; if (civ.isPlayer) say?.({ kind: 'economy', text: `Royal highways reach ${list.length} more provinces.`, civIds: [civId], importance: 1 }); return true; }
    case 'build_rail': { const list = railCandidates(state, civId).slice(0, d.amount || 5); for (const t of list) t.roads = 2; if (civ.isPlayer) say?.({ kind: 'economy', text: `The national railway reaches ${list.length} provinces.`, civIds: [civId], importance: 1 }); return true; }
    case 'convert_old': {
      const n = surplus(state, civId, d.resource); st[d.resource] -= n;
      const k = 1 + 0.25 * eraIdx(state, civId); const got = [];
      for (const [r, v] of Object.entries(d.yields || {})) { const amt = Math.round(n * v * k); st[r] = (st[r] || 0) + amt; got.push(`${amt} ${r}`); }
      if (civ.isPlayer) say?.({ kind: 'economy', text: `${n} ${STRATEGIC_BY_ID[d.resource]?.name ?? d.resource} turned into ${got.join(' and ')}.`, civIds: [civId], importance: 1 });
      return true;
    }
    default: return false; // a great work with no special of its own: recorded above
  }
}

/** AI value of a project or drive (null when not a project). */
export function aiProjectValue(state, civId, d, baseValue) {
  if (d.canal) return aiCanalValue(state, civId, d);
  if (d.special === 'convert_old') return surplus(state, civId, d.resource) >= 15 ? 12 : 0;
  // Great projects (data/spending.js) are bought out of a deep treasury, never with the last of it.
  if (d.grand) return (state.resources?.[civId]?.gold || 0) >= 1.6 * (d.cost?.gold || 0) ? 45 : 0;
  if (d.project) {
    const st = state.resources?.[civId] || {};
    const rich = (st.wood || 0) + (st.stone || 0) > 900;
    // A permanent great work must compete with temporary grants and decrees.
    // Reward using genuinely accumulated materials, but preserve a modest
    // working stock of each material and the treasury for ordinary development.
    const reserve = {wood:60, stone:90, gold:150};
    const healthy = Object.entries(reserve).every(([k,n]) => (st[k]||0)-(d.cost?.[k]||0)>=n);
    const surplus = rich && healthy;
    return baseValue * (surplus ? 5 : 3) + (surplus ? 22 : 0)
      + (d.special === 'build_roads' || d.special === 'build_rail' ? 6 : 0)
      - (healthy ? 0 : 12);
  }
  return null;
}
