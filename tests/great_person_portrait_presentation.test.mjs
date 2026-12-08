import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('honor-of-empires/web/src/ui/game.css', 'utf8');
const forge = readFileSync('honor-of-empires/web/src/ui/portrait_forge.js', 'utf8');

test('Great Person portrait frames use the Art Bible 3:4 portrait composition', () => {
  assert.match(css, /\.gp-frame\s*\{[^}]*width:\s*48px;[^}]*height:\s*64px;[^}]*aspect-ratio:\s*3\s*\/\s*4/s);
  assert.match(css, /\.gp-frame\.sm\s*\{[^}]*width:\s*34px;[^}]*height:\s*45px;[^}]*aspect-ratio:\s*3\s*\/\s*4/s);
  assert.match(css, /\.gp-frame img\s*\{[^}]*object-fit:\s*cover;[^}]*object-position:\s*center 34%/s);
});

test('all six foundational culture groups retain deterministic 17-face portrait routing', () => {
  for (const group of ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic']) {
    assert.ok(forge.includes(`'${group}'`), `${group} remains a supported portrait group`);
  }
  assert.match(forge, /faceIdx = \(h % 17\) \+ 1/);
});


test('sixteen named historical portraits are distinct valid runtime assets and never assigned to generated people', async () => {
  const { forgedPortraitFor } = await import('../honor-of-empires/web/src/ui/portrait_forge.js');
  const { createHash } = await import('node:crypto');
  const names = [["Wu Ding","gp01_wu_ding"],["Fu Hao","gp02_fu_hao"],["Chandragupta","gp03_chandragupta_maurya"],["Ashoka","gp04_ashoka"],["Pericles","gp05_pericles"],["Songtsen Gampo","gp06_songtsen_gampo"],["Lalibela","gp07_lalibela"],["Ulugh Beg","gp08_ulugh_beg"],["Al-Khwarizmi","gp09_al_khwarizmi"],["Ibn Khaldun","gp10_ibn_khaldun"],["Justinian I","gp11_justinian_i"],["Nicolaus Copernicus","gp12_nicolaus_copernicus"],["Cardinal Richelieu","gp13_cardinal_richelieu"],["Marie Curie","gp14_marie_curie"],["Maryam Mirzakhani","gp15_maryam_mirzakhani"],["Yang Liwei","gp16_yang_liwei"]];
  const hashes = new Set();
  for(const [name,file] of names){
    const gp = {id:'gp-0123', name, historical:true, role:'general'};
    const expected = `./src/assets/portraits/${file}_512x683.webp`;
    const art = forgedPortraitFor(gp, {people:'Woodland People'});
    assert.equal(art.src,expected);
    assert.equal(art.style,'');
    assert.equal(forgedPortraitFor({...gp,id:'gp-9999',role:'leader'},{people:'Plains People'}).src,expected);
    assert.notEqual(forgedPortraitFor({...gp,historical:false},{people:'Woodland People'}).src,expected);
    const data=readFileSync('honor-of-empires/web/'+expected.slice(2));
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.toString('ascii',8,12),'WEBP');
    hashes.add(createHash('sha256').update(data).digest('hex'));
  }
  assert.equal(hashes.size,16);
});


test('Roman portraits are era-appropriate, reference real assets, and do not change on appointment',async()=>{
 const {forgedPortraitFor}=await import('../honor-of-empires/web/src/ui/portrait_forge.js');
 const civ={cultureId:'italic',people:'Mountain People',eraId:'iron'};
 const allowed=new Set(['mountain_01','mountain_10','coastal_01','wo002_coastal','wo002_mountain']);
 for(let i=0;i<50;i++){
  const gp={id:'gp-'+i,name:'Marcus Fabius',cultureId:'italic',portraitEra:'iron',role:'none'};
  const a=forgedPortraitFor(gp,civ).src;
  assert.ok(allowed.has(a.split('/').pop().replace('.webp','')));
  assert.equal(a,forgedPortraitFor({...gp,role:'general'},{...civ,eraId:'modern'}).src);
  assert.ok(readFileSync('honor-of-empires/web/'+a.slice(2)).length>0);
 }
});
