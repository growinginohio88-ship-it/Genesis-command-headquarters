// GP-A — Honor of Empires only. No renderer dependencies or network access.
export const GP_PORTRAIT_VERSION = 1;
export const PILOT_KEY = 'woodland/iron';
export const PILOT_CULTURES = Object.freeze(['celtic','germanic','woodland']);
export const FACE_IDS = Object.freeze({
 male: Object.freeze(Array.from({length:7},(_,i)=>'m'+String(i+1).padStart(2,'0'))),
 female: Object.freeze(Array.from({length:3},(_,i)=>'f'+String(i+1).padStart(2,'0')))
});
// Asset acceptance gate: art integration replaces this empty manifest with reviewed files.
// Each entry is { neutral, general?, governor?, minister?, diplomat?, aged? }.
// Values are local runtime WebP paths; never generate or fetch missing art at runtime.
export const APPROVED_PORTRAITS = Object.freeze({
  "m01": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m01_neutral.webp"
  },
  "m02": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m02_neutral.webp"
  },
  "m03": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m03_neutral.webp"
  },
  "m04": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m04_neutral.webp"
  },
  "m05": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m05_neutral.webp"
  },
  "m06": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m06_neutral.webp"
  },
  "m07": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/m07_neutral.webp"
  },
  "f01": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/f01_neutral.webp"
  },
  "f02": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/f02_neutral.webp"
  },
  "f03": {
    "neutral": "./src/assets/portraits/gp_forge/woodland/iron/f03_neutral.webp"
  }
});
export function portraitHash(value) {
 let h=2166136261;
 for(const c of String(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 return h>>>0;
}
export function isPilotPerson(gp) {
 return !!gp && !gp.historical && gp.portraitEra==='iron' &&
  PILOT_CULTURES.includes(gp.cultureId) && !!FACE_IDS[gp.portraitPresentation];
}
export function isPilotDNA(dna, presentation) {
 return dna?.version===GP_PORTRAIT_VERSION && dna.key===PILOT_KEY &&
  !!FACE_IDS[presentation]?.includes(dna.face);
}
export function selectPortraitDNA(gp, people=[], seed=0, turn=0) {
 if(!isPilotPerson(gp)) return null;
 if(isPilotDNA(gp.portraitDNA,gp.portraitPresentation)) return gp.portraitDNA;
 const faces=FACE_IDS[gp.portraitPresentation], counts=new Map(faces.map(f=>[f,0]));
 for(const other of people){
  if(!other || other.id===gp.id || other.civId!==gp.civId ||
   !isPilotDNA(other.portraitDNA,gp.portraitPresentation))continue;
  const weight=other.alive===true?100: (Number.isFinite(other.deathTurn)&&turn-other.deathTurn<=12?10:1);
  counts.set(other.portraitDNA.face,counts.get(other.portraitDNA.face)+weight);
 }
 const start=portraitHash([seed,gp.civId,gp.id,gp.portraitName||gp.name].join('|'))%faces.length;
 const ordered=faces.slice(start).concat(faces.slice(0,start));
 const face=ordered.reduce((best,id)=>counts.get(id)<counts.get(best)?id:best,ordered[0]);
 return {version:GP_PORTRAIT_VERSION,key:PILOT_KEY,face};
}
export function portraitRole(gp) {
 switch(gp?.role){
 case 'general': case 'front_commander': case 'junior_commander': return 'general';
 case 'governor': return 'governor';
 case 'council': return /diplom|foreign|envoy/i.test(gp.assignment||'')?'diplomat':'minister';
 case 'diplomat': return 'diplomat';
 case 'minister': return 'minister';
 default: return 'neutral';
 }
}
export function resolvePilotPortrait(gp, manifest=APPROVED_PORTRAITS) {
 if(!isPilotPerson(gp))return null;
 const dna=isPilotDNA(gp.portraitDNA,gp.portraitPresentation)?gp.portraitDNA:selectPortraitDNA(gp);
 const entry=manifest[dna.face];
 if(!entry?.neutral)return null;
 // Role or age composites may be supplied only if reviewed; do not fake facial variation.
 const role=portraitRole(gp), aged=gp.turnsServed>=18;
 const src=(aged?entry[role+'Aged']:null)||entry[role]||((role==='neutral'&&aged)?entry.aged:null)||entry.neutral;
 if(!/^\.\/src\/assets\/portraits\/gp_forge\/woodland\/iron\/[a-z0-9_]+\.webp$/.test(src))return null;
 return {src,group:'woodland',faceIdx:FACE_IDS[gp.portraitPresentation].indexOf(dna.face)+1,variant:0,uniqueIndex:Number(dna.face.slice(1))+(dna.face[0]==='f'?7:0),style:'',named:false,artGap:false,portraitDNA:dna};
}
