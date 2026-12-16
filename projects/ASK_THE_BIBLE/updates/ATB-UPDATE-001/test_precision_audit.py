#!/usr/bin/env python3
"""Audit actual combined source against every verse reference and indexed speech."""
import pathlib,re,subprocess,sys,tempfile,zipfile,hashlib,json
from search_integrity import patch_search
from topic_guidance import patch_guidance
from speech_integrity import patch_speech
from precision_audit import patch_precision,restore_continuous_speech,SPEECH_BLOCKS
with zipfile.ZipFile(sys.argv[1]) as z:
    raw=z.read("base/assets/index.html")
assert hashlib.sha256(raw).hexdigest()=="cad8445960ed2a2fa865a5e39060621db78eac0fe99d5d83906bed4912d52419"
base_raw=restore_continuous_speech(patch_speech(raw))
lines=base_raw.decode().splitlines()
base="\n".join([lines[1283],*lines[1354:1507],*lines[1509:1562]])
patched=patch_precision(patch_guidance(patch_search(base_raw)))
engine=re.search(r'<script id="v92-search">(.*?)</script>',patched.decode(),re.S)[1]
tests=r"""
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const cases=[
 ['I feel worthless','Psalms 139:14'],['I lost my job','Matthew 6:33'],['I miss my mother','Psalms 34:18'],
 ['panic attack','Matthew 6:34'],['bullying','Matthew 5:44'],['betrayal','Psalms 55:12'],
 ['I cannot forgive myself','1 John 1:9'],['I feel like giving up','Galatians 6:9'],['I am worried about tomorrow','Matthew 6:34'],
 ['how can I be a better father','Ephesians 6:4'],['I have no friends','Hebrews 13:5'],['I feel far from God','James 4:8'],
 ['broken heart','Psalms 34:18'],['I need guidance','Proverbs 3:5'],['waiting on God','Psalms 27:14'],
 ['I cannot sleep','Psalms 4:8'],['obey','John 14:15'],['struggling with temptation','1 Corinthians 10:13'],
 ['I need courage','Joshua 1:9'],['purpose in life','Ephesians 2:10'],['how to be patient','James 1:4'],
 ['family conflict','Romans 12:18'],['money problems','Matthew 6:31'],['ashamed of myself','1 John 1:9'],['need strength','Isaiah 40:31'],
 ['kindness','Ephesians 4:32'],['righteousness','Matthew 5:6'],['patient','James 1:4'],['joyful','Psalms 16:11'],
 ['what is the meaning of grace','Ephesians 2:8'],['who is Job','Job 1:1'],['who was Moses','Exodus 3:10'],
 ['how to be a good husband','Ephesians 5:25'],['I am worried about my children','1 Peter 5:7'],
 ['I feel overwhelmed','Psalms 61:2'],['I am sad','Psalms 34:18'],['how to stop lying','Ephesians 4:25'],
 ['how to trust God','Proverbs 3:5'],['Jesus wept','John 11:35']
];
for(const [q,expected] of cases){
 const r=searchV2(q,'bible');
 assert(r.length&&ref(r[0])===expected,q+' expected '+expected+' actual '+(r[0]?ref(r[0]):'NONE'));
}
assert.equal(searchV2('John 99:999','bible').length,0);
assert.equal(searchV2('Unknown 1:1','bible').length,0);
assert.equal(searchV2('xyzqzx','bible').length,0);
assert.equal(searchV2('xyzqzx','he').length,0);
for(const [q,r] of [['Jn 3:16','John 3:16'],['Ps. 23:1','Psalms 23:1'],['1Cor 13:4','1 Corinthians 13:4'],['Rev 21:4','Revelation 21:4'],['I Samuel 15:22','1 Samuel 15:22'],['John3:16','John 3:16']]){
 const hits=searchV2(q,'bible');assert.equal(hits.length,1,q);assert.equal(ref(hits[0]),r,q);
}
assert.deepEqual(searchV2('John 3:16-18','bible').map(ref),['John 3:16','John 3:17','John 3:18']);
assert.equal(searchV2('Psalm 119','bible').length,176);
assert.equal(searchV2('John 3:16-999','bible').length,0);
assert.equal(searchV2('"Jesus wept"','bible').length,1);
assert.equal(searchV2('Jesus wept','he').length,0);
assert.equal(searchV2('"Jesus wept"','he').length,0);
assert.equal(searchV2('"xyzqzx unknown"','bible').length,0);
assert(searchV2('"obey"','bible').every(v=>norm(v.text).split(' ').includes('obey')));
assert(searchV2('obey','bible').some(v=>ref(v)==='Genesis 26:5'));
assert(searchV2('belief','he').length>0);
for(const [q,speaker] of [['What did God say about Jesus?','God'],['What did Jesus say about God?','Jesus'],['What did Jesus Christ say about forgiveness?','Jesus'],['What did the Holy Ghost say?','Holy Spirit'],['What did the angel of the Lord say?','Angel of the LORD']]){
 const hits=searchV2(q,'he');assert(hits.length&&hits.every(v=>v.speaker===speaker),q);
}
assert(searchV2('What did Jesus say about Jesus?','he').length<hePoolAll().filter(v=>v.speaker==='Jesus').length,'same subject and speaker not an unfiltered speaker list');
assert.equal(searchV2('What did Jesus say about xyzqzx?','he').length,0);
for(const q of ['Matthew 5:7','Matthew 5:9','Matthew 11:28','Luke 6:35','John 15:11']){
 const all=searchV2(q,'bible')[0],spoken=searchV2(q,'he').find(v=>v.speaker==='Jesus');
 assert(spoken&&spoken.text===all.text,q+' complete wording');
}
for(const [q,correct] of [['forgivness','forgiveness'],['obediance','obedience'],['beleive','believe'],['anxeity','anxiety'],['kindess','kindness']]){
 for(const mode of ['bible','he']){
  const r=searchV2(q,mode),expected=searchV2(correct,mode);
  assert(r.length&&ref(r[0])===ref(expected[0]),q+' '+mode+' spelling correction');
 }
}
assert(searchV2('kindness','bible').length>4,'retain relevant word-family hits');
assert(searchV2('righteousness','bible').length>4,'retain relevant righteousness hits');
for(const q of ['Exodus 19:5','Isaiah 46:4','Jeremiah 1:5','Jeremiah 29:11','Isaiah 54:10']){
 assert(searchV2(q,'he').some(v=>v.speaker==='God'),q+' divine speech recovered');
}
let speechCount=0;
for(const v of db){
 for(const speech of getAttributedSpeeches(v)){
   let offset=0;
   for(const part of speech.text.split(' … ')){
     const at=v.text.indexOf(part,offset);
     assert(at>=0,ref(v)+' '+speech.speaker+' non-verbatim or unordered speech: '+part);
     offset=at+part.length;
   }
   speechCount++;
 }
}
assert.equal(db.length,31102);
const t=performance.now();
for(const v of db){
 const r=searchV2(ref(v),'bible');assert(r.length===1&&r[0]===v,ref(v)+' exact lookup');
}
console.log('PASS: '+cases.length+' relevance cases, exact phrase and alias checks, '+speechCount+' indexed speech excerpts checked against KJV text, all '+db.length+' exact verse references in '+Math.round(performance.now()-t)+' ms.');
"""
with tempfile.TemporaryDirectory() as td:
    f=pathlib.Path(td)/"deep-tests.js"
    f.write_text("const window=globalThis;const SAMPLE_META=new Map();function renderResults(){}function showEmpty(){}\n"+base+"\n"+engine+"\n"+tests)
    subprocess.run(["node",str(f)],check=True)
