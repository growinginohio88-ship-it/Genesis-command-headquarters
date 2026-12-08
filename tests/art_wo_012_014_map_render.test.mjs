import test from 'node:test';
import assert from 'node:assert/strict';
import { armySprite, drawRoadPaths } from '../honor-of-empires/web/src/ui/map_sprites.js';

test('RTK13 army resolver retains all 48 legacy assets when the new atlas is unavailable', () => {
  const previous = globalThis.Image;
  const created = [];
  globalThis.Image = class {
    constructor() { this.complete = false; this.naturalWidth = 0; created.push(this); }
    set src(value) { this._src = value; this.complete = true; if (value.endsWith('hoe-army-culture-atlas.webp')) { this.onerror?.(); return; } this.naturalWidth = 128; this.onload?.(); }
    get src() { return this._src; }
  };
  try {
    const eras = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
    const sides = ['friendly', 'enemy'];
    const tiers = [0, 1, 2];
    for (const era of eras) for (const side of sides) for (const tier of tiers) {
      const img = armySprite({ eraId: era, cultureId: 'italic' }, 'test-territory', tier, side);
      const size = tier === 2 ? 'large' : tier === 1 ? 'medium' : 'small';
      assert.ok(img, `missing image object for ${side} ${era} ${size}`);
      assert.equal(img.src, `./src/assets/map_armies/${side}_${era}_${size}.png`);
      assert.equal(img.isRTK13Army, true);
    }
    const ww2 = armySprite({ eraId: 'world_wars', cultureId: 'italic' }, 'test-territory', 0, 'enemy');
    assert.equal(ww2.src, './src/assets/map_armies/enemy_industrial_small.png');
    assert.equal(created.length, 49, 'one atlas attempt plus the 48 legacy fallback files');
    assert.equal(created.filter(img => img.src.endsWith('hoe-army-culture-atlas.webp')).length, 1);
  } finally {
    if (previous === undefined) delete globalThis.Image;
    else globalThis.Image = previous;
  }
});

test('new army atlas is preferred and produces all era/culture/size formations', async () => {
  const previousImage=globalThis.Image, previousDocument=globalThis.document;
  const created=[];
  globalThis.Image=class {
    constructor(){created.push(this);}
    set src(value){this._src=value;this.naturalWidth=896;this.naturalHeight=672;this.onload?.();}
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
      assert.equal(p.positions.length,[3,6,10][tier]);keys.add(img.spriteKey);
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
  assert.ok(seen.some(x => x.color === '#e8c832'), 'Industrial+ asphalt should have yellow centre markings');
  seen.length = 0;
  drawRoadPaths(ctx, path, 3, 1);
  assert.ok(seen.some(x => x.color === '#6b6258'), 'railway should remain a distinct track surface');
  assert.equal(seen.some(x => x.color === '#e8c832'), false, 'railway should not inherit asphalt markings');
});
