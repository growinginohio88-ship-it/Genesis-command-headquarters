/**
 * Earned traits (27 Dec 2026): what people become known for. Nobody is born with one. Each has a deed that is counted,
 * three grades reached at the counts in `at`, and what one grade gives (grade II gives twice as much, III three times).
 *  - `when` is a condition from CONDITIONS below; without it the trait always counts.
 *  - str: % strength of the troops the person leads. loss: % change of own casualties. morale: recovered each turn.
 *  - attrs: points of the four abilities. nation: national modifiers, for the ruler (half for a councillor).
 *  - land: modifiers of the province a governor runs. `flaw` marks a reputation nobody wants.
 */
const G = 'general', R = 'ruler', P = 'governor', C = 'council';
const t = (id, name, who, deed, at, because, fx) => ({ id, name, who, deed, at, because, ...fx });

export const CONDITIONS = {
  night: 'at night', fog: 'in fog', bridge: 'at river crossings', bridge_def: 'defending a river crossing', bridge_att: 'forcing a river crossing',
  ambush: 'from ambush', woodland: 'in woods', jungle: 'in jungle', mountains: 'in mountains', desert: 'in desert', arctic: 'in snow and ice', plains: 'on open plains',
  landing: 'landing from the sea', attack: 'when attacking', defend: 'when defending', siege: 'storming cities', works: 'behind field works', against_works: 'against field works',
  home: 'on home soil', abroad: 'far from home', outnumbered: 'when outnumbered', outnumbering: 'with greater numbers', cut_off: 'when cut off from supply', long: 'in long battles', opening: 'as a battle opens',
  sea: 'at sea', subs: 'with submarines', carriers: 'with carriers', horse: 'with many mounted troops', armor: 'with many tanks', foot: 'with armies on foot', ranged: 'with many ranged troops', guns: 'with many guns', drones: 'with drones and machines',
  vs_horse: 'against mounted troops', vs_armor: 'against tanks', vs_guns: 'against guns', allied: 'beside allies', faith_war: 'against another faith',
  charge: 'when charging', hold: 'when holding the line', flank: 'when flanking', skirmish: 'when skirmishing',
};

