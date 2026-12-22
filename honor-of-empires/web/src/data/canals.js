/**
 * The two great sea canals (CEO, 22 December 2026: "canal events are triggered by decisions").
 * Neither opens by itself. Its technology opens a national decision for whoever holds the land, and another for a foreign
 * power that wants to pay for it. Taking the decision starts the digging and the first event; the end of the digging
 * brings the second event and opens the sea route. A campaign that begins after the real opening finds the canal there.
 * a / b: the sea zones it joins. way: the line on the map (latitude, longitude), from sea a to sea b.
 */
export const CANALS = [
  { id: 'suez', name: 'Suez Canal', land: '1553', a: 'Z094', b: 'Z108', requires: 'steel', opened: 1869, years: 10,
    seas: 'the Mediterranean and the Red Sea', cost: { gold: 5000, stone: 400 },
    way: [[31.32, 32.4], [30.75, 32.4], [30.35, 32.38], [30.0, 32.55], [29.72, 32.52]] },
  { id: 'panama', name: 'Panama Canal', land: '1113', a: 'Z121', b: 'Z132', requires: 'combat_engineering', opened: 1914, years: 10,
    seas: 'the Caribbean and the Pacific', cost: { gold: 12000, stone: 700 },
    way: [[9.42, -79.98], [9.2, -79.82], [9.0, -79.62], [8.8, -79.45]] },
];
export const CANAL_BY_ID = Object.fromEntries(CANALS.map(c => [c.id, c]));

export const CANAL_RULES = {
  minTurns: 5, maxTurns: 14,          // the years of digging, but never fewer or more turns than this
  concessionFee: 0.2,                 // a foreign builder pays this much more; it goes to the holder of the land
  tolls: { tradePct: 10, influence: 0.6 }, // a year, for the holder; half to a foreign builder or partner
  friendsNaval: 5,                    // naval strength for a holder who keeps the canal for friends
  friendsTolls: 0.5,                  // and the share of the tolls that is left
  friendOpinion: 25, passageCost: 10, passageCooldown: 6, partnerShare: 0.5,
};

const decisions = (c) => {
  const base = { category: 'infrastructure', requires: c.requires, cooldown: 0, canal: c.id, effects: {} };
  return [
    { ...base, id: `dig_${c.id}_canal`, name: `Dig the ${c.name}`, special: 'dig_canal', cost: { ...c.cost },
      text: `About ${c.years} years of work on your own land. When it is finished, ships sail straight between ${c.seas}. You keep the tolls and decide who may pass.` },
    { ...base, id: `fund_${c.id}_canal`, name: `Buy the ${c.name} Concession`, special: 'fund_canal',
      cost: { gold: Math.round(c.cost.gold * (1 + CANAL_RULES.concessionFee)), stone: c.cost.stone },
      text: `Pay for the canal on another nation’s land. About ${c.years} years of work. Your ships may always pass while you are at peace with the holder, and you share the tolls.` },
  ];
};
export const CANAL_DECISIONS = CANALS.flatMap(decisions);

/** The story cards. chainOnly: they never come up by chance, only through the decision and the finished work. */
export const CANAL_EVENTS = [
  { id: 'canal_suez_dig', canal: 'suez', chainOnly: true, aiLocal: true, art: 'phase102/heroes/industrial/auto-cities', title: 'Breaking Ground at Suez', subtitle: 'The Suez Canal',
    text: 'Surveyors have marked a line through the sand from Port Said to the Red Sea. The engineers ask how the digging should be done.',
    history: 'Work began on 25 April 1859. Peasants dug by hand under a labour levy until 1863; steam dredgers finished the canal, which opened on 17 November 1869.',
    choices: [
      { label: 'Dig with hired workers', note: 'No extra cost. The work takes its planned time.', canal: { id: 'suez', way: 'steady' } },
      { label: 'Order steam dredgers', note: '-900 gold; finished three years sooner.', requires: { minGold: 900 }, instant: { gold: -900 }, canal: { id: 'suez', way: 'fast' } },
      { label: 'Call up the villages', note: 'Finished two years sooner; −8 stability.', instant: { stability: -8 }, canal: { id: 'suez', way: 'levy' } },
      { label: 'Sell shares abroad', note: 'A foreign partner pays half and takes half of the tolls.', canal: { id: 'suez', way: 'partner' } },
    ] },
  { id: 'canal_suez_open', canal: 'suez', chainOnly: true, aiLocal: true, art: 'phase102/heroes/industrial/navy', title: 'The Suez Canal Opens', subtitle: 'Two Seas Joined',
    text: 'The waters of the Mediterranean and the Red Sea have met. Ships no longer need to sail around Africa. Who may pass?',
    history: 'The Convention of Constantinople of 1888 declared the canal open to ships of every nation, in peace and in war.',
    choices: [
      { label: 'Open it to every flag', note: '+15 influence. Full tolls. Only nations at war with you are turned away.', instant: { influence: 15 }, canal: { id: 'suez', policy: 'open' } },
      { label: 'Keep it for friends', note: 'Allies, trade partners and good friends pass; half tolls; +5% naval strength.', canal: { id: 'suez', policy: 'friends' } },
    ] },
  { id: 'canal_panama_dig', canal: 'panama', chainOnly: true, aiLocal: true, art: 'wonders/grand_canal', title: 'Breaking Ground in Panama', subtitle: 'The Panama Canal',
    text: 'The line runs through mountain, swamp and fever country. Doctors and engineers disagree about what must come first.',
    history: 'A French company failed here in the 1880s after some 20,000 deaths. The American works of 1904 to 1914 began by fighting the mosquitoes that carry yellow fever and malaria.',
    choices: [
      { label: 'Dig at a steady pace', note: 'No extra cost. The work takes its planned time.', canal: { id: 'panama', way: 'steady' } },
      { label: 'Fight the fever first', note: '-2000 gold; healthy crews finish three years sooner; +3 stability.', requires: { minGold: 2000 }, instant: { gold: -2000, stability: 3 }, canal: { id: 'panama', way: 'fast' } },
      { label: 'Dig through the fever season', note: 'Finished two years sooner; −10 stability.', instant: { stability: -10 }, canal: { id: 'panama', way: 'levy' } },
      { label: 'Sell shares abroad', note: 'A foreign partner pays half and takes half of the tolls.', canal: { id: 'panama', way: 'partner' } },
    ] },
  { id: 'canal_panama_open', canal: 'panama', chainOnly: true, aiLocal: true, art: 'wonders/grand_canal', title: 'The Panama Canal Opens', subtitle: 'Two Oceans Joined',
    text: 'The last lock gates have closed behind the first ship. The Atlantic and the Pacific are a day apart. Who may pass?',
    history: 'The canal opened on 15 August 1914. A treaty of 1977 made it permanently neutral and open to ships of all nations.',
    choices: [
      { label: 'Open it to every flag', note: '+15 influence. Full tolls. Only nations at war with you are turned away.', instant: { influence: 15 }, canal: { id: 'panama', policy: 'open' } },
      { label: 'Keep it for friends', note: 'Allies, trade partners and good friends pass; half tolls; +5% naval strength.', canal: { id: 'panama', policy: 'friends' } },
    ] },
];
