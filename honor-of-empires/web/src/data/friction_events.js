/**
 * Friction between nations (27 Dec 2026): quarrels that end in war, in shame, in gold or in friendship, as the ruler
 * chooses. Every nation meets them, computer nations included. They come most often in the early ages, when borders
 * were young and kings took things personally. {partner} is the other nation, {ruler} the leader of yours.
 *
 * A choice may use the ordinary event keys (instant, mod, requires) and `friction`:
 *   opinion   change in what the two think of each other          insult   they now hold a grievance (a just cause for war)
 *   wronged   we hold a grievance against them                    war      we declare war
 *   provoke   chance that they declare war (before their nerve and strength are weighed)
 *   demand    they must answer (REPLY below)                      income   gold in turns of our own income (minus: we pay)
 *   take      gold in turns of our income, taken from them        claim    a claim on their border province
 *   levy      volunteers join our strongest army, enough to win a fair fight
 *   wed       a royal marriage                                    renown   Legacy kept for good
 *   `mood` tells a computer ruler what kind of answer it is: war, firm, peace, greedy, sly.
 */
const EARLY = ['ancient', 'bronze', 'iron', 'medieval'], KINGS = ['bronze', 'iron', 'medieval', 'renaissance'], GUNS = ['renaissance', 'industrial'], LATE = ['modern', 'future'];
const c = (label, note, mood, friction = {}, extra = {}) => ({ label, note, mood, friction, ...extra });
const e = (id, eras, need, title, subtitle, text, choices, extra = {}) => ({ id: 'fr_' + id, friction: true, chainOnly: true, repeats: true, eras, need, title, subtitle, text, choices, ...extra });
const mod = (turns, effects) => ({ mod: { turns, effects } });

