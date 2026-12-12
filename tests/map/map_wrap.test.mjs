import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_WIDTH } from '../../honor-of-empires/web/src/data/map_data.js';
import { wrapMapX, wrapMapDeltaX, wrapOffsetsForViewport } from '../../honor-of-empires/web/src/ui/map_view.js';
test('world X normalizes into canonical map bounds',()=>{
 assert.equal(wrapMapX(0),0); assert.equal(wrapMapX(MAP_WIDTH),0);
 assert.equal(wrapMapX(-10),MAP_WIDTH-10); assert.equal(wrapMapX(MAP_WIDTH+10),10);
});
test('camera follows the shortest route across the east-west seam',()=>{
 assert.equal(wrapMapDeltaX(5,MAP_WIDTH-5),-10);
 assert.equal(wrapMapDeltaX(MAP_WIDTH-5,5),10);
 assert.equal(wrapMapDeltaX(100,200),100);
});
test('viewport copies use the opposite map edge with the correct sign',()=>{
 assert.deepEqual(wrapOffsetsForViewport(-40,200),[0,-MAP_WIDTH]);
 assert.deepEqual(wrapOffsetsForViewport(MAP_WIDTH-200,MAP_WIDTH+40),[0,MAP_WIDTH]);
 assert.deepEqual(wrapOffsetsForViewport(-40,MAP_WIDTH+40),[0,-MAP_WIDTH,MAP_WIDTH]);
 assert.deepEqual(wrapOffsetsForViewport(100,MAP_WIDTH-100),[0]);
});
import { canRebaseAirGroup } from '../../honor-of-empires/web/src/sim/effects.js';
test('owned operational air bases across the map seam use the wrapped distance',()=>{
 const army={owner:'X',territoryId:'471',units:{fighter_wing:1}};
 const state={research:{X:{known:['aviation']}},cities:{'474':{territoryId:'474',buildings:['airfield']}},territories:{'474':{owner:'X'}}};
 assert.equal(canRebaseAirGroup(state,army,'474'),true);
 state.cities['474'].siege=true;assert.equal(canRebaseAirGroup(state,army,'474'),false);
});
