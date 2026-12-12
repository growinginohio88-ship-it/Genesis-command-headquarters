/** Presentation-only national advisor. All gameplay uses ordinary UI/order validation. */
export const ADVISOR_LEVELS=['full','milestones','off'];
export const ADVISOR_LABELS={full:'FULL GUIDANCE',milestones:'ADVANCED ONLY',off:'OFF'};
export const advisorLevel=v=>ADVISOR_LEVELS.includes(v)?v:'full';
export const ADVISOR_ART={
 ancient:['woodland_02','#d4b277'],bronze:['desert_02','#c79a53'],iron:['coastal_09','#d2aa76'],
 medieval:['woodland_04','#bfa16e'],renaissance:['coastal_11','#d0aa72'],industrial:['coastal_14','#c7ab77'],
 modern:['arctic_13','#a6c4d4'],future:['woodland_14','#8bdce7']
};
export const FOUNDING_LESSONS=[
 {id:'government',title:'Establish government',panel:'realm',tab:'gov',message:'Choose the government that will guide our realm, or retain the one we have.',orders:['set_government']},
 {id:'faith',title:'Choose our faith',panel:'realm',tab:'faith',message:'Choose a faith if available, or retain our present beliefs. Unity and tolerance matter.',orders:['set_faith']},
 {id:'cities',title:'Develop the capital',panel:'cities',message:'Open the capital and choose an affordable building. Food and income sustain our people.',orders:['build']},
 {id:'council',title:'Appoint leadership',panel:'realm',tab:'council',message:'Appoint an available councillor. Their abilities strengthen the realm.',orders:['assign_council']},
 {id:'governor',title:'Organize the cities',panel:'cities',message:'Choose a governor. You may delegate local management, or keep direct control.',orders:['assign_gp','set_automation']},
 {id:'research',title:'Choose research',panel:'research',message:'Select a technology within our era and queue its research. Invest in what the realm needs.',orders:['research']},
 {id:'military',title:'Organize our forces',panel:'military',message:'Review our army, appoint a commander or recruit what we can afford.',orders:['form_army','recruit','assign_gp']},
 {id:'diplomacy',title:'Meet our neighbors',panel:'diplomacy',message:'Select a known nation. A peaceful agreement or envoy can strengthen our position.',orders:['diplomacy']},
 {id:'turn',title:'Begin your reign',panel:null,message:'Review your orders, then advance the turn when you are ready.',orders:[]}
];
export const MILESTONE_LESSONS=[
 {id:'war',title:'Our first war',panel:'military',message:'Select an army and choose a movement, attack or defense order. Check supply and fighting spirit first.',orders:['army_move','move']},
 {id:'battle',title:'Command an engagement',panel:'military',message:'Open the active battle. Choose a tactic suited to the terrain and your forces.',orders:[]},
 {id:'siege',title:'Siege warfare',panel:'military',message:'Select the besieging army. Inspect walls, supplies and readiness before assaulting.',orders:['assault']},
 {id:'naval',title:'Command the seas',panel:'military',tab:'fleet',message:'Review the fleet and available ports. Naval routes support trade and military transport.',orders:['form_army','recruit']},
 {id:'revolt',title:'Restore stability',panel:'realm',tab:'stability',message:'Review unrest and its causes before choosing a remedy.',orders:[]},
 {id:'shortage',title:'Restore supplies',panel:'realm',tab:'overview',message:'Open the ledger. Check production, consumption and available trade before spending.',orders:[]},
 {id:'front',title:'Organize a front',panel:'military',message:'Review the front and available forces. Prepare defenses and keep supply routes open.',orders:['set_front']},
 {id:'air',title:'Air power',panel:'military',tab:'air',message:'Open an air group and choose a mission that supports your campaign.',orders:[]},
 {id:'space',title:'Beyond Earth',panel:'realm',tab:'space',message:'Review available space infrastructure, resources and launch options.',orders:[]}
];
export function normalizeAdvisor(v){
 const x=v&&typeof v==='object'?v:{};
 return {step:Number.isInteger(x.step)?Math.max(0,Math.min(FOUNDING_LESSONS.length,x.step)):0,
 finished:x.finished===true,seen:[...new Set(Array.isArray(x.seen)?x.seen.filter(id=>MILESTONE_LESSONS.some(l=>l.id===id)):[])]};
}
export function milestoneFor(st,pid,seen=[]){
 const civ=st.civilizations?.[pid];if(!civ?.alive)return null;
 const known=new Set(st.research?.[pid]?.known||[]),own=Object.values(st.armies||{}).filter(a=>a.owner===pid);
 const war=Object.entries(st.diplomacy||{}).some(([k,r])=>k.split('|').includes(pid)&&r.status==='war');
 const flags={war,battle:Object.values(st.activeEngagements||{}).some(e=>e.attackerId===pid||e.defenderId===pid),siege:Object.values(st.cities||{}).some(c=>c.siege&&(c.siege.by===pid||st.territories?.[c.territoryId]?.owner===pid)),naval:known.has('sailing'),revolt:Object.values(st.territories||{}).some(t=>t.owner===pid&&t.revolt),shortage:Object.keys(civ.shortages||{}).length>0||st.resources?.[pid]?.food===0||st.resources?.[pid]?.gold===0,front:known.has('total_war')&&war,air:known.has('aviation'),space:known.has('orbital_mechanics')};
 return MILESTONE_LESSONS.find(l=>flags[l.id]&&!seen.includes(l.id))||null;
}
export function matchesAdvisorOrder(lesson,o){
 if(!lesson?.orders.includes(o?.type))return false;
 if(o.type==='assign_council')return !!o.gpId;
 if(o.type==='assign_gp')return lesson.id==='governor'?o.role==='governor':lesson.id==='military'&&o.role==='general';
 if(o.type==='set_automation')return o.enabled===true;
 if(o.type==='diplomacy'&&lesson.id==='diplomacy')return !['declare_war','denounce'].includes(o.action);
 return true;
}
