/**
 * Who runs what. Every system that can run by itself is a duty, and every duty belongs to an office of the council.
 * An office opens with its technology. A government that has no such office gives the duty to one of its own seats, to
 * another member, or to the ruler; a vacant office is covered by the next member in line (sim/duties.js).
 */
const s = (...t) => Object.fromEntries(['navy', 'market', 'intelligence', 'air', 'strategic', 'orbital'].map((k, i) => [k, t[i]]));

/** What each government calls the offices that came with later technology. */
export const OFFICE_TITLES = {
  tribal_council: s('Shipmaster', 'Keeper of the Market', 'Listener', 'Sky Chief', 'Keeper of the Great Fires', 'Star Chief'),
  tribal_despotism: s('Reaver of the Coast', 'Market Boss', 'Whisperer', 'Sky Champion', 'Keeper of the Great Fires', 'Star Champion'),
  tribal_horde: s('Master of Boats', 'Master of Caravans', 'Chief Scout', 'Commander of the Sky Tumen', 'Master of Rockets', 'Commander of the Star Tumen'),
  chiefdom: s('Master of Canoes', 'Master of Exchange', 'Keeper of Secrets', 'Sky War Leader', 'Keeper of the Great Fires', 'Star War Leader'),
  theocracy: s('Admiral of the Faith', 'Overseer of the Temple Markets', 'Watcher of the Faithful', 'Commander of the Heavenly Host', 'Keeper of the Final Judgement', 'Guardian of the Firmament'),
  city_state: s('Harbor Master', 'Warden of the Guilds', 'Master of Informers', 'Captain of the Air Guard', 'Warden of the Arsenal', 'Captain of the Orbital Guard'),
  despotic_empire: s('Grand Admiral of the Empire', 'Overseer of the Bazaars', "The King's Eyes", 'Commander of the Imperial Air Force', 'Keeper of the Imperial Arsenal', 'Commander of the Imperial Orbit'),
  monarchy: s('Lord High Admiral', 'Master of the Staple', 'Master of the Privy Watch', 'Chief of the Royal Air Force', 'Keeper of the Royal Arsenal', 'Lord Commander of Orbit'),
  republic: s('Prefect of the Fleet', 'Prefect of Commerce', 'Master of the Secret Service', 'Prefect of the Air Fleet', 'Prefect of the Arsenal', 'Prefect of Orbit'),
  feudal_monarchy: s('Lord Admiral', 'Warden of the Fairs', "King's Spymaster", 'Marshal of the Air', 'Warden of the Arsenal', 'Marshal of Orbit'),
  absolute_monarchy: s('Secretary of the Navy', 'Superintendent of Commerce', 'Keeper of the Black Cabinet', 'Marshal of the Air', 'Master of the Arsenal', 'Marshal of Orbit'),
  constitutional_monarchy: s('First Lord of the Admiralty', 'President of the Board of Trade', 'Chief of the Secret Service', 'Chief of the Air Staff', 'Commander of the Strategic Deterrent', 'Chief of the Orbital Staff'),
  democratic_republic: s('Chief of Naval Operations', 'Minister of Trade', 'Director of Intelligence', 'Chief of the Air Force', 'Commander of Strategic Forces', 'Chief of Orbital Forces'),
  vanguard_state: s("People's Commissar of the Navy", 'Head of the Trade Monopoly', 'Head of State Security', "Marshal of the People's Air Force", 'Commander of Strategic Rocket Forces', 'Commander of Orbital Defense'),
  military_junta: s('Grand Admiral', 'Director of War Economy', 'Chief of Military Intelligence', 'Air Marshal', 'Commander of Rocket Forces', 'Orbital Marshal'),
  corporate_directorate: s('Head of Maritime Security', 'Head of Trading', 'Head of Corporate Intelligence', 'Head of Air Operations', 'Head of Strategic Assets', 'Head of Orbital Security'),
  planetary_hegemony: s('Lord of the Oceans', 'Director of World Trade', 'Director of Surveillance', 'Lord of the Skies', 'Keeper of the Last Argument', 'Orbital Marshal'),
  synth_collective: s('Ocean Node', 'Exchange Node', 'Observation Node', 'Sky Node', 'Deterrence Node', 'Orbit Node'),
};

