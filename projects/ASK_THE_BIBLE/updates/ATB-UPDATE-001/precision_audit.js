  // Deep audit: exact passages, carefully bounded morphology, and modern questions.
  var ATB_MORE_FAMILIES = [
    ['righteous','righteousness','righteously'],['kindness','kindnesses','kindly'],
    ['patient','patience','patiently'],['joy','joyful','joyfully','joyous'],
    ['grace','gracious','graciously'],['mercy','mercies','merciful','mercifully'],
    ['child','children'],['wife','wives'],['husband','husbands'],
    ['woman','women'],['man','men'],['teach','teaches','teacheth','teachest','teaching','teacher','teachers','taught'],
    ['seek','seeks','seeketh','seekest','seeking','sought'],
    ['speak','speaks','speaketh','speakest','speaking','spake','spoke','spoken'],
    ['baptism','baptisms','baptize','baptizes','baptized','baptizeth','baptizing','baptist'],
    ['strength','strengths','strengthen','strengthened','strengtheneth','strengthening','strong'],
    ['worship','worships','worshipped','worshippedst','worshippeth','worshipping','worshipper','worshippers'],
    ['peace','peaceful','peaceably','peaceable'],
    ['faith','faithful','faithfully','faithfulness']
  ];
  ATB_MORE_FAMILIES.forEach(function(group){group.forEach(function(word){ATB_FAMILY_MAP.set(word,group);});});
  // "Kind" also means a type or species; never use it as a bare synonym for kindness.
  QUESTION_SYNONYMS.kindness=['kindly','compassion','tenderhearted'];
  QUESTION_SYNONYMS.heart=['heart','mind'];
  // Job the person is not a modern employment query; modern employment remains separately indexed.
  for(var it of BIBLE_INTENTS){
    if(it.id==='job')it.re=/\b(?:who (?:is|was) job|book of job|job in the bible|story of job|why.*righteous.*suffer|why.*good.*people.*suffer)\b/;
    if(it.id==='money')it.re=/\b(?:money|wealth|rich\w*|poor|debt|work|employment|success|greed|broke|bankrupt|lost (?:my|our|a) job|find (?:a|my|new) job)\b/;
  }
  ATB_TOPICS.push(
    ['kindness',/^(?:kindness|being kind|how to be kind)$/,['Ephesians 4:32','Colossians 3:12','Proverbs 19:17','2 Peter 1:7'],['Luke 6:35','Matthew 7:12','Luke 10:37']],
    ['righteousness',/^(?:righteousness|righteous|how to be righteous)$/,['Matthew 5:6','Romans 3:22','2 Timothy 2:22','Psalms 37:6'],['Matthew 5:6','Matthew 6:33','Matthew 5:20']],
    ['patient endurance',/^(?:patience|patient|patiently)$/,['James 1:4','Romans 12:12','Hebrews 10:36'],['Luke 21:19','Luke 8:15','Revelation 2:2']],
    ['joy',/^(?:joyful|joyfulness|how to find joy)$/,['Psalms 16:11','John 16:24','Romans 15:13'],['John 16:24','John 15:11','John 16:22']],
    ['grace',/^(?:(?:what is (?:the )?)?meaning of grace|what (?:is|does) grace(?: mean)?|gracious|grace)$/,['Ephesians 2:8','Titus 2:11','2 Corinthians 12:9'],['2 Corinthians 12:9','Revelation 22:21']],
    ['Job the man',/^(?:who (?:is|was) job|book of job|story of job|job in the bible)$/,['Job 1:1','Job 1:8','Job 42:10','James 5:11'],['Job 1:8','Job 2:3','Job 38:4']],
    ['Moses',/^(?:who (?:is|was) moses|story of moses)$/,['Exodus 3:10','Exodus 2:10','Deuteronomy 34:10','Hebrews 11:24'],['Exodus 3:10','Exodus 3:6']],
    ['marriage and care',/\b(?:good husband|better husband|how to love my wife)\b/,['Ephesians 5:25','Colossians 3:19','1 Peter 3:7'],['Matthew 19:6','Matthew 7:12']],
    ['worry for children',/\b(?:worried about (?:my|our) (?:children|kids)|worry about (?:my|our) (?:children|kids))\b/,['1 Peter 5:7','Philippians 4:6','Psalms 127:3'],['Matthew 19:14','Matthew 6:34','Matthew 11:28']],
    ['feeling overwhelmed',/\b(?:feel overwhelmed|feeling overwhelmed|too much to handle|overwhelmed by life)\b/,['Psalms 61:2','Matthew 11:28','1 Peter 5:7'],['Matthew 11:28','John 14:27','John 16:33']],
    ['loving enemies',/^(?:love your enemies|loving enemies|forgiving enemies|love my enemies)$/,['Matthew 5:44','Luke 6:27','Romans 12:20'],['Matthew 5:44','Luke 6:27','Luke 6:35']],
    ['faith and works',/^(?:faith without works|faith and works)$/,['James 2:17','James 2:26','James 2:18','Ephesians 2:10'],['Matthew 7:21','Matthew 7:24','John 14:15']],
    ['sadness',/^(?:i am sad|im sad|feel sad|feeling sad|sadness)$/,['Psalms 34:18','Psalms 42:11','Matthew 5:4'],['Matthew 5:4','John 14:27','John 16:22']],
    ['honesty',/^(?:how to stop lying|stop lying|how to tell the truth)$/,['Ephesians 4:25','Colossians 3:9','Proverbs 12:22'],['Matthew 5:37','John 8:32']],
    ['mercy',/^(?:mercy|merciful)$/,['Matthew 5:7','Psalms 103:8','Micah 6:8'],['Matthew 5:7','Luke 6:36','Isaiah 54:8']],
    ['hope',/^hope$/,['Romans 15:13','Jeremiah 29:11','Psalms 42:11'],['Jeremiah 29:11','John 14:1','Isaiah 41:10']],
    ['trust in God',/^(?:how to trust god|trust in god|learning to trust god)$/,['Proverbs 3:5','Psalms 56:3','Psalms 37:5'],['John 14:1','Matthew 6:33','Matthew 6:34']]
  );
  // Reference aliases are explicit, not fuzzy guesses. Support familiar short
  // names, numbered books, chapters and inclusive ranges within a chapter.
  var ATB_BOOK_ALIASES = [
    ['Genesis','gen','ge','gn'],['Exodus','ex','exo'],['Leviticus','lev','lv'],['Numbers','num','nm'],['Deuteronomy','deut','dt'],
    ['Joshua','josh','jos'],['Judges','judg','jdg'],['Ruth','ru'],['1 Samuel','1 sam','1 sa','1sam','i samuel'],['2 Samuel','2 sam','2 sa','2sam','ii samuel'],
    ['1 Kings','1 kgs','1 ki','1kings'],['2 Kings','2 kgs','2 ki','2kings'],['1 Chronicles','1 chr','1 chron','1chr'],['2 Chronicles','2 chr','2 chron','2chr'],
    ['Ezra','ezr'],['Nehemiah','neh'],['Esther','est'],['Job'],['Psalms','psalm','ps','psa','pss'],['Proverbs','prov','pr'],['Ecclesiastes','eccl','ecc'],
    ['Song of Solomon','song','song of songs','sos','canticles'],['Isaiah','isa','is'],['Jeremiah','jer'],['Lamentations','lam'],['Ezekiel','ezek','ezk'],
    ['Daniel','dan'],['Hosea','hos'],['Joel','jl'],['Amos','am'],['Obadiah','obad'],['Jonah','jon'],['Micah','mic'],['Nahum','nah'],['Habakkuk','hab'],
    ['Zephaniah','zeph'],['Haggai','hag'],['Zechariah','zech'],['Malachi','mal'],['Matthew','matt','mt'],['Mark','mk','mrk'],['Luke','lk','luk'],['John','jn','jhn'],
    ['Acts','ac'],['Romans','rom','ro'],['1 Corinthians','1 cor','1cor','i corinthians'],['2 Corinthians','2 cor','2cor','ii corinthians'],
    ['Galatians','gal'],['Ephesians','eph'],['Philippians','phil','php'],['Colossians','col'],['1 Thessalonians','1 thess','1thess','1 thes'],['2 Thessalonians','2 thess','2thess','2 thes'],
    ['1 Timothy','1 tim','1tim'],['2 Timothy','2 tim','2tim'],['Titus','tit'],['Philemon','phlm','phm'],['Hebrews','heb'],['James','jas','jam'],
    ['1 Peter','1 pet','1pet','1 pt'],['2 Peter','2 pet','2pet','2 pt'],['1 John','1 jn','1jn','1john'],['2 John','2 jn','2jn','2john'],['3 John','3 jn','3jn','3john'],['Jude','jud'],['Revelation','rev','revelations','apocalypse']
  ];
  var ATB_BOOK_MAP=new Map();
  ATB_BOOK_ALIASES.forEach(function(g){g.forEach(function(b){ATB_BOOK_MAP.set(norm(b).replace(/\s/g,''),g[0]);});});
  var atbPrecisionDb,atbPrecisionRows,atbPrecisionSpeech;
  function precisionMaps(){
    if(atbPrecisionDb===db)return;
    atbPrecisionDb=db;atbPrecisionRows=new Map();atbPrecisionSpeech=null;
    for(var v of db)atbPrecisionRows.set(atbRefKey(ref(v)),v);
  }
  function precisionSpeech(){
    if(!atbPrecisionSpeech){
      atbPrecisionSpeech=new Map();
      for(var v of hePoolAll()){
        var k=atbRefKey(ref(v)),a=atbPrecisionSpeech.get(k)||[];a.push(v);atbPrecisionSpeech.set(k,a);
      }
    }
    return atbPrecisionSpeech;
  }
  function precisionSubject(q){
    var n=norm(q);
    var m=n.match(/^(?:(?:what|which)\s+(?:did|does|do)\s+)?(jesus christ|jesus|christ|the holy spirit|holy spirit|the holy ghost|holy ghost|the angel of the lord|angel of the lord|the lord god|lord god|the lord|god|jehovah|the bible|bible|scripture)\s+(?:say|says|said|speak|spoke|teach|taught|tell|told|command|commanded)(?:\s+(.*))?$/);
    if(!m)return null;
    var name=m[1],speaker=/bible|scripture/.test(name)?null:/holy/.test(name)?'Holy Spirit':/angel/.test(name)?'Angel of the LORD':/jesus|christ/.test(name)?'Jesus':'God';
    var rest=(m[2]||'').replace(/^(?:us\s+|me\s+)?(?:about|on|regarding|concerning)\s+/,'');
    return {speaker:speaker,subject:rest};
  }
  function precisionReference(q,mode,speaker){
    var raw=q.trim().replace(/[–—]/g,'-').replace(/\./g,'');
    var m=raw.match(/^((?:[1-3]\s*|i{1,3}\s+)?[a-z][a-z\s]*?)\s*(\d+)(?:\s*:\s*(\d+)(?:\s*-\s*(\d+))?)?$/i);
    if(!m)return null;
    var book=ATB_BOOK_MAP.get(norm(m[1]).replace(/\s/g,''));
    // Unknown colon-shaped references should not be treated as topical words.
    if(!book&&!m[3])return null;
    var ch=Number(m[2]),first=m[3]?Number(m[3]):1,last=m[4]?Number(m[4]):m[3]?first:176;
    precisionMaps();
    var rows=[];
    if(book&&ch>0&&first>0&&last>=first&&last-first<=175){
      for(var v=first;v<=last;v++){
        var row=atbPrecisionRows.get(atbRefKey(book+' '+ch+':'+v));
        if(!row){if(m[3]){rows=[];break;}else break;}
        rows.push(row);
      }
    }
    var results=mode==='he'?rows.flatMap(function(v){return (precisionSpeech().get(atbRefKey(ref(v)))||[]).filter(function(x){return !speaker||x.speaker===speaker;});}):rows;
    return {results:results,atbType:'reference',topic:book?book+' '+ch+(m[3]?':'+first+(m[4]?'-'+last:''):''):q,known:rows.length>0};
  }
  function precisionPhrase(q,mode,speaker,idx){
    var quoted=/^["“].+["”]$/.test(q.trim()),n=norm(q),words=n.split(' ');
    if(!quoted&&(words.length<2||/^(?:what|why|who|where|when|how|can|could|should|does|did|do|is|are)\b/.test(n)))return null;
    if(!n||words.length>60)return null;
    var meaningful=words.filter(function(w){return !PHRASE_DROP.has(w)&&!FRAMING.has(w)&&w.length>2;}).length;
    if(!quoted&&!meaningful)return null;
    var rare=words.reduce(function(best,w){return (idx.postings.get(w)||[]).length<(idx.postings.get(best)||[]).length?w:best;},words[0]);
    var candidates=idx.postings.get(rare)||[], needle=' '+n+' ', results=[], bibleExact=false;
    for(var i of candidates){
      var v=db[i],full=norm(v.text),pool=mode==='he'?(precisionSpeech().get(atbRefKey(ref(v)))||[]):[v];
      if((' '+full+' ').includes(needle)&&(quoted||full===n))bibleExact=true;
      for(var x of pool){
        if(speaker&&x.speaker!==speaker)continue;
        if((' '+norm(x.text)+' ').includes(needle)&&(quoted||meaningful>=2||norm(x.text)===n))results.push(x);
      }
    }
    if(!results.length){
      if(mode==='he'&&bibleExact)return {results:[],atbType:'phrase',topic:n,known:false,bibleOnly:true};
      return quoted?{results:[],atbType:'phrase',topic:n,known:false}:null;
    }
    // Exact full-verse quotes before longer containing verses.
    results.sort(function(a,b){return Number(norm(b.text)===n)-Number(norm(a.text)===n);});
    return {results:results,atbType:'phrase',topic:n,known:true};
  }

  // Conservative correction for common topic words. No guessing of names,
  // references or valid KJV words; no automatic correction of entire sentences.
  var ATB_SPELL_WORDS=('obedience obedient obey forgiveness forgive believe belief repentance salvation prayer anxiety loneliness righteousness kindness mercy grace patience suffering healing courage wisdom jealousy marriage humility redemption temptation faithfulness addiction depression discouragement gratitude gratitude resurrection judgment strength').split(' ');
  function precisionOneEdit(a,b){
    if(a===b||Math.abs(a.length-b.length)>1)return false;
    if(a.length===b.length){
      var diff=[];for(var i=0;i<a.length;i++)if(a[i]!==b[i])diff.push(i);
      return diff.length===1||(diff.length===2&&diff[1]===diff[0]+1&&a[diff[0]]===b[diff[1]]&&a[diff[1]]===b[diff[0]]);
    }
    if(a.length>b.length){var tmp=a;a=b;b=tmp;}
    var i=0;while(i<a.length&&a[i]===b[i])i++;
    return a.slice(i)===b.slice(i+1);
  }
  function precisionCorrection(q,idx){
    var word=norm(q);
    if(!/^[a-z]{5,24}$/.test(word)||/^["“]/.test(q.trim())||idx.postings.has(word)||ATB_SPELL_WORDS.includes(word)||QUESTION_SYNONYMS[word]||EXTRA_SYNONYMS[word])return null;
    var matches=[...new Set(ATB_SPELL_WORDS.filter(function(x){return precisionOneEdit(word,x);}))];
    return matches.length===1?matches[0]:null;
  }
