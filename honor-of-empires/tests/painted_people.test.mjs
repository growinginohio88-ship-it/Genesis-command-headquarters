import test from 'node:test';
import assert from 'node:assert/strict';
import { PORTRAIT_MANIFEST } from '../web/src/data/portrait_manifest.js';
import { assignPortrait, portraitDescriptor, PORTRAIT_ERAS } from '../web/src/data/portrait_library.js';
import { existsSync } from 'node:fs';
const cultures=['woodland','mountain','plains','coastal','desert','arctic'];
test('all 1296 painted slots present, every asset exists',()=>{
  for(const era of PORTRAIT_ERAS)for(const culture of cultures)for(const presentation of ['male','female']){
    const rows=PORTRAIT_MANIFEST.filter(r=>!r.named&&r.era===era&&r.culture===culture&&r.presentation===presentation);
    assert.equal(rows.length,presentation==='male'?22:5);
    for(const r of rows)assert.ok(existsSync(new URL('../web/src/assets/great_people/'+r.file,import.meta.url)),r.id);
  }
  assert.equal(new Set(PORTRAIT_MANIFEST.map(r=>r.id)).size,PORTRAIT_MANIFEST.length);
});
test('never repeat while pool has a free face; identity survives an era change',()=>{
  for(const era of PORTRAIT_ERAS)for(const culture of cultures)for(const presentation of ['male','female']){
    const civ={eraId:era,cultureId:culture}, living=[];
    const size=presentation==='male'?22:5;
    for(let i=0;i<size;i++){
      const gp={id:'person-'+i,civId:'nation',cultureId:culture,portraitPresentation:presentation,alive:true};
      assert.ok(assignPortrait(gp,civ,living));
      assert.ok(!living.some(g=>g.portraitId===gp.portraitId));
      living.push(gp);
      assert.ok(portraitDescriptor(gp,{...civ,eraId:'future'}).src.includes(gp.portraitId));
    }
  }
});
