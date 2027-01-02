/** Era identity summaries; capabilities remain gated by existing research and units. */
export const ERA_BRIEFINGS=Object.freeze({
 ancient:'Settle fertile ground, build food reserves and use Hold, Flank or Skirmish to counter enemy formations.',
 bronze:'Bronze weapons, roads and harbors support trade. Research Chariotry for charges on open ground; spears counter chariots.',
 iron:'Combine infantry, ranged troops and supply trains. Siege engines break fortified lines; walls and earthworks protect towns.',
 medieval:'Use terrain, pikes, mounted troops and temporary feudal levies. Siege engines breach castles; faith and vassals shape diplomacy.',
 renaissance:'Research gunpowder and Pike and Shot. Volley fire, drill and artillery change land combat; fleets cross the oceans.',
 industrial:'Factories and railways supply large armies. Research trenches, mechanized fronts and Total War before issuing advanced commands.',
 modern1930:'Rifle divisions, cavalry and early artillery begin the age. Research aviation, mechanization and industry; advanced weapons arrive through technology and their service dates.',
 modern2026:'Use combined arms, regional air missions, missile defenses and separate drone groups as their technologies unlock. Sustain fuel and maintenance.',
 future:'Preserve existing forces and institutions. Research fusion energy, shield projectors, railguns and orbital logistics; manage the Doomsday Clock and build off-world settlements.'
});
export const eraBriefing=(era,year)=>ERA_BRIEFINGS[era==='modern'?(Number(year)===1930?'modern1930':'modern2026'):era]||'';