export const FRICTION_EVENTS = [
  // ---- the first quarrel of a young nation: always offered to the player at the very start (sim/friction.js)
  e('smoke', ['ancient', 'bronze', 'iron'], 'near', 'Smoke on the Border', 'They Came in the Night',
    'A village of yours burned last night, and the tracks lead to {partner}. The survivors stand in your hall with soot on their faces. Every young man in the valley has already picked up a spear. What do you tell them?', [
      c('We march at dawn', 'War with a just cause. Volunteers join your army, +20% attack for 10 turns', 'war', { war: true, wronged: 25, levy: true, renown: 10 }, mod(10, { attackPct: 20 })),
      c('They will pay for this', 'They must answer', 'firm', { demand: true, wronged: 20 }),
      c('We rebuild', '+6 stability, +10% food for 12 turns', 'peace', { opinion: 4 }, { instant: { stability: 6 }, ...mod(12, { foodPct: 10 }) }),
    ], { opening: true }),
  // ---- the early ages
  e('stolen_bride', ['ancient', 'bronze', 'iron'], 'near', 'The Stolen Bride', 'A Thousand Ships',
    'A prince of {partner} ate at your table for nine days. On the tenth he was gone, and so was the queen. Some say he carried her off. Some say she packed her own chest. Every chief who swore to protect the marriage is waiting for your word.', [
      c('Launch the ships', 'War, +20 Legacy, +12% attack for 15 turns', 'war', { war: true, wronged: 30, renown: 20 }, mod(15, { attackPct: 12 })),
      c('Demand her return', 'They must answer', 'firm', { demand: true, wronged: 15, opinion: -5 }),
      c('Let her go', 'The ships stay home. −6 stability', 'peace', { opinion: 4 }, { instant: { stability: -6 } }),
    ], { weight: 2 }),
  e('runaway_queen', [...EARLY, 'renaissance'], 'near', 'The Queen at Your Gate', 'She Asks for Shelter',
    'Before dawn a woman in a torn cloak asks for the hearth-right of your house. She is the wife of the ruler of {partner}, and she will not go back. Their riders are half a day behind her.', [
      c('Give her shelter', '+15 influence. {partner} may go to war over it', 'firm', { opinion: -25, insult: 25, provoke: .45, renown: 10 }, { instant: { influence: 15 } }),
      c('Send her back', 'They owe you a favor, −4 stability', 'peace', { opinion: 18 }, { instant: { stability: -4 } }),
      c('Name a price', '+1 turn of income. They will remember', 'greedy', { income: 1, opinion: -14, insult: 10, provoke: .15 }),
    ], { weight: 2 }),
  e('cattle_raid', ['ancient', 'bronze', 'iron'], 'near', 'The Night of the Cattle', 'Herds Driven Over the Border',
    'Four hundred head are missing and the tracks lead straight into {partner}. The herders are already sharpening their spears.', [
      c('Ride after them', 'Take back twice what was lost. They may answer with war', 'war', { take: 1, opinion: -18, insult: 12, provoke: .3 }),
      c('Demand payment', 'They must answer', 'firm', { demand: true, wronged: 10 }),
      c('Pay the herders yourself', '−½ turn of income, +3 stability', 'peace', { income: -.5 }, { instant: { stability: 3 } }),
    ]),
  e('border_stones', EARLY, 'near', 'The Moved Stones', 'Someone Has Shifted the Border',
    'Farmers swear that the border stones by {partner} stood three hills further out in their fathers’ time. The stones do look freshly dug.', [
      c('Put them back, with spears', 'You gain a claim on their border land. They may fight', 'firm', { claim: true, opinion: -15, insult: 10, provoke: .25 }),
      c('Walk the border together', '+10 influence, better relations', 'peace', { opinion: 12 }, { instant: { influence: 10 } }),
      c('Pay old men to remember more', 'A claim on their border land, made quietly. −15 influence', 'sly', { claim: true, opinion: -4 }, { instant: { influence: -15 }, requires: { minInfluence: 15 } }),
    ]),
  e('river_dam', EARLY, 'near', 'The River Runs Low', 'They Have Built a Dam',
    'The river that waters your fields has shrunk to a stream. Upstream, {partner} has built a dam of logs and clay. Harvest is two months away.', [
      c('Break the dam', '+10% food for 12 turns. They may go to war', 'war', { opinion: -20, insult: 15, provoke: .35 }, mod(12, { foodPct: 10 })),
      c('Buy the water', '−1 turn of income, +8% food for 12 turns', 'peace', { income: -1, opinion: 8 }, mod(12, { foodPct: 8 })),
      c('Dig your own canals', '−8% food for 8 turns, +10% research for 12 turns', 'peace', {}, { mod: { turns: 10, effects: { foodPct: -6, researchPct: 10 } } }),
    ]),
  e('golden_idol', ['ancient', 'bronze', 'iron'], 'near', 'The Empty Altar', 'The God Has Been Stolen',
    'The great idol is gone from your oldest temple. A trader swears that he saw it, wrapped in sheepskin, in the market of {partner}. The priests say that the harvest will fail until it is home.', [
      c('Bring the god home by force', 'War. +10% attack and defense for 12 turns', 'war', { war: true, wronged: 25, renown: 10 }, mod(12, { attackPct: 10, defensePct: 10 })),
      c('Demand it back', 'They must answer', 'firm', { demand: true, wronged: 15 }),
      c('Cast a new one, in gold', '−1 turn of income, +6 stability', 'peace', { income: -1 }, { instant: { stability: 6 } }),
    ]),
  e('murdered_envoy', [...EARLY, 'renaissance'], 'near', 'The Envoy’s Horse', 'It Came Home Alone',
    'Your envoy to {partner} left with gifts and an escort. His horse has come home with an empty saddle. Their ruler sends regrets and blames robbers.', [
      c('An envoy’s blood is war', 'War with a just cause. +8% attack for 12 turns', 'war', { war: true, wronged: 35 }, mod(12, { attackPct: 8 })),
      c('Demand a blood price', 'They must answer', 'firm', { demand: true, wronged: 20, opinion: -8 }),
      c('Accept the story', '−3 stability. Peace holds', 'peace', { opinion: 5 }, { instant: { stability: -3 } }),
    ]),
  e('exiled_prince', KINGS, 'near', 'The Prince Without a Throne', 'He Promises Everything',
    'The rightful heir of {partner}, or so he says, kneels in your hall. Lend him an army, he promises, and you will have a friend on that throne and a province for your trouble.', [
      c('Back his claim', '−1 turn of income. You gain a claim on their land; war is likely', 'war', { income: -1, claim: true, opinion: -30, insult: 25, provoke: .55 }),
      c('Keep him as a guest', '+12 influence. They are uneasy', 'sly', { opinion: -10, provoke: .08 }, { instant: { influence: 12 } }),
      c('Hand him over', 'They are in your debt. −5 stability', 'peace', { opinion: 22, income: .5 }, { instant: { stability: -5 } }),
    ]),
  e('hunting_accident', KINGS, 'near', 'The Hunting Accident', 'An Arrow in the Forest',
    'Your heir rode out to hunt with the nobles of {partner} and came back under a cloak. An accident, they say. Your marshal has found the arrow. It was not a hunting arrow.', [
      c('Avenge the heir', 'War. +10% attack for 12 turns', 'war', { war: true, wronged: 35 }, mod(12, { attackPct: 10 })),
      c('Demand the archer', 'They must answer', 'firm', { demand: true, wronged: 20 }),
      c('Bury the arrow with the boy', '−5 stability, +10 influence for your restraint', 'peace', { opinion: 8 }, { instant: { stability: -5, influence: 10 } }),
    ]),
  e('wedding_blood', ['iron', 'medieval'], 'near', 'Blood at the Wedding', 'It Began with a Song',
    'The feast was meant to join your house to {partner}. Then somebody sang the wrong song about an old battle. Eleven guests are dead, and nobody agrees who drew first.', [
      c('Finish what the feast began', 'War. +5 stability', 'war', { war: true, wronged: 20 }, { instant: { stability: 5 } }),
      c('Marry them anyway', '−20 influence. A royal marriage, and a grudge buried', 'peace', { wed: true, opinion: 20 }, { instant: { influence: -20 }, requires: { minInfluence: 20 } }),
      c('Bar the doors and count the dead', 'Relations suffer', 'firm', { opinion: -15, insult: 8, wronged: 8, provoke: .1 }),
    ]),
  e('two_sworn_towns', EARLY, 'near', 'The Town with Two Masters', 'Both of You Were Sworn to Protect It',
    'A border town swore loyalty to you, and to {partner}, in the same winter. Now both of you have sent tax collectors, and they have met at the gate.', [
      c('Draw swords at the gate', 'You gain a claim on their border land. They may fight', 'firm', { claim: true, opinion: -16, insult: 10, provoke: .3 }),
      c('Share the taxes', 'Better relations, +½ turn of income', 'peace', { opinion: 10, income: .5 }),
      c('Let the town choose', '+12 influence', 'peace', { opinion: 2 }, { instant: { influence: 12 } }),
    ]),
  e('pirate_haven', ['bronze', 'iron', 'medieval', 'renaissance'], 'sea', 'The Friendly Harbor', 'Pirates Pay Their Dues There',
    'Every ship you lost this year was sold in one harbor, and it flies the colors of {partner}. Their harbor master pays taxes on it, in full and on time.', [
      c('Burn the harbor', 'War. Plunder worth 1 turn of income', 'war', { war: true, take: 1, wronged: 20 }),
      c('Demand that they hang', 'They must answer', 'firm', { demand: true, wronged: 12 }),
      c('Hire the pirates', '−1 turn of income, +20% naval strength for 15 turns', 'sly', { income: -1, opinion: -4 }, mod(15, { navalPct: 20 })),
    ]),
  // ---- faith and crowns
  e('killed_preacher', ['iron', 'medieval', 'renaissance'], 'faith', 'The Preacher on the Road', 'He Would Not Stop Talking',
    'A preacher of your faith was killed in a market of {partner}. Pilgrims are already calling him a saint, and calling for an army.', [
      c('Take up his cause', 'War against another faith. +12% attack for 12 turns', 'war', { war: true, wronged: 25, renown: 10 }, mod(12, { attackPct: 12 })),
      c('Demand justice', 'They must answer', 'firm', { demand: true, wronged: 15 }),
      c('Build him a shrine at home', '−½ turn of income, +7 stability', 'peace', { income: -.5 }, { instant: { stability: 7 } }),
    ]),
  e('empty_throne', ['medieval', 'renaissance'], 'near', 'An Empty Throne', 'Your Grandmother Was Born There',
    'The ruler of {partner} has died without a son. Your lawyers have found that your grandmother was his aunt. It is a good claim. It is also exactly the sort of claim that starts wars.', [
      c('Claim the crown', 'War. You gain a claim on their land', 'war', { war: true, claim: true }),
      c('Sell the claim', '+1½ turns of income', 'greedy', { income: 1.5, opinion: -5 }),
      c('Wish the new ruler well', '+10 influence, better relations', 'peace', { opinion: 15 }, { instant: { influence: 10 } }),
    ]),
  e('window', ['renaissance'], 'near', 'Out of the Window', 'The Envoys Landed in Something Soft',
    'Your envoys to {partner} gave a short speech and left by a high window. All three survived, thanks to a dung heap. Every court is laughing, and not at them.', [
      c('Answer with cannon', 'War. +8% attack for 12 turns', 'war', { war: true, wronged: 25 }, mod(12, { attackPct: 8 })),
      c('Demand an apology, in writing', 'They must answer', 'firm', { demand: true, wronged: 10 }),
      c('Laugh along', '+15 influence, −3 stability', 'peace', { opinion: 10 }, { instant: { influence: 15, stability: -3 } }),
    ]),
  // ---- guns and flags
  e('rival_flags', GUNS, 'near', 'Two Flags on One Beach', 'Both Captains Claim It',
    'Your captain and a captain of {partner} planted flags on the same shore within the hour. Both have guns. Both have written home.', [
      c('Back your captain', '+12% trade for 15 turns. They may fight', 'firm', { opinion: -16, insult: 10, provoke: .3 }, mod(15, { tradePct: 12 })),
      c('Split the coast', 'Better relations, +6% trade for 15 turns', 'peace', { opinion: 10 }, mod(15, { tradePct: 6 })),
      c('Sell your half', '+1 turn of income, −8 influence', 'greedy', { income: 1, opinion: 6 }, { instant: { influence: -8 } }),
    ]),
  e('telegram', ['industrial'], 'near', 'The Telegram', 'It Was Not Meant for You',
    'Your codebreakers lay a slip of paper on the desk. In it, {partner} offers a neighbor of yours a piece of your country in return for an attack.', [
      c('Publish it and march', 'War. +10% attack for 15 turns, +8 stability', 'war', { war: true, wronged: 35 }, { ...mod(15, { attackPct: 10 }), instant: { stability: 8 } }),
      c('Confront their ambassador', 'They must answer', 'firm', { demand: true, wronged: 20 }),
      c('Keep reading their mail', '+25 influence. They never know', 'sly', {}, { instant: { influence: 25 } }),
    ]),
  e('shots_parade', ['industrial'], 'near', 'Shots at the Parade', 'The Car Took a Wrong Turn',
    'The heir to your state was shot in an open car. The gunman is nineteen, and his pistol came from an officer of {partner}. Every general in your capital has already packed.', [
      c('Mobilize', 'War. +12% attack for 12 turns', 'war', { war: true, wronged: 40 }, mod(12, { attackPct: 12 })),
      c('Send an ultimatum', 'They must answer', 'firm', { demand: true, wronged: 25, opinion: -10 }),
      c('Hold a funeral, not a war', '+25 influence, −6 stability', 'peace', { opinion: 6, renown: 15 }, { instant: { influence: 25, stability: -6 } }),
    ], { weight: 2 }),
  // ---- the race for supremacy
  e('wire', LATE, 'near', 'Incident at the Wire', 'Twelve Minutes of Shooting',
    'A patrol lost its way in the dark, or did not. After twelve minutes there are dead on both sides of the border with {partner}, and two very different videos of it.', [
      c('Strike the outpost', '+4 stability. They may go to war', 'war', { opinion: -25, insult: 20, provoke: .3 }, { instant: { stability: 4 } }),
      c('Demand an inquiry', 'They must answer', 'firm', { demand: true, wronged: 12 }),
      c('Pick up the red telephone', '+20 influence, better relations', 'peace', { opinion: 10 }, { instant: { influence: 20 } }),
    ]),
  e('spy_plane', LATE, 'near', 'Something Fell from the Sky', 'It Has Their Serial Numbers on It',
    'The wreck in the field is a spy plane, and it belongs to {partner}. They say that it was watching the weather.', [
      c('Show the pilot on television', '+30 influence. Relations break', 'firm', { opinion: -22, insult: 8, provoke: .1 }, { instant: { influence: 30 } }),
      c('Take the wreck apart', '+15% research for 12 turns', 'sly', { opinion: -8 }, mod(12, { researchPct: 15 })),
      c('Give it back, quietly', 'They owe you one', 'peace', { opinion: 14 }),
    ]),
  e('cut_cable', LATE, 'near', 'The Cut Cable', 'An Anchor, They Say',
    'The cable that carries a third of your trade was cut last night. A freighter from {partner} dragged its anchor over it, twice, in a straight line.', [
      c('Seize the ship', 'Take 1 turn of income. They may go to war', 'war', { take: 1, opinion: -22, insult: 15, provoke: .22 }),
      c('Demand compensation', 'They must answer', 'firm', { demand: true, wronged: 12 }),
      c('Lay two new ones', '−1 turn of income, +10% trade for 15 turns', 'peace', { income: -1 }, mod(15, { tradePct: 10 })),
    ]),
  e('blind_satellite', ['future'], 'near', 'The Blind Satellite', 'Somebody Switched Off the Sky',
    'For six minutes every eye you have in orbit went dark. The signal came from a station of {partner}. It may have been a test. It may have been a rehearsal.', [
      c('Do not wait for the next one', 'War. +10% attack for 10 turns', 'war', { war: true, wronged: 25 }, mod(10, { attackPct: 10 })),
      c('Demand the truth', 'They must answer', 'firm', { demand: true, wronged: 15 }),
      c('Harden everything', '−1½ turns of income, +15% defense for 20 turns', 'peace', { income: -1.5 }, mod(20, { defensePct: 15 })),
    ]),
  e('helium_convoy', ['future'], 'near', 'The Missing Convoy', 'Eleven Tankers of Helium-3',
    'Eleven tankers left the Moon and two arrived. The other nine are docked at a yard of {partner}, being repainted.', [
      c('Take them back', 'Take 1½ turns of income. They may go to war', 'war', { take: 1.5, opinion: -25, insult: 18, provoke: .3 }),
      c('Demand payment', 'They must answer', 'firm', { demand: true, wronged: 15 }),
      c('Propose a lunar treaty', '+30 influence, better relations', 'peace', { opinion: 14, renown: 10 }, { instant: { influence: 30 } }),
    ]),
  // ---- what the other side sees when a demand arrives
  e('answer', [], 'none', 'A Demand', 'They Are Waiting for an Answer',
    'An envoy of {partner} stands in your hall and will not sit down. {matter} His ruler wants satisfaction, and wants it now.', [
      c('Give them what they want', '−1 turn of income. Peace holds', 'peace', { income: -1, gives: true, opinion: 12, soothe: true }, { instant: { stability: -2 } }),
      c('Offer words, not gold', '−20 influence. It may not be enough', 'sly', { provoke: .25, opinion: -4 }, { instant: { influence: -20 }, requires: { minInfluence: 20 } }),
      c('Throw him out', '+4 stability. They will probably fight', 'war', { opinion: -15, insult: 10, provoke: .6 }, { instant: { stability: 4 } }),
    ], { repeats: true, reply: true }),
];
/** The painting each quarrel is shown with. */
const ART = {'smoke': 'tree_horse_raiders', 'stolen_bride': 'evt_sea_peoples', 'runaway_queen': 'evt_wandering_storyteller', 'cattle_raid': 'tree_h2_lost_herd_start', 'border_stones': 'tree_border_envoys', 'river_dam': 'tree_h_river_start', 'golden_idol': 'evt_ancient_sacred_grove', 'murdered_envoy': 'tree_kadesh_envoy', 'exiled_prince': 'tree_successor_council', 'hunting_accident': 'tree_horse_riders', 'wedding_blood': 'evt_medieval_fair', 'two_sworn_towns': 'tree_h2_charter_town_start', 'pirate_haven': 'tree_h_galleon_start', 'killed_preacher': 'chain_faith_dispute', 'empty_throne': 'tree_successor_regent', 'window': 'tree_print_debate', 'rival_flags': 'tree_navigator_rival', 'telegram': 'evt_industrial_telegraph', 'shots_parade': 'tree_greatwar_sarajevo', 'wire': 'tree_modern_rivalry', 'spy_plane': 'tree_ww2_cuba', 'cut_cable': 'tree_h_cable_start', 'blind_satellite': 'tree_silent_relay_watch', 'helium_convoy': 'tree_belt_charter_routes', 'answer': 'tree_border_envoys'};
for (const x of FRICTION_EVENTS) x.art = ART[x.id.slice(3)];
export const FRICTION_ANSWER = 'fr_answer';