/**
 * Governments without one of these offices: the duty goes to the seat named here. 'g:' seats are the government's own.
 * 'leader' means the ruler keeps it: rulers who share power with nobody hold spies or missiles in their own hand.
 */
export const OFFICE_COVER = {
  tribal_council: { market: 'treasury', intelligence: 'diplomacy', strategic: 'war', orbital: 'space' },
  tribal_despotism: { market: 'treasury', intelligence: 'g:enforcer', strategic: 'leader', orbital: 'war' },
  tribal_horde: { market: 'treasury', navy: 'war', intelligence: 'g:yam_master', strategic: 'leader' },
  chiefdom: { market: 'treasury', intelligence: 'g:talking_chief', strategic: 'leader', orbital: 'space' },
  theocracy: { intelligence: 'g:inquisitor' },
  city_state: { navy: 'g:harbor_master', market: 'g:guild_warden' },
  despotic_empire: { intelligence: 'g:kings_eyes', strategic: 'leader' },
  republic: { navy: 'g:admiral_republic' },
  feudal_monarchy: { market: 'treasury' },
  absolute_monarchy: { intelligence: 'g:lieutenant_police', strategic: 'leader' },
  vanguard_state: { market: 'g:planning_chief' },
  military_junta: { strategic: 'g:general_staff' },
  corporate_directorate: { intelligence: 'g:compliance' },
  planetary_hegemony: { orbital: 'g:orbital_marshal' },
};
/** Religious work: the government's own clergyman does it where it has one. */
export const CLERGY_SEAT = { tribal_council: 'g:spirit_leader', theocracy: 'g:high_priest', monarchy: 'g:royal_chaplain', feudal_monarchy: 'g:royal_confessor' };

/** Who covers an office that is vacant or not open yet. The ruler comes last. */
export const NEXT_IN_LINE = {
  steward: [], war: [], treasury: ['steward'], science: [], infrastructure: ['steward'], diplomacy: ['steward'], logistics: ['war'], space: ['science'],
  navy: ['war'], market: ['treasury'], intelligence: ['diplomacy'], air: ['war'], strategic: ['war'], orbital: ['space', 'war'], leader: ['steward'],
};

/**
 * policy: a department switch the player sets on purpose (armies and cities never run by themselves unasked). The other
 * duties start as soon as somebody holds the office. war: only does something in war.
 */
