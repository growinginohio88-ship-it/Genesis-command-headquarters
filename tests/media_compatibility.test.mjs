import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../honor-of-empires/web/src/ui/media_compatibility.js',import.meta.url),'utf8');
function run(required){
  const notices=[], images=[];
  function element(tag){return {tag,children:[],style:{},setAttribute(k,v){this[k]=v;},appendChild(child){this.children.push(child);child.parentNode=this;},removeChild(child){this.children=this.children.filter(c=>c!==child);}};}
  const body=element('body');
  const document={body,createElement:element,getElementById:id=>body.children.find(c=>c.id===id)};
  class Image{constructor(){images.push(this);}}
  vm.runInNewContext(required?source.replace('var probe = null;', 'var probe = "./src/assets/test.webp";'):source,{document,Image});
  return {body,images};
}
test('uncompressed source never probes or shows an update warning',()=>{const x=run(false);assert.equal(x.images.length,0);assert.equal(x.body.children.length,0);});
test('supported offline image decode leaves the normal interface untouched',()=>{const x=run(true);assert.equal(x.images[0].src,'./src/assets/test.webp');x.images[0].naturalWidth=2;x.images[0].naturalHeight=2;x.images[0].onload();assert.equal(x.body.children.length,0);});
test('failed image decode shows one dismissible warning without blocking gameplay',()=>{const x=run(true);x.images[0].onerror();x.images[0].onerror();assert.equal(x.body.children.length,1);const notice=x.body.children[0];assert.equal(notice.role,'alert');assert.match(notice.children[1].textContent,/Android System WebView/);notice.children[2].onclick();assert.equal(x.body.children.length,0);});
test('zero geometry is not a successful decode',()=>{const x=run(true);x.images[0].naturalWidth=0;x.images[0].naturalHeight=0;x.images[0].onload();assert.equal(x.body.children.length,1);});
