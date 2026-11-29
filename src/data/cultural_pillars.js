/**
 * Honor of Empires — Build 3.5 Six Cultural Pillars
 * Every culture group has:
 *  1. Core Strength (passive terrain & economy edge)
 *  2. Unique Infrastructure / Special Build (e.g., Roman/Imperial Stone Roads, Qanat Oasis, Grand Arsenal)
 *  3. Cultural Unique Units (8-era signature unit line)
 * Displayed right inside the New Campaign Selection Panel and applied directly in sim/effects.js.
 */

export const CULTURAL_PILLARS = {
  'Woodland People': {
    strength: '+20% Timber · +25% Forest Ambush · Stretches enemy supply in woods',
    uniqueBuild: 'Sacred Grove & Forest Watch-Roads (+15% Wood & +4 Stability)',
    uniqueUnits: 'Celtic Warriors → Samurai → Forest Rangers',
    effects: { woodPct: 15, stability: 4 },
  },
  'Mountain People': {
    strength: '+20% Stone · +25% Highland Defense',
    uniqueBuild: 'Imperial / Roman Stone Roads (Faster road march & +15% Trade income)',
    uniqueUnits: 'Hoplites → Roman Legions → Alpine Guard',
    effects: { tradePct: 15, buildSpeed: 10 },
    romanRoads: true,
  },
  'Plains People': {
    strength: '+20% Food · −20% Cavalry & Mounted Cost',
    uniqueBuild: 'Royal Yam Relay Network (+1 Land Supply Reach & +10% Manpower)',
    uniqueUnits: 'Steppe Horse Archers → Winged Hussars → Armor Spearheads',
    effects: { manpowerPct: 10 },
    extraSupplyReach: 1,
  },
  'Coastal People': {
    strength: '+20% Coastal Food · Early Coastal Seafaring',
    uniqueBuild: 'Grand Maritime Arsenal (+25% Fleet Power & Auto-Suppresses Piracy)',
    uniqueUnits: 'Triremes → Venetian Galleasses → Carrier Strike Groups',
    effects: { navalPct: 25 },
  },
  'Desert People': {
    strength: '+20% Caravan & Trade Gold · Desert Endurance',
    uniqueBuild: 'Qanat Canal & Caravanserai (+20% Food & +15% Gold)',
    uniqueUnits: 'Nubian Archers → Mamluk Lancers → Desert SpecOps',
    effects: { foodPct: 20, goldPct: 15 },
  },
  'Arctic People': {
    strength: '+25% Arctic/Winter Defense · Hardy Coastal Raiders',
    uniqueBuild: 'Northern Icebreaker Shipyards (+20% Build Speed & +15% Attack)',
    uniqueUnits: 'Viking Huscarls → Ski Infantry → Polar Exo-Commandos',
    effects: { buildSpeed: 20, attackPct: 15 },
  },
};
