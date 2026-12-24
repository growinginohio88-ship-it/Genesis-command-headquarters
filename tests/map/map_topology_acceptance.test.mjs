// HOE-MAP-BETA-01 acceptance: territory topology, straits, adjacency and ownership-derived national borders.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { TERRITORIES } from '../../honor-of-empires/web/src/data/map_data.js';
import { ROADS } from '../../honor-of-empires/web/src/data/roads.js';
import { MAP } from '../../honor-of-empires/web/src/sim/world.js';
import { geometry, nationBorderModel } from '../../honor-of-empires/web/src/ui/map_view.js';
import { SEA_ZONES, TERRITORY_ZONES } from '../../honor-of-empires/web/src/data/sea_zones.js';
import { voyageTargets, voyagePath } from '../../honor-of-empires/web/src/sim/sea.js';

const BY = new Map(TERRITORIES.map(t => [t.id, t]));
const rings = d => d.split('M').filter(Boolean).map(r => r.replace(/Z/g, '').split('L').map(p => p.split(',').map(Number)));
const pts = id => rings(BY.get(id).d).flat();
const minDist = (a, b) => { let m = Infinity; for (const p of pts(a)) for (const q of pts(b)) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])); return m; };
const sharedEdges = new Map();   // "a|b" -> count of exact shared edges
for (const e of geometry.edges) if (e[5]) { const k = [e[4], e[5]].sort().join('|'); sharedEdges.set(k, (sharedEdges.get(k) || 0) + 1); }
const shares = (a, b) => (sharedEdges.get([a, b].sort().join('|')) || 0) > 0;

// Land links that cross water or meet at a single corner; anything else that is adjacent must share a border.
const STRAIT_CROSSINGS = ['1244|607', '1245|607', '1446|1455', '1458|723', '1155|1158', '1384|1385', '1350|443',
  '1036|1039', '1068|1070', '1068|1072', '1495|567'];
const WRAPPED_LAND_CONTACTS = ['471|474']; // verified 3 map units of shared seam
const CORNER_CONTACTS = ['1064|1095', '1066|1092', '1117|1120', '1526|836', '1540|1545', '1544|1546', '890|896', '892|895'];

// 2026-12-22: the CEO approved redrawing 28 borders and adding seven US states (tools/map_border_redraw.py); 807 -> 814.
test('the approved 814-territory baseline is preserved: same ids, same count', () => {
  assert.equal(TERRITORIES.length, 814);
  const ids = TERRITORIES.map(t => t.id).sort();
  assert.equal(new Set(ids).size, 814);
  assert.equal(createHash('sha256').update(ids.join(',')).digest('hex'), '5f735feb5c46692d03f84305c3b72f6b41538a8a11e7f6a0e17425ed82bb2b43');
});

test('every border edge is either a coast or shared by exactly two different territories', () => {
  const seen = new Map();
  for (const t of TERRITORIES) for (const r of rings(t.d)) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], ka = a.join(','), kb = b.join(','), k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
    const L = seen.get(k) || []; L.push(t.id); seen.set(k, L);
  }
  for (const [k, L] of seen) {
    assert.ok(L.length <= 2, `edge ${k} is used ${L.length} times`);
    if (L.length === 2) assert.notEqual(L[0], L[1], `territory ${L[0]} doubles back over edge ${k}`);
  }
});

test('land adjacency is valid, symmetric and agrees with the geometry', () => {
  for (const t of TERRITORIES) {
    assert.equal(new Set(t.adj).size, t.adj.length, `duplicate neighbour in ${t.id}`);
    for (const n of t.adj) {
      assert.notEqual(n, t.id, `self edge on ${t.id}`);
      assert.ok(BY.has(n), `${t.id} lists unknown neighbour ${n}`);
      assert.ok(BY.get(n).adj.includes(t.id), `adjacency ${t.id}-${n} is one-way`);
    }
  }
  const allowed = new Set([...STRAIT_CROSSINGS, ...CORNER_CONTACTS, ...WRAPPED_LAND_CONTACTS].map(k => k.split('|').sort().join('|')));
  for (const t of TERRITORIES) for (const n of t.adj) {
    if (t.id > n) continue;
    const k = [t.id, n].sort().join('|');
    assert.ok(shares(t.id, n) || allowed.has(k), `${t.id} ${t.name} - ${n} ${BY.get(n).name} are neighbours but share no border`);
  }
  // and the other way round: lands that share a border are neighbours
  for (const k of sharedEdges.keys()) { const [a, b] = k.split('|'); assert.ok(BY.get(a).adj.includes(b), `${a} and ${b} share a border but are not adjacent`); }
});

