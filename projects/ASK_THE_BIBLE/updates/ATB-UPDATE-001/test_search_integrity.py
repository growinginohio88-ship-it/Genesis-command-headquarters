#!/usr/bin/env python3
"""Run the shipped search engine over the actual corpus without a browser.
Usage: python3 test_search_integrity.py original.aab
Requires Python 3 and Node.js. Tests search, not Android rendering.
"""
import hashlib, pathlib, re, subprocess, sys, tempfile, zipfile
from search_integrity import patch_search, FAMILIES
with zipfile.ZipFile(sys.argv[1]) as z:
    original = z.read("base/assets/index.html")
assert hashlib.sha256(original).hexdigest() == "cad8445960ed2a2fa865a5e39060621db78eac0fe99d5d83906bed4912d52419"
def harness(raw):
    s = raw.decode("utf-8")
    lines = s.splitlines()
    # The exact input hash fixes these original line positions. The patch
    # only changes the later v92-search block.
    assert lines[1283].startswith("const FULL_KJV_DATA")
    assert lines[1354].startswith("const CHRIST_MARKERS")
    core = "\n".join([lines[1283], *lines[1354:1507], *lines[1509:1562]])
    engine = re.search(r'<script id="v92-search">(.*?)</script>',s,re.S)[1]
    return "const window=globalThis; const SAMPLE_META=new Map(); function renderResults(){} function showEmpty(){}\n"+core+"\n"+engine
def run(script, body):
    with tempfile.TemporaryDirectory() as td:
        f = pathlib.Path(td)/"search-test.js"
        f.write_text(script+"\n"+body,encoding="utf-8")
        subprocess.run(["node",str(f)],check=True)
run(harness(original), r"""
const assert=require('node:assert/strict');
assert.equal(searchV2('obey','bible').length,66);
assert.equal(searchV2('obey','he').length,1);
assert.equal(searchV2('obedience','bible').length,151);
assert.equal(searchV2('belief','he').length,0);
console.log('Baseline reproduced');
""")
run(harness(patch_search(original)), r"""
const assert=require('node:assert/strict');
const forms=['obey','obedience','obedient','obeyed','obeyeth','obeying'];
const positive=new Set(['obey','obeys','obeyed','obeyeth','obeyest','obeying','obedient','obedience']);
let checked=0;
for(const q of forms){
  for(const mode of ['bible','he']){
    const hits=searchV2(q,mode);
    assert.equal(hits.length, mode==='bible'?139:4,q+' '+mode);
    for(const v of hits){
      assert(norm(v.text).split(' ').some(w=>positive.has(w)),ref(v));
      if(mode==='he')assert(getAttributedSpeeches(db[v._dbIdx]).some(s=>s.speaker===v.speaker&&s.text===v.text));
    }
    checked++;
  }
}
assert.equal(searchV2('disobey','bible').length,17);
assert.equal(searchV2('disobedience','bible').length,17);
assert(searchV2('belief','he').length>0);
assert(searchV2('repentance','he').length>0);
assert(searchV2('redemption','bible').length>0);
assert.equal(ref(searchV2('loneliness','bible')[0]),'Hebrews 13:5');
assert.equal(ref(searchV2('forgiveness','bible')[0]),'1 John 1:9');
const god=searchV2('What did God say about Jesus?','he');
assert(god.length>0&&god.every(v=>v.speaker==='God'));
assert.equal(ref(god[0]),'Matthew 3:17');
const jesus=searchV2('What did Jesus say about God?','he');
assert(jesus.length>0&&jesus.every(v=>v.speaker==='Jesus'));
assert.equal(db.length,31102);
console.log('Passed '+checked+' obedience mode/form checks plus 14 regression assertions');
""")
