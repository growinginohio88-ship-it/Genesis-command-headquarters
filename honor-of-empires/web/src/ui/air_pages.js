/** The Air and Drones pages: what the arm has, the order it follows as a whole, and its groups. */
import { UNIT_BY_ID } from '../data/rules.js';
import { knows } from '../sim/effects.js';
import { airSuperiorityCap } from '../sim/modernization.js';
import { aircraftPerWing } from '../sim/military_industry.js';
import { isDroneUnit, AIR_MISSIONS } from '../sim/warfare_24.js';
import { armOfUnit, droneMissionOf, GROUP_MISSIONS, isDroneGroup, missionsFor } from '../sim/air_command.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const count = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
/** Units of one arm in a set of troops. */
export const ofArm = (units, arm) => Object.fromEntries(Object.entries(units || {}).filter(([u, n]) => n > 0 && UNIT_BY_ID[u] && armOfUnit(UNIT_BY_ID[u]) === arm));
export const craftIn = (units) => Object.entries(units || {}).reduce((n, [u, k]) => n + aircraftPerWing(UNIT_BY_ID[u]) * k, 0);
/** What a nation has in one arm: { groups, bases: [{ city, units }], craft, wings }. */
export function armForces(st, pid, arm) {
  const groups = Object.values(st.armies).filter(a => a.owner === pid && Object.keys(ofArm(a.units, arm)).length);
  const bases = Object.values(st.cities).filter(c => st.territories[c.territoryId]?.owner === pid && !c.ruins && Object.keys(ofArm(c.garrison, arm)).length).map(city => ({ city, units: ofArm(city.garrison, arm) }));
  const all = [...groups.map(a => ofArm(a.units, arm)), ...bases.map(b => b.units)];
  return { groups, bases, craft: all.reduce((n, u) => n + craftIn(u), 0), wings: all.flatMap(u => Object.entries(u)) };
}
/** Whether the page of an arm should be shown: its technology is known, or it already has craft. */
export const armOpen = (st, pid, arm) => arm === 'drones' ? knows(st, pid, 'computers') || armForces(st, pid, arm).wings.length > 0 : knows(st, pid, 'aviation') || armForces(st, pid, arm).wings.length > 0;

export function missionName(id, arm) { const m = GROUP_MISSIONS[id]; return m ? arm === 'drones' && m.drone || m.name : ''; }
/** The order a group flies under, in words. */
export function groupMissionText(st, a, placeName) {
  const arm = isDroneGroup(a) ? 'drones' : 'air', own = a.airOrder;
  return own ? own.tid ? `Guarding ${placeName(st, own.tid)}` : missionName(own.mission, arm) : `Following the ${arm === 'drones' ? 'drone force' : 'air force'}`;
}
/** Buttons that give one group its own order. */
export function groupMissionHtml(st, a, placeName) {
  const arm = isDroneGroup(a) ? 'drones' : 'air', own = a.airOrder?.mission, pid = a.owner;
  const b = (id, name, text) => `<button class="act ${(own || '') === id ? 'primary' : ''}" aria-pressed="${(own || '') === id}" data-a="group-mission" data-id="${esc(a.id)}" data-mission="${id}" title="${esc(text)}">${esc(name.toUpperCase())}</button>`;
  return `<div class="acts">${b('', arm === 'drones' ? 'With the drone force' : 'With the air force', 'Follows the order given to the whole arm.')}${missionsFor(st, pid, arm, a.units).map(m => b(m.id, missionName(m.id, arm), m.text)).join('')}</div><p class="note">${esc(own ? a.airOrder.tid ? `Guarding ${placeName(st, a.airOrder.tid)}. ${GROUP_MISSIONS.guard.text}` : GROUP_MISSIONS[own].text : 'Follows the order given to the whole arm.')}</p>`;
}
export function armPageHtml(st, pid, arm, row) {
  const f = armForces(st, pid, arm), civ = st.civilizations[pid], drones = arm === 'drones';
  const now = drones ? droneMissionOf(civ) : civ.airMission || 'superiority';
  const orders = drones ? missionsFor(st, pid, 'drones').filter(m => !m.place).map(m => ({ id: m.id, name: m.drone, text: m.text, open: true }))
    : Object.values(AIR_MISSIONS).map(m => ({ id: m.id, name: m.name, text: m.desc, open: m.id !== 'bombing' || knows(st, pid, 'strategic_bombing') || knows(st, pid, 'total_war') }));
  const bombers = f.wings.filter(([u]) => UNIT_BY_ID[u].bomber).reduce((n, [, k]) => n + k, 0), wings = f.wings.reduce((n, [, k]) => n + k, 0);
  return `<div class="acts"><button class="act" data-a="automation-management">AUTO</button><button class="act" data-a="open-armory">ARMORY</button></div>
    <dl class="kv"><dt>${drones ? 'DRONES' : 'AIRCRAFT'}</dt><dd>${f.craft.toLocaleString('en-US')}${drones ? '. They cost no lives when they fall.' : ` in ${count(wings - bombers, 'fighter and attack wing')} and ${count(bombers, 'bomber wing')}`}</dd>${drones ? '' : `<dt>AIR SUPERIORITY CEILING</dt><dd>+${airSuperiorityCap(st, pid)}% to battles below. Radar, early warning aircraft and airfields raise it.</dd>`}${!drones && knows(st, pid, 'strategic_bombing') ? `<dt>BOMBERS</dt><dd>${civ.bombTarget ? `${esc(st.cities[civ.bombTarget]?.name || '')} <button class="act" data-a="order" data-o='${JSON.stringify({ type: 'set_bomb_target', territoryId: null })}'>CLEAR</button>` : 'Choose the richest enemy city in reach'}</dd>` : ''}</dl>
    <div class="sec">STANDING ORDER FOR ${drones ? 'THE DRONE FORCE' : 'THE AIR FORCE'}</div>
    <div class="acts">${orders.map(m => `<button class="act ${now === m.id ? 'primary' : ''}" aria-pressed="${now === m.id}" ${m.open ? '' : 'disabled'} data-a="${drones ? 'set-drone-mission' : 'set-air-mission'}" data-mission="${m.id}" title="${esc(m.open ? m.text : 'Requires Total War or Strategic Bombing')}">${esc(m.name.toUpperCase())}</button>`).join('')}</div>
    <p class="note">${esc(orders.find(m => m.id === now)?.text || '')} A group can be given its own order, such as guarding one place.</p>
    <div class="sec">${drones ? 'DRONE GROUPS' : 'NATIONAL AIR GROUPS'}</div>${f.groups.map(row).join('') || `<p class="note">${drones ? 'No drone groups yet. Train drones in a city with an airfield or factory.' : 'No air groups yet. Train aircraft in a city with an airfield or factory.'}</p>`}
    ${f.bases.map(({ city, units }) => `<div class="row"><div class="main"><b>${esc(city.name)}</b><span>${count(craftIn(units), drones ? 'drone' : 'aircraft', drones ? 'drones' : 'aircraft')} at this base</span></div><button class="act" data-a="air-group-menu" data-arm="${arm}" data-t="${city.territoryId}">${drones ? 'FORM DRONE GROUP' : 'FORM AIR GROUP'}</button></div>`).join('')}`;
}
