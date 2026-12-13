import test from 'node:test';
import assert from 'node:assert/strict';
import {FACE_IDS,selectPortraitDNA,resolvePilotPortrait,portraitRole} from '../honor-of-empires/web/src/data/gp_portrait_dna.js';
const make=(i,p='male')=>({id:'gp-'+i,civId:'c1',cultureId:'celtic',portraitEra:'iron',portraitPresentation:p,portraitName:'Person '+i,alive:true});
test('pilot cycles through real face IDs before reusing a living face',()=>{
 for(const p of ['male','female']){
  const people=[];
  for(let i=0;i<FACE_IDS[p].length;i++){const gp=make(i,p);gp.portraitDNA=selectPortraitDNA(gp,people,7,1);people.push(gp);}
  assert.equal(new Set(people.map(g=>g.portraitDNA.face)).size,FACE_IDS[p].length);
  assert.ok(FACE_IDS[p].includes(selectPortraitDNA(make(99,p),people,7,1).face));
 }
});
test('identity survives save roundtrip, rename and role change',()=>{
 const gp=make(1);gp.portraitDNA=selectPortraitDNA(gp,[],123,2);
 const saved=JSON.parse(JSON.stringify(gp));saved.name='New name';saved.role='general';
 assert.deepEqual(selectPortraitDNA(saved,[],999,99),gp.portraitDNA);
});
test('historical people and other eras stay on legacy resolver',()=>{
 assert.equal(selectPortraitDNA({...make(1),historical:true}),null);
 assert.equal(selectPortraitDNA({...make(1),portraitEra:'modern'}),null);
 assert.equal(resolvePilotPortrait(make(1)),null);
});
test('only approved local assets resolve; role and age never change face',()=>{
 const gp=make(3);gp.portraitDNA=selectPortraitDNA(gp);
 const face=gp.portraitDNA.face, base='./src/assets/portraits/gp_forge/woodland/iron/'+face;
 const manifest={[face]:{neutral:base+'_neutral.webp',general:base+'_general.webp',generalAged:base+'_general_aged.webp'}};
 assert.equal(resolvePilotPortrait(gp,manifest).src,base+'_neutral.webp');
 assert.equal(resolvePilotPortrait({...gp,role:'general'},manifest).src,base+'_general.webp');
 assert.equal(resolvePilotPortrait({...gp,role:'general',turnsServed:18},manifest).src,base+'_general_aged.webp');
 assert.equal(resolvePilotPortrait(gp,{[face]:{neutral:'https://example.com/face.webp'}}),null);
 assert.equal(portraitRole({role:'council',assignment:'foreign_affairs'}),'diplomat');
});