test('named straits are open water with the existing crossings kept as ferries', () => {
  const ferry = (a, b) => ROADS.some(r => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.f);
  for (const [a, b, name] of [['1446', '1455', 'Messina'], ['1244', '607', 'Gibraltar'], ['1245', '607', 'Gibraltar'], ['1458', '723', 'Bonifacio'],
    ['1155', '1158', 'Sunda'], ['1384', '1385', 'Cook'], ['1350', '443', 'Nemuro']]) {
    assert.ok(!shares(a, b), `${name}: ${a} and ${b} still share a land border`);
    assert.ok(minDist(a, b) >= 0.6, `${name}: shores ${a}/${b} are only ${minDist(a, b).toFixed(2)} apart`);
    assert.ok(MAP.byId.get(a).adj.includes(b), `${name}: the existing crossing ${a}-${b} was lost`);
    assert.ok(ferry(a, b), `${name}: the road ${a}-${b} should be a ferry`);
  }
  // Kerch: Crimea and the Taman shore were never neighbours; now the water between them is open too
  assert.ok(!shares('416', '414') && minDist('416', '414') >= 0.6);
});

test('Sicily is one island of its own; Spain and North Africa do not touch', () => {
  const sicily = rings(BY.get('1446').d);
  assert.equal(sicily.length, 1, 'Palermo is a single island outline');
  const spain = TERRITORIES.filter(t => t.country === 'Spain' && t.id !== '1253').map(t => t.id);
  const africa = TERRITORIES.filter(t => ['Morocco', 'Algeria'].includes(t.country)).map(t => t.id);
  for (const s of spain) for (const a of africa) assert.ok(!shares(s, a), `${s} and ${a} share a land border across the strait`);
});

test('Suez is land again: Egypt reaches Sinai and the Levant without a ship', () => {
  assert.ok(shares('1197', '1553'));
  const seen = new Set(['1198']), q = ['1198'];
  while (q.length) { const x = q.shift(); for (const n of MAP.byId.get(x).adj) if (!seen.has(n)) { seen.add(n); q.push(n); } }
  assert.ok(seen.has('1526'), 'Nile Delta reaches Jerusalem over land');
  assert.ok(seen.has('1197') && seen.has('1553'));
});

test('stray pieces sit with the land they belong to (Galloway is Scottish, Orkney with the Highlands)', () => {
  const inside = (id, [x, y]) => rings(BY.get(id).d).some(r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; });
  assert.ok(inside('1462', [877.7, 178.6]) && !inside('1472', [877.7, 178.6]), 'Galloway');
  assert.ok(inside('1459', [883.8, 157.2]) && !inside('1462', [883.8, 157.2]), 'Orkney');
  assert.equal(rings(BY.get('1472').d).length, 1, 'England (Newcastle) has no detached piece in Scotland');
});

test('national borders come from ownership: one outline per realm, each dividing line once', () => {
  const owners = new Map([['1446', 'A'], ['1455', 'A'], ['1439', 'A'], ['1401', 'B']]);
  const { byOwner, dividers } = nationBorderModel(id => owners.get(id));
  const between = (a, b, list) => list.filter(e => (e[4] === a && e[5] === b) || (e[4] === b && e[5] === a)).length;
  assert.equal(between('1455', '1439', dividers), 0, 'no national line between two lands of one realm');
  assert.equal(between('1455', '1439', byOwner.get('A')), 0);
  const ab = between('1439', '1401', dividers);
  assert.ok(ab > 0, 'realms A and B are divided');
  assert.equal(between('1439', '1401', byOwner.get('A')), ab, 'realm A outlines its side of the border');
  assert.equal(between('1439', '1401', byOwner.get('B')), ab, 'realm B outlines its side of the border');
  const keys = dividers.map(e => e.slice(0, 4).join(','));
  assert.equal(new Set(keys).size, keys.length, 'every dividing line is listed once (no doubled strokes)');
  // ownership change: Bari passes to B, so the A/B line moves to Calabria-Bari and the Bari-Naples line disappears
  owners.set('1439', 'B');
  const after = nationBorderModel(id => owners.get(id));
  assert.equal(between('1439', '1401', after.dividers), 0);
  assert.ok(between('1455', '1439', after.dividers) > 0);
  // independence of an island: a realm's coast is its outline, unclaimed coast is not
  const solo = nationBorderModel(id => (id === '1446' ? 'C' : undefined));
  const coast = solo.byOwner.get('C');
  assert.ok(coast.length > 0 && coast.every(e => e[4] === '1446' && !e[5]));
  assert.equal(solo.byOwner.size, 1);
});

