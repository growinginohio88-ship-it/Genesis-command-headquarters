const assert=require('node:assert/strict'),fs=require('node:fs'),{performance}=require('node:perf_hooks');
function run(q,mode){
 captured=null;const rows=searchV2(q,mode);return {rows:Array.isArray(rows)?rows:[],analysis:captured};
}
function keys(rows,mode){return rows.map(v=>ref(v)+(mode==='he'?'|'+v.speaker:''));}
function metric(rows,gold,k){
 const actual=[...new Set(rows.map(ref))].slice(0,k),hits=actual.filter(r=>gold.has(r)).length;
 return {hits,recall:hits/(gold.size||1),precision:hits/k};
}
assert.equal(run('John 3:16','bible').rows.length,1,'initialize original search corpus');
assert.equal(db.length,31102,'full corpus initialized');
assert.equal(GSIKJV.resolve('John 3:16','bible').length,1,'Bible resolver initialized');
let report={};
for(const mode of ['bible','he']){
 let total=0,baseHits=0,hybridHits=0,baseRecall=0,hybridRecall=0,basePrecision=0,hybridPrecision=0,improved=0,worse=0,unchanged=0,skippedNoGold=0,additions=0,goodAdditions=0,queriesWithSuggestions=0,times=[],detail=[];
 for(const x of cases.queries){
   const gold=new Set(x.refs.filter(r=>GSIKJV.resolve(r,mode).length));
   if(!gold.size){skippedNoGold++;continue;}
   const {rows,analysis}=run(x.q,mode),before=keys(rows,mode).join('\n'),t=performance.now();
   const related=hybrid.select(cfg,x.q,mode,rows,analysis,GSIKJV);times.push(performance.now()-t);
   assert.equal(keys(rows,mode).join('\n'),before,'base results mutated');
   for(const item of related.rows)assert(GSIKJV.valid(item.verse,mode),'invalid Scripture row');
   const suggested=related.rows.map(x=>x.verse),combined=[...rows.slice(0,5),...suggested,...rows.slice(5)];
   const a=metric(rows,gold,9),b=metric(combined,gold,9);
   total++;baseHits+=a.hits;hybridHits+=b.hits;baseRecall+=a.recall;hybridRecall+=b.recall;basePrecision+=a.precision;hybridPrecision+=b.precision;
   if(b.hits>a.hits)improved++;else if(b.hits<a.hits)worse++;else unchanged++;
   if(suggested.length)queriesWithSuggestions++;
   additions+=suggested.length;goodAdditions+=suggested.filter(v=>gold.has(ref(v))).length;
   detail.push({query:x.q,baseline:rows.slice(0,9).map(ref),related:related.rows.map(x=>({ref:ref(x.verse),topic:x.topic})),reason:related.reason,baseHits:a.hits,hybridHits:b.hits});
 }
 times.sort((a,b)=>a-b);
 report[mode]={total,skippedNoGold,queriesWithSuggestions,additions,goodAdditions,baselineHits:baseHits,hybridHits,baselineRecallAt9:baseRecall/(total||1),hybridRecallAt9:hybridRecall/(total||1),baselinePrecisionAt9:basePrecision/(total||1),hybridPrecisionAt9:hybridPrecision/(total||1),improved,worse,unchanged,p95Ms:times[Math.max(0,Math.ceil(times.length*.95)-1)]||0,detail};
}
let protectedChecks=0;
for(const q of cases.protectedQueries)for(const mode of ['bible','he']){
 const {rows,analysis}=run(q,mode),before=keys(rows,mode).join('\n');
 const x=hybrid.select(cfg,q,mode,rows,analysis,GSIKJV);
 assert.equal(x.rows.length,0,q+' '+mode+' protected route: '+x.reason);
 assert.equal(keys(rows,mode).join('\n'),before,q+' baseline changed');protectedChecks++;
}
assert.equal(report.bible.total,cases.queries.length,'all whole-Bible test queries evaluated');
assert(report.he.total>0,'direct speech evaluated');
report.protectedChecks=protectedChecks;
report.note='Same-author, incomplete reference labels overlap topic refs. Equal 9-result viewing budget is simulated (5 original + up to 4 optional related + remaining original). The actual browser retains the full original list. Not independent relevance validation.';
console.log('GSI4_EVALUATION '+JSON.stringify(report));
fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
