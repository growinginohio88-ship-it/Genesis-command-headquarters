/**
 * Build 1.1 victory watch (CEO direction, 5 Dec 2026): the world is told when a nation marches toward victory,
 * with the ways to stop it, and the march itself presses on the Doomsday Clock (see future.js clockDrift).
 */
import { victoryRace } from './victory.js';

/** Progress marks that are announced; below HALT a march that was announced is reported halted. */
export const VICTORY_MARKS = [50, 75, 90];
const HALT = 40;
/** How each victory path can be stopped, with the game's existing tools. */
export const HOW_TO_STOP = {
  domination: 'Ally against them (alliances and defense pacts), retake lost land in war, or Fund Insurgents in their conquests.',
  exodus: 'Take their Launch Complex city in war (no new launches), Sabotage or Cyber Strike them to delay their Megaproject and research.',
  cultural: 'Take, buy or win over the cities where their World Wonders stand. A Wonder counts for whoever holds it, and a war ends a Heritage Accord.',
  diplomatic: 'Break their bloc: Denounce them, win their partners over with your own alliances, or Fund Insurgents in their vassals.',
  ascension: 'Pull the Doomsday Clock back: counter-technologies, World Assembly treaties and arms reduction.',
};

/** Announce new progress marks and halted marches. Called once a turn from the victory check. */
export function advanceVictoryWatch(state, newsFn) {
  state.victoryWatch ??= {};
  const pid = state.playerCivilizationId;
  const race = victoryRace(state);
  // at 50% only a path's single clear leader is announced (a crowd level at 50% is no march); 75% and 90% always are
  const lead = {}, ties = {};
  for (const [, v] of race) for (const p of v.paths) { if (p.pct > (lead[p.id] || 0)) { lead[p.id] = p.pct; ties[p.id] = 1; } else if (p.pct === lead[p.id]) ties[p.id]++; }
  for (const [civId, v] of race) {
    const civ = state.civilizations[civId]; if (!civ?.alive || civ.isTribe) continue;
    const seen = (state.victoryWatch[civId] ??= {});
    for (const p of v.paths) {
      if (p.id === 'ascension') continue;
      const mark = VICTORY_MARKS.filter(m => p.pct >= m).pop() || 0;
      const was = seen[p.id] || 0;
      if (mark > was && (mark >= 75 || (p.pct >= lead[p.id] && ties[p.id] === 1))) {
        seen[p.id] = mark;
        const mine = civId === pid;
        const text = mine
          ? `${p.icon} You are ${p.pct}% of the way to ${p.name} (${p.detail}). Rival nations will move to stop you.`
          : `${p.icon} ${civ.displayName} march${civ.isPlayer ? '' : 'es'} toward ${p.name}: ${p.pct}% (${p.detail}). To stop them: ${HOW_TO_STOP[p.id] || 'oppose them.'}`;
        newsFn?.({ kind: 'victory', text, civIds: [civId, pid], importance: mark >= 75 || mine ? 3 : 2, public: true });
      } else if (was && p.pct < HALT) {
        seen[p.id] = 0;
        newsFn?.({ kind: 'victory', text: `${p.icon} ${civ.displayName}'s march toward ${p.name} has been halted (${p.pct}%).`, civIds: [civId, pid], importance: 2, public: true });
      }
    }
  }
}

/** Doomsday Clock pressure from the nation closest to victory: nothing below 60%, up to `max` a turn at 100%. */
export function victoryClockPressure(state, max) {
  let top = 0;
  for (const [, v] of victoryRace(state)) for (const p of v.paths) if (p.id !== 'ascension' && p.pct > top) top = p.pct;
  return top > 60 ? max * (top - 60) / 40 : 0;
}
