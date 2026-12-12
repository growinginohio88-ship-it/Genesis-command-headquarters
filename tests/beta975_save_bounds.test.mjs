import test from 'node:test';
import assert from 'node:assert/strict';
import {compressSave,decompressSave,decodeStoredSave,MAX_SAVE_INPUT_CHARS} from '../honor-of-empires/web/src/sim/save_codec.js';
test('save import rejects oversized raw and compressed payloads before expansion',()=>{
 assert.throws(()=>decodeStoredSave('x'.repeat(MAX_SAVE_INPUT_CHARS+1)),/size limit/);
 assert.throws(()=>decompressSave('HOE1Z'+'x'.repeat(MAX_SAVE_INPUT_CHARS)),/size limit/);
 const original={turn:35,exile:{capitalBody:'moon',stage:'transit',units:{odst_troopers:3}}};
 assert.deepEqual(decodeStoredSave(compressSave(JSON.stringify(original))),original);
});
