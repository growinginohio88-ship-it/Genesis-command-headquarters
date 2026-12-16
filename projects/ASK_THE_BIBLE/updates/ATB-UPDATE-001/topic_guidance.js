  // ATB: curated topical paths. All results are original KJV corpus rows.
  var ATB_TOPICS = [
    ['self-worth', /\b(?:worthless|useless|not good enough|no one cares|nobody cares|feel unwanted)\b/, ['Psalms 139:14','Isaiah 43:4','Matthew 10:31','Romans 8:39'], ['Matthew 10:31','Luke 12:7','Isaiah 43:4']],
    ['work loss', /\b(?:lost my job|lost our job|laid off|unemployed|unemployment|out of work)\b/, ['Matthew 6:33','Philippians 4:19','Psalms 37:25','Proverbs 3:5'], ['Matthew 6:33','Matthew 6:31','Matthew 6:34']],
    ['grief and loss', /^(?:grief|grieving|bereavement)$|\b(?:miss my (?:mother|father|mom|dad|wife|husband|child|son|daughter)|lost a loved one|death of (?:a loved one|my (?:mother|father|child|wife|husband))|someone i love died)\b/, ['Psalms 34:18','Matthew 5:4','2 Corinthians 1:3','Revelation 21:4','John 11:25'], ['Matthew 5:4','John 11:25','John 14:1']],
    ['mistreatment', /\b(?:bullying|bullied|picked on|being mocked|being mistreated)\b/, ['Matthew 5:44','Romans 12:17','Psalms 56:3','Romans 12:21','1 Peter 3:9'], ['Matthew 5:44','Luke 6:28','Matthew 5:11']],
    ['betrayal', /^(?:betrayal|betrayed)$|\b(?:friend betrayed me|someone betrayed me|been betrayed)\b/, ['Psalms 55:12','Psalms 55:22','Romans 12:19','Matthew 5:44'], ['Matthew 5:44','Luke 6:28','John 13:21']],
    ['self-forgiveness', /\b(?:forgive myself|forgiving myself|cannot forgive myself|feel guilty about my past)\b/, ['1 John 1:9','Romans 8:1','Psalms 103:12','Philippians 3:13'], ['Luke 7:48','John 8:11','Luke 15:7']],
    ['discouragement', /\b(?:giving up|give up|cannot go on|feel defeated|feel like a failure|discouraged|discouragement)\b/, ['Galatians 6:9','Isaiah 41:10','Psalms 42:11','2 Corinthians 4:16'], ['Isaiah 41:10','Matthew 11:28','John 16:33']],
    ['worry about the future', /\b(?:worried about tomorrow|worry about tomorrow|fear of the future|worried about the future|panic attack|panic attacks|anxiety attack)\b/, ['Matthew 6:34','Philippians 4:6','1 Peter 5:7','Isaiah 41:10'], ['Matthew 6:34','John 14:27','Isaiah 41:10']],
    ['parenting', /\b(?:better (?:father|mother|parent|dad|mom)|raising children|how to raise (?:my |our )?children|parenting)\b/, ['Ephesians 6:4','Proverbs 22:6','Deuteronomy 6:7','Colossians 3:21'], ['Matthew 19:14','Matthew 7:11','Mark 10:14']],
    ['loneliness', /\b(?:no friends|feel alone|feeling alone|all alone|nobody understands|no one understands)\b/, ['Hebrews 13:5','Psalms 25:16','Psalms 27:10','John 14:18'], ['John 14:18','John 16:32','Matthew 28:20']],
    ['closeness to God', /\b(?:far from god|distant from god|god feels far away|feel abandoned by god|god has forgotten me)\b/, ['James 4:8','Psalms 34:18','Romans 8:38','Isaiah 49:15'], ['Isaiah 49:15','John 14:18','Jeremiah 29:13']],
    ['broken heart', /\b(?:broken heart|heartbroken|heartbreak|brokenhearted)\b/, ['Psalms 34:18','Psalms 147:3','Matthew 11:28','2 Corinthians 1:4'], ['Matthew 11:28','John 14:27','Luke 4:18']],
    ['guidance', /^(?:guidance|direction)$|\b(?:need guidance|need direction|guide me|what should i do with my life|making a difficult decision)\b/, ['Proverbs 3:5','Proverbs 3:6','James 1:5','Psalms 119:105','Psalms 32:8'], ['Psalms 32:8','John 8:12','Matthew 7:7']],
    ['waiting', /\b(?:waiting on god|waiting for god|god is taking too long|god has not answered)\b/, ['Psalms 27:14','Isaiah 40:31','Lamentations 3:25','Psalms 37:7'], ['Luke 18:1','Matthew 7:7','Habakkuk 2:3']],
    ['sleep', /\b(?:cannot sleep|cant sleep|trouble sleeping|insomnia|sleepless nights)\b/, ['Psalms 4:8','Proverbs 3:24','Psalms 127:2','Matthew 11:28'], ['Matthew 11:28','John 14:27','Matthew 6:34']],
    ['obedience', /^(?:obey|obedient|obedience|obeying)(?: god| the lord| jesus)?$/, ['John 14:15','James 1:22','1 Samuel 15:22','Deuteronomy 11:1'], ['John 14:15','Luke 11:28','John 15:10','Genesis 26:5']],
    ['temptation', /\b(?:struggling with temptation|resist temptation|keep sinning|break a bad habit)\b/, ['1 Corinthians 10:13','James 4:7','Psalms 119:11','Galatians 5:16'], ['Matthew 26:41','John 8:36','Matthew 4:4']],
    ['courage', /\b(?:need courage|afraid to stand up|afraid to speak|afraid to try|fear of failure)\b/, ['Joshua 1:9','Isaiah 41:10','2 Timothy 1:7','Psalms 56:3'], ['Joshua 1:9','Isaiah 41:10','Matthew 10:31']],
    ['purpose', /\b(?:purpose in life|why am i here|meaning of life|life has no meaning|what is my purpose)\b/, ['Ephesians 2:10','Ecclesiastes 12:13','Matthew 22:37','Micah 6:8'], ['Matthew 22:37','Matthew 22:39','John 15:16']],
    ['patience', /\b(?:losing my patience|need patience|how to be patient|impatient)\b/, ['James 1:4','Galatians 5:22','Romans 12:12','Proverbs 14:29'], ['Luke 21:19','Luke 8:15','Matthew 18:22']],
    ['conflict', /\b(?:arguing with my|family conflict|family arguments|fighting with my|make peace with)\b/, ['Romans 12:18','Proverbs 15:1','Ephesians 4:32','Matthew 5:9'], ['Matthew 5:9','Matthew 5:23','Matthew 18:15']],
    ['money worries', /\b(?:cannot pay (?:my |our )?bills|cant pay (?:my |our )?bills|financial worries|financial hardship|money problems)\b/, ['Matthew 6:31','Philippians 4:19','Psalms 37:25','Proverbs 21:5'], ['Matthew 6:31','Matthew 6:33','Matthew 6:34']],
    ['shame', /\b(?:ashamed of myself|ashamed of my past|god cannot forgive me|god wont forgive me)\b/, ['1 John 1:9','Romans 8:1','Psalms 103:12','Isaiah 1:18'], ['Luke 7:48','John 6:37','Isaiah 1:18']],
    ['strength', /\b(?:need strength|too tired to keep going|emotionally exhausted|burnout|burned out)\b/, ['Isaiah 40:31','Matthew 11:28','2 Corinthians 12:9','Philippians 4:13'], ['Matthew 11:28','2 Corinthians 12:9','Isaiah 41:10']]
  ];
  var atbGuideDb, atbGuideRows, atbGuideSpeech;
  function atbRefKey(r){return norm(r).replace(/^psalm /,'psalms ');}
  function atbGuidance(q, mode, speaker) {
    var subject=norm(q);
    if (speaker) subject=subject.replace(/^.*?\b(?:say|says|said|speak|spoke|teach|taught|tell|told|command|commanded)\b\s*(?:about|on|regarding)?\s*/, '');
    else subject=subject.replace(/^what (?:does|did|do) (?:the )?bible (?:say|says|teach) (?:about|on)\s+/, '');
    var reference=q.trim().match(/^([1-3]?\s*[a-z][a-z\s]+?)\s+(\d+)\s*:\s*(\d+)$/i);
    var selected=ATB_TOPICS.filter(function(t){return t[1].test(subject);});
    if (!reference && selected.length!==1) return null;
    if(atbGuideDb!==db){
      atbGuideDb=db;atbGuideRows=new Map();atbGuideSpeech=null;
      for(var v of db)atbGuideRows.set(atbRefKey(ref(v)),[v]);
    }
    if(mode==='he'&&!atbGuideSpeech){
      atbGuideSpeech=new Map();
      for(var v of hePoolAll()){
        var k=atbRefKey(ref(v));if(!atbGuideSpeech.has(k))atbGuideSpeech.set(k,[]);
        atbGuideSpeech.get(k).push(v);
      }
    }
    function lookup(r){
      return ((mode==='he'?atbGuideSpeech:atbGuideRows).get(atbRefKey(r))||[])
        .filter(function(v){return mode!=='he'||!speaker||v.speaker===speaker;});
    }
    if(reference){
      var canonical=reference[1].trim()+' '+Number(reference[2])+':'+Number(reference[3]);
      return {results:lookup(canonical),atbType:'reference',topic:canonical,known:atbGuideRows.has(atbRefKey(canonical))};
    }
    var topic=selected[0],matches=[];
    for(var r of (mode==='he'?topic[3]:topic[2]))matches.push.apply(matches,lookup(r));
    if(!matches.length)return null;
    return {results:matches,atbType:'topic',topic:topic[0],augment:topic[0]==='obedience'};
  }