test('land and sea routes: Suez opens, strait crossings and island rules unchanged', async () => {
  const { findPath } = await import('../../honor-of-empires/web/src/sim/orders.js');
  const mk = (known = []) => ({ territories: Object.fromEntries(MAP.ids.map(id => [id, { id, owner: null }])), research: { X: { known } }, civilizations: { X: { id: 'X', people: 'Plains People' } }, diplomacy: {}, armies: {} });
  const land = mk(), sail = mk(['sailing']);
  const steps = (st, a, b) => { const p = findPath(st, 'X', a, b); return p ? p.length - 1 : null; };
  assert.equal(steps(land, '1197', '1526'), 2, 'Cairo -> Sinai -> Jerusalem over land (was 30 steps round the map)');
  assert.equal(steps(land, '1245', '607'), 1, 'Gibraltar crossing kept');
  assert.equal(steps(land, '1446', '1455'), 1, 'Messina crossing kept');
  assert.equal(steps(land, '1458', '723'), 1, 'Bonifacio crossing kept');
  assert.equal(steps(land, '640', '1275'), null, 'Ireland to England still needs ships');
  assert.equal(steps(sail, '640', '1275'), 1, 'and ships still make it');
  assert.equal(steps(land, '1459', '1275'), 3, 'Scotland reaches southern England over land');
  assert.equal(steps(land,'471','474'),1,'Chukotka crosses the wraparound land seam without a fleet');
  for(const target of ['1453','1401','1446']){const p=findPath(sail,'X','1411',target);assert.ok(p,'Rome reaches mainland and approved Messina land crossing');assert.ok(p.slice(1).every((id,i)=>MAP.byId.get(p[i]).adj.includes(id)),'Sailing never replaces a legal land route with a sea shortcut');}
});

// ---- sea zones (Mark: "you shouldn't be able to invade Scotland from the English Channel") ----
const ZB = new Map(SEA_ZONES.map(z => [z.id, z]));
const SCOTLAND = TERRITORIES.filter(t => t.country === 'Scotland').map(t => t.id);

test('sea zones: every old zone id survives, links are symmetric, coasts point back', () => {
  const OLD_IDS = 'Z001 Z002 Z003 Z004 Z005 Z006 Z007 Z008 Z009 Z010 Z011 Z012 Z013 Z014 Z015 Z016 Z017 Z018 Z019 Z020 Z021 Z022 Z023 Z024 Z025 Z026 Z027 Z028 Z029 Z030 Z031 Z032 Z033 Z034 Z035 Z036 Z037 Z038 Z039 Z040 Z041 Z042 Z043 Z044 Z045 Z046 Z047 Z048 Z050 Z052 Z053 Z054 Z055 Z056 Z057 Z058 Z059 Z061 Z062 Z063 Z064 Z065 Z066 Z067 Z068 Z069 Z070 Z071 Z072 Z073 Z074 Z075 Z076 Z077 Z078 Z079 Z080 Z081 Z082 Z083 Z084 Z085 Z086 Z087 Z088 Z089 Z090 Z091 Z092 Z093 Z094 Z095 Z096 Z097 Z098 Z099 Z100 Z101 Z102 Z103 Z104 Z105 Z106 Z107 Z108 Z109 Z110 Z111 Z112 Z114 Z115 Z116 Z117 Z118 Z119 Z120 Z121 Z122 Z123 Z124 Z125 Z126 Z127 Z128 Z129 Z130 Z132 Z133 Z134 Z135 Z136 Z138 Z139 Z140 Z141 Z142 Z144 Z145 Z146 Z147 Z148 Z149 Z150 Z152 Z153 Z154 Z155 Z156 Z157 Z158 Z159 Z160 Z161 Z162 Z164 Z165 Z166 Z167 Z168 Z169 Z170 Z171 Z172 Z173 Z174 Z175 Z176 Z177 Z178 Z179 Z180 Z181 Z182 Z183 Z184 Z185 Z186 Z187 Z188 Z189 Z190 Z191 Z192 Z193 Z194 Z195 Z196 Z197 Z199 Z200 Z201 Z202 Z203 Z204 Z205 Z206 Z207 Z208'.split(' ');   // the 198 zones before the split
  assert.equal(OLD_IDS.length, 198);
  for (const id of OLD_IDS) assert.ok(ZB.has(id), 'old zone id kept for saves: ' + id);
  for (const z of SEA_ZONES) {
    if (!OLD_IDS.includes(z.id)) assert.ok(z.name, 'new seas are named: ' + z.id);
    for (const n of z.nb) assert.ok(ZB.get(n)?.nb.includes(z.id), 'symmetric ' + z.id + '-' + n);
    for (const t of z.land) assert.ok(TERRITORY_ZONES[t].includes(z.id), 'coast index ' + t + ' ' + z.id);
  }
  for (const [t, zs] of Object.entries(TERRITORY_ZONES)) for (const z of zs) assert.ok(ZB.get(z).land.includes(t), 'zone lists coast ' + z + ' ' + t);
});

