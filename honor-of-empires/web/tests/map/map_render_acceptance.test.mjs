import { strict as assert } from 'node:assert';
import { ERAS } from '../../src/data/rules.js';
import { MAP } from '../../src/sim/world.js';
import { ERA_INDEX, ERA_SHEET, LOD, artCulture } from '../../src/ui/map_sprites.js';
import { geometry, MapView } from '../../src/ui/map_view.js';
assert.equal(MAP.ids.length,807);assert.equal(geometry.list.length,807);
assert.deepEqual(new Set(geometry.list.map(g=>g.id)),new Set(MAP.ids));
for(const e of ERAS) { assert.ok(Number.isInteger(ERA_INDEX[e.id]),'missing era index '+e.id);assert.ok(ERA_SHEET[e.id],'missing era sheet '+e.id); }
for(const id of MAP.ids) assert.ok(typeof artCulture(null,id)==='string'&&artCulture(null,id).length,'missing art culture '+id);
for(const [k,v] of Object.entries(LOD)) assert.ok(Number.isFinite(v)&&v>0,'invalid LOD '+k);
assert.equal(typeof MapView.prototype.destroy,'function');
console.log('ENG-009: frozen render geometry parity, era sheets, art-culture resolution and LOD metadata passed.');
