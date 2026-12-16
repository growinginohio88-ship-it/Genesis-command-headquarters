"""Second-pass precision and full recorded-speech restoration.
Applies only to the verified release source after prior maintenance patches.
"""
from pathlib import Path
import json,re

SPEECH_BLOCKS=[
 ("Matthew",5,3,48),("Matthew",6,1,34),("Matthew",7,1,27),
 ("Matthew",11,28,30),("Matthew",23,3,39),("Matthew",24,5,51),
 ("Matthew",25,1,46),("Mark",13,6,37),("Luke",6,21,38),
 ("Luke",6,40,49),("John",14,1,4),("John",14,10,21),
 ("John",14,24,31),("John",15,1,27),("John",16,1,16),
 ("John",16,20,24),("John",16,26,28),("John",16,32,33),("John",17,2,26)
]

# Additional explicitly attributed speeches, checked against their surrounding
# chapter. Mixed narration is excluded; split excerpts retain visible ellipses.
DIVINE_BLOCKS=[
 ("Genesis",17,[6,8,11,12,13,14,16,20,21],"Genesis 17:3,9,15,19"),
 ("Exodus",3,[9],"Exodus 3:7"),
 ("Exodus",19,[4,5,6],"Exodus 19:3"),
 ("Deuteronomy",31,[18,19,20,21],"Deuteronomy 31:16"),
 ("Isaiah",44,[3,4],"Isaiah 44:2"),
 ("Isaiah",46,[3,4,5],"Isaiah 46:3-13; speaker identifies himself in 46:9"),
 ("Jeremiah",1,[5,10],"Jeremiah 1:4,9"),
 ("Isaiah",54,[7,9],"Isaiah 54:6,8,10"),
]
DIVINE_PARTS=[
 ("Genesis",17,9,"Thou shalt keep my covenant therefore, thou, and thy seed after thee in their generations."),
 ("Genesis",17,15,"As for Sarai thy wife, thou shalt not call her name Sarai, but Sarah shall her name be."),
 ("Genesis",17,19,"Sarah thy wife shall bear thee a son indeed; and thou shalt call his name Isaac: and I will establish my covenant with him for an everlasting covenant, and with his seed after him."),
 ("Isaiah",44,2,"Fear not, O Jacob, my servant; and thou, Jesurun, whom I have chosen."),
 ("Jeremiah",1,9,"Behold, I have put my words in thy mouth."),
 ("Jeremiah",29,10,"That after seventy years be accomplished at Babylon I will visit you, and perform my good word toward you, in causing you to return to this place."),
 ("Jeremiah",29,11,"For I know the thoughts that I think toward you,"),
 ("Jeremiah",29,11,"thoughts of peace, and not of evil, to give you an expected end."),
 ("Jeremiah",29,14,"And I will be found of you,"),
 ("Jeremiah",29,14,"and I will turn away your captivity, and I will gather you from all the nations, and from all the places whither I have driven you,"),
 ("Jeremiah",29,14,"and I will bring you again into the place whence I caused you to be carried away captive."),
 ("Isaiah",54,8,"In a little wrath I hid my face from thee for a moment; but with everlasting kindness will I have mercy on thee,"),
 ("Isaiah",54,10,"For the mountains shall depart, and the hills be removed; but my kindness shall not depart from thee, neither shall the covenant of my peace be removed,"),
]
def restore_divine_speech(raw,data):
    marker=re.search(rb'^const DIRECT_SPEECH_ENTRIES = (.+);
    corpus=re.search(rb'^const FULL_KJV_DATA = (.+);$',raw,re.M)
    markers=re.search(rb'^const CHRIST_MARKERS = (.+);$',raw,re.M)
    data=json.loads(corpus[1]); index=json.loads(markers[1])
    changed=0
    for book,ch,start,end in SPEECH_BLOCKS:
        for vs in range(start,end+1):
            key=f"{book}|{ch}|{vs}"
            # Only extend existing Jesus attribution in reviewed continuous discourse.
            assert key in index,key
            words=data[book][str(ch)][str(vs)]
            if index[key]!=[[0,len(words)]]:
                index[key]=[[0,len(words)]];changed+=1
    assert changed==121,changed
    raw=raw[:markers.start(1)]+json.dumps(index,separators=(",",":")).encode()+raw[markers.end(1):]
    return restore_divine_speech(raw,data)

def patch_precision(raw):
    js=(Path(__file__).parent/"precision_audit.js").read_bytes()
    def replace(old,new):
        nonlocal raw
        if raw.count(old)!=1:raise ValueError("Precision anchor changed: "+repr(old))
        raw=raw.replace(old,new,1)
    anchor=b"  window.searchV2 = function (q, mode) {"
    replace(anchor,js+b"\n"+anchor)
    replace(b"    var requestedSpeaker = mode === 'he' ? requestedSpeechSpeaker(q) : null;",
            b"""    var parsed=precisionSubject(q);
    var requestedSpeaker=mode==='he'?(parsed?parsed.speaker:requestedSpeechSpeaker(q)):null;
    var subject=parsed?parsed.subject:q;
    var correction=precisionCorrection(subject,idx);
    if(correction)subject=correction;""")
    replace(b"    var a = removeSpeakerTerms(analyzeQuestion(q), requestedSpeaker);",
            b"""    var a=(parsed||correction)?analyzeQuestion(subject):removeSpeakerTerms(analyzeQuestion(q),requestedSpeaker);
    if(correction)a.atbCorrection=correction;
    var exact=precisionReference(subject,mode,requestedSpeaker);
    if(!exact && subject){precisionMaps();exact=precisionPhrase(subject,mode,requestedSpeaker,idx);}
    if(exact){
      renderResults(q,exact.results,mode,Object.assign(a,{atbGuidance:exact}));
      return exact.results;
    }""")
    replace(b"    var guidance = atbGuidance(q,mode,requestedSpeaker);",
            b"""    var guidance=atbGuidance(correction||(parsed&&mode==='bible')?subject:q,mode,requestedSpeaker);
    if(guidance&&guidance.atbType==='topic'&&ATB_FAMILY_MAP.has(norm(subject))){
      guidance.augment=true;
      guidance.exactFamily=ATB_FAMILY_MAP.get(norm(subject));
    }""")
    replace(b"      results = guidance.results.concat(results).filter(function(v){",
            b"""      if(guidance.exactFamily)results=results.filter(function(v){
        var words=new Set(norm(v.text).split(' '));
        return guidance.exactFamily.some(function(x){return words.has(x);});
      });
      results = guidance.results.concat(results).filter(function(v){""")
    # Already parsed subject, so do not remove a speaker name when it is also the topic.
    replace(b"var sayAbout = /\\bsay(s|d)?\\s+about\\b/.test(norm(q));",
            b"var sayAbout = !parsed && /\\bsay(s|d)?\\s+about\\b/.test(norm(q));")
    replace(b"    var pw = phraseWords(q);",b"    var pw = phraseWords(subject);")
    replace(b"    if (mode === 'he' && requestedSpeaker && !a.tokens.length) {",
            b"    if (mode === 'he' && requestedSpeaker && !a.tokens.length && (!parsed || !parsed.subject)) {")
    # Keep both sides of a true inflection but prohibit unrelated common prefixes.
    old=b"if (w.length >= 4 && (w.startsWith(needle) || needle.startsWith(w))) return true;"
    replace(old,b"""if(w.length>=4){
        var short=w.length<needle.length?w:needle,long=w.length<needle.length?needle:w;
        if(long.startsWith(short)&&/^(?:s|es|ed|ing|eth|est|er|ers|ly|ness|ful|fully|ment|ments|less|ous|d|r)$/.test(long.slice(short.length)))return true;
      }""")
    # The arbitrary five-letter stem test was responsible for false names and unrelated concepts.
    replace(b"        if (m >= 5) return true;",b"        /* Shared letters alone do not establish a word family. */")
    anchor=b"   if(g.atbType==='reference'){"
    # The production render function uses this block; the corpus-only test harness does not.
    if anchor in raw:
        replace(b"function renderOverview(q,results,mode,analysis){",b"""function renderOverview(q,results,mode,analysis){
 if(analysis&&analysis.atbCorrection)return 'Showing Scripture related to '+analysis.atbCorrection+'. Check the spelling if you meant a different topic.';""")
        replace(anchor,b"""   if(g.atbType==='phrase')return g.known?'Exact phrase found in Scripture. Read the surrounding passage for context.':'That exact phrase was not found. Try fewer words or remove the quotation marks for a related Scripture search.';
"""+anchor)
    return raw
,raw,re.M)
    entries=json.loads(marker[1])
    existing={(e[0],int(e[1]),int(e[2]),e[3]) for e in entries}
    new={}
    def add(book,ch,vs,words):
        key=(book,ch,vs,"God")
        if key in existing:return
        verse=data[book][str(ch)][str(vs)]
        parts=new.setdefault(key,[])
        previous_end=0 if not parts else verse.index(parts[-1])+len(parts[-1])
        assert words and verse.find(words,previous_end)>=0,(key,words)
        parts.append(words)
    for book,ch,verses,context in DIVINE_BLOCKS:
        for vs in verses:add(book,ch,vs,data[book][str(ch)][str(vs)])
    for book,ch,vs,words in DIVINE_PARTS:add(book,ch,vs,words)
    for key,parts in new.items():
        for part in parts:entries.append([*key,part])
    assert len(new)==36,len(new)
    return raw[:marker.start(1)]+json.dumps(entries,ensure_ascii=False,separators=(",",":")).encode()+raw[marker.end(1):]

