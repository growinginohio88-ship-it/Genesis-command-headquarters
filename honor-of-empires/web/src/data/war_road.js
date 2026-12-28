/**
 * The road to the Second World War, and out of it (CEO, 27 Dec 2026). Only campaigns that open in 1930 walk it.
 *
 * Every matter has its dates (`years`), the nation that decides (`by`) and usually another it concerns (`with`). The player
 * decides whenever his nation is asked. A computer ruler mostly does what was done (`fate`: the odds of each choice), but
 * not always: the republic may hold, a border may stay closed, a war may never come. `needs` names an earlier turn of events.
 *
 * Writing rules: no living or historical person is named; aggressors get their reasons but no praise; the crimes of the age
 * are called crimes, in the history line, and are never a choice.
 */
const c = (label, note, extra = {}) => ({ label, note, ...extra });
const mod = (turns, effects) => ({ mod: { turns, effects } });
const W = (id, years, by, withWhom, title, subtitle, text, art, fate, choices, extra = {}) => ({ id: `wr_${id}`, years, by, with: withWhom, title, subtitle, text, art, fate, choices, friction: true, road: true, chainOnly: true, repeats: true, ...extra });

export const WAR_ROAD = [
  W('crash', [1930, 1930.4], '*player', null, 'The Crash', 'The Banks Have Closed Their Doors',
    'It began on one exchange, on one afternoon. Now factories stand still on every continent, wheat is burned in the fields, and men in good coats wait in line for soup. For four years every nation will earn less. What you do now decides how yours comes through it.',
    'tree_h2_factory_fire_start', [1, 0, 0], [
      c('Put people to work', '+20% building speed for 12 turns. +6 stability', { instant: { stability: 6 }, ...mod(12, { buildSpeed: 20, goldPct: -4 }) }),
      c('Balance the budget', '+10% gold for 12 turns. −8 stability', { instant: { stability: -8 }, ...mod(12, { goldPct: 10 }) }),
      c('Shut out foreign goods', '+6% gold for 12 turns, −30% trade', { ...mod(12, { goldPct: 6, tradePct: -30 }) }),
    ], { history: 'World trade fell by two thirds between 1929 and 1933. In Germany and the United States one worker in four had no job.' }),

  W('spain_republic', [1931.2, 1931.5], 'Kingdom of Spain', null, 'The King Packs His Bags', 'Crowds in the Capital',
    'The cities have voted against the crown. The guards no longer salute, and a car with drawn curtains is waiting at the garden gate.', 'tree_ww2_republic', [.92, .08], [
      c('Proclaim the republic', 'Spain becomes a republic. +20 influence', { instant: { influence: 20 }, road: { government: 'democratic_republic', ideology: 'IDEO_LIBERALISM', name: 'Spanish Republic' } }),
      c('Hold the palace', '−15 stability', { instant: { stability: -15 } }),
    ], { history: 'The king left Spain on 14 April 1931. The republic lasted five years before the generals rose.' }),

  W('weimar', [1932.9, 1933.3], 'German Reich', null, 'The Republic Is Dying', 'Torches Under the Gate',
    'Six million are out of work. Men in brown shirts and men with red armbands shoot at each other in the streets, and parliament has not passed a law in months. The conservatives say they can hire the loudest of them as chancellor and keep him on a leash.', 'tree_ww2_republic', [.84, .08, .08], [
      c('Hand them the government', 'The republic ends. +15% attack and +20% building speed for 20 turns. The world grows afraid of you', { instant: { stability: 8 }, ...mod(20, { attackPct: 15, buildSpeed: 20 }), road: { government: 'military_junta', ideology: 'IDEO_NATIONALISM', temper: .95, flag: 'reich', dread: -15 } }),
      c('Defend the republic', '−10 stability, +40 influence. The road to war closes', { instant: { stability: -10, influence: 40 }, road: { flag: 'republic', renown: 40 } }),
      c('Let the army rule', 'Generals govern. +10% defense for 20 turns, −5 stability', { instant: { stability: -5 }, ...mod(20, { defensePct: 10 }), road: { government: 'military_junta', ideology: 'IDEO_NATIONALISM', temper: .75, flag: 'reich' } }),
    ], { history: 'On 30 January 1933 the National Socialists were handed the chancellery. Within months every other party was banned. The war they began killed tens of millions, and they murdered six million Jews and millions of others.' }),

  W('rearm', [1935.15, 1935.5], 'German Reich', 'French Third Republic', 'The Treaty Is Torn Up', 'Twelve New Divisions',
    'A hundred thousand men, no aircraft, no tanks, no submarines: so says the treaty of 1919. The staff has a different list ready. {partner} will protest. The question is whether it will do more than that.', 'tree_coalition_mobilization', [.9, .1], [
      c('Rearm in the open', 'New divisions, tanks and an air force. Relations with {partner} suffer', { road: { raise: { rifle_division: 5, light_tank_reg: 2, fighter_wing: 3, submarine: 2 }, grudge: -20 } }),
      c('Keep to the treaty', '+20 influence. Relations improve', { instant: { influence: 20 }, friction: { opinion: 15 } }),
    ], { needs: 'reich', history: 'Germany announced conscription and an air force in March 1935. Britain answered with a naval treaty.' }),

  W('rhineland', [1936.1, 1936.4], 'German Reich', 'French Third Republic', 'Across the Bridges', 'Three Battalions on Bicycles',
    'No German soldier may stand west of the Rhine. Three battalions are waiting at the bridges, with sealed orders to turn back if a single French company comes the other way. {partner} has a hundred divisions on paper.', 'tree_greatwar_august', [.9, .1], [
      c('March in', '+30 influence, +8 stability. {partner} may fight', { instant: { influence: 30, stability: 8 }, friction: { opinion: -20, provoke: .08 } }),
      c('Stay on your side', '−6 stability', { instant: { stability: -6 } }),
    ], { needs: 'reich', history: 'The troops marched in on 7 March 1936. Nobody stopped them.' }),

  W('spain_rising', [1936.5, 1936.8], 'Spanish Republic|Kingdom of Spain', null, 'The Generals Rise', 'Radio Silence from Morocco',
    'The garrisons in Africa have mutinied, and half of those at home have joined them. The unions want rifles tonight. The generals say that they only want order.', 'tree_ww2_coup', [.45, .55], [
      c('Arm the workers', 'The republic fights on. −20 stability, −25% gold for 9 turns, +25% manpower', { instant: { stability: -20 }, ...mod(9, { goldPct: -25, manpowerPct: 25 }), road: { ideology: 'IDEO_SOCIALISM' } }),
      c('Join the generals', 'A military state. −15 stability, −25% gold for 9 turns', { instant: { stability: -15 }, ...mod(9, { goldPct: -25, attackPct: 10 }), road: { government: 'military_junta', ideology: 'IDEO_NATIONALISM', name: 'Spanish State' } }),
    ], { history: 'The civil war lasted until 1939 and cost about half a million lives. Germany and Italy sent aircraft to one side, the Soviet Union sent tanks to the other.' }),

  W('axis', [1936.8, 1937.2], 'German Reich', 'Kingdom of Italy', 'An Axis', 'Two Flags on One Balcony',
    'Italy has quarreled with the League and has no friends left. Its foreign minister has come by train and talks of a line from Berlin to Rome, around which Europe may turn.', 'tree_ww2_sides', [.9, .1], [
      c('Sign the alliance', 'Alliance with {partner}', { road: { ally: true } }),
      c('Trade, nothing more', '+½ turn of income. Relations improve', { friction: { income: .5, opinion: 10 } }),
    ], { needs: 'reich', history: 'The two governments spoke of an axis in November 1936 and signed a military alliance in May 1939.' }),

  W('austria', [1938.15, 1938.35], 'German Reich', 'Republic of Austria', 'The Border Posts Come Down', 'A Telegram Dictated in Berlin',
    'Your men in Vienna have done their work. A telegram that asks you to restore order there has already been written, by you. {partner} has eight divisions and no allies.', 'tree_greatwar_august', [.9, .05, .05], [
      c('March in', '{partner} becomes part of your country', { road: { annex: true, dread: -12 } }),
      c('Demand a friendly government', 'Alliance with {partner}', { road: { ally: true } }),
      c('Leave them in peace', '+25 influence', { instant: { influence: 25 }, friction: { opinion: 15 } }),
    ], { needs: 'reich', history: 'German troops entered Austria on 12 March 1938. Arrests and attacks on Jews began the same night.' }),

  W('west_munich', [1938.5, 1938.65], 'British Empire|French Third Republic', 'Czechoslovakia', 'Peace for Our Time?', 'A Quarrel in a Faraway Country',
    'Berlin wants the mountain rim of {partner}, where three million speak German and where all the forts are. The bill for a war lies on your desk. So does a pen.', 'tree_ww2_munich', [1, 0], [
      c('Sign the paper', '+10 stability. {partner} stands alone', { instant: { stability: 10 }, road: { flag: 'munich' } }),
      c('Stand by {partner}', 'Alliance with {partner}. If they are attacked, you are at war', { road: { ally: true, renown: 30 } }),
    ], { needs: 'reich', playerOnly: true, history: 'Britain and France signed at Munich on 30 September 1938. Czechoslovakia was not in the room.' }),
  W('prague', [1938.7, 1938.95], 'German Reich', 'Czechoslovakia', 'The Mountain Rim', 'First the Forts, Then the Rest',
    '{partner} has the best forts in Europe and thirty-five divisions behind them. Take the forts at a conference table, and the rest is an open field.', 'tree_ww2_munich', [.85, .08, .07], [
      c('Take it at the table', 'You receive Prague without a battle, unless somebody stands by them', { road: { friends: 'Kingdom of Hungary', cede: ['558'], dread: -12 } }),
      c('Take it by force', 'War with {partner}', { friction: { war: true, wronged: 15 } }),
      c('Let it go', '−8 stability', { instant: { stability: -8 } }),
    ], { needs: 'reich', history: 'The border lands went to Germany in October 1938. In March 1939 German troops were in Prague.' }),

  W('guarantee', [1939.2, 1939.35], 'British Empire', 'Republic of Poland', 'A Promise to Warsaw', 'This Far and No Farther',
    'The paper from Munich lasted six months. {partner} is next, everybody knows it. A promise might stop the war. It might also bring it.', 'evt_global_summit', [.9, .1], [
      c('Give your word', 'Alliance with {partner}', { road: { ally: true, renown: 15 } }),
      c('Keep your hands free', '−10 influence', { instant: { influence: -10 } }),
    ], { needs: 'reich', history: 'Britain guaranteed Polish independence on 31 March 1939.' }),

  W('pact', [1939.6, 1939.66], 'German Reich', 'Soviet Union', 'A Pact With the Enemy', 'A Map and a Blue Pencil',
    'For six years each of you has called the other the enemy of mankind. Now a crimson carpet is laid out at the airfield of {partner}. There is a treaty, and there is a second paper that nobody may ever speak of, with a line across Poland.', 'tree_ww2_plot', [.92, .08], [
      c('Sign both papers', 'No war with {partner} for two years. Poland is divided between you', { road: { truce: 11, flag: 'partition' } }),
      c('Tear them up', 'You stay enemies', { friction: { opinion: -10 } }),
    ], { needs: 'reich', history: 'The pact was signed on 23 August 1939. The secret protocol divided eastern Europe. Moscow denied that it existed until 1989.' }),

  W('partition', [1939.75, 1939.95], 'Soviet Union', 'Republic of Poland', 'The Second Half', 'Seventeen Days Later',
    'The army of {partner} is fighting for its life in the west. The secret paper says that the east is yours, if you come and take it.', 'tree_coalition_mobilization', [.92, .08], [
      c('Cross the border', 'War with {partner}', { friction: { war: true, wronged: 10 } }),
      c('Stay where you are', '+20 influence', { instant: { influence: 20 } }),
    ], { needs: 'partition', history: 'The Red Army entered Poland on 17 September 1939.' }),
  W('baltic', [1940.4, 1940.6], 'Soviet Union', 'Lithuania', 'Three Small Republics', 'New Governments by Tuesday',
    'The bases are already yours. Three governments on the Baltic have been told to resign, and three lists of their successors are ready.', 'tree_frontier_council', [.9, .1], [
      c('Take all three', 'Estonia, Latvia and Lithuania become part of your country', { road: { annexAll: 'Estonia|Latvia|Lithuania', dread: -8 } }),
      c('Be content with the bases', 'Relations improve', { friction: { opinion: 10 } }),
    ], { history: 'The three states were annexed in August 1940. They were free again in 1991.' }),

  W('italy_in', [1940.42, 1940.5], 'Kingdom of Italy', 'German Reich', 'A Seat at the Table', 'A Few Thousand Dead',
    'France is falling, or so says {partner}. Your generals want two more years. Your ministers want to be there when the map is drawn.', 'tree_ww2_sides', [.85, .15], [
      c('Enter the war', 'War with every enemy of {partner} next door to you', { road: { joinWar: 2 } }),
      c('Stay out', '+30 influence, +10 stability', { instant: { influence: 30, stability: 10 } }),
    ], { ally: true, history: 'Italy declared war on France and Britain on 10 June 1940.' }),
  W('tripartite', [1940.7, 1940.85], 'Empire of Japan', 'German Reich', 'Three Signatures', 'The New Order',
    'Oil comes from America, rubber from Malaya, and the war in China eats both. {partner} offers a pact: whoever enters the war against one of you will face all three.', 'evt_global_summit', [.88, .12], [
      c('Sign', 'Alliance with {partner}', { road: { ally: true } }),
      c('Talk to the Americans', '+30 influence', { instant: { influence: 30 } }),
    ], { needs: 'reich', history: 'Germany, Italy and Japan signed on 27 September 1940.' }),
  W('lend', [1941.1, 1941.3], 'United States', 'British Empire', 'The Garden Hose', 'If Your Neighbor’s House Is on Fire',
    '{partner} is broke. It can fight on, but it cannot pay. Congress does not want a war. It might agree to a loan of ships, tanks and flour.', 'cf_hormuz_turn', [.9, .1], [
      c('Lend them what they need', '−1 turn of income, all of it to {partner}. +40 influence', { instant: { influence: 40 }, friction: { income: -1, gives: true, opinion: 30 } }),
      c('Cash only', '+½ turn of income', { friction: { income: .5, opinion: -10 } }),
    ], { withAtWar: true, history: 'Lend-Lease sent goods worth 50 billion dollars to thirty-eight countries.' }),

  W('uranium', [1939.65, 1941.9], 'United States|British Empire|Soviet Union|German Reich', null, 'A Letter About Uranium', 'One Bomb, One Harbor',
    'Some of the best physicists alive have written to you. They believe that a few pounds of a rare metal could destroy a harbor, and that others are working on it too. It would cost as much as the car industry.', 'tree_ww2_uranium', [.8, .2], [
      c('Build it in secret', '−20% gold for 18 turns. In 1945 you will know how to split the atom', { ...mod(18, { goldPct: -20 }), road: { flag: 'uranium', later: 'wr_atom' } }),
      c('File the letter', '+10% research for 10 turns', { ...mod(10, { researchPct: 10 }) }),
    ], { history: 'The letter reached Washington in October 1939. The project employed 130,000 people, and most of them did not know what they were building.' }),
  W('atom', [1945.5, 1945.6], '*flag:uranium', null, 'A Second Sunrise', 'Fused Sand in the Desert',
    'At half past five in the morning the desert was brighter than noon. The sand under the tower has turned to green glass. Nobody cheered for long.', 'tree_ww2_bomb', [1, 0], [
      c('It is ours', 'You learn Nuclear Fission', { instant: { influence: 30 }, road: { learn: 'nuclear_fission' } }),
      c('Share it with the world', 'You learn Nuclear Fission. +80 influence, and everyone thinks better of you', { instant: { influence: 80 }, road: { learn: 'nuclear_fission', dread: 10, renown: 40 } }),
    ], { needs: 'uranium', history: 'The first test took place on 16 July 1945. Three weeks later two cities were destroyed, and more than 200,000 people died by the end of the year.' }),

  W('nations', [1945.75, 1945.95], '*strong', null, 'We the Peoples', 'Fifty Chairs in San Francisco',
    'The League is a row of empty desks by a lake. The survivors want something with teeth, and with everybody in it.', 'evt_global_summit', [1, 0], [
      c('Found it together', 'The League of Nations becomes the United Nations. Every nation joins', { instant: { influence: 40 }, road: { unitedNations: true } }),
      c('Trust your own strength', '+10% defense for 20 turns', { ...mod(20, { defensePct: 10 }) }),
    ], { history: 'The charter of the United Nations came into force on 24 October 1945.' }),
  W('raj', [1947, 1948.5], 'British Empire', 'British Raj', 'Midnight', 'Three Hundred Years Are Enough',
    '{partner} sent two and a half million men to the war. It will not send another tax. The last viceroy has brought a calendar with one date circled.', 'tree_modern_reconstruction', [.92, .08], [
      c('Go in peace', '{partner} becomes the free Republic of India, and a friend', { instant: { influence: 40 }, road: { free: 'Republic of India', government: null } }),
      c('Hold on', '−15 stability. They will not forget it', { instant: { stability: -15 }, friction: { opinion: -40 } }),
    ], { history: 'India and Pakistan became independent in August 1947. The partition drove fourteen million people from their homes and killed up to a million.' }),
  W('atlantic', [1948.5, 1950], 'United States', 'French Third Republic', 'A Curtain Across Europe', 'An Attack on One',
    'The wartime allies no longer speak to each other. The west of Europe asks for a promise in writing that you will not go home again.', 'tree_modern_rivalry', [.92, .08], [
      c('Give the promise', 'You found a defense pact of the Atlantic nations', { road: { pact: ['Atlantic Pact', 'United States|British Empire|French Third Republic|Dominion of Canada|Kingdom of Italy|Kingdom of the Netherlands|Kingdom of Belgium|Kingdom of Norway|Kingdom of Denmark|Kingdom of Iceland|Portuguese Republic|Luxembourg'] } }),
      c('Bring the boys home', '+1 turn of income', { friction: { income: 1 } }),
    ], { history: 'Twelve nations signed the North Atlantic Treaty on 4 April 1949.' }),
];
/** The card of a nation that watches an attack in these years: it may go to war for the victim. */
export const ROAD_WATCH = { id: 'wr_watch', title: 'A War Abroad', subtitle: 'The World Looks to You', art: 'cf_watch', friction: true, conflict: true, role: 'watch', chainOnly: true, repeats: true,
  text: '{other} has attacked {partner}. The ambassador of {partner} has been in your waiting room since dawn. He has not taken off his coat.', choices: [
    c('Go to war for {partner}', 'War with {other}', { mood: 'war', friction: { war: true, on: 'other', renown: 30 } }),
    c('Send arms and money', '−1 turn of income, all of it to {partner}', { mood: 'firm', friction: { income: -1, gives: true, opinion: 25 } }),
    c('Sell to both', '+½ turn of income', { mood: 'greedy', friction: { income: .5 } }),
    c('Condemn it, and stay out', '+10 influence', { mood: 'peace', instant: { influence: 10 } }),
  ] };
