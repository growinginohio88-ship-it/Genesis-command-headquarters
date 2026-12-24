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
      text: 'Your herds have grown. Elders want horse-drawn ploughs and carts; the young warriors want something faster to ride into battle.',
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
        { label: 'Establish a Feudal Monarchy', note: 'Costs {cost} influence. Adopts Feudal Monarchy if its normal requirements are met.', government: 'feudal_monarchy', setFlags: ['charter_monarchy'], next: 'tree_charter_settlement', delay: 6 },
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
          "note": "Costs 150 gold. Teaches us Containment Fields, if we know enough to follow it.",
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
          "note": "Costs 150 gold. Teaches us the technology, if we know enough to follow it.",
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

  // EV-03: historical variety pack — contextual scenarios inspired by documented history.
  ...tree("tree_h_obsidian", "The Black Glass Road", "ancient", [
    {"id":"tree_h_obsidian_start","minTurn":10,"weight":2,"reqTech":"mining","aiLocal":true,"title":"A Trader of Black Glass","subtitle":"The Black Glass Road","text":"A traveler brings blades of beautiful volcanic glass. Your craftsmen want to learn how to use it.","history":"Obsidian from volcanic sources was exchanged over long distances in prehistoric communities.","whatIf":"Will rare materials become a source of wealth or a privilege of the elite?","choices":[{"label":"Welcome Traveling Traders","instant":{},"note":"+15% trade for 14 turns.","mod":{"turns":14,"effects":{"tradePct":15}},"next":"tree_h_obsidian_special","delay":5},{"label":"Purchase Samples","instant":{"gold":-25,"influence":12},"note":"-25 gold, +12 influence.","next":"tree_h_obsidian_outcome","delay":5},{"label":"Keep Local Traditions","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_obsidian_outcome","delay":5}]},
    {"id":"tree_h_obsidian_outcome","chainOnly":true,"aiLocal":true,"title":"The Workshop Dispute","subtitle":"The Black Glass Road","text":"Craftsmen want access to the imported material; traders prefer to keep the supply scarce.","history":"Obsidian from volcanic sources was exchanged over long distances in prehistoric communities.","whatIf":"How will your realm respond?","choices":[{"label":"Recruit a Master Craftsman","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person."},{"label":"Share Craft Knowledge","instant":{},"note":"+10% research for 12 turns.","mod":{"turns":12,"effects":{"researchPct":10}}},{"label":"Protect Local Markets","instant":{"stability":4},"note":"+4 stability."}]},
    {"id":"tree_h_obsidian_special","chainOnly":true,"aiLocal":true,"title":"The Road Becomes a Market","subtitle":"The Black Glass Road","text":"Travelers return regularly, bringing tools and knowledge. Your settlements could become a meeting place for distant peoples.","history":"Obsidian from volcanic sources was exchanged over long distances in prehistoric communities.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Guarantee Safe Passage","note":"+12% trade for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"tradePct":12}},"setFlags":["ancient_trade_tradition"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_river", "The River That Failed", "ancient", [
    {"id":"tree_h_river_start","minTurn":10,"weight":2,"reqTech":"pottery","aiLocal":true,"title":"The Missing Flood","subtitle":"The River That Failed","text":"The harvest is threatened when the expected rains fail. Villages ask the council for help.","history":"Early farming communities depended on seasonal rainfall, rivers and stored food.","whatIf":"Can a realm build resilience before famine strikes?","choices":[{"label":"Release Food Stores","instant":{"food":-35,"stability":8},"note":"-35 food, +8 stability.","next":"tree_h_river_outcome","delay":5},{"label":"Organize Water Crews","instant":{"gold":-30},"note":"-30 gold; +12% food for 12 turns.","mod":{"turns":12,"effects":{"foodPct":12}},"next":"tree_h_river_outcome","delay":5},{"label":"Ration the Court First","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_river_outcome","delay":5}]},
    {"id":"tree_h_river_outcome","chainOnly":true,"aiLocal":true,"title":"A Better Harvest","subtitle":"The River That Failed","text":"Farmers propose storing grain and sharing knowledge before the next lean season.","history":"Early farming communities depended on seasonal rainfall, rivers and stored food.","whatIf":"How will your realm respond?","choices":[{"label":"Sponsor Water Management","instant":{"gold":-35},"note":"-35 gold; +12% food, +8% research for 15 turns.","mod":{"turns":15,"effects":{"foodPct":12,"researchPct":8}}},{"label":"Fund Communal Granaries","instant":{"gold":-20},"note":"-20 gold; +10% food for 15 turns.","mod":{"turns":15,"effects":{"foodPct":10}}},{"label":"Organize Village Water Councils","instant":{"stability":4},"note":"+4 stability. "}]},
  ]),
  ...tree("tree_h_festival", "The First Great Festival", "ancient", [
    {"id":"tree_h_festival_start","minTurn":10,"weight":2,"reqTech":"mysticism","aiLocal":true,"title":"A Gathering of Clans","subtitle":"The First Great Festival","text":"Nearby families propose a seasonal gathering of storytelling, games and trade.","history":"Prehistoric gathering places and ritual monuments suggest that communities assembled for ceremonies and exchange.","whatIf":"Can celebration unite a divided people?","choices":[{"label":"Host the Gathering","instant":{"food":-25,"influence":15,"stability":5},"note":"-25 food, +15 influence, +5 stability.","next":"tree_h_festival_outcome","delay":5},{"label":"Open a Festival Market","instant":{},"note":"+12% trade for 10 turns.","mod":{"turns":10,"effects":{"tradePct":12}},"next":"tree_h_festival_outcome","delay":5},{"label":"Keep It Small","instant":{"stability":3},"note":"+3 stability.","next":"tree_h_festival_outcome","delay":5}]},
    {"id":"tree_h_festival_outcome","chainOnly":true,"aiLocal":true,"title":"The Champion's Gift","subtitle":"The First Great Festival","text":"The gathering honors talented performers and competitors. Elders debate how to reward them.","history":"Prehistoric gathering places and ritual monuments suggest that communities assembled for ceremonies and exchange.","whatIf":"How will your realm respond?","choices":[{"label":"Invite a Promising Leader","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person."},{"label":"Award Gifts to the Clans","instant":{"gold":-20,"stability":7},"note":"-20 gold, +7 stability."},{"label":"Honor All Participants","instant":{"influence":10},"note":"+10 influence."}]},
  ]),
  ...tree("tree_h_seal", "The Seal of the Storehouse", "ancient", [
    {"id":"tree_h_seal_start","minTurn":10,"weight":2,"reqTech":"pottery","aiLocal":true,"title":"A Mark of Trust","subtitle":"The Seal of the Storehouse","text":"Merchants propose using distinctive seals to authenticate stored goods and agreements.","history":"Early Mesopotamian seals marked ownership and identity on goods and records.","whatIf":"Can trusted records reduce disputes?","choices":[{"label":"Adopt Merchant Seals","instant":{"gold":-20},"note":"-20 gold; +10% trade for 14 turns.","mod":{"turns":14,"effects":{"tradePct":10}},"next":"tree_h_seal_outcome","delay":5},{"label":"Allow Each Village Its Own Mark","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_seal_outcome","delay":5},{"label":"Keep the Old System","instant":{"stability":3},"note":"+3 stability.","next":"tree_h_seal_outcome","delay":5}]},
    {"id":"tree_h_seal_outcome","chainOnly":true,"aiLocal":true,"title":"A Disputed Delivery","subtitle":"The Seal of the Storehouse","text":"Two traders claim the same shipment. The council must decide whose record is trustworthy.","history":"Early Mesopotamian seals marked ownership and identity on goods and records.","whatIf":"How will your realm respond?","choices":[{"label":"Train Record Keepers","instant":{"gold":-25},"note":"-25 gold; +12% research for 15 turns.","mod":{"turns":15,"effects":{"researchPct":12}}},{"label":"Hear Both Sides","instant":{"stability":6,"influence":6},"note":"+6 stability, +6 influence."}]},
  ]),
  ...tree("tree_h_stonecircle", "The Circle of Seasons", "ancient", [
    {"id":"tree_h_stonecircle_start","minTurn":10,"weight":2,"reqTech":"masonry","aiLocal":true,"title":"The Stones and the Sun","subtitle":"The Circle of Seasons","text":"Builders propose a stone circle that may help mark the changing seasons.","history":"Many prehistoric monuments were built with alignments related to the Sun and seasonal cycles; their purposes varied.","whatIf":"Will shared observation improve life in your settlements?","choices":[{"label":"Sponsor Seasonal Observers","instant":{"stone":-15},"note":"-15 stone; +12% research for 15 turns.","mod":{"turns":15,"effects":{"researchPct":12}},"next":"tree_h_stonecircle_outcome","delay":5},{"label":"Make It a Gathering Place","instant":{"influence":12},"note":"+12 influence.","next":"tree_h_stonecircle_outcome","delay":5},{"label":"Save the Stone","instant":{"stability":3},"note":"+3 stability.","next":"tree_h_stonecircle_outcome","delay":5}]},
    {"id":"tree_h_stonecircle_outcome","chainOnly":true,"aiLocal":true,"title":"The Calendar Keepers","subtitle":"The Circle of Seasons","text":"Farmers ask the observers to share their records before planting.","history":"Many prehistoric monuments were built with alignments related to the Sun and seasonal cycles; their purposes varied.","whatIf":"How will your realm respond?","choices":[{"label":"Publish the Seasonal Signs","instant":{},"note":"+12% food for 15 turns.","mod":{"turns":15,"effects":{"foodPct":12}}},{"label":"Invite a Scholar","recruitTrack":"scholar","note":"Costs {cost} influence. Recruits an eligible scholar Great Person."},{"label":"Keep Local Calendars","instant":{"stability":4},"note":"+4 stability."}]},
  ]),
  ...tree("tree_h_tin", "The Price of Tin", "bronze", [
    {"id":"tree_h_tin_start","minTurn":10,"weight":2,"reqTech":"currency","aiLocal":true,"title":"A Cargo Worth a Kingdom","subtitle":"The Price of Tin","text":"Merchants offer a valuable shipment of metal. They demand a share of your future trade.","history":"The Late Bronze Age Uluburun shipwreck carried copper, tin and goods from distant trade networks.","whatIf":"Should bronze production depend on a single supplier?","choices":[{"label":"Diversify Suppliers","instant":{"gold":-35},"note":"-35 gold; +15% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":15}},"next":"tree_h_tin_outcome","delay":5},{"label":"Buy a Large Shipment","instant":{"gold":-50},"note":"-50 gold; +10% attack for 12 turns.","mod":{"turns":12,"effects":{"attackPct":10}},"next":"tree_h_tin_special","delay":5},{"label":"Conserve Existing Metal","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_tin_outcome","delay":5}]},
    {"id":"tree_h_tin_outcome","chainOnly":true,"aiLocal":true,"title":"The Missing Shipment","subtitle":"The Price of Tin","text":"The next delivery is delayed. Craftsmen must choose between recycling and seeking new suppliers.","history":"The Late Bronze Age Uluburun shipwreck carried copper, tin and goods from distant trade networks.","whatIf":"How will your realm respond?","choices":[{"label":"Recycle Old Tools","instant":{},"note":"+10% gold for 14 turns.","mod":{"turns":14,"effects":{"goldPct":10}}},{"label":"Finance New Trade Routes","instant":{"gold":-35},"note":"-35 gold; +15% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":15}}},{"label":"Use the Old Trade Roads","note":"Requires an earlier tradition. +16% trade for 18 turns.","requires":{"flags":["ancient_trade_tradition"],"lockedNote":"Needs the earlier era's tradition"},"mod":{"turns":18,"effects":{"tradePct":16}}}]},
    {"id":"tree_h_tin_special","chainOnly":true,"aiLocal":true,"title":"The Smiths' Monopoly","subtitle":"The Price of Tin","text":"The court's large order has concentrated metal supplies in a few workshops. Independent craftsmen ask for access.","history":"The Late Bronze Age Uluburun shipwreck carried copper, tin and goods from distant trade networks.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Open the Metal Market","note":"+12% trade for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"tradePct":12}},"setFlags":["bronze_open_metals"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_puntexpedition", "The Land of Wonders", "bronze", [
    {"id":"tree_h_puntexpedition_start","minTurn":10,"weight":2,"reqTech":"sailing","aiLocal":true,"title":"The Perfumed Shore","subtitle":"The Land of Wonders","text":"Captains report a distant coast offering rare aromatic goods and unfamiliar crafts.","history":"Egyptian expeditions to Punt brought valuable goods, including incense and exotic materials.","whatIf":"Will the voyage serve merchants, scholars or the court?","choices":[{"label":"Fund a Trading Expedition","instant":{"gold":-45},"note":"-45 gold; +16% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":16}},"next":"tree_h_puntexpedition_outcome","delay":5},{"label":"Send a Survey Team","instant":{"gold":-30},"note":"-30 gold; +12% research for 15 turns.","mod":{"turns":15,"effects":{"researchPct":12}},"next":"tree_h_puntexpedition_outcome","delay":5},{"label":"Trade Through Intermediaries","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_puntexpedition_outcome","delay":5}]},
    {"id":"tree_h_puntexpedition_outcome","chainOnly":true,"aiLocal":true,"title":"A Garden of Foreign Trees","subtitle":"The Land of Wonders","text":"The returning traders bring plants and samples. Gardeners debate how to preserve them.","history":"Egyptian expeditions to Punt brought valuable goods, including incense and exotic materials.","whatIf":"How will your realm respond?","choices":[{"label":"Establish Trial Gardens","instant":{"gold":-25},"note":"-25 gold; +12% food for 16 turns.","mod":{"turns":16,"effects":{"foodPct":12}}},{"label":"Exchange Gifts with Traders","instant":{"influence":15,"stability":3},"note":"+15 influence, +3 stability."}]},
  ]),
  ...tree("tree_h_ash", "The Day the Sky Darkened", "bronze", [
    {"id":"tree_h_ash_start","minTurn":10,"weight":2,"reqTech":"construction","aiLocal":true,"title":"A Sky Full of Ash","subtitle":"The Day the Sky Darkened","text":"Travelers report a powerful eruption. Food and shipping disruptions threaten your towns.","history":"The Bronze Age eruption of Thera devastated nearby settlements and affected the Aegean region.","whatIf":"How should a wealthy realm respond to disaster beyond its borders?","choices":[{"label":"Send Emergency Food","instant":{"food":-45,"influence":18,"stability":4},"note":"-45 food, +18 influence, +4 stability.","next":"tree_h_ash_outcome","delay":5},{"label":"Protect Essential Routes","instant":{"gold":-30},"note":"-30 gold; +10% trade for 12 turns.","mod":{"turns":12,"effects":{"tradePct":10}},"next":"tree_h_ash_outcome","delay":5},{"label":"Secure Local Stores","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_ash_outcome","delay":5}]},
    {"id":"tree_h_ash_outcome","chainOnly":true,"aiLocal":true,"title":"Rebuilding the Harbors","subtitle":"The Day the Sky Darkened","text":"Merchants ask for safer warehouses and new routes.","history":"The Bronze Age eruption of Thera devastated nearby settlements and affected the Aegean region.","whatIf":"How will your realm respond?","choices":[{"label":"Support Reconstruction","instant":{"gold":-45},"note":"-45 gold; +15% trade for 15 turns.","mod":{"turns":15,"effects":{"tradePct":15}}},{"label":"Allow Local Recovery","instant":{"stability":5},"note":"+5 stability."}]},
  ]),
  ...tree("tree_h_chariotgames", "The Chariot Games", "bronze", [
    {"id":"tree_h_chariotgames_start","minTurn":10,"weight":2,"reqTech":"chariotry","aiLocal":true,"title":"A Royal Tournament","subtitle":"The Chariot Games","text":"Noble families propose a public chariot competition. Some insist the prizes should be reserved for their own houses.","history":"Chariots held military, ceremonial and sporting significance in Bronze Age societies.","whatIf":"Can an open contest reveal hidden talent?","choices":[{"label":"Open the Competition","instant":{"gold":-30,"influence":14,"stability":5},"note":"-30 gold, +14 influence, +5 stability.","next":"tree_h_chariotgames_outcome","delay":5},{"label":"Sponsor Military Exhibitions","instant":{},"note":"+10% attack for 12 turns.","mod":{"turns":12,"effects":{"attackPct":10}},"next":"tree_h_chariotgames_outcome","delay":5},{"label":"Keep a Modest Ceremony","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_chariotgames_outcome","delay":5}]},
    {"id":"tree_h_chariotgames_outcome","chainOnly":true,"aiLocal":true,"title":"An Unexpected Champion","subtitle":"The Chariot Games","text":"A talented outsider wins admiration from the crowd.","history":"Chariots held military, ceremonial and sporting significance in Bronze Age societies.","whatIf":"How will your realm respond?","choices":[{"label":"Recruit a Military Candidate","recruitTrack":"military","note":"Costs {cost} influence. Recruits an eligible military Great Person."},{"label":"Reward the Champion","instant":{"gold":-20,"influence":12},"note":"-20 gold, +12 influence."},{"label":"Honor Every Team","instant":{"stability":5},"note":"+5 stability."}]},
  ]),
  ...tree("tree_h_lawtablet", "The Tablet of Justice", "bronze", [
    {"id":"tree_h_lawtablet_start","minTurn":10,"weight":2,"reqTech":"currency","aiLocal":true,"title":"Justice in the Marketplace","subtitle":"The Tablet of Justice","text":"Merchants and farmers demand consistent rules for debts and contracts.","history":"Ancient Near Eastern law collections recorded judgments, property rules and penalties.","whatIf":"Should judgment depend on status or a written rule?","choices":[{"label":"Commission a Code of Laws","grantTech":"code_of_laws","instant":{"gold":-45},"note":"Costs 45 gold. Teaches us Code of Laws, if we know enough to follow it.","next":"tree_h_lawtablet_outcome","delay":5},{"label":"Train Market Judges","instant":{"gold":-25},"note":"-25 gold; +10% trade for 15 turns.","mod":{"turns":15,"effects":{"tradePct":10}},"next":"tree_h_lawtablet_outcome","delay":5},{"label":"Let Local Elders Decide","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_lawtablet_outcome","delay":5}]},
    {"id":"tree_h_lawtablet_outcome","chainOnly":true,"aiLocal":true,"title":"The First Appeal","subtitle":"The Tablet of Justice","text":"A disputed contract tests the new system.","history":"Ancient Near Eastern law collections recorded judgments, property rules and penalties.","whatIf":"How will your realm respond?","choices":[{"label":"Hear the Petition Publicly","instant":{"influence":12,"stability":5},"note":"+12 influence, +5 stability."},{"label":"Improve Administrative Records","instant":{},"note":"+10% research for 14 turns.","mod":{"turns":14,"effects":{"researchPct":10}}}]},
  ]),
  ...tree("tree_h_games", "The Sacred Games", "iron", [
    {"id":"tree_h_games_start","minTurn":10,"weight":2,"reqTech":"statecraft","aiLocal":true,"title":"A Truce for the Games","subtitle":"The Sacred Games","text":"Athletes ask for safe passage to a great tournament. Merchants expect large crowds.","history":"Ancient Greek athletic festivals brought competitors and spectators together from many communities.","whatIf":"Can competition create goodwill without war?","choices":[{"label":"Fund the Festival","instant":{"gold":-40,"influence":18,"stability":5},"note":"-40 gold, +18 influence, +5 stability.","next":"tree_h_games_special","delay":5},{"label":"Open a Market Fair","instant":{},"note":"+15% trade for 15 turns.","mod":{"turns":15,"effects":{"tradePct":15}},"next":"tree_h_games_outcome","delay":5},{"label":"Send a Small Delegation","instant":{"influence":8},"note":"+8 influence.","next":"tree_h_games_outcome","delay":5}]},
    {"id":"tree_h_games_outcome","chainOnly":true,"aiLocal":true,"title":"The Victor's Crown","subtitle":"The Sacred Games","text":"The winner becomes a public figure and asks to serve the realm.","history":"Ancient Greek athletic festivals brought competitors and spectators together from many communities.","whatIf":"How will your realm respond?","choices":[{"label":"Invite a Military Candidate","recruitTrack":"military","note":"Costs {cost} influence. Recruits an eligible military Great Person."},{"label":"Honor the Victor Publicly","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
    {"id":"tree_h_games_special","chainOnly":true,"aiLocal":true,"title":"A Festival of Nations","subtitle":"The Sacred Games","text":"The games attract visitors from distant communities. Organizers propose making them a recurring tradition.","history":"Ancient Greek athletic festivals brought competitors and spectators together from many communities.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Establish a Games Tradition","note":"+10% trade for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"tradePct":10}},"setFlags":["international_games_tradition"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_royalroad", "The Royal Road", "iron", [
    {"id":"tree_h_royalroad_start","minTurn":10,"weight":2,"reqTech":"engineering","aiLocal":true,"title":"Messages Across the Realm","subtitle":"The Royal Road","text":"Officials complain that news takes too long to reach the capital.","history":"The Achaemenid Persian Empire maintained major roads and courier routes to connect distant regions.","whatIf":"Will roads serve administration or private trade?","choices":[{"label":"Fund Courier Stations","instant":{"gold":-50},"note":"-50 gold; +10% gold, +8% research for 18 turns.","mod":{"turns":18,"effects":{"goldPct":10,"researchPct":8}},"next":"tree_h_royalroad_outcome","delay":5},{"label":"Prioritize Merchant Roads","instant":{"gold":-35},"note":"-35 gold; +15% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":15}},"next":"tree_h_royalroad_outcome","delay":5},{"label":"Keep Local Messengers","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_royalroad_outcome","delay":5}]},
    {"id":"tree_h_royalroad_outcome","chainOnly":true,"aiLocal":true,"title":"The Frontier Dispatch","subtitle":"The Royal Road","text":"A distant official sends a warning that reaches court sooner than expected.","history":"The Achaemenid Persian Empire maintained major roads and courier routes to connect distant regions.","whatIf":"How will your realm respond?","choices":[{"label":"Connect the Open Metal Markets","note":"Requires an earlier tradition. +15% trade for 18 turns.","requires":{"flags":["bronze_open_metals"],"lockedNote":"Needs the earlier era's tradition"},"mod":{"turns":18,"effects":{"tradePct":15}}},{"label":"Reward the Couriers","instant":{"gold":-20,"influence":14},"note":"-20 gold, +14 influence."},{"label":"Expand Civil Communications","instant":{},"note":"+10% trade for 15 turns.","mod":{"turns":15,"effects":{"tradePct":10}}}]},
  ]),
  ...tree("tree_h_elephants", "The General's Strange Allies", "iron", [
    {"id":"tree_h_elephants_start","minTurn":10,"weight":2,"reqTech":"cavalry_tactics","aiLocal":true,"title":"The Elephant Envoys","subtitle":"The General's Strange Allies","text":"Foreign handlers demonstrate the strength and limitations of trained elephants.","history":"War elephants were used by armies in South Asia and the Mediterranean, notably by Hellenistic kingdoms.","whatIf":"Should your army imitate unfamiliar methods?","choices":[{"label":"Study Foreign Formations","instant":{"gold":-35},"note":"-35 gold; +12% defense for 15 turns.","mod":{"turns":15,"effects":{"defensePct":12}},"next":"tree_h_elephants_outcome","delay":5},{"label":"Recruit a Military Specialist","recruitTrack":"military","note":"Costs {cost} influence. Recruits an eligible military Great Person.","next":"tree_h_elephants_outcome","delay":5},{"label":"Favor Familiar Units","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_elephants_outcome","delay":5}]},
    {"id":"tree_h_elephants_outcome","chainOnly":true,"aiLocal":true,"title":"The Difficult Maneuver","subtitle":"The General's Strange Allies","text":"Officers argue about the value of large, expensive formations.","history":"War elephants were used by armies in South Asia and the Mediterranean, notably by Hellenistic kingdoms.","whatIf":"How will your realm respond?","choices":[{"label":"Emphasize Flexible Tactics","instant":{},"note":"+10% attack, +8% defense for 15 turns.","mod":{"turns":15,"effects":{"attackPct":10,"defensePct":8}}},{"label":"Limit Costly Experiments","instant":{"influence":10},"note":"+10 influence."}]},
  ]),
  ...tree("tree_h_edicts", "The Edicts of Mercy", "iron", [
    {"id":"tree_h_edicts_start","minTurn":10,"weight":2,"reqTech":"philosophy","aiLocal":true,"title":"A Ruler's Reckoning","subtitle":"The Edicts of Mercy","text":"Philosophers ask the court to prioritize public welfare and restraint.","history":"Ashoka's inscriptions expressed moral duties and concern for welfare after his conquest of Kalinga.","whatIf":"Can an empire earn loyalty through more than conquest?","choices":[{"label":"Proclaim a Welfare Program","instant":{"gold":-45,"stability":9,"influence":12},"note":"-45 gold, +9 stability, +12 influence.","next":"tree_h_edicts_outcome","delay":5},{"label":"Support Public Learning","instant":{},"note":"+12% research for 16 turns.","mod":{"turns":16,"effects":{"researchPct":12}},"next":"tree_h_edicts_outcome","delay":5},{"label":"Keep Existing Customs","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_edicts_outcome","delay":5}]},
    {"id":"tree_h_edicts_outcome","chainOnly":true,"aiLocal":true,"title":"Words on Stone","subtitle":"The Edicts of Mercy","text":"Officials suggest recording the ruler's principles where ordinary people can read them.","history":"Ashoka's inscriptions expressed moral duties and concern for welfare after his conquest of Kalinga.","whatIf":"How will your realm respond?","choices":[{"label":"Publish the Principles","instant":{"stone":-20,"influence":15},"note":"-20 stone, +15 influence."},{"label":"Let Communities Debate","instant":{"stability":6},"note":"+6 stability."}]},
  ]),
  ...tree("tree_h_library", "The Library of the World", "iron", [
    {"id":"tree_h_library_start","minTurn":10,"weight":2,"reqTech":"philosophy","aiLocal":true,"title":"A Collector of Books","subtitle":"The Library of the World","text":"Scholars offer to collect knowledge from across the known world.","history":"Hellenistic centers of learning, including Alexandria, assembled texts and supported scholarship.","whatIf":"Should learning be a royal privilege or a public investment?","choices":[{"label":"Recruit a Scholar","recruitTrack":"scholar","note":"Costs {cost} influence. Recruits an eligible scholar Great Person.","next":"tree_h_library_outcome","delay":5},{"label":"Buy and Copy Manuscripts","instant":{"gold":-45},"note":"-45 gold; +15% research for 18 turns.","mod":{"turns":18,"effects":{"researchPct":15}},"next":"tree_h_library_outcome","delay":5},{"label":"Support Local Schools","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_library_outcome","delay":5}]},
    {"id":"tree_h_library_outcome","chainOnly":true,"aiLocal":true,"title":"The Rival Schools","subtitle":"The Library of the World","text":"Two groups of scholars disagree over how to study the natural world.","history":"Hellenistic centers of learning, including Alexandria, assembled texts and supported scholarship.","whatIf":"How will your realm respond?","choices":[{"label":"Encourage Open Debate","instant":{},"note":"+12% research for 16 turns.","mod":{"turns":16,"effects":{"researchPct":12}}},{"label":"Give Both Schools a Voice","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
  ]),
  ...tree("tree_h_goldpilgrim", "The Golden Pilgrimage", "medieval", [
    {"id":"tree_h_goldpilgrim_start","minTurn":10,"weight":2,"reqTech":"banking","aiLocal":true,"title":"The Road of Gifts","subtitle":"The Golden Pilgrimage","text":"A wealthy delegation requests permission to cross your lands and trade with your cities.","history":"Mansa Musa's pilgrimage of 1324–25 publicized the wealth of medieval Mali.","whatIf":"Can prestige become lasting prosperity?","choices":[{"label":"Welcome the Delegation","instant":{"gold":-40,"influence":20},"note":"-40 gold, +20 influence.","next":"tree_h_goldpilgrim_special","delay":5},{"label":"Arrange a Merchant Fair","instant":{},"note":"+16% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":16}},"next":"tree_h_goldpilgrim_outcome","delay":5},{"label":"Offer Simple Hospitality","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_goldpilgrim_outcome","delay":5}]},
    {"id":"tree_h_goldpilgrim_outcome","chainOnly":true,"aiLocal":true,"title":"The Price of Generosity","subtitle":"The Golden Pilgrimage","text":"Merchants report that sudden spending has disturbed local prices.","history":"Mansa Musa's pilgrimage of 1324–25 publicized the wealth of medieval Mali.","whatIf":"How will your realm respond?","choices":[{"label":"Encourage Diverse Trade","instant":{},"note":"+12% trade for 15 turns.","mod":{"turns":15,"effects":{"tradePct":12}}},{"label":"Support Local Households","instant":{"gold":-35,"stability":8},"note":"-35 gold, +8 stability."}]},
    {"id":"tree_h_goldpilgrim_special","chainOnly":true,"aiLocal":true,"title":"A City of Scholars","subtitle":"The Golden Pilgrimage","text":"Visitors praise your hospitality. Scholars ask to stay and exchange manuscripts.","history":"Mansa Musa's pilgrimage of 1324–25 publicized the wealth of medieval Mali.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Welcome the Visiting Teachers","note":"+12% research for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"researchPct":12}},"setFlags":["medieval_learning_exchange"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_sea_league", "The League of Ports", "medieval", [
    {"id":"tree_h_sea_league_start","minTurn":10,"weight":2,"reqTech":"shipbuilding","aiLocal":true,"title":"The Merchant League","subtitle":"The League of Ports","text":"Port merchants propose coordinated trade rules to protect their routes.","history":"The Hanseatic League linked trading towns around northern European seas.","whatIf":"Can independent cities cooperate without surrendering authority?","choices":[{"label":"Accept Common Trade Rules","instant":{"gold":-30},"note":"-30 gold; +16% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":16}},"next":"tree_h_sea_league_outcome","delay":5},{"label":"Sponsor Independent Merchants","instant":{},"note":"+12% gold for 14 turns.","mod":{"turns":14,"effects":{"goldPct":12}},"next":"tree_h_sea_league_outcome","delay":5},{"label":"Keep Current Rules","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_sea_league_outcome","delay":5}]},
    {"id":"tree_h_sea_league_outcome","chainOnly":true,"aiLocal":true,"title":"The Merchant Arbitration","subtitle":"The League of Ports","text":"Two members argue over access to warehouses and docks.","history":"The Hanseatic League linked trading towns around northern European seas.","whatIf":"How will your realm respond?","choices":[{"label":"Invite a Civil Mediator","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person."},{"label":"Offer Fair Arbitration","instant":{"influence":12,"stability":5},"note":"+12 influence, +5 stability."}]},
  ]),
  ...tree("tree_h_tournament", "The Knight's Tournament", "medieval", [
    {"id":"tree_h_tournament_start","minTurn":10,"weight":2,"reqTech":"chivalry","aiLocal":true,"title":"A Challenge of Champions","subtitle":"The Knight's Tournament","text":"Noble warriors gather for a tournament; experienced captains watch for promising commanders.","history":"Medieval tournaments evolved from military exercises into prestigious competitive spectacles.","whatIf":"Should martial prestige be open to more than noble families?","choices":[{"label":"Recruit a Military Candidate","recruitTrack":"military","note":"Costs {cost} influence. Recruits an eligible military Great Person.","next":"tree_h_tournament_outcome","delay":5},{"label":"Host an Open Tournament","instant":{"gold":-45,"influence":15},"note":"-45 gold, +15 influence.","next":"tree_h_tournament_outcome","delay":5},{"label":"Hold a Small Exhibition","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_tournament_outcome","delay":5}]},
    {"id":"tree_h_tournament_outcome","chainOnly":true,"aiLocal":true,"title":"The Champion's Petition","subtitle":"The Knight's Tournament","text":"A popular competitor asks the court for recognition.","history":"Medieval tournaments evolved from military exercises into prestigious competitive spectacles.","whatIf":"How will your realm respond?","choices":[{"label":"Honor Service Rather Than Birth","instant":{"influence":15,"stability":4},"note":"+15 influence, +4 stability."},{"label":"Support Training Grounds","instant":{"gold":-30},"note":"-30 gold; +12% defense for 14 turns.","mod":{"turns":14,"effects":{"defensePct":12}}}]},
  ]),
  ...tree("tree_h_wintercouncil", "The Winter Assembly", "medieval", [
    {"id":"tree_h_wintercouncil_start","minTurn":10,"weight":2,"reqTech":"feudalism","aiLocal":true,"title":"The Gathering of Freeholders","subtitle":"The Winter Assembly","text":"Landholders and village delegates request a meeting to settle disagreements before winter.","history":"Iceland's Althing is an example of a medieval assembly that gathered to make laws and settle disputes.","whatIf":"Can debate prevent a costly feud?","choices":[{"label":"Hear the Delegates","instant":{"influence":12,"stability":6},"note":"+12 influence, +6 stability.","next":"tree_h_wintercouncil_outcome","delay":5},{"label":"Pay for Mediation","instant":{"gold":-25,"stability":8},"note":"-25 gold, +8 stability.","next":"tree_h_wintercouncil_outcome","delay":5},{"label":"Improve Written Judgments","instant":{},"note":"+10% research for 12 turns.","mod":{"turns":12,"effects":{"researchPct":10}},"next":"tree_h_wintercouncil_outcome","delay":5}]},
    {"id":"tree_h_wintercouncil_outcome","chainOnly":true,"aiLocal":true,"title":"The Unpopular Judgment","subtitle":"The Winter Assembly","text":"A powerful family rejects the assembly's decision.","history":"Iceland's Althing is an example of a medieval assembly that gathered to make laws and settle disputes.","whatIf":"How will your realm respond?","choices":[{"label":"Uphold the Judgment","instant":{"stability":5,"influence":8},"note":"+5 stability, +8 influence."},{"label":"Arrange a Compromise","instant":{"gold":-20,"stability":7},"note":"-20 gold, +7 stability."}]},
  ]),
  ...tree("tree_h_silkroad", "The Caravan of Wonders", "medieval", [
    {"id":"tree_h_silkroad_start","minTurn":10,"weight":2,"reqTech":"guilds","aiLocal":true,"title":"A Caravan Arrives","subtitle":"The Caravan of Wonders","text":"Travelers bring unfamiliar fabrics, stories and mathematical techniques.","history":"Medieval Eurasian caravan routes carried goods, religious ideas and technologies between societies.","whatIf":"Which knowledge should your court support?","choices":[{"label":"Open Caravan Markets","instant":{},"note":"+15% trade for 18 turns.","mod":{"turns":18,"effects":{"tradePct":15}},"next":"tree_h_silkroad_outcome","delay":5},{"label":"Invite a Scholar","recruitTrack":"scholar","note":"Costs {cost} influence. Recruits an eligible scholar Great Person.","next":"tree_h_silkroad_outcome","delay":5},{"label":"Buy Gifts for Diplomats","instant":{"gold":-30,"influence":15},"note":"-30 gold, +15 influence.","next":"tree_h_silkroad_outcome","delay":5}]},
    {"id":"tree_h_silkroad_outcome","chainOnly":true,"aiLocal":true,"title":"The Travelers' Tales","subtitle":"The Caravan of Wonders","text":"Local craftsmen ask to learn new designs from visiting artisans.","history":"Medieval Eurasian caravan routes carried goods, religious ideas and technologies between societies.","whatIf":"How will your realm respond?","choices":[{"label":"Recruit a Commercial Specialist","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person."},{"label":"Support Craft Exchanges","instant":{"gold":-25},"note":"-25 gold; +12% gold for 15 turns.","mod":{"turns":15,"effects":{"goldPct":12}}},{"label":"Encourage Existing Craft Guilds","instant":{"influence":8},"note":"+8 influence. "}]},
  ]),
  ...tree("tree_h_tulip", "The Flower Fever", "renaissance", [
    {"id":"tree_h_tulip_start","minTurn":10,"weight":2,"reqTech":"mercantilism","aiLocal":true,"title":"A Flower Worth a House","subtitle":"The Flower Fever","text":"Merchants are buying rare flowers at extraordinary prices. Some warn that expectations are unrealistic.","history":"Speculation in Dutch tulip bulbs peaked and collapsed in 1637; the wider economic damage is often exaggerated.","whatIf":"Do you chase a fashionable market or protect ordinary trade?","choices":[{"label":"Encourage Ordinary Commerce","instant":{},"note":"+12% trade for 16 turns.","mod":{"turns":16,"effects":{"tradePct":12}},"next":"tree_h_tulip_outcome","delay":5},{"label":"Tax Luxury Trading","instant":{"gold":60,"stability":-4},"note":"+60 gold, -4 stability.","next":"tree_h_tulip_special","delay":5},{"label":"Warn Against Speculation","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_tulip_outcome","delay":5}]},
    {"id":"tree_h_tulip_outcome","chainOnly":true,"aiLocal":true,"title":"The Auction Fails","subtitle":"The Flower Fever","text":"Buyers stop arriving and merchants ask for help.","history":"Speculation in Dutch tulip bulbs peaked and collapsed in 1637; the wider economic damage is often exaggerated.","whatIf":"How will your realm respond?","choices":[{"label":"Support Distressed Households","instant":{"gold":-45,"stability":7},"note":"-45 gold, +7 stability."},{"label":"Shift Capital to Industry","instant":{},"note":"+12% gold for 15 turns.","mod":{"turns":15,"effects":{"goldPct":12}}},{"label":"Let Contracts Settle","instant":{"stability":3},"note":"+3 stability."}]},
    {"id":"tree_h_tulip_special","chainOnly":true,"aiLocal":true,"title":"The Merchant's Complaint","subtitle":"The Flower Fever","text":"The luxury tax brought revenue, but some merchants accuse officials of favoring wealthy rivals.","history":"Speculation in Dutch tulip bulbs peaked and collapsed in 1637; the wider economic damage is often exaggerated.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Publish Fair Market Rules","note":"+12% trade for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"tradePct":12}},"setFlags":["renaissance_market_rules"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_coffeehouse", "The Coffeehouse Debate", "renaissance", [
    {"id":"tree_h_coffeehouse_start","minTurn":10,"weight":2,"reqTech":"mercantilism","aiLocal":true,"title":"The House of Conversation","subtitle":"The Coffeehouse Debate","text":"A new gathering place attracts merchants, scholars and outspoken critics.","history":"Coffeehouses in the Ottoman world and later Europe became venues for commerce and discussion.","whatIf":"Can lively public debate improve the realm?","choices":[{"label":"Welcome Public Discussion","instant":{},"note":"+12% research, +8% trade for 16 turns.","mod":{"turns":16,"effects":{"researchPct":12,"tradePct":8}},"next":"tree_h_coffeehouse_outcome","delay":5},{"label":"License the Coffeehouses","instant":{"gold":25,"stability":4},"note":"+25 gold, +4 stability.","next":"tree_h_coffeehouse_outcome","delay":5},{"label":"Protect Quiet Meeting Places","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_coffeehouse_outcome","delay":5}]},
    {"id":"tree_h_coffeehouse_outcome","chainOnly":true,"aiLocal":true,"title":"An Unusual Proposal","subtitle":"The Coffeehouse Debate","text":"A group of visitors proposes a new scientific society.","history":"Coffeehouses in the Ottoman world and later Europe became venues for commerce and discussion.","whatIf":"How will your realm respond?","choices":[{"label":"Invite the Old Scholarly Network","note":"Requires an earlier tradition. +15% research for 18 turns.","requires":{"flags":["medieval_learning_exchange"],"lockedNote":"Needs the earlier era's tradition"},"mod":{"turns":18,"effects":{"researchPct":15}}},{"label":"Support Public Demonstrations","instant":{"gold":-35},"note":"-35 gold; +12% research for 15 turns.","mod":{"turns":15,"effects":{"researchPct":12}}},{"label":"Permit Informal Meetings","instant":{"stability":5},"note":"+5 stability. "}]},
  ]),
  ...tree("tree_h_galleon", "The Ocean of Silver", "renaissance", [
    {"id":"tree_h_galleon_start","minTurn":10,"weight":2,"reqTech":"ocean_navigation","aiLocal":true,"title":"The Long Ocean Route","subtitle":"The Ocean of Silver","text":"Merchants propose a distant sea route offering fine goods and new markets.","history":"The Manila galleons linked Asian goods and American silver across the Pacific from the sixteenth century.","whatIf":"How much should the court invest in risky commerce?","choices":[{"label":"Finance a Broad Trading Venture","instant":{"gold":-60},"note":"-60 gold; +17% trade for 20 turns.","mod":{"turns":20,"effects":{"tradePct":17}},"next":"tree_h_galleon_outcome","delay":5},{"label":"Recruit a Naval Specialist","recruitTrack":"naval","note":"Costs {cost} influence. Recruits an eligible naval Great Person.","next":"tree_h_galleon_outcome","delay":5},{"label":"Trade Through Existing Ports","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_galleon_outcome","delay":5}]},
    {"id":"tree_h_galleon_outcome","chainOnly":true,"aiLocal":true,"title":"A Storm and a Safe Harbor","subtitle":"The Ocean of Silver","text":"Captains ask for better records and rules for protecting crews.","history":"The Manila galleons linked Asian goods and American silver across the Pacific from the sixteenth century.","whatIf":"How will your realm respond?","choices":[{"label":"Fund Navigation Records","instant":{"gold":-35},"note":"-35 gold; +12% research for 18 turns.","mod":{"turns":18,"effects":{"researchPct":12}}},{"label":"Support Sailors' Families","instant":{"gold":-30,"stability":7},"note":"-30 gold, +7 stability."},{"label":"Publish the Captains' Accounts","instant":{"influence":10},"note":"+10 influence. "}]},
  ]),
  ...tree("tree_h_sky", "The Moving Heavens", "renaissance", [
    {"id":"tree_h_sky_start","minTurn":10,"weight":2,"reqTech":"astronomy","aiLocal":true,"title":"A New Map of the Sky","subtitle":"The Moving Heavens","text":"An observer presents measurements that challenge respected authorities.","history":"Early modern observations and new mathematical models challenged established explanations of the heavens.","whatIf":"Will the court support open inquiry?","choices":[{"label":"Fund Independent Observations","instant":{"gold":-45},"note":"-45 gold; +15% research for 20 turns.","mod":{"turns":20,"effects":{"researchPct":15}},"next":"tree_h_sky_outcome","delay":5},{"label":"Invite a Scholar","recruitTrack":"scholar","note":"Costs {cost} influence. Recruits an eligible scholar Great Person.","next":"tree_h_sky_outcome","delay":5},{"label":"Allow Quiet Study","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_sky_outcome","delay":5}]},
    {"id":"tree_h_sky_outcome","chainOnly":true,"aiLocal":true,"title":"The Public Demonstration","subtitle":"The Moving Heavens","text":"The observer offers to demonstrate the results to the public.","history":"Early modern observations and new mathematical models challenged established explanations of the heavens.","whatIf":"How will your realm respond?","choices":[{"label":"Encourage Replication","instant":{},"note":"+12% research for 16 turns.","mod":{"turns":16,"effects":{"researchPct":12}}},{"label":"Permit a Public Debate","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
  ]),
  ...tree("tree_h_clock", "The Prize for Longitude", "renaissance", [
    {"id":"tree_h_clock_start","minTurn":10,"weight":2,"reqTech":"cartography","aiLocal":true,"title":"The Captain's Lost Position","subtitle":"The Prize for Longitude","text":"Several ships return with contradictory charts. Inventors request a prize for better navigation.","history":"Early modern navigation faced the challenge of measuring longitude at sea; public prizes later encouraged solutions.","whatIf":"Should discovery be rewarded by the crown or the market?","choices":[{"label":"Offer a Navigation Prize","instant":{"gold":-55},"note":"-55 gold; +13% research for 20 turns.","mod":{"turns":20,"effects":{"researchPct":13}},"next":"tree_h_clock_outcome","delay":5},{"label":"Recruit a Naval Specialist","recruitTrack":"naval","note":"Costs {cost} influence. Recruits an eligible naval Great Person.","next":"tree_h_clock_outcome","delay":5},{"label":"Improve Existing Charts","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_clock_outcome","delay":5}]},
    {"id":"tree_h_clock_outcome","chainOnly":true,"aiLocal":true,"title":"The Rival Inventors","subtitle":"The Prize for Longitude","text":"Two designers propose different instruments. Both ask for an open trial.","history":"Early modern navigation faced the challenge of measuring longitude at sea; public prizes later encouraged solutions.","whatIf":"How will your realm respond?","choices":[{"label":"Test Both Instruments","instant":{"gold":-40},"note":"-40 gold; +12% trade, +8% research for 18 turns.","mod":{"turns":18,"effects":{"tradePct":12,"researchPct":8}}},{"label":"Publish Common Standards","instant":{"influence":14},"note":"+14 influence."}]},
  ]),
  ...tree("tree_h_exhibition", "The Great Exhibition", "industrial", [
    {"id":"tree_h_exhibition_start","minTurn":10,"weight":2,"reqTech":"industrialization","aiLocal":true,"title":"A Palace of Inventions","subtitle":"The Great Exhibition","text":"Inventors offer to display engines, instruments and manufactured goods at a national exhibition.","history":"The London Great Exhibition of 1851 displayed industrial design and inventions to an international audience.","whatIf":"Will a showcase attract ideas or merely display wealth?","choices":[{"label":"Host an International Exhibition","instant":{"gold":-90},"note":"-90 gold; +15% trade, +10% research for 20 turns.","mod":{"turns":20,"effects":{"tradePct":15,"researchPct":10}},"next":"tree_h_exhibition_special","delay":5},{"label":"Recruit a Commercial Specialist","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person.","next":"tree_h_exhibition_outcome","delay":5},{"label":"Hold a Modest Fair","instant":{"influence":12},"note":"+12 influence.","next":"tree_h_exhibition_outcome","delay":5}]},
    {"id":"tree_h_exhibition_outcome","chainOnly":true,"aiLocal":true,"title":"The Winning Invention","subtitle":"The Great Exhibition","text":"A practical invention draws the attention of factory owners.","history":"The London Great Exhibition of 1851 displayed industrial design and inventions to an international audience.","whatIf":"How will your realm respond?","choices":[{"label":"Fund Demonstration Workshops","instant":{"gold":-50},"note":"-50 gold; +12% gold for 18 turns.","mod":{"turns":18,"effects":{"goldPct":12}}},{"label":"Publish the Designs","instant":{"influence":15,"stability":4},"note":"+15 influence, +4 stability."},{"label":"Apply the Old Fair Market Charter","note":"Requires an earlier tradition. +15% trade for 18 turns.","requires":{"flags":["renaissance_market_rules"],"lockedNote":"Needs the earlier era's tradition"},"mod":{"turns":18,"effects":{"tradePct":15}}}]},
    {"id":"tree_h_exhibition_special","chainOnly":true,"aiLocal":true,"title":"A Workshop for the Next Generation","subtitle":"The Great Exhibition","text":"The exhibition has drawn engineers and teachers. They propose a lasting institution.","history":"The London Great Exhibition of 1851 displayed industrial design and inventions to an international audience.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Open a Public Technical Collection","note":"+12% research for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"researchPct":12}},"setFlags":["industrial_public_science"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_cable", "Across the Ocean in a Moment", "industrial", [
    {"id":"tree_h_cable_start","minTurn":10,"weight":2,"reqTech":"telegraph","aiLocal":true,"title":"The Undersea Cable","subtitle":"Across the Ocean in a Moment","text":"Engineers propose a communications cable linking distant markets and officials.","history":"Nineteenth-century submarine telegraph cables transformed long-distance communications.","whatIf":"Who should control the messages?","choices":[{"label":"Support Open Commercial Access","instant":{"gold":-65},"note":"-65 gold; +15% trade for 20 turns.","mod":{"turns":20,"effects":{"tradePct":15}},"next":"tree_h_cable_outcome","delay":5},{"label":"Prioritize State Communications","instant":{"gold":-45},"note":"-45 gold; +10% defense, +8% research for 16 turns.","mod":{"turns":16,"effects":{"defensePct":10,"researchPct":8}},"next":"tree_h_cable_outcome","delay":5},{"label":"Keep Existing Routes","instant":{"stability":4},"note":"+4 stability.","next":"tree_h_cable_outcome","delay":5}]},
    {"id":"tree_h_cable_outcome","chainOnly":true,"aiLocal":true,"title":"The First International Message","subtitle":"Across the Ocean in a Moment","text":"Merchants ask for predictable charges and public rules.","history":"Nineteenth-century submarine telegraph cables transformed long-distance communications.","whatIf":"How will your realm respond?","choices":[{"label":"Standardize Message Rates","instant":{},"note":"+12% trade for 15 turns.","mod":{"turns":15,"effects":{"tradePct":12}}},{"label":"Publish Clear Rules","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
  ]),
  ...tree("tree_h_railtime", "The Clock That United a Nation", "industrial", [
    {"id":"tree_h_railtime_start","minTurn":10,"weight":2,"reqTech":"railways","aiLocal":true,"title":"A Train in the Wrong Hour","subtitle":"The Clock That United a Nation","text":"Railway companies use different local times, confusing schedules and passengers.","history":"Railways encouraged common time standards because local clocks complicated schedules.","whatIf":"Will national standards help an expanding economy?","choices":[{"label":"Adopt a Common Railway Time","instant":{},"note":"+12% trade, +8% gold for 20 turns.","mod":{"turns":20,"effects":{"tradePct":12,"goldPct":8}},"next":"tree_h_railtime_outcome","delay":5},{"label":"Fund Safer Scheduling","instant":{"gold":-45},"note":"-45 gold; +10% research for 16 turns.","mod":{"turns":16,"effects":{"researchPct":10}},"next":"tree_h_railtime_outcome","delay":5},{"label":"Allow Local Timetables","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_railtime_outcome","delay":5}]},
    {"id":"tree_h_railtime_outcome","chainOnly":true,"aiLocal":true,"title":"The Station Clock","subtitle":"The Clock That United a Nation","text":"Local towns debate whether the common time should replace their own.","history":"Railways encouraged common time standards because local clocks complicated schedules.","whatIf":"How will your realm respond?","choices":[{"label":"Allow a Gradual Transition","instant":{"influence":12,"stability":5},"note":"+12 influence, +5 stability."},{"label":"Support National Coordination","instant":{},"note":"+10% gold for 15 turns.","mod":{"turns":15,"effects":{"goldPct":10}}}]},
  ]),
  ...tree("tree_h_flight", "The Flying Competition", "industrial", [
    {"id":"tree_h_flight_start","minTurn":10,"weight":2,"reqTech":"aviation","aiLocal":true,"title":"The Machine That Flies","subtitle":"The Flying Competition","text":"Pilots propose an exhibition to demonstrate the usefulness of aircraft.","history":"Early twentieth-century air meets and contests encouraged aviation development.","whatIf":"Should aviation develop through civilian or military institutions?","choices":[{"label":"Recruit a Military Specialist","recruitTrack":"military","note":"Costs {cost} influence. Recruits an eligible military Great Person.","next":"tree_h_flight_outcome","delay":5},{"label":"Sponsor Civilian Flying","instant":{"gold":-60},"note":"-60 gold; +15% research for 18 turns.","mod":{"turns":18,"effects":{"researchPct":15}},"next":"tree_h_flight_outcome","delay":5},{"label":"Host a Small Demonstration","instant":{"influence":12},"note":"+12 influence.","next":"tree_h_flight_outcome","delay":5}]},
    {"id":"tree_h_flight_outcome","chainOnly":true,"aiLocal":true,"title":"A Record in the Sky","subtitle":"The Flying Competition","text":"A pioneering flight captures public imagination.","history":"Early twentieth-century air meets and contests encouraged aviation development.","whatIf":"How will your realm respond?","choices":[{"label":"Fund Navigation and Safety","instant":{"gold":-40},"note":"-40 gold; +12% research for 16 turns.","mod":{"turns":16,"effects":{"researchPct":12}}},{"label":"Celebrate the Crew","instant":{"influence":15,"stability":4},"note":"+15 influence, +4 stability."}]},
  ]),
  ...tree("tree_h_reform", "The Mission of Modernization", "industrial", [
    {"id":"tree_h_reform_start","minTurn":10,"weight":2,"reqTech":"industrialization","aiLocal":true,"title":"The Traveling Reformers","subtitle":"The Mission of Modernization","text":"Officials propose studying foreign factories, schools and institutions.","history":"Japan's Iwakura Mission of 1871–73 studied foreign institutions and industrial development.","whatIf":"Should your realm copy others or adapt their ideas?","choices":[{"label":"Send a Study Delegation","instant":{"gold":-65},"note":"-65 gold; +15% research for 20 turns.","mod":{"turns":20,"effects":{"researchPct":15}},"next":"tree_h_reform_outcome","delay":5},{"label":"Invite a Civil Specialist","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person.","next":"tree_h_reform_outcome","delay":5},{"label":"Review Local Institutions","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_reform_outcome","delay":5}]},
    {"id":"tree_h_reform_outcome","chainOnly":true,"aiLocal":true,"title":"Lessons From Abroad","subtitle":"The Mission of Modernization","text":"The delegation returns with proposals that challenge old practices.","history":"Japan's Iwakura Mission of 1871–73 studied foreign institutions and industrial development.","whatIf":"How will your realm respond?","choices":[{"label":"Support Practical Experiments","instant":{"gold":-45},"note":"-45 gold; +12% gold, +8% research for 18 turns.","mod":{"turns":18,"effects":{"goldPct":12,"researchPct":8}}},{"label":"Retain Local Priorities","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
  ]),
  ...tree("tree_h_airlift", "The Sky Bridge", "modern", [
    {"id":"tree_h_airlift_start","minTurn":10,"weight":2,"reqTech":"jet_engines","aiLocal":true,"title":"A City Cut Off","subtitle":"The Sky Bridge","text":"A distant city faces a supply crisis. Civilian pilots offer to carry essential goods.","history":"The Berlin Airlift of 1948–49 supplied West Berlin during the Soviet blockade.","whatIf":"Can humanitarian assistance prevent a wider conflict?","choices":[{"label":"Fund Relief Supplies","instant":{"gold":-70,"food":-50,"influence":20},"note":"-70 gold, -50 food, +20 influence.","next":"tree_h_airlift_outcome","delay":5},{"label":"Support Civilian Aviation","instant":{"gold":-40},"note":"-40 gold; +12% trade for 16 turns.","mod":{"turns":16,"effects":{"tradePct":12}},"next":"tree_h_airlift_outcome","delay":5},{"label":"Provide Diplomatic Support","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_airlift_outcome","delay":5}]},
    {"id":"tree_h_airlift_outcome","chainOnly":true,"aiLocal":true,"title":"The Winter Deliveries","subtitle":"The Sky Bridge","text":"The relief effort has gained public attention. Organizers request reliable supply arrangements.","history":"The Berlin Airlift of 1948–49 supplied West Berlin during the Soviet blockade.","whatIf":"How will your realm respond?","choices":[{"label":"Support Continued Relief","instant":{"food":-35,"stability":8,"influence":8},"note":"-35 food, +8 stability, +8 influence."},{"label":"Arrange a Civilian Conference","instant":{"influence":15},"note":"+15 influence."}]},
  ]),
  ...tree("tree_h_moonrace", "The Race to the Moon", "modern", [
    {"id":"tree_h_moonrace_start","minTurn":10,"weight":2,"reqTech":"guided_missiles","aiLocal":true,"title":"A Challenge Beyond Earth","subtitle":"The Race to the Moon","text":"Scientists ask the government to support a long-term program of space research.","history":"Apollo 11 achieved the first crewed lunar landing in July 1969.","whatIf":"Will exploration serve rivalry or shared discovery?","choices":[{"label":"Fund Civilian Space Research","instant":{"gold":-100},"note":"-100 gold; +16% research for 20 turns.","mod":{"turns":20,"effects":{"researchPct":16}},"next":"tree_h_moonrace_special","delay":5},{"label":"Recruit a Scholar","recruitTrack":"scholar","note":"Costs {cost} influence. Recruits an eligible scholar Great Person.","next":"tree_h_moonrace_outcome","delay":5},{"label":"Share Existing Observations","instant":{"influence":12},"note":"+12 influence.","next":"tree_h_moonrace_outcome","delay":5}]},
    {"id":"tree_h_moonrace_outcome","chainOnly":true,"aiLocal":true,"title":"A View of Earth","subtitle":"The Race to the Moon","text":"A successful observation campaign gives the public a new perspective on the planet.","history":"Apollo 11 achieved the first crewed lunar landing in July 1969.","whatIf":"How will your realm respond?","choices":[{"label":"Support Open Scientific Data","instant":{},"note":"+14% research for 20 turns.","mod":{"turns":20,"effects":{"researchPct":14}}},{"label":"Celebrate International Cooperation","instant":{"influence":18,"stability":5},"note":"+18 influence, +5 stability."},{"label":"Call Upon the Technical Institutions","note":"Requires an earlier tradition. +16% research for 18 turns.","requires":{"flags":["industrial_public_science"],"lockedNote":"Needs the earlier era's tradition"},"mod":{"turns":18,"effects":{"researchPct":16}}}]},
    {"id":"tree_h_moonrace_special","chainOnly":true,"aiLocal":true,"title":"A Shared Sky","subtitle":"The Race to the Moon","text":"The research program attracts international scientists. They propose common principles for future exploration.","history":"Apollo 11 achieved the first crewed lunar landing in July 1969.","whatIf":"Will this decision become a lasting tradition?","choices":[{"label":"Share the Research","note":"+12% research for 15 turns. Establishes a story tradition.","mod":{"turns":15,"effects":{"researchPct":12}},"setFlags":["modern_open_space"]},{"label":"Let Local Communities Decide","note":"+5 stability.","instant":{"stability":5}}]},
  ]),
  ...tree("tree_h_vaccines", "The Last Case", "modern", [
    {"id":"tree_h_vaccines_start","minTurn":10,"weight":2,"reqTech":"international_law","aiLocal":true,"title":"A Shared Health Challenge","subtitle":"The Last Case","text":"Doctors request support for an international public-health campaign.","history":"International vaccination and surveillance led to the WHO declaration of smallpox eradication in 1980.","whatIf":"Can rivals cooperate when disease crosses borders?","choices":[{"label":"Fund Public Health","instant":{"gold":-75,"stability":9,"influence":15},"note":"-75 gold, +9 stability, +15 influence.","next":"tree_h_vaccines_outcome","delay":5},{"label":"Support Research Institutes","instant":{"gold":-50},"note":"-50 gold; +13% research for 18 turns.","mod":{"turns":18,"effects":{"researchPct":13}},"next":"tree_h_vaccines_outcome","delay":5},{"label":"Share Medical Knowledge","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_vaccines_outcome","delay":5}]},
    {"id":"tree_h_vaccines_outcome","chainOnly":true,"aiLocal":true,"title":"A Victory for Prevention","subtitle":"The Last Case","text":"The campaign demonstrates the value of coordination and public trust.","history":"International vaccination and surveillance led to the WHO declaration of smallpox eradication in 1980.","whatIf":"How will your realm respond?","choices":[{"label":"Support Long-Term Health Services","instant":{"gold":-45,"stability":8},"note":"-45 gold, +8 stability."},{"label":"Share the Lessons Abroad","instant":{"influence":18},"note":"+18 influence."}]},
  ]),
  ...tree("tree_h_container", "The Box That Changed Trade", "modern", [
    {"id":"tree_h_container_start","minTurn":10,"weight":2,"reqTech":"combined_arms","aiLocal":true,"title":"A Port Full of Boxes","subtitle":"The Box That Changed Trade","text":"Shipping companies propose standardized containers and new cargo arrangements.","history":"Standardized shipping containers transformed cargo handling and global commerce in the second half of the twentieth century.","whatIf":"Can efficiency improve trade without neglecting workers?","choices":[{"label":"Modernize Commercial Logistics","instant":{"gold":-80},"note":"-80 gold; +18% trade for 20 turns.","mod":{"turns":20,"effects":{"tradePct":18}},"next":"tree_h_container_outcome","delay":5},{"label":"Support Worker Retraining","instant":{"gold":-45},"note":"-45 gold; +12% gold for 18 turns.","mod":{"turns":18,"effects":{"goldPct":12}},"next":"tree_h_container_outcome","delay":5},{"label":"Allow Gradual Adoption","instant":{"stability":5},"note":"+5 stability.","next":"tree_h_container_outcome","delay":5}]},
    {"id":"tree_h_container_outcome","chainOnly":true,"aiLocal":true,"title":"The New Port Jobs","subtitle":"The Box That Changed Trade","text":"Workers ask for training as old handling methods disappear.","history":"Standardized shipping containers transformed cargo handling and global commerce in the second half of the twentieth century.","whatIf":"How will your realm respond?","choices":[{"label":"Fund Retraining","instant":{"gold":-45,"stability":8},"note":"-45 gold, +8 stability."},{"label":"Support New Businesses","instant":{},"note":"+12% trade for 16 turns.","mod":{"turns":16,"effects":{"tradePct":12}}}]},
  ]),
  ...tree("tree_h_network", "The Connected World", "modern", [
    {"id":"tree_h_network_start","minTurn":10,"weight":2,"reqTech":"computers","aiLocal":true,"title":"The First Public Network","subtitle":"The Connected World","text":"Researchers propose connecting universities and public institutions.","history":"Research networks and later the World Wide Web changed how people communicate and share information.","whatIf":"Will the network be an open commons or a controlled service?","choices":[{"label":"Support Open Standards","instant":{"gold":-65},"note":"-65 gold; +15% research, +8% trade for 20 turns.","mod":{"turns":20,"effects":{"researchPct":15,"tradePct":8}},"next":"tree_h_network_outcome","delay":5},{"label":"Invest in Commercial Networks","instant":{"gold":-50},"note":"-50 gold; +15% gold for 18 turns.","mod":{"turns":18,"effects":{"goldPct":15}},"next":"tree_h_network_outcome","delay":5},{"label":"Start with Universities","instant":{"influence":10},"note":"+10 influence.","next":"tree_h_network_outcome","delay":5}]},
    {"id":"tree_h_network_outcome","chainOnly":true,"aiLocal":true,"title":"The Information Debate","subtitle":"The Connected World","text":"Citizens ask for clearer rules about privacy and access.","history":"Research networks and later the World Wide Web changed how people communicate and share information.","whatIf":"How will your realm respond?","choices":[{"label":"Protect Public Access and Privacy","instant":{"stability":8,"influence":10},"note":"+8 stability, +10 influence."},{"label":"Fund Digital Education","instant":{"gold":-40},"note":"-40 gold; +12% research for 18 turns.","mod":{"turns":18,"effects":{"researchPct":12}}}]},
  ]),

  // EV-03: functional and lighthearted historical completion pack.
  ...tree("tree_h2_lost_herd", "The Runaway Herd", "ancient", [
    {"id":"tree_h2_lost_herd_start","minTurn":10,"weight":2,"reqTech":"animal_husbandry","aiLocal":true,"title":"The Missing Animals","subtitle":"The Runaway Herd","text":"A gate was left open and the village herd has scattered. A young herder offers to find the animals before the next harvest.","history":"A fictional farming mishap inspired by early herding societies.","whatIf":"What will your realm choose?","choices":[{"label":"Reward the Search Party","instant":{"food":-15,"stability":7},"note":"-15 food, +7 stability.","next":"tree_h2_lost_herd_outcome","delay":5},{"label":"Recruit a Talented Herder","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person.","next":"tree_h2_lost_herd_outcome","delay":5},{"label":"Ask Every Household to Help","instant":{"influence":8},"note":"+8 influence.","next":"tree_h2_lost_herd_outcome","delay":5}]},
    {"id":"tree_h2_lost_herd_outcome","chainOnly":true,"aiLocal":true,"title":"The Unexpected Return","subtitle":"The Runaway Herd","text":"The herd returns with several unfamiliar animals. The village asks how to share the benefit.","history":"A fictional farming mishap inspired by early herding societies.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Share the New Herd","instant":{},"mod":{"turns":12,"effects":{"foodPct":12}},"note":"+12% food for 12 turns."},{"label":"Reward the Village","instant":{"stability":5,"influence":5},"note":"+5 stability, +5 influence."}]},
  ]),
  ...tree("tree_h2_clay_fire", "The Potter's Surprise", "ancient", [
    {"id":"tree_h2_clay_fire_start","minTurn":10,"weight":2,"reqTech":"pottery","aiLocal":true,"title":"The Accidental Kiln","subtitle":"The Potter's Surprise","text":"A potter discovers that a new firing method makes stronger vessels. Other craftsmen want to know the secret.","history":"Pottery and experimentation with firing transformed food storage and crafts in early settled communities.","whatIf":"What will your realm choose?","choices":[{"label":"Fund Workshops","instant":{"gold":-20},"mod":{"turns":14,"effects":{"goldPct":12}},"note":"-20 gold; +12% gold for 14 turns.","next":"tree_h2_clay_fire_outcome","delay":5},{"label":"Share the Technique","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_clay_fire_outcome","delay":5},{"label":"Let the Potter Sell It","instant":{"gold":15,"stability":-2},"note":"+15 gold, -2 stability.","next":"tree_h2_clay_fire_outcome","delay":5}]},
    {"id":"tree_h2_clay_fire_outcome","chainOnly":true,"aiLocal":true,"title":"Jars for the Winter","subtitle":"The Potter's Surprise","text":"Farmers request durable storage jars for the coming season.","history":"Pottery and experimentation with firing transformed food storage and crafts in early settled communities.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Prioritize Food Storage","instant":{},"mod":{"turns":15,"effects":{"foodPct":12}},"note":"+12% food for 15 turns."},{"label":"Recruit a Master Artisan","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person."},{"label":"Let Households Decide","instant":{"stability":4},"note":"+4 stability."}]},
  ]),
  ...tree("tree_h2_lost_ship", "The Captain Who Returned", "bronze", [
    {"id":"tree_h2_lost_ship_start","minTurn":10,"weight":2,"reqTech":"sailing","aiLocal":true,"title":"A Sail Beyond the Harbor","subtitle":"The Captain Who Returned","text":"A missing merchant ship limps into port. Its captain claims to have discovered a sheltered harbor and a safer route.","history":"Bronze Age seafarers carried goods across coastal trade networks; shipwrecks and storms were constant risks.","whatIf":"What will your realm choose?","choices":[{"label":"Commission a Coastal Survey","instant":{"gold":-35},"mod":{"turns":16,"effects":{"tradePct":15}},"note":"-35 gold; +15% trade for 16 turns.","next":"tree_h2_lost_ship_outcome","delay":5},{"label":"Recruit a Naval Candidate","recruitTrack":"naval","note":"Costs {cost} influence. Recruits an eligible naval Great Person.","next":"tree_h2_lost_ship_outcome","delay":5},{"label":"Hear the Crew's Account","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_lost_ship_outcome","delay":5}]},
    {"id":"tree_h2_lost_ship_outcome","chainOnly":true,"aiLocal":true,"title":"The Captain's Chart","subtitle":"The Captain Who Returned","text":"Rival merchants bid for exclusive use of the captain's records.","history":"Bronze Age seafarers carried goods across coastal trade networks; shipwrecks and storms were constant risks.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Publish the Chart","instant":{},"mod":{"turns":15,"effects":{"tradePct":12}},"note":"+12% trade for 15 turns."},{"label":"Sell Copies to Merchants","instant":{"gold":25},"note":"+25 gold."}]},
  ]),
  ...tree("tree_h2_wheelwright", "The Wheelwright's Wager", "bronze", [
    {"id":"tree_h2_wheelwright_start","minTurn":10,"weight":2,"reqTech":"the_wheel","aiLocal":true,"title":"A Race of Wagons","subtitle":"The Wheelwright's Wager","text":"Two wheelwrights claim their design can carry more grain with fewer repairs. They ask for a public contest.","history":"Wheeled transport and specialist crafts developed over millennia in early states.","whatIf":"What will your realm choose?","choices":[{"label":"Fund an Open Trial","instant":{"gold":-30},"mod":{"turns":14,"effects":{"goldPct":12}},"note":"-30 gold; +12% gold for 14 turns.","next":"tree_h2_wheelwright_outcome","delay":5},{"label":"Recruit a Commercial Candidate","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person.","next":"tree_h2_wheelwright_outcome","delay":5},{"label":"Let Merchants Judge","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_wheelwright_outcome","delay":5}]},
    {"id":"tree_h2_wheelwright_outcome","chainOnly":true,"aiLocal":true,"title":"The Broken Axle","subtitle":"The Wheelwright's Wager","text":"One wagon fails; the other finishes. The losing inventor proposes combining their designs.","history":"Wheeled transport and specialist crafts developed over millennia in early states.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Support the Combined Design","instant":{},"mod":{"turns":14,"effects":{"tradePct":12}},"note":"+12% trade for 14 turns."},{"label":"Reward Both Craftsmen","instant":{"stability":5},"note":"+5 stability."}]},
  ]),
  ...tree("tree_h2_waterworks", "The Canal Keepers", "bronze", [
    {"id":"tree_h2_waterworks_start","minTurn":10,"weight":2,"reqTech":"irrigation","aiLocal":true,"title":"The Blocked Canal","subtitle":"The Canal Keepers","text":"Silt is slowing a shared canal. Upstream and downstream farmers blame each other.","history":"Early irrigation societies organized maintenance and negotiated access to shared water.","whatIf":"What will your realm choose?","choices":[{"label":"Fund Maintenance Crews","instant":{"gold":-35},"mod":{"turns":15,"effects":{"foodPct":14}},"note":"-35 gold; +14% food for 15 turns.","next":"tree_h2_waterworks_outcome","delay":5},{"label":"Organize a Public Work Day","instant":{"influence":10,"stability":4},"note":"+10 influence, +4 stability.","next":"tree_h2_waterworks_outcome","delay":5},{"label":"Leave Each Village Its Section","instant":{"stability":3},"note":"+3 stability.","next":"tree_h2_waterworks_outcome","delay":5}]},
    {"id":"tree_h2_waterworks_outcome","chainOnly":true,"aiLocal":true,"title":"The Water Ledger","subtitle":"The Canal Keepers","text":"Officials propose a written record of maintenance and water access.","history":"Early irrigation societies organized maintenance and negotiated access to shared water.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Commission Legal Records","grantTech":"code_of_laws","instant":{"gold":-40},"note":"Costs 40 gold. Teaches us Code of Laws, if we know enough to follow it."},{"label":"Agree on Shared Duties","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
  ]),
  ...tree("tree_h2_siege_engineer", "The Engineer's Challenge", "iron", [
    {"id":"tree_h2_siege_engineer_start","minTurn":10,"weight":2,"reqTech":"engineering","aiLocal":true,"title":"A Model at the Court","subtitle":"The Engineer's Challenge","text":"An engineer brings a small working model of a lifting machine. Builders and military officers both see potential.","history":"Ancient engineers experimented with fortifications, cranes and siege machinery.","whatIf":"What will your realm choose?","choices":[{"label":"Recruit a Commercial Specialist","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person.","next":"tree_h2_siege_engineer_outcome","delay":5},{"label":"Fund Construction Experiments","instant":{"gold":-40},"mod":{"turns":15,"effects":{"researchPct":12}},"note":"-40 gold; +12% research for 15 turns.","next":"tree_h2_siege_engineer_outcome","delay":5},{"label":"Display the Model Publicly","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_siege_engineer_outcome","delay":5}]},
    {"id":"tree_h2_siege_engineer_outcome","chainOnly":true,"aiLocal":true,"title":"A Better Defense","subtitle":"The Engineer's Challenge","text":"The engineer proposes applying the same ideas to protecting towns.","history":"Ancient engineers experimented with fortifications, cranes and siege machinery.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Study Siege Craft","grantTech":"siege_craft","instant":{"gold":-45},"note":"Costs 45 gold. Teaches us Siegecraft, if we know enough to follow it."},{"label":"Improve Defensive Training","instant":{},"mod":{"turns":14,"effects":{"defensePct":12}},"note":"+12% defense for 14 turns."},{"label":"Retain the Existing Designs","instant":{"stability":4},"note":"+4 stability."}]},
  ]),
  ...tree("tree_h2_market_fraud", "The Coin in the Balance", "iron", [
    {"id":"tree_h2_market_fraud_start","minTurn":10,"weight":2,"reqTech":"trade_networks","aiLocal":true,"title":"The Suspicious Coin","subtitle":"The Coin in the Balance","text":"A merchant discovers that several coins weigh less than expected. The market demands a fair hearing.","history":"Ancient coinage and standardized weights supported commerce but also created disputes over quality.","whatIf":"What will your realm choose?","choices":[{"label":"Hold a Public Hearing","instant":{"influence":10,"stability":5},"note":"+10 influence, +5 stability.","next":"tree_h2_market_fraud_outcome","delay":5},{"label":"Inspect Market Weights","instant":{"gold":-25},"mod":{"turns":14,"effects":{"tradePct":12}},"note":"-25 gold; +12% trade for 14 turns.","next":"tree_h2_market_fraud_outcome","delay":5},{"label":"Let Merchants Settle It","instant":{"stability":3},"note":"+3 stability.","next":"tree_h2_market_fraud_outcome","delay":5}]},
    {"id":"tree_h2_market_fraud_outcome","chainOnly":true,"aiLocal":true,"title":"A Trusted Market","subtitle":"The Coin in the Balance","text":"Merchants propose common standards across the realm.","history":"Ancient coinage and standardized weights supported commerce but also created disputes over quality.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Publish Common Weights","instant":{},"mod":{"turns":18,"effects":{"tradePct":14}},"note":"+14% trade for 18 turns."},{"label":"Honor the Honest Merchants","instant":{"influence":12},"note":"+12 influence."}]},
  ]),
  ...tree("tree_h2_clocktower", "The Bell That Never Sleeps", "medieval", [
    {"id":"tree_h2_clocktower_start","minTurn":10,"weight":2,"reqTech":"guilds","aiLocal":true,"title":"A Clockmaker's Promise","subtitle":"The Bell That Never Sleeps","text":"A guild member proposes a mechanical clock for the market square. Officials wonder whether it will ever keep time.","history":"Mechanical clocks and public bells helped medieval towns coordinate daily activity.","whatIf":"What will your realm choose?","choices":[{"label":"Fund the Clockmaker","instant":{"gold":-40},"mod":{"turns":16,"effects":{"researchPct":12}},"note":"-40 gold; +12% research for 16 turns.","next":"tree_h2_clocktower_outcome","delay":5},{"label":"Recruit a Commercial Candidate","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person.","next":"tree_h2_clocktower_outcome","delay":5},{"label":"Let the Guild Fund It","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_clocktower_outcome","delay":5}]},
    {"id":"tree_h2_clocktower_outcome","chainOnly":true,"aiLocal":true,"title":"A Town on Time","subtitle":"The Bell That Never Sleeps","text":"The clock begins marking market hours. Some residents complain about the constant bells.","history":"Mechanical clocks and public bells helped medieval towns coordinate daily activity.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Coordinate Market Hours","instant":{},"mod":{"turns":15,"effects":{"tradePct":12}},"note":"+12% trade for 15 turns."},{"label":"Limit the Bells at Night","instant":{"stability":6},"note":"+6 stability."}]},
  ]),
  ...tree("tree_h2_winter_stores", "The Long Winter", "medieval", [
    {"id":"tree_h2_winter_stores_start","minTurn":10,"weight":2,"reqTech":"heavy_plough","aiLocal":true,"title":"The Empty Granary","subtitle":"The Long Winter","text":"Reports of a difficult winter reach the court. Villages are worried about their food stores.","history":"Medieval food supplies were vulnerable to poor harvests, harsh winters and local disruptions.","whatIf":"What will your realm choose?","choices":[{"label":"Release Emergency Grain","instant":{"food":-45,"stability":9},"note":"-45 food, +9 stability.","next":"tree_h2_winter_stores_outcome","delay":5},{"label":"Support Local Farmers","instant":{"gold":-35},"mod":{"turns":15,"effects":{"foodPct":12}},"note":"-35 gold; +12% food for 15 turns.","next":"tree_h2_winter_stores_outcome","delay":5},{"label":"Reduce Court Festivities","instant":{"stability":5},"note":"+5 stability.","next":"tree_h2_winter_stores_outcome","delay":5}]},
    {"id":"tree_h2_winter_stores_outcome","chainOnly":true,"aiLocal":true,"title":"Seeds for Spring","subtitle":"The Long Winter","text":"Farmers need to prepare for the next planting season.","history":"Medieval food supplies were vulnerable to poor harvests, harsh winters and local disruptions.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Organize Seed Exchanges","instant":{},"mod":{"turns":15,"effects":{"foodPct":12}},"note":"+12% food for 15 turns."},{"label":"Support Community Kitchens","instant":{"influence":10,"stability":4},"note":"+10 influence, +4 stability."}]},
  ]),
  ...tree("tree_h2_charter_town", "The Free Town Charter", "medieval", [
    {"id":"tree_h2_charter_town_start","minTurn":10,"weight":2,"reqTech":"guilds","aiLocal":true,"title":"The Town's Petition","subtitle":"The Free Town Charter","text":"A growing market town petitions for a charter. Nearby landholders worry that the town will become too independent.","history":"Medieval town charters often defined market rights, local duties and privileges.","whatIf":"What will your realm choose?","choices":[{"label":"Grant Market Privileges","instant":{"gold":-35},"mod":{"turns":18,"effects":{"tradePct":14}},"note":"-35 gold; +14% trade for 18 turns.","next":"tree_h2_charter_town_outcome","delay":5},{"label":"Negotiate Local Duties","instant":{"influence":10,"stability":5},"note":"+10 influence, +5 stability.","next":"tree_h2_charter_town_outcome","delay":5},{"label":"Preserve Current Customs","instant":{"stability":4},"note":"+4 stability.","next":"tree_h2_charter_town_outcome","delay":5}]},
    {"id":"tree_h2_charter_town_outcome","chainOnly":true,"aiLocal":true,"title":"The Town Council","subtitle":"The Free Town Charter","text":"Merchants and craftsmen disagree over who should represent the town.","history":"Medieval town charters often defined market rights, local duties and privileges.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Recruit a Civil Mediator","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person."},{"label":"Hear Both Guilds","instant":{"stability":6,"influence":6},"note":"+6 stability, +6 influence."}]},
  ]),
  ...tree("tree_h2_printer_error", "The Printer's Mischief", "renaissance", [
    {"id":"tree_h2_printer_error_start","minTurn":10,"weight":2,"reqTech":"printing_press","aiLocal":true,"title":"The Ridiculous Pamphlet","subtitle":"The Printer's Mischief","text":"A popular pamphlet mocks the court's extravagant ceremonies. Crowds are buying copies faster than printers can produce them.","history":"Early printed pamphlets spread satire, news, errors and political controversy.","whatIf":"What will your realm choose?","choices":[{"label":"Laugh Along With the Public","instant":{"stability":7,"influence":8},"note":"+7 stability, +8 influence.","next":"tree_h2_printer_error_outcome","delay":5},{"label":"Demand a Correction","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_printer_error_outcome","delay":5},{"label":"Support Open Publishing","instant":{},"mod":{"turns":14,"effects":{"researchPct":10}},"note":"+10% research for 14 turns.","next":"tree_h2_printer_error_outcome","delay":5}]},
    {"id":"tree_h2_printer_error_outcome","chainOnly":true,"aiLocal":true,"title":"The Printer's Apology","subtitle":"The Printer's Mischief","text":"The printer offers a corrected edition, but the original has become a collector's item.","history":"Early printed pamphlets spread satire, news, errors and political controversy.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Accept the Apology","instant":{"stability":5},"note":"+5 stability."},{"label":"Support Public Libraries","instant":{"gold":-35},"mod":{"turns":15,"effects":{"researchPct":12}},"note":"-35 gold; +12% research for 15 turns."}]},
  ]),
  ...tree("tree_h2_portrait", "The Rival Artists", "renaissance", [
    {"id":"tree_h2_portrait_start","minTurn":10,"weight":2,"reqTech":"absolutism","aiLocal":true,"title":"Two Masters, One Commission","subtitle":"The Rival Artists","text":"Two famous workshops ask the court to judge their competing designs for a public monument.","history":"Renaissance patronage supported competing artists, architects and workshops.","whatIf":"What will your realm choose?","choices":[{"label":"Sponsor Both Workshops","instant":{"gold":-45},"mod":{"turns":16,"effects":{"goldPct":10,"researchPct":8}},"note":"-45 gold; +10% gold, +8% research for 16 turns.","next":"tree_h2_portrait_outcome","delay":5},{"label":"Recruit a Commercial Specialist","recruitTrack":"commerce","note":"Costs {cost} influence. Recruits an eligible commerce Great Person.","next":"tree_h2_portrait_outcome","delay":5},{"label":"Hold a Public Exhibition","instant":{"influence":12},"note":"+12 influence.","next":"tree_h2_portrait_outcome","delay":5}]},
    {"id":"tree_h2_portrait_outcome","chainOnly":true,"aiLocal":true,"title":"The People's Favorite","subtitle":"The Rival Artists","text":"The public prefers an unexpected design.","history":"Renaissance patronage supported competing artists, architects and workshops.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Honor the People's Choice","instant":{"stability":7,"influence":8},"note":"+7 stability, +8 influence."},{"label":"Let the Workshops Decide","instant":{"stability":4},"note":"+4 stability."}]},
  ]),
  ...tree("tree_h2_parliament_petition", "The Petition of the Estates", "renaissance", [
    {"id":"tree_h2_parliament_petition_start","minTurn":10,"weight":2,"reqTech":"parliamentarism","aiLocal":true,"title":"A Petition Against the Tax","subtitle":"The Petition of the Estates","text":"Delegates request a more predictable voice in national taxation and government.","history":"Early modern representative institutions negotiated taxation, law and royal authority.","whatIf":"What will your realm choose?","choices":[{"label":"Adopt a Parliamentary Monarchy","note":"Costs {cost} influence. Uses normal government rules.","government":"constitutional_monarchy","next":"tree_h2_parliament_petition_outcome","delay":5},{"label":"Negotiate a Tax Settlement","instant":{"influence":12,"stability":5},"note":"+12 influence, +5 stability.","next":"tree_h2_parliament_petition_outcome","delay":5},{"label":"Retain the Existing Government","instant":{"stability":4},"note":"+4 stability.","next":"tree_h2_parliament_petition_outcome","delay":5}]},
    {"id":"tree_h2_parliament_petition_outcome","chainOnly":true,"aiLocal":true,"title":"The New Agreement","subtitle":"The Petition of the Estates","text":"Local officials ask how to administer the settlement.","history":"Early modern representative institutions negotiated taxation, law and royal authority.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Recruit a Civil Specialist","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person."},{"label":"Publish the Agreement","instant":{"influence":10,"stability":5},"note":"+10 influence, +5 stability."}]},
  ]),
  ...tree("tree_h2_factory_fire", "The Factory Safety Petition", "industrial", [
    {"id":"tree_h2_factory_fire_start","minTurn":10,"weight":2,"reqTech":"industrialization","aiLocal":true,"title":"A Close Call at the Works","subtitle":"The Factory Safety Petition","text":"A factory accident nearly becomes a disaster. Workers and owners disagree over the cost of safer conditions.","history":"Industrial workplaces prompted new debates about safety, labor conditions and public regulation.","whatIf":"What will your realm choose?","choices":[{"label":"Fund Safety Improvements","instant":{"gold":-50,"stability":8},"note":"-50 gold, +8 stability.","next":"tree_h2_factory_fire_outcome","delay":5},{"label":"Support Better Engineering","instant":{"gold":-45},"mod":{"turns":16,"effects":{"researchPct":12}},"note":"-45 gold; +12% research for 16 turns.","next":"tree_h2_factory_fire_outcome","delay":5},{"label":"Organize a Joint Review","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability.","next":"tree_h2_factory_fire_outcome","delay":5}]},
    {"id":"tree_h2_factory_fire_outcome","chainOnly":true,"aiLocal":true,"title":"The Workers' Committee","subtitle":"The Factory Safety Petition","text":"The review recommends training and better communication.","history":"Industrial workplaces prompted new debates about safety, labor conditions and public regulation.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Support Technical Training","instant":{},"mod":{"turns":16,"effects":{"goldPct":12}},"note":"+12% gold for 16 turns."},{"label":"Publish the Recommendations","instant":{"influence":12},"note":"+12 influence."}]},
  ]),
  ...tree("tree_h2_sports_world", "A World of Games", "modern", [
    {"id":"tree_h2_sports_world_start","minTurn":10,"weight":2,"reqTech":"mass_media","aiLocal":true,"title":"The Great Sporting Bid","subtitle":"A World of Games","text":"Organizers ask your realm to host an international sporting festival. The public is excited, but planners warn of costs.","history":"International sporting events became global cultural occasions through radio and television.","whatIf":"What will your realm choose?","choices":[{"label":"Host the Festival","instant":{"gold":-75,"influence":20,"stability":7},"note":"-75 gold, +20 influence, +7 stability.","next":"tree_h2_sports_world_outcome","delay":5},{"label":"Support Local Competitions","instant":{},"mod":{"turns":15,"effects":{"goldPct":10}},"note":"+10% gold for 15 turns.","next":"tree_h2_sports_world_outcome","delay":5},{"label":"Send a Delegation Instead","instant":{"influence":12},"note":"+12 influence.","next":"tree_h2_sports_world_outcome","delay":5}]},
    {"id":"tree_h2_sports_world_outcome","chainOnly":true,"aiLocal":true,"title":"The Unexpected Champion","subtitle":"A World of Games","text":"An underdog athlete becomes a national favorite.","history":"International sporting events became global cultural occasions through radio and television.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Celebrate the Achievement","instant":{"stability":6,"influence":10},"note":"+6 stability, +10 influence."},{"label":"Invite a Civil Candidate","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person."}]},
  ]),
  ...tree("tree_h2_energy_crisis", "The Price of Energy", "modern", [
    {"id":"tree_h2_energy_crisis_start","minTurn":10,"weight":2,"reqTech":"computers","aiLocal":true,"title":"The Energy Shortage","subtitle":"The Price of Energy","text":"Import costs climb and businesses ask for relief. Engineers propose using energy more efficiently.","history":"The oil shocks of the 1970s exposed the vulnerability of economies to disrupted energy supplies.","whatIf":"What will your realm choose?","choices":[{"label":"Fund Efficiency Improvements","instant":{"gold":-65},"mod":{"turns":18,"effects":{"goldPct":12}},"note":"-65 gold; +12% gold for 18 turns.","next":"tree_h2_energy_crisis_outcome","delay":5},{"label":"Support Vulnerable Households","instant":{"gold":-45,"stability":8},"note":"-45 gold, +8 stability.","next":"tree_h2_energy_crisis_outcome","delay":5},{"label":"Encourage Voluntary Savings","instant":{"influence":10,"stability":4},"note":"+10 influence, +4 stability.","next":"tree_h2_energy_crisis_outcome","delay":5}]},
    {"id":"tree_h2_energy_crisis_outcome","chainOnly":true,"aiLocal":true,"title":"A Different Energy Mix","subtitle":"The Price of Energy","text":"Researchers ask for support for long-term energy studies.","history":"The oil shocks of the 1970s exposed the vulnerability of economies to disrupted energy supplies.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Support Energy Research","instant":{"gold":-45},"mod":{"turns":20,"effects":{"researchPct":14}},"note":"-45 gold; +14% research for 20 turns."},{"label":"Publish Conservation Advice","instant":{"stability":5},"note":"+5 stability."}]},
  ]),
  ...tree("tree_h2_media_satellite", "The Whole World Watching", "modern", [
    {"id":"tree_h2_media_satellite_start","minTurn":10,"weight":2,"reqTech":"mass_media","aiLocal":true,"title":"A Live Signal Across the World","subtitle":"The Whole World Watching","text":"Broadcasters propose sharing a major cultural event live with audiences overseas.","history":"Satellite communications enabled live broadcasts across continents during the twentieth century.","whatIf":"What will your realm choose?","choices":[{"label":"Support International Broadcasting","instant":{"gold":-45},"mod":{"turns":18,"effects":{"tradePct":12}},"note":"-45 gold; +12% trade for 18 turns.","next":"tree_h2_media_satellite_outcome","delay":5},{"label":"Fund Public Programming","instant":{"gold":-35,"influence":15},"note":"-35 gold, +15 influence.","next":"tree_h2_media_satellite_outcome","delay":5},{"label":"Allow Independent Coverage","instant":{"stability":5},"note":"+5 stability.","next":"tree_h2_media_satellite_outcome","delay":5}]},
    {"id":"tree_h2_media_satellite_outcome","chainOnly":true,"aiLocal":true,"title":"An Unexpected Conversation","subtitle":"The Whole World Watching","text":"Viewers discover how different communities experience the same event.","history":"Satellite communications enabled live broadcasts across continents during the twentieth century.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Support Cultural Exchanges","instant":{"influence":15,"stability":5},"note":"+15 influence, +5 stability."},{"label":"Fund Educational Media","instant":{},"mod":{"turns":15,"effects":{"researchPct":12}},"note":"+12% research for 15 turns."}]},
  ]),
  ...tree("tree_h2_peace_mission", "The Peacekeepers' Appeal", "modern", [
    {"id":"tree_h2_peace_mission_start","minTurn":10,"weight":2,"reqTech":"international_law","condition":"at_peace","aiLocal":true,"title":"A Request for Mediators","subtitle":"The Peacekeepers' Appeal","text":"Diplomats ask your realm to support a peaceful international mission. The council must decide what assistance it can provide.","history":"International peacekeeping missions have sought to support ceasefires and protect civilians under agreed mandates.","whatIf":"What will your realm choose?","choices":[{"label":"Recruit a Civil Mediator","recruitTrack":"civil","note":"Costs {cost} influence. Recruits an eligible civil Great Person.","next":"tree_h2_peace_mission_outcome","delay":5},{"label":"Contribute Civilian Aid","instant":{"gold":-50,"influence":18},"note":"-50 gold, +18 influence.","next":"tree_h2_peace_mission_outcome","delay":5},{"label":"Offer Diplomatic Support","instant":{"influence":10},"note":"+10 influence.","next":"tree_h2_peace_mission_outcome","delay":5}]},
    {"id":"tree_h2_peace_mission_outcome","chainOnly":true,"aiLocal":true,"title":"The Difficult Agreement","subtitle":"The Peacekeepers' Appeal","text":"The negotiators report progress, but local communities need reassurance.","history":"International peacekeeping missions have sought to support ceasefires and protect civilians under agreed mandates.","whatIf":"How will your decision shape the outcome?","choices":[{"label":"Support Civilian Recovery","instant":{"food":-30,"stability":7},"note":"-30 food, +7 stability."},{"label":"Keep Diplomatic Channels Open","instant":{"influence":12,"stability":4},"note":"+12 influence, +4 stability."}]},
  ]),
];

/** Tree metadata for menus and the chronicle: id → { name, era, roots, nodes }. */
export const EVENT_TREE_INDEX = EVENT_TREES.reduce((acc, n) => {
  const t = (acc[n.tree] ??= { id: n.tree, name: n.treeName, era: n.era, roots: [], nodes: [] });
  t.nodes.push(n.id);
  if (!n.chainOnly) t.roots.push(n.id);
  return acc;
}, {});