def restore_continuous_speech(raw):
    corpus=re.search(rb'^const FULL_KJV_DATA = (.+);$',raw,re.M)
    markers=re.search(rb'^const CHRIST_MARKERS = (.+);$',raw,re.M)
    data=json.loads(corpus[1]); index=json.loads(markers[1])
    changed=0
    for book,ch,start,end in SPEECH_BLOCKS:
        for vs in range(start,end+1):
            key=f"{book}|{ch}|{vs}"
            # Only extend existing Jesus attribution in reviewed continuous discourse.
            assert key in index,key
            words=data[book][str(ch)][str(vs)]
            if index[key]!=[[0,len(words)]]:
                index[key]=[[0,len(words)]];changed+=1
    assert changed==121,changed
    return raw[:markers.start(1)]+json.dumps(index,separators=(",",":")).encode()+raw[markers.end(1):]

def patch_precision(raw):
    js=(Path(__file__).parent/"precision_audit.js").read_bytes()
    def replace(old,new):
        nonlocal raw
        if raw.count(old)!=1:raise ValueError("Precision anchor changed: "+repr(old))
        raw=raw.replace(old,new,1)
    anchor=b"  window.searchV2 = function (q, mode) {"
    replace(anchor,js+b"\n"+anchor)
    replace(b"    var requestedSpeaker = mode === 'he' ? requestedSpeechSpeaker(q) : null;",
            b"""    var parsed=precisionSubject(q);
    var requestedSpeaker=mode==='he'?(parsed?parsed.speaker:requestedSpeechSpeaker(q)):null;
    var subject=parsed?parsed.subject:q;""")
    replace(b"    var a = removeSpeakerTerms(analyzeQuestion(q), requestedSpeaker);",
            b"""    var a=parsed?analyzeQuestion(subject):removeSpeakerTerms(analyzeQuestion(q),requestedSpeaker);
    var exact=precisionReference(subject,mode,requestedSpeaker);
    if(!exact && subject){precisionMaps();exact=precisionPhrase(subject,mode,requestedSpeaker,idx);}
    if(exact){
      renderResults(q,exact.results,mode,Object.assign(a,{atbGuidance:exact}));
      return exact.results;
    }""")
    # Already parsed subject, so do not remove a speaker name when it is also the topic.
    replace(b"var sayAbout = /\\bsay(s|d)?\\s+about\\b/.test(norm(q));",
            b"var sayAbout = !parsed && /\\bsay(s|d)?\\s+about\\b/.test(norm(q));")
    replace(b"    var pw = phraseWords(q);",b"    var pw = phraseWords(subject);")
    replace(b"    if (mode === 'he' && requestedSpeaker && !a.tokens.length) {",
            b"    if (mode === 'he' && requestedSpeaker && !a.tokens.length && (!parsed || !parsed.subject)) {")
    # Keep both sides of a true inflection but prohibit unrelated common prefixes.
    old=b"if (w.length >= 4 && (w.startsWith(needle) || needle.startsWith(w))) return true;"
    replace(old,b"""if(w.length>=4){
        var short=w.length<needle.length?w:needle,long=w.length<needle.length?needle:w;
        if(long.startsWith(short)&&/^(?:s|es|ed|ing|eth|est|er|ers|ly|ness|ful|fully|ment|ments|less|ous|d|r)$/.test(long.slice(short.length)))return true;
      }""")
    # The arbitrary five-letter stem test was responsible for false names and unrelated concepts.
    replace(b"        if (m >= 5) return true;",b"        /* Shared letters alone do not establish a word family. */")
    anchor=b"   if(g.atbType==='reference'){"
    # The production render function uses this block; the corpus-only test harness does not.
    if anchor in raw:
        replace(anchor,b"""   if(g.atbType==='phrase')return g.known?'Exact phrase found in Scripture. Read the surrounding passage for context.':'That exact phrase was not found. Try fewer words or remove the quotation marks for a related Scripture search.';
"""+anchor)
    return raw