export const DEED_TRAITS = [
  // ---- commanders: ground and weather
  t('night_fighter', 'Night Fighter', G, 'win_night', [1, 3, 6], 'battles won at night', { when: 'night', str: 9 }),
  t('fog_walker', 'Fog Walker', G, 'win_fog', [1, 3, 5], 'battles won in fog', { when: 'fog', str: 9 }),
  t('bridge_defender', 'Bridge Defender', G, 'win_bridge_def', [1, 3, 5], 'river crossings held', { when: 'bridge_def', str: 10 }),
  t('river_crosser', 'River Crosser', G, 'win_bridge_att', [1, 3, 5], 'river crossings forced', { when: 'bridge_att', str: 10 }),
  t('ambusher', 'Master of Ambush', G, 'win_ambush', [2, 4, 8], 'ambushes won', { when: 'ambush', str: 7 }),
  t('woodsman', 'Forest Fighter', G, 'win_woodland', [2, 5, 9], 'battles won in woods', { when: 'woodland', str: 6 }),
  t('jungle_fighter', 'Jungle Fighter', G, 'win_jungle', [2, 5, 9], 'battles won in jungle', { when: 'jungle', str: 6 }),
  t('mountain_goat', 'Mountain Fighter', G, 'win_mountains', [2, 5, 9], 'battles won in mountains', { when: 'mountains', str: 6 }),
  t('desert_fox', 'Desert Fox', G, 'win_desert', [2, 5, 9], 'battles won in desert', { when: 'desert', str: 6 }),
  t('winter_soldier', 'Winter Soldier', G, 'win_arctic', [2, 5, 9], 'battles won in snow and ice', { when: 'arctic', str: 6 }),
  t('master_of_plains', 'Master of the Plains', G, 'win_plains', [2, 5, 10], 'battles won on open plains', { when: 'plains', str: 4 }),
  t('beach_stormer', 'Beach Stormer', G, 'win_landing', [1, 3, 5], 'landings won', { when: 'landing', str: 10 }),
  // ---- commanders: attack and defence
  t('bold_attacker', 'Bold Attacker', G, 'win_attack', [2, 5, 10], 'battles won on the attack', { when: 'attack', str: 4 }),
  t('steadfast', 'Steadfast', G, 'win_defend', [2, 5, 10], 'battles won in defense', { when: 'defend', str: 4 }),
  t('city_taker', 'City Taker', G, 'city_stormed', [2, 5, 10], 'cities stormed', { when: 'siege', str: 7 }),
  t('patient_besieger', 'Patient Besieger', G, 'city_starved', [1, 3, 6], 'cities starved out', { siegePace: 10 }),
  t('trench_captain', 'Trench Captain', G, 'win_works', [1, 3, 6], 'field works held', { when: 'works', str: 7 }),
  t('line_breaker', 'Line Breaker', G, 'win_against_works', [1, 3, 6], 'field works overrun', { when: 'against_works', str: 7 }),
  t('homeland_shield', 'Shield of the Homeland', G, 'win_home', [2, 5, 9], 'battles won on home soil', { when: 'home', str: 5 }),
  t('expeditionary', 'Far Campaigner', G, 'win_abroad', [2, 5, 9], 'battles won far from home', { when: 'abroad', str: 5 }),
  t('against_odds', 'Against the Odds', G, 'win_outnumbered', [1, 3, 6], 'battles won when outnumbered', { when: 'outnumbered', str: 9 }),
  t('drillmaster', 'Marshal of Hosts', G, 'win_outnumbering', [4, 9, 16], 'battles won with greater numbers', { when: 'outnumbering', str: 3 }),
  t('unbroken', 'Unbroken', G, 'win_cut_off', [1, 2, 4], 'battles won while cut off', { when: 'cut_off', str: 10 }),
  t('stubborn', 'Stubborn', G, 'win_long', [1, 3, 6], 'long battles won', { when: 'long', str: 6 }),
  t('first_strike', 'First to Strike', G, 'win_quick', [2, 5, 9], 'battles won quickly', { when: 'opening', str: 7 }),
  // ---- commanders: kinds of troops
  t('cavalry_master', 'Cavalry Master', G, 'win_horse', [2, 5, 10], 'battles won with mounted troops', { when: 'horse', str: 6 }),
  t('panzer_leader', 'Tank Commander', G, 'win_armor', [2, 5, 10], 'battles won with tanks', { when: 'armor', str: 6 }),
  t('foot_soldier', 'Soldier’s General', G, 'win_foot', [2, 5, 10], 'battles won with armies on foot', { when: 'foot', str: 4 }),
  t('eagle_eye', 'Eagle Eye', G, 'win_ranged', [2, 5, 10], 'battles won with ranged troops', { when: 'ranged', str: 5 }),
  t('gunner', 'Master Gunner', G, 'win_guns', [2, 5, 9], 'battles won with guns', { when: 'guns', str: 6 }),
  t('machine_mind', 'Machine Mind', G, 'win_drones', [2, 4, 8], 'battles won with drones and machines', { when: 'drones', str: 6 }),
  t('horse_bane', 'Bane of Horsemen', G, 'win_vs_horse', [2, 4, 8], 'mounted armies beaten', { when: 'vs_horse', str: 6 }),
  t('tank_hunter', 'Tank Hunter', G, 'win_vs_armor', [2, 4, 8], 'tank armies beaten', { when: 'vs_armor', str: 6 }),
  t('gun_silencer', 'Silencer of Guns', G, 'win_vs_guns', [2, 4, 8], 'gun lines beaten', { when: 'vs_guns', str: 6 }),
  // ---- commanders: chosen tactics
  t('charger', 'Lion Charge', G, 'win_charge', [2, 5, 9], 'charges that won the day', { when: 'charge', str: 5 }),
  t('anvil', 'The Anvil', G, 'win_hold', [2, 5, 9], 'battles won holding the line', { when: 'hold', str: 5 }),
  t('fox', 'The Fox', G, 'win_flank', [2, 5, 9], 'battles won from the flank', { when: 'flank', str: 5 }),
  t('hornet', 'The Hornet', G, 'win_skirmish', [2, 5, 9], 'battles won by skirmishing', { when: 'skirmish', str: 5 }),
  // ---- commanders: at sea
  t('sea_wolf', 'Sea Wolf', G, 'win_sea', [2, 5, 10], 'sea battles won', { when: 'sea', str: 6 }),
  t('silent_hunter', 'Silent Hunter', G, 'win_subs', [1, 3, 6], 'sea battles won with submarines', { when: 'subs', str: 7 }),
  t('flat_top', 'Carrier Admiral', G, 'win_carriers', [1, 3, 6], 'sea battles won with carriers', { when: 'carriers', str: 7 }),
  // ---- commanders: how they treat people
  t('coalition_captain', 'Coalition Captain', G, 'win_allied', [1, 3, 6], 'battles won beside allies', { when: 'allied', str: 6, attrs: { statecraft: 2 } }),
  t('holy_warrior', 'Holy Warrior', G, 'win_faith_war', [2, 5, 9], 'victories over another faith', { when: 'faith_war', str: 5, attrs: { faith: 3 } }),
  t('careful_of_men', 'Careful with Lives', G, 'win_cheap', [2, 5, 9], 'battles won with few losses', { loss: -5, morale: 1 }),
  t('butcher', 'The Butcher', G, 'win_costly', [2, 4, 7], 'battles won with terrible losses', { str: 3, loss: 6, morale: -1, flaw: true }),
  t('generous', 'Generous to Soldiers', G, 'loot_shared', [1, 3, 6], 'times plunder was shared with the soldiers', { morale: 2 }),
  t('plunderer', 'Plunderer', G, 'plundered', [2, 5, 10], 'raids and sacked cities', { loot: 15 }),
  t('scourge', 'Scourge of Cities', G, 'razed', [1, 3, 5], 'cities burned down', { when: 'siege', str: 5, attrs: { statecraft: -4 }, flaw: true }),
  t('merciful', 'Merciful', G, 'spared', [2, 5, 10], 'cities taken without sack', { settle: 6, attrs: { statecraft: 2 } }),
  t('conqueror_name', 'The Conqueror', G, 'cities_taken', [3, 7, 12], 'cities taken', { str: 3, attrs: { military: 3 } }),
  t('giant_slayer', 'Giant Slayer', G, 'beat_ranker', [1, 2, 4], 'higher ranking commanders beaten', { str: 3, attrs: { military: 2 } }),
  t('hero', 'Hero of the Nation', G, 'legendary', [1, 2, 3], 'legendary victories', { str: 4, morale: 2, attrs: { military: 3 } }),
  t('old_campaigner', 'Old Campaigner', G, 'command_turns', [10, 20, 35], 'turns in command', { loss: -2, morale: 1, attrs: { military: 2 } }),
  t('marcher', 'Hard Marcher', G, 'moved', [15, 35, 70], 'lands marched through', { fatigue: 2 }),
  t('unlucky', 'Unlucky', G, 'defeats', [3, 6, 10], 'battles lost', { str: -3, morale: -1, flaw: true }),
  t('cautious_name', 'Overcautious', G, 'withdrew', [3, 6, 10], 'battles broken off', { when: 'attack', str: -4, loss: -3, flaw: true }),

  // ---- rulers
  t('warlord_ruler', 'Victorious', R, 'war_won', [1, 3, 6], 'wars won', { nation: { attackPct: 2, stability: 1 }, attrs: { military: 3 } }),
  t('empire_builder', 'Empire Builder', R, 'land_gained', [4, 10, 25], 'lands added to the nation', { nation: { manpowerPct: 3, stability: 1 }, attrs: { statecraft: 2 } }),
  t('peacemaker', 'Peacemaker', R, 'peace_turns', [20, 40, 70], 'turns of peace', { nation: { stability: 2, growthPct: 3 }, attrs: { statecraft: 2 } }),
  t('war_hardened', 'War Hardened', R, 'war_turns', [12, 30, 60], 'turns at war', { nation: { defensePct: 2, warExhaustionPct: -5 }, attrs: { military: 2 } }),
  t('patron', 'Patron of Learning', R, 'techs', [6, 15, 30], 'technologies found', { nation: { researchPct: 3 }, attrs: { education: 3 } }),
  t('great_builder', 'Great Builder', R, 'wonders', [1, 2, 4], 'wonders completed', { nation: { buildSpeed: 5, stability: 1 }, attrs: { education: 2 } }),
  t('town_founder', 'Founder of Cities', R, 'cities_grown', [3, 8, 16], 'cities founded or enlarged', { nation: { growthPct: 3, buildSpeed: 2 }, attrs: { statecraft: 2 } }),
  t('lawgiver', 'Lawgiver', R, 'laws', [3, 6, 10], 'laws passed', { nation: { stability: 2 }, attrs: { statecraft: 3 } }),
  t('merchant_ruler', 'Friend of Merchants', R, 'trade_deals', [2, 5, 9], 'trade agreements signed', { nation: { tradePct: 5, goldPct: 1 }, attrs: { statecraft: 2 } }),
  t('master_diplomat', 'Master of Diplomacy', R, 'alliances', [1, 3, 5], 'alliances made', { nation: { influencePct: 6 }, attrs: { statecraft: 3 } }),
  t('treasurer', 'Keeper of the Treasury', R, 'rich_turns', [12, 30, 55], 'turns with a full treasury', { nation: { goldPct: 2 }, attrs: { statecraft: 2 } }),
  t('spendthrift', 'Spendthrift', R, 'broke_turns', [5, 12, 24], 'turns with an empty treasury', { nation: { goldPct: -2 }, attrs: { statecraft: -2 }, flaw: true }),
  t('beloved', 'Beloved', R, 'calm_turns', [20, 40, 70], 'turns with a contented people', { nation: { stability: 2, manpowerPct: 2 }, attrs: { faith: 2 } }),
  t('tyrant', 'Tyrant', R, 'cities_ruined', [2, 5, 10], 'cities sacked or burned', { nation: { attackPct: 2, stability: -2, influencePct: -5 }, flaw: true }),
  t('oathbreaker', 'Oathbreaker', R, 'betrayals', [1, 2, 4], 'friends attacked', { nation: { influencePct: -8 }, attrs: { statecraft: -4 }, flaw: true }),
  t('humbled', 'Humbled', R, 'land_lost', [3, 7, 15], 'lands lost', { nation: { stability: -2, defensePct: 2 }, flaw: true }),
  t('liberator', 'Liberator', R, 'land_retaken', [1, 3, 6], 'lost lands won back', { nation: { stability: 2, defensePct: 2 }, attrs: { military: 2 } }),
  t('defender_of_faith', 'Defender of the Faith', R, 'temples', [3, 7, 14], 'temples raised', { nation: { stability: 1 }, attrs: { faith: 5 } }),
  t('star_seeker', 'Star Seeker', R, 'colonies', [1, 3, 6], 'worlds settled', { nation: { spacePct: 6, researchPct: 2 }, attrs: { education: 3 } }),
  t('atom_lord', 'Hand on the Button', R, 'strikes', [1, 2, 4], 'missile strikes ordered', { nation: { influencePct: -10, attackPct: 3 }, attrs: { statecraft: -5 }, flaw: true }),
  t('long_reign', 'Long Reign', R, 'reign_turns', [20, 40, 65], 'turns on the throne', { nation: { stability: 1, influencePct: 3 }, attrs: { statecraft: 2 } }),

  // ---- governors
  t('good_steward', 'Good Steward', P, 'gov_turns', [8, 20, 40], 'turns governing', { land: { goldPct: 4 }, attrs: { statecraft: 2 } }),
  t('master_mason', 'Master Mason', P, 'gov_built', [3, 7, 14], 'buildings finished', { land: { buildSpeed: 8 }, attrs: { education: 2 } }),
  t('peoples_friend', 'Friend of the People', P, 'gov_grown', [4, 10, 20], 'turns of growing towns', { land: { growth: 5, stability: 1 }, attrs: { statecraft: 1 } }),
  t('calm_hand', 'Calm Hand', P, 'gov_calmed', [1, 2, 4], 'troubled provinces settled', { land: { stability: 2, integration: 0.4 }, attrs: { statecraft: 3 } }),
  t('city_shield', 'Shield of the City', P, 'gov_held', [1, 2, 4], 'sieges withstood', { land: { unitStrength: 6 }, attrs: { military: 4 } }),
  t('recruiter', 'Recruiter', P, 'gov_raised', [3, 8, 15], 'regiments raised', { land: { manpowerPct: 6 }, attrs: { military: 2 } }),
  t('patron_scholar', 'Patron of Scholars', P, 'gov_schools', [1, 2, 3], 'schools opened', { land: { research: 0.3 }, attrs: { education: 4 } }),
  t('harvest_master', 'Harvest Master', P, 'gov_farms', [1, 2, 3], 'farms and granaries built', { land: { foodPct: 6 } }),
  t('corrupt', 'Taker of Bribes', P, 'gov_idle', [40, 80, 140], 'turns with nothing built', { land: { goldPct: -4 }, flaw: true }),

  // ---- councillors
  t('war_planner', 'War Planner', C, 'council_battles', [3, 8, 16], 'national victories while in office', { nation: { attackPct: 2, defensePct: 2 }, attrs: { military: 3 } }),
  t('silver_tongue', 'Silver Tongue', C, 'council_treaties', [4, 9, 16], 'treaties signed while in office', { nation: { influencePct: 6 }, attrs: { statecraft: 3 } }),
  t('coin_counter', 'Coin Counter', C, 'council_rich', [15, 32, 55], 'turns with a full treasury in office', { nation: { goldPct: 3 }, attrs: { statecraft: 2 } }),
  t('grey_eminence', 'Power Behind the Throne', C, 'council_turns', [35, 60, 90], 'turns in office', { nation: { stability: 1, influencePct: 3 }, attrs: { statecraft: 2 } }),
  t('mentor', 'Mentor of Scholars', C, 'council_techs', [10, 22, 40], 'technologies found while in office', { nation: { researchPct: 3 }, attrs: { education: 3 } }),
  t('works_minister', 'Master of Works', C, 'council_built', [1, 2, 4], 'wonders completed while in office', { nation: { buildSpeed: 6 }, attrs: { education: 2 } }),
];
export const DEED_TRAIT_BY_ID = Object.fromEntries(DEED_TRAITS.map(x => [x.id, x]));
/** Which traits a deed counts toward. */
export const TRAITS_OF_DEED = DEED_TRAITS.reduce((m, x) => { (m[x.deed] ??= []).push(x); return m; }, {});
export const GRADE = ['', 'I', 'II', 'III'];