export const WAR_ROAD_EVENTS = [...WAR_ROAD, ROAD_WATCH];
/** What the player hears when somebody else's war begins. {other} attacks, {partner} is attacked. */
export const WAR_CRIES = {
  cf_encircle: '{other} has ringed the red hills of {partner} with blockhouses and moves in village by village. A runner has slipped through the lines with a letter for you, sewn into his shoe.',
  cf_mukden: 'A few sticks of dynamite went off beside a railway, and by morning {other} held the city. {partner} asks the League for judgment, and you for something faster.',
  cf_chaco: 'Two poor countries are fighting over a desert where the thirst kills more men than the guns. {partner} says there may be oil under it. So does {other}.',
  cf_abyssinia: 'Bombers of {other} fly over villages where nobody has ever seen an aircraft. The emperor of {partner} stands before the League in a black cape and asks what the promises were worth.',
  cf_marcopolo: 'A soldier was missing after a night exercise near an old stone bridge. He was back within the hour. {other} attacked all the same, and {partner} will not give way again.',
  cf_danzig: 'At a quarter to five in the morning an old battleship opened fire. {other} is pouring into {partner} on three sides. This is the war everybody promised would never come again.',
  cf_winter: '{other} has crossed the border with half a million men. {partner} meets them on skis, dressed in white, and in the long night nobody hears them come.',
  cf_weser: 'Coal ships in the harbors turned out to be full of soldiers. {other} has landed along the whole coast of {partner}, and one old fort is still firing.',
  cf_sickle: 'Gliders landed on the roof of the strongest fort in the world. {other} is through {partner} faster than the reports arrive, and the tanks are said to be somewhere in the forest.',
  cf_greece: 'The ultimatum came at three in the morning, and the answer was one word. {other} is climbing the mountains of {partner} in the rain, and it is not going well.',
  cf_balkan: 'The officers of {partner} tore up a treaty two days old, and the crowds danced in the streets. Now {other} is bombing the capital.',
  cf_barbarossa: 'Three million soldiers of {other} crossed the border of {partner} before sunrise. There was no declaration. It is the largest invasion there has ever been.',
  cf_pearl: 'On a quiet Sunday morning the aircraft of {other} came in over the mountains. The battleships of {partner} are burning at their moorings.',
  cf_kurile: '{other} is landing on the northern islands while {partner} is already on its knees. The fishermen were given a day to pack.',
};
