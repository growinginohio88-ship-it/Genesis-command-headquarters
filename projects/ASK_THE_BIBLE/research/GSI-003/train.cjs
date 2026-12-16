const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {normalize,features,vector,predict}=require('./runtime.cjs');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'dataset.json')));
const aliases=Object.fromEntries(d.topics.map(t=>[t.id,t.aliases.map(normalize)]));
const groups=[...d.topics,{id:'__other',train:d.negativeTrain}];
const docs=groups.flatMap(t=>t.train);
const df=new Map();for(const q of docs)for(const k of features(q,aliases).keys())df.set(k,(df.get(k)||0)+1);
const idf=Object.fromEntries([...df].sort(([a],[b])=>a.localeCompare(b)).map(([k,n])=>[k,Number((Math.log((docs.length+1)/(n+1))+1).toFixed(5))]));
const quant=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,Number(x.toFixed(5))]));
const classes=groups.map(t=>{
 const examples=t.train.map(q=>quant(vector(q,idf,aliases))),weights={};
 for(const e of examples)for(const [k,v] of Object.entries(e))weights[k]=(weights[k]||0)+v;
 const len=Math.sqrt(Object.values(weights).reduce((s,x)=>s+x*x,0));for(const k of Object.keys(weights))weights[k]/=len;
 return {id:t.id,weights:quant(weights),examples};
});
const model={version:'0.3.0',method:'sparse learned centroid and exemplar classifier with curated concept features and clause-level multilabel routing',idf,aliases,classes,minScore:.25,minMargin:.05};
const dev=[...d.topics.flatMap(t=>t.development.map(q=>({q,ids:[t.id]}))),...d.multiDev];
let best=null;
for(const minScore of [.15,.20,.25,.30,.35,.40,.45])for(const minMargin of [.025,.05,.075,.10]){
 const m={...model,minScore,minMargin};let tp=0,fp=0,fn=0;
 for(const x of dev){const p=predict(m,x.q).topics;tp+=p.filter(id=>x.ids.includes(id)).length;fp+=p.filter(id=>!x.ids.includes(id)).length;fn+=x.ids.filter(id=>!p.includes(id)).length;}
 const rejected=d.negativeDevelopment.filter(q=>predict(m,q).topics.length).length,utility=tp-2*fp-fn*.25-3*rejected;
 if(!best||utility>best.utility)best={minScore,minMargin,tp,fp,fn,rejected,utility};
}
Object.assign(model,{minScore:best.minScore,minMargin:best.minMargin,calibration:best});
const out=JSON.stringify(model);fs.writeFileSync(process.argv[2],out);
console.log('GSI3_TRAIN '+JSON.stringify({topics:d.topics.length,examples:docs.length,bytes:Buffer.byteLength(out),sha256:crypto.createHash('sha256').update(out).digest('hex'),calibration:best}));
