export const WAR_SCORE_MAX=100;
export const boundedWarScore=value=>Math.max(0,Math.min(WAR_SCORE_MAX,Number(value)||0));
export function normalizeWarScores(relation){
 if(relation?.warScore)for(const id of Object.keys(relation.warScore))relation.warScore[id]=boundedWarScore(relation.warScore[id]);
 return relation;
}
export function awardWarScore(relation,id,points){
 if(!relation||relation.status!=='war')return;
 normalizeWarScores(relation);relation.warScore??={};
 relation.warScore[id]=boundedWarScore((relation.warScore[id]||0)+Math.max(0,Number(points)||0));
}
