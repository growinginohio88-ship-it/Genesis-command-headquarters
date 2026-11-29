/**
 * Flagship Historical Scenario Profiles (Build 1.2).
 * Applies realistic regional heartland sizes, demographic population weights,
 * and starting resource/army scaling on top of the canonical 807-territory map
 * for flagship later-era starts (1450 Renaissance, 1760 Industrial, 1945 Modern).
 */
export const HISTORICAL_PROFILES = {
  renaissance: [
    { match: /ottoman|turkey/i, territories: 6, popMult: 1.25, goldMult: 1.25 },
    { match: /ming|china/i, territories: 8, popMult: 1.55, goldMult: 1.35 },
    { match: /france|frank/i, territories: 5, popMult: 1.2, goldMult: 1.2 },
    { match: /spain|castile|aragon/i, territories: 5, popMult: 1.15, goldMult: 1.25 },
    { match: /russia|muscov|tsardom/i, territories: 6, popMult: 1.15, goldMult: 1.1 },
    { match: /mughal|india|vijayanagara/i, territories: 6, popMult: 1.4, goldMult: 1.25 },
    { match: /inca|tawantinsuyu|aztec|mexica/i, territories: 4, popMult: 1.15, goldMult: 1.15 },
    { match: /england|britain/i, territories: 4, popMult: 1.1, goldMult: 1.2 },
  ],
  industrial: [
    { match: /british|britain|united kingdom/i, territories: 7, popMult: 1.3, goldMult: 1.45 },
    { match: /russian|soviet/i, territories: 8, popMult: 1.35, goldMult: 1.2 },
    { match: /qing|china/i, territories: 8, popMult: 1.6, goldMult: 1.25 },
    { match: /france|french/i, territories: 6, popMult: 1.25, goldMult: 1.3 },
    { match: /german|prussia/i, territories: 5, popMult: 1.25, goldMult: 1.35 },
    { match: /united states|american/i, territories: 6, popMult: 1.25, goldMult: 1.35 },
    { match: /ottoman/i, territories: 5, popMult: 1.15, goldMult: 1.1 },
    { match: /japan|meiji/i, territories: 4, popMult: 1.2, goldMult: 1.25 },
  ],
  modern: [
    { match: /united states|usa|american/i, territories: 8, popMult: 1.45, goldMult: 1.5 },
    { match: /russian|soviet/i, territories: 8, popMult: 1.35, goldMult: 1.35 },
    { match: /china|chinese/i, territories: 8, popMult: 1.7, goldMult: 1.35 },
    { match: /india|bharat/i, territories: 7, popMult: 1.65, goldMult: 1.25 },
    { match: /united kingdom|britain/i, territories: 5, popMult: 1.2, goldMult: 1.35 },
    { match: /france|german|eu/i, territories: 5, popMult: 1.2, goldMult: 1.35 },
    { match: /brazil|japan/i, territories: 5, popMult: 1.25, goldMult: 1.25 },
  ],
};

export function historicalProfileFor(eraId, nationName = '') {
  const list = HISTORICAL_PROFILES[eraId];
  if (!list || !nationName) return null;
  return list.find(p => p.match.test(nationName)) || null;
}
