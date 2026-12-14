/* Harvest Ready — scoring and photo analysis (pure functions, no DOM).
   Loaded by index.html as window.HRScore; also loadable in Node for tests
   (tests/harvest_ready_scoring.test.mjs) and the photo evaluation harness. */
(function(root){
"use strict";
function clamp(x,lo,hi){return Math.max(lo,Math.min(hi,x))}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var LOUPE_LABEL={unknown:"not checked",clear:"mostly clear",cloudy:"mostly cloudy",mix:"cloudy + some amber",amber:"mostly amber"};

function rgbToHsv(r,g,b){
  r/=255;g/=255;b/=255;
  var mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,h=0;
  if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}
  return{h:h,s:mx?d/mx:0,v:mx};
}

/* ---------- focus map ----------
   Laplacian variance per tile (TxT grid). Phone close-ups usually have a thin
   plane of focus; only in-focus tiles are read (the 2026 greenhouse study
   filtered blurry patches the same way before classifying trichomes). */
function focusTiles(gray,S,T){
  var ts=Math.floor(S/T),out=[];
  for(var ty=0;ty<T;ty++)for(var tx=0;tx<T;tx++){
    var sum=0,sq=0,n=0;
    for(var y=ty*ts+1;y<(ty+1)*ts-1;y+=2)for(var x=tx*ts+1;x<(tx+1)*ts-1;x+=2){
      var i=y*S+x,l=gray[i-1]+gray[i+1]+gray[i-S]+gray[i+S]-4*gray[i];
      sum+=l;sq+=l*l;n++;
    }
    var m=sum/Math.max(1,n);out.push(sq/Math.max(1,n)-m*m);
  }
  return out;
}
var FOCUS_MIN=60;          /* tile variance that counts as in focus */
function grayOf(data,S){
  var g=new Float32Array(S*S);
  for(var i=0;i<S*S;i++)g[i]=0.299*data[i*4]+0.587*data[i*4+1]+0.114*data[i*4+2];
  return g;
}
/* quick sharpness cue for the live camera: share of centre tiles in focus */
function sharpnessCue(data,S){
  var t=focusTiles(grayOf(data,S),S,4),sharp=t.filter(function(v){return v>=FOCUS_MIN}).length;
  return{share:sharp/t.length,best:Math.max.apply(null,t)};
}

function labelFor(type,rec){
  if(type==="bud"){
    var p=rec.pistilEst;
    return p>=70?"pistils look mostly browned — ripe-leaning":p>=40?"pistils look about half turned — ripening":"pistils look mostly white — young-leaning";
  }
  if(type==="plant"){
    var f=rec.fadeEst;
    return f>=55?"strong fade across the canopy — finishing-leaning":f>=28?"some yellowing/fade showing — late-flower-leaning":"canopy still mostly green — still building-leaning";
  }
  var a=rec.amberRatio;
  return a>=0.5?"amber-leaning colour in the frost — late-leaning (photo colour only)":
    a>=0.18?"some amber-leaning colour — window-leaning (photo colour only)":
    "mostly pale/cloudy colour — not amber-leaning yet (photo colour only)";
}
var UNREADABLE={
  bud:"couldn't read the pistils from this shot — closer, sharper, white light helps",
  plant:"couldn't read canopy fade from this shot",
  trich:"couldn't read trichome colour from this shot — magnification and white light help; a loupe decides"
};

/* ---------- one photo ----------
   data: RGBA of an SxS centre-crop square. Returns the reading without a thumbnail. */
function analysePixels(data,S,type){
  var gray=grayOf(data,S),T=6,ts=Math.floor(S/T);
  var tiles=focusTiles(gray,S,T),sharpTiles=tiles.map(function(v){return v>=FOCUS_MIN});
  var nSharp=sharpTiles.filter(Boolean).length,focusShare=nSharp/tiles.length;
  var useTile=nSharp>=2?sharpTiles:tiles.map(function(){return true});
  var n=0,orange=0,green=0,fade=0,white=0,dark=0,bright=0,sumR=0,sumB=0;
  for(var yy=0;yy<S;yy+=3)for(var xx=0;xx<S;xx+=3){
    var tIdx=Math.min(T-1,Math.floor(yy/ts))*T+Math.min(T-1,Math.floor(xx/ts));
    if(!useTile[tIdx])continue;
    var j=(yy*S+xx)*4,p=rgbToHsv(data[j],data[j+1],data[j+2]);
    n++;bright+=p.v;sumR+=data[j];sumB+=data[j+2];
    if(p.v<0.10&&p.s<0.5){dark++;continue}
    if(p.h>=10&&p.h<=44&&p.s>0.26&&p.v>0.13)orange++;
    else if(p.h>44&&p.h<=62&&p.s>0.28)fade++;
    else if(p.h>62&&p.h<=168&&p.s>0.16)green++;
    else if(p.s<0.24&&p.v>0.58)white++;
  }
  var counted=orange+green+fade+white;
  var countedShare=n?counted/n:0,coverage=n?1-dark/n:0,meanBright=n?bright/n:0;
  var meanR=n?sumR/n:0,meanB=n?sumB/n:0;
  var warmCast=meanB>0&&meanR/meanB>1.45&&meanBright>0.25;
  var quality="good",qReasons=[];
  if(meanBright<0.16||coverage<0.45)qReasons.push("too dark");
  if(nSharp===0)qReasons.push("blurry");
  else if(focusShare<0.2)qReasons.push("only a small area in focus");
  if(countedShare<0.35)qReasons.push("mostly background or unrecognised colour");
  else if(countedShare<0.55)qReasons.push("lots of background");
  if(warmCast)qReasons.push("warm colour cast — grow light?");
  if(meanBright>0.92)qReasons.push("overexposed");
  if(countedShare<0.35||coverage<0.45||meanBright<0.16||nSharp===0)quality="poor";
  else if(countedShare<0.55||coverage<0.68||meanBright<0.24||meanBright>0.92||focusShare<0.2||warmCast)quality="fair";

  var rec={quality:quality,cast:warmCast,pistilEst:null,fadeEst:null,trichScore:null,amberRatio:null,identified:"",
    countedShare:countedShare,darkShare:n?dark/n:0,focusShare:focusShare,qReasons:qReasons};
  var readable=quality!=="poor";
  if(type==="bud"){
    var pd=orange+white;
    if(readable&&pd>=n*0.04)rec.pistilEst=Math.round(orange/pd*100);
  }else if(type==="plant"){
    var fd=fade+green+orange;
    if(readable&&fd>=n*0.08)rec.fadeEst=Math.round(clamp((fade+orange*0.4)/fd*100,0,100));
  }else{
    var td=orange+white;
    /* trichome colour is the easiest read to fool (stalks, background, warm
       cast all read "amber"), so it faces the strictest gate in the app */
    var trichReadable=quality==="good"&&countedShare>=0.55&&!warmCast&&(n?dark/n:1)<0.35;
    if(trichReadable&&td>=n*0.04){
      rec.amberRatio=orange/td;
      rec.trichScore=Math.round(clamp(20+rec.amberRatio*75,20,95));
    }
  }
  var has=type==="bud"?rec.pistilEst!==null:type==="plant"?rec.fadeEst!==null:rec.amberRatio!==null;
  rec.identified=has?labelFor(type,rec):UNREADABLE[type];
  return rec;
}

/* ---------- several shots of the same signal ----------
   Median of the readable shots (more samples = steadier read, as in plant-ID
   apps and the 2026 phone-macro study). Wide disagreement lowers quality. */
function median(a){var s=a.slice().sort(function(x,y){return x-y}),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2}
var FIELD={bud:"pistilEst",plant:"fadeEst",trich:"amberRatio"};
function combineShots(type,shots){
  if(!shots||!shots.length)return null;
  var f=FIELD[type],ok=shots.filter(function(s){return s[f]!==null&&s[f]!==undefined});
  var last=shots[shots.length-1];
  var rec={quality:last.quality,cast:last.cast,pistilEst:null,fadeEst:null,trichScore:null,amberRatio:null,
    qReasons:last.qReasons||[],thumb:last.thumb,shots:shots,readableShots:ok.length,spread:0,identified:""};
  if(!ok.length){rec.quality="poor";rec.identified=UNREADABLE[type];return rec}
  var vals=ok.map(function(s){return s[f]}),med=median(vals);
  var spread=Math.max.apply(null,vals)-Math.min.apply(null,vals);
  rec.spread=spread;
  var order={poor:0,fair:1,good:2},best=ok.reduce(function(q,s){return order[s.quality]>order[q]?s.quality:q},"poor");
  rec.quality=best;
  rec.cast=ok.every(function(s){return s.cast});
  var limit=type==="trich"?0.3:30;
  if(ok.length>=2&&spread>limit){rec.quality="fair";rec.disagree=true}
  rec[f]=type==="trich"?med:Math.round(med);
  if(type==="trich")rec.trichScore=Math.round(clamp(20+med*75,20,95));
  rec.identified=labelFor(type,rec)+(ok.length>=2?(rec.disagree?" · your "+ok.length+" shots disagree":" · "+ok.length+" shots agree"):"");
  return rec;
}

/* ---------- scoring with guardrails ----------
   Philosophy enforced in code:
   - Clear loupe = not yet, always.
   - Cloudy+amber / amber loupe = window (or past), unless wildly discordant
     with week+pistils, which surfaces a conflict instead of an average.
   - No trichome evidence (loupe or readable trichome photo) = verdict caps
     at "May be ready — recheck trichomes". Never "in window", never "past peak".
   - A trichome photo that reads pale/cloudy can't produce "in window" either.
   - "Past peak" requires a mostly-amber loupe read.
   - Photo colour can support, never overrule, the loupe or the grower. */
function bandOf(score){return score<35?"early":score<58?"turning":score<86?"ripe":"late"}
function computeFrom(inp){
  var week=inp.week,pistilUser=inp.pistilVal,loupe=inp.loupe,photos=inp.photos||{};
  var bud=photos.bud,plant=photos.plant,trich=photos.trich;
  var reasons=[],warnings=[];

  /* pistils: grower answer, bud photo only nudges, disagreement surfaced */
  var pistil=pistilUser,pistilPhotoUsed=false;
  if(bud&&bud.pistilEst!==null&&bud.pistilEst!==undefined){
    if(Math.abs(bud.pistilEst-pistilUser)>40){
      warnings.push("Bud photo reads very differently from your pistil answer — lighting can do that, so we trusted your eyes. A white-light retake would settle it.");
    }else{
      var w=bud.quality==="good"?0.35:0.2;
      pistil=Math.round(pistilUser*(1-w)+bud.pistilEst*w);pistilPhotoUsed=true;
    }
  }
  var weekScore=clamp(((week-5.5)/6)*100,4,100);
  var fadeScore=(plant&&plant.fadeEst!==null&&plant.fadeEst!==undefined)?clamp(Math.round(plant.fadeEst*1.25),5,92):null;
  var trichPhotoScore=(trich&&trich.trichScore!==null&&trich.trichScore!==undefined)?trich.trichScore:null;
  var loupeKnown=loupe&&loupe!=="unknown";
  /* "photo" = the grower read their own zoomed trichome photo instead of a loupe */
  var bySelf=loupeKnown&&inp.loupeSource==="photo";
  var hasTrichSignal=loupeKnown||trichPhotoScore!==null;

  /* internal index for the meter only — never shown as a number */
  var parts=[{s:pistil,w:0.34},{s:weekScore,w:0.24}];
  if(loupeKnown)parts.push({s:{clear:15,cloudy:58,mix:84,amber:97}[loupe],w:0.42});
  else if(trichPhotoScore!==null)parts.push({s:trichPhotoScore,w:trich.quality==="good"?0.3:0.18});
  if(fadeScore!==null)parts.push({s:fadeScore,w:0.12});
  var tw=0,sum=0;parts.forEach(function(p){tw+=p.w;sum+=p.s*p.w});
  var index=Math.round(sum/tw);

  var discordantEarly=week<=6&&pistil<=50;
  var key,text,advice,conflict=false;
  if(loupe==="clear"){
    key="not";index=Math.min(index,32);
    text="Mostly clear trichomes. Still building.";
    advice="Wait, then recheck trichomes on the buds in 3–4 days. Cloudy is what you're waiting for.";
  }else if((loupe==="mix"||loupe==="amber")&&discordantEarly){
    key="check";conflict=true;
    text="Your loupe says ripe, but the week count and pistils say early — that conflict matters more than any average. A common cause is sampling sugar leaves, which ripen before the buds.";
    advice="Recheck trichomes on several buds (top and lower), not leaves. If buds really are cloudy+amber, you're in the window.";
  }else if(loupe==="amber"&&(pistil>=70||week>=10)){
    key="past";index=Math.max(index,90);
    text="Mostly amber. Past the classic peak — heavier effect.";
    advice="Harvest soon if that heavier effect isn't what you want. Inspect closely for mold first.";
  }else if(loupe==="mix"||loupe==="amber"){
    key="window";index=clamp(Math.max(index,72),72,88);
    text=loupe==="mix"
      ?"Cloudy + some amber. Classic peak."
      :"Mostly amber under the loupe, with pistils/calendar not yet fully spent — the late end of the window.";
    advice="Harvest when you're ready. Check daily.";
  }else if(loupe==="cloudy"&&pistil>=70&&week>=8){
    key="window";index=clamp(Math.max(index,70),70,84);
    text="Mostly cloudy trichomes with well-turned pistils and the week count in range: the early end of the harvest window. A little amber appearing means peak for most growers.";
    advice="You can harvest now for a brighter effect, or check daily for the first amber.";
  }else if(loupe==="cloudy"&&discordantEarly){
    key="close";
    text="Mostly cloudy under the loupe, but the week count and pistils say early. Sugar leaves often cloud up before the buds do.";
    advice="Recheck trichomes on the buds themselves in 2–3 days.";
  }else if(loupe==="cloudy"){
    key="check";
    text="Mostly cloudy is close — the window opens as the first amber appears and pistils finish turning.";
    advice="Check trichomes daily now. Mostly cloudy + some amber is the classic peak.";
  }else if(!hasTrichSignal){
    /* hard cap: no trichome evidence, no harvest verdict */
    if(index<30){key="not";text="Pistils and calendar both say this plant is still building. There's time on the clock.";advice="Wait and recheck in 4–5 days. Start loupe checks as pistils turn."}
    else if(index<50){key="close";text="The finish line is in sight: pistils turning, plant finishing its swell — but the deciding evidence is trichomes, and we don't have it yet.";advice="Recheck in 2–3 days, and start checking trichomes with a loupe."}
    else{key="check";index=Math.min(index,68);text="Everything a phone can see says the window may be opening — but with no loupe check and no readable trichome photo, Harvest Ready keeps this provisional. Trichomes are the deciding vote.";advice="Check trichomes with a loupe today: mostly cloudy with some amber means you're ready."}
  }else{
    /* trichome photo only — can reach a provisional window, never past peak.
       The window needs the photo itself to lean amber; pale frost caps at "may be ready". */
    var trichLeansRipe=trich.amberRatio!==null&&trich.amberRatio>=0.18;
    if(trichLeansRipe&&discordantEarly){
      key="check";conflict=true;index=Math.min(index,68);
      text="The trichome photo reads amber-leaning, but the week count and pistils say early. Phone colour is easy to fool (stalks, sugar leaves, warm light), so this stays provisional.";
      advice="Recheck trichomes on several buds with a loupe before deciding anything.";
    }else if(index<30){key="not";text="Photo colour, pistils, and calendar all lean early. Still building.";advice="Wait and recheck in 4–5 days."}
    else if(index<52){key="close";text="Signals are turning but not ripe yet. Photo colour is a rough estimate — a loupe read would sharpen this a lot.";advice="Recheck in 2–3 days; check trichomes with a loupe if you can."}
    else if(index>=70&&pistil>=50&&trich.quality==="good"&&trichLeansRipe){
      key="window";index=clamp(index,70,86);
      text="Photos and answers suggest ripeness — provisional, because phone colour can't resolve trichome heads. Confirm with a loupe before you cut.";
      advice="Likely in the window. Loupe-confirm today, then harvest when you're ready.";
    }else{
      key="check";index=Math.min(index,68);
      text=trichLeansRipe
        ?"Ripe-leaning signals, but the trichome evidence is a phone-colour estimate, so this stays provisional."
        :"Pistils and calendar lean ripe, but your trichome photo still reads mostly pale/cloudy rather than amber. It may be ready — the trichomes decide.";
      advice="Check trichomes with a loupe today: mostly cloudy with some amber means you're ready.";
    }
  }

  /* confidence from readable evidence, not photo count */
  var confPts=0,confBits=[];
  if(loupeKnown&&bySelf){confPts+=2;confBits.push("your read of your trichome photo")}
  else if(loupeKnown){confPts+=3;confBits.push("your loupe check")}
  else if(trichPhotoScore!==null){confPts+=trich.quality==="good"?2:1;confBits.push("trichome photo colour")}
  if(bud&&bud.pistilEst!==null&&bud.pistilEst!==undefined){confPts+=1;confBits.push("bud photo")}
  if(plant&&plant.fadeEst!==null&&plant.fadeEst!==undefined){confPts+=1;confBits.push("whole-plant photo")}
  var conf=confPts>=5?"Strong":confPts>=3?"Moderate":"Limited";
  var confWhy=confBits.length?"Based on "+confBits.join(", ")+".":"Answers only — no loupe, no readable photos.";
  if(!loupeKnown)confWhy+=" Reading your own zoomed trichome photo (or a loupe) would sharpen this.";

  var signals=[
    {name:"Trichomes",band:loupeKnown?bandOf({clear:15,cloudy:58,mix:84,amber:97}[loupe]):trichPhotoScore!==null?bandOf(trichPhotoScore):"none",
     detail:loupeKnown?(bySelf?"your photo: ":"loupe: ")+LOUPE_LABEL[loupe]:trichPhotoScore!==null?"photo colour estimate":"not read"},
    {name:"Pistils",band:bandOf(pistil),detail:(inp.pistilLabel||"").toLowerCase()+(pistilPhotoUsed?" + bud photo":"")},
    {name:"Week "+week+(week>=12?"+":"")+" of flower",band:bandOf(weekScore),detail:week>=11?"past the typical 8–10":week>=8?"inside the typical range":"earlier than typical"},
    {name:"Canopy fade",band:fadeScore!==null?bandOf(fadeScore):"none",detail:fadeScore!==null?"whole-plant photo":"not read"}
  ];

  if(bySelf&&(key==="window"||key==="past"))
    advice+=" You read this from your photo — if it wasn't a macro shot (about 30× or more), confirm with a loupe before cutting.";
  if(loupeKnown&&trich&&trich.amberRatio!==null&&trich.amberRatio!==undefined){
    var lr={clear:0,cloudy:0,mix:1,amber:2}[loupe],pr=trich.amberRatio>=0.5?2:trich.amberRatio>=0.18?1:0;
    if(Math.abs(lr-pr)>=2)warnings.push("Your trichome read and the photo's colour reading differ a lot — we went with your eyes. Lighting and stalks often fool photo colour.");
  }
  if(trich)reasons.push({t:"<strong>Trichome photo:</strong> "+esc(trich.identified)+".",warn:trich.trichScore===null});
  if(bud)reasons.push({t:"<strong>Bud photo:</strong> "+esc(bud.identified)+".",warn:bud.pistilEst===null});
  if(plant)reasons.push({t:"<strong>Whole plant:</strong> "+esc(plant.identified)+".",warn:plant.fadeEst===null});
  var skipped=["bud","plant","trich"].filter(function(k){return inp.skipped&&inp.skipped[k]&&!photos[k]});
  if(skipped.length)reasons.push({t:"<strong>Skipped:</strong> "+skipped.length+" photo"+(skipped.length>1?"s":"")+" — fewer signals, wider uncertainty.",warn:true});
  warnings.forEach(function(w){reasons.push({t:"<strong>Heads-up:</strong> "+esc(w),warn:true})});

  return{key:key,loupeSource:bySelf?"photo":"loupe",conflict:conflict,index:index,text:text,advice:advice,conf:conf,confWhy:confWhy,signals:signals,reasons:reasons,
    week:week,pistilLabel:inp.pistilLabel,loupe:loupe,photoCount:["bud","plant","trich"].filter(function(k){return !!photos[k]}).length,
    thumbs:["bud","plant","trich"].map(function(k){return photos[k]?photos[k].thumb:null}).filter(Boolean),
    hero:bud?bud.thumb:(trich?trich.thumb:(plant?plant.thumb:null))};
}
var VERDICTS={
  not:{label:"Not yet",cls:"v-not",icon:"◐",title:"Not ready yet",sub:"Still building — give it more time"},
  close:{label:"Getting close",cls:"v-close",icon:"◑",title:"Getting close",sub:"Almost there — start loupe checks"},
  check:{label:"May be ready — recheck trichomes",cls:"v-check",icon:"◎",title:"May be ready",sub:"Recheck trichomes to confirm"},
  window:{label:"In the harvest window",cls:"v-window",icon:"✂",title:"Ready to harvest",sub:"Peak ripeness"},
  past:{label:"Likely past peak",cls:"v-past",icon:"▲",title:"Past peak — harvest now",sub:"Mostly amber · heavier effect"}
};
function verdictSub(r){
  if(r.key==="window"){
    if(r.loupe==="mix")return "Peak ripeness · cloudy with some amber";
    if(r.loupe==="amber")return "Late end of the window · mostly amber";
    if(r.loupe==="cloudy")return "Early window · mostly cloudy trichomes";
    return "Photo read says ripe · loupe-confirm before cutting";
  }
  if(r.key==="not"&&r.loupe==="clear")return "Trichomes mostly clear · still building potency";
  if(r.key==="check"){
    if(r.conflict)return "Loupe and calendar disagree · recheck buds";
    if(r.loupe==="cloudy")return "Mostly cloudy · recheck daily";
    return "Recheck trichomes to confirm";
  }
  return VERDICTS[r.key].sub;
}

root.HRScore={clamp:clamp,esc:esc,LOUPE_LABEL:LOUPE_LABEL,rgbToHsv:rgbToHsv,focusTiles:focusTiles,sharpnessCue:sharpnessCue,
  analysePixels:analysePixels,combineShots:combineShots,labelFor:labelFor,bandOf:bandOf,computeFrom:computeFrom,
  VERDICTS:VERDICTS,verdictSub:verdictSub};
})(typeof window!=="undefined"?window:globalThis);
