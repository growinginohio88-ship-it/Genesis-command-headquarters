/**
 * The War for the Isles, taught by the national adviser: rule first, then fight, then win.
 * A lesson is done when its order is given (`orders`) or when the realm shows it (`check`). `message` may read the campaign.
 */
import { pairKey } from '../sim/util.js';
import { terr } from '../sim/world.js';

const mine = (st, pid) => Object.values(st.territories).filter(t => t.owner === pid);
const atWar = (st, pid, id) => st.diplomacy?.[pairKey(pid, id)]?.status === 'war';
const enemies = (st, pid) => Object.values(st.civilizations).filter(c => c.alive && c.id !== pid && atWar(st, pid, c.id));
const strength = (st, id) => Object.values(st.armies).filter(a => a.owner === id).reduce((n, a) => n + Object.values(a.units).reduce((x, y) => x + y, 0), 0) + mine(st, id).length;
const isScots = (civ) => [civ?.historicalRealmId, civ?.nationId].includes('nat_medieval_094');
const EDINBURGH = '5030', BERWICK = '5031';

/** The first prize of the war: Edinburgh for the Scots, the weakest free neighbour for everyone else. */
export function firstPrize(st, pid) {
  const civ = st.civilizations[pid], held = (id) => st.territories[id]?.owner;
  if (isScots(civ)) for (const id of [EDINBURGH, BERWICK]) if (held(id) && held(id) !== pid) return { id, owner: held(id) };
  const near = new Map();
  for (const t of mine(st, pid)) for (const n of terr(t.id).adj) { const o = held(n); if (o && o !== pid && !st.diplomacy?.[pairKey(pid, o)]?.overlord) near.set(n, o); }
  const list = [...near].map(([id, owner]) => ({ id, owner })).sort((a, b) => strength(st, a.owner) - strength(st, b.owner) || a.id.localeCompare(b.id));
  if (list.length) return list[0];
  const sea = Object.values(st.civilizations).filter(c => c.alive && c.id !== pid && !st.diplomacy?.[pairKey(pid, c.id)]?.overlord).sort((a, b) => strength(st, a.id) - strength(st, b.id))[0];
  return sea ? { id: sea.capitalId, owner: sea.id } : null;
}
const place = (st, id) => st.cities[id]?.name || terr(id).name;
const prizeText = (st, pid, say) => { const p = firstPrize(st, pid); return p ? say(place(st, p.id), st.civilizations[p.owner].displayName) : 'No rival stands near. Look across the water.'; };

export const ISLES_LESSONS = [
  { id: 'map', title: 'The Isles in 1300', panel: null, orders: [], look: true, message: (st, pid) => {
    const scots = isScots(st.civilizations[pid]);
    return `${scots ? 'Sir William, this is Scotland. King Edward holds Edinburgh and Berwick.' : 'This is our realm, my ruler, and around it our rivals.'} Drag the map to move and scroll or pinch to zoom. Tap a province to see who holds it.`; } },
  { id: 'cities', title: 'Build in our cities', panel: 'cities', orders: ['build'], message: () => 'A city works for us only when it builds. Open the capital and order a farm, market or barracks that we can afford.' },
  { id: 'trade', title: 'Trade with our neighbours', panel: 'diplomacy', orders: [], check: (st, pid) => Object.entries(st.diplomacy || {}).some(([k, r]) => r.trade && k.split('|').includes(pid)), message: () => 'Trade pays for armies. Choose a neighbour at peace with us and propose trade. A few agreements can double what we earn.' },
  { id: 'research', title: 'Choose our studies', panel: 'research', orders: ['research'], message: () => 'New knowledge opens new buildings, laws and soldiers. Choose a technology to study.' },
  { id: 'laws', title: 'Pass a law', panel: 'realm', tab: 'laws', orders: ['toggle_law'], message: () => 'Laws shape the whole realm for as long as they stand. Pass one that suits a people at war.' },
  { id: 'council', title: 'Appoint a council', panel: 'realm', tab: 'council', orders: ['assign_council'], message: () => 'Every seat in the council strengthens part of the realm. Give a free seat to one of our great people.' },
  { id: 'turn', title: 'Let time pass', panel: null, orders: [], since: 1, message: () => 'Orders are carried out when the turn ends. Press play to pass one year, then read what happened.' },
  { id: 'recruit', title: 'Raise soldiers', panel: 'military', tab: 'army', orders: ['recruit', 'form_army', 'reinforce_army'], message: () => 'Wars are won before they start. Recruit soldiers in the capital: spearmen hold, archers wound, knights break.' },
  { id: 'commander', title: 'Name a commander', panel: 'military', tab: 'army', orders: ['assign_gp', 'set_gp_automation'], check: (st, pid) => Object.values(st.armies).some(a => a.owner === pid && a.generalId), message: () => 'An army without a commander fights badly. Choose one for our strongest army.' },
  { id: 'march', title: 'March to the border', panel: 'military', tab: 'army', orders: ['army_move', 'set_front', 'create_front'], message: (st, pid) => prizeText(st, pid, (city) => `Select an army, press Move, and send it to our border nearest ${city}. Armies need food and roads behind them.`) },
  { id: 'war', title: 'Declare war', panel: 'diplomacy', orders: [], check: (st, pid) => enemies(st, pid).length > 0, message: (st, pid) => prizeText(st, pid, (city, foe) => `${city} is our first prize. Open ${foe} here and declare war. Their allies may join them, so be sure our armies are ready.`) },
  { id: 'attack', title: 'Attack', panel: 'military', tab: 'army', orders: ['assault'], check: (st, pid) => Object.values(st.activeEngagements || {}).some(e => e.attackerId === pid || e.defenderId === pid) || Object.values(st.cities).some(c => c.siege?.by === pid), message: (st, pid) => prizeText(st, pid, (city) => `Order our army to attack ${city}. In open battle, choose a tactic that suits the ground.`) },
  { id: 'capture', title: 'Take the city', panel: 'military', tab: 'army', orders: [], gain: 1, message: () => 'Walls stop an army for months. Select the besieging army and open Siege: starve them, break the walls with engines, or storm the breach.' },
  { id: 'hold', title: 'Hold what we take', panel: 'realm', tab: 'stability', orders: ['integrate', 'garrison_army', 'decision', 'toggle_law'], message: () => 'New provinces are restless. Leave soldiers there, and watch the causes of unrest on this page.' },
  { id: 'peace', title: 'War or peace', panel: 'diplomacy', orders: ['peace_deal'], check: (st, pid) => !enemies(st, pid).length, message: () => 'A long war empties the treasury. Offer peace while we are ahead, and ask for land or homage. Rivals who swear homage count toward victory.' },
  { id: 'sea', title: 'Across the water', panel: 'military', tab: 'fleet', orders: [], look: true, message: () => 'Ferries cross the narrow straits. For wider water, build ships in a harbour, raise a fleet, and place it on the sea between the two shores. Every ship carries some soldiers.' },
  { id: 'win', title: 'The Isles are yours to win', panel: 'realm', tab: 'victory', orders: [], look: true, message: () => 'You know all I can teach. Hold 75% of the map, or bring every rival under your rule. This page always shows how near we are.' },
];
