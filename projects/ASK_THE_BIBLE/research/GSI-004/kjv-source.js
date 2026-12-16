/* Adapter to existing exact KJV and speech indexes. No model-generated verses. */
(function(root){
'use strict';
let indexedDb,indexedLength,bible,speech;
function ensure(){
 if(indexedDb===db&&indexedLength===db.length)return;
 indexedDb=db;indexedLength=db.length;bible=new Map();speech=null;
 for(const v of db)bible.set(ref(v),v);
}
function speechIndex(){
 if(!speech){
  speech=new Map();
  for(const v of hePoolAll()){const k=ref(v),list=speech.get(k)||[];list.push(v);speech.set(k,list);}
 }
 return speech;
}
function resolve(reference,mode){
 ensure();
 return mode==='he'?(speechIndex().get(reference)||[]):bible.has(reference)?[bible.get(reference)]:[];
}
function valid(row,mode){
 ensure();
 const original=bible.get(ref(row));
 if(!original)return false;
 if(mode==='bible')return original===row&&row.text===original.text;
 if(!['God','Jesus','Holy Spirit','Angel of the LORD'].includes(row.speaker))return false;
 return getAttributedSpeeches(original).some(s=>s.speaker===row.speaker&&s.text===row.text);
}
root.GSIKJV={resolve,valid,ref};
})(globalThis);
