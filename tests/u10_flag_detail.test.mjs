import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {foundingFlagDrawing,foundingFlagMarkup,isFoundingBanner} from '../honor-of-empires/web/src/ui/founding_flags.js';
const baseline={
 Woodland:'05608c0271b9b97c3dd9b7028ec6e28fff8401746a0c29c0bdfc14ab94f6b625',
 Plains:'1a0e271fe561eeb15d03795a29a356f0c0d668cf05b82904f97f67cb3c4aa2d2',
 Mountain:'8e1a30feb7106180d19c2789f1f436fa32f4649996875e4bea329b3957d92b19',
 Desert:'b49bc6076d9fcdd90d2d7d51cfde8c86ce11978e1b46c8a372ad91168fcc291c',
 Arctic:'d1d9e1c0db3742ec1788a4040bca52793846cbeec5069110db57a59f65313d93',
 Coastal:'27b3ce15872b3e9460369e4918eb281a458bb547c5bd4c3ad5598ebe7a9bdd4b'
};
for(const [culture,hash] of Object.entries(baseline))test(culture+' compact and engraved flags',()=>{
 const name=culture+' People',compact=foundingFlagDrawing(name),detailed=foundingFlagDrawing(name,true);
 assert.equal(createHash('sha256').update(compact).digest('hex'),hash);
 assert.ok(foundingFlagMarkup(name,'sm').includes(compact));
 assert.ok(foundingFlagMarkup(name,'md').includes(compact));
 assert.ok(foundingFlagMarkup(name,'lg').includes(detailed));
 assert.match(detailed,/data-flag-finish="engraving"/);
 assert.match(detailed,/data-flag-finish="cloth"/);
 assert.equal(detailed,foundingFlagDrawing(name,true));
 assert.doesNotMatch(detailed,/<image|<filter|url\(|undefined|NaN|\sid=/);
 assert.ok(detailed.length<12000);
});
test('unknown cultures fail closed at both detail levels',()=>{for(const n of ['constructor','__proto__','unknown'])for(const detail of [true,false])assert.equal(foundingFlagDrawing(n,detail),'');});
test('historical and customized banners retain precedence',()=>{const e={isPlayer:true,people:'Woodland People'};assert.equal(isFoundingBanner(e),true);for(const x of [{isPlayer:false},{customBanner:true},{nationId:'nat_ancient_001'},{nodeId:'other'},{flagDescription:'custom'}])assert.equal(isFoundingBanner({...e,...x}),false);});
