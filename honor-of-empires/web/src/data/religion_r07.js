/**
 * R07 — Religion: faith-appropriate clergy ladders, heads of faith (the Catholic papacy is a unique office),
 * missionary and non-missionary behaviour, missions, institutions and pilgrimages.
 *
 * Religion competes independently of borders, in the spirit of Rome: Total War. Every province holds a gradual
 * mix of faiths (territory.faiths, shares summing to 1; territory.faith stays the majority for older code).
 * Adoption of a state faith needs only its technology and age; where faiths actually live still follows the
 * natural spread geography (holy sites, neighbours, missions). Nothing converts instantly or everywhere.
 */

/** Five clergy ranks per faith (career tiers 1–5). Keys: faith id, then family fallback. */
export const CLERGY_LADDERS = {
  REL_CATHOLIC: ['Priest', 'Bishop', 'Archbishop', 'Cardinal', 'Cardinal-Bishop'],
  REL_ORTHODOX: ['Priest', 'Archimandrite', 'Bishop', 'Metropolitan', 'Patriarch'],
  REL_PROTESTANT: ['Pastor', 'Dean', 'Superintendent', 'Bishop', 'Presiding Bishop'],
  REL_ABRAHAMIC_CHR: ['Deacon', 'Presbyter', 'Bishop', 'Metropolitan', 'Patriarch'],
  REL_ABRAHAMIC_ISL: ['Muezzin', 'Imam', 'Qadi', 'Mufti', 'Grand Mufti'],
  REL_SUNNI: ['Imam', 'Khatib', 'Qadi', 'Mufti', 'Shaykh al-Islam'],
  REL_SHIA: ['Mullah', 'Hojatoleslam', 'Mujtahid', 'Ayatollah', 'Grand Ayatollah'],
  REL_JUDAISM: ['Cantor', 'Rabbi', 'Dayan', 'Rosh Yeshiva', 'Chief Rabbi'],
  REL_BUDDHISM: ['Samanera', 'Bhikkhu', 'Thera', 'Mahathera', 'Sangharaja'],
  REL_HINDUISM: ['Pujari', 'Purohita', 'Pandit', 'Acharya', 'Jagadguru'],
  REL_VEDIC: ['Adhvaryu', 'Udgatr', 'Hotr', 'Brahman', 'Rajapurohita'],
  REL_JAINISM: ['Shravaka', 'Muni', 'Upadhyaya', 'Acharya', 'Ganadhara'],
  REL_SIKHISM: ['Sevadar', 'Granthi', 'Ragi', 'Panj Pyare', 'Jathedar'],
  REL_CONFUCIAN: ['Ritualist', 'Erudite', 'Academician', 'Minister of Rites', 'Grand Master of Rites'],
  REL_TAOISM: ['Daoist Novice', 'Daoshi', 'Abbot', 'Ordained Master', 'Celestial Master'],
  REL_SHINTO: ['Miko', 'Negi', 'Gon-guji', 'Guji', 'Saishu'],
  REL_ZOROASTRIAN: ['Herbad', 'Mobed', 'Dastur', 'High Mobed', 'Mobedan Mobed'],
  REL_HELLENIC: ['Acolyte', 'Hiereus', 'Exegete', 'Archiereus', 'Pontifex Maximus'],
  REL_NORSE: ['Thrall of the Hof', 'Gothi', 'Hof Gothi', 'Lawspeaker-Gothi', 'Allsherjargothi'],
  REL_DRUIDIC: ['Ovate', 'Bard', 'Druid', 'Arch-Druid', 'Chief Druid'],
  REL_SOLAR: ['Wab Priest', 'Lector Priest', 'Hem-Netjer', 'Second Prophet', 'First Prophet of the Sun'],
  REL_MESOPOTAMIAN: ['Pashishu', 'Kalu', 'En Priest', 'Sanga', 'High Priest of the Esagila'],
  REL_MESOAMERICAN: ['Tlamacazton', 'Tlamacazqui', 'Tlenamacac', 'Tlatoani of Priests', 'Quetzalcoatl Totec Tlamacazqui'],
  REL_ANDEAN: ['Yanacona', 'Camayoc', 'Huaca Keeper', 'Hatun Villac', 'Villac Umu'],
  REL_SECULAR: ['Lecturer', 'Celebrant', 'Ethics Officer', 'Chair of Conscience', 'President of the Humanist Council'],
  folk: ['Spirit-Watcher', 'Shaman', 'Elder Shaman', 'Spirit-Speaker', 'Keeper of the Ancestors'],
  pagan: ['Acolyte', 'Priest', 'High Priest', 'Hierophant', 'Oracle'],
};

/** One head of each faith in the world, held by a nation: the nation of that faith holding one of its seats
 *  (Rome for the Pope, Mecca for the Caliph…), or else the nation of that faith with the most followers. `unique: true` marks the papacy. Powers: blessing
 *  (another nation of the faith gains stability), censure (a nation of the faith loses stability) and, for the
 *  Pope alone, excommunication and the call to crusade. */
