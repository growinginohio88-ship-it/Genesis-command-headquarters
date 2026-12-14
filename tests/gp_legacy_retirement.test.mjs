import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { peoplePreviewImages } from '../honor-of-empires/web/src/ui/art.js';
const root=new URL('../honor-of-empires/web/',import.meta.url);
test('retired Great People directory and commander overrides cannot return',()=>{
 assert.equal(existsSync(new URL('src/assets/portraits/',root)),false);
 const phase104=readdirSync(new URL('src/assets/phase104/',root));
 assert.equal(phase104.some(n=>n.startsWith('commander_')),false);
 for(const [people,era,group] of [['Plains People','medieval','plains'],['Desert People','ancient','desert'],['Arctic People','medieval','arctic']]){
  const images=peoplePreviewImages(people);
  assert.ok(images.some(p=>p.includes('great_people/gp_'+era+'_'+group+'_')));
  for(const image of images)assert.ok(existsSync(new URL(image,root)),image);
 }
});
