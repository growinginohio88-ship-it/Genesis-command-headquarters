/**
 * R03 — Government-specific councils (Claude, 5 Dec 2026).
 *
 * Built on the 8 existing seat functions (steward, war, treasury, science, infrastructure, diplomacy, logistics,
 * space; CEO note: "councils built on the 8 existing roles"), so one effect engine still drives every council and an
 * appointee keeps their seat when the government changes. Each government adds:
 *  - its own council name and a title for each function (by era band where the government spans ages);
 *  - functionBonus: extra effects a filled function seat gives under this government (what the office really did);
 *  - 2 or 3 unique seats with their own responsibility, unlock, preferred traits and effects.
 * Unique seats are stored in state.councils[civId] as 'g:<seatId>'. When the government changes, people in seats the
 * new government does not have return to the reserve (sim/government_councils.js remapCouncilOnGovernmentChange).
 *
 * Effect keys are the existing ones the sim already reads, plus four statecraft keys with real consumers:
 *  clergyPosts (sim/great_people.js clergyPosts), gpTalent (talentSources), lawSlots (R04 law capacity) and
 *  adminCapacity (R06 governing capacity).
 */

import { OFFICE_TITLES } from './council_duties.js';

const T = (ancient, medieval = ancient, modern = medieval, future = modern) => ({ ancient, medieval, modern, future });

