import { WONDERS } from '../data/wonders.js';

// New achievement, not inherited starting size. Eight new Wonders remain the
// standard; dated scenarios cannot demand works already built or lost at opening.
export const LEGACY_SCORE_TARGET = 2000, LEGACY_WONDERS = 8;
export function culturalWonderSlots(state) {
 const w=state.wonders||{};
 return WONDERS.filter(x=>w.lost?.[x.id]==null&&!(w.built?.[x.id]&&(w.built[x.id].turn??1)<=0)).length;
}
export function culturalTargets(state,civId,scale=1) {
 const origin=state.civilizations?.[civId]?.victoryStart||{},start=Math.max(0,origin.legacy||0);
 const slots=Math.max(0,Math.floor(origin.wondersAvailable??culturalWonderSlots(state)));
 const gain=Math.ceil(Math.max(LEGACY_SCORE_TARGET,start*.5)*scale/100)*100;
 return {legacyStart:start,legacyGain:gain,legacyGoal:start+gain,
  wonderGoal:Math.min(slots,Math.ceil(LEGACY_WONDERS*scale)),available:slots>0&&state.settings?.wondersEnabled!==false};
}
