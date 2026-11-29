# Honor of Empires — Build 1.5 (300% Great People Pool & Era-Expanding Combined-Arms Roster)

## 1. 300%+ Great People Pool Expansion (`src/data/cultures.js`, `src/sim/council.js`, `src/sim/orders.js`)
- **640+ Historical & Cultural Great People Names**: Expanded all 23 world cultures from 156 total names (avg 6.8/culture) to **644 culturally authentic figures** (avg 28/culture, **+313% expansion**) spanning Ancient through Modern eras across every region.
- **18 Specialized Traits**: Expanded `GREAT_PERSON_TRAITS` from 10 to **18** (`admiral`, `engineer`, `diplomat`, `conqueror`, `philosopher`, `industrialist`, `spymaster`, `visionary`) aligned directly with the 8-seat Expanding State Council.
- **300% Active Pool Capacity**: Scaled `maxGreatPeopleCap()` from 4–18 up to **12 in Ancient → 54 in Future** (`12 + eraIndex * 6`) and softened `greatPersonCost()` scaling so large empires can staff their full State Cabinet, city governors, armies, and fleets.

## 2. Era-Expanding Combined-Arms & Support Unit Roster (`src/data/rules.js`)
- Expanded total deduplicated units from 76 to **86**, adding **10 new era-appropriate support units** so armies evolve cleanly from simple Ancient Infantry/Archers/Scouts into multifaceted combined-arms formations:
  - **Ancient / Bronze**: 0 support (classic Infantry, Archers, Scouts, Chariots, Galleys)
  - **Iron (2 support)**: `Siege Engineers`, `Baggage & Supply Train`
  - **Medieval (2 support)**: `Field Surgeons`, `Heraldic Bannermen`
  - **Renaissance (3 support)**: `Field Artillery`, `Sapper & Mining Corps`, `Quartermaster Train`
  - **Industrial (5 support)**: `Machine-Gun Company`, `Engineer Battalion`, `Medical Corps`, `Anti-Air Battery`, `Signals & Telegraph Corps`
  - **Modern (6 support)**: `Self-Propelled Artillery`, `SAM Battery`, `Recon Battalion`, `Electronic Warfare Unit`, `Combat Logistics Battalion`, `Field Hospital Brigade`
  - **Future (6 support)**: `Plasma Artillery`, `Point-Defence Grid`, `Shield Projector`, `Nanite Medics`, `AI Tactical Command Node`, `Orbital Drop Support`
