/** MC-12: shared production and platform classification. No new currencies or queues. */
export const industrialEra=u=>['industrial','modern','future'].includes(u?.era);
export const orbitalPlatform=u=>['orbital_battlestation','starfighter_wing','stealth_starfighter','orbital_bomber','orbital_gunship','void_dreadnought','aegis_orbital_ship'].includes(u?.id);
export const navalRole=u=>!u?.naval?null:u.dedicatedTransport||u.primaryTransport?'transport':/submarine|uboat|nuclear_sub|cloaked_sub/.test(u.id)?'submarine':u.carrierAir?'carrier':/destroyer|escort|frigate|corvette|liburnian|sloop/.test(u.id)?'screen':/battleship|battlecruiser|dreadnought|ship_of_the_line|ironclad|quinquereme/.test(u.id)?'capital':'cruiser';
export const airRole=u=>!u?.air?null:/recon_biplane/.test(u.id)?'recon':/torpedo_bomber/.test(u.id)?'maritime':/dive_bomber|cas_wing|gunship|attack_helicopter|loitering_drones|combat_ucav/.test(u.id)?'close_support':u.bomber?'strategic':/multirole/.test(u.id)?'multirole':'fighter';
export function airRoleProfile(u){const role=airRole(u);return ({fighter:{fighter:1,land:0,sea:0,bomb:0},multirole:{fighter:.8,land:.6,sea:.25,bomb:0},recon:{fighter:.15,land:.25,sea:.15,bomb:0},close_support:{fighter:.3,land:1,sea:.15,bomb:0},maritime:{fighter:.1,land:.1,sea:1,bomb:0},strategic:{fighter:0,land:.15,sea:0,bomb:1}})[role]||{fighter:0,land:0,sea:0,bomb:0};}
export function productionFacility(city,unit){
 const b=city?.buildings||[],industrial=b.includes('factory')||b.includes('nanoforge'),yard=b.includes('naval_dockyard'),field=b.includes('airfield');
 if(!city||city.ruins||city.siege)return 'Requires an operational city';
 if(orbitalPlatform(unit)&&!b.includes('launch_complex'))return 'Requires a Launch Complex in this city';
 if(unit.naval&&industrialEra(unit)&&!yard&&!industrial)return 'Requires a Naval Dockyard or Factory in this port';
 if(unit.air&&!orbitalPlatform(unit)&&!field&&!industrial)return 'Requires an Airfield or Factory in this city';
 return null;
}
export function militaryProductionWork(unit,count=1){
 const years=Math.max(0,Number(unit?.years)||0),n=Math.max(1,Math.floor(Number(count)||1));
 // Parallel production batches have economies of scale, never zero additional work.
 return years*(1+(n-1)*(unit?.naval ? .75 : unit?.air ? .5 : .25));
}
export function militaryProductionSpeed(city,unit){
 const b=city?.buildings||[];
 if(unit?.naval)return b.includes('naval_dockyard')?1.8:1;
 if(unit?.air)return b.includes('airfield')?1.5:1;
 if(unit?.role==='armor'||unit?.mounted&&industrialEra(unit))return b.includes('factory')||b.includes('nanoforge')?1.35:1;
 return b.includes('barracks')?2:1;
}
/** Platforms are replaced with new production; army modernization still handles land equipment. */
export function canRefitPlatform(from,to){return !!from&&!!to&&!from.naval&&!from.air&&!to.naval&&!to.air;}
export function navalCompositionModifier(units,opposing,byId){
 const profile=x=>{const p={total:0,screen:0,submarine:0,capital:0,carrier:0,transport:0};for(const [id,n] of Object.entries(x||{})){const role=navalRole(byId[id]);if(!role||n<=0)continue;const weight=n*Math.max(1,byId[id].attack||1);p.total+=weight;p[role]=(p[role]||0)+weight;}for(const k of Object.keys(p))if(k!=='total')p[k]/=Math.max(1,p.total);return p;};
 const a=profile(units),b=profile(opposing);if(!a.total||!b.total)return 1;
 // Small bounded fleet composition bonuses, separate from existing phase tactics.
 return Math.max(.8,Math.min(1.18,1+.18*a.screen*b.submarine+.16*a.submarine*(b.capital+b.carrier)-.14*a.submarine*b.screen+.10*Math.min(a.screen,a.capital+a.carrier)-.12*a.transport));
}

export function airBaseCapacity(city){if(!city||city.ruins||city.siege)return 0;const b=city.buildings||[];return 2+Math.max(0,Math.min(3,(city.level||1)-1))+(b.includes('factory')||b.includes('nanoforge')?3:0)+(b.includes('airfield')?6:0)+(b.includes('launch_complex')?4:0);}
export function aircraftPerWing(u){if(!u?.air)return 0;const r=airRole(u);if(/orbital_battlestation/.test(u.id))return 1;if(/drone|ucav/.test(u.id))return 80;if(/zeppelin/.test(u.id))return 8;if(r==='recon')return 18;if(r==='strategic')return 36;if(r==='maritime')return 36;return u.era==='industrial'?48:u.era==='modern'?36:48;}
export function airBaseReadiness(city,wings){return Math.min(1,airBaseCapacity(city)/Math.max(1,wings));}
