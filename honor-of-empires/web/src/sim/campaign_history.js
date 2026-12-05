/** Compact persistent player history. No dependence on mutable news-window limits.
 * Legacy saves seed from their retained news; lost historical records cannot be reconstructed.
 * Only events involving the player's civilization are recorded, never hidden world news.
 */
const important = n => (n.importance ?? 0) >= 2 || n.kind === 'greatperson';
const key = n => JSON.stringify([n.turn, n.kind, n.text, n.territoryId ?? null, n.id ?? null]);
export function preserveCampaignHistory(previous, next) {
  const pid = next.playerCivilizationId;
  if (!pid || !Array.isArray(next.newsLog)) return;
  const archive = next.campaignHistory ??= { events: [], people: [] };
  archive.events ??= [];
  archive.people ??= [];
  const seen = new Set(archive.events.map(key));
  // The preceding snapshot may contain an event trimmed by this turn's news buffer.
  for (const n of [...(previous?.newsLog || []), ...next.newsLog]) {
    if (!(n.civIds || []).includes(pid) || !important(n) || typeof n.text !== 'string' || seen.has(key(n))) continue;
    const item = { id: n.id ?? null, turn: n.turn, kind: n.kind, text: n.text, territoryId: n.territoryId ?? null, importance: n.importance ?? 1 };
    archive.events.push(item);
    seen.add(key(item));
  }
  const people = new Set(archive.people.map(p => p.id));
  const oldPeople = previous?.greatPeople || {};
  const current = next.greatPeople || {};
  for (const g of Object.values({...oldPeople, ...current})) {
    if (g.civId !== pid || people.has(g.id)) continue;
    const old = oldPeople[g.id];
    if (current[g.id]?.alive || (!current[g.id] && !old)) continue;
    const served = Math.max(g.turnsServed || 0, old?.turnsServed || 0);
    // A distinguished career, historical figure, or demonstrated service merits remembrance.
    if (!g.historical && served < 5 && !(g.stats?.wins || old?.stats?.wins)) continue;
    archive.people.push({ id: g.id, name: g.name, trait: g.trait, historical: !!g.historical, served, born: g.born ?? null, role: old?.role && old.role !== 'none' ? old.role : g.role || 'none', wins: g.stats?.wins || old?.stats?.wins || 0, rank: g.commanderRank || old?.commanderRank || null, recordedTurn: next.turn });
    people.add(g.id);
  }
}
export function campaignHistoryOf(state, civId) {
  const own = (state.newsLog || []).filter(n => (n.civIds || []).includes(civId) && important(n));
  if (civId !== state.playerCivilizationId) return { events: own, people: [] };
  const history = state.campaignHistory;
  if (!history) return { events: own, people: [] };
  const byKey = new Map();
  for (const n of [...(history.events || []), ...own]) byKey.set(key(n), n);
  return { events: [...byKey.values()].sort((a,b) => (a.turn || 0) - (b.turn || 0)), people: history.people || [] };
}
