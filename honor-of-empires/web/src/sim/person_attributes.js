/** Four universal, save-compatible abilities. Scores are deterministic for existing and newly generated people.
 *  Career tiers and experience improve abilities; education accelerates progression. */
import { deedAttributes } from './deeds.js';
const PROFILES={
 administrator:[76,35,55,40],agrarian:[68,30,48,47],builder:[65,45,68,35],merchant:[77,30,52,35],
 tactician:[43,82,54,38],defender:[43,78,45,43],scholar:[48,30,86,48],zealot:[43,54,42,85],
 horselord:[40,80,35,43],unifier:[78,51,45,58],admiral:[55,82,60,37],engineer:[55,65,78,35],
 diplomat:[86,30,60,48],conqueror:[52,88,47,35],philosopher:[61,27,85,64],industrialist:[78,34,72,32],
 spymaster:[73,62,66,35],visionary:[60,42,88,40],cleric:[58,34,62,88]
};
export const ATTRIBUTE_KEYS=['statecraft','military','education','faith'];
const clamp=(n)=>Math.max(10,Math.min(100,Math.round(n)));
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
export function personAttributes(gp){
 if(!gp)return Object.fromEntries(ATTRIBUTE_KEYS.map(k=>[k,50]));
 const base=PROFILES[gp.trait]||[50,50,50,50],id=String(gp.historical?(gp.legendId??gp.portraitName??gp.name):(gp.portraitSeed??gp.id??gp.serial??gp.name??gp.trait??'person'));
 const tier=Math.max(1,Math.min(5,Number(gp.tier)||1)),xp=Math.max(0,Number(gp.careerXp)||0);
 const growth=(tier-1)*3+Math.min(8,Math.floor(xp/100));
 const known=deedAttributes(gp);
 return Object.fromEntries(ATTRIBUTE_KEYS.map((k,i)=>[k,clamp(base[i]+(hash(id+'|'+k)%17-8)+growth+known[k])]));
}
export function attributeFactor(gp,key){return 0.55+personAttributes(gp)[key]*0.009;}
export function seatAttribute(seat){
 const id=String(seat?.id||'').toLowerCase(),preferred=seat?.preferredTraits||[];
 if(/science|research|space|education|scholar/.test(id))return 'education';
 if(['navy','air','strategic','orbital'].includes(id))return 'military';
 if(/^war$|warlord|militar|defen|logistic|command|admiral/.test(id))return 'military';
 if(/faith|relig|clerg|priest|temple|spirit/.test(id))return 'faith';
 if(preferred.length&&preferred.every(t=>['scholar','philosopher','visionary','engineer'].includes(t)))return 'education';
 if(preferred.length&&preferred.every(t=>['cleric','zealot'].includes(t)))return 'faith';
 return 'statecraft';
}
