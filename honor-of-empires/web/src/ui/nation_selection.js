import { TECH_YEAR } from '../data/tech_dates.js';
import { INTERWAR_FEATURED, isInterwar, openingKey } from '../data/interwar.js';
import { ROSTER } from '../data/roster.js';
import { PEOPLES, GOVERNMENT_BY_ID, UNIT_BY_ID, BUILDING_BY_ID, CITY_LEVELS } from '../data/rules.js';
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';
import { resolveUniqueUnit } from '../data/transformations.js';
import { nationGovernment, eraStartConfig, datedScenarioNations, historicalRealms } from '../sim/world.js';
import { bordersImage } from './realm_preview.js';
import { TERRITORIES } from '../data/active_map.js';
const TERRITORY_NAME=new Map(TERRITORIES.map(t=>[t.id,t.name]));
import { flagSvg, eraBannerArt, cityBannerArt, unitCardArt, peoplePreviewImages, peopleDossier } from './art.js';
const terrName=id=>TERRITORY_NAME.get(id)||'';
export const FOUNDING_PEOPLES = Object.freeze(['Woodland People','Mountain People','Plains People','Coastal People','Desert People','Arctic People']);
const FEATURED = Object.freeze({
 bronze:['nat_bronze_046','nat_bronze_047','nat_bronze_036','nat_bronze_042','nat_bronze_052','nat_bronze_049'],
 iron:['nat_iron_081','nat_iron_066','nat_iron_083','nat_iron_076','nat_iron_088','nat_iron_082'],
 medieval:['nat_medieval_116','nat_medieval_117','nat_medieval_111','nat_medieval_101','nat_medieval_113','nat_medieval_106'],
 renaissance:['nat_renaissance_141','nat_renaissance_123','nat_renaissance_136','nat_renaissance_149','nat_renaissance_121','nat_renaissance_146'],
 industrial:['nat_industrial_152','nat_industrial_161','nat_industrial_162','nat_industrial_151','nat_industrial_171','nat_industrial_176'],
 modern:['nat_modern_191','nat_modern_181','nat_modern_193','nat_modern_182','nat_modern_192','nat_modern_196'],
 future:['nat_future_221','nat_future_224','nat_future_228','nat_future_231','nat_future_236','nat_future_237']
});
// Real-borders starts open on one date, so their six cards are powers that stood on that date.
const HISTORICAL_FEATURED = Object.freeze({ ...FEATURED,
 iron:['nat_iron_081','nat_iron_080','nat_iron_083','nat_iron_076','nat_iron_088','nat_iron_082'],
 medieval:['nat_medieval_116','nat_medieval_117','nat_medieval_111','nat_medieval_101','nat_medieval_113','nat_medieval_120'],
});
export const POWER_NAMES = Object.freeze(['','Minor state','Regional power','Major power','Great power','Leading power of the age']);
const SHORT = Object.freeze({
 nat_iron_080:'Maurya India',nat_medieval_120:'Song China',
 nat_bronze_046:'Egypt',nat_bronze_047:'Babylon',nat_bronze_036:'Hittites',nat_bronze_042:'Shang',nat_bronze_052:'Mycenae',nat_bronze_049:'Indus Valley',
 nat_iron_081:'Rome',nat_iron_066:'Persia',nat_iron_083:'Greece',nat_iron_076:'Egypt',nat_iron_088:'Han China',nat_iron_082:'Carthage',
 nat_medieval_116:'England',nat_medieval_117:'France',nat_medieval_111:'Byzantium',nat_medieval_101:'Mongols',nat_medieval_113:'Japan',nat_medieval_106:'Arab Caliphate',
 nat_renaissance_141:'Spain',nat_renaissance_123:'Britain',nat_renaissance_136:'Ottomans',nat_renaissance_149:'Ming China',nat_renaissance_121:'Russia',nat_renaissance_146:'France',
 nat_industrial_152:'Britain',nat_industrial_161:'United States',nat_industrial_162:'Germany',nat_industrial_151:'Russia',nat_industrial_171:'Japan',nat_industrial_176:'France',
 nat_modern_191:'United States',nat_modern_181:'Russia',nat_modern_193:'China',nat_modern_182:'Britain',nat_modern_192:'Germany',nat_modern_196:'India',
 nat_future_221:'Sol Concordance',nat_future_224:'Sino-Steppe',nat_future_228:'Bharat',nat_future_231:'Neo-Edo',nat_future_236:'Amazonia',nat_future_237:'Neo-Frankish'
});
const SHORT_1930 = Object.freeze({nat_industrial_151:'Soviet Union',nat_industrial_152:'Britain',nat_modern_192:'Germany',nat_industrial_156:'Italy',nat_industrial_163:'China',nat_industrial_164:'Poland',nat_industrial_171:'Japan',nat_industrial_176:'France',realm_interwar_ethiopian_empire:'Ethiopia'});
const shortName=n=>(isInterwar(n.era,n.year)?SHORT_1930[n.id]||(n.id==='nat_modern_191'?'United States':null):SHORT[n.id])||n.name;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function eraNations(era,placement,year=null){return (placement==='Realistic'&&era!=='ancient'?historicalRealms(era,year):placement==='Dated'?datedScenarioNations(era):ROSTER.filter(n=>n.era===era)).slice().sort((a,b)=>a.name.localeCompare(b.name));}
export function featuredNations(era,placement,year=null){if(placement==='Realistic'&&era!=='ancient'){const all=new Map(historicalRealms(era,year).map(n=>[n.id,n]));return ((isInterwar(era,year)?INTERWAR_FEATURED:HISTORICAL_FEATURED[era])||[]).map(id=>all.get(id)).filter(Boolean);}if(placement==='Dated')return datedScenarioNations(era).slice(0,6);const byId=new Map(eraNations(era).map(n=>[n.id,n]));return (FEATURED[era]||[]).map(id=>byId.get(id)).filter(Boolean);}
/** The nations of an era in the groups the nation screen lists them in: [heading, nations]. */
export function nationGroups(era,placement,year=null){
 const nations=eraNations(era,placement,year);
 if(!nations[0]?.historical)return [[era==='ancient'?'Named realms':'Nations of the age',nations]];
 const now=nations.filter(n=>!n.otherCentury),strong=(a,b)=>b.power-a.power||b.territories.length-a.territories.length||a.name.localeCompare(b.name);
 return [['Great powers',now.filter(n=>n.power>=4).sort(strong)],['Major and regional powers',now.filter(n=>n.power===2||n.power===3).sort(strong)],['Minor states',now.filter(n=>n.power<2)],['Other centuries of this era, at their height',nations.filter(n=>n.otherCentury)]].filter(g=>g[1].length);
}
export function nationOptionsHtml(era,placement,year=null){
 const option=n=>'<option value="'+esc(n.id)+'">'+esc(n.name)+'</option>',groups=nationGroups(era,placement,year);
 const named=groups.length>1?groups.map(([label,list])=>'<optgroup label="'+label+'">'+list.map(option).join('')+'</optgroup>').join(''):groups[0][1].map(option).join('');
 return '<option value="">Choose a '+(era==='ancient'?'people or named realm':'nation')+'…</option>'+
 (era==='ancient'?'<optgroup label="Founding peoples">'+FOUNDING_PEOPLES.map(p=>'<option value="people:'+esc(p)+'">'+esc(p)+'</option>').join('')+'</optgroup><optgroup label="Optional named Ancient starts">'+named+'</optgroup>':named);
}
const lands=n=>n.territories.length+(n.territories.length===1?' territory':' territories');
/** Lower case without accents, so "Cote" finds "Côte" and "Turkiye" finds "Türkiye". */
export const plainText=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/** Every nation of the era as a row with its flag, for browsing and searching. */
export function nationListHtml(era,placement,year=null){
 return nationGroups(era,placement,year).map(([label,list])=>'<section class="nation-group"><h4>'+esc(label)+' <small>'+list.length+'</small></h4><div class="nation-rows">'+list.map(n=>
  '<button type="button" class="nation-row" data-nation-id="'+esc(n.id)+'" data-find="'+esc(plainText(n.name+' '+(shortName(n)===n.name?'':shortName(n))+' '+(n.capitalName||'')))+'" aria-pressed="false">'+flagSvg(n,'md')+'<span class="nr-text"><b>'+esc(n.name)+'</b><small>'+esc(n.historical?lands(n)+' · '+(n.capitalName||terrName(n.capitalId)):n.cultureGroup)+'</small></span></button>').join('')+'</div></section>').join('');
}
// Original founding-peoples flag sprites: full 3:2 cloth fields with culture-specific heraldry.
const foundingHeraldry = {
 'Woodland People':['#204c39','#d6b569','<path d="M18 3 9 14h5l-4 4h6v4h4v-4h6l-4-4h5z"/><path d="M4 19h5m18 0h5" stroke="currentColor" fill="none"/>'],
 'Mountain People':['#354e68','#e9e1ce','<path d="m3 20 11-15 6 9 4-6 9 12z"/><path d="m10 10 4-5 5 7-5-2-2 3z" fill="#a7c1d3"/>'],
 'Plains People':['#936b27','#f4dc8f','<path d="M18 3c-4 4-4 8 0 10 4-2 4-6 0-10zm-1 11C9 9 7 11 9 15l8 5zm2 0c8-5 10-3 8 1l-8 5z"/><path d="M18 11v11" stroke="currentColor" stroke-width="1.4"/>'],
 'Coastal People':['#24557e','#e7ddbb','<path d="M5 16h26l-5 5H10zM18 3v13h-9l9-12zm2 1 9 11h-9z"/><path d="M3 22q3-2 6 0t6 0t6 0t6 0t6 0" stroke="currentColor" fill="none" stroke-width=".8"/>'],
 'Desert People':['#a06d35','#ffdf92','<circle cx="18" cy="8" r="4"/><path d="M3 21 14 13l6 5 5-4 8 7z"/><path d="M18 2v2m-6 4h-2m14 0h2m-3-4 2-2m-12 2-2-2" stroke="currentColor" fill="none"/>'],
 'Arctic People':['#496d86','#edf4ef','<path d="M18 3v18M10 7l16 10M10 17 26 7M18 7l-3-2m3 2 3-2M18 17l-3 2m3-2 3 2M14 10l-4 1m4-1V6M22 14l4-1m-4 1v4M14 14l-4-1m4 1v4M22 10l4 1m-4-1V6" stroke="currentColor" stroke-width="1.4" fill="none"/>']
};
export function foundingFlagHtml(people){
 const [field,ink,charge]=foundingHeraldry[people]||foundingHeraldry['Woodland People'];
 const id='p7-'+people.toLowerCase().replace(/[^a-z]/g,'');
 return '<span class="hoe-flag lg"><svg viewBox="0 0 36 24" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#000" stop-opacity=".23"/><stop offset=".28" stop-color="#fff" stop-opacity=".14"/><stop offset=".57" stop-color="#000" stop-opacity=".13"/><stop offset=".85" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs><rect width="36" height="24" fill="'+field+'"/><rect x="1" y="1" width="34" height="22" fill="none" stroke="'+ink+'" stroke-width=".7"/><g color="'+ink+'" fill="'+ink+'">'+charge+'</g><rect width="36" height="24" fill="url(#'+id+')"/></svg></span>';
}
export function foundingCardHtml(people){
 return '<button type="button" class="people nation-roster-card" data-people="'+esc(people)+'" aria-pressed="false" aria-label="'+esc(people)+'"><span class="nation-crest">'+foundingFlagHtml(people)+'</span><span class="pname">'+esc(people.replace(' People',''))+'</span></button>';
}
export function featuredCardHtml(n){
 return '<button type="button" class="people nation-roster-card" data-nation-id="'+esc(n.id)+'" data-people="'+esc(n.people)+'" aria-pressed="false" aria-label="Choose '+esc(n.name)+'"><span class="nation-crest">'+flagSvg(n,'lg')+'</span><span class="pname">'+esc(shortName(n)).replace('Linearbandkeramik','Linearband&shy;keramik')+'</span></button>';
}
export function eraStartBriefHtml(eraId,n=null){
 const cfg=eraStartConfig(eraId,{historical:!!n?.historical,startYear:n?.year??null});
 if(!cfg.profile)return '';
 const p=cfg.profile,level=CITY_LEVELS.find(l=>l.level===p.capitalLevel);
 const buildings=p.capital.filter(id=>BUILDING_BY_ID[id]&&!BUILDING_BY_ID[id].coastal&&(!BUILDING_BY_ID[id].requires||cfg.known.includes(BUILDING_BY_ID[id].requires))).map(id=>BUILDING_BY_ID[id].name);
 const forces={...cfg.units};forces[p.garrison]=(forces[p.garrison]||0)+1;
 return '<details class="nation-more"><summary>What you start with</summary><p><b>Capital:</b> '+esc(level?.name||'Established city')+' · '+esc(p.roads===2?'Railways':'Roads')+'</p><p><b>Core infrastructure:</b> '+esc(buildings.join(' · '))+'; harbors where coastal.</p><p><b>Starting field army:</b> '+(n?.historical?'as large as this nation could really field in '+esc(String(n.yearLabel).replace(/^around /,''))+', with the treasury to match.':esc(Object.entries(forces).map(([id,n])=>n+' × '+(UNIT_BY_ID[id]?.name||id)).join(' · ')))+'</p><p><b>Defensive garrison:</b> '+esc(UNIT_BY_ID[p.garrison]?.name||p.garrison)+'</p><p><b>Systems of this era:</b> '+esc((cfg.era.systems||[]).filter(x=>!x.resource).map(x=>x.name).join(' · '))+'</p></details>';
}
const factRow=([k,v,extra=''])=>'<div><dt>'+esc(k)+'</dt><dd>'+extra+esc(v)+'</dd></div>';
const pips=p=>'<span class="power-pips" aria-hidden="true">'+[1,2,3,4,5].map(i=>'<i'+(i<=p?' class="on"':'')+'></i>').join('')+'</span>';
const homeland=n=>{const t=(n.terrain?.replace('TERRAIN_','').replaceAll('_',' ').toLowerCase())||'regional';return t[0].toUpperCase()+t.slice(1);};
/** The four facts shown with the flag and name. */
export function nationHeadFactsHtml(n){
 const gov=['Government',GOVERNMENT_BY_ID[nationGovernment(n,n.era)]?.name||'Campaign default'];
 return (n.historical?[['Standing',POWER_NAMES[n.power],pips(n.power)],['Land',lands(n)],['Capital',n.capitalName||terrName(n.capitalId)],gov]:[['Heritage',n.people],['Homeland',homeland(n)],...(n.dated?[['Mapped territory count',n.territories.length]]:[]),gov]).map(factRow).join('');
}
export const peopleHeadFactsHtml=p=>[['Homeland',homeland({terrain:PEOPLES[p]?.bundle})],['Government',GOVERNMENT_BY_ID.tribal_council.name]].map(factRow).join('');
export const nationMapImage=n=>n.historical?bordersImage(n):null;
const galleryHtml=images=>'<div class="nation-gallery"><img class="nation-era-art" src="'+esc(images[0][1])+'" alt=""><div class="phase7-preview-choices" role="group" aria-label="Pictures">'+images.map(([label,src],i)=>'<button type="button" data-preview-image="'+esc(src)+'" aria-pressed="'+(i===0)+'"><img src="'+esc(src)+'" alt="" loading="lazy"><span>'+esc(label)+'</span></button>').join('')+'</div></div>';
/** The page of a founding people: its homeland, strengths and the nations it may become. */
export function foundingDossierHtml(people){
 const pillar=CULTURAL_PILLARS[people],lore=peopleDossier(people),[main,...others]=peoplePreviewImages(people);
 return '<article class="nation-dossier">'+galleryHtml([['Homeland',cityBannerArt(null,{coastal:people==='Coastal People'},'ancient',people.toLowerCase().replace(' people',''))],['Warriors',main],...others.map((src,i)=>[['Culture','Legacy'][i],src])])+
 '<dl class="nation-facts">'+[['Way of life',lore?.subtitle||people],['National trait',PEOPLES[people]?.text||''],['Unique building',pillar?.uniqueBuild||'Standard'],['Unique units',pillar?.uniqueUnits||'Standard'],['May become',(lore?.paths||[]).join(' · ')]].filter(r=>r[1]).map(factRow).join('')+'</dl></article>';
}
/** Everything else about a nation. `capital` is the picture of its capital city, when the caller knows it. */
export function nationDossierHtml(n,capital=null){
 const gov=GOVERNMENT_BY_ID[nationGovernment(n,n.era)];
 const unique=resolveUniqueUnit(n.uniqueUnit),unit=unique?.replaces?UNIT_BY_ID[unique.replaces]:null;
 const cultural=CULTURAL_PILLARS[n.people];
 const stat=unique?['Attack +'+unique.attackPct+'%','Defense +'+unique.defensePct+'%',...(unique.terrainBonusPct?[unique.terrain+' +'+unique.terrainBonusPct+'%']:[]),...(unique.siegeBonusPct?['Siege +'+unique.siegeBonusPct+'%']:[])].join(' · '):'';
 const signature=unit?unitCardArt(unit,{people:n.people,displayName:n.name,nationId:n.id,rosterId:n.rosterId},unique):null,borders=n.historical?bordersImage(n):null;
 const images=[...(capital?[['Capital',capital]]:[]),...(signature?[['Forces',signature]]:[]),['Era',eraBannerArt(n.era)],...(borders?[['Borders',borders]]:[]),...(n.era==='ancient'?peoplePreviewImages(n.people).slice(0,2).map((src,i)=>[['Heritage','Culture'][i],src]):[])];
 const overlord=n.overlordId?historicalRealms(n.era,n.year).find(x=>x.id===n.overlordId):null;
 const note=n.historical&&!n.matchedRosterId?'Origin':n.dated?'Historical source polity':n.id.startsWith('nat_add_')?'Background':'How it can rise in play';
 const facts=[...(overlord?[['Bound to',overlord.name]]:[]),...(n.otherCentury?[['Borders','At its height, laid over the world of '+n.yearLabel.replace(/^around /,'')]]:[]),['Government effects',gov?.text||'Determined by campaign'],['Heritage and homeland',n.people+' · '+homeland(n)],['Cultural strengths',cultural?.strength||'Varies with campaign'],['Public works',/\(([^)]+)\)/.exec(cultural?.uniqueBuild||'')?.[1].replace(' & ',' · ')||'Standard'],...(n.dated?[['Source year',n.year]]:[])];
 const more=n.historical&&!n.matchedRosterId?'A state of the time, drawn on the map with the borders of '+n.yearLabel+'.':n.dated?'Cliopatria province-center assignment. Government, banner and capital are game approximations.':n.trigger||'';
 return '<article class="nation-dossier">'+galleryHtml(images)+'<dl class="nation-facts">'+facts.map(factRow).join('')+'</dl>'+
 (unique?'<section class="nation-unit">'+(signature?'<img src="'+esc(signature)+'" alt="">':'')+'<div><span class="nation-kicker">SIGNATURE UNIT'+(unit&&n.historical&&(TECH_YEAR[unit.requires]??-9999)>n.year+15?' · LATER, FROM ABOUT '+TECH_YEAR[unit.requires]:'')+'</span><strong>'+esc(unique.name)+'</strong><p>'+esc(stat)+'</p>'+(unit?'<small>In place of: '+esc(unit.name)+'</small>':'')+'</div></section>':'')+
 eraStartBriefHtml(n.era,n)+
 (more||n.greatPeople?.length||n.flag?'<details class="nation-more"><summary>History and identity</summary>'+(more?'<p><b>'+note+':</b> '+esc(more)+'</p>':'')+(n.greatPeople?.length?'<p><b>Great people:</b> '+esc(n.greatPeople.join(' · '))+'</p>':'')+(n.flag?'<p><b>Heraldry:</b> '+esc(n.flag)+'</p>':'')+'</details>':'')+'</article>';
}
