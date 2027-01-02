/* Core Build 0.32: map pop-ups — tap a city, a work, a camp or a battle on the map to see its art and what it does.
 * Numbers come from the economy itself: a building's share is the territory's yield with it minus without it. */
import { amount as goods } from '../data/real_units.js';
import { headcount } from '../data/numbers.js';
import { townNameIn } from '../data/interwar.js';
import { townSites, townAt, TOWN_FOCI, TOWN_LEVELS } from '../sim/towns.js';
import { territoryYield, cityLevelInfo, wallAgeNote, folkScale } from '../sim/effects.js';
import { yearsPerTurn } from '../sim/util.js';
import { BUILDING_BY_ID, ERA_BY_ID, UNIT_BY_ID, RAIL, ROAD } from '../data/rules.js';
import { STRATEGIC_BY_ID, depositsOf } from '../data/resources.js';
import { MEGAPROJECT_BY_ID, SPACE_BODY_BY_ID } from '../data/future.js';
import { MAP } from '../sim/world.js';
import { LANDMARK_TYPES } from '../data/landmarks.js';

/** Thousands of people, as every other screen shows them. */
const people = headcount;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RES = [['food', 'food'], ['wood', 'wood'], ['stone', 'stone'], ['gold', 'gold'], ['research', 'research'], ['influence', 'influence'], ['manpower', 'manpower']];
const fmt = (v) => { const a = Math.abs(v); return (v >= 0 ? '+' : '−') + (a >= 10 ? Math.round(a) : Math.round(a * 10) / 10); };
const turnYears = (st, civ) => yearsPerTurn(civ?.eraId ?? 'ancient');

/** Per-turn yield of a territory, with optional buildings taken away (to measure what they add). */
function yieldPerTurn(st, tid, without = []) {
  let s = st;
  if (without.length) {
    const c = st.cities[tid];
    s = { ...st, cities: { ...st.cities, [tid]: { ...c, buildings: c.buildings.filter(b => !without.includes(b)) } } };
  }
  const y = territoryYield(s, tid), k = turnYears(st, st.civilizations[st.territories[tid].owner]);
  const o = {}; for (const [key] of RES) o[key] = (y[key] || 0) * k;
  o.foodNet = ((y.food || 0) - (y.foodUse || 0)) * k;
  return o;
}
/** What some buildings add to a territory each turn, as "+12 food · +3 gold". */
function shareOf(st, tid, ids) {
  try {
    const full = yieldPerTurn(st, tid), less = yieldPerTurn(st, tid, ids);
    const parts = RES.map(([k, n]) => [n, full[k] - less[k]]).filter(([, d]) => Math.abs(d) >= 0.05).map(([n, d]) => `${d >= 0 ? '+' : '−'}${goods(n, Math.abs(d))} ${n}`);
    return parts.join(' · ');
  } catch { return ''; }
}
const effectLine = (b) => {
  const e = b.effects || {}, out = [];
  if (e.walls) out.push(`walls level ${e.walls}`);
  if (e.stability) out.push(`${fmt(e.stability)} stability`);
  if (e.airDefence) out.push(`${fmt(e.airDefence)}% air defense`);
  if (e.harbor) out.push('builds and shelters ships');
  return out.join(' · ');
};
const ownerOf = (st, tid) => { const o = st.territories[tid]?.owner; return o ? st.civilizations[o] : null; };
const nameOf = (st, tid) => st.cities[tid]?.name ?? MAP.byId.get(tid)?.name ?? tid;
const units = (u) => Object.entries(u || {}).filter(([, n]) => n > 0).map(([id, n]) => `${n}× ${UNIT_BY_ID[id]?.name ?? id}`).join(', ');

const TITLES = {
  shield_dome: 'Planetary Shield',
  watchtower: 'Watchtower', border_fort: 'Fortress', heavy_defense: 'Heavy Defenses', great_wonder: 'Great Wonder',
  airfield_starport: 'Airfield', transport_hub: 'Transport Hub', rail_logistics: 'Rail Depot', port_early: 'Harbor', port_late: 'Port',
  factory_industrial: 'Factory', power_refinery: 'Power & Refinery', research_future: 'Research Lab', trade_post: 'Trade Post',
  mine: 'Mine', farm_early: 'Farms', farm_late: 'Farms', lumber_early: 'Lumber Camp', lumber_late: 'Lumber Mill', quarry_early: 'Quarry',
  civic_ancient: 'Temple Quarter', civic_medieval: 'Cathedral Quarter',
};