export const DUTIES = [
  { id: 'cities', office: 'steward', policy: 'cities', name: 'Cities', text: 'Governors build and grow their own cities.' },
  { id: 'realm', office: 'steward', name: 'Order in the realm', text: 'Joins new land to the realm, calms unrest and fights corruption.' },
  { id: 'laws', office: 'steward', requires: 'code_of_laws', name: 'Laws and decrees', text: 'Chooses laws and issues decrees that suit the country.' },
  { id: 'faith', office: 'faith', name: 'Peace of the faith', text: 'Sends missions, and with a high Faith rating chooses the religious policy that keeps the realm calm.' },
  { id: 'command', office: 'war', policy: 'military', name: 'Command the armies', text: 'Generals fight the wars you declared. They never start one.' },
  { id: 'muster', office: 'war', name: 'Raise troops', text: 'Recruits soldiers and sends the reserves of the cities into the field. In peace only what the country can pay.' },
  { id: 'equip', office: 'war', name: 'New weapons', text: 'Rearms and upgrades armies resting in your cities.' },
  { id: 'guns', office: 'war', requires: 'gunpowder', war: true, name: 'Artillery fire', text: 'Guns of armies under a general bombard enemies in reach.' },
  { id: 'fleets', office: 'navy', policy: 'navy', requires: 'sailing', name: 'Command the fleets', text: 'Admirals escort landings and blockade enemy harbors.' },
  { id: 'refit', office: 'navy', requires: 'sailing', name: 'Refit ships', text: 'Upgrades outdated ships lying in your harbors.' },
  { id: 'shore', office: 'navy', requires: 'gunpowder', war: true, name: 'Shore bombardment', text: 'Warships under an admiral fire on enemies near the coast.' },
  { id: 'wings', office: 'air', policy: 'air', requires: 'aviation', name: 'Command the wings', text: 'Moves air groups to where their front needs them.' },
  { id: 'jets', office: 'air', requires: 'aviation', name: 'New aircraft', text: 'Replaces outdated aircraft at your airfields.' },
  { id: 'drones', office: 'air', requires: 'computers', war: true, name: 'Drone strikes', text: 'Sends drones from armies under a general.' },
  { id: 'arsenal', office: 'strategic', requires: 'guided_missiles', name: 'Fill the missile store', text: 'Builds missiles in cheap series while the treasury is full.' },
  { id: 'launch', office: 'strategic', requires: 'guided_missiles', war: true, alone: true, name: 'Missile strikes', text: 'Fires ordinary missiles in war. Only you can order a nuclear strike.' },
  { id: 'trade', office: 'treasury', requires: 'currency', name: 'Trade agreements', text: 'Proposes trade to nations that like you.' },
  { id: 'taxes', office: 'treasury', requires: 'currency', name: 'Taxes', text: 'Sets taxes by the mood of the people and the state of the treasury.' },
  { id: 'programmes', office: 'treasury', requires: 'currency', name: 'National programs', text: 'Pays for programs and overtime while gold piles up, and ends them when it runs out.' },
  { id: 'buying', office: 'market', requires: 'currency', name: 'Buy what is missing', text: 'Buys the metal, fuel and stone you run short of.' },
  { id: 'selling', office: 'market', requires: 'currency', name: 'Sell the surplus', text: 'Sells food, wood and stone when the stores overflow.' },
  { id: 'research', office: 'science', name: 'Research', text: 'Chooses the next technology when nothing is being studied.' },
  { id: 'rebuild', office: 'infrastructure', name: 'Rebuild', text: 'Repairs cities and land damaged by war.' },
  { id: 'envoys', office: 'diplomacy', requires: 'civil_service', name: 'Friendships', text: 'Offers map exchanges and shared intelligence to friends.' },
  { id: 'spies', office: 'intelligence', requires: 'statecraft', name: 'Spies', text: 'Watches your enemies and builds spy networks.' },
  { id: 'supply', office: 'logistics', requires: 'industrialization', name: 'Reinforcements', text: 'Fills up weakened armies faster on friendly land.' },
  { id: 'colonies', office: 'space', requires: 'orbital_mechanics', name: 'Colonies', text: 'Launches, develops and defends colonies in space.' },
  { id: 'orbit', office: 'orbital', requires: 'orbital_mechanics', war: true, alone: true, name: 'Orbital strikes', text: 'Uses orbital operations against nations you are at war with.' },
  { id: 'court', office: 'leader', policy: 'court', name: 'Fill vacant posts', text: 'Calls new people with your influence and gives every empty post to the best of them.' },
];
export const DUTY_BY_ID = Object.fromEntries(DUTIES.map(d => [d.id, d]));

/** How bold an official may be: what is kept in reserve, and the odds a commander wants before attacking. */
export const APPROACH = [
  { name: 'Very careful', reserve: 1.8, odds: 1.45 }, { name: 'Careful', reserve: 1.35, odds: 1.2 }, { name: 'Balanced', reserve: 1, odds: 1 },
  { name: 'Bold', reserve: 0.7, odds: 0.88 }, { name: 'Very bold', reserve: 0.45, odds: 0.78 },
];
/** How much the player leaves to an official. */
export const MODES = [
  { id: 'manual', name: 'You decide', text: 'You give every order yourself.' },
  { id: 'ask', name: 'They ask first', text: 'Does the routine work and asks before anything big.' },
  { id: 'alone', name: 'They decide', text: 'Runs the office without asking, also cities without a governor and armies without a general. War and nuclear weapons stay with you.' },
];
