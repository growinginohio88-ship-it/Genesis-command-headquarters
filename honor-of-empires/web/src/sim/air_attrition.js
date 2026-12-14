import { UNIT_BY_ID } from '../data/rules.js';
import { aircraftPerWing } from './military_industry.js';
/** Aircraft are counted in surviving airframes, with a fractional attrition carry.
 * Army HP is authoritative: movement, reinforcement and saves use the same readiness.
 * Garrison wings have no per-unit HP, so their pending losses accumulate until a wing is lost. */
export function aircraftRemaining(army,id){
 const n=Math.max(0,Number(army?.units?.[id])||0),per=aircraftPerWing(UNIT_BY_ID[id]);
 return Math.max(0,Math.min(n*per,Math.round(n*per*Math.max(0,Math.min(1,army?.hp?.[id]??1)))));
}
export function loseAirframes(army,id,share){
 const per=aircraftPerWing(UNIT_BY_ID[id]),n=army.units?.[id]||0;
 if(!per||!n||!(share>0))return {lost:0,wings:0};
 const before=aircraftRemaining(army,id);
 army.hp??={};army.airLossCarry??={};
 const expected=before*Math.min(1,share)+(army.airLossCarry[id]||0);
 const lost=Math.min(before,Math.floor(expected)),left=before-lost,next=Math.ceil(left/per);
 if(next){army.units[id]=next;army.hp[id]=left/(next*per);army.airLossCarry[id]=expected-lost;}
 else{delete army.units[id];delete army.hp[id];delete army.airLossCarry[id];if(army.xp)delete army.xp[id];}
 return {lost,wings:n-next};
}
export function loseGarrisonWings(city,id,share){
 const n=city.garrison?.[id]||0,per=aircraftPerWing(UNIT_BY_ID[id]);
 if(!n||!per||!(share>0))return {lost:0,wings:0};
 city.airLossCarry??={};
 const expected=n*Math.min(1,share)+(city.airLossCarry[id]||0);
 const wings=Math.min(n,Math.floor(expected));
 if(n>wings){city.garrison[id]=n-wings;city.airLossCarry[id]=expected-wings;}
 else{delete city.garrison[id];delete city.airLossCarry[id];}
 return {lost:wings*per,wings};
}
