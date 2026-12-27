/** Alliances, pacts and old quarrels of a historical start (data/opening_ties.js), and who would defend whom. */
import { OPENING_TIES } from '../data/opening_ties.js';
import { pairKey } from './util.js';

export function openTies(state, era, nameOf) {
  const ties = OPENING_TIES[era]; if (!ties) return;
  const ids = new Map(Object.values(state.civilizations).filter(c => !c.isTribe).map(c => [nameOf(c), c.id])), id = n => ids.get(n);
  const pair = (a, b) => state.diplomacy[pairKey(a, b)] ??= { status: 'peace', opinion: 0, trade: false, since: 0 };
  for (const p of ties.pacts || []) {
    const out = new Set((p.except || '').split('|')), members = p.members === '*' ? [...ids].filter(([n]) => !out.has(n)).map(([, i]) => i) : p.members.split('|').map(id).filter(Boolean);
    if (members.length < 2) continue;
    state.organisations ??= {}; const n = state.meta.nextIds.org = (state.meta.nextIds.org || 0) + 1, oid = `org-${n}`;
    state.organisations[oid] = { id: oid, kind: p.kind, name: p.name, founder: members[0], members, founded: 0, ...(p.except ? { excluded: [...ids].filter(([n]) => out.has(n)).map(([, i]) => i) } : {}) };
    if (p.kind !== 'world') members.forEach((a, i) => members.slice(i + 1).forEach(b => { const r = pair(a, b); r.opinion = Math.max(r.opinion || 0, p.kind === 'defence' ? 35 : 20); }));
  }
  for (const row of (ties.allies || '').split('|').filter(Boolean)) { const [a, b] = row.split('+').map(id); if (a && b && !pair(a, b).overlord) Object.assign(pair(a, b), { status: 'alliance', opinion: 45, trade: true }); }
  for (const row of (ties.hostile || '').split('|').filter(Boolean)) { const cut = row.lastIndexOf(' '), [a, b] = row.slice(0, cut).split('+').map(id); if (a && b && pair(a, b).status === 'peace') pair(a, b).opinion = Number(row.slice(cut + 1)); }
}
/** Everyone who goes to war with `attacker` when it attacks `foe`: allies, vassals and members of its defence pact. */
export function defendersOf(state, foe, attacker) {
  const out = new Set();
  for (const [k, r] of Object.entries(state.diplomacy || {})) if (r.status === 'alliance') { const [a, b] = k.split('|'); if (a === foe) out.add(b); else if (b === foe) out.add(a); }
  for (const g of Object.values(state.organisations || {})) if (g.kind === 'defence' && g.members.includes(foe) && !g.members.includes(attacker)) for (const m of g.members) out.add(m);
  out.delete(foe); out.delete(attacker);
  return [...out].filter(x => { const c = state.civilizations[x], r = state.diplomacy?.[pairKey(x, attacker)]; return c && c.alive !== false && r?.status !== 'alliance' && r?.status !== 'war'; });
}
export const sameDefencePact = (state, a, b) => Object.values(state.organisations || {}).some(g => g.kind === 'defence' && g.members.includes(a) && g.members.includes(b));
