/** Research helpers (Core Build 0.15): paths through the tree, the queue, and per-tech progress. */
import { TECH_BY_ID } from '../data/rules.js';

/** Every unknown tech needed to reach `techId`, in an order that can be researched (prerequisites first). */
export function researchPath(state, civId, techId) {
  const known = new Set(state.research[civId]?.known ?? []); const out = []; const seen = new Set();
  const visit = (id) => {
    if (known.has(id) || seen.has(id)) return; const t = TECH_BY_ID[id]; if (!t) return; seen.add(id);
    for (const r of t.requires) visit(r);
    out.push(id);
  };
  visit(techId);
  return out;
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
export function nextFromQueue(R) {
  while (R.queue?.length) {
    const id = R.queue.shift();
    if (R.known.includes(id)) continue;
    const t = TECH_BY_ID[id];
    if (t && t.requires.every(x => R.known.includes(x))) { setResearch(R, id); return id; }
    R.queue = []; return null; // the queue no longer makes sense
  }
  return null;
}
