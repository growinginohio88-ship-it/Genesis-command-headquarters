// BC-06 original art: game-state-driven tokens, not separate combat simulation.
const root='./src/assets/combat/bc06/';
// Every unit's picture: exceptions by name, then the unit's own role. Names are never guessed from fragments
// ("bannermen" are not cavalry, a "log ram crew" is not a spearman).
const LAND_ART={
 ancient:{spear:'spear',inf:'spear',ranged:'bow',cav:'chariot',lightcav:'chariot',siege:'siege',art:'siege',support:'support'},
 bronze:{spear:'spear',inf:'sword',ranged:'bow',cav:'chariot',lightcav:'chariot',siege:'siege',art:'siege',support:'support'},
 iron:{spear:'spear',inf:'heavy_infantry',ranged:'bow',cav:'cavalry',lightcav:'cavalry',elephant:'cavalry',siege:'siege',art:'siege',support:'support'},
 medieval:{spear:'spear',inf:'heavy_infantry',ranged:'crossbow',cav:'cavalry',lightcav:'cavalry',siege:'siege',art:'siege',support:'support'},
 renaissance:{spear:'pike',inf:'musket',ranged:'musket',cav:'cavalry',lightcav:'cavalry',siege:'cannon',art:'cannon',support:'support'},
 industrial:{spear:'rifle',inf:'rifle',ranged:'rifle',cav:'cavalry',lightcav:'armor',siege:'artillery',art:'artillery',armor:'armor',at:'artillery',aa:'artillery',support:'support'},
 modern:{spear:'rifle',inf:'rifle',ranged:'special_infantry',cav:'mechanized',lightcav:'mechanized',siege:'artillery',art:'artillery',armor:'armor',at:'special_infantry',aa:'artillery',support:'support'},
 future:{spear:'infantry',inf:'infantry',ranged:'infantry',cav:'hover_tank',lightcav:'powered_infantry',siege:'energy_artillery',art:'energy_artillery',armor:'mech',at:'energy_artillery',aa:'energy_artillery',support:'support'}
};
const LAND_BY_ID={
 swordsmen:'sword',obsidian_warriors:'sword',clan_guard:'sword',war_band_champions:'sword',copper_axemen:'sword',sea_peoples_raiders:'spear',sacred_zealots:'spear',
 celtic_berserkers:'spear',iron_auxiliaries:'spear',fire_lancers:'spear',mountain_clansmen:'spear',castle_garrison:'spear',
 musket_square:'musket',light_jaegers:'skirmisher',voltigeurs:'skirmisher',colonial_militia:'skirmisher',mercenary_company:'pike',
 trench_infantry:'trench_infantry',stormtroopers:'trench_infantry',flamethrower_squad:'trench_infantry',flamethrower_team:'trench_infantry',sniper_detachment:'trench_infantry',
 machine_gun_company:'machinegun',trench_mortar_team:'artillery',mortar_company:'artillery',tank_destroyer:'armor',armored_train:'armor',aa_halftrack:'armor',landship_tank:'landship',railway_gun:'rail_gun',railway_siege_gun:'rail_gun',
 mech_infantry:'mechanized',ifv_brigade:'mechanized',special_forces:'special_infantry',sas_tier1:'special_infantry',mountain_commando:'special_infantry',manpads_team:'special_infantry',manpads_ad_team:'special_infantry',
 powered_armour:'powered_infantry',heavy_exo_guard:'powered_infantry',odst_troopers:'powered_infantry',cyber_shock_troops:'powered_infantry',auto_combat_mechs:'mech',hover_tank:'hover_tank',stealth_hover_tank:'hover_tank',swarm_flak:'drone',siege_mech:'mech'
};
const SEA_ART={
 trireme:'heavy_galley',quinquereme:'heavy_galley',heavy_quinquereme:'heavy_galley',dromon:'heavy_galley',galley_fuste:'galley',longship:'galley',
 galleon:'ship_of_line',ship_of_the_line:'ship_of_line',battleship:'battleship',submarine:'submarine',uboat_wolfpack:'uboat',ironclad:'ironclad',troopship_convoy:'ironclad',armoured_cruiser:'cruiser',battlecruiser:'battleship',fleet_carrier_i:'early_carrier',
 missile_cruiser:'missile_cruiser',aegis_cruiser:'missile_cruiser',nuclear_sub:'attack_sub',attack_submarine:'attack_sub',nuclear_submarine:'attack_sub',supercarrier:'supercarrier',amphib_assault_ship:'carrier',
 railgun_cruiser:'railgun_cruiser',void_dreadnought:'railgun_cruiser',laser_frigate:'laser_frigate',cloaked_sub_cruiser:'cloaked_sub',carrier_dreadnought:'supercarrier',birlinn:'birlinn',boarding_frigate:'boarding_frigate'
};
const AIR_ART={
 biplane_fighter:'early_biplane',recon_biplane:'recon',zeppelin_bomber:'zeppelin',interceptor_jet:'early_jet',torpedo_bomber:'prop_bomber',cas_wing:'multirole_jet',multirole_jet:'multirole_jet',stealth_fighter:'stealth_fighter',stealth_bomber:'stealth_bomber',strategic_bomber:'strategic_bomber',gunship_ac130:'gunship',orbital_gunship:'gunship'
};
const SEA_ERA={ancient:'galley',bronze:'galley',iron:'galley',medieval:'medieval_warship',renaissance:'renaissance_frigate',industrial:'destroyer',modern:'destroyer',future:'future_surface_ship'};
// Units painted for themselves (ART-WO-033): their own sheet, and the fallen of the nearest people.
const OWN_ART={
 dropship_assault:['future'],dropship_heavy:['future'],shield_breaker:['future'],synth_hunters:['future','mech'],jump_troopers:['future','powered_infantry'],void_marines:['future','powered_infantry'],
 desert_raiders:['future','infantry'],oath_guard:['future','infantry'],colony_militia:['future','infantry'],
 schiltron:['medieval','spear'],gallowglass:['medieval','heavy_infantry'],hobelar:['medieval','cavalry'],knight_banneret:['medieval','cavalry'],welsh_longbow:['medieval','crossbow'],kern:['medieval','crossbow'],war_wolf:['medieval']
};
export function assetFor(domain,era,role,id='',visual={}){
 id=String(id||'').toLowerCase();if(domain==='trench'||domain==='siege')domain='land';
 const pick=(table)=>Object.hasOwn(table,id)?table[id]:null;let name;
 if(domain==='orbital')name=/station/.test(id)?'battlestation':/carrier/.test(id)?'carrier':/dreadnought|capital/.test(id)?'capital_ship':/cruiser/.test(id)?'cruiser':/bomber|gunship/.test(id)?'strike_craft':/fighter|drone/.test(id)?'interceptor':'escort';
 else if(domain==='naval')name=pick(SEA_ART)||(/submarine|sub_/.test(id)?'submarine':/carrier/.test(id)?'carrier':/destroyer/.test(id)?'destroyer':/cruiser/.test(id)?'cruiser':SEA_ERA[era]||'galley');
 else if(domain==='air')name=pick(AIR_ART)||(/drone|ucav/.test(id)?'ucav':/recon/.test(id)?'recon':/bomber/.test(id)?(era==='industrial'?'prop_bomber':'strategic_bomber'):era==='future'?'future_fighter':era==='modern'?'modern_fighter':'prop_fighter');
 else{
  if(Object.hasOwn(OWN_ART,id))return root+'miniatures/land/land_'+OWN_ART[id][0]+'_'+id+'.webp';
  if(role==='gunship')return root+'miniatures/air/air_gunship.webp';
  if(id==='awacs_wing')return root+'miniatures/air/air_recon.webp';
  if(!LAND_ART[era])era='ancient';
  // the men a caller says are standing in a built trench; never inferred from a defence order
  if(visual.inFiringBay===true&&['modern','future'].includes(era)&&['line','ranged'].includes(role))return root+'miniatures/land/land_'+era+'_dug_in.webp';
  const kind=visual.unitRole||({line:'inf',ranged:'ranged',cavalry:'cav',armor:'armor',artillery:'art',support:'support'})[role]||'inf';
  if(era==='industrial'&&kind==='cav')return root+'miniatures/land/land_renaissance_cavalry.webp';   // horsemen stayed horsemen
  if(era==='ancient'&&kind==='siege')return root+'miniatures/land/land_ancient_siege.webp';
  domain='land';name=era+'_'+(pick(LAND_BY_ID)||LAND_ART[era][kind]||LAND_ART[era].inf);
  if(['ancient','bronze'].includes(era)&&name.endsWith('heavy_infantry'))name=era+'_sword';
 }
 return root+'miniatures/'+domain+'/'+domain+'_'+name+'.webp';
}
/** Batch 8 land art is grounded at 243/256; naval/air/orbital art is centered. */
// Measured common baseline of the installed four-pose ship sheets, in logical pixels.
const SHIP_WATERLINE={attack_sub:200,battleship:188,birlinn:236,boarding_frigate:198,carrier:208,cloaked_sub:199,cruiser:200,destroyer:181,early_carrier:201,future_surface_ship:198,galley:192,heavy_galley:209,ironclad:214,laser_frigate:204,medieval_warship:239,missile_cruiser:204,railgun_cruiser:196,renaissance_frigate:232,ship_of_line:230,submarine:212,supercarrier:191,uboat:190};
export const batch8Foot=url=>url.includes('/miniatures/land/')?243/256:url.includes('/miniatures/naval/')?((SHIP_WATERLINE[url.split('/').at(-1).replace(/^naval_|\.webp$/g,'')]||202)-6)/256:.5;
// All installed miniatures are four square cells. Canvas crops use natural
// dimensions, while SVG uses this logical 1024x256 coordinate system.
export const BATCH8_CELL=256;
export const batch8FrameView=pose=>`${pose*BATCH8_CELL} 0 ${BATCH8_CELL} ${BATCH8_CELL}`;
export function batch8Vehicle(url){return !url.includes('/miniatures/land/')||/(?:chariot|cavalry|siege|cannon|artillery|rail_gun|armor|landship|mechanized|hover_tank|mech|drone|support|dropship_\w+|shield_breaker|synth_hunters|hobelar|knight_banneret|war_wolf)\.webp$/.test(url);}
// Painted bodies for the end of a battle, one 256px picture each, named like the unit's own sheet.
const FALLEN=new Set('ancient_bow ancient_chariot ancient_spear ancient_sword bronze_bow bronze_chariot bronze_spear bronze_sword iron_bow iron_cavalry iron_heavy_infantry iron_spear medieval_cavalry medieval_crossbow medieval_heavy_infantry medieval_spear renaissance_cavalry renaissance_musket renaissance_pike renaissance_skirmisher industrial_rifle industrial_trench_infantry industrial_machinegun modern_rifle modern_special_infantry future_infantry future_powered_infantry future_mech'.split(' '));
export function batch8Fallen(url){const m=/\/miniatures\/land\/land_(\w+)\.webp$/.exec(url);if(!m)return null;const own=OWN_ART[m[1].replace(/^(?:future|medieval)_/,'')],body=own?own[1]&&own[0]+'_'+own[1]:m[1];return FALLEN.has(body)?root+'miniatures/fallen/land_'+body+'.webp':null;}
export function batch8FrameRect(img,pose=0){
 const w=img?.naturalWidth||img?.width||0,h=img?.naturalHeight||img?.height||0;
 if(!h||w!==4*h)return null;
 return [Math.max(0,Math.min(3,Math.floor(pose)||0))*h,0,h,h];
}
// Idle/aim/fire are not a walking loop. Only show fire during contact,
// and reserve the fourth pose for confirmed losses.
export function batch8Pose({contact=false,damaged=false,seconds=0,offset=0}={}){
 if(damaged)return 3;if(!contact)return 0;
 return [0,1,1,2,0][((Math.floor(seconds*5)+offset)%5+5)%5];
}
export function batch8PoseViews(url,damaged=false){return (damaged?[3,3]:[0,1,2,0]).map(batch8FrameView).join(';');}
/** One figure from a miniature sheet, standing with its feet on 0,0. */
export function token(domain,era,role,id,visual={}){
 const url=assetFor(domain,era,role,id,visual),size=visual.size||(domain==='naval'?20:['air','orbital'].includes(domain)?17:13),foot=batch8Foot(url),animate=!!visual.animate&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 return '<svg class="bc06-token" x="'+(-size/2)+'" y="'+(-size*foot).toFixed(2)+'" width="'+size+'" height="'+size+'" viewBox="'+batch8FrameView(visual.damaged===true&&!animate?3:0)+'" overflow="hidden">'+(animate?'<animate attributeName="viewBox" values="'+batch8PoseViews(url,false)+'" calcMode="discrete" dur="1.2s" repeatCount="3"/>':'')+(animate&&visual.damaged===true?'<set attributeName="viewBox" to="'+batch8FrameView(3)+'" begin="1.4s" fill="freeze"/>':'')+'<image href="'+url+'" width="1024" height="256"/></svg>';
}
export function symbol(role,id='',domain='land'){const s=domain==='orbital'?'orbital':role==='ship'?/carrier/.test(id)?'carrier':/submarine/.test(id)?'submarine':'fleet':role==='air'?/drone|ucav/.test(id)?'drone':'fighter':role==='bomber'?'bomber':role==='ranged'?'ranged':role==='gunship'?'fighter':role==='line'?/spear|pike/.test(id)?'spearmen':'infantry':role;return '<image href="'+root+'symbols/sym_'+s+'.svg" x="-8" y="-10" width="16" height="16"/>';}
export function cues(domain,era,hit){const early=['ancient','bronze','iron','medieval'].includes(era);let list=domain==='air'?[[0,era==='industrial'?'prop_flyby':'jet_flyby'],[1.2,era==='industrial'?'flak_burst':'air_missile'],[3,'aircraft_breakaway']]:domain==='naval'?[[0,'hull_creak'],[1,early?'arrow_volley':era==='renaissance'?'sail_cannon':era==='future'?'energy_salvo':'naval_salvo'],[2.4,'water_impact']]:domain==='orbital'?[[0,'orbital_engine'],[1,'energy_beam'],[2.1,'energy_salvo']]:domain==='trench'?[[0,'trench_bombardment'],[1.4,'machinegun_burst'],[2.3,'artillery_fire']]:domain==='siege'?[[0,early?'arrow_volley':'artillery_fire'],[1.4,early?'melee_clash':'ground_impact']]:[[0,'march'],[1.2,early?'arrow_volley':era==='renaissance'?'musket_volley':'rifle_burst'],[2,early?'melee_clash':era==='future'?'energy_salvo':'artillery_fire']];if(hit)list.push([2.7,domain==='air'?'aircraft_hit':domain==='naval'?'ship_explosion':domain==='orbital'?'orbital_hull_hit':'ground_impact']);return list;}
