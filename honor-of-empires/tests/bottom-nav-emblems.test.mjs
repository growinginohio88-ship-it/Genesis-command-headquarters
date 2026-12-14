import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const url = new URL('../web/src/ui/bottom_nav_emblems.js',import.meta.url);
const source = (await readFile(url,'utf8')).replace('import.meta.url',JSON.stringify(url.href));
const {bottomNavEmblem} = await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const hashes = {
  "nav_ancient_cities.webp": "a87404bf0f44304d9dc174a46602fbb820a34c0a",
  "nav_ancient_diplomacy.webp": "e72fb1bf9a8c564f2a9279cbdd56eae226b50aa0",
  "nav_ancient_military.webp": "d9baf9dd1d72043db129a0018dad1f6454b977f4",
  "nav_ancient_realm.webp": "1491f119614d87d52bbbeafb1ec40441a44d0b10",
  "nav_ancient_tech.webp": "590a436796c5ff277a80a0963fb90acd626cecce",
  "nav_bronze_cities.webp": "2bb83322b4daacccd7602db5ee27f6677ecdbcbe",
  "nav_bronze_diplomacy.webp": "5c66641dcb3ea0d66c021ab2d1213be0e99e0dc6",
  "nav_bronze_military.webp": "b7b19c55d4cf7c2fedffac5082b81cee9ff3a645",
  "nav_bronze_realm.webp": "76d7a04fb78848163a848465659a5da48ff78c6d",
  "nav_bronze_tech.webp": "63946a360b2d02e4943b3096f11d6e6eaaae88af",
  "nav_future_cities.webp": "2e23d992037201e64739946c72d3cc1dba1bdd4c",
  "nav_future_diplomacy.webp": "2176e7192d7550b230fd8560438abd3be8db3ffa",
  "nav_future_military.webp": "3f127897e1d8deb72e5157c5460e2adc6e4eeb03",
  "nav_future_realm.webp": "e5bacf89cfd0c0412a7f2441916d002b3cd7c4ce",
  "nav_future_tech.webp": "9f1d354ecc45e2460817cd6d47a31bec8be2f78f",
  "nav_industrial_cities.webp": "92bc6c9f846dc3577631ac11132b82caa1e06d1f",
  "nav_industrial_diplomacy.webp": "fbc23657ec3f81171ef8de978d856aa1a827d2bf",
  "nav_industrial_military.webp": "e77a790edc1ce1ac0585a26a33ffb3686b5645af",
  "nav_industrial_realm.webp": "0e46f13db64c8978580f1fea05fe04ef0e6d0969",
  "nav_industrial_tech.webp": "094f21fbf914fe121b15dedb5a34c8cd1691cfa4",
  "nav_iron_cities.webp": "6175f24358c16e425e4c64d81d21c3b7d45e6678",
  "nav_iron_diplomacy.webp": "7d7084165d6a29494e1d90987a2517b0e9aec8c5",
  "nav_iron_military.webp": "0bd7aecdcf8a0f2a9b49c8ed2eb6c40f535e2b94",
  "nav_iron_realm.webp": "c54bf173dd3fab067efd5575008f8934b355edba",
  "nav_iron_tech.webp": "ca2a16fb9de7c955b7c4e528b8281d7f8f1309b6",
  "nav_medieval_cities.webp": "a5a4b2347a64cd1943c127aa32610dc54283a5ca",
  "nav_medieval_diplomacy.webp": "d8c830c09158b6c5128d1fb548f9e8f48a8c9a8f",
  "nav_medieval_military.webp": "28dcda890aed4161a633c288d3d55470ce60f10e",
  "nav_medieval_realm.webp": "b97f27d779e06460d6b7048f71dc50415bce6296",
  "nav_medieval_tech.webp": "d4280e236328e73d82a33869f0c69ef067b8ed12",
  "nav_modern_cities.webp": "782e2917f3ddb462bf7c4d3015edcd7b10e10d84",
  "nav_modern_diplomacy.webp": "00963c5af93075ab5c3ddf7bf7ced268b72e2ff0",
  "nav_modern_military.webp": "83480fe3f6057cd5e45b86ebcd500050937c5106",
  "nav_modern_realm.webp": "07fd236d71abad516be89efbce7f441312cb55ab",
  "nav_modern_tech.webp": "d1b699cd9fd6c4bb11c22dc1468a85a9abb2e5b4",
  "nav_renaissance_cities.webp": "a1843c851ab7f5e9660b294d946a63ea9e1071f7",
  "nav_renaissance_diplomacy.webp": "72904b1cfb91aa1bd5e3fff20795318836739e80",
  "nav_renaissance_military.webp": "b07431e1f2e0dabdcdb4cd9b70398862c881a814",
  "nav_renaissance_realm.webp": "94ad6df4535a36cd00c0159ad5dabd76b95e6414",
  "nav_renaissance_tech.webp": "310fbb110690f64b0c698689eda4f75042567ec3"
};
const tabs = {realm:'realm',military:'military',cities:'cities',research:'tech',diplomacy:'diplomacy'};
for (const era of ["ancient","bronze","future","industrial","iron","medieval","modern","renaissance"]) for (const [id,tab] of Object.entries(tabs)) {
  const name = 'nav_'+era+'_'+tab+'.webp';
  const uri = bottomNavEmblem(id,era);
  assert.ok(uri.endsWith('/nav-emblems/'+name));
  const data = await readFile(new URL(uri));
  assert.equal(data.toString('ascii',8,12),'WEBP');
  const sha = createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');
  assert.equal(sha,hashes[name]);
}
assert.equal(bottomNavEmblem('unknown','iron'),null);
assert.ok(bottomNavEmblem('research','unknown').endsWith('/nav_ancient_tech.webp'));
const hud=await readFile(new URL('../web/src/ui/game_ui.js',import.meta.url),'utf8');
assert.ok(hud.includes("bottomNavEmblem(b.dataset.nav,this.phase101NavEra)"));
console.log('PASS: 40 exact bottom tab assets, era routing, research alias and HUD hook.');
