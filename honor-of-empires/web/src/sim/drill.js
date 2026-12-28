/**
 * Drill (27 Dec 2026, CEO: formations "through technology that we already learn, growing in ability as you grow").
 * One technology of each age teaches troops to keep their formation. Every one known makes all formations stronger,
 * and twice as strong when the formation is the right answer to the enemy's.
 */
export const DRILL_TECHS = ['war_bands', 'phalanx_drill', 'camp_discipline', 'pike_drill', 'drilled_regiments', 'combat_engineering', 'mobile_warfare', 'neural_command'];
export const DRILL_PCT = 1.5;
export const drillLevel = (state, civId) => { const known = state?.research?.[civId]?.known; return known ? DRILL_TECHS.reduce((n, id) => n + (known.includes(id) ? 1 : 0), 0) : 0; };
export const nextDrill = (state, civId) => { const known = state?.research?.[civId]?.known || []; return DRILL_TECHS.find(id => !known.includes(id)) || null; };
/** What the drill of this army adds to its formation. */
export const drillMult = (state, civId, beats = false) => 1 + drillLevel(state, civId) * DRILL_PCT * (beats ? 2 : 1) / 100;
