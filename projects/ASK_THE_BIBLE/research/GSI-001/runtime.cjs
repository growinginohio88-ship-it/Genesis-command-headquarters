/* GSI v0.1: local sparse intent classifier, no network or text generation. */
(function(root){
 'use strict';
 const STOP=new Set('i me my mine myself we our us you your yours he she it they them their a an the of to in on for at from by with and or but is am are was were be been being do does did can could should would will what which how when where why have has had that this these those about as not no'.split(' '));
 function words(q){return String(q).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').match(/[a-z]+/g)||[];}
 function features(q){
   const tokens=words(q).filter(w=>!STOP.has(w)),m=new Map();
   const add=(key,n)=>m.set(key,(m.get(key)||0)+n);
   for(const w of tokens){
     add('w:'+w,2);
     const x='^'+w+'$';
     for(const n of [3,4])for(let i=0;i+n<=x.length;i++)add('c:'+x.slice(i,i+n),0.35);
   }
   for(let i=1;i<tokens.length;i++)add('b:'+tokens[i-1]+' '+tokens[i],1);
   return m;
 }
 function vector(q,idf){
   const v={};let sum=0;
   for(const [key,n] of features(q))if(Object.hasOwn(idf,key)){
     const weight=(1+Math.log(n+1))*idf[key];v[key]=weight;sum+=weight*weight;
   }
   const length=Math.sqrt(sum);if(length)for(const key of Object.keys(v))v[key]/=length;
   return v;
 }
 function bypass(q){
   const text=String(q).trim();
   return !text||text.length>500||/^["“]/.test(text)||/\b\d+\s*:\s*\d+/.test(text)||
     /^(?:what|which)\s+(?:did|does|do)\s+(?:god|jesus|christ|the lord|the holy|holy|the angel|angel)\b/i.test(text)||
     /^(?:who|where|when|how (?:many|old|tall))\b/i.test(text)||
     /\b(?:kill myself|end my life|suicide|self harm|hurt myself)\b/i.test(text);
 }
 function predict(model,q){
   if(bypass(q))return {status:'bypass',topics:[]};
   const v=vector(q,model.idf);
   const scores=model.classes.map(c=>{
     let score=0;for(const k of Object.keys(v))if(Object.hasOwn(c.weights,k))score+=v[k]*c.weights[k];
     return {id:c.id,score};
   }).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
   const best=scores[0],next=scores[1];
   if(!best||best.score<model.minScore||best.score-(next?.score||0)<model.minMargin)
      return {status:'abstain',topics:[],diagnostic:scores.slice(0,3)};
   return {status:'suggest',topics:[best.id],diagnostic:scores.slice(0,3)};
 }
 const api={features,vector,predict,bypass};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GSI=api;
})(typeof globalThis!=='undefined'?globalThis:this);
