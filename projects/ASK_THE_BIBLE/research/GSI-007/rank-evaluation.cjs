const assert=require('node:assert/strict'),fs=require('node:fs');
const run=(q,m,flag)=>{window.ATB_RANK_TRIAL=flag;return searchV2(q,m);};
const key=(v,m)=>ref(v)+(m==='he'?'|'+v.speaker:'');
const detail=[];
for(const mode of ['bible','he']){
 for(const x of cases.queries){
  const a=run(x.q,mode,false),b=run(x.q,mode,true);
  const gold=new Set(x.refs);
  const hits=r=>new Set(r.slice(0,9).map(ref).filter(x=>gold.has(x))).size;
  assert.deepEqual(a.map(v=>key(v,mode)).sort(),b.map(v=>key(v,mode)).sort(),'ranking must preserve candidates');
  detail.push({q:x.q,mode,base:hits(a),trial:hits(b),baseTop:a.slice(0,5).map(ref),trialTop:b.slice(0,5).map(ref)});
 }
}
let protectedChecks=0;
for(const q of cases.protectedQueries)for(const mode of ['bible','he']){
 assert.deepEqual(run(q,mode,false).map(v=>key(v,mode)),run(q,mode,true).map(v=>key(v,mode)),q+' protected ranking');
 protectedChecks++;
}
const summary={protectedChecks};
for(const mode of ['bible','he']){
 const rows=detail.filter(r=>r.mode===mode);
 summary[mode]={queries:rows.length,baseHits:rows.reduce((n,r)=>n+r.base,0),trialHits:rows.reduce((n,r)=>n+r.trial,0),improved:rows.filter(r=>r.trial>r.base).length,worse:rows.filter(r=>r.trial<r.base).length,changed:rows.filter(r=>JSON.stringify(r.baseTop)!==JSON.stringify(r.trialTop)).length};
}
console.log('GSI7_RANK '+JSON.stringify(summary));
fs.writeFileSync(process.argv[2],JSON.stringify({summary,detail},null,2));
