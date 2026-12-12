/** A custom start spends the preset's current-era RP, never future or repeatable technology.
 * Prior-era knowledge is inherited; prerequisites in the selected era must be purchased.
 * Unspent setup RP is deliberately discarded, not carried into live research.
 */
export function startingTechOptions(era, preset, registry) {
  const eligible = t => !!t && !t.locked && !t.repeatable && !t.breakthrough && Number.isFinite(t.cost) && t.cost >= 0;
  const base = [...new Set(preset)].filter(id => registry[id] && registry[id].era !== era && !registry[id].locked && !registry[id].repeatable);
  const choices = Object.values(registry).filter(t => t.era === era && eligible(t));
  const ids = new Set(choices.map(t=>t.id));
  const historical = [...new Set(preset)].filter(id=>ids.has(id));
  return { base, choices, historical, budget: historical.reduce((n,id)=>n+registry[id].cost,0) };
}
export function validateStartingTechs(era, preset, registry, selected) {
  if (era === 'ancient') return {ok:false, reason:'Custom starting research begins in the Bronze Age.'};
  if (!Array.isArray(selected) || new Set(selected).size !== selected.length) return {ok:false,reason:'Invalid or duplicate starting technologies.'};
  const {base,choices,budget}=startingTechOptions(era,preset,registry);
  const allowed = new Set(choices.map(t=>t.id));
  if(selected.some(id=>!allowed.has(id))) return {ok:false,reason:'Choose only unlocked, non-repeatable technologies from the starting era.'};
  const spent=selected.reduce((n,id)=>n+registry[id].cost,0);
  if(spent>budget) return {ok:false,reason:'Starting RP allowance exceeded.',spent,budget};
  const known=new Set(base), remaining=new Set(selected);
  while(remaining.size){
    const ready=[...remaining].filter(id=>(registry[id].requires||[]).every(req=>known.has(req)));
    if(!ready.length)return {ok:false,reason:'A selected technology has missing or circular prerequisites.',spent,budget};
    for(const id of ready){known.add(id);remaining.delete(id);}
  }
  return {ok:true,known:[...known],spent,budget};
}
