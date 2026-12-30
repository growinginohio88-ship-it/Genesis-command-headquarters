import test from 'node:test';
import assert from 'node:assert/strict';
import { armySprite, drawRoadPaths } from '../honor-of-empires/web/src/ui/map_sprites.js';

test('missing army atlas never loads retired army art',()=>{
 const previous=globalThis.Image,created=[];
 globalThis.Image=class{constructor(){created.push(this);}set src(v){this._src=v;this.onerror?.();}get src(){return this._src;}};
 try{
 for(const era of ['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'])for(const side of ['friendly','enemy'])for(const tier of [0,1,2])assert.equal(armySprite({eraId:era,cultureId:'italic'},'test-territory',tier,side),null);
 assert.equal(created.length,1);assert.ok(created[0].src.endsWith('hoe-army-culture-atlas.webp'));
 }finally{if(previous===undefined)delete globalThis.Image;else globalThis.Image=previous;}
});
test('new army atlas is preferred and produces all era/culture/size formations', async () => {
  const previousImage=globalThis.Image, previousDocument=globalThis.document;
  const created=[];
  globalThis.Image=class {
    constructor(){created.push(this);}
    set src(value){this._src=value;this.naturalWidth=2048;this.naturalHeight=1536;this.onload?.();}
    get src(){return this._src;}
  };
  globalThis.document={createElement(){return {getContext(){return {drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},closePath(){},fill(){}};}};}};
  try {
    const {armySprite:resolveArmy}=await import('../honor-of-empires/web/src/ui/map_sprites.js?culture-atlas-test');
    const {ARMY_ERAS,ARMY_CULTURES,formationPlan}=await import('../honor-of-empires/web/src/ui/army_formations.js');
    const keys=new Set();
    for(const era of ARMY_ERAS)for(const culture of ARMY_CULTURES)for(const tier of [0,1,2])for(const side of ['friendly','enemy']){
      const civ={eraId:era,people:culture[0].toUpperCase()+culture.slice(1)+' People'};
      const img=resolveArmy(civ,'test-territory',tier,side);
      const p=formationPlan(era,culture,tier);
      assert.equal(img.spriteKey,'mass-formation|'+p.sx+'|'+p.sy+'|'+tier+'|'+side);
      assert.equal(img.width,p.width);assert.equal(img.height,p.height);
      assert.equal(p.positions.length,[1,2,3][tier]);keys.add(img.spriteKey);
    }
    assert.equal(keys.size,288);
    assert.equal(created.length,1);
  } finally {
    if(previousImage===undefined)delete globalThis.Image;else globalThis.Image=previousImage;
    if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;
  }
});

test('road renderer differentiates stone, asphalt, and railway surfaces', () => {
  const seen = [];
  const ctx = {
    save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() { seen.push({ color: this.strokeStyle, dash: this.dash || [] }); },
    setLineDash(value) { this.dash = value; },
  };
  const path = [[{ x: 0, y: 0 }, { x: 30, y: 10 }]];
  drawRoadPaths(ctx, path, 2, 1, 'stone');
  assert.ok(seen.some(x => x.color === '#a8a294'), 'stone road should use stone surface');
  assert.equal(seen.some(x => x.color === '#e8c832'), false, 'stone road should not use asphalt markings');
  seen.length = 0;
  drawRoadPaths(ctx, path, 2, 1, 'paved');
  assert.ok(seen.some(x => x.color === '#e8c832'), 'Industrial+ asphalt should have yellow center markings');
  seen.length = 0;
  drawRoadPaths(ctx, path, 3, 1);
  assert.ok(seen.some(x => x.color === '#6b6258'), 'railway should remain a distinct track surface');
  assert.equal(seen.some(x => x.color === '#e8c832'), false, 'railway should not inherit asphalt markings');
});
