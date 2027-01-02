/** Incremental combat expenditure. Ordinary national upkeep and repairs are
 * still charged only by the campaign pipeline. Identical manual/automatic quote. */
import { UNIT_BY_ID } from '../data/rules.js';
const round=n=>Math.round(n*1000)/1000;
export function phaseCost(armies,{intensity=1,food=true}={}){
 const bill={};const add=(k,v)=>{if(v>0)bill[k]=(bill[k]||0)+v;};
 for(const a of armies)for(const [id,count] of Object.entries(a.units||{})){
  const u=UNIT_BY_ID[id],n=count*Math.max(0,Math.min(1,a.hp?.[id]??1));if(!u||n<=0)continue;
  add('gold',n*(u.upkeep?.gold||0)*.10*intensity);if(food)add('food',n*(u.upkeep?.food||0)*.10*intensity);
  for(const [k,v] of Object.entries(u.fuel||{}))add(k,n*v*.10*intensity);
 }
 return Object.fromEntries(Object.entries(bill).map(([k,v])=>[k,round(v)]).filter(([,v])=>v>0));
}
export function phasePower(s,id,required){
 let fraction=1;for(const [k,v] of Object.entries(required))if(v>0)fraction=Math.min(fraction,Math.max(0,s.resources?.[id]?.[k]||0)/v);return .55+.45*fraction;
}
export function payPhaseCost(s,id,required){
 const res=s.resources?.[id]||{},paid={},short={};let fraction=1;
 for(const [k,v] of Object.entries(required)){
  const have=Math.max(0,res[k]||0),n=Math.min(have,v);paid[k]=n;res[k]=Math.max(0,have-n);if(n<v){short[k]=round(v-n);fraction=Math.min(fraction,n/v);}
 }
 return {required,paid,short,power:0.55+0.45*fraction};
}
export const phaseCostText=bill=>Object.entries(bill||{}).filter(([,n])=>n>0).map(([k,n])=>round(n).toLocaleString('en-US')+' '+k).join(', ')||'No additional supplies';