test('sea zones: the English Channel does not touch Scotland; Scotland faces its own seas', () => {
  const ch = ZB.get('Z209');
  assert.equal(ch.name, 'English Channel');
  assert.ok(SCOTLAND.length >= 3);
  for (const t of SCOTLAND) {
    assert.ok(!ch.land.includes(t), 'Channel lands on ' + t);
    for (const z of TERRITORY_ZONES[t]) assert.ok(!ch.nb.includes(z), 'Channel borders Scottish sea ' + z);
  }
  const names = new Set(SCOTLAND.flatMap(t => TERRITORY_ZONES[t]).map(z => ZB.get(z).name));
  for (const n of ['Northern North Sea', 'Sea of the Hebrides']) assert.ok(names.has(n), n);
  // a one-zone hop out of the Channel reaches France and southern England only
  const cherbourg = TERRITORIES.find(t => t.name === 'Cherbourg').id;
  const near = voyageTargets(cherbourg, 1, false);
  for (const t of SCOTLAND) assert.ok(!near.includes(t));
  // reaching Scotland means sailing out of the Channel and through two more seas
  const path = voyagePath(cherbourg, '1462', 5, false);
  assert.equal(path.length, 3);
  assert.equal(ZB.get(path[0]).name, 'English Channel');
});

test('sea zones: key straits connect the seas they join', () => {
  const linked = (a, b) => ZB.get(a).nb.includes(b);
  const id = n => SEA_ZONES.find(z => z.name === n).id;
  for (const [a, b] of [['Alboran Sea', 'Portuguese Coast'], ['Alboran Sea', 'Balearic Sea'], ['Aegean Sea', 'Western Black Sea'],
    ['Levantine Sea', 'Aegean Sea'], ['English Channel', 'Southern North Sea'], ['Skagerrak', 'Kattegat'], ['Tyrrhenian Sea', 'Strait of Sicily'],
    ['Adriatic Sea', 'Ionian Sea']]) assert.ok(linked(id(a), id(b)), a + ' - ' + b);
  // the Balearic Sea no longer opens straight onto the Atlantic
  assert.ok(!linked(id('Balearic Sea'), id('Portuguese Coast')));
});

test('territory names sit on the land they name (tools/territory_name_repair.py)', () => {
  const name = id => BY.get(id).name;
  // Borneo no longer carries Singapore, Johor Bahru or Malacca; the Malay peninsula does
  assert.deepEqual(['33', '34', '35'].map(name), ['Kudat', 'Sandakan', 'Miri']);
  assert.equal(name('1166'), 'Malacca');
  assert.ok(!TERRITORIES.some(t => t.name === 'Pyrénées-Atlantiques'), 'French Guiana is not named after a Basque département');
  // Australia: the south-east holds Sydney, the Queensland coast Brisbane
  assert.equal(name('1285'), 'Sydney'); assert.equal(name('1312'), 'Brisbane');
  // historical formations: Scotland's Lowlands, Milan, Turin, Venice
  assert.equal(name('1462'), 'Edinburgh');
  assert.deepEqual(['1453', '1429', '1406'].map(name), ['Milan', 'Turin', 'Venice']);
});

test('capitals sit inside the territory named after them; countries match the land', () => {
  const inside = (id, lon, lat) => {
    const x = (lon + 180) * 5, y = (90 - lat) * 5; let c = false;
    for (const r of rings(BY.get(id).d)) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const byName = n => TERRITORIES.find(t => t.name === n).id;
  for (const [n, lon, lat] of [['London', -0.118, 51.5], ['Paris', 2.35, 48.86], ['Madrid', -3.7, 40.42], ['Beijing', 116.39, 39.91],
    ['Kuala Lumpur', 101.689, 3.14], ['Tehran', 51.422, 35.674], ['Mexico City', -99.133, 19.444], ['Nairobi', 36.815, -1.281],
    ['Bogota', -74.085, 4.598], ['Canberra', 149.129, -35.283], ['Accra', -0.219, 5.552], ['Tallinn', 24.728, 59.434],
    ['Helsinki', 24.94, 60.17], ['Edinburgh', -3.19, 55.95]]) assert.ok(inside(byName(n), lon, lat), n + ' lies in its own territory');
  const country = id => BY.get(id).country;
  assert.equal(country('1166'), 'Malaysia'); assert.equal(country('651'), 'Nigeria'); assert.equal(country('688'), 'Switzerland');
  assert.equal(country('255'), 'Uruguay'); assert.equal(name('255'), 'Montevideo');
  function name(id) { return BY.get(id).name; }
});
