/* Ambitions, the chronicle, the Empire Handbook and coach marks (0.20). Pure data and small helpers; game_ui.mjs draws them.
   Missions are optional goals read live from the state; claimed rewards are recorded per nation. */
import { TECHS, ERAS } from '../data/rules.js';
import { knows } from '../sim/effects.js';
import { pairKey } from '../sim/util.js';
import { legacyScoreForCiv } from '../sim/legacy_score.js';

const mine = (st, pid) => Object.values(st.territories).filter(t => t.owner === pid);
const techCount = (st, pid) => TECHS.filter(t => knows(st, pid, t.id)).length;

/** Each ambition: id, name, hint, and progress(st, pid) → [have, need]. Done when have >= need. */
export const AMBITIONS = [
  { id:'found_gov',name:'Establish your government',hint:'Choose a government in Realm → Government, then its leader.',reward:{gold:15},progress:(st,p)=>[st.civilizations[p].foundingGovernmentChosen||st.turn>0||(st.settings?.startEra??'ancient')!=='ancient'?1:0,1] },
  { id:'found_army',name:'Raise your first army',hint:'Train and raise a field army.',reward:{food:15,gold:10},progress:(st,p)=>[Object.values(st.armies||{}).some(a=>a.owner===p)?1:0,1] },
  { id:'found_faith',name:'Establish your faith',hint:'Adopt a faith from Realm → Religion.',reward:{food:20},progress:(st,p)=>[st.civilizations[p].faith?1:0,1] },
  { id:'found_council',name:'Convene your council',hint:'Appoint your first councillor.',reward:{influence:5},progress:(st,p)=>[Object.values(st.councils?.[p]||{}).some(Boolean)?1:0,1] },
  { id: 'roots', name: 'Put down roots', hint: 'Settle land next to your own. Gold-starred sites are the best.', progress: (st, p) => [mine(st, p).length, 5] },
  { id: 'cities', name: 'A land of cities', hint: 'Cities grow where you build and rule well. Manage a city to see what it can build.', progress: (st, p) => [mine(st, p).filter(t => st.cities[t.id] && !st.cities[t.id].ruins).length, 3] },
  { id: 'scholars', name: 'Scholars of the realm', hint: 'Research a few technologies. Each opens a new way to build or rule.', progress: (st, p) => [techCount(st, p), 8] },
  { id: 'roads', name: 'Roads between cities', hint: 'Roads move armies faster and carry trade. Build them in your territories.', progress: (st, p) => [mine(st, p).filter(t => t.roads > 0).length, 4] },
  { id: 'friends', name: 'A friend abroad', hint: 'Open Diplomacy and make an alliance with a neighbor.', progress: (st, p) => [Object.keys(st.civilizations).some(c => c !== p && st.diplomacy[pairKey(p, c)]?.status === 'alliance') ? 1 : 0, 1] },
  { id: 'faith', name: 'A people of faith', hint: 'Faith binds your people. Realm → Religion when it opens.', progress: (st, p) => [st.civilizations[p].faith ? 1 : 0, 1] },
  { id: 'host', name: 'Raise a host', hint: 'Recruit troops in a city, then raise an army from them.', progress: (st, p) => [Object.values(st.armies).filter(a => a.owner === p).length, 2] },
  { id: 'people', name: 'A growing people', hint: 'Food and peace make people. Feed your lands and keep them calm, and your nation grows.', progress: (st, p) => [Math.round(mine(st, p).reduce((n, t) => n + (t.pop || 0), 0)), 200] },
  { id: 'age', name: 'Enter a new age', hint: 'Research the technology that opens the next age.', progress: (st, p) => [st.calendar.eraId !== 'ancient' ? 1 : 0, 1] },
  { id: 'realm', name: 'A realm of twelve', hint: 'Twelve territories under one banner.', progress: (st, p) => [mine(st, p).length, 12] },
  { id: 'destiny_hegemon', name: 'Destiny: Global Hegemon', hint: 'Hold 30 territories or build the Orbital Ring / Global Mind.', progress: (st, p) => [Math.min(30, mine(st, p).length + ((st.space?.[p]?.done?.length || 0) * 10)), 30] },
  { id: 'destiny_steward', name: 'Destiny: Steward of Earth', hint: 'Lead disarmament treaties and keep the Doomsday Clock safe.', progress: (st, p) => [Object.keys(st.doomsday?.treaties || {}).length, 3] },
  { id: 'destiny_exodus', name: 'Destiny: Starfaring Exodus', hint: 'Establish 3 off-world colonies across the Moon, Mars, and the stars.', progress: (st, p) => [(st.space?.[p]?.colonies || []).filter(c => c.body !== 'orbit' && c.arriveTurn <= st.turn).length, 3] },
];
export function ambitionState(st, pid) {
  const civ=st.civilizations[pid], eraId=civ.eraId||st.calendar.eraId;
  const age=Math.max(0,ERAS.findIndex(e=>e.id===eraId));
  const council=Object.entries(st.councils?.[pid]||{}).filter(([,person])=>!!person);
  const goals=[
    {name:'Develop the realm',hint:'Increase the number of territories under your banner.',reward:{gold:25,food:15},progress:(s,p)=>[mine(s,p).length,5+age*3]},
    {name:'Build a strong army',hint:'Keep several armies in the field.',reward:{gold:20,food:20},progress:(s,p)=>[Object.values(s.armies||{}).filter(a=>a.owner===p).length,2+age]},
    {name:'Advance knowledge',hint:'Research technologies to strengthen your nation.',reward:{influence:8},greatPersonReward:true,progress:(s,p)=>[techCount(s,p),8+age*6]},
  ];
  const proposed=council.map(([seat],i)=>({...goals[i%goals.length],id:'council_'+eraId+'_'+seat,seat}));
  return [...AMBITIONS,...proposed].map(a=>{
    const [have,need]=a.progress(st,pid);
    return {...a,reward:a.reward||{gold:20,food:10},have:Math.min(have,need),need,done:have>=need,claimed:!!civ.missionClaims?.[a.id]};
  });
}

