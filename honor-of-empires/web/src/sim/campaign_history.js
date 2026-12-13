/** Compact persistent player history. No dependence on mutable news-window limits.
 * Legacy saves seed from their retained news; lost historical records cannot be reconstructed.
 * Only events involving the player's civilization are recorded, never hidden world news.
 */
const important = n => (n.importance ?? 0) >= 2 || n.kind === 'greatperson' || (n.kind==='event'&&n.eventStage==='resolved');
const key = n => JSON.stringify([n.turn, n.kind, n.text, n.territoryId ?? null, n.id ?? null]);
const eventIndexes = new WeakMap();
export function preserveCampaignHistory(previous, next) {
  const pid = next.playerCivilizationId;
  if (!pid || !Array.isArray(next.newsLog)) return;
  // New campaigns commonly reuse civ/person/news IDs. Never import a prior campaign's
  // events or people; undefined IDs remain supported for pre-schema fixtures.
  if(previous && ((previous.campaignId != null && next.campaignId != null && previous.campaignId !== next.campaignId) || (previous.playerCivilizationId && previous.playerCivilizationId !== pid))) previous=null;
  const archive = next.campaignHistory ??= { events: [], people: [] };
  archive.events ??= [];
  archive.people ??= [];
  // GameCore hands each transaction a clone of the committed archive. Transfer the index
  // once; replaying or branching from an earlier snapshot rebuilds its own index.
  const priorEvents = previous?.campaignHistory?.events;
  let seen = eventIndexes.get(archive.events);
  if (!seen && priorEvents?.length === archive.events.length && previous?.campaignId === next.campaignId) {
    seen = eventIndexes.get(priorEvents);
    eventIndexes.delete(priorEvents);
  }
  if (!seen) seen = new Set(archive.events.map(key));
  eventIndexes.set(archive.events, seen);
  // The preceding snapshot may contain an event trimmed by this turn's news buffer.
  for (const n of [...(previous?.newsLog || []), ...next.newsLog]) {
    if (!(n.civIds || []).includes(pid) || !important(n) || typeof n.text !== 'string' || seen.has(key(n))) continue;
    const item = { id: n.id ?? null, turn: n.turn, kind: n.kind, text: n.text, territoryId: n.territoryId ?? null, importance: n.importance ?? 1, ...(n.eventId?{eventId:n.eventId,eventTitle:n.eventTitle,eventSubtitle:n.eventSubtitle,eventStage:n.eventStage,eventChoice:n.eventChoice}: {}) };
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
    if (!g.historical && (g.tier || 1) < 4 && served < 5 && !(g.stats?.wins || old?.stats?.wins)) continue;
    archive.people.push({ id: g.id, name: g.name, trait: g.trait, tier: g.tier ?? null, historical: !!g.historical, served, born: g.born ?? null, role: old?.role && old.role !== 'none' ? old.role : g.role || 'none', wins: Math.max(g.stats?.wins || 0,old?.stats?.wins || 0), rank: g.commanderRank || old?.commanderRank || null, recordedTurn: next.turn });
    people.add(g.id);
  }
  archive.people = withNotableCareers(archive.people, next.gpLegacy?.[pid]);

}
// Earlier Hall of Heroes records have no person ID and date retirement before the turn counter advances.
function withNotableCareers(people, notable = []) {
  if (!notable.length) return people;
  const combined = [...people];
  const byId = new Map(combined.map((p, i) => [p.id, i]));
  for (const entry of notable) {
    const legacyId = JSON.stringify([entry.name, entry.trait, entry.turn]);
    const id = entry.id ?? legacyId;
    let index = byId.get(id);
    if (index == null && !entry.id) {
      index = combined.findIndex(p => p.name === entry.name && p.trait === entry.trait &&
        (p.recordedTurn === entry.turn || p.recordedTurn === entry.turn + 1));
      if (index < 0) index = undefined;
    }
    if (index != null) {
      const person = combined[index];
      const merged = { ...person };
      if (entry.tier) merged.tier = Math.max(person.tier || 0,entry.tier);
      if (entry.wins != null) merged.wins = Math.max(person.wins || 0,entry.wins);
      if (entry.served != null) merged.served = Math.max(person.served || 0,entry.served);
      if ((!person.role || person.role==='none') && entry.role) merged.role=entry.role;
      combined[index] = merged;
    } else {
      byId.set(id, combined.length);
      combined.push({ id, name: entry.name, trait: entry.trait, historical: !!entry.historical, tier: entry.tier,
        wins: entry.wins || 0, role: entry.role, served: entry.served, recordedTurn: entry.turn });
    }
  }
  return combined;
}
export function campaignHistoryOf(state, civId) {
  const own = (state.newsLog || []).filter(n => (n.civIds || []).includes(civId) && important(n));
  if (civId !== state.playerCivilizationId) return { events: own, people: [] };
  const history = state.campaignHistory;
  const byKey = new Map();
  for (const n of [...(history?.events || []), ...own]) byKey.set(key(n), n);
  return { events: [...byKey.values()].sort((a,b) => (a.turn || 0) - (b.turn || 0)), people: withNotableCareers(history?.people || [], state.gpLegacy?.[civId]) };
}