export const GOVERNMENT_COUNCILS = {
  tribal_council: {
    name: 'Council of Elders',
    titles: { steward: 'Chief', war: 'War Chief', treasury: 'Keeper of Trade', science: 'Lore-Keeper', infrastructure: 'Master of the Long House', diplomacy: 'Speaker to Strangers', logistics: 'Keeper of Stores', space: 'Sky Watcher' },
    functionBonus: { steward: { stability: 3 }, diplomacy: { influence: 0.2 } },
    seats: [
      { id: 'elders', title: 'Circle of Elders', area: 'Custom, disputes and consensus', unlockEra: 'ancient', preferredTraits: ['unifier', 'philosopher', 'diplomat'], effects: { stability: 4, integration: 1.5 }, text: 'Settles feuds between clans: steadier realm, newcomers accepted faster.' },
      { id: 'spirit_leader', title: 'Spiritual Leader', area: 'Rites, healing and omens', unlockEra: 'ancient', preferredTraits: ['cleric', 'zealot'], effects: { influence: 0.4, clergyPosts: 1, conversion: 0.02 }, text: 'Keeps the sacred rites: influence, one more clergy post and faster conversion.' },
    ],
  },
  tribal_despotism: {
    name: "Warlord's Hall",
    titles: { steward: 'Right Hand', war: 'Champion', treasury: 'Tribute-Taker', science: 'Bone-Reader', infrastructure: 'Stockade Master', diplomacy: 'Herald', logistics: 'Forager Chief', space: 'Sky Watcher' },
    functionBonus: { war: { attackPct: 4 }, treasury: { goldPct: 4 } },
    seats: [
      { id: 'enforcer', title: 'Enforcer', area: 'Fear and order among the clans', unlockEra: 'ancient', preferredTraits: ['spymaster', 'conqueror', 'defender'], effects: { stability: 6, warExhaustionPct: -10 }, text: 'Keeps rivals in line: +6 stability, war exhaustion builds slower.' },
      { id: 'raid_master', title: 'Raid Master', area: 'Raids and plunder', unlockEra: 'ancient', preferredTraits: ['horselord', 'tactician', 'conqueror'], effects: { attackPct: 6, goldPct: 6 }, text: 'Leads the raiding season: +6% attack, +6% gold.' },
    ],
  },
  tribal_horde: {
    name: 'Kurultai',
    titles: { steward: 'Ordu Steward', war: 'Tumen Commander', treasury: 'Tribute Master', science: 'Shaman-Scribe', infrastructure: 'Camp Master', diplomacy: 'Envoy of the Khan', logistics: 'Herd Master', space: 'Star Reader' },
    functionBonus: { war: { manpowerPct: 8 }, logistics: { foodPct: 5 } },
    seats: [
      { id: 'khatun', title: 'Khatun', area: 'The court, marriages and the clans', unlockEra: 'ancient', preferredTraits: ['diplomat', 'administrator', 'unifier'], effects: { stability: 5, influence: 0.3 }, text: 'The khan\'s consort holds the clans together: +5 stability, +0.3 influence.' },
      { id: 'yam_master', title: 'Master of the Yam', area: 'Relay stations and messengers', unlockEra: 'bronze', unlockTech: 'horseback_riding', preferredTraits: ['administrator', 'horselord', 'engineer'], effects: { integration: 2, tradePct: 8, adminCapacity: 3 }, text: 'Relay posts across the steppe: faster integration, trade and governing reach.' },
      { id: 'darughachi', title: 'Chief Darughachi', area: 'Tribute from conquered lands', unlockEra: 'iron', preferredTraits: ['administrator', 'merchant', 'conqueror'], effects: { goldPct: 8, integration: 1 }, text: 'Collects tribute from subject peoples: +8% gold, conquests settle faster.' },
    ],
  },
  chiefdom: {
    name: 'Paramount Council',
    titles: { steward: "Paramount's Speaker", war: 'War Leader', treasury: 'Master of Feasts', science: 'Keeper of Genealogies', infrastructure: 'Mound Builder', diplomacy: 'Talking Chief', logistics: 'Keeper of the Granary', space: 'Navigator of Stars' },
    functionBonus: { treasury: { foodPct: 4 }, infrastructure: { buildSpeed: 6 } },
    seats: [
      { id: 'talking_chief', title: 'Orator Chief', area: 'Speaks for the paramount', unlockEra: 'ancient', preferredTraits: ['diplomat', 'philosopher'], effects: { influence: 0.3, stability: 3 }, text: 'The paramount never speaks in public: the orator does. +0.3 influence, +3 stability.' },
      { id: 'feast_giver', title: 'Giver of Feasts', area: 'Redistribution and gift-giving', unlockEra: 'ancient', preferredTraits: ['merchant', 'agrarian', 'administrator'], effects: { stability: 4, growthPct: 5 }, text: 'Feasts bind the villages: +4 stability, +5% growth.' },
    ],
  },
  theocracy: {
    name: 'Sacred Synod',
    titles: { steward: T('Grand Vizier of the Temple', 'Grand Vizier of the Temple', 'Chief Administrator of the Faith'), war: T('Temple Guardian', 'Defender of the Faith'), treasury: 'Keeper of Offerings', science: 'Keeper of Sacred Texts', infrastructure: 'Temple Architect', diplomacy: 'Envoy of the Faith', logistics: 'Almoner', space: 'Celestial Augur' },
    functionBonus: { steward: { influence: 0.3 }, diplomacy: { conversion: 0.02 } },
    seats: [
      { id: 'high_priest', title: T('High Priest', 'Grand Pontiff', 'Supreme Cleric'), area: 'The clergy and the rites of state', unlockEra: 'ancient', preferredTraits: ['cleric', 'zealot', 'philosopher'], effects: { clergyPosts: 2, conversion: 0.04, stability: 4 }, text: 'Heads the clergy: two more clergy posts, faster conversion, +4 stability.' },
      { id: 'oracle', title: T('Oracle', 'Keeper of Prophecy', 'Seer of the Faith'), area: 'Prophecy and learning', unlockEra: 'bronze', preferredTraits: ['scholar', 'visionary', 'cleric'], effects: { researchPct: 6, influence: 0.3 }, text: 'Reads the will of heaven: +6% research, +0.3 influence.' },
      { id: 'inquisitor', title: T('Temple Judge', 'Grand Inquisitor', 'Guardian of Doctrine'), area: 'Orthodoxy and dissent', unlockEra: 'medieval', unlockTech: 'theology', preferredTraits: ['zealot', 'spymaster'], effects: { stability: 6, conversion: 0.03 }, text: 'Roots out heresy: +6 stability and faster conversion to the state faith.' },
    ],
  },
  city_state: {
    name: 'Council of Magistrates',
    titles: { steward: 'Chief Magistrate', war: 'Captain of the City', treasury: 'Treasurer of the Commune', science: 'Master of the Schools', infrastructure: 'Overseer of Walls', diplomacy: 'Ambassador', logistics: 'Master of the Granaries', space: 'City Astronomer' },
    functionBonus: { treasury: { tradePct: 6 }, diplomacy: { tradePct: 4 } },
    seats: [
      { id: 'harbor_master', title: 'Harbour Master', area: 'Port, shipping and customs', unlockEra: 'bronze', preferredTraits: ['admiral', 'merchant'], effects: { tradePct: 12, navalPct: 8 }, text: 'Runs the port: +12% trade, +8% naval strength.' },
      { id: 'guild_warden', title: 'Warden of the Guilds', area: 'Crafts, markets and standards', unlockEra: 'bronze', preferredTraits: ['industrialist', 'merchant', 'builder'], effects: { goldPct: 8, buildSpeed: 8 }, text: 'Keeps guild standards: +8% gold, +8% build speed.' },
    ],
  },
  despotic_empire: {
    name: 'Imperial Divan',
    titles: { steward: 'Grand Vizier', war: 'Commander of the Royal Guard', treasury: 'Keeper of the Imperial Treasury', science: 'Chief Scribe', infrastructure: 'Overseer of Royal Works', diplomacy: 'Chamberlain of Embassies', logistics: 'Master of the Royal Road', space: 'Royal Astrologer' },
    functionBonus: { steward: { integration: 1 }, logistics: { tradePct: 4 } },
    seats: [
      { id: 'satrapies', title: 'Overseer of the Satrapies', area: 'Provincial governors and tribute', unlockEra: 'bronze', preferredTraits: ['administrator', 'unifier'], effects: { integration: 2.5, adminCapacity: 4 }, text: 'Supervises provincial governors: conquests settle faster and the empire can govern more land.' },
      { id: 'kings_eyes', title: "The King's Eyes", area: 'Inspectors and informers', unlockEra: 'bronze', preferredTraits: ['spymaster', 'administrator'], effects: { stability: 5 }, text: 'Royal inspectors keep governors honest: +5 stability.' },
    ],
  },
  monarchy: {
    name: 'Royal Court',
    titles: { steward: 'Lord Chamberlain', war: 'Constable', treasury: 'Lord Treasurer', science: 'Royal Tutor', infrastructure: 'Master of Works', diplomacy: 'Lord Chancellor', logistics: 'Quartermaster General', space: 'Royal Astronomer' },
    functionBonus: { steward: { stability: 2 }, war: { manpowerPct: 5 } },
    seats: [
      { id: 'royal_chaplain', title: 'Royal Chaplain', area: 'The crown\'s faith and legitimacy', unlockEra: 'iron', preferredTraits: ['cleric', 'philosopher'], effects: { clergyPosts: 1, stability: 3, influence: 0.2 }, text: 'Anoints and counsels the crown: a clergy post, +3 stability.' },
      { id: 'master_of_horse', title: 'Master of the Horse', area: 'Royal stables and cavalry', unlockEra: 'iron', preferredTraits: ['horselord', 'tactician'], effects: { manpowerPct: 8, mountedCostPct: -10 }, text: 'Keeps the royal stables: +8% manpower, mounted units 10% cheaper.' },
    ],
  },
  republic: {
    name: 'Senate',
    titles: { steward: T('Consul', 'Doge', 'First Consul'), war: 'Praetor', treasury: 'Quaestor', science: 'Librarian of the Republic', infrastructure: 'Aedile', diplomacy: 'Legate', logistics: 'Prefect of the Grain Supply', space: 'Augur' },
    functionBonus: { treasury: { tradePct: 6 }, science: { researchPct: 4 } },
    seats: [
      { id: 'censor', title: 'Censor', area: 'The census, public morals and contracts', unlockEra: 'iron', preferredTraits: ['administrator', 'philosopher'], effects: { stability: 4, goldPct: 6, adminCapacity: 2 }, text: 'Takes the census and lets state contracts: +6% gold, +4 stability, better administration.' },
      { id: 'tribune', title: 'Tribune of the People', area: 'The rights of citizens', unlockEra: 'iron', preferredTraits: ['unifier', 'diplomat'], effects: { stability: 6, growthPct: 5 }, text: 'Protects the common citizens: +6 stability, +5% growth.' },
      { id: 'admiral_republic', title: 'Captain-General of the Sea', area: 'The republic\'s fleets', unlockEra: 'medieval', preferredTraits: ['admiral', 'merchant'], effects: { navalPct: 10, tradePct: 6 }, text: 'Commands the merchant republic\'s fleet: +10% naval strength, +6% trade.' },
    ],
  },
  feudal_monarchy: {
    name: 'Curia Regis',
    titles: { steward: 'Seneschal', war: 'Marshal', treasury: 'Chamberlain', science: 'Royal Clerk', infrastructure: 'Master Mason', diplomacy: 'Chancellor', logistics: 'Butler of the Realm', space: 'Royal Astrologer' },
    functionBonus: { war: { leviesPct: 15 }, logistics: { manpowerPct: 5 } },
    seats: [
      { id: 'great_vassal', title: 'Premier Vassal', area: 'The great lords and their levies', unlockEra: 'bronze', preferredTraits: ['conqueror', 'defender', 'unifier'], effects: { leviesPct: 30, manpowerPct: 8 }, text: 'The greatest lord of the realm answers your summons: larger levies, +8% manpower.' },
      { id: 'royal_confessor', title: 'Royal Confessor', area: 'The king\'s conscience', unlockEra: 'medieval', preferredTraits: ['cleric', 'philosopher'], effects: { clergyPosts: 1, stability: 3 }, text: 'Hears the king\'s confession: a clergy post, +3 stability.' },
    ],
  },
  absolute_monarchy: {
    name: 'Privy Council',
    titles: { steward: 'First Minister', war: 'Secretary at War', treasury: 'Controller-General of Finances', science: 'Royal Academician', infrastructure: 'Superintendent of Buildings', diplomacy: 'Secretary of State', logistics: 'Intendant General', space: 'Royal Astronomer' },
    functionBonus: { steward: { goldPct: 6 }, infrastructure: { buildSpeed: 6 } },
    seats: [
      { id: 'intendant', title: 'Chief Intendant', area: 'Royal administrators in the provinces', unlockEra: 'renaissance', preferredTraits: ['administrator', 'unifier'], effects: { adminCapacity: 5, integration: 2 }, text: 'Royal intendants replace the old nobility in the provinces: the crown governs more land.' },
      { id: 'lieutenant_police', title: 'Lieutenant-General of Police', area: 'Order in the capital', unlockEra: 'renaissance', preferredTraits: ['spymaster', 'defender'], effects: { stability: 6 }, text: 'Watches the capital: +6 stability.' },
    ],
  },
  constitutional_monarchy: {
    name: 'His Majesty\'s Government',
    titles: { steward: 'Prime Minister', war: T('Secretary at War', 'Secretary at War', 'Secretary of State for War', 'Defence Secretary'), treasury: 'Chancellor of the Exchequer', science: 'President of the Royal Society', infrastructure: 'First Commissioner of Works', diplomacy: 'Foreign Secretary', logistics: 'Master-General of the Ordnance', space: 'Astronomer Royal' },
    functionBonus: { treasury: { goldPct: 5 }, science: { researchPct: 5 } },
    seats: [
      { id: 'speaker', title: 'Speaker of Parliament', area: 'Order in Parliament and passing laws', unlockEra: 'renaissance', preferredTraits: ['diplomat', 'philosopher', 'administrator'], effects: { stability: 4, lawSlots: 1 }, text: 'Steers bills through Parliament: +4 stability and room for one more law.' },
      { id: 'privy_seal', title: 'Lord Privy Seal', area: 'Crown patronage', unlockEra: 'renaissance', preferredTraits: ['diplomat', 'merchant'], effects: { influence: 0.4, stability: 2 }, text: 'Dispenses crown patronage: +0.4 influence, +2 stability.' },
    ],
  },
  democratic_republic: {
    name: 'Cabinet',
    titles: { steward: T('Prime Minister', 'Prime Minister', 'Prime Minister', 'First Minister'), war: 'Minister of Defence', treasury: 'Finance Minister', science: 'Science Minister', infrastructure: 'Minister of Infrastructure', diplomacy: 'Foreign Minister', logistics: 'Minister of Supply', space: 'Space Agency Administrator' },
    functionBonus: { science: { researchPct: 5 }, treasury: { tradePct: 5 } },
    seats: [
      { id: 'chief_justice', title: 'Chief Justice', area: 'The courts and the constitution', unlockEra: 'industrial', preferredTraits: ['philosopher', 'administrator', 'unifier'], effects: { stability: 6, integration: 1.5 }, text: 'An independent judiciary: +6 stability, minorities integrate faster.' },
      { id: 'education', title: 'Minister of Education', area: 'Schools and universities', unlockEra: 'industrial', preferredTraits: ['scholar', 'philosopher', 'visionary'], effects: { researchPct: 8, gpTalent: 0.5 }, text: 'Public schooling: +8% research and a faster-growing talent pool.' },
      { id: 'ombudsman', title: 'Ombudsman', area: 'Complaints against the state', unlockEra: 'modern', preferredTraits: ['diplomat', 'administrator'], effects: { stability: 4, goldPct: 5 }, text: 'Investigates waste and abuse: +4 stability, +5% gold.' },
    ],
  },
  vanguard_state: {
    name: 'Politburo',
    titles: { steward: 'General Secretary', war: "People's Commissar for Defence", treasury: 'Chairman of State Planning', science: 'President of the Academy', infrastructure: 'Commissar of Heavy Industry', diplomacy: 'Commissar for Foreign Affairs', logistics: 'Commissar of Supply', space: 'Chief Designer' },
    functionBonus: { infrastructure: { buildSpeed: 8 }, war: { manpowerPct: 6 } },
    seats: [
      { id: 'commissar', title: 'Chief Political Commissar', area: 'Party discipline in the army', unlockEra: 'industrial', preferredTraits: ['zealot', 'spymaster'], effects: { stability: 6, warExhaustionPct: -10 }, text: 'Party discipline: +6 stability, war exhaustion builds slower.' },
      { id: 'planning_chief', title: 'Head of the Five-Year Plan', area: 'Industrial targets', unlockEra: 'industrial', preferredTraits: ['industrialist', 'engineer', 'administrator'], effects: { buildSpeed: 12, stonePct: 8 }, text: 'Sets production quotas: +12% build speed, +8% stone.' },
    ],
  },
  military_junta: {
    name: 'Supreme Military Council',
    titles: { steward: 'Chief of Staff', war: 'Commander-in-Chief', treasury: 'Quartermaster of the Treasury', science: 'Director of Military Research', infrastructure: 'Chief of Engineers', diplomacy: 'Military Attaché-General', logistics: 'Chief of Logistics', space: 'Commander of Aerospace Forces' },
    functionBonus: { war: { attackPct: 5 }, logistics: { manpowerPct: 6 } },
    seats: [
      { id: 'military_police', title: 'Provost Marshal', area: 'Martial law', unlockEra: 'medieval', preferredTraits: ['defender', 'spymaster'], effects: { stability: 7 }, text: 'Enforces martial law: +7 stability.' },
      { id: 'general_staff', title: 'Chief of the General Staff', area: 'War planning', unlockEra: 'industrial', preferredTraits: ['tactician', 'conqueror'], effects: { attackPct: 6, defensePct: 6 }, text: 'Plans every campaign: +6% attack and defence.' },
    ],
  },
  corporate_directorate: {
    name: 'Board of Directors',
    titles: { steward: 'Chief Executive', war: 'Head of Security Division', treasury: 'Chief Financial Officer', science: 'Chief Technology Officer', infrastructure: 'Chief Operating Officer', diplomacy: 'Head of Partnerships', logistics: 'Head of Supply Chain', space: 'Head of Orbital Ventures' },
    functionBonus: { treasury: { goldPct: 6 }, science: { researchPct: 4 } },
    seats: [
      { id: 'cmo', title: 'Chief Marketing Officer', area: 'Brand and public opinion', unlockEra: 'modern', preferredTraits: ['diplomat', 'merchant'], effects: { influence: 0.6, tradePct: 8 }, text: 'Shapes public opinion: +0.6 influence, +8% trade.' },
      { id: 'compliance', title: 'Chief Compliance Officer', area: 'Rules, audits and risk', unlockEra: 'modern', preferredTraits: ['administrator', 'spymaster'], effects: { stability: 5, lawSlots: 1 }, text: 'Keeps the board within its own rules: +5 stability and room for one more law.' },
    ],
  },
  planetary_hegemony: {
    name: 'Hegemonic Directorate',
    titles: { steward: "Hegemon's Prime", war: 'Marshal of the Hegemony', treasury: 'Director of Planetary Finance', science: 'Director of Sciences', infrastructure: 'Architect of Worlds', diplomacy: 'Voice of the Hegemony', logistics: 'Director of Orbital Supply', space: 'Director of Deep Space' },
    functionBonus: { space: { spacePct: 10 }, steward: { integration: 1 } },
    seats: [
      { id: 'planetary_governor', title: 'Planetary Governor-General', area: 'Colonies and distant provinces', unlockEra: 'future', preferredTraits: ['administrator', 'unifier'], effects: { adminCapacity: 8, colonialPct: 10 }, text: 'Governs the colonies: the Hegemony can hold far more land, +10% colonial goods.' },
      { id: 'orbital_marshal', title: 'Orbital Marshal', area: 'Orbital defence', unlockEra: 'future', preferredTraits: ['defender', 'admiral'], effects: { defensePct: 8, spacePct: 10 }, text: 'Guards the orbitals: +8% defence, +10% space programmes.' },
    ],
  },
  synth_collective: {
    name: 'Consensus Nexus',
    titles: { steward: 'Prime Node', war: 'Defence Node', treasury: 'Resource Node', science: 'Discovery Node', infrastructure: 'Fabrication Node', diplomacy: 'Liaison Node', logistics: 'Distribution Node', space: 'Expansion Node' },
    functionBonus: { science: { researchPct: 6 }, steward: { stability: 2 } },
    seats: [
      { id: 'ethics_node', title: 'Ethics Arbiter', area: 'Human consent and limits on the machines', unlockEra: 'future', preferredTraits: ['philosopher', 'cleric', 'diplomat'], effects: { stability: 6 }, text: 'Keeps the consensus humane: +6 stability.' },
      { id: 'synthesis_core', title: 'Synthesis Core', area: 'Pooled human and machine insight', unlockEra: 'future', preferredTraits: ['visionary', 'scholar'], effects: { researchPct: 10, gpTalent: 0.5 }, text: 'Merges every mind\'s work: +10% research and a faster-growing talent pool.' },
    ],
  },
};

for (const [gov, titles] of Object.entries(OFFICE_TITLES)) Object.assign(GOVERNMENT_COUNCILS[gov].titles, titles);

export const GOV_SEAT_PREFIX = 'g:';
