import { ROSTER } from '../data/roster.js';
import { ERAS, GOVERNMENT_BY_ID, UNIT_BY_ID, BUILDING_BY_ID, CITY_LEVELS } from '../data/rules.js';
import { CULTURAL_PILLARS } from '../data/cultural_pillars.js';
import { resolveUniqueUnit } from '../data/transformations.js';
import { nationGovernment, eraStartConfig, datedScenarioNations } from '../sim/world.js';
import { flagSvg, emblemSvg, eraBannerArt, unitCardArt, peoplePreviewImages } from './art.js';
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
const SHORT = Object.freeze({
 nat_bronze_046:'Egypt',nat_bronze_047:'Babylon',nat_bronze_036:'Hittites',nat_bronze_042:'Shang',nat_bronze_052:'Mycenae',nat_bronze_049:'Indus Valley',
 nat_iron_081:'Rome',nat_iron_066:'Persia',nat_iron_083:'Greece',nat_iron_076:'Egypt',nat_iron_088:'Han China',nat_iron_082:'Carthage',
 nat_medieval_116:'England',nat_medieval_117:'France',nat_medieval_111:'Byzantium',nat_medieval_101:'Mongols',nat_medieval_113:'Japan',nat_medieval_106:'Arab Caliphate',
 nat_renaissance_141:'Spain',nat_renaissance_123:'Britain',nat_renaissance_136:'Ottomans',nat_renaissance_149:'Ming China',nat_renaissance_121:'Russia',nat_renaissance_146:'France',
 nat_industrial_152:'Britain',nat_industrial_161:'United States',nat_industrial_162:'Germany',nat_industrial_151:'Russia',nat_industrial_171:'Japan',nat_industrial_176:'France',
 nat_modern_191:'United States',nat_modern_181:'Russia',nat_modern_193:'China',nat_modern_182:'Britain',nat_modern_192:'Germany',nat_modern_196:'India',
 nat_future_221:'Sol Concordance',nat_future_224:'Sino-Steppe',nat_future_228:'Bharat',nat_future_231:'Neo-Edo',nat_future_236:'Amazonia',nat_future_237:'Neo-Frankish'
});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function eraNations(era,placement){return (placement==='Dated'?datedScenarioNations(era):ROSTER.filter(n=>n.era===era)).slice().sort((a,b)=>a.name.localeCompare(b.name));}
export function featuredNations(era,placement){if(placement==='Dated')return datedScenarioNations(era).slice(0,6);const byId=new Map(eraNations(era).map(n=>[n.id,n]));return (FEATURED[era]||[]).map(id=>byId.get(id)).filter(Boolean);}
export function nationOptionsHtml(era,placement){
 const nations=eraNations(era,placement);
 const named=nations.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.name)+'</option>').join('');
 return '<option value="">Choose a '+(era==='ancient'?'people or named realm':'nation')+'…</option>'+
 (era==='ancient'?'<optgroup label="Founding peoples">'+FOUNDING_PEOPLES.map(p=>'<option value="people:'+esc(p)+'">'+esc(p)+'</option>').join('')+'</optgroup><optgroup label="Optional named Ancient starts">'+named+'</optgroup>':named);
}
export function featuredCardHtml(n){
 return '<button type="button" class="people nation-roster-card" data-nation-id="'+esc(n.id)+'" data-people="'+esc(n.people)+'" aria-pressed="false" aria-label="Choose '+esc(n.name)+'"><span class="nation-crest" style="--nation-color:'+esc(n.color||'#b99a54')+'">'+flagSvg(n,'lg')+'</span><span class="pname">'+esc(SHORT[n.id]||n.name)+'</span></button>';
}
export function eraStartBriefHtml(eraId){
 const cfg=eraStartConfig(eraId);
 if(!cfg.profile)return '';
 const p=cfg.profile,level=CITY_LEVELS.find(l=>l.level===p.capitalLevel);
 const buildings=p.capital.filter(id=>BUILDING_BY_ID[id]&&!BUILDING_BY_ID[id].coastal&&(!BUILDING_BY_ID[id].requires||cfg.known.includes(BUILDING_BY_ID[id].requires))).map(id=>BUILDING_BY_ID[id].name);
 const forces={...cfg.units};forces[p.garrison]=(forces[p.garrison]||0)+1;
 return '<details class="nation-more"><summary>Starting campaign assets</summary><p><b>Capital:</b> '+esc(level?.name||'Established city')+' · '+esc(p.roads===2?'Railways':'Roads')+'</p><p><b>Core infrastructure:</b> '+esc(buildings.join(' · '))+'; harbors where coastal.</p><p><b>Starting field army:</b> '+esc(Object.entries(forces).map(([id,n])=>n+' × '+(UNIT_BY_ID[id]?.name||id)).join(' · '))+'</p><p><b>Defensive garrison:</b> '+esc(UNIT_BY_ID[p.garrison]?.name||p.garrison)+'</p><p><b>Systems of this era:</b> '+esc((cfg.era.systems||[]).filter(x=>!x.resource).map(x=>x.name).join(' · '))+'</p></details>';
}
export function nationDossierHtml(n){
 const era=ERAS.find(e=>e.id===n.era);
 const gov=GOVERNMENT_BY_ID[nationGovernment(n,n.era)];
 const unique=resolveUniqueUnit(n.uniqueUnit);
 const unit=unique?.replaces?UNIT_BY_ID[unique.replaces]:null;
 const cultural=CULTURAL_PILLARS[n.people];
 const terrain=n.terrain?.replace('TERRAIN_','').replaceAll('_',' ').toLowerCase()||'Regional';
 const row=(k,v)=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>';
 const stat=unique?['Attack +'+unique.attackPct+'%','Defense +'+unique.defensePct+'%',...(unique.terrainBonusPct?[unique.terrain+' +'+unique.terrainBonusPct+'%']:[]),...(unique.siegeBonusPct?['Siege +'+unique.siegeBonusPct+'%']:[])].join(' · '):'';
 const images=[['Era',eraBannerArt(n.era)],...peoplePreviewImages(n.people).map((src,i)=>[['Heritage','Homeland','Culture'][i]||'Culture',src])];
 const choices='<div class="phase7-preview-choices" role="group" aria-label="Nation illustration">'+images.map(([label,src],i)=>'<button type="button" data-preview-image="'+esc(src)+'" aria-pressed="'+(i===0)+'">'+esc(label)+'</button>').join('')+'</div>';
 const note=n.dated?'Historical source polity':n.id.startsWith('nat_add_')?'Roster background':'Nation evolution requirement';
 return '<article class="nation-dossier"><div class="nation-hero"><img class="nation-era-art" src="'+esc(eraBannerArt(n.era))+'" alt=""><div class="nation-hero-overlay">'+flagSvg(n,'lg')+emblemSvg(n,'lg')+'<div><span>'+esc(era?.name||n.era)+'</span><b>'+esc(n.name)+'</b><small>'+esc(n.cultureGroup)+'</small></div></div></div>'+choices+'<dl class="nation-facts">'+row('Founding heritage',n.people)+row('Preferred homeland',terrain)+row('Starting government',gov?.name||'Campaign default')+row('Government effects',gov?.text||'Determined by campaign')+(n.dated?row('Mapped territory count',n.territories.length)+row('Source year',n.year):'')+'</dl>'+
 (unique?'<section class="nation-unit"><div>'+(unit?'<img src="'+esc(unitCardArt(unit,{people:n.people,displayName:n.name},unique))+'" alt="">':'')+'</div><div><span class="nation-kicker">SIGNATURE UNIT</span><strong>'+esc(unique.name)+'</strong><p>'+esc(stat)+'</p><small>'+esc(unit?'Base unit: '+unit.name:'Roster concept; no resolved base unit')+'</small></div></section>':'')+
 '<details class="nation-more"><summary>Culture &amp; campaign details</summary><p><b>Cultural strengths:</b> '+esc(cultural?.strength||'Varies with campaign')+'</p><p><b>Infrastructure:</b> '+esc(cultural?.uniqueBuild||'Standard')+'</p><p><b>'+note+':</b> '+esc(n.dated?'Cliopatria province-center assignment. Government, banner and capital are game approximations.':n.trigger||'No additional requirement listed')+'</p><p><b>Associated Great People:</b> '+esc((n.greatPeople||[]).join(' · ')||'None listed')+'</p><p><b>Heraldry:</b> '+esc(n.flag)+'</p></details>'+eraStartBriefHtml(n.era)+'</article>';
}
