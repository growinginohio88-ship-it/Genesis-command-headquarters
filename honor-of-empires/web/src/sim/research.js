/** Research helpers (Core Build 0.15): paths through the tree, the queue, and per-tech progress. */
import { TECH_BY_ID, ERA_BY_ID } from '../data/rules.js';

/** A technology is researchable only once its civilization has entered the technology's era. */
export function techEraAvailable(state, civId, techId) {
  const tech = TECH_BY_ID[techId];
  const civEra = ERA_BY_ID[state?.civilizations?.[civId]?.eraId];
  const techEra = ERA_BY_ID[tech?.era];
  return !!tech && !!civEra && !!techEra && techEra.index <= civEra.index;
}

/** Every unknown tech needed to reach `techId`, in an order that can be researched (prerequisites first). */
export function researchPath(state, civId, techId) {
  const known = new Set(state.research[civId]?.known ?? []); const out = []; const seen = new Set();
  const visit = (id) => {
    if (known.has(id) || seen.has(id)) return; const t = TECH_BY_ID[id]; if (!t) return; seen.add(id);
    for (const r of t.requires) visit(r);
    out.push(id);
  };
  visit(techId);
  return out.some(id => !techEraAvailable(state, civId, id)) ? [] : out;
}
/** Switch what a nation is researching; progress on the old tech is kept for later (as in Civilization). */
export function setResearch(R, techId) {
  if (R.current === techId) return;
  R.partial ??= {};
  if (R.current && R.progress > 0) { R.partial[R.current] = R.progress; R.progress = 0; }
  // with nothing under way, leftover research (overflow from the last tech) carries into the next
  R.progress = (R.progress || 0) + ((techId && R.partial[techId]) || 0);
  if (techId) delete R.partial[techId];
  R.current = techId;
}
/** After a tech is learned, start the next one in the queue (skipping anything already known). */
export function nextFromQueue(R, state = null, civId = null) {
  while (R.queue?.length) {
    const id = R.queue[0];
    if (R.known.includes(id)) { R.queue.shift(); continue; }
    const t = TECH_BY_ID[id];
    if (!t) { R.queue = []; return null; }
    // Legacy saves may contain a future-era queue item. Drop it; the player can queue it
    // again after the civilization reaches that era. Future tech is preview-only meanwhile.
    if (state && civId && !techEraAvailable(state, civId, id)) { R.queue.shift(); continue; }
    if (!t.requires.every(x => R.known.includes(x))) { R.queue = []; return null; }
    R.queue.shift();
    setResearch(R, id);
    return id;
  }
  return null;
}
