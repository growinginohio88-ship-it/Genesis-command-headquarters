import { unitsStrength } from './effects.js';
import { WONDER_BY_ID } from '../data/wonders.js';

/** Canonical military power used by the Legacy score and strategic evaluation. */
export function armyPower(state, civId) {
  let power = 0;
  const hasUnits = units => Object.values(units || {}).some(count => Number(count) > 0);
  for (const army of Object.values(state.armies || {})) {
    if (army.owner === civId && hasUnits(army.units)) power += unitsStrength(state, civId, army.units, { attacking: true });
  }
  for (const city of Object.values(state.cities || {})) {
    if (state.territories?.[city.territoryId]?.owner === civId && hasUnits(city.garrison)) {
      power += unitsStrength(state, civId, city.garrison, { attacking: false }) * 0.5;
    }
  }
  return power;
}

/**
 * The one authoritative Legacy calculation.
 * Military = field/garrison strength (60%) + historic battle victories.
 * Economy = population + owned territory + city development.
 * Influence = knowledge, future progress, space achievements, Great People,
 * government transformations, and the explicit legacy value of completed Wonders.
 */
export function legacyScoreForCiv(state, civId) {
  const territories = Object.values(state.territories || {}).filter(t => t.owner === civId);
  const territoryCount = territories.length;
  const population = territories.reduce((sum, t) => sum + (t.pop || 0), 0);
  const cities = territories.filter(t => state.cities?.[t.id] && !state.cities[t.id].ruins);
  let cityDevelopment = 0;
  for (const city of Object.values(state.cities || {})) {
    if (state.territories?.[city.territoryId]?.owner !== civId) continue;
    cityDevelopment += (city.buildings?.length || 0) * 3 + (city.level || 1) * 5;
  }
  const greatPeople = Object.values(state.greatPeople || {}).filter(g => g?.civId === civId).length;
  const historicWins = (state.historicBattles || []).filter(b => b.winnerId === civId).length;
  let wonderLegacy = 0, builtWonders = 0;
  for (const [wonderId, record] of Object.entries(state.wonders?.built || {})) {
    if (record.owner !== civId) continue;
    builtWonders++;
    // Preserve both the legacy victory's 80-point Wonder weight and the Wonder's configured legacy bonus.
    wonderLegacy += 80 + (WONDER_BY_ID[wonderId]?.legacy ?? 20);
  }
  const techs = state.research?.[civId]?.known?.length || 0;
  const futureLevel = state.research?.[civId]?.futureLevel || 0;
  const colonies = state.space?.[civId]?.colonies?.length || 0;
  const megaprojects = state.space?.[civId]?.done?.length || 0;
  const transformations = state.nationTransformations?.[civId]?.history?.length || 0;

  const military = armyPower(state, civId) * 0.6 + historicWins * 40;
  const economy = population * 1.5 + territoryCount * 4 + cityDevelopment;
  const influence = techs * 6 + futureLevel * 40 + colonies * 30 + megaprojects * 60
    + greatPeople * 10 + transformations * 25 + wonderLegacy;

  const scoreParts = {
    military: Math.round(military),
    economy: Math.round(economy),
    influence: Math.round(influence),
  };
  const score = scoreParts.military + scoreParts.economy + scoreParts.influence;
  return {
    score, scoreParts, territories: territoryCount, cities: cities.length,
    techs, pop: Math.round(population), historicWins, builtWonders, wonderLegacy,
  };
}


/** Rank every non-tribal civilization by the canonical Legacy score. */
export function rankLegacyScores(state) {
  const rows = Object.entries(state.civilizations || {})
    .filter(([, civ]) => !civ.isTribe)
    .map(([civId, civ]) => {
      const result = legacyScoreForCiv(state, civId);
      return { civId, name: civ.displayName || civ.name || civId, alive: !!civ.alive, ...result };
    })
    .sort((a, b) => b.score - a.score || String(a.civId).localeCompare(String(b.civId)));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}