/** "Legacy": a plain tally of what the nation has made, for the chronicle screen. Not a win condition. */
export function legacyOf(st, pid) {
  const score = legacyScoreForCiv(st, pid);
  return { territories: score.territories, cities: score.cities, techs: score.techs, pop: score.pop, score: score.score, scoreParts: score.scoreParts };
}

/** The topics of the Empire Handbook. `see` links a screen to its entry; `keys` are search words. */
export const HANDBOOK = [
  { id: 'fog', title: 'Fog of war and intelligence', text: 'You see your own lands and one step beyond them, and what your armies see where they stand. Horsemen, cavalry, gunships, aircraft and recon troops see two steps; Orbital Mechanics widens the view of all your lands, and a Radar Station (with Radar) watches three steps around its city. Dark land is unexplored. Dimmed land is remembered as you last saw it: borders, cities and roads may since have changed. Foreign armies show only an estimated size (S, M, L, XL); when they march out of sight a dashed ring marks where they were last seen, for up to twelve turns. In Diplomacy, Exchange Maps hands over a dated map of a nation and its borders; Share Intelligence and alliances show you what your partner sees now. War ends intelligence sharing.' },
  { id: 'turns', title: 'Orders and time', text: 'An order is carried out the moment you give it: a law stands, a levy gathers, guns fire, an army sets off. What takes time in the world still takes time: roads, walls, research, long marches and sieges go on turn by turn. Press play (▶) to let a turn pass, fast play to let them follow each other, and pause (❚❚) at any moment.' },
  { id: 'influence', title: 'Influence ✶', text: 'Influence is your people’s trust in your rule. You spend it on acts of state: integrating conquered land, treaties, appointing governors, great people. It fills a little each turn up to a limit that grows with your government and buildings. If you are short, wait a turn or two rather than forcing it.' },
  { id: 'food', title: 'Food', text: 'Food feeds your people. When the stores run out, people starve and leave. Farms, fertile land and ports make food; armies and big cities eat it. Watch the green or red number beside the food icon: red means you are losing food each turn.' },
  { id: 'wood', title: 'Wood', text: 'Wood builds and repairs. Forests and woodcutters make it. Storehouses decide how much you can keep.' },
  { id: 'stone', title: 'Stone', text: 'Stone is for walls, roads and monuments. Hills and mountains give it. Storehouses decide how much you can keep.' },
  { id: 'gold', title: 'Gold', text: 'Gold pays for troops and buildings and comes from taxes and trade. Roads between your cities raise trade. Set your taxes in Economy → Taxes; a high rate makes people unhappy. Gold beyond 25 turns of income slowly leaks away, so put it to work.' },
  { id: 'armypay', title: 'What an army costs', text: 'Troops are paid every turn, on top of their price. Laws, technologies, doctrines and a war economy make pay cheaper, one after another: each takes its share of what the others left, so an army always costs something. Better troops also need the resources of their age: bronze, iron, horses, saltpetre, oil or helium-3. Militia, slingers and mountain troops need none. If you lack a resource, trade for it, buy it, or take the land that holds it.' },
  { id: 'spending', title: 'Spending a full treasury', text: 'Open Economy → Spending. Yearly programs turn a share of income into repairs, influence, friends, trained soldiers, growth or room for more land. You can also hire soldiers for gold alone, pay overtime to finish a work this turn, build great projects and buy border provinces from nations willing to sell. Each opens with its own technology.' },
  { id: 'manpower', title: 'Manpower', text: 'Manpower is the people you can spare to fight, in thousands. Recruiting spends it; it refills slowly as your population grows.' },
  { id: 'territories', title: 'Territories', text: 'The world is divided into territories. Tap one to see its owner, land, people and what you can do there. Land you own makes resources; land beside your own can be settled; enemy land can be taken. Swipe the panel up for more, down to see the map.', see: ['territory'] },
  { id: 'cities', title: 'Cities', text: 'A city turns a territory’s people into buildings, troops and learning. Open Manage City to build, recruit and upgrade. Walls help against sieges.', see: ['cityview', 'cities'] },
  { id: 'integration', title: 'Integration', text: 'Conquered land is not fully productive at first. Spend influence to integrate it. Roads speed this up.' },
  { id: 'roads', title: 'Roads and rails', text: 'Roads (and later railways) join your territories. Armies march faster along them and land trade is richer. The paths are drawn only once you build the road.' },
  { id: 'armies', title: 'Armies and orders', text: 'Touch an army and choose March, Attack, Defend or Raid, then touch a glowing territory. It sets off at once; a long road takes several turns. Red arrows show an attack: a broad one is the main blow, a curved one comes round the flank. Gold arrows gather, blue ones give ground. The command table in Military sends a whole arm at once.', see: ['army', 'military'] },
  { id: 'war', title: 'War and peace', text: 'To start a war, press DECLARE WAR in Military, on the land you want, or on the page of the nation. Attack and Raid ask you to declare it first. The screen shows both strengths and who would join them. Members of a defense pact fight together, and the United Nations condemns the attacker. Make peace on the page of the nation: your war score is what you can demand, land included, and nothing else limits it. If you are losing, you can offer something instead. A nation that is winning rarely signs a peace that gives it nothing. Wars cost lives and gold; think before you start one.' },
  { id: 'victory', title: 'How to win', text: 'The campaign is decided at the end of history. The paths to victory open when you and most of the world are Modern. Conquer about 40% of the settled land, make half or more of all nations your allies or vassals, raise 8 World Wonders and a great legacy, or build a civilization among the stars. Before that, only the conquest of three quarters of the whole world wins. Menu → Victory Paths shows your own numbers. A nation that comes close finds the world turning against it. You may play on after a victory.', see: ['victory'] },
  { id: 'counters', title: 'Which troops beat which', text: 'What an army is made of matters more than its size. Spears and pikes stop horsemen. Horsemen ride down archers and guns. Archers and muskets wear down slow foot soldiers. Siege engines break walls but need guards. Later, anti-tank guns stop tanks, tanks break infantry, and fighters clear the sky for bombers. Hills, forests, rivers and walls help the defender. When you recruit, each unit shows what it is strong and weak against, and the battle report says what decided the day.', see: ['recruit'] },
  { id: 'battle-names', title: 'Great and pyrrhic victories', text: 'The name of a victory depends on the odds before the battle, on what it cost you and on what it did to the enemy. Heroic: you won although the enemy was much stronger. Decisive: a fair fight, few losses, and the enemy army destroyed. Great: the enemy lost far more than you. Easy: you were four times as strong, so nobody sings about it. Close: it could have gone either way. Pyrrhic: you won, but lost half your army. A defeat can be valiant, if a much stronger enemy paid dearly for it. Only a few of the largest battles of an age become legendary and get a monument on the map.', see: ['recruit'] },
  { id: 'sieges', title: 'Sieges', text: 'Strong walls are hard to storm. Command the Siege shows the city, its walls and the camp. Tap a place on the ground to see what a siege work would change, then build it: mines or batteries against the walls, towers for the storm, a ring that cuts off food, fire on the garrison, or a friend at the gate. Each is paid for once and lasts as long as the siege. The strip below shows what gives out first, the walls or the food, and Storm shows your chance. In a besieged city you can repair the walls, sally out or call an army. New works, and new assault tactics for armies with siege weapons, open with military technology and change with each age.' },
  { id: 'artillery', title: 'Bombardment', text: 'An army with guns can fire on enemy land once a turn. Choose Bombard on the army: every target in range shows what the salvo would do, before you pay for the shells. Field Guns are best against walls. Heavy Artillery breaks trenches and nerves. Early cannon only reach the land next door; each newer gun reaches further, shown as a circle on the map. Field works hardly protect against Guided Artillery and Kinetic Batteries. Weapon grade, veteran crews and artillery upgrades all count, and enemy guns fire back. Old cannon do little to a modern army.' },
  { id: 'fronts', title: 'Fronts and the staff plan', text: 'A front is a group of armies facing one enemy. Its bar shows both sides: our attack strength in green, what is known of their defense in red, then organization, supply and the plan. With Total War, choose an OBJECTIVE and stay on HOLD: the staff plan grows every turn, faster with an officer, and strengthens the attack by up to a fifth. ADVANCE and SPEARHEAD spend it. In a battle on the map the bubble shows our share of the fight: green when we are winning, red when we are losing.' },
  { id: 'mines', title: 'Mines and wells', text: 'A deposit gives a little of its resource by hand. A Mine, Stud Farm or Refinery doubles it. The rarer the resource, the more its works cost: a uranium mine takes far more gold and stone, and iron as well. Saltpetre, coal, oil and uranium works also cost gold and materials every turn; the ledger shows the sum. Your own works are always cheaper than buying the same resource abroad.' },
  { id: 'corruption', title: 'Corruption', text: 'Corruption grows with the size of your realm and with low stability. It eats gold, trade, research and influence. Only technology, laws and decisions bring it down. Realm → Stability lists its causes and what is working against it.' },
  { id: 'canals', title: 'The Suez and Panama canals', text: 'Once Steel is known, whoever holds Sinai can decide to dig the Suez Canal; with Combat Engineering, the holder of the land at Panama can dig the Panama Canal. Another nation can pay for the work instead and share the tolls. The digging takes years. When it is finished, ships sail straight through, and the holder decides who may pass. Enemies of the holder are always turned away.' },
  { id: 'research', title: 'Research', text: 'Technology opens buildings, units, roads and ages. Pick one and it is learned over the coming turns. Breakthroughs require their key prerequisites and a breadth of technologies from the era. Studying a technology long before its real date costs more. Research Path plans those technologies for you.', see: ['research'] },
  { id: 'diplomacy', title: 'Diplomacy', text: 'Other nations are met here. Open a nation under Diplomacy to offer trade, an alliance or a treaty, or to declare war. Opinion matters: a nation that likes you is easier to deal with.', see: ['diplomacy'] },
  { id: 'eras', title: 'The eight ages', text: 'The game runs from the Ancient age to the Future. Each age changes how you rule, fight and trade, and each turn covers more or fewer years. Open Menu → Era Map to see the next breakthrough, required technology and future systems.' },
  { id: 'realm', title: 'Realm', text: 'Realm shows who rules and how firmly. Each kind of government lives on one thing: unity, legitimacy, approval or loyalty. Its dial shows where you stand, what moves it, and what you can do today. In a democracy the people choose the leader by record and by the mood of the day, and may choose somebody you did not want.', see: ['realm'] },
  { id: 'ambitions', title: 'Ambitions', text: 'Missions are optional goals in Realm → Missions. Complete founding objectives, then follow development goals and claim small rewards. You can ignore them without penalty.' },
  { id: 'chronicle', title: 'The chronicle', text: 'Your nation’s story so far: its great moments by age, and a tally of what you have built. Open Menu → World History to see your chronicle. Timelapse replays changes to the political map.' },
  { id: 'news', title: 'News', text: 'News tells what has happened to your nation and, in the World tab, to others.', see: ['news'] },
  { id: 'modes', title: 'Map modes', text: 'The globe button changes what the map shows: political, terrain, population, culture, military, trade, faith or resources.' },
  { id: 'saves', title: 'Saving', text: 'Menu → Save / Load provides ten manual slots and autosaves. Save before leaving a campaign; the game also autosaves when you exit.' },
  { id: 'access', title: 'Text size and motion', text: 'In Menu → Options you can make text larger and turn off most movement. Both are remembered.' },
];
export const HANDBOOK_BY_ID = Object.fromEntries(HANDBOOK.map(h => [h.id, h]));
export function topicForPanel(panel) { return (HANDBOOK.find(h => h.see?.includes(panel)) ?? HANDBOOK[0]).id; }

/** First-turn coach marks: where to look and what to do. `sel` is the element to ring. */
export const COACH = [
  { sel: '#map-host', title: 'This is your world', text: 'Drag to look around, pinch to zoom. Tap any territory to open it. Swipe its panel up for more, down to see the map.' },
  { sel: '#res', title: 'Your resources', text: 'Food, wood, stone, gold, influence and manpower. The small number is the change each turn. Tap any of them to learn what it does.' },
  { sel: '#nav', title: 'Run your realm', text: 'Realm, economy, military, cities, technology and diplomacy live down here.' },
  { sel: '#map-host', title: 'The fog of war', text: 'You see only near your lands and armies. Dark land is unexplored; dimmed land is remembered as you last saw it. Horsemen see further, and neighbors can exchange maps.' },
  { sel: '#t-play', title: 'Time waits for you', text: 'Orders take effect when you give them. Press play to let a turn pass.' },
];
