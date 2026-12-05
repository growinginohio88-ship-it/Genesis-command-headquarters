/** Context-driven multi-stage stories. Follow-up nodes are scheduled by the choice that names them. */
export const EVENT_CHAINS = [
  {
    id: 'chain_unrest_petition', era: null, condition: 'stability_low',
    title: 'Petition of the Provinces', subtitle: 'A Realm Under Strain',
    text: 'Delegates from restless provinces arrive together, demanding relief and a voice in government.',
    choices: [
      { label: 'Promise Reform', note: '−25 influence, +6 stability', instant: { influence: -25, stability: 6 }, next: 'chain_unrest_reform', delay: 3 },
      { label: 'Dismiss the Petition', note: '+20 influence, −5 stability', instant: { influence: 20, stability: -5 }, next: 'chain_unrest_defiance', delay: 2 },
    ],
  },
  {
    id: 'chain_unrest_reform', chainOnly: true, title: 'The Reform Convention', subtitle: 'Promises Come Due',
    text: 'Provincial representatives return with a concrete program of roads, courts, and local charters.',
    choices: [
      { label: 'Fund the Program', note: '−80 gold, +10 stability', instant: { gold: -80, stability: 10 } },
      { label: 'Grant Local Charters', note: '+5 stability, +15% trade for 10 turns', instant: { stability: 5 }, mod: { turns: 10, effects: { tradePct: 15 } } },
    ],
  },
  {
    id: 'chain_unrest_defiance', chainOnly: true, title: 'The Provinces Defy the Court', subtitle: 'Authority Challenged',
    text: 'The dismissed delegates return home as heroes. Local councils refuse taxes and raise armed guards.',
    choices: [
      { label: 'Offer an Amnesty', note: '−30 influence, +7 stability', instant: { influence: -30, stability: 7 } },
      { label: 'Send the Army', note: '+10% attack for 8 turns, −8 stability', instant: { stability: -8 }, mod: { turns: 8, effects: { attackPct: 10 } } },
    ],
  },
  {
    id: 'chain_faith_dispute', era: null, condition: 'faith_divided',
    title: 'Dispute of the Holy Houses', subtitle: 'Competing Faiths',
    text: 'Clergy and local leaders argue over worship, schools, and the standing of religious minorities.',
    choices: [
      { label: 'Call a Council', note: '−20 influence, +5 stability', instant: { influence: -20, stability: 5 }, next: 'chain_faith_council', delay: 3 },
      { label: 'Back the State Faith', note: '+20 influence, −4 stability', instant: { influence: 20, stability: -4 } },
    ],
  },
  {
    id: 'chain_faith_council', chainOnly: true, title: 'Council of Reconciliation', subtitle: 'A Settlement of Belief',
    text: 'The gathered clergy propose a settlement that can calm the realm or strengthen central doctrine.',
    choices: [
      { label: 'Protect Local Worship', note: '+9 stability', instant: { stability: 9 } },
      { label: 'Standardize Doctrine', note: '+12 influence, +10% research for 8 turns', instant: { influence: 12 }, mod: { turns: 8, effects: { researchPct: 10 } } },
    ],
  },
  {
    id: 'chain_spy_scandal', era: null, condition: 'spy_exposed',
    title: 'The Ciphered Letters', subtitle: 'A Foreign Hand',
    text: 'Intercepted correspondence points to a foreign network inside the court and treasury.',
    choices: [
      { label: 'Expose the Network', note: '+15 influence, +4 stability', instant: { influence: 15, stability: 4 }, next: 'chain_spy_trial', delay: 2 },
      { label: 'Turn Their Agents', note: '−40 gold, +15% research for 8 turns', instant: { gold: -40 }, mod: { turns: 8, effects: { researchPct: 15 } } },
    ],
  },
  {
    id: 'chain_spy_trial', chainOnly: true, title: 'Trial of the Foreign Agents', subtitle: 'The Court Watches',
    text: 'The trial implicates officials, merchants, and one prominent household.',
    choices: [
      { label: 'Public Proceedings', note: '+25 influence, +3 stability', instant: { influence: 25, stability: 3 } },
      { label: 'Secret Sentences', note: '+8 stability, −10% trade for 6 turns', instant: { stability: 8 }, mod: { turns: 6, effects: { tradePct: -10 } } },
    ],
  },
  {
    id: 'chain_debt_crisis', era: null, condition: 'in_debt',
    title: 'The Creditors Assemble', subtitle: 'The Price of Borrowing',
    text: 'Bankers and public creditors demand guarantees before they advance another coin.',
    choices: [
      { label: 'Guarantee the Debt', note: '+4 stability, −40 gold', instant: { stability: 4, gold: -40 }, next: 'chain_debt_settlement', delay: 3 },
      { label: 'Force New Terms', note: '+25 gold, −6 stability', instant: { gold: 25, stability: -6 } },
    ],
  },
  {
    id: 'chain_debt_settlement', chainOnly: true, title: 'A New Settlement', subtitle: 'Credit Restored',
    text: 'A workable settlement is ready for the seal, balancing repayment against growth.',
    choices: [
      { label: 'Protect Small Holders', note: '+7 stability', instant: { stability: 7 } },
      { label: 'Favor the Great Banks', note: '+80 gold, +10% trade for 8 turns', instant: { gold: 80 }, mod: { turns: 8, effects: { tradePct: 10 } } },
    ],
  },
  {
    id: 'chain_wonder_rivalry', era: null, condition: 'building_wonder',
    title: 'Rivals at the Monument', subtitle: 'A Visible Race',
    text: 'Reports confirm that another court is racing to complete a world wonder before yours.',
    choices: [
      { label: 'Drive the Works', note: '−60 gold, advance wonder 2 turns', instant: { gold: -60, wonderBoost: 2 }, next: 'chain_wonder_workers', delay: 2 },
      { label: 'Protect the Treasury', note: '+30 influence', instant: { influence: 30 } },
    ],
  },
  {
    id: 'chain_wonder_workers', chainOnly: true, title: 'The Builders’ Demands', subtitle: 'Stone, Timber, and Time',
    text: 'The accelerated works strain the crews. Their leaders demand better provisions.',
    choices: [
      { label: 'Improve Provisions', note: '−35 food, +5 stability', instant: { food: -35, stability: 5 } },
      { label: 'Press On', note: 'advance wonder 1 turn, −4 stability', instant: { wonderBoost: 1, stability: -4 } },
    ],
  },
];
