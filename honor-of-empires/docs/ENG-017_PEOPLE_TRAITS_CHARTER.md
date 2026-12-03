# ENG-017 — Six foundational people packages

The simulation applies two additive layers: PEOPLES[name].effects for the core starting-culture identity and CULTURAL_PILLARS[name].effects for its signature infrastructure package. Both are applied by computeCivMods and shown separately in the nation-selection descriptions.

## Core values
- Woodland: +20% timber, +10% build, +4 stability, −5% gold, +15% woodland/jungle defence.
- Mountain: +20% stone, +10% mine gold, +10% build, −5% food, +15% mountain defence.
- Plains: +18% food, +8% manpower, −15% mounted unit cost.
- Coastal: +18% coastal food, +15% trade, early seafaring.
- Desert: fertility floor 0.55, +12% gold, +12% trade, −5% food.
- Arctic: fertility floor 0.50, +12% trade, +12% manpower, −8% gold, +12% arctic defence.

## Signature infrastructure values
- Woodland: +10% timber, +4 stability.
- Mountain: +12% trade, +8% build, Roman-road movement modifier.
- Plains: +8% manpower, +1 land supply reach.
- Coastal: +8% trade, +12% naval power.
- Desert: +12% food, +10% gold.
- Arctic: +12% build.

These layers intentionally add together under the current modifier pipeline. Pending attrition, supply, movement, and amphibious bonuses remain unimplemented and are not claimed as live.

## ENG-021 title rules

Great Person roster titles use the person's trait and current era. The current government contributes a historical/political prefix (for example, Clan, Temple, Royal, Civic, Command, Corporate, Planetary, or Collective). Generals retain their military trait title under the same government prefix; civilian roles use the era-aware civilian title. Unknown government IDs safely fall back to the era/role title without a prefix.