export const FAITH_HEADS = {
  REL_CATHOLIC: { seats: ['Rome'], title: 'Pope', office: 'The Holy See', unique: true, effects: { influence: 1.5, stability: 5 } },
  REL_ORTHODOX: { seats: ['Thessaloniki'], title: 'Ecumenical Patriarch', office: 'The Patriarchate', effects: { influence: 1, stability: 4 } },
  REL_ABRAHAMIC_CHR: { seats: ['Jerusalem'], title: 'Patriarch of the Church', office: 'The Great Church', effects: { influence: 0.8, stability: 3 } },
  REL_PROTESTANT: { seats: [], title: 'Moderator of the Synod', office: 'The General Synod', effects: { influence: 0.6, researchPct: 3 } },
  REL_ABRAHAMIC_ISL: { seats: ['Mecca'], title: 'Caliph', office: 'The Caliphate', effects: { influence: 1, stability: 4 } },
  REL_SUNNI: { seats: ['Mecca'], title: 'Caliph', office: 'The Caliphate', effects: { influence: 1, stability: 4 } },
  REL_SHIA: { seats: ['Najaf', 'Qom'], title: 'Grand Ayatollah', office: 'The Marja\'iyya', effects: { influence: 0.8, stability: 4 } },
  REL_JUDAISM: { seats: ['Jerusalem'], title: 'Exilarch', office: 'The Exilarchate', effects: { influence: 0.5, researchPct: 3 } },
  REL_BUDDHISM: { seats: ['Patna'], title: 'Sangharaja', office: 'The Supreme Sangha', effects: { influence: 0.6, stability: 4 } },
  REL_HINDUISM: { seats: ['Varanasi'], title: 'Jagadguru', office: 'The Four Mathas', effects: { influence: 0.6, stability: 3 } },
  REL_SIKHISM: { seats: ['Amritsar'], title: 'Jathedar of the Akal Takht', office: 'The Akal Takht', effects: { influence: 0.5, stability: 3 } },
  REL_TAOISM: { seats: ['Nanchang'], title: 'Celestial Master', office: 'The Way of the Celestial Masters', effects: { influence: 0.5, growthPct: 2 } },
  REL_ZOROASTRIAN: { seats: ['Tabriz'], title: 'Mobedan Mobed', office: 'The Fire Temple of Adur Gushnasp', effects: { influence: 0.5, stability: 3 } },
  REL_HELLENIC: { seats: ['Rome', 'Aegean Islands'], title: 'Pontifex Maximus', office: 'The College of Pontiffs', effects: { influence: 0.5, stability: 3 } },
};
export const HEAD_POWERS = {
  blessing: { influence: 15, stability: 6, turns: 6, opinion: 10, cooldown: 6 },
  censure: { influence: 20, stability: -6, turns: 6, opinion: -15, cooldown: 8 },
  excommunicate: { influence: 40, stability: -12, turns: 10, opinion: -40, cooldown: 15, only: 'REL_CATHOLIC' },
};

/** Missionary faiths reach into foreign lands; the others guard and deepen their own. */
export const MISSIONARY_FAITHS = ['REL_ABRAHAMIC_CHR', 'REL_CATHOLIC', 'REL_ORTHODOX', 'REL_PROTESTANT', 'REL_ABRAHAMIC_ISL', 'REL_SUNNI', 'REL_SHIA', 'REL_BUDDHISM', 'REL_SIKHISM'];

/** Shares and spread. */
export const SHARES = {
  step: 0.35,          // a successful conversion moves this share of the people (a majority flips after two)
  chanceMult: 1.6,     // and happens a little more often than the old all-at-once flip
  missionStep: 0.06,   // a mission moves this share each turn while it lasts
  clergyStep: 0.04,    // a clergy Great Person posted to a province moves this share each turn (more by tier)
  institutionStep: 0.02, // an institution moves this share each turn, for good
  minShare: 0.02,      // smaller shares fade away
};

/** Institutions by faith family: one per province, permanent, a steady pull and a local bonus. */
export const INSTITUTIONS = {
  christian: { name: 'Monastery', effects: { research: 0.3, stability: 2 } },
  islamic: { name: 'Madrasa', effects: { research: 0.4, stability: 1 } },
  abrahamic: { name: 'Yeshiva', effects: { research: 0.4, stability: 1 } },
  dharmic: { name: 'Vihara and Ashram', effects: { research: 0.2, stability: 3 } },
  east_asian: { name: 'Academy of Rites', effects: { research: 0.3, influence: 0.1 } },
  iranic: { name: 'Fire Temple', effects: { stability: 3 } },
  pagan: { name: 'Sacred Precinct', effects: { stability: 2, influence: 0.1 } },
  folk: { name: 'Sacred Grove', effects: { stability: 2 } },
  secular: { name: 'Humanist Society', effects: { research: 0.4 } },
};

/** New religious actions (one-tap, like the existing five) and their costs. */
export const REL_ACTIONS = {
  send_mission: { influence: 15, gold: 40, turns: 8, cooldown: 3, text: 'Send missionaries to a province: they move 6% of its people a turn toward your faith for 8 turns. Missionary faiths may go abroad; the others work at home.' },
  found_institution: { influence: 20, gold: 120, stone: 40, cooldown: 4, text: 'Found a faith institution in one of your provinces: a lasting pull toward your faith and a local bonus.' },
  pilgrimage: { gold: 60, cooldown: 8, fervor: 10, stability: 4, turns: 5, text: 'Send pilgrims to a holy site of your faith: +10 fervor and +4 stability for 5 turns. A foreign keeper of the site earns their gold.' },
  head_blessing: { cooldown: 6, text: 'As head of your faith, bless another nation of the faith.' },
  head_censure: { cooldown: 8, text: 'As head of your faith, censure a nation of the faith.' },
  excommunicate: { cooldown: 15, text: 'As Pope, excommunicate a Catholic ruler.' },
};
