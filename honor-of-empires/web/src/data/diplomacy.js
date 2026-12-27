/**
 * Diplomacy refinement: each nation's own opinion of another, with the reasons behind it; claims on land; and a
 * war goal for every war. Design rule (Mark): a penalty never just punishes, it always has several counters, so each
 * one lists its counters in DIPLOMACY_COUNTERS below.
 *
 * Opinion keeps the feel of the old single number: every reason fades by 2% a year, and the standing reasons
 * (trade, alliance, shared faith…) build up a little every year, exactly as the old drift did. The old number is
 * still kept on each pair as the average of the two sides, so older saves and older code read what they always did.
 */

export const OPINION = {
  decayPerYear: 0.98,
  min: -100, max: 100,
  prune: 0.05,          // reasons smaller than this are forgotten
  giftCap: 15,          // gifts raise opinion by at most this much at once; as the goodwill fades, gifts work again
  leaderFloor: -60,     // fear of a runaway leader never pushes opinion below this
};

/** Standing reasons: the relationship as it is now, felt a little more each year (opinion per year). Ideology and
 *  faith use IDEOLOGY.opinionSame/opinionOther and FAITH_RULES.opinionSame/opinionOther from the rules. */
export const STANDING = {
  war:            { label: 'At war', past: 'Recent war', perYear: -0.5 },
  trade:          { label: 'Trade agreement', past: 'Former trade agreement', perYear: 0.6 },
  alliance:       { label: 'Allies', past: 'Former alliance', perYear: 0.8 },
  marriage:       { label: 'Royal marriage', past: 'Former royal marriage', perYear: 0.3 },
  bloc:           { label: 'Same trade bloc', past: 'Former trade bloc', perYear: 0.4 },
  ideology_same:  { label: 'Same ideology', past: 'Once shared an ideology' },
  ideology_other: { label: 'Rival ideology', past: 'Old ideological rivalry' },
  faith_same:     { label: 'Same faith', past: 'Once shared a faith' },
  faith_other:    { label: 'Another faith', past: 'Old religious rivalry' },
  respect:        { label: 'Your influence in the world', past: 'Once respected us', perYear: 0.12 },
  common_enemy:   { label: 'Common enemy', past: 'Fought a common enemy', perYear: 0.4 },
  holds_claim:    { label: 'Holds land we claim', past: 'Once held land we claimed', perYear: -0.25, capPerYear: -0.75 }, // per claim
  claims_ours:    { label: 'Claims our land', past: 'Once claimed our land', perYear: -0.15, capPerYear: -0.45 },       // per claim
};

/** One-off reasons (memories). Each fades by 2% a year like everything else. */
export const MEMORIES = {
  contract_scandal: 'Trade contract scandal',
  past: 'Past dealings',
  other: 'Other dealings',
  denounced: 'Denounced us',
  denounced_them: 'We denounced them',
  war_declared: 'Declared war on us',
  unprovoked: 'Attacked us without a cause',
  aggression: 'Wars of aggression',
  war_fought: 'War between us',
  peace: 'Made peace',
  alliance_broken: 'Broke our alliance',
  alliance_left: 'We left their alliance',
  trade_cancelled: 'Canceled our trade',
  trade_ended: 'We canceled their trade',
  intel_ended: 'Stopped sharing intelligence',
  declined: 'Turned down our proposal',
  gifts: 'Gifts',
  agreement: 'Signed an agreement',
  maps: 'Exchanged maps',
  wedding: 'Royal wedding',
  released: 'Released us from vassalage',
  liberated: 'Freed us from our overlord',
  independence: 'Threw off our rule',
  secession: 'Broke away from us',
  former_rulers: 'Our former rulers',
  spies: 'Caught spying on us',
  missionaries: 'Missionaries in our lands',
  holy_war: 'Holy war',
  holy_war_faith: 'Holy war on our faith',
  faith_head: 'Head of our faith',
  excommunication: 'Excommunicated',
  captives_ransomed: 'Ransomed our captives',
  captives_released: 'Released our captives',
  captives_executed: 'Executed our captives',
  envoys: 'Their envoys',
  aid: 'Sent us aid',
  land_deal: 'Land sold and bought',
  wmd: 'Weapons of mass destruction',
  cyber: 'Cyber attacks',
  proxy: 'Armed our cause',
  orbital: 'Orbital strikes',
  uprising: 'Machine uprising',
  leader: 'Fear of their lead',
  leader_rivals: 'Rivals ganging up on us',
  condemned: 'Condemned by the World Assembly',
  claims_forged: 'Forged claims on our land',
  claims_renounced: 'Renounced their claims',
  goal_achieved: 'Won the war against us',
  charter: 'Founded by charter',
  discord: 'Rumors and forged letters',
  insult: 'An insult to our honor',
  quarrel: 'A quarrel between our rulers',
};

/** Memories that count as a grievance: a nation holding one against another may declare a war of Retaliation. */
export const GRIEVANCES = ['denounced', 'war_declared', 'unprovoked', 'alliance_broken', 'spies', 'captives_executed', 'wmd', 'cyber', 'orbital', 'holy_war', 'claims_forged', 'excommunication', 'insult'];
export const GRIEVANCE_MIN = -5; // a grievance still remembered at −5 or worse

