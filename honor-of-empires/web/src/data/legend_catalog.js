// Historic character data, separate from nation-start dates and portrait style.
// The import preserves the source audit and flags provisional historical classifications.
import { LEGEND_MANIFEST } from './legend_manifest.js';
import { HISTORICAL_TRAIT_BY_NAME, normalizeFigureName, TRACK_OF_TRAIT } from './great_people.js';
const ERAS=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const norm=normalizeFigureName;
const canonical=new Map(), aliases=new Map(), byId=new Map();
for(const row of LEGEND_MANIFEST){
 const key=norm(row.name);
 if(canonical.has(key))throw new Error('Duplicate legend identity: '+row.name);
 canonical.set(key,row);byId.set(row.id,row);
}
for(const row of LEGEND_MANIFEST){
 const key=norm(row.originalName);
 if(key&&!canonical.has(key)&&!aliases.has(key))aliases.set(key,row);
}
export function legendFor(name){return canonical.get(norm(name))||aliases.get(norm(name))||null;}
export function legendById(id){return byId.get(id)||null;}
export const canonicalLegendName=name=>legendFor(name)?.name||name;
export const legendKey=name=>norm(canonicalLegendName(name));
export function legendTrait(row){
 if(!row)return null;
 const explicit=row.traitBasis?.startsWith('editorial')?row.trait:null;
 const historical=HISTORICAL_TRAIT_BY_NAME.get(norm(row.name));
 const trait=explicit||historical||row.trait;
 return TRACK_OF_TRAIT[trait]?trait:null;
}
export function legendEraEligible(row,era){
 if(!row||!legendTrait(row))return false;
 if(row.fictional)return era==='future'&&row.homeEra==='future';
 if(era==='future')return false;
 const home=ERAS.indexOf(row.homeEra),now=ERAS.indexOf(era);
 return home>=0&&now>=home&&now<=home+1;
}
export function eligibleLegends({era,cultureId,nationNames=[],rosterNames=[],used=new Set()}){
 const nations=new Set(nationNames.filter(Boolean).map(norm));
 const names=new Set(rosterNames.map(legendKey));
 const roster=[],local=[];
 for(const row of LEGEND_MANIFEST){
   if(used.has(legendKey(row.name))||!legendEraEligible(row,era))continue;
   const match=names.has(legendKey(row.name))||nations.has(norm(row.nation))||nations.has(norm(row.originalNation));
   if(match)roster.push(row);
   else if(row.cultureId&&row.cultureId===cultureId)local.push(row);
 }
 return {roster,local};
}
export function legendCandidate(row,serial){
 const trait=legendTrait(row);if(!trait)return null;
 return {serial,name:row.name,portraitName:row.name,legendId:row.id,portraitEra:row.homeEra,
  portraitPresentation:row.presentation,portraitCultureGroup:row.artGroup,cultureId:row.cultureId,
  trait,tier:3,historical:true,track:TRACK_OF_TRAIT[trait]};
}
