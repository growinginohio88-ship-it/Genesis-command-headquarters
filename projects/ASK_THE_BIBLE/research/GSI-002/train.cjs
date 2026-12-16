const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {features,vector,predict}=require('./runtime.cjs');
const d=JSON.parse(fs.readFileSync(path.join(__dirname,'dataset.json'),'utf8'));
const groups=[...d.topics,{id:'__other',train:d.negativeTrain}];
const docs=groups.flatMap(t=>t.train.map(text=>({id:t.id,text})));
const df=new Map();
for(const doc of docs)for(const key of features(doc.text).keys())df.set(key,(df.get(key)||0)+1);
const idf=Object.fromEntries([...df].sort(([a],[b])=>a.localeCompare(b)).map(([k,n])=>[k,Number((Math.log((docs.length+1)/(n+1))+1).toFixed(5))]));
const classes=groups.map(t=>{
 const weights={};
 for(const q of t.train)for(const [k,v] of Object.entries(vector(q,idf)))weights[k]=(weights[k]||0)+v;
 const norm=Math.sqrt(Object.values(weights).reduce((s,x)=>s+x*x,0));
 for(const k of Object.keys(weights))weights[k]=Number((weights[k]/norm).toFixed(5));
 return {id:t.id,weights};
});
const model={version:'0.2.0',method:'supervised word/character TF-IDF centroids with explicit negative class',minScore:0.22,minMargin:0.035,trainingExamples:docs.length,idf,classes};
const dev=d.topics.flatMap(t=>t.development.map(q=>({q,id:t.id})));
const hold=new Set([...d.negative,...d.topics.flatMap(t=>t.evaluate)].map(q=>q.toLowerCase().trim()));
const neg=d.negativeDevelopment.filter(q=>!hold.has(q.toLowerCase().trim()));
let best=null;
for(const minScore of [0.15,0.20,0.25,0.30,0.35,0.40])
 for(const minMargin of [0.025,0.05,0.075,0.10,0.15]){
  const m={...model,minScore,minMargin};
  const hits=dev.map(x=>({id:x.id,actual:predict(m,x.q).topics[0]}));
  const correct=hits.filter(x=>x.id===x.actual).length,wrong=hits.filter(x=>x.actual&&x.actual!==x.id).length;
  const falseAccept=neg.filter(q=>predict(m,q).status==='suggest').length;
  const utility=correct-2*wrong-3*falseAccept;
  if(!best||utility>best.utility)best={minScore,minMargin,correct,wrong,falseAccept,utility};
 }
Object.assign(model,{minScore:best.minScore,minMargin:best.minMargin,calibration:best});
const out=JSON.stringify(model);fs.writeFileSync(process.argv[2],out);
console.log('GSI2_TRAIN '+JSON.stringify({trainingExamples:docs.length,topics:classes.length-1,features:Object.keys(idf).length,bytes:Buffer.byteLength(out),sha256:crypto.createHash('sha256').update(out).digest('hex'),calibration:best}));
