/**
 * One age, two faces (CEO, 27 Dec 2026): the Modern Era opens in 1930. Until about 1950 it has brick factories, propellers
 * and gray battleships; skyscrapers, jets and flight decks come after. Everything that picks a picture by era asks here.
 */
const EARLY_UNTIL = 1950, listeners = [];
let early = false;
export const isEarlyModern = () => early;
/** The set of pictures an era wears today. */
export const lookOf = era => early && era === 'modern' ? 'industrial' : era;
export const onEraLook = fn => { listeners.push(fn); fn(early); };
export function setEarlyModern(on) { on = !!on; if (on === early) return; early = on; for (const fn of listeners) fn(early); }
/** From the campaign itself: its own calendar decides, so a loaded game looks right too. */
export const lookFromState = state => setEarlyModern(state?.calendar?.eraId === 'modern' && state.calendar.suffix !== 'BC' && Number(state.calendar.year) < EARLY_UNTIL);
