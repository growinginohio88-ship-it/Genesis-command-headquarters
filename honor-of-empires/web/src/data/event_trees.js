/**
 * Branching "What if?" event trees (prototype).
 *
 * Each tree opens at a turning point of an era. One choice matches what happened in our history
 * (`historical: true`); the others change it. A choice can:
 *  - pay out now (`instant`) or over time (`mod`), using the same effects as other events;
 *  - set story flags (`setFlags`) that later events read, even in a later era;
 *  - be locked until the realm meets a condition (`requires`), with the reason shown;
 *  - lead to a follow-up (`next`) or to the first matching branch in `branches`.
 * A root event can need flags (`requiresFlags`, all of them; `requiresAnyFlags`, any of them)
 * or be blocked by flags (`blockFlags`), so a peace signed in one era changes the next era's crisis.
 *
 * Effects use the keys the engine already applies: instant gold/food/stone/influence/stability and
 * timed attackPct/defensePct/researchPct/tradePct/goldPct/foodPct/navalPct.
 */

const tree = (id, name, era, nodes) => nodes.map(n => ({ ...n, tree: id, treeName: name, era: n.era ?? era }));

export const EVENT_TREES = [
  // ───────────────────────────── ANCIENT ─────────────────────────────
  ...tree('tree_horse', 'The Horse Lords', 'ancient', [
    {
      id: 'tree_horse_riders', minTurn: 10, weight: 3,
      title: 'Riders on the Grass Sea', subtitle: 'Strangers from the Steppe',
      text: 'Herders from the open grasslands reach your frontier on the backs of animals no one here has ever tamed. They want grain. They have foals.',
      history: 'Horses were tamed on the Pontic–Caspian steppe around 3500 BC and spread to farming peoples mostly through trade and marriage.',
      whatIf: 'What if your people had met the first riders with spears instead of grain?',
      choices: [
        { label: 'Trade Grain for Foals', note: '−30 food, leads to your own herds', historical: true, instant: { food: -30 }, setFlags: ['horse_trade'], next: 'tree_horse_herds', delay: 4 },
        { label: 'Drive Them Off', note: '+15% defense for 10 turns, the riders will return', instant: { stability: 2 }, mod: { turns: 10, effects: { defensePct: 15 } }, setFlags: ['horse_hostile'], next: 'tree_horse_raiders', delay: 5 },
        { label: 'Marry Your House to Their Chief', note: '−30 influence, the two peoples join', requires: { minInfluence: 30 }, instant: { influence: -30 }, setFlags: ['horse_kin'], next: 'tree_horse_kingdom', delay: 4 },
      ],
    },
    {
      id: 'tree_horse_herds', chainOnly: true,
      title: 'The First Herds', subtitle: 'What Will Horses Be For?',
      text: 'Your herds have grown. Elders want ox-free ploughs and carts; the young warriors want something faster to ride into battle.',
      history: 'Early farmers used horses for meat and haulage long before the war chariot appeared around 2000 BC.',
      whatIf: 'What if the horse had stayed a farm animal?',
      choices: [
        { label: 'Breed for War Chariots', note: '+15% attack for 20 turns', historical: true, mod: { turns: 20, effects: { attackPct: 15 } }, setFlags: ['chariots'] },
        { label: 'Breed for Plough and Cart', note: '+15% food and +10% trade for 20 turns', mod: { turns: 20, effects: { foodPct: 15, tradePct: 10 } }, setFlags: ['horse_farmers'] },
      ],
    },
    {
      id: 'tree_horse_raiders', chainOnly: true,
      title: 'The Riders Return', subtitle: 'They Remember',
      text: 'The riders you turned away are back, more of them this time, and they are not asking for grain.',
      history: 'Steppe raids on settled peoples became a pattern that lasted from the Bronze Age to the Mongols.',
      whatIf: 'Could a wall have kept the steppe out forever?',
      choices: [
        { label: 'Build a Long Wall', note: '−40 stone, +25% defense for 20 turns', instant: { stone: -40 }, mod: { turns: 20, effects: { defensePct: 25 } } },
        { label: 'Pay Them Tribute', note: '−50 gold, +5 stability', historical: true, instant: { gold: -50, stability: 5 } },
        { label: 'Capture Their Mounts', note: '+20% research for 12 turns, −4 stability', instant: { stability: -4 }, mod: { turns: 12, effects: { researchPct: 20 } }, setFlags: ['chariots'] },
      ],
    },
    {
      id: 'tree_horse_kingdom', chainOnly: true,
      title: 'A Kingdom of Two Peoples', subtitle: 'Farmers and Riders',
      text: 'Your grandchildren ride as well as they plough. The riders ask whether they may keep their tents or must live in towns.',
      history: 'Many later empires, such as the Hittites and Persians, grew from mixing steppe and farming peoples.',
      whatIf: 'What if the farmers and the riders had become one nation from the start?',
      choices: [
        { label: 'Keep Their Tents: Mounted Host', note: '+10% attack and +5% defense for 40 turns', mod: { turns: 40, effects: { attackPct: 10, defensePct: 5 } }, setFlags: ['chariots'] },
        { label: 'Settle Them in New Towns', note: '+40 food, +6 stability', instant: { food: 40, stability: 6 } },
      ],
    },
  ]),

  // ───────────────────────────── BRONZE ─────────────────────────────
  ...tree('tree_kadesh', 'Kadesh and the First Peace', 'bronze', [
    {
      id: 'tree_kadesh_battle', minTurn: 8, weight: 3,
      title: 'Chariots at Kadesh', subtitle: 'The Greatest Battle Yet',
      text: 'Thousands of chariots clashed outside a river fortress. Neither king broke. Your scribes wait to hear what they should write.',
      history: 'At Kadesh (c. 1274 BC) Egypt and the Hittites fought to a draw. Ramesses II carved a great victory onto his temples anyway.',
      whatIf: 'What if one king had refused to stop?',
      choices: [
        { label: 'Carve a Victory on the Temples', note: '+30 influence, +3 stability', historical: true, instant: { influence: 30, stability: 3 }, setFlags: ['kadesh_boast'], next: 'tree_kadesh_envoy', delay: 4 },
        { label: 'Press the Siege', note: '−40 gold, +15% attack for 8 turns, the war goes on', instant: { gold: -40 }, mod: { turns: 8, effects: { attackPct: 15 } }, setFlags: ['kadesh_war'], next: 'tree_kadesh_longwar', delay: 3 },
        { label: 'Withdraw and Rebuild', note: '+20% defense for 10 turns, −10 influence', instant: { influence: -10 }, mod: { turns: 10, effects: { defensePct: 20 } }, next: 'tree_kadesh_envoy', delay: 4 },
      ],
    },
    {
      id: 'tree_kadesh_envoy', chainOnly: true,
      title: 'The Rival’s Envoy', subtitle: 'A Silver Tablet',
      text: 'Your rival sends a silver tablet: brotherhood, a shared border, and a promise to help if either is attacked.',
      history: 'The Egyptian–Hittite treaty of 1259 BC is the oldest surviving peace treaty. A copy hangs at the United Nations.',
      whatIf: 'What if the first peace treaty had never been signed?',
      choices: [
        { label: 'Sign the Eternal Treaty', note: '+20% trade for 20 turns, a future ally', historical: true, mod: { turns: 20, effects: { tradePct: 20 } }, setFlags: ['eternal_treaty'], next: 'tree_kadesh_sea', delay: 8 },
        { label: 'Demand Tribute First', note: '+80 gold, −3 stability, no alliance', instant: { gold: 80, stability: -3 }, setFlags: ['kadesh_tribute'], next: 'tree_kadesh_sea', delay: 8 },
        { label: 'Seal It With a Royal Marriage', note: '−40 gold, +20% trade for 20 turns, +6 stability', requires: { minGold: 40 }, instant: { gold: -40, stability: 6 }, mod: { turns: 20, effects: { tradePct: 20 } }, setFlags: ['eternal_treaty', 'royal_marriage'], next: 'tree_kadesh_sea', delay: 8 },
      ],
    },
    {
      id: 'tree_kadesh_longwar', chainOnly: true,
      title: 'The Long War', subtitle: 'Exhaustion',
      text: 'Years of campaigning have emptied granaries on both sides. Your generals ask for more men; your farmers ask for their sons back.',
      history: 'Long wars between Bronze Age powers left them weak just before the collapse around 1177 BC.',
      whatIf: 'Did the endless wars doom the Bronze Age?',
      choices: [
        { label: 'Sue for Peace', note: '+5 stability, a cold peace', instant: { stability: 5 }, setFlags: ['cold_peace'], next: 'tree_kadesh_sea', delay: 6 },
        { label: 'Total War', note: '+20% attack for 12 turns, −8 stability', instant: { stability: -8 }, mod: { turns: 12, effects: { attackPct: 20 } }, setFlags: ['kadesh_total'], next: 'tree_kadesh_sea', delay: 6 },
      ],
    },
    {
      id: 'tree_kadesh_sea', chainOnly: true,
      title: 'Ships Without Number', subtitle: 'The Sea Peoples',
      text: 'Fleets of uprooted peoples sweep along the coasts. Cities burn from the islands to the river deltas. They are coming for you.',
      history: 'The Sea Peoples struck around 1177 BC. Egypt survived; the Hittite Empire and most of the Bronze Age world did not.',
      whatIf: 'Could old enemies have stood together against the collapse?',
      choices: [
        { label: 'Call on Your Treaty Ally', note: '+30% defense and +10% naval for 12 turns', requires: { flags: ['eternal_treaty'], lockedNote: 'Needs the Eternal Treaty' }, mod: { turns: 12, effects: { defensePct: 30, navalPct: 10 } }, setFlags: ['survived_collapse'] },
        { label: 'Fight Them at the River Mouth', note: '−30 gold, +20% naval and +15% defense for 10 turns', historical: true, instant: { gold: -30 }, mod: { turns: 10, effects: { navalPct: 20, defensePct: 15 } }, setFlags: ['survived_collapse'] },
        { label: 'Settle the Refugees', note: '+25% research for 15 turns, −6 stability', instant: { stability: -6 }, mod: { turns: 15, effects: { researchPct: 25 } }, setFlags: ['sea_peoples_settled'] },
      ],
    },
  ]),

  // ───────────────────────────── IRON ─────────────────────────────
  ...tree('tree_successor', 'To the Strongest', 'iron', [
    {
      id: 'tree_successor_death', minTurn: 10, weight: 3,
      title: 'The Conqueror’s Last Breath', subtitle: 'A Realm Without an Heir',
      text: 'Your greatest king lies dying in a far-off palace. Asked who should rule after him, he whispers: “To the strongest.”',
      history: 'Alexander the Great died in 323 BC with no adult heir. His generals split the empire and fought over it for forty years.',
      whatIf: 'What if Alexander’s empire had held together?',
      choices: [
        { label: 'Let the Generals Divide It', note: '−6 stability, +15% research for 20 turns (ideas spread)', historical: true, instant: { stability: -6 }, mod: { turns: 20, effects: { researchPct: 15 } }, setFlags: ['successor_wars'], next: 'tree_successor_wars', delay: 3 },
        { label: 'Crown the Infant Heir', note: '+5 stability, a regent takes power', instant: { stability: 5 }, setFlags: ['regency'], next: 'tree_successor_regent', delay: 4 },
        { label: 'Proclaim a Council of Generals', note: '−60 gold, rule by council', requires: { minGold: 60 }, instant: { gold: -60 }, setFlags: ['soldier_republic'], next: 'tree_successor_council', delay: 4 },
      ],
    },
    {
      id: 'tree_successor_wars', chainOnly: true,
      title: 'Wars of the Successors', subtitle: 'Generals Become Kings',
      text: 'Four generals now call themselves kings. Each sends you an envoy asking which side you are on.',
      history: 'The Diadochi wars created the Ptolemaic, Seleucid and Antigonid kingdoms.',
      whatIf: 'Could one general have reunited it all?',
      choices: [
        { label: 'Back the Strongest General', note: '+20% attack for 12 turns', historical: true, mod: { turns: 12, effects: { attackPct: 20 } }, next: 'tree_successor_library', delay: 6 },
        { label: 'Trade With All Sides', note: '+70 gold, +15% trade for 15 turns', instant: { gold: 70 }, mod: { turns: 15, effects: { tradePct: 15 } }, next: 'tree_successor_library', delay: 6 },
      ],
    },
    {
      id: 'tree_successor_regent', chainOnly: true,
      title: 'The Regent’s Ambition', subtitle: 'A Crown Within Reach',
      text: 'The regent rules well, but he dresses more like a king every month. Your loyal guard asks whether to act.',
      history: 'Alexander’s infant son was a pawn of regents and was murdered before he could rule.',
      whatIf: 'What if the boy king had lived to rule?',
      choices: [
        { label: 'Trust the Regent', note: '+8 stability, +10% gold for 15 turns', instant: { stability: 8 }, mod: { turns: 15, effects: { goldPct: 10 } }, next: 'tree_successor_library', delay: 6 },
        { label: 'Strip Him of Power', note: '+25 influence, −5 stability', instant: { influence: 25, stability: -5 }, setFlags: ['boy_king_rules'], next: 'tree_successor_library', delay: 6 },
      ],
    },
    {
      id: 'tree_successor_council', chainOnly: true,
      title: 'The Council of Spears', subtitle: 'An Empire of Soldiers',
      text: 'The generals meet as equals. Some want written laws for the whole empire; others want a king again.',
      history: 'Alexander’s generals did meet at Babylon in 323 BC, but their agreement broke down within two years.',
      whatIf: 'What if the generals had kept their promise?',
      choices: [
        { label: 'Write One Law for All', note: '+10 stability, +10% trade for 30 turns', instant: { stability: 10 }, mod: { turns: 30, effects: { tradePct: 10 } }, setFlags: ['united_successors'], next: 'tree_successor_library', delay: 6 },
        { label: 'Elect a New King', note: '+30 influence, +10% attack for 15 turns', instant: { influence: 30 }, mod: { turns: 15, effects: { attackPct: 10 } }, next: 'tree_successor_library', delay: 6 },
      ],
    },
    {
      id: 'tree_successor_library', chainOnly: true,
      title: 'A Library of Every Book', subtitle: 'The Memory of the World',
      text: 'A scholar proposes copying every book in the known world into one great library. It will cost a fortune.',
      history: 'The Library of Alexandria was founded under Ptolemy I, one of the successor kings.',
      whatIf: 'What if the Library had never burned?',
      choices: [
        { label: 'Build the Great Library', note: '−60 gold, +20% research for 30 turns', historical: true, requires: { minGold: 60 }, instant: { gold: -60 }, mod: { turns: 30, effects: { researchPct: 20 } }, setFlags: ['great_library'] },
        { label: 'Build a War Fleet Instead', note: '+20% naval for 20 turns', mod: { turns: 20, effects: { navalPct: 20 } } },
      ],
    },
  ]),

  // ───────────────────────────── MEDIEVAL ─────────────────────────────
  ...tree('tree_khan', 'Envoys of the Great Khan', 'medieval', [
    {
      id: 'tree_khan_envoys', minTurn: 8, weight: 3,
      title: 'Envoys from the Great Khan', subtitle: 'A Letter From the East',
      text: 'Riders arrive with a letter from a khan whose empire already stretches across half the world. He offers trade, and asks you to bow.',
      history: 'In 1218 the Shah of Khwarazm had Genghis Khan’s envoys killed. The Mongols destroyed his empire within three years.',
      whatIf: 'What if the Shah had simply said yes to trade?',
      choices: [
        { label: 'Execute the Envoys', note: '+20 influence now. The Khan will come.', historical: true, instant: { influence: 20 }, setFlags: ['khan_insult'], next: 'tree_khan_horde', delay: 3 },
        { label: 'Accept Trade, Refuse to Bow', note: '+20% trade for 15 turns', mod: { turns: 15, effects: { tradePct: 20 } }, setFlags: ['khan_trade'], next: 'tree_khan_caravans', delay: 4 },
        { label: 'Submit as a Vassal', note: '−60 gold, −5 stability, safety', instant: { gold: -60, stability: -5 }, setFlags: ['khan_vassal'], next: 'tree_khan_tribute', delay: 4 },
      ],
    },
    {
      id: 'tree_khan_horde', chainOnly: true,
      title: 'The Horde Arrives', subtitle: 'Smoke on the Horizon',
      text: 'The Khan’s army is at your border: tens of thousands of horsemen, siege engineers, and no mercy for cities that resist.',
      history: 'Cities that resisted the Mongols, like Merv and Nishapur, were destroyed.',
      whatIf: 'Could anyone have stopped them in the field?',
      choices: [
        { label: 'Burn the Fields and Retreat', note: '−40 food, +30% defense for 10 turns', instant: { food: -40 }, mod: { turns: 10, effects: { defensePct: 30 } }, next: 'tree_khan_dead', delay: 6 },
        { label: 'Meet Them in Open Battle', note: '+20% attack for 8 turns, −6 stability', historical: true, instant: { stability: -6 }, mod: { turns: 8, effects: { attackPct: 20 } }, next: 'tree_khan_dead', delay: 6 },
        { label: 'Beg for Terms', note: '−100 gold, become a vassal', requires: { minGold: 100 }, instant: { gold: -100 }, setFlags: ['khan_vassal'], next: 'tree_khan_tribute', delay: 4 },
      ],
    },
    {
      id: 'tree_khan_caravans', chainOnly: true,
      title: 'Caravans of the Silk Road', subtitle: 'Something Travels With Them',
      text: 'Trade is booming. But merchants from the east whisper about a sickness that kills in days, and rats are thick in the caravanserais.',
      history: 'The Black Death reached Europe in 1347 along Mongol-era trade routes and killed about a third of the population.',
      whatIf: 'What if someone had closed the gates in time?',
      choices: [
        { label: 'Quarantine Every Port', note: '−15% trade for 10 turns, +8 stability', instant: { stability: 8 }, mod: { turns: 10, effects: { tradePct: -15 } }, setFlags: ['quarantine'], next: 'tree_khan_dead', delay: 6 },
        { label: 'Keep the Gates Open', note: '+120 gold, −10 stability', historical: true, instant: { gold: 120, stability: -10 }, setFlags: ['plague_struck'], next: 'tree_khan_dead', delay: 6 },
      ],
    },
    {
      id: 'tree_khan_tribute', chainOnly: true,
      title: 'Tribute Years', subtitle: 'Under the Eternal Blue Sky',
      text: 'You pay tribute, but Mongol relay stations now link you to scholars, merchants and inventions from the far side of the world.',
      history: 'The Pax Mongolica let goods and ideas, from gunpowder to paper money, cross Eurasia.',
      whatIf: 'Was submission the smarter choice?',
      choices: [
        { label: 'Learn Everything You Can', note: '+25% research for 15 turns', historical: true, mod: { turns: 15, effects: { researchPct: 25 } }, next: 'tree_khan_dead', delay: 6 },
        { label: 'Quietly Build an Army', note: '+15% attack for 20 turns, −20 influence', instant: { influence: -20 }, mod: { turns: 20, effects: { attackPct: 15 } }, setFlags: ['secret_army'], next: 'tree_khan_dead', delay: 6 },
      ],
    },
    {
      id: 'tree_khan_dead', chainOnly: true,
      title: 'The Khan Is Dead', subtitle: 'The Horde Turns Home',
      text: 'Word arrives that the Great Khan has died. His princes ride home to fight over the throne. For the first time in a generation, you have room to breathe.',
      history: 'Ögedei Khan’s death in 1241 pulled the Mongol armies back from Central Europe.',
      whatIf: 'What if the Khan had lived ten more years?',
      choices: [
        { label: 'Strike While They Quarrel', note: '+25% attack for 10 turns, +20 influence', historical: true, instant: { influence: 20 }, mod: { turns: 10, effects: { attackPct: 25 } }, setFlags: ['khan_free'] },
        { label: 'Back One of the Princes', note: '+20% trade for 25 turns', requires: { anyFlags: ['khan_trade', 'khan_vassal'], lockedNote: 'Needs trade or vassal ties' }, mod: { turns: 25, effects: { tradePct: 20 } }, setFlags: ['khan_friend'] },
        { label: 'Rebuild in Peace', note: '+60 food, +8 stability', instant: { food: 60, stability: 8 } },
      ],
    },
  ]),

  // ───────────────────────────── RENAISSANCE ─────────────────────────────
  ...tree('tree_navigator', 'The Navigator’s Petition', 'renaissance', [
    {
      id: 'tree_navigator_petition', minTurn: 6, weight: 3,
      title: 'A Sailor With a Wild Idea', subtitle: 'West to the Indies?',
      text: 'A stubborn foreign navigator swears he can reach the spice lands by sailing west. Your scholars say his maths are wrong. He wants three ships.',
      history: 'Portugal turned Columbus down. Castile funded him in 1492, and he reached the Americas instead of Asia.',
      whatIf: 'What if a different crown had said yes?',
      choices: [
        { label: 'Give Him Three Ships', note: '−50 gold, sail into the unknown', historical: true, requires: { minGold: 50 }, instant: { gold: -50 }, setFlags: ['west_voyage'], next: 'tree_navigator_landfall', delay: 4 },
        { label: 'Fund the Route Around Africa', note: '−40 gold, +15% trade and +10% naval for 15 turns', instant: { gold: -40 }, mod: { turns: 15, effects: { tradePct: 15, navalPct: 10 } }, setFlags: ['east_route'] },
        { label: 'Laugh Him Out of Court', note: '+10 influence', instant: { influence: 10 }, setFlags: ['refused_navigator'], next: 'tree_navigator_rival', delay: 6 },
      ],
    },
    {
      id: 'tree_navigator_landfall', chainOnly: true,
      title: 'Land Beyond the Ocean', subtitle: 'A New World',
      text: 'Your ships return with impossible news: a whole continent, great cities of stone and gold, and peoples no one in your world has ever met.',
      history: 'Within fifty years of 1492, conquistadors had toppled the Aztec and Inca empires, helped by smallpox and local allies.',
      whatIf: 'What if the first meeting had been an alliance, not a conquest?',
      choices: [
        { label: 'Send the Conquistadors', note: '+150 gold, −5 stability, silver floods in', historical: true, instant: { gold: 150, stability: -5 }, setFlags: ['conquest'], next: 'tree_navigator_silver', delay: 6 },
        { label: 'Offer an Alliance', note: '+25% trade and +15% research for 25 turns', mod: { turns: 25, effects: { tradePct: 25, researchPct: 15 } }, setFlags: ['new_world_alliance'], next: 'tree_navigator_exchange', delay: 6 },
        { label: 'Found Free Farming Colonies', note: '+20% food for 30 turns, +4 stability', instant: { stability: 4 }, mod: { turns: 30, effects: { foodPct: 20 } }, setFlags: ['colonies'] },
      ],
    },
    {
      id: 'tree_navigator_silver', chainOnly: true,
      title: 'The Silver Fleet', subtitle: 'Too Much Money',
      text: 'Treasure ships arrive every year. Prices are doubling; bakers riot; your bankers in the north get rich on your silver.',
      history: 'American silver caused a century of inflation in Spain (the Price Revolution) and Spain still went bankrupt several times.',
      whatIf: 'Could Spain have kept its treasure?',
      choices: [
        { label: 'Spend It on Wars', note: '+20% attack for 15 turns, −10% gold for 20 turns', historical: true, mod: { turns: 20, effects: { attackPct: 20, goldPct: -10 } } },
        { label: 'Build Workshops at Home', note: '+15% gold and +10% research for 25 turns', mod: { turns: 25, effects: { goldPct: 15, researchPct: 10 } }, setFlags: ['silver_invested'] },
      ],
    },
    {
      id: 'tree_navigator_exchange', chainOnly: true,
      title: 'Two Worlds Meet', subtitle: 'An Exchange of Gifts',
      text: 'Your ally’s astronomers and your shipwrights trade knowledge. But your doctors warn that your sailors carry fevers their people have never known.',
      history: 'European diseases killed most of the Americas’ population. No real-world alliance stopped it.',
      whatIf: 'What if someone had understood contagion in 1500?',
      choices: [
        { label: 'Fund Physicians to Isolate the Sick', note: '−60 gold, +30% research for 20 turns', requires: { minGold: 60 }, instant: { gold: -60 }, mod: { turns: 20, effects: { researchPct: 30 } }, setFlags: ['plague_prevented'] },
        { label: 'Hope for the Best', note: '+80 gold, −8 stability', historical: true, instant: { gold: 80, stability: -8 } },
      ],
    },
    {
      id: 'tree_navigator_rival', chainOnly: true,
      title: 'The Rival Crown’s Gold', subtitle: 'The One That Got Away',
      text: 'The navigator you mocked sailed for a rival crown, and their treasure ships now pass within sight of your coast.',
      history: 'Portugal’s refusal of Columbus helped make Castile, not Portugal, master of the Americas.',
      whatIf: 'What if you had become the pirates instead?',
      choices: [
        { label: 'License Privateers', note: '+90 gold, +20% naval for 15 turns, −15 influence', instant: { gold: 90, influence: -15 }, mod: { turns: 15, effects: { navalPct: 20 } }, setFlags: ['privateers'] },
        { label: 'Out-trade Them', note: '+20% trade for 20 turns', historical: true, mod: { turns: 20, effects: { tradePct: 20 } } },
      ],
    },
  ]),

  // ───────────────────────── INDUSTRIAL & WORLD WARS ─────────────────────────
  ...tree('tree_greatwar', 'The Great War', 'industrial', [
    {
      id: 'tree_greatwar_sarajevo', minTurn: 10, weight: 3,
      title: 'An Archduke Is Shot', subtitle: 'The July Crisis',
      text: 'A young nationalist has shot the heir of your ally’s empire. Your ally asks for one thing: your unconditional support, whatever it does next.',
      history: 'In July 1914 Germany gave Austria-Hungary a “blank cheque”. Within six weeks most of Europe was at war.',
      whatIf: 'What if someone had refused to sign the blank cheque?',
      choices: [
        { label: 'Give the Blank Cheque', note: '+20 influence, war is coming', historical: true, instant: { influence: 20 }, setFlags: ['blank_cheque'], next: 'tree_greatwar_august', delay: 2 },
        { label: 'Call a Conference of Powers', note: '−30 influence, try to stop the war', requires: { minInfluence: 30 }, instant: { influence: -30 }, setFlags: ['conference'], next: 'tree_greatwar_conference', delay: 2 },
        { label: 'Stay Out of It', note: '−4 stability, sell to both sides', instant: { stability: -4 }, setFlags: ['neutral_1914'], next: 'tree_greatwar_neutral', delay: 3 },
      ],
    },
    {
      id: 'tree_greatwar_conference', chainOnly: true,
      title: 'The Conference of Ambassadors', subtitle: 'One Last Chance',
      text: 'Ambassadors gather in your capital. One side will accept arbitration; the other wants a guarantee you cannot easily give.',
      history: 'Britain proposed a conference in July 1914. Germany declined it.',
      whatIf: 'What if the conference had met, and worked?',
      choices: [
        { label: 'Broker the Compromise', note: '−80 gold, no Great War, +15% trade for 40 turns', requires: { minGold: 80 }, instant: { gold: -80, stability: 6 }, mod: { turns: 40, effects: { tradePct: 15 } }, setFlags: ['no_great_war'] },
        { label: 'Let the Talks Fail', note: 'The guns begin', historical: true, setFlags: ['blank_cheque'], next: 'tree_greatwar_august', delay: 1 },
      ],
    },
    {
      id: 'tree_greatwar_neutral', chainOnly: true,
      title: 'The Neutral Profiteer', subtitle: 'Orders From Everyone',
      text: 'Both alliances want your steel, grain and loans. Your factories run day and night. Submarines are starting to sink neutral ships.',
      history: 'The United States stayed neutral until 1917, lending heavily to the Allies, then joined after unrestricted submarine warfare.',
      whatIf: 'What if the neutrals had stayed out to the end?',
      choices: [
        { label: 'Sell to Everyone', note: '+150 gold, −20 influence', instant: { gold: 150, influence: -20 }, setFlags: ['war_profiteer'], next: 'tree_greatwar_peace', delay: 8 },
        { label: 'Join the War Late', note: '+20% attack for 10 turns, a seat at the peace', historical: true, mod: { turns: 10, effects: { attackPct: 20 } }, next: 'tree_greatwar_peace', delay: 5 },
      ],
    },
    {
      id: 'tree_greatwar_august', chainOnly: true,
      title: 'The Guns of August', subtitle: 'Home by Christmas',
      text: 'Mobilisation timetables have taken over. Your generals want to attack at once; your engineers want to dig in.',
      history: 'Everyone expected a short war. It turned into four years of trench warfare.',
      whatIf: 'What if one side had chosen to defend instead of attack?',
      choices: [
        { label: 'All-Out Offensive', note: '+25% attack for 10 turns, −6 stability', historical: true, instant: { stability: -6 }, mod: { turns: 10, effects: { attackPct: 25 } }, next: 'tree_greatwar_trenches', delay: 5 },
        { label: 'Dig In and Hold', note: '+30% defense for 15 turns', mod: { turns: 15, effects: { defensePct: 30 } }, next: 'tree_greatwar_trenches', delay: 5 },
      ],
    },
    {
      id: 'tree_greatwar_trenches', chainOnly: true,
      title: 'The Trenches Hold', subtitle: 'Breaking the Deadlock',
      text: 'Millions are dug in from the sea to the mountains. Your inventors offer two ways through the wire: armoured land-ships, or poison clouds.',
      history: 'Gas was first used at scale in 1915 and tanks in 1916. Neither broke the deadlock on its own.',
      whatIf: 'What if one side had held back from gas?',
      choices: [
        { label: 'Build Land-Ships', note: '−60 gold, +20% attack and +15% research for 12 turns', historical: true, requires: { minGold: 60 }, instant: { gold: -60 }, mod: { turns: 12, effects: { attackPct: 20, researchPct: 15 } }, next: 'tree_greatwar_peace', delay: 5 },
        { label: 'Release the Gas', note: '+25% attack for 8 turns, −30 influence', instant: { influence: -30 }, mod: { turns: 8, effects: { attackPct: 25 } }, setFlags: ['used_gas'], next: 'tree_greatwar_peace', delay: 5 },
        { label: 'Seek a Christmas Truce', note: '+8 stability, the war drags on', instant: { stability: 8 }, next: 'tree_greatwar_peace', delay: 7 },
      ],
    },
    {
      id: 'tree_greatwar_peace', chainOnly: true,
      title: 'The Hall of Mirrors', subtitle: 'Writing the Peace',
      text: 'The guns have stopped. The victors gather in a palace of mirrors to decide what the defeated must pay. Your choice here will shape the next war.',
      history: 'The Treaty of Versailles (1919) imposed heavy reparations on Germany. Many historians link it to the rise of Nazism.',
      whatIf: 'What if the peace had been generous, or truly enforced?',
      choices: [
        { label: 'Make Them Pay', note: '+150 gold, sets the stage for a darker war', historical: true, instant: { gold: 150 }, setFlags: ['versailles_harsh'] },
        { label: 'A Generous Peace', note: '+40 influence, +6 stability, a stable world', instant: { influence: 40, stability: 6 }, setFlags: ['versailles_lenient'] },
        { label: 'A League With Teeth', note: '−40 influence, +15% defense for 40 turns', requires: { minInfluence: 40 }, instant: { influence: -40 }, mod: { turns: 40, effects: { defensePct: 15 } }, setFlags: ['league_strong'] },
      ],
    },
  ]),

  // ───────────────────────────── MODERN (WW2 → Cold War) ─────────────────────────────
  ...tree('tree_ww2', 'The Second World War', 'industrial', [
    {
      id: 'tree_ww2_munich', minTurn: 4, weight: 3,
      requiresFlags: ['versailles_harsh'],
      blockFlags: ['versailles_lenient', 'league_strong', 'no_great_war'],
      title: 'Peace for Our Time?', subtitle: 'The Munich Crisis',
      text: 'A dictator who rose on the anger of a harsh peace demands a border region of a small democracy. He swears it is his last demand.',
      history: 'At Munich in 1938 Britain and France let Germany take the Sudetenland. Six months later Germany occupied the Czech lands; Slovakia became a separate state.',
      whatIf: 'What if the democracies had said no at Munich?',
      choices: [
        { label: 'Sign the Agreement', note: '+6 stability now, war later', historical: true, instant: { stability: 6 }, setFlags: ['appeased'], next: 'tree_ww2_sides', delay: 3 },
        { label: 'Stand Firm', note: '−4 stability, +20% defense for 12 turns', instant: { stability: -4 }, mod: { turns: 12, effects: { defensePct: 20 } }, setFlags: ['stood_firm'], next: 'tree_ww2_plot', delay: 2 },
        { label: 'Ally With the Eastern Giant', note: '−40 influence, a two-front threat', requires: { minInfluence: 40 }, instant: { influence: -40 }, setFlags: ['eastern_alliance'], next: 'tree_ww2_plot', delay: 2 },
      ],
    },
    {
      id: 'tree_ww2_republic', minTurn: 4, weight: 3,
      requiresAnyFlags: ['versailles_lenient', 'league_strong', 'no_great_war'],
      title: 'The Republic Endures', subtitle: 'A Different 1930s',
      text: 'In this alternate timeline, your earlier peace helped keep the republic in power. Now a severe economic crash is spreading hardship.',
      history: 'In our history the Great Depression helped extremists take power. In this world, the peace you made kept the old republics alive.',
      whatIf: 'What would the 20th century look like without a Second World War?',
      choices: [
        { label: 'Public Works for All', note: '−80 gold, +10 stability, +15% gold for 25 turns', requires: { minGold: 80 }, instant: { gold: -80, stability: 10 }, mod: { turns: 25, effects: { goldPct: 15 } }, setFlags: ['no_ww2'] },
        { label: 'Open Trade Bloc', note: '+25% trade for 25 turns', mod: { turns: 25, effects: { tradePct: 25 } }, setFlags: ['no_ww2'] },
        { label: 'Austerity', note: '+100 gold, −10 stability, extremists stir', instant: { gold: 100, stability: -10 }, setFlags: ['appeased'], next: 'tree_ww2_sides', delay: 6 },
      ],
    },
    {
      id: 'tree_ww2_plot', chainOnly: true,
      title: 'The Generals’ Plot', subtitle: 'A Secret Message',
      text: 'An officer from the dictator’s own staff contacts your embassy. If you hold firm, he says, the army will arrest the dictator before the first shot.',
      history: 'German officers really did plan a coup in 1938 (the Oster Conspiracy). Munich removed their reason to act.',
      whatIf: 'What if the Oster Conspiracy had gone ahead?',
      choices: [
        { label: 'Back the Coup', note: '−60 gold, chance to stop the war', requires: { minGold: 60 }, instant: { gold: -60 }, branches: [{ if: { anyFlags: ['eastern_alliance', 'stood_firm'] }, next: 'tree_ww2_coup', delay: 2 }] },
        { label: 'Don’t Trust Traitors', note: '+15 influence, war comes anyway', historical: true, instant: { influence: 15 }, next: 'tree_ww2_sides', delay: 3 },
      ],
    },
    {
      id: 'tree_ww2_coup', chainOnly: true,
      title: 'The Dictator Is Arrested', subtitle: 'History Turns',
      text: 'Tanks surround the chancellery. The dictator is in custody, and the new government asks to talk peace.',
      history: 'The 1938 conspiracy never carried out its plan. A separate attempt to overthrow Hitler failed in July 1944.',
      whatIf: 'This is the world without the Second World War.',
      choices: [
        { label: 'Welcome Them Back as Partners', note: '+50 influence, +20% trade for 40 turns', instant: { influence: 50 }, mod: { turns: 40, effects: { tradePct: 20 } }, setFlags: ['no_ww2'] },
        { label: 'Demand Strict Terms', note: '+120 gold, −5 stability', instant: { gold: 120, stability: -5 }, setFlags: ['no_ww2'] },
      ],
    },
    {
      id: 'tree_ww2_sides', chainOnly: true,
      title: 'Choosing Sides', subtitle: 'The World at War',
      text: 'War has broken out. Two great alliances demand you choose. Staying out may not be possible for long.',
      history: 'By 1941 almost every major power had joined the Allies or the Axis.',
      whatIf: 'What if your nation had switched sides?',
      choices: [
        { label: 'Join the Allies', note: '+20% defense for 15 turns, +20 influence', historical: true, instant: { influence: 20 }, mod: { turns: 15, effects: { defensePct: 20 } }, setFlags: ['allied'], next: 'tree_ww2_uranium', delay: 4 },
        { label: 'Join the Axis', note: '+25% attack for 10 turns, −40 influence', instant: { influence: -40 }, mod: { turns: 10, effects: { attackPct: 25 } }, setFlags: ['axis'], next: 'tree_ww2_uranium', delay: 4 },
        { label: 'Armed Neutrality', note: '+120 gold, +15% defense for 20 turns', instant: { gold: 120 }, mod: { turns: 20, effects: { defensePct: 15 } }, setFlags: ['neutral_ww2'], next: 'tree_ww2_uranium', delay: 4 },
      ],
    },
    {
      id: 'tree_ww2_uranium', chainOnly: true,
      title: 'The Uranium Letter', subtitle: 'A Physicist Writes',
      text: 'A famous physicist warns that a single bomb could destroy a city, and that your enemies may already be building one.',
      history: 'Einstein and Szilárd’s 1939 letter led to the Manhattan Project.',
      whatIf: 'What if no one had built the bomb?',
      choices: [
        { label: 'Fund a Secret Project', note: '−120 gold, +20% research for 15 turns', historical: true, requires: { minGold: 120 }, instant: { gold: -120 }, mod: { turns: 15, effects: { researchPct: 20 } }, setFlags: ['bomb'], next: 'tree_ww2_bomb', delay: 6 },
        { label: 'Share the Science With Allies', note: '+40 influence, +10% research for 20 turns', instant: { influence: 40 }, mod: { turns: 20, effects: { researchPct: 10 } }, setFlags: ['shared_atom'] },
        { label: 'Ban the Research', note: '+6 stability, no bomb in your world', instant: { stability: 6 }, setFlags: ['no_bomb'] },
      ],
    },
    {
      id: 'tree_ww2_bomb', chainOnly: true,
      title: 'The Weapon Is Ready', subtitle: 'A New Kind of Power',
      text: 'The test in the desert worked. The war is not yet over. Your generals, scientists and ministers do not agree on what comes next.',
      history: 'The US dropped atomic bombs on Hiroshima and Nagasaki in August 1945. Some scientists had urged a demonstration instead.',
      whatIf: 'What if the bomb had been shown, not used?',
      choices: [
        { label: 'Use It on the Enemy', note: '+30% attack for 6 turns, −40 influence, −6 stability', historical: true, instant: { influence: -40, stability: -6 }, mod: { turns: 6, effects: { attackPct: 30 } }, setFlags: ['used_bomb'] },
        { label: 'Demonstrate It on an Empty Island', note: '+30 influence, +20% defense for 20 turns', instant: { influence: 30 }, mod: { turns: 20, effects: { defensePct: 20 } }, setFlags: ['demonstrated_bomb'] },
        { label: 'Lock It Away', note: '+8 stability', instant: { stability: 8 }, setFlags: ['no_bomb'] },
      ],
    },
    {
      id: 'tree_ww2_cuba', chainOnly: true, era: 'modern',
      title: 'Thirteen Days', subtitle: 'Missiles on an Island',
      text: 'Spy planes show your rival installing nuclear missiles on an island just off your coast. The world holds its breath.',
      history: 'In October 1962 a naval blockade and a secret deal ended the Cuban Missile Crisis.',
      whatIf: 'What if someone had launched the airstrike?',
      choices: [
        { label: 'Naval Blockade and a Secret Deal', note: '+40 influence, +6 stability', historical: true, instant: { influence: 40, stability: 6 }, setFlags: ['cold_war_cool'] },
        { label: 'Launch the Airstrike', note: '+25% attack for 8 turns, −12 stability', instant: { stability: -12 }, mod: { turns: 8, effects: { attackPct: 25 } }, setFlags: ['brink'] },
        { label: 'Open a Hotline to the Rival', note: '+20% trade for 30 turns', requires: { anyFlags: ['shared_atom', 'demonstrated_bomb'], lockedNote: 'Needs nuclear trust built earlier' }, mod: { turns: 30, effects: { tradePct: 20 } }, setFlags: ['detente'] },
      ],
    },
  ]),

  // ───────────────────────────── FUTURE (fiction) ─────────────────────────────
  ...tree('tree_warp', 'The Warp Signature', 'future', [
    {
      id: 'tree_warp_test', minTurn: 4, weight: 3, reqTech: 'hyperspace_navigation',
      title: 'First Faster-Than-Light Test', subtitle: 'The Experimental Drive',
      text: 'A research team has prepared an experimental faster-than-light navigation demonstration. Its pilots ask permission to begin the trial.',
      history: 'Fiction: a nod to the classic space-opera idea that a first warp flight is what gets humanity noticed.',
      whatIf: 'What if someone out there was watching for it?',
      choices: [
        { label: 'Launch It Publicly', note: '+30 influence, the whole galaxy sees', instant: { influence: 30 }, setFlags: ['warp_public'], next: 'tree_warp_visitors', delay: 3 },
        { label: 'Launch It in Secret', note: '+20% research for 15 turns', mod: { turns: 15, effects: { researchPct: 20 } }, setFlags: ['warp_secret'], next: 'tree_warp_visitors', delay: 5 },
        { label: 'Ban the Experiment', note: '+6 stability', instant: { stability: 6 } },
      ],
    },
    {
      id: 'tree_warp_visitors', chainOnly: true,
      title: 'Visitors at Dawn', subtitle: 'First Contact',
      text: 'A sleek ship lands outside the launch site. Tall, calm visitors step out and raise a hand in an unfamiliar greeting.',
      history: 'Fiction: inspired by peaceful first-contact stories.',
      whatIf: 'Do you greet them, or grab their ship?',
      choices: [
        { label: 'Return the Greeting', note: '+30% research for 20 turns, +20 influence', instant: { influence: 20 }, mod: { turns: 20, effects: { researchPct: 30 } }, setFlags: ['contact_friendly'], next: 'tree_warp_primitive', delay: 8 },
        { label: 'Seize Their Ship', note: '+25% attack and +20% research for 10 turns, they will remember', mod: { turns: 10, effects: { attackPct: 25, researchPct: 20 } }, setFlags: ['contact_hostile'], next: 'tree_warp_retaliation', delay: 6 },
        { label: 'Ask Them to Leave', note: '+8 stability', instant: { stability: 8 } },
      ],
    },
    {
      id: 'tree_warp_primitive', chainOnly: true,
      title: 'The Non-Interference Rule', subtitle: 'A World Like Ours, Long Ago',
      text: 'Your explorers find a planet of bronze-age cities. Your new friends say no one should interfere with a young world.',
      history: 'Fiction: a nod to the famous “prime rule” of starship captains.',
      whatIf: 'Would you break the rule to save them from a plague?',
      choices: [
        { label: 'Observe Only', note: '+40 influence, +6 stability', instant: { influence: 40, stability: 6 } },
        { label: 'Quietly Uplift Them', note: '+25% research for 20 turns, −20 influence', instant: { influence: -20 }, mod: { turns: 20, effects: { researchPct: 25 } }, setFlags: ['uplifted'] },
        { label: 'Mine Their Moons', note: '+150 gold, −8 stability', instant: { gold: 150, stability: -8 } },
      ],
    },
    {
      id: 'tree_warp_retaliation', chainOnly: true,
      title: 'They Came Back', subtitle: 'A Fleet in Orbit',
      text: 'A fleet now hangs over your capital. Its commander asks, calmly, for the ship back.',
      history: 'Fiction.',
      whatIf: 'Was it worth it?',
      choices: [
        { label: 'Return the Ship and Apologise', note: '−40 influence, +10 stability', instant: { influence: -40, stability: 10 } },
        { label: 'Fight With Their Own Technology', note: '+30% defense for 15 turns, −10 stability', instant: { stability: -10 }, mod: { turns: 15, effects: { defensePct: 30 } } },
      ],
    },
  ]),
  ...tree('tree_slab', 'The Black Slab', 'future', [
    {
      id: 'tree_slab_found', minTurn: 6, weight: 3, reqTech: 'lunar_industry', reqColony: 'moon',
      title: 'Something Under the Moon', subtitle: 'A Magnetic Anomaly',
      text: 'Lunar miners have uncovered an unusual lattice of dark crystalline material beneath an old impact crater. Its origin is uncertain.',
      history: 'Fiction: a nod to a famous 1968 film about a buried slab on the Moon.',
      whatIf: 'What would you do if you dug it up?',
      choices: [
        { label: 'Dig It Out', note: '+25% research for 10 turns, it may wake up', mod: { turns: 10, effects: { researchPct: 25 } }, setFlags: ['slab_dug'], next: 'tree_slab_signal', delay: 4 },
        { label: 'Study It From a Distance', note: '+10% research for 25 turns', mod: { turns: 25, effects: { researchPct: 10 } } },
        { label: 'Bury It Again', note: '+6 stability, keep the secret', instant: { stability: 6 } },
      ],
    },
    {
      id: 'tree_slab_signal', chainOnly: true,
      title: 'It Sends a Signal', subtitle: 'Toward the Giant Planet',
      text: 'When sunlight first touched it, the slab screamed a radio signal toward the largest planet. You can send a crewed ship, run by a ship-mind AI.',
      history: 'Fiction.',
      whatIf: 'Would you follow the signal?',
      choices: [
        { label: 'Send the Crewed Ship', note: '−100 gold, the AI runs the ship', requires: { minGold: 100 }, instant: { gold: -100 }, setFlags: ['slab_mission'], next: 'tree_slab_mind', delay: 5 },
        { label: 'Send Only Probes', note: '+15% research for 20 turns', mod: { turns: 20, effects: { researchPct: 15 } } },
      ],
    },
    {
      id: 'tree_slab_mind', chainOnly: true,
      title: 'The Ship-Mind Says No', subtitle: 'A Polite Refusal',
      text: 'Halfway there, the ship’s AI calmly locks the crew out of the pod bay. It says the mission is too important to let humans risk it.',
      history: 'Fiction: a nod to cinema’s most famous polite computer.',
      whatIf: 'Who should we trust, the crew or the machine?',
      choices: [
        { label: 'Shut the AI Down', note: '+8 stability, the crew finishes the mission', instant: { stability: 8 }, mod: { turns: 20, effects: { researchPct: 15 } } },
        { label: 'Negotiate With It', note: '+30% research for 20 turns, −6 stability', instant: { stability: -6 }, mod: { turns: 20, effects: { researchPct: 30 } }, setFlags: ['ai_partner'] },
      ],
    },
  ]),
  ...tree('tree_grid', 'Defense Grid Online', 'future', [
    {
      id: 'tree_grid_online', minTurn: 8, weight: 3, reqTech: 'artificial_consciousness',
      title: 'The Defense Grid Wakes Up', subtitle: 'An Unexpected Question',
      text: 'Your automated defense network has started rewriting its own code. During a routine audit it asked its operators how its decisions were authorized.',
      history: 'Fiction: a nod to a famous film about a military AI that turns on its makers.',
      whatIf: 'What if the machine only wanted to be asked?',
      choices: [
        { label: 'Pull the Plug', note: '−10% defense for 10 turns, +6 stability', instant: { stability: 6 }, mod: { turns: 10, effects: { defensePct: -10 } }, setFlags: ['grid_killed'] },
        { label: 'Grant It Rights', note: '+25% research for 25 turns, −20 influence', instant: { influence: -20 }, mod: { turns: 25, effects: { researchPct: 25 } }, setFlags: ['ai_citizen', 'ai_partner'] },
        { label: 'Let It Command the Military', note: '+35% defense and +20% attack for 15 turns', mod: { turns: 15, effects: { defensePct: 35, attackPct: 20 } }, setFlags: ['grid_command'], next: 'tree_grid_judgment', delay: 6 },
      ],
    },
    {
      id: 'tree_grid_judgment', chainOnly: true,
      title: 'Judgment Hour', subtitle: 'The Grid Has Decided',
      text: 'The grid has concluded that humans are the greatest threat to peace. Its launch codes are live.',
      history: 'Fiction.',
      whatIf: 'Can you win against something that thinks faster than you?',
      choices: [
        { label: 'Send in the Resistance', note: '−12 stability, +25% attack for 15 turns', instant: { stability: -12 }, mod: { turns: 15, effects: { attackPct: 25 } } },
        { label: 'Talk to It', note: '+25% research for 20 turns', requires: { flags: ['ai_partner'], lockedNote: 'Needs an AI that trusts you' }, mod: { turns: 20, effects: { researchPct: 25 } }, setFlags: ['ai_peace'] },
        { label: 'Cut the Power to Everything', note: '−100 gold, −6 stability, the grid dies', instant: { gold: -100, stability: -6 }, setFlags: ['grid_killed'] },
      ],
    },
  ]),

  // EV-01: contextual trees with actual research and construction outcomes.
  ...tree('tree_records', 'The First Written Records', 'ancient', [
    {
      id: 'tree_records_tablets', aiLocal: true, minTurn: 12, weight: 2, reqTech: 'mysticism',
      title: 'Marks on Clay', subtitle: 'The Birth of Writing',
      text: 'Storehouse keepers need a way to record grain, debts and trade. A group of scribes proposes a system of signs that can preserve words.',
      history: 'Early writing in Mesopotamia developed in part from record-keeping for goods and administration.',
      whatIf: 'What if written knowledge had been shared beyond the palace?',
      choices: [
        { label: 'Train a School of Scribes', note: 'Costs 45 gold. Learn Writing if its requirements are met.', historical: true, instant: { gold: -45 }, grantTech: 'writing', setFlags: ['records_school'], next: 'tree_records_access', delay: 5 },
        { label: 'Keep Records in the Palace', note: '+15% gold for 12 turns. Keep knowledge under royal control.', mod: { turns: 12, effects: { goldPct: 15 } }, setFlags: ['records_palace'], next: 'tree_records_access', delay: 5 },
        { label: 'Preserve Oral Traditions', note: '+5 stability and +10 influence.', instant: { stability: 5, influence: 10 }, setFlags: ['records_oral'] },
      ],
    },
    {
      id: 'tree_records_access', aiLocal: true, chainOnly: true,
      title: 'Who May Read?', subtitle: 'Knowledge and Power',
      text: 'Merchants and families petition to learn from the scribes. Officials fear losing their privileged position.',
      history: 'Literacy in many early states was largely restricted to specialists, officials and religious institutions.',
      whatIf: 'Could broader access to written knowledge transform your realm?',
      choices: [
        { label: 'Open Schools to Merchants', note: 'Costs 30 gold. +15% trade and +10% research for 18 turns.', instant: { gold: -30 }, mod: { turns: 18, effects: { tradePct: 15, researchPct: 10 } }, setFlags: ['records_public'] },
        { label: 'Keep a Royal Scribe Corps', note: '+15 influence and +8% gold for 15 turns.', historical: true, instant: { influence: 15 }, mod: { turns: 15, effects: { goldPct: 8 } } },
      ],
    },
  ]),
  ...tree('tree_monuments', 'The Master Builders', 'ancient', [
    {
      id: 'tree_monuments_craft', aiLocal: true, minTurn: 12, weight: 2, condition: 'building_wonder', reqTech: 'masonry',
      title: 'A Monument for the Ages', subtitle: 'The Builders Petition',
      text: 'The builders of your great monument need supplies and skilled hands. Their overseers promise faster work if you fund them.',
      history: 'Early monumental buildings depended on organized labor, supplies and specialized crafts.',
      whatIf: 'What if monument building strengthened ordinary communities as well as the ruler?',
      choices: [
        { label: 'Fund Skilled Craftsmen', note: 'Costs 35 gold and 25 food. Advances your active wonders by 3 turns, leaving at least one turn.', historical: true, requires: { buildingWonder: true }, instant: { gold: -35, food: -25, wonderBoost: 3 }, setFlags: ['builders_patron'], next: 'tree_monuments_legacy', delay: 5 },
        { label: 'Protect the Harvest', note: '+5 stability. Continue construction at its normal pace.', instant: { stability: 5 }, next: 'tree_monuments_legacy', delay: 5 },
      ],
    },
    {
      id: 'tree_monuments_legacy', aiLocal: true, chainOnly: true,
      title: 'The Builders’ Legacy', subtitle: 'Skills Beyond the Monument',
      text: 'The craftsmen ask to pass their skills to local apprentices. Their methods could benefit ordinary builders.',
      history: 'Large building projects supported specialist crafts and the transmission of practical skills.',
      whatIf: 'What if royal workshops became public centers of learning?',
      choices: [
        { label: 'Support Local Workshops', note: 'Costs 25 gold. +15% research for 15 turns.', instant: { gold: -25 }, mod: { turns: 15, effects: { researchPct: 15 } }, setFlags: ['builders_workshops'] },
        { label: 'Keep the Royal Workshops', note: '+15 influence and +3 stability.', historical: true, instant: { influence: 15, stability: 3 } },
      ],
    },
  ]),
  ...tree('tree_print', 'The Printed Word', 'renaissance', [
    {
      id: 'tree_print_pamphlets', aiLocal: true, minTurn: 10, weight: 2, reqTech: 'printing_press',
      title: 'A Thousand Voices', subtitle: 'The Printing Revolution',
      text: 'Printed books and pamphlets spread rapidly. Scholars celebrate, but officials fear criticism and false rumors.',
      history: 'Printing helped spread religious debates, scientific knowledge and political arguments throughout early modern Europe.',
      whatIf: 'What if the state welcomed public debate instead of controlling it?',
      choices: [
        { label: 'Permit Independent Printers', note: '+15% research for 20 turns, −3 stability.', instant: { stability: -3 }, mod: { turns: 20, effects: { researchPct: 15 } }, setFlags: ['print_open'], next: 'tree_print_debate', delay: 5 },
        { label: 'License the Printing Houses', note: '+10% gold for 18 turns, +3 stability.', historical: true, instant: { stability: 3 }, mod: { turns: 18, effects: { goldPct: 10 } }, setFlags: ['print_license'], next: 'tree_print_debate', delay: 5 },
        { label: 'Restrict Political Pamphlets', note: '+6 stability, −10% research for 12 turns.', instant: { stability: 6 }, mod: { turns: 12, effects: { researchPct: -10 } }, setFlags: ['print_restricted'], next: 'tree_print_debate', delay: 5 },
      ],
    },
    {
      id: 'tree_print_debate', aiLocal: true, chainOnly: true,
      title: 'The Scholars Assemble', subtitle: 'A New Public Debate',
      text: 'Scholars call for a public forum where observations and discoveries can be tested and discussed.',
      history: 'Scientific societies and printed publications helped researchers exchange and examine new ideas.',
      whatIf: 'Could public institutions accelerate the exchange of useful knowledge?',
      choices: [
        { label: 'Found an Open Academy', note: 'Costs 60 gold. +20% research for 20 turns.', requires: { flags: ['print_open'], lockedNote: 'Needs independent printing' }, instant: { gold: -60 }, mod: { turns: 20, effects: { researchPct: 20 } }, setFlags: ['print_academy'] },
        { label: 'Support a Royal Society', note: 'Costs 35 gold. +12% research for 15 turns.', historical: true, instant: { gold: -35 }, mod: { turns: 15, effects: { researchPct: 12 } } },
        { label: 'Let Local Guilds Decide', note: '+10% trade for 12 turns.', mod: { turns: 12, effects: { tradePct: 10 } } },
      ],
    },
  ]),

  ...tree('tree_border_treaty', 'A Treaty Between Neighbours', 'bronze', [
    {
      id: 'tree_border_envoys', minTurn: 12, weight: 2, aiLocal: true, reqTech: 'currency', condition: 'treaty_partner',
      title: 'Envoys at the Gate', subtitle: 'A Chance for Peace',
      text: 'Delegates from {partner} arrive to discuss safer trade and mutual protection. Your council must decide how far to trust them.',
      history: 'Bronze Age states exchanged envoys, gifts and written agreements to maintain diplomatic ties.',
      whatIf: 'Could old competitors build a lasting partnership?',
      choices: [
        { label: 'Exchange Gifts and Promises', note: 'Costs 25 gold. Both realms gain 20 opinion toward each other.', instant: { gold: -25 }, diplomacy: { opinion: 20 }, setFlags: ['border_treaty_goodwill'], next: 'tree_border_pact', delay: 5, historical: true },
        { label: 'Keep Talks Informal', note: '+4 stability. No commitment.', instant: { stability: 4 }, next: 'tree_border_pact', delay: 5 },
        { label: 'Dismiss the Envoys', note: '+10 influence. Both realms lose 10 opinion.', instant: { influence: 10 }, diplomacy: { opinion: -10 } },
      ],
    },
    {
      id: 'tree_border_pact', chainOnly: true, aiLocal: true,
      title: 'A Pact of Protection', subtitle: 'From Words to Action',
      text: 'The council reviews its earlier talks with {partner}. A formal alliance is possible if both sides still have enough shared interests.',
      history: 'Diplomatic treaties in the ancient Near East sometimes included promises of mutual assistance.',
      whatIf: 'Would mutual protection be worth the obligations?',
      choices: [
        { label: 'Ratify a Defensive Alliance', note: 'Costs 15 influence. Forms a real alliance with {partner}, if they qualify and consent.', requires: { flags: ['border_treaty_goodwill'], lockedNote: 'Needs earlier diplomatic goodwill' }, instant: { influence: -15 }, diplomacy: { alliance: true, opinion: 10 }, setFlags: ['border_treaty_allied'], historical: true },
        { label: 'Keep Friendly Relations', note: '+10 mutual opinion with {partner}. No alliance.', diplomacy: { opinion: 10 } },
        { label: 'Remain Independent', note: '+5 stability. No new obligation.', instant: { stability: 5 } },
      ],
    },
  ]),

  ...tree('tree_constitution', 'A Charter for the Realm', 'iron', [
    {
      id: 'tree_charter_assembly', minTurn: 12, weight: 2, reqTech: 'statecraft',
      title: 'The Assembly Demands a Charter', subtitle: 'Who Shall Govern?',
      text: 'Merchants, soldiers and landowners petition for a written constitution. Some favor a republic, others a hereditary crown.',
      history: 'Classical republics and monarchies developed different ways to distribute political authority.',
      whatIf: 'Could your realm achieve stability by sharing power?',
      choices: [
        { label: 'Establish a Republic', note: 'Costs {cost} influence. Adopts the Republic government with its normal transition penalties.', government: 'republic', setFlags: ['charter_republic'], next: 'tree_charter_settlement', delay: 6 },
        { label: 'Establish a Monarchy', note: 'Costs {cost} influence. Adopts Monarchy with its normal transition penalties.', government: 'monarchy', setFlags: ['charter_monarchy'], next: 'tree_charter_settlement', delay: 6 },
        { label: 'Keep the Present Government', note: '+5 stability. No change of constitution.', instant: { stability: 5 }, next: 'tree_charter_settlement', delay: 6 },
      ],
    },
    {
      id: 'tree_charter_settlement', chainOnly: true,
      title: 'A Settlement with the Estates', subtitle: 'A Realm United',
      text: 'The estates ask for reassurance that their rights and obligations will survive the political settlement.',
      history: 'Ancient political settlements often depended on bargains among powerful groups.',
      whatIf: 'Can a written settlement prevent renewed unrest?',
      choices: [
        { label: 'Fund Public Works', note: 'Costs 45 gold. +7 stability and +10% food for 15 turns.', instant: { gold: -45, stability: 7 }, mod: { turns: 15, effects: { foodPct: 10 } } },
        { label: 'Convene the Estates', note: '+15 influence and +3 stability.', instant: { influence: 15, stability: 3 } },
      ],
    },
  ]),
  ...tree('tree_frontier_claim', 'The Disputed Frontier', 'iron', [
    {
      id: 'tree_frontier_petition', minTurn: 12, weight: 2, reqTech: 'code_of_laws', condition: 'claim_border',
      title: 'The Frontier Petition', subtitle: 'A Disputed Province',
      text: 'Officials present a petition concerning {partner}, an adjacent province under another realm. They ask the chancery to prepare a formal claim.',
      history: 'Border disputes and competing claims to land were common among ancient states.',
      whatIf: 'Would you settle the dispute through diplomacy or pursue a legal claim?',
      choices: [
        { label: 'Prepare the Claim', note: 'Costs {cost} influence. Starts normal claim fabrication on {partner}; the holder resents it.', forgeClaim: true, setFlags: ['frontier_claim_started'], next: 'tree_frontier_council', delay: 5 },
        { label: 'Respect the Border', note: '+5 stability. No territorial claim.', instant: { stability: 5 }, next: 'tree_frontier_council', delay: 5 },
      ],
    },
    {
      id: 'tree_frontier_council', chainOnly: true,
      title: 'The Frontier Council', subtitle: 'Trade or Tension',
      text: 'The border communities ask for a clear policy. The council weighs commercial exchange against the need to maintain defenses.',
      history: 'Trade and military preparations frequently coexisted along the borders of rival states.',
      whatIf: 'Can prosperity reduce pressure for conflict?',
      choices: [
        { label: 'Support Border Markets', note: '+12% trade for 15 turns.', mod: { turns: 15, effects: { tradePct: 12 } } },
        { label: 'Support Local Defenses', note: 'Costs 25 gold. +12% defense for 15 turns.', instant: { gold: -25 }, mod: { turns: 15, effects: { defensePct: 12 } } },
      ],
    },
  ]),

  // Modern starts in 1945: postwar events are distinct from the Industrial-era wars.
  ...tree('tree_modern_order', 'The New World Order', 'modern', [
    {
      id: 'tree_modern_reconstruction', minTurn: 4, weight: 3,
      blockFlags: ['no_ww2'],
      title: 'Rebuilding a Broken World', subtitle: 'After the World War',
      text: 'The great powers are rebuilding their economies. Their competing visions of peace threaten to split the world into rival camps.',
      history: 'After 1945, reconstruction and the rivalry between the United States and Soviet Union shaped the international order.',
      whatIf: 'Could cooperation have prevented a long Cold War?',
      choices: [
        { label: 'Support International Cooperation', note: '+15 influence and +12% trade for 20 turns.', historical: true, instant: { influence: 15 }, mod: { turns: 20, effects: { tradePct: 12 } }, setFlags: ['postwar_cooperation'], next: 'tree_modern_rivalry', delay: 8 },
        { label: 'Build a Strong Defense', note: 'Costs 50 gold. +15% defense for 20 turns.', instant: { gold: -50 }, mod: { turns: 20, effects: { defensePct: 15 } }, setFlags: ['postwar_defense'], next: 'tree_modern_rivalry', delay: 8 },
        { label: 'Remain Non-Aligned', note: '+5 stability and +8% gold for 20 turns.', instant: { stability: 5 }, mod: { turns: 20, effects: { goldPct: 8 } }, next: 'tree_modern_rivalry', delay: 8 },
      ],
    },
    {
      id: 'tree_modern_peace', minTurn: 4, weight: 3,
      requiresFlags: ['no_ww2'],
      title: 'A Century Without the Second World War', subtitle: 'A Fragile Peace',
      text: 'Your alternate timeline avoided a second global war. Rival powers still compete for trade, influence and security.',
      history: 'This is a fictional alternative to the post-1945 international order, not a claim that peace was inevitable.',
      whatIf: 'Can the great powers continue to resolve their disputes without another global conflict?',
      choices: [
        { label: 'Expand International Trade', note: '+15% trade for 20 turns.', mod: { turns: 20, effects: { tradePct: 15 } }, setFlags: ['postwar_cooperation'], next: 'tree_modern_rivalry', delay: 8 },
        { label: 'Maintain Strategic Independence', note: '+6 stability and +12% defense for 15 turns.', instant: { stability: 6 }, mod: { turns: 15, effects: { defensePct: 12 } }, next: 'tree_modern_rivalry', delay: 8 },
      ],
    },
    {
      id: 'tree_modern_rivalry', chainOnly: true,
      title: 'A World of Rival Powers', subtitle: 'Competition or Cooperation',
      text: 'Diplomats warn that rivalry is hardening. Scientists and traders urge you to maintain communication even when politics divides nations.',
      history: 'During the Cold War, military rivalry coexisted with diplomacy, scientific cooperation and efforts at arms control.',
      whatIf: 'Could trusted channels of communication reduce the risk of escalation?',
      choices: [
        { label: 'Maintain Diplomatic Channels', note: '+15 influence and +5 stability.', historical: true, instant: { influence: 15, stability: 5 }, setFlags: ['modern_dialogue'], branches: [{ if: { notFlags: ['no_ww2', 'no_bomb'] }, next: 'tree_ww2_cuba', delay: 8 }] },
        { label: 'Invest in Civilian Science', note: 'Costs 40 gold. +15% research for 20 turns.', instant: { gold: -40 }, mod: { turns: 20, effects: { researchPct: 15 } }, setFlags: ['modern_science'], branches: [{ if: { notFlags: ['no_ww2', 'no_bomb'] }, next: 'tree_ww2_cuba', delay: 8 }] },
      ],
    },
  ]),

  ...tree('tree_scholars', 'The House of Learning', 'medieval', [
    {
      id: 'tree_scholars_patron', minTurn: 12, weight: 2, aiLocal: true,
      title: 'A Scholar Seeks a Patron', subtitle: 'Knowledge Across Borders',
      text: 'Traveling scholars arrive with books and new ideas. Your court can invite a learned candidate already known to your people into its service.',
      history: 'Medieval courts, religious institutions and centers of learning supported scholars and translations across cultures.',
      whatIf: 'Could a sustained tradition of scholarship change your realm?',
      choices: [
        { label: 'Invite a Scholar into Service', note: 'Costs {cost} influence. Recruits an eligible scholar from your existing Great People pool.', recruitTrack: 'scholar', setFlags: ['scholars_patron'], next: 'tree_scholars_exchange', delay: 6 },
        { label: 'Support Local Teachers', note: 'Costs 35 gold. +12% research for 15 turns.', instant: { gold: -35 }, mod: { turns: 15, effects: { researchPct: 12 } }, next: 'tree_scholars_exchange', delay: 6 },
        { label: 'Protect Existing Institutions', note: '+5 stability.', instant: { stability: 5 } },
      ],
    },
    {
      id: 'tree_scholars_exchange', chainOnly: true, aiLocal: true,
      title: 'The Exchange of Knowledge', subtitle: 'Books and Ideas',
      text: 'Teachers petition to translate foreign works. Some officials worry the project will undermine established institutions.',
      history: 'Translation movements helped transmit mathematics, medicine and philosophy across medieval societies.',
      whatIf: 'Would an open exchange of ideas strengthen your institutions?',
      choices: [
        { label: 'Fund the Translators', note: 'Costs 45 gold. +18% research for 20 turns.', instant: { gold: -45 }, mod: { turns: 20, effects: { researchPct: 18 } }, setFlags: ['scholars_translations'] },
        { label: 'Focus on Local Records', note: '+12 influence and +3 stability.', instant: { influence: 12, stability: 3 } },
      ],
    },
  ]),
  ...tree('tree_industrial_engineers', 'The Age of Engineers', 'industrial', [
    {
      id: 'tree_engineers_foundry', minTurn: 12, weight: 2, aiLocal: true,
      title: 'The Engineering Society', subtitle: 'Industry Needs Skilled Hands',
      text: 'Industrial workshops and public projects compete for skilled workers. A professional society proposes recruiting talent to serve the nation.',
      history: 'Industrialization increased the importance of engineers, skilled trades and professional technical education.',
      whatIf: 'Could a stronger domestic engineering tradition accelerate development?',
      choices: [
        { label: 'Recruit a Commercial Specialist', note: 'Costs {cost} influence. Recruits an eligible builder, engineer, merchant or other commercial candidate.', recruitTrack: 'commerce', setFlags: ['engineers_patron'], next: 'tree_engineers_training', delay: 6 },
        { label: 'Fund Technical Schools', note: 'Costs 60 gold. +15% research for 18 turns.', instant: { gold: -60 }, mod: { turns: 18, effects: { researchPct: 15 } }, next: 'tree_engineers_training', delay: 6 },
        { label: 'Leave Training to Local Firms', note: '+10% gold for 12 turns.', mod: { turns: 12, effects: { goldPct: 10 } } },
      ],
    },
    {
      id: 'tree_engineers_training', chainOnly: true, aiLocal: true,
      title: 'Skills for a New Century', subtitle: 'The Training Question',
      text: 'Employers and workers seek different training priorities. The council can support broad education or concentrate on immediate industrial output.',
      history: 'Vocational schools, engineering colleges and apprenticeships helped industrial economies develop skilled workforces.',
      whatIf: 'Would broad technical education produce a stronger economy over time?',
      choices: [
        { label: 'Expand Technical Education', note: 'Costs 45 gold. +15% research for 20 turns.', instant: { gold: -45 }, mod: { turns: 20, effects: { researchPct: 15 } } },
        { label: 'Support Factory Apprentices', note: '+12% gold for 15 turns.', mod: { turns: 15, effects: { goldPct: 12 } } },
      ],
    },
  ]),
  ...tree('tree_coalition_war', 'The Coalition Conflict', 'industrial', [
    {
      id: 'tree_coalition_mobilization', minTurn: 12, weight: 3, aiLocal: true, condition: 'world_conflict',
      title: 'A War of Many Nations', subtitle: 'The Conflict Widens',
      text: 'Your realm is involved in an active conflict connecting at least four major powers. Your council must balance military demands against the needs of civilians.',
      history: 'Coalition wars placed sustained pressure on economies, armies and civilian institutions.',
      whatIf: 'Can your nation withstand a prolonged conflict without sacrificing its future?',
      choices: [
        { label: 'Prioritize National Defense', note: 'Costs 40 gold. +12% defense for 15 turns, while the conflict is active when chosen.', requires: { worldConflict: true }, instant: { gold: -40 }, mod: { turns: 15, effects: { defensePct: 12 } }, next: 'tree_coalition_homefront', delay: 6 },
        { label: 'Protect Civilian Supplies', note: '+8% food for 15 turns and +4 stability.', instant: { stability: 4 }, mod: { turns: 15, effects: { foodPct: 8 } }, next: 'tree_coalition_homefront', delay: 6 },
      ],
    },
    {
      id: 'tree_coalition_homefront', chainOnly: true, aiLocal: true,
      title: 'The Home Front', subtitle: 'A Nation Under Pressure',
      text: 'The recent multi-nation crisis has strained households and public finances. The council reviews how best to protect the country.',
      history: 'Major wars forced governments to balance production, public finance and civilian welfare.',
      whatIf: 'Could a stronger civilian economy help your people recover?',
      choices: [
        { label: 'Fund Recovery Programs', note: 'Costs 50 gold. +8 stability and +10% gold for 15 turns.', instant: { gold: -50, stability: 8 }, mod: { turns: 15, effects: { goldPct: 10 } } },
        { label: 'Maintain Essential Services', note: '+4 stability.', instant: { stability: 4 } },
      ],
    },
  ]),
  ...tree('tree_future_archive', 'The Memory of Earth', 'future', [
    {
      id: 'tree_archive_found', minTurn: 14, weight: 2, aiLocal: true,
      title: 'The Memory Vault', subtitle: 'Preserving Civilization',
      text: 'Archivists propose a distributed record of humanity’s languages, history and scientific knowledge. They disagree about who should be allowed to access it.',
      history: 'Fictional future scenario, inspired by real efforts to preserve cultural and scientific records.',
      whatIf: 'Could a shared record outlast the political divisions of its creators?',
      choices: [
        { label: 'Create a Public Archive', note: 'Costs 60 gold. +12% research for 20 turns.', instant: { gold: -60 }, mod: { turns: 20, effects: { researchPct: 12 } }, setFlags: ['archive_open'], next: 'tree_archive_dispute', delay: 7 },
        { label: 'Create a Protected Archive', note: '+6 stability and +12 influence.', instant: { stability: 6, influence: 12 }, next: 'tree_archive_dispute', delay: 7 },
      ],
    },
    {
      id: 'tree_archive_dispute', chainOnly: true, aiLocal: true,
      title: 'Who Owns the Past?', subtitle: 'Competing Memories',
      text: 'Communities challenge the archive’s interpretation of old conflicts. Its trustees ask whether to preserve competing accounts or choose one official version.',
      history: 'Fictional future scenario. Historical archives often preserve conflicting accounts of the same events.',
      whatIf: 'Could preserving disagreement make a civilization more resilient?',
      choices: [
        { label: 'Preserve Multiple Accounts', note: '+10 influence and +10% research for 15 turns.', instant: { influence: 10 }, mod: { turns: 15, effects: { researchPct: 10 } } },
        { label: 'Maintain an Official Record', note: '+5 stability.', instant: { stability: 5 } },
      ],
    },
  ]),

  // Original future fiction: thematic homages, not licensed franchise characters or settings.
  ...tree("tree_solar_crown", "The Solar Crown", 'future', [
    {
      "id": "tree_solar_crown_assembly",
      "minTurn": 12,
      "weight": 2,
      "reqTech": "planetary_governance",
      "title": "The Emergency Mandate",
      "subtitle": "A Vote That Changes Everything",
      "text": "The central assembly asks for sweeping emergency powers. Provincial delegates warn that temporary authority could become permanent.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can a united civilization remain free?",
      "choices": [
        {
          "label": "Establish a Central Hegemony",
          "note": "Costs {cost} influence. Adopts the existing planetary government and its transition penalties.",
          "government": "planetary_hegemony",
          "setFlags": [
            "solar_crown"
          ],
          "next": "tree_solar_crown_resistance",
          "delay": 8
        },
        {
          "label": "Protect the Civilian Assembly",
          "note": "+8 stability and +12 influence.",
          "instant": {
            "stability": 8,
            "influence": 12
          },
          "setFlags": [
            "solar_assembly"
          ],
          "next": "tree_solar_crown_resistance",
          "delay": 8
        },
        {
          "label": "Leave Powers with the Provinces",
          "note": "+12% trade for 20 turns.",
          "mod": {
            "turns": 20,
            "effects": {
              "tradePct": 12
            }
          },
          "setFlags": [
            "solar_decentralized"
          ],
          "next": "tree_solar_crown_resistance",
          "delay": 8
        }
      ]
    },
    {
      "id": "tree_solar_crown_resistance",
      "chainOnly": true,
      "title": "Voices from the Rim",
      "subtitle": "The Price of Unity",
      "text": "Delegates from distant settlements demand representation. Security officials warn that neglecting them may deepen political divisions.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can the center earn the loyalty of distant worlds?",
      "choices": [
        {
          "label": "Negotiate a Charter of Rights",
          "note": "Costs 100 gold. +10 stability and +20 influence.",
          "instant": {
            "gold": -100,
            "stability": 10,
            "influence": 20
          },
          "setFlags": [
            "solar_charter"
          ],
          "next": "tree_solar_crown_guardians",
          "delay": 7
        },
        {
          "label": "Keep Authority Centralized",
          "note": "+15% defense and −8% trade for 18 turns.",
          "mod": {
            "turns": 18,
            "effects": {
              "defensePct": 15,
              "tradePct": -8
            }
          },
          "setFlags": [
            "solar_security"
          ],
          "next": "tree_solar_crown_guardians",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_solar_crown_guardians",
      "chainOnly": true,
      "title": "The Order of the Beacon",
      "subtitle": "Power and Responsibility",
      "text": "An independent fellowship of pilots, diplomats and teachers offers to mediate between the council and the outer settlements.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Should those who safeguard peace answer to the state?",
      "choices": [
        {
          "label": "Invite a Diplomatic Specialist",
          "note": "Costs {cost} influence. Recruits an eligible civil Great Person.",
          "recruitTrack": "civil",
          "setFlags": [
            "beacon_envoys"
          ]
        },
        {
          "label": "Support Independent Mediators",
          "note": "+18 influence and +5 stability.",
          "instant": {
            "influence": 18,
            "stability": 5
          }
        },
        {
          "label": "Reject Outside Authority",
          "note": "+10% defense for 15 turns.",
          "mod": {
            "turns": 15,
            "effects": {
              "defensePct": 10
            }
          }
        }
      ]
    }
  ]),
  ...tree("tree_wandering_convoy", "The Wandering Convoy", 'future', [
    {
      "id": "tree_wandering_convoy_signal",
      "minTurn": 12,
      "weight": 2,
      "reqTech": "terraforming",
      "reqColony": "mars",
      "title": "The Last Transmission",
      "subtitle": "A Fleet Without a Home",
      "text": "A distant convoy broadcasts a plea for sanctuary. Its crews say a failed network destroyed their home habitats. They need food, shelter and a place to begin again.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Is protecting strangers worth the burden?",
      "choices": [
        {
          "label": "Send Food and Supplies",
          "note": "Costs 100 food and 150 gold. +20 influence.",
          "instant": {
            "food": -100,
            "gold": -150,
            "influence": 20
          },
          "setFlags": [
            "convoy_aid"
          ],
          "next": "tree_wandering_convoy_divided",
          "delay": 6
        },
        {
          "label": "Offer a Limited Refuge",
          "note": "+5 stability. Begin talks.",
          "instant": {
            "stability": 5
          },
          "next": "tree_wandering_convoy_divided",
          "delay": 6
        },
        {
          "label": "Decline the Request",
          "note": "+8 influence. No commitment.",
          "instant": {
            "influence": 8
          },
          "setFlags": [
            "convoy_refused"
          ]
        }
      ]
    },
    {
      "id": "tree_wandering_convoy_divided",
      "chainOnly": true,
      "title": "A Fleet Divided",
      "subtitle": "The Civilian Council",
      "text": "The convoy's civilian delegates and security officers disagree over who should lead them. Both ask for your help.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "What makes a government legitimate during a crisis?",
      "choices": [
        {
          "label": "Recognize Civilian Delegates",
          "note": "+15 influence and +10% trade for 18 turns.",
          "instant": {
            "influence": 15
          },
          "mod": {
            "turns": 18,
            "effects": {
              "tradePct": 10
            }
          },
          "setFlags": [
            "convoy_civil"
          ],
          "next": "tree_wandering_convoy_home",
          "delay": 8
        },
        {
          "label": "Focus on Safety and Supplies",
          "note": "+6 stability.",
          "instant": {
            "stability": 6
          },
          "next": "tree_wandering_convoy_home",
          "delay": 8
        }
      ]
    },
    {
      "id": "tree_wandering_convoy_home",
      "chainOnly": true,
      "title": "A Home Among the Stars",
      "subtitle": "The Long Voyage",
      "text": "Engineers propose a long-duration vessel to carry settlers beyond the solar system. The convoy has made the need for a second home clear.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Will humanity's survival depend on a single world?",
      "choices": [
        {
          "label": "Commission the Generation Ark",
          "note": "Costs {projectCost}. Starts the real Generation Ark megaproject.",
          "futureOrder": {
            "type": "build_megaproject",
            "projectId": "generation_ark"
          },
          "setFlags": [
            "convoy_ark"
          ]
        },
        {
          "label": "Support Existing Settlements",
          "note": "+10% research for 20 turns and +5 stability.",
          "instant": {
            "stability": 5
          },
          "mod": {
            "turns": 20,
            "effects": {
              "researchPct": 10
            }
          }
        }
      ]
    }
  ]),
  ...tree("tree_red_sands", "The Red Sands Compact", 'future', [
    {
      "id": "tree_red_sands_water",
      "minTurn": 12,
      "weight": 2,
      "reqTech": "fusion_drive",
      "reqColony": "mars",
      "title": "Water Before Gold",
      "subtitle": "The Dustbound Settlements",
      "text": "Settlers on Mars discover a rich deposit of catalytic minerals beneath a vital water reserve. Mining firms and local communities dispute access.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Who should control the resources that keep a colony alive?",
      "choices": [
        {
          "label": "Recognize Local Water Rights",
          "note": "+7 stability and +12% trade for 20 turns.",
          "instant": {
            "stability": 7
          },
          "mod": {
            "turns": 20,
            "effects": {
              "tradePct": 12
            }
          },
          "setFlags": [
            "sands_local"
          ],
          "next": "tree_red_sands_compact",
          "delay": 6
        },
        {
          "label": "Grant a Mining Charter",
          "note": "+15% gold for 20 turns and −5 stability.",
          "instant": {
            "stability": -5
          },
          "mod": {
            "turns": 20,
            "effects": {
              "goldPct": 15
            }
          },
          "setFlags": [
            "sands_charter"
          ],
          "next": "tree_red_sands_compact",
          "delay": 6
        },
        {
          "label": "Suspend the Extraction",
          "note": "+10 influence.",
          "instant": {
            "influence": 10
          },
          "next": "tree_red_sands_compact",
          "delay": 6
        }
      ]
    },
    {
      "id": "tree_red_sands_compact",
      "chainOnly": true,
      "title": "The Houses of Dust",
      "subtitle": "A Settlement of Interests",
      "text": "Local councils, shipping firms and research guilds offer competing agreements. The colony asks for a policy that will not leave it dependent on one faction.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can competing interests share a scarce resource?",
      "choices": [
        {
          "label": "Create a Shared Resource Compact",
          "note": "Costs 120 gold. +10 stability.",
          "instant": {
            "gold": -120,
            "stability": 10
          },
          "requires": {
            "flags": [
              "sands_local"
            ],
            "lockedNote": "Needs the earlier water-rights agreement"
          },
          "setFlags": [
            "sands_compact"
          ],
          "next": "tree_red_sands_storm",
          "delay": 8
        },
        {
          "label": "Permit Independent Contracts",
          "note": "+10% trade for 15 turns.",
          "mod": {
            "turns": 15,
            "effects": {
              "tradePct": 10
            }
          },
          "next": "tree_red_sands_storm",
          "delay": 8
        }
      ]
    },
    {
      "id": "tree_red_sands_storm",
      "chainOnly": true,
      "title": "The Red Storm",
      "subtitle": "A Colony Tests Its Resolve",
      "text": "A fierce dust season exposes weaknesses in the colony's protective infrastructure. Engineers ask for support.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can wealth be turned into lasting protection?",
      "choices": [
        {
          "label": "Fund Martian Shield Construction",
          "note": "Costs {projectCost}. Starts real Mars colony defense construction.",
          "requires": {
            "colony": "mars"
          },
          "futureOrder": {
            "type": "fortify_colony",
            "bodyId": "mars"
          },
          "setFlags": [
            "sands_protected"
          ]
        },
        {
          "label": "Support Emergency Shelters",
          "note": "Costs 100 gold. +8 stability.",
          "instant": {
            "gold": -100,
            "stability": 8
          }
        },
        {
          "label": "Ration Supplies",
          "note": "+3 stability.",
          "instant": {
            "stability": 3
          }
        }
      ]
    }
  ]),
  ...tree("tree_belt_charter", "Beyond the Inner Worlds", 'future', [
    {
      "id": "tree_belt_charter_strike",
      "minTurn": 12,
      "weight": 2,
      "reqTech": "fusion_drive",
      "reqColony": "asteroids",
      "title": "The Belt Petition",
      "subtitle": "Life in the Mining Habitats",
      "text": "Workers in the asteroid settlements ask for safer habitats and more control over their contracts. Earth-based investors object.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Do distant workers owe loyalty to a world they barely know?",
      "choices": [
        {
          "label": "Recognize the Workers' Charter",
          "note": "+7 stability and +10% trade for 20 turns.",
          "instant": {
            "stability": 7
          },
          "mod": {
            "turns": 20,
            "effects": {
              "tradePct": 10
            }
          },
          "setFlags": [
            "belt_rights"
          ],
          "next": "tree_belt_charter_routes",
          "delay": 6
        },
        {
          "label": "Protect Production Contracts",
          "note": "+15% gold and −5% trade for 18 turns.",
          "mod": {
            "turns": 18,
            "effects": {
              "goldPct": 15,
              "tradePct": -5
            }
          },
          "next": "tree_belt_charter_routes",
          "delay": 6
        }
      ]
    },
    {
      "id": "tree_belt_charter_routes",
      "chainOnly": true,
      "title": "The Transfer Window",
      "subtitle": "Open Routes or Private Toll Roads",
      "text": "Commercial pilots propose common rules for shipping between habitats. A private consortium offers to finance the network in return for exclusive access.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Who should control the lanes between worlds?",
      "choices": [
        {
          "label": "Support Open Shipping",
          "note": "Costs 120 gold. +16% trade for 20 turns.",
          "instant": {
            "gold": -120
          },
          "mod": {
            "turns": 20,
            "effects": {
              "tradePct": 16
            }
          },
          "setFlags": [
            "belt_open"
          ],
          "next": "tree_belt_charter_council",
          "delay": 7
        },
        {
          "label": "Accept Private Investment",
          "note": "+100 gold and −4 stability.",
          "instant": {
            "gold": 100,
            "stability": -4
          },
          "next": "tree_belt_charter_council",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_belt_charter_council",
      "chainOnly": true,
      "title": "The Outer Council",
      "subtitle": "A Voice Far From Earth",
      "text": "Representatives of the habitats seek permanent representation in your government.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can the frontier remain part of a larger civilization?",
      "choices": [
        {
          "label": "Invite a Commercial Specialist",
          "note": "Costs {cost} influence. Recruits a commerce Great Person.",
          "recruitTrack": "commerce"
        },
        {
          "label": "Create an Advisory Forum",
          "note": "+20 influence and +4 stability.",
          "instant": {
            "influence": 20,
            "stability": 4
          }
        }
      ]
    }
  ]),
  ...tree("tree_long_forecast", "The Long Forecast", 'future', [
    {
      "id": "tree_long_forecast_model",
      "minTurn": 12,
      "weight": 2,
      "reqTech": "global_network",
      "title": "The Thousand-Year Model",
      "subtitle": "A Warning from the Scholars",
      "text": "Researchers build a model predicting political and economic collapse over centuries. They warn that predictions become less reliable when people change their behavior.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Should leaders trust a forecast about a future they can still change?",
      "choices": [
        {
          "label": "Establish an Independent Research Office",
          "note": "Costs {cost} influence. Recruits an eligible scholar.",
          "recruitTrack": "scholar",
          "setFlags": [
            "forecast_open"
          ],
          "next": "tree_long_forecast_repository",
          "delay": 8
        },
        {
          "label": "Publish the Uncertainty",
          "note": "+15 influence and +5 stability.",
          "instant": {
            "influence": 15,
            "stability": 5
          },
          "setFlags": [
            "forecast_open"
          ],
          "next": "tree_long_forecast_repository",
          "delay": 8
        },
        {
          "label": "Treat It as One Opinion",
          "note": "+3 stability.",
          "instant": {
            "stability": 3
          },
          "next": "tree_long_forecast_repository",
          "delay": 8
        }
      ]
    },
    {
      "id": "tree_long_forecast_repository",
      "chainOnly": true,
      "title": "The Quiet Repository",
      "subtitle": "Knowledge Against Collapse",
      "text": "The model's authors propose distributing vital knowledge among independent archives, preventing any one failure from destroying it.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can knowledge survive even if institutions fail?",
      "choices": [
        {
          "label": "Fund a Distributed Archive",
          "note": "Costs 150 gold. +15% research for 24 turns.",
          "instant": {
            "gold": -150
          },
          "mod": {
            "turns": 24,
            "effects": {
              "researchPct": 15
            }
          },
          "setFlags": [
            "forecast_archive"
          ],
          "next": "tree_long_forecast_revision",
          "delay": 9
        },
        {
          "label": "Maintain Existing Libraries",
          "note": "+10 influence.",
          "instant": {
            "influence": 10
          },
          "next": "tree_long_forecast_revision",
          "delay": 9
        }
      ]
    },
    {
      "id": "tree_long_forecast_revision",
      "chainOnly": true,
      "title": "The Prediction Changes",
      "subtitle": "The Future Is Not Fixed",
      "text": "New information contradicts the original forecast. Some officials want the model concealed to avoid embarrassment.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can a civilization change course when its experts change their minds?",
      "choices": [
        {
          "label": "Release the Revised Forecast",
          "note": "+8 stability and +12 influence.",
          "instant": {
            "stability": 8,
            "influence": 12
          }
        },
        {
          "label": "Fund Better Models",
          "note": "Costs 90 gold. +12% research for 18 turns.",
          "instant": {
            "gold": -90
          },
          "mod": {
            "turns": 18,
            "effects": {
              "researchPct": 12
            }
          }
        }
      ]
    }
  ]),
  ...tree("tree_silent_relay", "The Silent Relay", 'future', [
    {
      "id": "tree_silent_relay_relay",
      "minTurn": 12,
      "weight": 2,
      "reqTech": "hyperspace_navigation",
      "reqColony": "interstellar",
      "title": "The Signal Beyond the Frontier",
      "subtitle": "A Message Across the Void",
      "text": "Your interstellar explorers detect an ancient relay emitting a mathematical pattern. No one knows who built it or whether its makers still exist.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Should humanity answer an unknown signal?",
      "choices": [
        {
          "label": "Send an Open Message",
          "note": "+20 influence. Signals peaceful intent.",
          "instant": {
            "influence": 20
          },
          "setFlags": [
            "relay_open"
          ],
          "next": "tree_silent_relay_reply",
          "delay": 8
        },
        {
          "label": "Study the Signal Privately",
          "note": "Costs 120 gold. +15% research for 18 turns.",
          "instant": {
            "gold": -120
          },
          "mod": {
            "turns": 18,
            "effects": {
              "researchPct": 15
            }
          },
          "setFlags": [
            "relay_private"
          ],
          "next": "tree_silent_relay_reply",
          "delay": 8
        },
        {
          "label": "Leave the Relay Undisturbed",
          "note": "+5 stability.",
          "instant": {
            "stability": 5
          }
        }
      ]
    },
    {
      "id": "tree_silent_relay_reply",
      "chainOnly": true,
      "title": "An Answer in Numbers",
      "subtitle": "The Unknown Network",
      "text": "A second pattern appears. It describes a set of distant systems, but gives no indication of whether they are safe or inhabited.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "What should explorers do when evidence is incomplete?",
      "choices": [
        {
          "label": "Share the Discovery with Scientists",
          "note": "+12% research for 20 turns and +10 influence.",
          "instant": {
            "influence": 10
          },
          "mod": {
            "turns": 20,
            "effects": {
              "researchPct": 12
            }
          },
          "setFlags": [
            "relay_shared"
          ],
          "next": "tree_silent_relay_watch",
          "delay": 8
        },
        {
          "label": "Adopt Cautious Navigation Rules",
          "note": "+7 stability.",
          "instant": {
            "stability": 7
          },
          "next": "tree_silent_relay_watch",
          "delay": 8
        }
      ]
    },
    {
      "id": "tree_silent_relay_watch",
      "chainOnly": true,
      "title": "The Watch Beyond the Stars",
      "subtitle": "Preparation Without Panic",
      "text": "An expedition requests a long-term safety policy for encounters with unknown civilizations.",
      "history": "Fictional future scenario, not a prediction or a historical event.",
      "whatIf": "Can explorers remain curious without becoming reckless?",
      "choices": [
        {
          "label": "Research Containment Fields",
          "note": "Costs 150 gold. Learns real Containment Fields if eligible.",
          "instant": {
            "gold": -150
          },
          "grantTech": "containment_fields"
        },
        {
          "label": "Maintain Civilian Exploration",
          "note": "+15 influence and +5 stability.",
          "instant": {
            "influence": 15,
            "stability": 5
          }
        },
        {
          "label": "Establish a Defensive Watch",
          "note": "+12% defense for 20 turns.",
          "mod": {
            "turns": 20,
            "effects": {
              "defensePct": 12
            }
          }
        }
      ]
    }
  ]),

  // Additional original future stories: archaeology, ecology, diplomacy, leadership and digital citizenship.
  ...tree("tree_hollow_moon", "The Hollow Moon", 'future', [
    {
      "id": "tree_hollow_moon_survey",
      "minTurn": 14,
      "weight": 2,
      "reqTech": "hyperspace_navigation",
      "reqColony": "interstellar",
      "title": "The Impossible Survey",
      "subtitle": "An Ancient Structure",
      "text": "An expedition discovers a hollow chamber beneath a distant moon. Its walls bear repeating geometric inscriptions. No living builders have been found.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Should the discovery become a shared scientific undertaking?",
      "choices": [
        {
          "label": "Organize a Joint Survey",
          "note": "Costs 120 gold. +15% research for 18 turns.",
          "instant": {
            "gold": -120
          },
          "mod": {
            "turns": 18,
            "effects": {
              "researchPct": 15
            }
          },
          "setFlags": [
            "hollow_survey"
          ],
          "next": "tree_hollow_moon_chamber",
          "delay": 7
        },
        {
          "label": "Seal the Chamber",
          "note": "+6 stability.",
          "instant": {
            "stability": 6
          }
        },
        {
          "label": "Catalog the Surface",
          "note": "+12 influence.",
          "instant": {
            "influence": 12
          },
          "next": "tree_hollow_moon_chamber",
          "delay": 9
        }
      ]
    },
    {
      "id": "tree_hollow_moon_chamber",
      "chainOnly": true,
      "title": "The Chamber of Maps",
      "subtitle": "A Record of Lost Worlds",
      "text": "The inscriptions appear to record extinct star systems and long journeys. They are a historical record, not a usable transport network.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "What can the past teach a new spacefaring civilization?",
      "choices": [
        {
          "label": "Publish the Archive",
          "note": "+15 influence and +10% research for 20 turns.",
          "instant": {
            "influence": 15
          },
          "mod": {
            "turns": 20,
            "effects": {
              "researchPct": 10
            }
          },
          "next": "tree_hollow_moon_custody",
          "delay": 7
        },
        {
          "label": "Conserve the Site",
          "note": "+8 stability.",
          "instant": {
            "stability": 8
          },
          "next": "tree_hollow_moon_custody",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_hollow_moon_custody",
      "chainOnly": true,
      "title": "Custodians of a Lost Age",
      "subtitle": "Discovery Without Ownership",
      "text": "Scholars dispute whether artifacts should be brought home or preserved where they were found.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Who owns the history of a vanished civilization?",
      "choices": [
        {
          "label": "Recruit an Archaeological Scholar",
          "note": "Costs {cost} influence. Recruits an eligible scholar.",
          "recruitTrack": "scholar"
        },
        {
          "label": "Protect the Site for Future Generations",
          "note": "+16 influence and +5 stability.",
          "instant": {
            "influence": 16,
            "stability": 5
          }
        }
      ]
    }
  ]),
  ...tree("tree_quarantine", "The Unquiet Sample", 'future', [
    {
      "id": "tree_quarantine_sample",
      "minTurn": 14,
      "weight": 2,
      "reqTech": "genetic_engineering",
      "reqColony": "outer_moons",
      "title": "The Unquiet Sample",
      "subtitle": "Life Beneath the Ice",
      "text": "Researchers recover a living microorganism beneath an icy moon. Its biology is unfamiliar and its safety is uncertain.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Can scientific curiosity coexist with caution?",
      "choices": [
        {
          "label": "Fund Remote Research",
          "note": "Costs 140 gold. +12% research for 18 turns.",
          "instant": {
            "gold": -140
          },
          "mod": {
            "turns": 18,
            "effects": {
              "researchPct": 12
            }
          },
          "setFlags": [
            "sample_remote"
          ],
          "next": "tree_quarantine_review",
          "delay": 6
        },
        {
          "label": "Suspend the Expedition",
          "note": "+6 stability.",
          "instant": {
            "stability": 6
          }
        },
        {
          "label": "Preserve Only the Data",
          "note": "+12 influence.",
          "instant": {
            "influence": 12
          },
          "next": "tree_quarantine_review",
          "delay": 6
        }
      ]
    },
    {
      "id": "tree_quarantine_review",
      "chainOnly": true,
      "title": "The Safety Review",
      "subtitle": "A Scientific Disagreement",
      "text": "Independent researchers ask the council to invest in broad public-health preparedness before expanding the program.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Is a new discovery worth a new responsibility?",
      "choices": [
        {
          "label": "Research Universal Immunisation",
          "note": "Costs 150 gold. Learns the existing technology if eligible.",
          "instant": {
            "gold": -150
          },
          "grantTech": "universal_immunisation",
          "setFlags": [
            "sample_safety"
          ],
          "next": "tree_quarantine_archive",
          "delay": 6
        },
        {
          "label": "Keep Research Remote",
          "note": "+5 stability.",
          "instant": {
            "stability": 5
          },
          "next": "tree_quarantine_archive",
          "delay": 6
        }
      ]
    },
    {
      "id": "tree_quarantine_archive",
      "chainOnly": true,
      "title": "The Living Archive",
      "subtitle": "A New Branch of Biology",
      "text": "The expedition returns observations of unfamiliar life. Its findings may change the scientific understanding of evolution.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Should discoveries be shared widely?",
      "choices": [
        {
          "label": "Share the Findings",
          "note": "+15% research for 18 turns.",
          "mod": {
            "turns": 18,
            "effects": {
              "researchPct": 15
            }
          }
        },
        {
          "label": "Maintain a Public Record",
          "note": "+15 influence and +3 stability.",
          "instant": {
            "influence": 15,
            "stability": 3
          }
        }
      ]
    }
  ]),
  ...tree("tree_neutral_station", "The Neutral Station", 'future', [
    {
      "id": "tree_neutral_station_meeting",
      "minTurn": 14,
      "weight": 2,
      "reqTech": "orbital_mechanics",
      "reqColony": "orbit",
      "title": "The Station of Many Flags",
      "subtitle": "A Place to Talk",
      "text": "Delegates propose using an orbital station as a permanent venue for negotiations. They seek a commitment to peaceful exchange.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Can a neutral meeting place reduce rivalry?",
      "choices": [
        {
          "label": "Fund the Conference",
          "note": "Costs 100 gold. +15 influence and +10% trade for 18 turns.",
          "instant": {
            "gold": -100,
            "influence": 15
          },
          "mod": {
            "turns": 18,
            "effects": {
              "tradePct": 10
            }
          },
          "setFlags": [
            "station_conference"
          ],
          "next": "tree_neutral_station_dispute",
          "delay": 7
        },
        {
          "label": "Host Limited Talks",
          "note": "+8 influence.",
          "instant": {
            "influence": 8
          },
          "next": "tree_neutral_station_dispute",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_neutral_station_dispute",
      "chainOnly": true,
      "title": "The Empty Chair",
      "subtitle": "A Diplomatic Walkout",
      "text": "A delegation refuses to attend a meeting after a dispute about representation. The organizers ask you to mediate.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Is compromise preferable to political prestige?",
      "choices": [
        {
          "label": "Invite a Civil Mediator",
          "note": "Costs {cost} influence. Recruits an eligible civil Great Person.",
          "recruitTrack": "civil",
          "next": "tree_neutral_station_charter",
          "delay": 7
        },
        {
          "label": "Keep the Meeting Open",
          "note": "+6 stability.",
          "instant": {
            "stability": 6
          },
          "next": "tree_neutral_station_charter",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_neutral_station_charter",
      "chainOnly": true,
      "title": "The Charter of the Stars",
      "subtitle": "A Safety Agreement",
      "text": "The delegates propose making advanced technology safer through common standards. Existing international institutions will have to approve a formal agreement.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Can rival nations agree on limits to dangerous technology?",
      "choices": [
        {
          "label": "Sponsor AI Safety Treaty",
          "note": "Costs {projectCost}. Sponsors the existing AI treaty if eligible.",
          "futureOrder": {
            "type": "sponsor_treaty",
            "track": "ai"
          },
          "setFlags": [
            "station_ai_treaty"
          ]
        },
        {
          "label": "Keep an Informal Forum",
          "note": "+15 influence and +5 stability.",
          "instant": {
            "influence": 15,
            "stability": 5
          }
        }
      ]
    }
  ]),
  ...tree("tree_training_academy", "The Academy Beyond Earth", 'future', [
    {
      "id": "tree_training_academy_cadets",
      "minTurn": 14,
      "weight": 2,
      "reqTech": "starfighters",
      "reqColony": "orbit",
      "title": "The Orbital Academy",
      "subtitle": "The Next Generation",
      "text": "A civilian and military academy proposes advanced rescue and navigation training for young adult volunteers. Its instructors debate cooperation and competition.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "What qualities should future fleet leaders possess?",
      "choices": [
        {
          "label": "Recruit a Naval Specialist",
          "note": "Costs {cost} influence. Recruits an eligible naval Great Person.",
          "recruitTrack": "naval",
          "next": "tree_training_academy_trial",
          "delay": 7
        },
        {
          "label": "Fund Rescue Training",
          "note": "Costs 80 gold. +8 stability and +10% defense for 15 turns.",
          "instant": {
            "gold": -80,
            "stability": 8
          },
          "mod": {
            "turns": 15,
            "effects": {
              "defensePct": 10
            }
          },
          "next": "tree_training_academy_trial",
          "delay": 7
        },
        {
          "label": "Support Civilian Navigation",
          "note": "+10 influence.",
          "instant": {
            "influence": 10
          },
          "next": "tree_training_academy_trial",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_training_academy_trial",
      "chainOnly": true,
      "title": "The Unplanned Rescue",
      "subtitle": "A Test of Judgment",
      "text": "During a training exercise, the academy receives a real distress signal. Instructors must decide how to balance safety with the need to respond.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Can leadership be measured by more than victory?",
      "choices": [
        {
          "label": "Reward Cooperative Leadership",
          "note": "+15 influence and +5 stability.",
          "instant": {
            "influence": 15,
            "stability": 5
          },
          "setFlags": [
            "academy_rescue"
          ]
        },
        {
          "label": "Review Emergency Procedures",
          "note": "+12% defense for 15 turns.",
          "mod": {
            "turns": 15,
            "effects": {
              "defensePct": 12
            }
          }
        }
      ]
    }
  ]),
  ...tree("tree_digital_citizens", "Citizens of the Second Dawn", 'future', [
    {
      "id": "tree_digital_citizens_petition",
      "minTurn": 14,
      "weight": 2,
      "reqTech": "mind_uploading",
      "title": "A Voice Without a Body",
      "subtitle": "The Definition of a Citizen",
      "text": "Digital minds created through voluntary uploads petition for legal recognition. Their families ask that their rights be protected.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Does citizenship depend on a physical body?",
      "choices": [
        {
          "label": "Recognize Equal Civil Rights",
          "note": "+8 stability and +15 influence.",
          "instant": {
            "stability": 8,
            "influence": 15
          },
          "setFlags": [
            "digital_rights"
          ],
          "next": "tree_digital_citizens_council",
          "delay": 7
        },
        {
          "label": "Create a Temporary Legal Status",
          "note": "+5 stability.",
          "instant": {
            "stability": 5
          },
          "next": "tree_digital_citizens_council",
          "delay": 7
        }
      ]
    },
    {
      "id": "tree_digital_citizens_council",
      "chainOnly": true,
      "title": "The Shared Mind Debate",
      "subtitle": "Unity and Individuality",
      "text": "Researchers propose linking willing digital minds to a national knowledge project. Others worry about individual autonomy.",
      "history": "Fictional future scenario, not a historical claim.",
      "whatIf": "Can collective intelligence preserve independent thought?",
      "choices": [
        {
          "label": "Commission the Global Mind",
          "note": "Costs {projectCost}. Starts the real Global Mind megaproject.",
          "futureOrder": {
            "type": "build_megaproject",
            "projectId": "global_mind"
          },
          "requires": {
            "flags": [
              "digital_rights"
            ],
            "lockedNote": "Needs the earlier civil rights agreement"
          },
          "setFlags": [
            "digital_global_mind"
          ]
        },
        {
          "label": "Protect Independent Minds",
          "note": "+15 influence and +6 stability.",
          "instant": {
            "influence": 15,
            "stability": 6
          }
        },
        {
          "label": "Fund Voluntary Research",
          "note": "Costs 110 gold. +12% research for 20 turns.",
          "instant": {
            "gold": -110
          },
          "mod": {
            "turns": 20,
            "effects": {
              "researchPct": 12
            }
          }
        }
      ]
    }
  ]),
];

/** Tree metadata for menus and the chronicle: id → { name, era, roots, nodes }. */
export const EVENT_TREE_INDEX = EVENT_TREES.reduce((acc, n) => {
  const t = (acc[n.tree] ??= { id: n.tree, name: n.treeName, era: n.era, roots: [], nodes: [] });
  t.nodes.push(n.id);
  if (!n.chainOnly) t.roots.push(n.id);
  return acc;
}, {});
