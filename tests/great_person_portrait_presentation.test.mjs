import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('honor-of-empires/web/src/ui/game.css', 'utf8');


test('Great Person portrait frames use the Art Bible 3:4 portrait composition', () => {
  assert.match(css, /\.gp-frame\s*\{[^}]*width:\s*48px;[^}]*height:\s*64px;[^}]*aspect-ratio:\s*3\s*\/\s*4/s);
  assert.match(css, /\.gp-frame\.sm\s*\{[^}]*width:\s*34px;[^}]*height:\s*45px;[^}]*aspect-ratio:\s*3\s*\/\s*4/s);
  assert.match(css, /\.gp-frame img\s*\{[^}]*object-fit:\s*cover;[^}]*object-position:\s*center 34%/s);
});

test('fictional identity generation is deterministic and meets the requested male share', async()=>{
 const {CULTURE_NAMES}=await import('../honor-of-empires/web/src/data/great_people.js');
 const {generatedPersonIdentity,presentationForName}=await import('../honor-of-empires/web/src/data/person_identity.js');
 for(const culture of Object.keys(CULTURE_NAMES)){
  let male=0;
  for(let seed=0;seed<1000;seed++){
   const person=generatedPersonIdentity(culture,seed);
   assert.ok(person.name&&!person.name.includes('undefined'),culture);
   assert.equal(presentationForName(culture,person.name),person.portraitPresentation,culture+': '+person.name);
   male+=person.portraitPresentation==='male'?1:0;
   if(seed===0)assert.deepEqual(person,generatedPersonIdentity(culture,seed));
  }
  assert.ok(male>=740&&male<860,culture+': '+male);
 }
});

test('new fictional portraits match authored presentation and persist across rename and appointment',async()=>{
 const {CULTURE_NAMES}=await import('../honor-of-empires/web/src/data/great_people.js');
 const {generatedPersonIdentity}=await import('../honor-of-empires/web/src/data/person_identity.js');
 const {forgedPortraitFor,paintingPresentation}=await import('../honor-of-empires/web/src/ui/portrait_forge.js');
 for(const cultureId of Object.keys(CULTURE_NAMES)){
  for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future']){
   for(const presentation of ['male','female']){
    for(let i=0;i<6;i++){
     const identity=generatedPersonIdentity(cultureId,i,presentation);
     assert.equal(identity.portraitPresentation,presentation,cultureId);
     const gp={...identity,id:'test-'+i,cultureId,portraitEra:era,portraitName:identity.name,historical:false};
     const civ={cultureId,eraId:era};
     const art=forgedPortraitFor(gp,civ);
     assert.equal(paintingPresentation(art.src.split('/').pop().replace('.webp','')),presentation,cultureId+' '+era);
     const data=readFileSync('honor-of-empires/web/'+art.src.slice(2));
     assert.equal(data.toString('ascii',8,12),'WEBP');
     assert.deepEqual(forgedPortraitFor({...gp,name:'Renamed',role:'general'},{...civ,eraId:'future'}),art);
    }
   }
  }
 }
 const historical={name:'Renamed',portraitName:'Marie Curie',portraitEra:'industrial',historical:true};
 const replacement=forgedPortraitFor(historical,{}); 
 assert.match(replacement.src,/great_people\/gp_industrial_plains_f\d+\.webp$/);
 assert.equal(replacement.named,false);
});
