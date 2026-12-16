#!/usr/bin/env python3
"""Run topical search regressions on the exact recovered release corpus.
Usage: python3 test_topic_guidance.py original.aab
Requires Python 3 and Node.js. No browser or Android claims.
"""
import pathlib,re,subprocess,sys,tempfile,zipfile,hashlib
from search_integrity import patch_search
from topic_guidance import patch_guidance
from speech_integrity import patch_speech
with zipfile.ZipFile(sys.argv[1]) as z:
    raw=z.read("base/assets/index.html")
assert hashlib.sha256(raw).hexdigest()=="cad8445960ed2a2fa865a5e39060621db78eac0fe99d5d83906bed4912d52419"
# Extract stable, verified corpus and original helpers before modifying render code.
raw=patch_speech(raw)
lines=raw.decode().splitlines()
assert lines[1283].startswith("const FULL_KJV_DATA")
assert lines[1354].startswith("const CHRIST_MARKERS")
base="\n".join([lines[1283],*lines[1354:1507],*lines[1509:1562]])
engine=re.search(r'<script id="v92-search">(.*?)</script>',patch_guidance(patch_search(raw)).decode(),re.S)[1]
tests=r"""
const assert=require('node:assert/strict');
const questions=[
 ['I feel worthless','Psalms 139:14'],['I lost my job','Matthew 6:33'],
 ['I miss my mother','Psalms 34:18'],['panic attack','Matthew 6:34'],
 ['bullying','Matthew 5:44'],['betrayal','Psalms 55:12'],
 ['I cannot forgive myself','1 John 1:9'],['I feel like giving up','Galatians 6:9'],
 ['I am worried about tomorrow','Matthew 6:34'],['how can I be a better father','Ephesians 6:4'],
 ['I have no friends','Hebrews 13:5'],['I feel far from God','James 4:8'],
 ['broken heart','Psalms 34:18'],['I need guidance','Proverbs 3:5'],
 ['waiting on God','Psalms 27:14'],['I cannot sleep','Psalms 4:8'],
 ['obey','John 14:15'],['struggling with temptation','1 Corinthians 10:13'],
 ['I need courage','Joshua 1:9'],['purpose in life','Ephesians 2:10'],
 ['how to be patient','James 1:4'],['family conflict','Romans 12:18'],
 ['money problems','Matthew 6:31'],['ashamed of myself','1 John 1:9'],
 ['need strength','Isaiah 40:31']
];
for (const [q,first] of questions) {
 const r=searchV2(q,'bible');
 assert(r.length&&ref(r[0])===first,q);
 for(const mode of ['bible','he']){
  const hits=searchV2(q,mode);
  assert(hits.length,q+' '+mode);
  for(const v of hits){
    const row=mode==='he'?db[v._dbIdx]:v;
    assert(row,q+' missing original verse');
    if(mode==='bible') assert.equal(row.text,v.text,q+' full verse');
    else {
      let offset=0;
      for(const part of v.text.split(' … ')){
        const i=row.text.indexOf(part,offset);
        assert(i>=0,q+' exact ordered KJV excerpt '+ref(v)+' '+JSON.stringify(part));
        offset=i+part.length;
      }
    }
    if(mode==='he')assert(getAttributedSpeeches(row).some(s=>s.speaker===v.speaker&&s.text===v.text),q+' exact attributed speech');
  }
 }
}
assert.equal(searchV2('John 3:16','bible').length,1);
assert.equal(ref(searchV2('John 3:16','bible')[0]),'John 3:16');
assert.equal(ref(searchV2('Psalm 23:1','bible')[0]),'Psalms 23:1');
assert.equal(searchV2('John 99:999','bible').length,0);
assert.equal(searchV2('xyzqzx','bible').length,0);
assert.equal(searchV2('xyzqzx','he').length,0);
for(const [q,speaker] of [['What did God say about obey?','God'],['What did Jesus say about obedience?','Jesus']]){
 const r=searchV2(q,'he');
 assert(r.length&&r.every(v=>v.speaker===speaker),q);
}
for(const r of ['Isaiah 41:10','Joshua 1:9','Isaiah 49:15','Jeremiah 29:13','Isaiah 1:18']){
 const hit=searchV2(r,'he'); assert(hit.some(v=>v.speaker==='God'),r+' God attribution');
}
const full=searchV2('Matthew 6:34','bible')[0];
const spoken=searchV2('Matthew 6:34','he').find(v=>v.speaker==='Jesus');
assert(spoken&&spoken.text===full.text,'Matthew 6:34 retains all KJV words');
assert.equal(db.length,31102);
console.log('Passed '+questions.length+' topical paths in both modes, exact references, unknown-query and speaker safeguards.');
"""
with tempfile.TemporaryDirectory() as td:
    f=pathlib.Path(td)/"topic-tests.js"
    f.write_text("const window=globalThis;const SAMPLE_META=new Map();function renderResults(){}function showEmpty(){}\n"+base+"\n"+engine+"\n"+tests)
    subprocess.run(["node",str(f)],check=True)