const NATION_WORD = { attackPct: 'attack', defensePct: 'defense', goldPct: 'gold', researchPct: 'research', tradePct: 'trade', manpowerPct: 'manpower', growthPct: 'growth', influencePct: 'influence', spacePct: 'space output', warExhaustionPct: 'war weariness', foodPct: 'food', stability: 'stability', buildSpeed: 'building speed', growth: 'growth', integration: 'integration', research: 'research', unitStrength: 'garrison strength' };
const FLAT = new Set(['stability', 'integration', 'research']);
const sg = n => (n > 0 ? '+' : '−') + String(Math.abs(Math.round(n * 10) / 10));
/** What a trait gives at a grade, in one line. */
export function traitText(trait, grade = 1) {
  const g = Math.max(1, grade), out = [];
  if (trait.str) out.push(`${sg(trait.str * g)}% strength${trait.when ? ' ' + CONDITIONS[trait.when] : ''}`);
  if (trait.loss) out.push(`${sg(trait.loss * g)}% own losses`);
  if (trait.morale) out.push(`${sg(trait.morale * g)} morale a turn`);
  if (trait.fatigue) out.push(`troops rest ${trait.fatigue * g} points faster`);
  if (trait.siegePace) out.push(`sieges ${trait.siegePace * g}% faster`);
  if (trait.loot) out.push(`${sg(trait.loot * g)}% plunder`);
  if (trait.settle) out.push(`${sg(trait.settle * g)} integration in cities taken`);
  for (const set of [trait.nation, trait.land]) for (const [k, v] of Object.entries(set || {})) out.push(`${sg(v * g)}${FLAT.has(k) ? '' : '%'} ${NATION_WORD[k] || k}`);
  for (const [k, v] of Object.entries(trait.attrs || {})) out.push(`${sg(v * g)} ${k}`);
  return out.join(', ');
}
