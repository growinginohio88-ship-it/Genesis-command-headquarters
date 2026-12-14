/** An exact aggregation of existing unit stacks; weighted health, no simulated detachments.
 * Shared by the campaign resolver and battle presentation. */
export function battleFormationSnapshot(armies=[]) {
 const units={},hp={},weighted={};
 for(const army of armies)for(const [id,n] of Object.entries(army?.units||{})){
   if(!Number.isFinite(n)||n<=0)continue;
   units[id]=(units[id]||0)+n;
   const health=Math.max(0,Math.min(1,Number(army.hp?.[id]??1)));
   weighted[id]=(weighted[id]||0)+n*(Number.isFinite(health)?health:1);
 }
 for(const [id,n] of Object.entries(units))hp[id]=weighted[id]/n;
 return {units,hp};
}
