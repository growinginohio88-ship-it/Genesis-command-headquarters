/* GSI 0.3 experimental: learned centroids + example retrieval + curated lexical concepts. */
(function(root){
'use strict';
const STOP=new Set('i me my mine myself we our us you your yours he she it they them their a an the of to in on for at from by with and or but is am are was were be been being do does did can could should would will what which how when where why have has had that this these those about as'.split(' '));
function normalize(q){return String(q).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
function tokens(q){return normalize(q).split(' ').filter(w=>w&&!STOP.has(w));}
function stem(w){return w.length>5?w.replace(/(?:ingly|edly|ing|ed|ies|es|s)$/,''):w.length>3?w.replace(/s$/,''):w;}
function features(q,aliases){
 const ws=tokens(q),m=new Map(),add=(k,v)=>m.set(k,(m.get(k)||0)+v);
 for(const w of ws){add('w:'+w,3);add('s:'+stem(w),1.5);const x='^'+w+'$';for(let i=0;i+3<=x.length;i++)add('c:'+x.slice(i,i+3),0.18);}
 for(let i=1;i<ws.length;i++)add('b:'+ws[i-1]+' '+ws[i],1.5);
 const phrase=' '+normalize(q)+' ';
 for(const [id,terms] of Object.entries(aliases)){
  if(terms.some(t=>phrase.includes(' '+t+' ')))add('concept:'+id,3);
 }
 return m;
}
function vector(q,idf,aliases){
 const v={};let sum=0;for(const [key,n] of features(q,aliases))if(Object.prototype.hasOwnProperty.call(idf,key)){const x=Math.sqrt(n)*idf[key];v[key]=x;sum+=x*x;}
 const len=Math.sqrt(sum);if(len)for(const k of Object.keys(v))v[k]/=len;
 return v;
}
function dot(a,b){let s=0;for(const k of Object.keys(a))if(Object.prototype.hasOwnProperty.call(b,k))s+=a[k]*b[k];return s;}
function bypass(q){
 const s=String(q).trim();
 return !s||s.length>500||/^["“]/.test(s)||/\b\d+\s*:\s*\d+/.test(s)||
 /^(?:what|which)\s+(?:did|does|do)\s+(?:god|jesus|christ|the lord|the holy|holy|the angel|angel)\b/i.test(s)||
 /^(?:who|when|how (?:many|old|tall)|where (?:is|was|were|did))\b/i.test(s)||
 /^(?:show|read|open)\b.*\bchapter\b/i.test(s)||/^(?:[1-3]\s*)?[a-z][a-z\s]*?\s+\d+$/i.test(s)||
 /\b(?:hebrew|greek|aramaic)\b.*\b(?:word|meaning|mean)\b|\b(?:word|meaning)\b.*\b(?:hebrew|greek|aramaic)\b/i.test(s)||
 /^(?:what (?:kind|breed|species) of|define|list the names of)\b/i.test(s)||
 /\b(?:kill myself|end my life|suicide|self[- ]harm|hurt myself)\b/i.test(s);
}
function score(model,q){
 const v=vector(q,model.idf,model.aliases);
 return model.classes.map(c=>{
  const nearest=c.examples.map(e=>dot(v,e)).sort((a,b)=>b-a);
  const example=(nearest[0]||0)*0.75+(nearest[1]||0)*0.25;
  return {id:c.id,score:0.55*dot(v,c.weights)+0.45*example};
 }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
function predict(model,q){
 if(bypass(q))return {status:'bypass',topics:[]};
 const scores=score(model,q),best=scores[0],second=scores[1];
 if(!best||best.id==='__other'||best.score<model.minScore)return {status:'abstain',topics:[]};
 const chunks=String(q).split(/\b(?:and|but|while|also)\b|[;.!?]+/i).map(x=>x.trim()).filter(x=>tokens(x).length>=1);
 const chosen=new Map();
 if(chunks.length>1){
  for(const part of chunks){
   const ss=score(model,part),a=ss[0],b=ss[1];
   if(a&&a.id!=='__other'&&a.score>=model.minScore&&a.score-(b?.score||0)>=model.minMargin){
    chosen.set(a.id,Math.max(a.score,chosen.get(a.id)||0));
   }
  }
 }
 if(chosen.size>=2)return {status:'suggest',topics:[...chosen].sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]),diagnostic:scores.slice(0,3)};
 if(best.score-(second?.score||0)<model.minMargin)return {status:'abstain',topics:[],diagnostic:scores.slice(0,3)};
 return {status:'suggest',topics:[best.id],diagnostic:scores.slice(0,3)};
}
const api={normalize,features,vector,dot,predict,bypass};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GSI=api;
})(typeof globalThis!=='undefined'?globalThis:this);
