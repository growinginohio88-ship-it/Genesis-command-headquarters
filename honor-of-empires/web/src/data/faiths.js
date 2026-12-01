/**
 * Faiths for the Medieval religion system. IDs and names come from the master bundle registry
 * (REL_*). Effects are first-pass, deliberately small, and identical in kind across faiths —
 * a faith is a choice of emphasis, not a ranking. Data only; Gemini/Muse may extend it.
 */
import { RELIGIONS_AND_IDEOLOGIES } from './registry.js';
/** The world's faiths (Core Build 0.10, CEO directive: realistic, and every main religion possible).
 *  - era: when a faith can first exist (0 Ancient … 5 Industrial).
 *  - origin: the culture regions where it is born; elsewhere it must be met first (see faithAvailable).
 *  - parent: the faith it grows from (Vedic → Hinduism; Christianity → Catholic / Orthodox → Protestant; Islam → Sunni / Shia).
 *  - folk: the old ways every land starts with; any state may keep them.
 *  Effects are small and of the same kind across faiths: a faith is an emphasis, not a ranking.
 *  Original REL_* ids from the master bundle are kept; new ids follow the same pattern. */
const F = (id, name, era, origin, effects, hue, extra = {}) => ({ id, name, eraIndex: era, origin, effects, hue, parent: null, requires: null, folk: false, ...extra });
export const FAITHS = [
  // the old ways (Ancient)
  F('REL_ANIMISM', 'Totemic Animism & Ancestor Veneration', 0, ['austronesian', 'american', 'arctic', 'oceanian', 'east_asian', 'mesoamerican', 'andean'], { foodPct: 5, stability: 3 }, 95, { folk: true, family: 'folk' }),
  F('REL_SKY_FATHER', 'Tengri / Sky-Father Cults', 0, ['steppe', 'germanic', 'celtic', 'iranian', 'indic', 'balkan'], { attackPct: 5, mountedCostPct: -10 }, 190, { folk: true, family: 'folk' }),
  F('REL_EARTH_MOTHER', 'Chthonic / Fertility Cults', 0, ['anatolian', 'aegean', 'italic', 'iberian', 'levantine', 'mesopotamian', 'nile', 'berber', 'sinitic'], { growthPct: 10 }, 32, { folk: true, family: 'folk' }),
  F('REL_AFRICAN', 'Orisha & Ancestral Faiths', 0, ['bantu'], { growthPct: 5, stability: 3 }, 22, { folk: true, family: 'folk' }),
  // the first temples (Bronze)
  F('REL_SOLAR', 'Solar & Astral Cults', 1, ['nile'], { influence: 0.3, stability: 3 }, 48, { requires: 'polytheism', family: 'pagan' }),
  F('REL_MESOPOTAMIAN', 'Cuneiform Pantheon', 1, ['mesopotamian'], { researchPct: 5, goldPct: 5 }, 12, { requires: 'polytheism', family: 'pagan' }),
  F('REL_VEDIC', 'Vedic / Dharmic Traditions', 1, ['indic'], { stability: 5, researchPct: 5 }, 28, { requires: 'polytheism', family: 'dharmic' }),
  F('REL_MESOAMERICAN', 'Teotl & the Feathered Serpent', 1, ['mesoamerican'], { influence: 0.2, attackPct: 5 }, 340, { requires: 'polytheism', family: 'pagan' }),
  F('REL_ANDEAN', 'Inti & the Andean Huacas', 1, ['andean'], { foodPct: 5, stability: 3 }, 55, { requires: 'polytheism', family: 'pagan' }),
  // the Axial Age (Iron)
  F('REL_JUDAISM', 'Judaism', 2, ['levantine'], { researchPct: 5, stability: 4 }, 222, { requires: 'writing', family: 'abrahamic' }),
  F('REL_HELLENIC', 'Olympian / Civic Polytheism', 2, ['aegean', 'italic'], { researchPct: 10 }, 205, { requires: 'polytheism', family: 'pagan' }),
  F('REL_ZOROASTRIAN', 'Mazdaism / Dualist Fire Cults', 2, ['iranian'], { stability: 5, integration: 1 }, 8, { requires: 'philosophy', family: 'iranic' }),
  F('REL_DRUIDIC', 'Celtic / Sacred Grove Polytheism', 2, ['celtic'], { woodPct: 10, defensePct: 5 }, 128, { family: 'pagan' }),
  F('REL_NORSE', 'Asatru / Warrior Pantheon', 2, ['germanic'], { attackPct: 10 }, 235, { family: 'pagan' }),
  F('REL_HINDUISM', 'Hinduism', 2, ['indic'], { stability: 5, researchPct: 5, growthPct: 5 }, 22, { parent: 'REL_VEDIC', requires: 'philosophy', family: 'dharmic' }),
  F('REL_BUDDHISM', 'Buddhism (Theravada / Mahayana / Vajrayana)', 2, ['indic'], { stability: 8 }, 42, { requires: 'philosophy', family: 'dharmic', missionary: true }),
  F('REL_JAINISM', 'Jainism', 2, ['indic'], { goldPct: 5, stability: 4 }, 60, { requires: 'philosophy', family: 'dharmic' }),
  F('REL_CONFUCIAN', 'Confucian Bureaucratic Ethos', 2, ['sinitic'], { goldPct: 5, influence: 0.2 }, 355, { requires: 'philosophy', family: 'east_asian' }),
  F('REL_TAOISM', 'Taoism', 2, ['sinitic'], { growthPct: 5, researchPct: 5 }, 170, { requires: 'philosophy', family: 'east_asian' }),
  F('REL_SHINTO', 'Shinto', 2, ['east_asian'], { stability: 5, defensePct: 5 }, 0, { family: 'east_asian' }),
  F('REL_ABRAHAMIC_CHR', 'Christianity', 2, ['levantine'], { stability: 5, conversion: 0.02 }, 265, { requires: 'philosophy', family: 'abrahamic' }),
  // the great schisms (Medieval)
  F('REL_CATHOLIC', 'Catholic Christianity', 3, [], { stability: 5, influence: 0.3, conversion: 0.02 }, 275, { parent: 'REL_ABRAHAMIC_CHR', requires: 'theology', family: 'abrahamic' }),
  F('REL_ORTHODOX', 'Orthodox Christianity', 3, [], { stability: 6, defensePct: 5, conversion: 0.01 }, 250, { parent: 'REL_ABRAHAMIC_CHR', requires: 'theology', family: 'abrahamic' }),
  F('REL_ABRAHAMIC_ISL', 'Islam', 3, ['levantine'], { tradePct: 10, conversion: 0.02 }, 140, { requires: 'theology', family: 'abrahamic' }),
  F('REL_SUNNI', 'Sunni Islam', 3, [], { tradePct: 10, stability: 3, conversion: 0.02 }, 130, { parent: 'REL_ABRAHAMIC_ISL', requires: 'scholasticism', family: 'abrahamic' }),
  F('REL_SHIA', 'Shia Islam', 3, [], { tradePct: 5, stability: 5, influence: 0.2 }, 155, { parent: 'REL_ABRAHAMIC_ISL', requires: 'scholasticism', family: 'abrahamic' }),
  // reformations (Renaissance)
  F('REL_PROTESTANT', 'Protestant Christianity', 4, [], { researchPct: 10, goldPct: 5 }, 290, { parent: 'REL_CATHOLIC', requires: 'printing_press', family: 'abrahamic' }),
  F('REL_SIKHISM', 'Sikhism', 4, ['indic'], { attackPct: 5, stability: 5 }, 75, { requires: 'printing_press', family: 'dharmic' }),
  // the modern age (Industrial)
  F('REL_SECULAR', 'Secular Humanism', 5, ['*'], { researchPct: 10, stability: -2 }, 0, { requires: 'democracy', family: 'secular', grey: true }),
];
/** How strongly a region's people lean to each of their own faiths when a state chooses (higher wins). */
const PREF = { REL_HINDUISM: 3, REL_BUDDHISM: 2, REL_VEDIC: 1.2, REL_JAINISM: 0.5, REL_SIKHISM: 0.6, REL_CONFUCIAN: 2, REL_TAOISM: 1.5, REL_SHINTO: 2, REL_JUDAISM: 1, REL_ABRAHAMIC_CHR: 2, REL_ABRAHAMIC_ISL: 3, REL_HELLENIC: 2, REL_SECULAR: 0.3 };
for (const f of FAITHS) f.pref = f.folk ? 0.2 : PREF[f.id] ?? 1;
/** Which branch a region's people take when their faith divides. */
export const BRANCH_REGIONS = { REL_ORTHODOX: ['balkan', 'anatolian', 'aegean', 'steppe', 'levantine', 'nile'], REL_CATHOLIC: ['italic', 'iberian', 'celtic', 'germanic', 'berber'], REL_SHIA: ['iranian', 'mesopotamian'], REL_PROTESTANT: ['germanic', 'celtic'] };
export const FAITH_BY_ID = Object.fromEntries(FAITHS.map(f => [f.id, f]));
/** The old ways a region's land holds at the start of the game. */
export const REGION_FOLK = Object.fromEntries(FAITHS.filter(f => f.folk).flatMap(f => f.origin.map(r => [r, f.id])));
/** A region's own organised tradition, newest first, among faiths available to a civ (used by the AI). */
export const REGION_FAITH = Object.fromEntries(Object.keys(REGION_FOLK).map(r => [r, FAITHS.filter(f => !f.folk && f.origin.includes(r)).sort((a, b) => b.eraIndex - a.eraIndex)[0]?.id ?? REGION_FOLK[r]]));
export const FAITH_RULES = { conversionBase: 0.03, perBuildingFaith: 0.04, perSameNeighbour: 0.015, foreignSpread: 0.006, unrest: 15, changeCost: 60, changeStability: 15, changeCooldown: 30, opinionSame: 0.3, opinionOther: -0.2 };
/** Ideologies (Modern Era) from the bundle registry (IDEO_*): one small emphasis each. */
const IFX = { IDEO_LIBERALISM: { tradePct: 20, researchPct: 5 }, IDEO_SOCIALISM: { buildSpeed: 20, stability: 5 }, IDEO_NATIONALISM: { manpowerPct: 20, attackPct: 5 }, IDEO_TECHNOCRACY: { researchPct: 20 }, IDEO_ECOCENTRISM: { foodPct: 15, growthPct: 5, stability: 3 }, IDEO_STELLAR_MANIFEST: { spacePct: 30, launchPct: -25, stability: 3 } };
const IHUE = { IDEO_LIBERALISM: 210, IDEO_SOCIALISM: 0, IDEO_NATIONALISM: 30, IDEO_TECHNOCRACY: 190, IDEO_ECOCENTRISM: 120, IDEO_STELLAR_MANIFEST: 275 };
const IREQ = { IDEO_STELLAR_MANIFEST: 'cosmic_expansionism' };
export const IDEOLOGIES = RELIGIONS_AND_IDEOLOGIES.filter(r => IFX[r.id]).map(r => ({ id: r.id, name: r.name, effects: IFX[r.id], hue: IHUE[r.id], requires: IREQ[r.id] ?? null }));
export const IDEOLOGY_BY_ID = Object.fromEntries(IDEOLOGIES.map(i => [i.id, i]));
