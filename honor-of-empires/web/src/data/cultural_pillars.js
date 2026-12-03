/**
 * Honor of Empires — Build 3.5 Six Cultural Pillars
 * Every culture group has:
 *  1. Core Strength (passive terrain & economy edge)
 *  2. Unique Infrastructure / Special Build (e.g., Roman/Imperial Stone Roads, Qanat Oasis, Grand Arsenal)
 *  3. Cultural Unique Units (8-era signature unit line)
 * Displayed right inside the New Campaign Selection Panel and applied directly in sim/effects.js.
 */

export const CULTURAL_PILLARS = {
  'Woodland People': { strength:'+20% Timber · +15% Forest Defence · Leaner gold', uniqueBuild:'Sacred Grove & Forest Watch-Roads (+10% Wood & +4 Stability)', uniqueUnits:'Celtic Warriors → Samurai → Forest Rangers', effects:{ woodPct:10, stability:4 } },
  'Mountain People': { strength:'+20% Stone · +10% Mine Gold · +15% Highland Defence', uniqueBuild:'Imperial / Roman Stone Roads (+12% Trade & +8% Build Speed)', uniqueUnits:'Hoplites → Roman Legions → Alpine Guard', effects:{ tradePct:12, buildSpeed:8 }, romanRoads:true },
  'Plains People': { strength:'+18% Food · −15% Mounted Cost · +16% Manpower (package total)', uniqueBuild:'Royal Yam Relay Network (+1 Land Supply Reach & +8% Manpower)', uniqueUnits:'Steppe Horse Archers → Winged Hussars → Armor Spearheads', effects:{ manpowerPct:8 }, extraSupplyReach:1 },
  'Coastal People': { strength:'+18% Coastal Food · +23% Trade (package total)', uniqueBuild:'Grand Maritime Arsenal (+8% Trade & +12% Fleet Power)', uniqueUnits:'Triremes → Venetian Galleasses → Carrier Strike Groups', effects:{ tradePct:8, navalPct:12 } },
  'Desert People': { strength:'Desert fertility · +22% Gold · +12% Trade (package total)', uniqueBuild:'Qanat Canal & Caravanserai (+12% Food & +10% Gold)', uniqueUnits:'Nubian Archers → Mamluk Lancers → Desert SpecOps', effects:{ foodPct:12, goldPct:10 } },
  'Arctic People': { strength:'Arctic sustenance · +12% Trade & Manpower · Leaner gold', uniqueBuild:'Northern Icebreaker Shipyards (+12% Build Speed)', uniqueUnits:'Viking Huscarls → Ski Infantry → Polar Exo-Commandos', effects:{ buildSpeed:12 } },
};