/** Claims. A claim lets a nation go to war with a just cause, costs less at the peace table and integrates faster. */
export const CLAIMS = {
  lostTurns: 40,        // a province taken from you stays claimed for this long
  secededTurns: 60,     // provinces that broke away stay claimed longer
  forgedTurns: 40,      // a forged claim lasts this long
  forgeTurns: 4,        // forging takes this long
  forgeTech: 'code_of_laws',
  forgeInfluence: 25,   // ×era scale
  forgeOpinion: -10,    // the target notices
  renounceOpinion: 8,   // per claim given up, up to renounceCap
  renounceCap: 24,
  renounceTurns: 40,    // renouncing also silences kin and holy claims on that nation for this long
  integrationBonus: 25, // a conquered province you had a claim on starts this much more integrated
  peaceDiscount: 0.6,   // claimed provinces cost 60% of the war score at the peace table
};
export const CLAIM_KINDS = {
  lost: { name: 'Lost province', aggression: 1 },
  seceded: { name: 'Broke away', aggression: 0 },
  forged: { name: 'Forged claim', aggression: 3 },
  kin: { name: 'Our people under foreign rule', aggression: 3 },
  holy: { name: 'Holy site of our faith', aggression: 2 },
};

/**
 * War goals. Every war has one. The goal decides how other nations see the war (aggression), how much more the
 * victim resents it, what achieving it means, and what costs less at the peace table.
 *  aggression: opinion lost with every nation that borders or deals with either side
 *  victim:     extra opinion the victim loses on top of the war itself
 *  stability:  a fading stability modifier for the attacker (militarist governments shrug it off)
 *  justified:  a just cause: the war weighs half as much on stability
 */
export const WAR_GOALS = {
  claim: { id: 'claim', name: 'Press our claim', needs: 'A claim on one of their provinces', aggression: null /* from the claim */, victim: 0, justified: true, territorial: true, scorePerTurn: 1, scoreCap: 15, text: 'Take one claimed province. Holding it adds war score every turn, and claimed provinces cost 40% less at the peace table.' },
  retaliation: { id: 'retaliation', name: 'Retaliation', needs: 'A grievance they gave you (denounced you, spied on you, broke an alliance, attacked you…)', aggression: 2, victim: 0, justified: true, text: 'Answer a wrong. Reparations and humiliation cost half at the peace table.' },
  liberation: { id: 'liberation', name: 'Liberation', needs: 'They hold other nations as vassals', aggression: 3, victim: -5, justified: true, text: 'Free the nations they hold as vassals. Win the war and every one of them goes free and remembers who freed it.' },
  humiliate: { id: 'humiliate', name: 'Humiliate a rival', needs: 'Open hostility (opinion −25 or worse on either side)', aggression: 5, victim: -5, justified: false, text: 'Win the war and make them admit it. Humiliation costs half at the peace table.' },
  subjugate: { id: 'subjugate', name: 'Make them our vassal', needs: 'Feudalism, and a nation at most half your size', aggression: 8, victim: -10, stability: -2, justified: false, text: 'Bend them to your rule. Vassalage costs 40% less at the peace table.' },
  conquest: { id: 'conquest', name: 'Conquest', needs: 'Nothing: always available', aggression: 10, victim: -15, stability: -4, justified: false, text: 'War for land without a cause. Neighbors and the victim resent it, and your people feel it for a while.' },
  // goals set by other systems, never chosen at the declare-war screen
  holy_war: { id: 'holy_war', name: 'Holy war', internal: true, aggression: 2, victim: 0, justified: true, text: 'A war of faith, proclaimed through religion.' },
  independence: { id: 'independence', name: 'Independence', internal: true, aggression: 0, victim: 0, justified: true, noAllies: true, text: 'Breakaway provinces fight for their freedom. Peace means independence; their old rulers keep a claim on them.' },
  civil_war: { id: 'civil_war', name: 'Civil war', internal: true, aggression: 0, victim: 0, justified: true, noAllies: true, text: 'Rebels take the field against their own rulers. It ends when the revolt does, or at a peace.' },
  uprising: { id: 'uprising', name: 'Machine uprising', internal: true, aggression: 0, victim: 0, justified: false, noAllies: true, text: 'The machines rise.' },
};
export const CHOOSABLE_GOALS = ['claim', 'retaliation', 'liberation', 'humiliate', 'subjugate', 'conquest'];
/** Governments that go to war without needing a cause at home. */
export const MILITARIST_GOVERNMENTS = ['tribal_horde', 'tribal_despotism', 'military_junta', 'despotic_empire', 'vanguard_state'];

export const GOAL_REWARD = { influence: 10, influencePerEra: 5, stability: 4, stabilityTurns: 5, defenderStability: 3 };
export const PEACE_DISCOUNTS = { vassalize: { subjugate: 0.6 }, humiliate: { humiliate: 0.5, retaliation: 0.5 }, reparations: { retaliation: 0.5 } };

/** Every diplomatic penalty and its counters (shown in the panel; the design rule says there are always several). */
export const DIPLOMACY_COUNTERS = {
  conquest: ['Forge a claim first (4 turns), then press it', 'Wait for a grievance and retaliate', 'Choose a lesser goal: humiliate or vassalage', 'Militarist governments feel no unrest from it', 'It fades; gifts, trade and treaties win neighbors back'],
  claims_against_you: ['Ask nothing: claims expire', 'Hand the province back in a peace or let it go', 'Trade, alliances and gifts outweigh it', 'The claimant may renounce its claims'],
  war_of_independence: ['Everything that ends a revolt stops a breakaway before it happens', 'Make peace: the rebels accept at once and you keep claims to retake the land later', 'Retake the provinces: the war is justified and costs little stability'],
  low_opinion: ['Gifts (up to +15 at a time)', 'Trade agreements, alliances, royal marriages and a shared trade bloc build opinion every year', 'Renounce claims on them', 'Release captives with honor', 'Your council envoys improve relations each turn', 'Every grievance fades'],
};