/** Build the pop-up for a tapped map object. Returns { title, sub, rows: [[label, value]], note, tid }. */
export function mapInfo(st, hit) {
  const tid = hit.tid, civ = ownerOf(st, tid), city = st.cities[tid];
  const where = `${esc(nameOf(st, tid))}${civ ? ' · ' + esc(civ.displayName) : ''}`;
  const rows = [];
  switch (hit.kind) {
    case 'town': {
      const site = townSites(tid)[hit.site], town = townAt(st, tid, hit.site);
      if (!site) return { title: 'Town site', sub: where, rows, tid };
      if (!town) return { title: esc(townNameIn(st, site.n)), sub: `${hit.townArtStatus === 'under_construction' ? 'Founding queued' : hit.townArtStatus === 'burned_ruined' ? 'Ruined town site' : 'Open town site'} · ${where}`, rows: [['Road', site.r ? `to ${esc(nameOf(st, site.r))}` : 'by the shore']], note: 'Found a village here from the city panel. It grows along the road and takes the focus you choose.', tid };
      const f = TOWN_FOCI[town.focus];
      rows.push(['Focus', `${f.icon} ${esc(f.name)}`]);
      for (const l of [2, 3]) if (f.bonus[l]) rows.push([`${town.level >= l ? '✓' : '○'} ${esc(f.bonus[l].name)}`, `at ${esc(TOWN_LEVELS[l - 1].name)}`]);
      return { title: esc(townNameIn(st, site.n)), sub: `${esc(TOWN_LEVELS[town.level - 1].name)} · ${where}`, rows, tid };
    }
    case 'city': {
      if (city.ruins) return { title: `Ruins of ${esc(city.name)}`, sub: where, rows: [['State', 'Burned to the ground']], note: 'Nothing is produced here until the city is rebuilt.', tid };
      const lv = cityLevelInfo(city.level);
      const t = st.territories[tid];
      rows.push(['Population', people(t.pop * folkScale(st, t, st.civilizations[t.owner] ? t.owner : st.playerCivilizationId))]);
      try {
        const y = yieldPerTurn(st, tid);
        rows.push(['Food / turn', `${goods('food', y.food)} grown, ${goods('food', y.foodNet)} spare`]);
        for (const [k, n] of RES.slice(1)) if (Math.abs(y[k]) >= 0.05) rows.push([`${n[0].toUpperCase() + n.slice(1)} / turn`, `${y[k] >= 0 ? '+' : '−'}${goods(k, Math.abs(y[k]))}`]);
      } catch { /* a foreign city we cannot compute */ }
      if (city.walls) { const note = wallAgeNote(city, ERA_BY_ID[st.civilizations[st.playerCivilizationId]?.eraId]?.index ?? 0); rows.push(['Walls', `level ${city.walls}${note ? ` — ${note}` : ''}`]); }
      if (city.siege) rows.push(['Siege', `under siege by ${esc(st.civilizations[city.siege.by]?.displayName ?? 'an enemy')}`]);
      if (city.buildings?.length) rows.push(['Buildings', city.buildings.map(b => esc(BUILDING_BY_ID[b]?.name ?? b)).join(', ')]);
      const g = units(city.garrison); if (g) rows.push(['Garrison', esc(g)]);
      return { title: esc(city.name), sub: `${esc(lv.name)} · ${civ ? esc(civ.displayName) : ''}${civ?.capitalId === tid ? ' · Capital' : ''}`, rows, tid };
    }
    case 'works': {
      const ids = hit.ids || [];
      for (const id of ids) {
        const b = BUILDING_BY_ID[id]; if (!b) continue;
        const share = shareOf(st, tid, [id]);
        rows.push([esc(b.name), esc([share && `${share} per turn`, effectLine(b), b.text].filter(Boolean).join(' — '))]);
      }
      if (['watchtower', 'border_fort', 'heavy_defense'].includes(hit.type) && city?.walls) rows.unshift(['Walls', `level ${city.walls} — a walled city cannot be taken in one assault; besiegers must starve it or breach the walls`]);
      if (hit.type === 'mine') for (const r of depositsOf(MAP.byId.get(tid))) { const d = STRATEGIC_BY_ID[r.id ?? r]; if (d) rows.push([`${d.icon} ${esc(d.name)}`, esc(d.text)]); }
      if (hit.type === 'rail_logistics' || hit.type === 'transport_hub') rows.push(['Railway', `${fmt(RAIL.gold * turnYears(st, civ))} gold per turn; armies ride five territories a turn through friendly land`]);
      if (hit.type === 'airfield_starport') { const g = units(Object.fromEntries(Object.entries(city?.garrison || {}).filter(([u]) => UNIT_BY_ID[u]?.air))); if (g) rows.push(['Air wings based here', esc(g)]); }
      if (hit.type === 'great_wonder') for (const p of st.space?.[civ?.id]?.done || []) { const m = MEGAPROJECT_BY_ID[p]; if (m) rows.push([esc(m.name), esc(m.text)]); }
      if (!rows.length) rows.push(['', 'Part of the city\'s works.']);
      return { title: TITLES[hit.type] ?? 'Works', sub: where, rows, tid };
    }
    case 'siege': {
      const by = st.civilizations[city?.siege?.by];
      rows.push(['Besiegers', esc(by?.displayName ?? 'Enemy army')]);
      if (city?.walls) rows.push(['Walls holding', `level ${city.walls}`]);
      if (city?.foodStore != null) rows.push(['Food store', `${Math.round(city.foodStore)} — the city starves when it runs out`]);
      return { title: 'Siege Camp', sub: where, rows, tid };
    }
    case 'battle': {
      const news = (st.newsLog || []).filter(n => n.kind === 'battle' && n.turn === st.turn && n.territoryId === tid);
      for (const n of news) rows.push(['', esc(n.text)]);
      return { title: 'Battle report', sub: where, rows, tid };
    }
    case 'air': rows.push(['Wings', esc(units(Object.fromEntries(Object.entries(city?.garrison || {}).filter(([u]) => UNIT_BY_ID[u]?.air))))]);
      rows.push(['', 'Fighters win the skies within their range; bombers strike cities and armies.']);
      return { title: 'Air Wing', sub: where, rows, tid };
    case 'bridge': {
      const paved = (st.territories[tid]?.roads || 0) >= 2 ? 'Railway bridge' : 'Road bridge';
      rows.push(['', `Carries the road over the river. Armies march on without stopping to ford; roads earn ${fmt(ROAD.gold * turnYears(st, civ))} gold per turn.`]);
      return { title: paved, sub: where, rows, tid };
    }
    case 'landmark': {   // 0.35: a natural landmark and what it gives its owner
      const L = hit.landmark, T = LANDMARK_TYPES[L.type];
      rows.push(['Gives', esc(T.text)]);
      rows.push(['Held by', civ ? esc(civ.displayName) : 'No one yet — settle this land to claim it']);
      return { title: esc(L.name), sub: `${esc(T.name)} · ${esc(MAP.byId.get(tid)?.name ?? '')}`, rows, note: esc(L.text), tid };
    }
    case 'status': {     // 0.35: a status badge on a city or an army
      rows.push(['', esc(hit.status.text)]);
      return { title: esc(hit.status.title), sub: where, rows, tid };
    }
    case 'megaproject': {
      for (const p of hit.ids || []) { const m = MEGAPROJECT_BY_ID[p]; if (m) rows.push([esc(m.name), esc(m.text)]); }
      if (!rows.length) for (const c of (st.space?.[civ?.id]?.colonies || []).filter(x => x.arriveTurn > st.turn)) rows.push([esc(SPACE_BODY_BY_ID[c.body]?.name || 'A new world'), `arrives in ${c.arriveTurn - st.turn} ${c.arriveTurn - st.turn === 1 ? 'turn' : 'turns'}`]);
      return { title: hit.title, sub: where, rows, tid };
    }
    case 'node': {
      for (const r of depositsOf(MAP.byId.get(tid))) { const d = STRATEGIC_BY_ID[r.id ?? r]; if (d) rows.push([`${d.icon} ${esc(d.name)}`, esc(d.text)]); }
      return { title: 'Untapped Deposit', sub: where, rows, note: 'Hold this land with a city to work it.', tid };
    }
  }
  return { title: '', sub: where, rows, tid };
}
