

export const GOVERNMENT_CATALOG = [
  { id: 'GOV_BAND', name: 'Kinship Band / Clan Council', eras: ['ANCIENT', 'BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE', 'INDUSTRIAL'], game: 'tribal_council' },
  { id: 'GOV_CHIEFDOM', name: 'Paramount Chiefdom', eras: ['ANCIENT', 'BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE', 'INDUSTRIAL'], game: 'chiefdom' },
  { id: 'GOV_THEOCRACY', name: 'Priest-King Theocracy', eras: ['ANCIENT', 'BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE', 'MODERN', 'FUTURE'], game: 'theocracy' },
  { id: 'GOV_CITY_STATE', name: 'Oligarchic City-State', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE'], game: 'city_state' },
  { id: 'GOV_DESPOTIC_EMPIRE', name: 'Autocratic Empire', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE'], game: 'despotic_empire' },
  { id: 'GOV_STEPPE_HORDE', name: 'Nomadic Khaganate / Confederacy', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE', 'FUTURE'], game: 'tribal_horde' },
  { id: 'GOV_REPUBLIC', name: 'Classical / Merchant Republic', eras: ['IRON', 'MEDIEVAL', 'RENAISSANCE', 'INDUSTRIAL'], game: 'republic' },
  { id: 'GOV_FEUDAL', name: 'Feudal Monarchy', game: 'feudal_monarchy', eras: ['BRONZE', 'IRON', 'MEDIEVAL', 'RENAISSANCE'] },
  { id: 'GOV_ABSOLUTE', name: 'Absolutist Monarchy', game: 'absolute_monarchy', eras: ['RENAISSANCE', 'INDUSTRIAL', 'MODERN'] },
  { id: 'GOV_CONST_MONARCHY', name: 'Constitutional Monarchy', game: 'constitutional_monarchy', eras: ['RENAISSANCE', 'INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_DEMO_REPUBLIC', name: 'Constitutional / Parliamentary Republic', game: 'democratic_republic', eras: ['INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_VANGUARD', name: 'One-Party Vanguard State', game: 'vanguard_state', eras: ['INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_JUNTA', name: 'Military Junta / Stratocracy', game: 'military_junta', eras: ['MEDIEVAL', 'INDUSTRIAL', 'MODERN', 'FUTURE'] },
  { id: 'GOV_CORP_SYNDICATE', name: 'Corporate-Technocratic Directorate', game: 'corporate_directorate', eras: ['MODERN', 'FUTURE'] },
  { id: 'GOV_HEGEMONY', name: 'Galactic / Planetary Hegemony', game: 'planetary_hegemony', eras: ['FUTURE'] },
  { id: 'GOV_SYNTH_COLLECTIVE', name: 'Neural / AI-Guided Consensus', game: 'synth_collective', eras: ['FUTURE'] },
];
;
/** Historical corrections for roster entries whose original bundle government label
 *  conflicts with the nation’s own documented era/government form. */
export const ROSTER_GOVERNMENT_OVERRIDES = Object.freeze({
  NAT_ADD_032: 'GOV_ABSOLUTE',          // Zulu Kingdom — industrial-era monarchy
  NAT_ADD_042: 'GOV_DESPOTIC_EMPIRE',   // Gupta Empire — medieval imperial monarchy
  NAT_ADD_046: 'GOV_THEOCRACY',         // Caliphate of Córdoba — caliphal theocracy
  NAT_ADD_051: 'GOV_DESPOTIC_EMPIRE',   // Anuradhapura — early imperial monarchy
  NAT_ADD_055: 'GOV_FEUDAL',            // Champa — medieval mandala/feudal monarchy
  NAT_ADD_066: 'GOV_THEOCRACY',         // Khmer Empire — divine-kingship theocracy
  NAT_ADD_067: 'GOV_FEUDAL',            // Đại Việt — medieval monarchy
  NAT_ADD_068: 'GOV_THEOCRACY',         // Pagan Kingdom — Buddhist royal theocracy
  NAT_ADD_069: 'GOV_DESPOTIC_EMPIRE',   // Kingdom of Benin — centralized monarchy
  NAT_RENAISSANCE_125: 'GOV_CITY_STATE',// Hudson Bay trade company — mercantile charter polity
});

/** Faiths and ideologies: data for the religion system (planned for the Medieval build). */
export const RELIGIONS_AND_IDEOLOGIES = [
  { id: 'REL_ANIMISM', name: 'Totemic Animism & Ancestor Veneration', era: 'ANCIENT' },
  { id: 'REL_SKY_FATHER', name: 'Tengri / Sky-Father Cults', era: 'ANCIENT' },
  { id: 'REL_EARTH_MOTHER', name: 'Chthonic / Fertility Cults', era: 'ANCIENT' },
  { id: 'REL_SOLAR', name: 'Solar & Astral Cults', era: 'BRONZE' },
  { id: 'REL_MESOPOTAMIAN', name: 'Cuneiform Pantheon', era: 'BRONZE' },
  { id: 'REL_VEDIC', name: 'Vedic / Dharmic Traditions', era: 'BRONZE' },
  { id: 'REL_HELLENIC', name: 'Olympian / Civic Polytheism', era: 'IRON' },
  { id: 'REL_ZOROASTRIAN', name: 'Mazdaism / Dualist Fire Cults', era: 'IRON' },
  { id: 'REL_DRUIDIC', name: 'Celtic / Sacred Grove Polytheism', era: 'IRON' },
  { id: 'REL_NORSE', name: 'Asatru / Warrior Pantheon', era: 'IRON' },
  { id: 'REL_BUDDHISM', name: 'Buddhism (Theravada / Mahayana / Vajrayana)', era: 'IRON' },
  { id: 'REL_CONFUCIAN', name: 'Confucian Bureaucratic Ethos', era: 'IRON' },
  { id: 'REL_ABRAHAMIC_CHR', name: 'Christendom (Orthodox / Catholic / Protestant)', era: 'MEDIEVAL' },
  { id: 'REL_ABRAHAMIC_ISL', name: 'Islam (Sunni / Shia / Ibadi)', era: 'MEDIEVAL' },
  { id: 'IDEO_LIBERALISM', name: 'Constitutional Liberalism & Free Market', era: 'INDUSTRIAL' },
  { id: 'IDEO_SOCIALISM', name: 'Collectivist Socialism / Communism', era: 'INDUSTRIAL' },
  { id: 'IDEO_NATIONALISM', name: 'Integral Nationalism / Autarky', era: 'INDUSTRIAL' },
  { id: 'IDEO_TECHNOCRACY', name: 'Transhumanist Technocracy', era: 'MODERN' },
  { id: 'IDEO_ECOCENTRISM', name: 'Gaian / Biosphere Stewardship', era: 'MODERN' },
  { id: 'IDEO_STELLAR_MANIFEST', name: 'Cosmic Expansionism / The Aether Way', bundleName: 'Cosmic Expansionism / Force-Mysticism', era: 'FUTURE' },
];

/** Unit archetypes by era. `game` names the unit that fills the role today. */
export const UNIT_ARCHETYPES = {
  ANCIENT: [{ id: 'UNIT_CLUB_WARRIOR', game: 'warriors' }, { id: 'UNIT_SLINGER', game: 'archers' }, { id: 'UNIT_SPEAR_LEVY', game: 'militia' }, { id: 'UNIT_HUNTER_SCOUT', game: 'scouts' }],
  BRONZE: [{ id: 'UNIT_BRONZE_SPEARMAN', game: 'spearmen' }, { id: 'UNIT_COMPOSITE_ARCHER', game: 'composite_archers' }, { id: 'UNIT_WAR_CHARIOT', game: 'chariots' }, { id: 'UNIT_GALLEY', game: 'galley' }],
  IRON: [{ id: 'UNIT_IRON_SWORDSMAN', game: 'swordsmen' }, { id: 'UNIT_PHALANX_PIKEMAN', game: 'hoplites' }, { id: 'UNIT_HORSE_ARCHER', game: 'horse_archers' }, { id: 'UNIT_CATAPHRACT', game: 'cavalry' }, { id: 'UNIT_TRIREME', game: 'trireme' }],
  MEDIEVAL: [{ id: 'UNIT_MAN_AT_ARMS', game: 'men_at_arms' }, { id: 'UNIT_LONGBOW_CROSSBOW', game: 'crossbowmen' }, { id: 'UNIT_FEUDAL_KNIGHT', game: 'knights' }, { id: 'UNIT_TREBUCHET', game: 'trebuchet' }, { id: 'UNIT_COG_CARAVEL', game: 'cog' }],
  RENAISSANCE: [{ id: 'UNIT_PIKE_AND_SHOT', game: 'pike_and_shot' }, { id: 'UNIT_MUSKETEER', game: 'musketeers' }, { id: 'UNIT_CUIRASSIER', game: 'cuirassiers' }, { id: 'UNIT_CANNON_BATTERY', game: 'cannon' }, { id: 'UNIT_GALLEON', game: 'galleon' }],
  INDUSTRIAL: [{ id: 'UNIT_RIFLE_DIVISION', game: 'rifle_division' }, { id: 'UNIT_ARMORED_TANK', game: 'armored_division' }, { id: 'UNIT_ARTILLERY_CORPS', game: 'artillery_corps' }, { id: 'UNIT_INTERCEPTOR_WING', game: 'fighter_wing' }, { id: 'UNIT_BATTLESHIP_CARRIER', game: 'battleship' }],
  MODERN: [{ id: 'UNIT_MECH_INFANTRY', game: 'mech_infantry' }, { id: 'UNIT_MBT_DIVISION', game: 'main_battle_tank' }, { id: 'UNIT_DRONE_SWARM', game: 'drone_swarm' }, { id: 'UNIT_STEALTH_FIGHTER', game: 'jet_fighter' }, { id: 'UNIT_MISSILE_CRUISER', game: 'missile_cruiser' }],
  FUTURE: [{ id: 'UNIT_EXOSUIT_TROOPER', game: 'powered_armour' }, { id: 'UNIT_HOVER_TANK', game: 'hover_tank' }, { id: 'UNIT_MECH_WALKER', game: 'assault_walker' }, { id: 'UNIT_ORBITAL_DROP_POD', game: 'powered_armour' }, { id: 'UNIT_VOID_DREADNOUGHT', game: 'void_dreadnought', name: 'Void Dreadnought', bundleName: 'UNIT_STAR_DESTROYER_CLASS' }],
};


