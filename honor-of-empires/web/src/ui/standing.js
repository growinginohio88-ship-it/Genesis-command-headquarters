/** Where the nation stands: its place among the living nations by Legacy, and how near anybody is to winning. */
import { rankLegacyScores } from '../sim/legacy_score.js';
import { victoryRace } from '../sim/victory.js';
import { menOf, nationStability, isFleet } from '../sim/effects.js';
import { ERA_BY_ID } from '../data/rules.js';
export const place = (n) => `${n.toLocaleString('en-US')}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
let last = { key: null, value: null };
export function nationStanding(state, civId) {
  const key = `${state.campaignId ?? state.seed ?? ''}|${state.turn}|${civId}|${Object.values(state.territories).reduce((n, t) => n + (t.owner === civId), 0)}`;
  if (last.key === key) return last.value;
  const rows = rankLegacyScores(state).filter(r => r.alive), at = rows.findIndex(r => r.civId === civId), race = victoryRace(state), mine = race.get(civId);
  const best = mine?.paths.find(p => p.id === mine.path), rival = [...race].filter(([id]) => id !== civId).sort((a, b) => b[1].pct - a[1].pct)[0];
  const value = { rank: at + 1, of: rows.length, score: rows[at]?.score ?? 0, best: best ? { name: best.name, pct: best.pct } : null, rival: rival ? { civId: rival[0], pct: rival[1].pct } : null };
  // ahead: nobody is nearer to winning; behind: a rival is well on the way and nearer than we are
  // a small nation is not 'ahead' because nobody is near to winning yet: before that, its place among the nations decides
  const racing = Math.max(mine?.pct ?? 0, rival?.[1].pct ?? 0) >= 50, part = rows.length ? value.rank / rows.length : 1;
  value.mood = !racing ? (part <= 0.1 || value.rank <= 3 ? 'ahead' : part <= 0.5 ? 'level' : 'behind') : !rival || (mine?.pct ?? 0) >= rival[1].pct ? 'ahead' : rival[1].pct >= 50 && rival[1].pct > (mine?.pct ?? 0) + 10 ? 'behind' : 'level';
  last = { key, value }; return value;
}
export const standingText = (state, s) => `We are ${place(s.rank)} of ${s.of} nations.${s.best?.pct >= 1 ? ` Our nearest victory: ${s.best.name}, ${s.best.pct}%.` : ''}${s.rival && s.rival.pct >= 50 && s.mood === 'behind' ? ` ${state.civilizations[s.rival.civId]?.displayName} is ahead of us with ${s.rival.pct}%.` : ''}`;
/** The adviser's opening words for a nation that already exists: what we have, what is strong, what needs care. */
export function openingBriefing(state, civId, income = {}) {
  const civ = state.civilizations[civId], s = nationStanding(state, civId), living = Object.values(state.civilizations).filter(c => c.alive && !c.isTribe);
  const count = (f) => { const m = new Map(living.map(c => [c.id, 0])); f(m); const own = m.get(civId) || 0; return { own, rank: 1 + [...m.values()].filter(v => v > own).length }; };
  const land = count(m => { for (const t of Object.values(state.territories)) if (m.has(t.owner)) m.set(t.owner, m.get(t.owner) + 1); });
  const army = count(m => { for (const a of Object.values(state.armies)) if (!isFleet(a) && m.has(a.owner)) m.set(a.owner, m.get(a.owner) + menOf(a.units)); });
  const fleet = count(m => { for (const a of Object.values(state.armies)) if (isFleet(a) && m.has(a.owner)) m.set(a.owner, m.get(a.owner) + Object.values(a.units).reduce((x, y) => x + y, 0)); });
  const strong = [['lands', land], ['army', army], ['fleet', fleet]].filter(([, v]) => v.own > 0).sort((a, b) => a[1].rank - b[1].rank)[0];
  const short = Object.entries(income).filter(([, v]) => v < -0.05).map(([k]) => k), calm = nationStability(state, civId);
  const wars = Object.entries(state.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(civId)).length;
  const care = wars ? 'We are at war, so look at our borders first.' : short.length ? `We use more ${short.slice(0, 2).join(' and ')} than we gain.` : calm < 45 ? 'Our people are restless.' : 'Nothing is urgent.';
  return `${civ.displayName} stands ${place(s.rank)} of ${s.of} nations in the ${ERA_BY_ID[civ.eraId].name}.${strong ? ` Our ${strong[0]} ${strong[0] === 'lands' ? 'are' : 'is'} the ${strong[1].rank === 1 ? 'greatest' : place(strong[1].rank) + ' greatest'} in the world.` : ''} ${care} Let us go through the realm together.`;
}
