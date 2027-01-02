import { isEarlyModern } from './era_look.js';
import {eraBannerArt} from './art.js';
import {isFleet,isAirGroup} from '../sim/effects.js';
import {ERAS,GOVERNMENT_BY_ID} from '../data/rules.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {campaignOf} from '../data/active_map.js';
import {ISLES_CHOICES,ISLES_TITLE} from '../data/isles_campaign.js';
const PROFILES={
 ancient:['THE FIRST SETTLEMENT','A new people takes root.','Build your settlement, gather resources and discover the technologies that will shape your civilization.'],
 bronze:['THE AGE OF KINGDOMS','Your kingdom stands at the dawn of bronze.','Develop cities, secure trade and resources, and strengthen your armies.'],
 iron:['THE AGE OF EMPIRES','Your realm enters an age of iron and ambition.','Strengthen cities and armies, build alliances and shape the balance of power.'],
 medieval:['THE MEDIEVAL REALM','Your realm stands among rival crowns.','Develop your economy, fortifications and military; decide where diplomacy or conquest serves your people.'],
 renaissance:['A WORLD REAWAKENED','A new age of discovery and statecraft begins.','Advance knowledge, develop trade and pursue the technologies that open new horizons.'],
 industrial:['THE INDUSTRIAL AGE','Industry is transforming the balance of nations.','Build your economy and transport network, modernize your forces and secure strategic resources.'],
 modern:['THE MODERN WORLD','Your nation faces a world of powerful rivals.','Manage industry, strategic reserves, military readiness and international relations.'],
 interwar:['BETWEEN TWO WARS','The guns fell silent twelve years ago. They are being cleaned again.','The banks have failed and old treaties are cracking. Rebuild your economy, choose your friends with care, and be ready by the end of the decade.'],
 future:['BEYOND THE HORIZON','Your civilization stands at the threshold of a new frontier.','Develop advanced technology, sustain your economy and explore the opportunities beyond Earth.']
};
export function openingProfile(era){const p=PROFILES[era==='modern'&&isEarlyModern()?'interwar':era]||PROFILES.ancient;return {title:p[0],lead:p[1],guidance:p[2],name:ERAS.find(e=>e.id===era)?.name||era,art:eraBannerArt(era)};}
export function openingIntro(state,capitalName){
 const civ=state.civilizations[state.playerCivilizationId],era=civ.eraId,p=openingProfile(era);
 const owned=Object.values(state.territories).filter(t=>t.owner===civ.id).length;
 const rivals=Object.values(state.civilizations).filter(c=>c.id!==civ.id&&c.alive).length;
 const gov=GOVERNMENT_BY_ID[civ.government]?.name||'Campaign government';
 const historical=!!civ.historicalRealmId,overlord=historical?Object.entries(state.diplomacy||{}).find(([k,r])=>r.overlord&&r.overlord!==civ.id&&k.split('|').includes(civ.id))?.[1].overlord:null;
 if(campaignOf(state)==='isles'){const c=ISLES_CHOICES.find(x=>x.id===(civ.nationId||civ.historicalRealmId));p.title=ISLES_TITLE.toUpperCase();p.art='./src/assets/keyart/title_isles.webp';p.lead=c?.text||'Fourteen crowns, one archipelago.';p.guidance='Follow the years as they were, or change them. Your adviser will show you how.';}
 const title=era==='ancient'&&owned>1?'THE FOUNDING REALM':p.title;
 const lead=era==='ancient'&&owned>1?'Your people unite their first territories.':p.lead;
 const facts=[['Capital',capitalName],['Territories',owned],['Government',gov],...(()=>{const f=Object.values(state.armies||{}).filter(a=>a.owner===civ.id),sea=f.filter(isFleet).length,air=f.filter(isAirGroup).length;return [['Armies',f.length-sea-air],...(sea?[['Fleets',sea]]:[]),...(air?[['Air groups',air]]:[])];})(),['Rival nations',rivals],...(overlord?[['Bound to',state.civilizations[overlord]?.displayName||'']]:[])].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('');
 return {title,html:'<article class="opening-intro"><img class="opening-era-art" src="'+esc(p.art)+'" alt=""><p class="opening-lead">'+esc(lead)+'</p><p class="opening-nation">'+esc(civ.displayName)+'</p><dl class="opening-facts">'+facts+'</dl><p class="note">'+esc(p.guidance)+'</p><p class="opening-paused">TURN 0 · PAUSED</p><p class="opening-help">Manage your realm from the bottom menu. Play advances the campaign when you are ready.</p></article>'};
}
