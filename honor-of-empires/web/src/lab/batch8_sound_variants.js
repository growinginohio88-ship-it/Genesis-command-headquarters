import {installedBatch8Sounds} from './batch8_sound_manifest.js';
export const BATCH8_SOUND_SPEC = Object.freeze({
  "missile_launch": {
    "versions": 3,
    "loop": false
  },
  "missile_roar": {
    "versions": 2,
    "loop": false
  },
  "explosion_medium": {
    "versions": 4,
    "loop": false
  },
  "explosion_large": {
    "versions": 3,
    "loop": false
  },
  "nuclear_blast": {
    "versions": 1,
    "loop": false
  },
  "ship_explosion": {
    "versions": 2,
    "loop": false
  },
  "aircraft_hit": {
    "versions": 2,
    "loop": false
  },
  "water_impact": {
    "versions": 3,
    "loop": false
  },
  "musket_volley": {
    "versions": 3,
    "loop": false
  },
  "field_cannon": {
    "versions": 3,
    "loop": false
  },
  "sail_cannon": {
    "versions": 3,
    "loop": false
  },
  "rifle_burst": {
    "versions": 3,
    "loop": false
  },
  "machinegun_burst": {
    "versions": 3,
    "loop": false
  },
  "tank_cannon": {
    "versions": 3,
    "loop": false
  },
  "artillery_fire": {
    "versions": 3,
    "loop": false
  },
  "trench_bombardment": {
    "versions": 2,
    "loop": false
  },
  "naval_salvo": {
    "versions": 3,
    "loop": false
  },
  "flak_burst": {
    "versions": 3,
    "loop": false
  },
  "shell_whistle": {
    "versions": 3,
    "loop": false
  },
  "melee_clash": {
    "versions": 3,
    "loop": false
  },
  "arrow_volley": {
    "versions": 3,
    "loop": false
  },
  "shield_impact": {
    "versions": 3,
    "loop": false
  },
  "cavalry_charge": {
    "versions": 2,
    "loop": false
  },
  "war_cry": {
    "versions": 2,
    "loop": false
  },
  "wall_breach": {
    "versions": 2,
    "loop": false
  },
  "prop_flyby": {
    "versions": 2,
    "loop": false
  },
  "jet_flyby": {
    "versions": 2,
    "loop": false
  },
  "bomber_rumble": {
    "versions": 1,
    "loop": true
  },
  "tank_engine": {
    "versions": 1,
    "loop": true
  },
  "drone_swarm": {
    "versions": 1,
    "loop": true
  },
  "drone_armed": {
    "versions": 1,
    "loop": true
  },
  "drone_hunter": {
    "versions": 1,
    "loop": true
  },
  "energy_beam": {
    "versions": 2,
    "loop": false
  },
  "energy_salvo": {
    "versions": 3,
    "loop": false
  },
  "shield_hit": {
    "versions": 2,
    "loop": false
  },
  "orbital_engine": {
    "versions": 1,
    "loop": true
  },
  "orbital_explosion": {
    "versions": 2,
    "loop": false
  },
  "battle_early": {
    "versions": 1,
    "loop": true
  },
  "battle_modern": {
    "versions": 1,
    "loop": true
  },
  "sea_ambience": {
    "versions": 1,
    "loop": true
  },
  "army_march": {
    "versions": 2,
    "loop": false
  },
  "war_horn": {
    "versions": 2,
    "loop": false
  },
  "air_raid_siren": {
    "versions": 1,
    "loop": false
  },
  "ui_recruit_early": {
    "versions": 1,
    "loop": false
  },
  "ui_recruit_modern": {
    "versions": 1,
    "loop": false
  },
  "ui_recruit_ship": {
    "versions": 1,
    "loop": false
  },
  "ui_recruit_air": {
    "versions": 1,
    "loop": false
  },
  "ui_new_age": {
    "versions": 1,
    "loop": false
  },
  "ui_victory": {
    "versions": 1,
    "loop": false
  },
  "ui_defeat": {
    "versions": 1,
    "loop": false
  }
});
const aliases=Object.freeze({air_missile:'missile_launch',ground_impact:'explosion_medium',horse_artillery_1760:'field_cannon',march:'army_march',warning:'air_raid_siren',hull_creak:'sea_ambience',orbital_hull_hit:'shield_hit','~roar':'missile_roar','~boom':'explosion_medium','~nuke':'nuclear_blast','~drones':'drone_swarm','~turboprop':'drone_armed','~hunters':'drone_hunter'});
const root='./src/assets/combat/bc06/sfx/';
export const oldSoundUrl=id=>root+(id.endsWith('_1760')?id:'sfx_'+id)+'.ogg';
// Each name has its own last-played index. Only declared, installed versions are selected.
export function makeSoundPicker(installed=installedBatch8Sounds,random=Math.random){
  const last=new Map();
  return (id,preferred=aliases[id]||id)=>{
    const spec=BATCH8_SOUND_SPEC[preferred];
    const allowed=Array.isArray(installed[preferred])&&spec ? [...new Set(installed[preferred])].filter(n=>Number.isInteger(n)&&n>=1&&n<=spec.versions):[];
    const fallback=id.startsWith('~')?null:oldSoundUrl(id);
    if(!allowed.length)return {url:fallback,fallback:null,name:id,loop:false,version:null};
    const previous=last.get(preferred);
    const options=allowed.length>1?allowed.filter(n=>n!==previous):allowed;
    const selected=options[Math.min(options.length-1,Math.max(0,Math.floor(random()*options.length)))];
    last.set(preferred,selected);
    return {url:root+'sfx_'+preferred+'_'+selected+'.ogg',fallback,name:preferred,loop:spec.loop,version:selected};
  };
}
export const pickBatch8Sound=makeSoundPicker();
