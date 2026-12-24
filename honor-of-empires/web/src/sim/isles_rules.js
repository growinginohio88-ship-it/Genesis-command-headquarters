/**
 * What the guided story of the Isles asks of the rivals (CEO, 24 December 2026).
 *
 * While the player is learning (up to his second conquest) nobody marches on his land and nobody opens a new war with him;
 * after that the war is fair, but he is never set upon by a whole empire at once: a rival's vassals wait to see who wins,
 * at most two nations attack him of their own will at a time, and in the gentle setting his capital is left alone. "Hard: no help" and the free short map know none of this.
 */
import { pairKey } from './util.js';
export const gentleStory = s => !!s?.story && !s.story.closed && s.settings?.campaign === 'isles' && s.settings?.difficulty !== 'Legendary';
export const learningStory = s => gentleStory(s) && s.story.at < (s.story.learnTo ?? 0);
const warsOn = (s, pid) => Object.entries(s.diplomacy || {}).filter(([k, r]) => r.status === 'war' && k.split('|').includes(pid)).length;
/** Orders the rivals may give this turn. */
export function storyOrders(s, orders) {
  if (!gentleStory(s)) return orders; const pid = s.playerCivilizationId, learning = learningStory(s); let left = learning ? 0 : Math.max(0, 2 - warsOn(s, pid)); const easy = s.settings?.difficulty === 'Story', cap = s.civilizations[pid]?.capitalId; let blows = learning ? 0 : easy ? 1 : 3;
  return orders.filter(o => {
    if (o.civId === pid) return true;
    if (o.type === 'diplomacy' && o.action === 'declare_war' && o.targetCivId === pid) return left-- > 0;
    if (o.type === 'army_move' && (o.stance === 'attack' || o.stance === 'raid') && s.territories[o.targetId]?.owner === pid) return !(easy && o.targetId === cap) && blows-- > 0;
    return true;
  });
}
/** Vassals and friends of a rival stay at home when he and the player go to war. */
export const alliesWait = (s, a, b) => gentleStory(s) && (a === s.playerCivilizationId || b === s.playerCivilizationId);
/** The player's engines work faster: a lesson should not take twenty years. */
export const siegeHaste = (s, by) => !gentleStory(s) || by !== s.playerCivilizationId ? 1 : learningStory(s) ? 3 : 2;
export { pairKey };
