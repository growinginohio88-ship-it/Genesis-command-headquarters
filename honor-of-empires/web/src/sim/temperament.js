/**
 * Temperament (27 Dec 2026): how a nation is led. The archetype (data/ai_profiles.js) says what a nation wants; the
 * temperament says how far its present leader will go for it. It belongs to the person, so a new leader can turn a
 * careful neighbour into a dangerous one, and back. Most leaders are careful. A few fight because they like it.
 *
 *  odds     how strong a victim may be beside us (1 = the usual reading)      war     how readily war is chosen
 *  opinion  added to the opinion below which war is thinkable                 attack  strength wanted before an assault
 *  peace    how willing to settle (1 = usual, lower fights on)                army    size of the forces kept
 *  reserve  turns of income kept in the treasury before the rest is spent     tired   war weariness that stops new wars
 *  raid, sack, raze   how often a war is fought that way                      nuke    readiness to strike first
 */
import { hashString } from './util.js';

export const TEMPERS = {
  cautious:    { id: 'cautious', name: 'Cautious', weight: 36, odds: .85, war: -.05, opinion: -5, attack: 1.25, peace: 1.25, army: 1, reserve: 6, tired: 35, raid: .5, sack: .03, raze: 0, nuke: 0, text: 'Fights when it must, and only with good odds.' },
  steady:      { id: 'steady', name: 'Steady', weight: 24, odds: 1, war: 0, opinion: 0, attack: 1.1, peace: 1, army: 1, reserve: 4, tired: 50, raid: 1, sack: .1, raze: .01, nuke: .5, text: 'Weighs every war against what it brings.' },
  opportunist: { id: 'opportunist', name: 'Opportunist', weight: 14, odds: 1, war: .06, opinion: 12, attack: 1.1, peace: 1.1, army: 1.05, reserve: 4, tired: 50, raid: 1.6, sack: .35, raze: .02, nuke: .5, text: 'Strikes neighbors who are weak, broke or busy elsewhere.' },
  bold:        { id: 'bold', name: 'Bold', weight: 12, odds: 1.4, war: .16, opinion: 15, attack: .98, peace: .8, army: 1.2, reserve: 3, tired: 65, raid: 1.2, sack: .2, raze: .03, nuke: 1, text: 'Takes risks for glory and accepts even odds.' },
  warmonger:   { id: 'warmonger', name: 'Warmonger', weight: 6, odds: 2.4, war: .45, opinion: 45, attack: .85, peace: .45, army: 1.45, reserve: 2, tired: 85, raid: 1.8, sack: .5, raze: .12, nuke: 2, text: 'Wants war for its own sake, win or lose.' },
  proud:       { id: 'proud', name: 'Proud', weight: 5, odds: 1.25, war: .04, opinion: 5, attack: 1.05, peace: .5, army: 1.15, reserve: 5, tired: 70, raid: .8, sack: .12, raze: .02, nuke: 1.5, text: 'Never forgets an insult or a lost land, and hates to give in.' },
  schemer:     { id: 'schemer', name: 'Schemer', weight: 3, odds: .95, war: 0, opinion: 5, attack: 1.15, peace: 1.1, army: .95, reserve: 5, tired: 50, raid: .8, sack: .1, raze: 0, nuke: .5, text: 'Prefers spies, gold and other people’s wars.' },
};
const LEAN = {
  conqueror: { bold: 3, warmonger: 4, cautious: .4 }, tactician: { bold: 1.6, opportunist: 1.5 }, defender: { cautious: 1.5, proud: 3, warmonger: .2 }, horselord: { bold: 2, opportunist: 2, warmonger: 2 },
  zealot: { warmonger: 2, proud: 2, cautious: .7 }, unifier: { bold: 2, steady: 1.3 }, admiral: { opportunist: 1.6, bold: 1.4 }, diplomat: { schemer: 3, warmonger: .1, cautious: 1.3 },
  spymaster: { schemer: 9, opportunist: 2 }, merchant: { opportunist: 1.5, cautious: 1.3, warmonger: .2 }, scholar: { cautious: 1.5, warmonger: .2 }, philosopher: { cautious: 1.5, warmonger: .1 }, cleric: { cautious: 1.3, proud: 1.5, warmonger: .5 },
  militaristic: { bold: 2.2, warmonger: 3, cautious: .45 }, economic: { cautious: 1.3, warmonger: .4 }, diplomatic: { cautious: 1.3, schemer: 2, warmonger: .3 }, religious: { proud: 2, warmonger: 1.3 }, scientific: { cautious: 1.2, warmonger: .5 },
};
/** The temperament a leader brings: the same person always leads the same way. */
export function temperIdOf(state, civId) {
  const civ = state.civilizations?.[civId]; if (!civ) return 'steady';
  const gp = state.greatPeople?.[civ.leaderGpId], person = gp?.alive ? gp : null;
  const lean = [LEAN[person?.trait], LEAN[civ.aiArchetype]], drive = civ.ai?.aggression ?? .5;
  const rows = Object.values(TEMPERS).map(t => { let w = t.weight; for (const l of lean) w *= l?.[t.id] ?? 1; if (['bold', 'warmonger'].includes(t.id)) w *= .4 + drive * 1.2; return [t.id, w]; });
  const roll = hashString(`temper:${state.meta?.seed ?? state.rngSeed ?? 0}:${civ.rosterId || civId}:${person ? person.legendId || person.name || person.id : civ.eraId}`) % 100000 / 100000 * rows.reduce((n, r) => n + r[1], 0);
  let at = 0; for (const [id, w] of rows) { at += w; if (roll < at) return id; }
  return 'steady';
}
export const temperOf = (state, civId) => TEMPERS[state.civilizations?.[civId]?.temper] || TEMPERS[temperIdOf(state, civId)];
/** Once a turn: a change of leader may change the course of a nation, and its neighbours hear of it. */
export function temperTurn(state, say, knownTo = () => true) {
  for (const civ of Object.values(state.civilizations || {})) {
    if (!civ.alive || civ.isPlayer || civ.isTribe) continue;
    const leader = civ.leaderGpId || civ.eraId; if (civ.temper && civ.temperOf === leader) continue;
    const was = civ.temper, now = temperIdOf(state, civ.id); civ.temper = now; civ.temperOf = leader;
    if (was && was !== now && state.playerCivilizationId && knownTo(civ.id)) {
      const gp = state.greatPeople?.[civ.leaderGpId], risky = ['bold', 'warmonger', 'opportunist'].includes(now);
      say?.({ kind: 'diplomacy', text: `${gp?.name || 'A new leader'} now leads ${civ.displayName}: ${TEMPERS[now].name.toLowerCase()}. ${TEMPERS[now].text}`, civIds: [civ.id, state.playerCivilizationId], importance: risky ? 2 : 1 });
    }
  }
}
