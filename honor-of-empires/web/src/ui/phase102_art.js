import { phase102Assets } from './phase102_asset_index.js';
import { cultureBannerKey } from './culture_banners.js';
/** Original Phase 10.2 illustrated engravings. All vector source, no recycled imagery or human placeholders. */
const eras=['ancient','bronze','iron','medieval','renaissance','industrial','modern','future'];
const colors=[['#26190f','#7c5632','#d9ae73','#f7e2b7'],['#27211c','#835a37','#db9e69','#fce0ac'],['#2b1b1c','#763f36','#d7a46a','#ffe5b4'],['#162a20','#48654f','#c9b176','#f4e5bd'],['#22263a','#505779','#d7ad71','#f9dfad'],['#222b2b','#5b6960','#b5bca6','#f1eed8'],['#112a40','#416477','#a4c7d2','#e5f8f7'],['#0b2137','#245d7b','#8bdae8','#ebfcff']];
const P=(d,a='')=>'<path d="'+d+'" '+a+'/>';
const L=(x,y,X,Y,a='')=>P('M'+x+' '+y+'L'+X+' '+Y,a);
const R=(x,y,w,h,a='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" '+a+'/>';
const C=(x,y,r,a='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" '+a+'/>';
const E=(x,y,rx,ry,a='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" '+a+'/>';
const G=(x,y,s,b)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+b+'</g>';
const A=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const M='fill="url(#metal)" stroke-width="1.4"',D='fill="url(#dark)" stroke-width="1.3"',F='fill="currentColor" stroke="none"';
const star=P('M0 -12 3 -3 12 0 3 3 0 12 -3 3 -12 0 -3 -3Z',F);
function arch(x,y,w,h,point=false){return P(point?'M'+x+' '+(y+h)+'V'+(y+25)+'Q'+x+' '+(y+7)+' '+(x+w/2)+' '+y+'Q'+(x+w)+' '+(y+7)+' '+(x+w)+' '+(y+25)+'V'+(y+h):'M'+x+' '+(y+h)+'V'+(y+w/2)+'A'+w/2+' '+w/2+' 0 0 1 '+(x+w)+' '+(y+w/2)+'V'+(y+h),D)+A(5,i=>L(x+4+i*(w-8)/4,y+h,x+w/2,y+5,'opacity=".4"'));}
function masonry(x,y,w,h){return R(x,y,w,h,D)+A(Math.floor(h/11),i=>L(x,y+i*11,x+w,y+i*11,'opacity=".4"')+A(Math.floor(w/21),j=>L(x+j*21+(i%2)*9,y+i*11,x+j*21+(i%2)*9,y+Math.min(h,(i+1)*11),'opacity=".3"')));}
function col(x,y,h){return G(x,y,1,R(-13,0,26,5,M)+R(-10,5,20,h-10,D)+A(6,i=>L(-8+i*3,7,-8+i*3,h-7,'opacity=".55"'))+R(-15,h-5,30,5,M));}
function architecture(e){
if(e===0)return masonry(-77,-8,154,57)+A(3,i=>R(-82+i*17,-8-i*17,164-i*34,17,M))+R(-18,-36,36,28,D)+A(5,i=>L(-59+i*29,0,-59+i*29,47));
if(e===1||e===2)return P(e===1?'M-88 -20 0 -58 88 -20Z':'M-88 -20 0 -66 88 -20Z',M)+R(-83,-20,166,8,M)+A(6,i=>col(-65+i*26,-12,55))+R(-88,43,176,6,M)+R(-98,49,196,6,D)+(e===2?G(0,-39,.65,star):'');
if(e===3)return masonry(-68,-25,136,74)+A(5,i=>R(-70+i*28,-37,17,12,M))+A(2,i=>G(-78+156*i,-12,1,masonry(-17,-35,34,82)+A(3,j=>R(-18+j*12,-46,9,12,M))))+arch(-17,6,34,43,true);
if(e===4)return R(-82,-12,164,65,D)+P('M-58 -12C-58 -72 58 -72 58 -12Z',M)+A(7,i=>P('M0 -61Q'+(-55+i*18)+' -40 '+(-55+i*18)+' -12','opacity=".55"'))+R(-5,-76,10,12,M)+A(5,i=>arch(-72+i*31,1,22,44))+R(-87,49,174,6,M);
if(e===5)return P('M-92 54V-22L-60 -42V-22L-24 -42V-22L15 -42V-22L50 -42V54Z',D)+R(56,-66,19,120,M)+R(52,-70,27,5,M)+A(4,i=>R(-80+i*34,2,22,32,M)+L(-69+i*34,2,-69+i*34,34)+L(-80+i*34,17,-58+i*34,17));
if(e===6)return A(3,i=>G(-66+i*66,0,1,R(-27,-57+i*13,54,110-i*13,D)+A(6-i,j=>A(3,k=>R(-20+k*14,-46+i*13+j*15,8,10,M)))))+L(-101,54,101,54);
return P('M-95 49L-67 -30 -35 15 0 -65 34 15 67 -30 95 49Z',D)+A(6,i=>P('M'+(-90+i*30)+' 42L'+(-66+i*22)+' '+(-20+(i%2)*25),'stroke-width="2"'))+E(0,-22,92,25,'transform="rotate(-17 0 -22)"')+C(0,-65,5,M);}
function shield(){return P('M0 -38L29 -29V1Q28 23 0 39Q-28 23 -29 1V-29Z',M)+P('M0 -31L22 -24V0Q21 18 0 30Q-21 18 -22 0V-24Z',D)+P('M0 -26V23M-16 -3H16','stroke-width="3"')+A(8,i=>C(Math.sin(i*Math.PI/4)*20,Math.cos(i*Math.PI/4)*23,1.5,F));}
function sword(){return P('M-4 22L-5 -31 0 -45 5 -31 4 22Z',M)+L(0,-39,0,18)+R(-14,19,28,5,M)+R(-4,24,8,14,D)+A(4,i=>L(-4,25+i*3,4,28+i*3))+C(0,40,5,M);}
function weapon(e){if(e<2)return G(-15,0,1,sword())+P('M18 -43L27 -16H20V36H16V-16H9Z',M)+A(4,i=>L(16,23+i*3,20,24+i*3));if(e<5)return G(-12,0,1,sword())+P('M20 -41Q59 0 20 40M20 -41V40','stroke-width="3"')+L(13,0,49,0)+P('M49 0L41 -4 41 4Z',M);return G(-46,0,1,P('M0 -5L12 -9 21 -5 61 -5 61 -10 83 -10 83 -3 99 -3 99 1 59 1 58 7 27 7 14 16 0 13Z',M)+R(29,7,18,7,D)+P('M44 13Q54 26 63 15L59 7',D)+A(8,i=>L(25+i*4,-4,25+i*4,3,'opacity=".55"'))+L(61,-1,98,-1)+(e===7?R(64,-12,17,5,M):''));}
function gear(r=26){return A(12,i=>'<g transform="rotate('+i*30+')">'+R(-4,-r-6,8,9,M)+'</g>')+C(0,0,r,M)+C(0,0,r*.65,D)+A(6,i=>'<g transform="rotate('+i*60+')">'+R(-3,-r*.66,6,r*.5,M)+'</g>')+C(0,0,5,M);}
function book(){return P('M0 -27Q-25 -42 -54 -27V27Q-25 11 0 30Q25 11 54 27V-27Q25 -42 0 -27Z',M)+P('M0 -24V26M-47 -24Q-25 -34 -5 -22M5 -22Q25 -34 47 -24')+A(5,i=>P('M-44 '+(-16+i*7)+'Q-23 '+(-22+i*7)+' -7 '+(-12+i*7)+'M7 '+(-12+i*7)+'Q23 '+(-22+i*7)+' 44 '+(-16+i*7),'opacity=".65"'));}
function scroll(){return R(-29,-30,58,60,M)+E(-29,0,7,30,D)+E(29,0,7,30,M)+A(7,i=>L(-17,-20+i*6,17-(i%3)*4,-20+i*6))+C(16,19,8,D)+P('M12 24L9 36 16 30 23 36 21 24',M);}
function compass(){return C(0,0,36,D)+C(0,0,29)+A(16,i=>'<g transform="rotate('+i*22.5+')">'+L(0,-33,0,-28)+'</g>')+P('M0 -29L6 -6 27 0 6 6 0 29 -6 6 -27 0 -6 -6Z',M)+P('M0 -29L0 0 6 -6Z',F)+C(0,0,3,F);}
function globe(){return C(0,0,34,D)+E(0,0,17,34)+E(0,0,34,15)+L(-34,0,34,0)+L(0,-34,0,34)+P('M-26 -17L-15 -28 -4 -23 1 -9 -8 0 -5 13 -18 10 -22 0Z M5 -12L21 -19 30 -8 16 3 14 19 4 25 -1 9Z',M);}
function ship(e){const h=P('M-65 17H65L48 33H-48Z',M)+A(9,i=>C(-41+i*10,24,1.6,F));if(e<5)return h+L(-1,17,-1,-46,'stroke-width="2"')+P('M-1 -43Q-46 -15 -40 9H-1Z',D)+P('M4 -38Q37 -16 41 9H4Z',M)+P('M-1 -46L23 -42 -1 -35Z',M)+A(7,i=>L(-50+i*15,16,-59+i*16,40,'opacity=".6"'));return h+R(-35,4,68,13,D)+R(-12,-8,22,12,M)+R(-7,-18,6,10,M)+L(-4,-18,-4,-34)+P('M18 4V-4H36V4M26 -4L57 -12','stroke-width="3"')+A(6,i=>R(-29+i*10,9,5,3,F));}
function plane(e){return P(e===7?'M0 -53L15 -16 58 17 50 26 14 11 10 42 0 50 -10 42 -14 11 -50 26 -58 17 -15 -16Z':'M0 -47Q10 -38 10 -18L10 -9 56 14 54 24 10 9 8 35 22 43 19 48 0 40 -19 48 -22 43 -8 35 -10 9 -54 24 -56 14 -10 -9 -10 -18Q-10 -38 0 -47Z',M)+P('M0 -35L5 -15 0 -9 -5 -15Z',D)+L(0,-7,0,35)+L(-45,17,-14,3)+L(45,17,14,3);}
function chest(){return P('M-35 -4Q-35 -25 0 -25Q35 -25 35 -4V25H-35Z',M)+R(-35,-3,70,28,D)+R(-24,-18,8,43,M)+R(16,-18,8,43,M)+R(-6,-2,12,13,M)+C(0,4,2,D)+A(5,i=>C(-30+i*15,20,1.5,F));}
function hourglass(){return R(-23,-38,46,6,M)+R(-23,32,46,6,M)+P('M-17 -32Q-19 -10 0 0Q19 10 17 32H-17Q-19 10 0 0Q19 -10 17 -32Z',D)+P('M-13 -24H13L0 -5ZM-14 29L0 9 14 29Z',M)+L(-24,-32,-24,32)+L(24,-32,24,32);}
function scales(){return L(0,-42,0,34,'stroke-width="4"')+R(-23,33,46,5,M)+P('M-37 -17L0 -29 37 -17','stroke-width="3"')+A(2,i=>G(-37+i*74,-17,1,P('M0 0L-15 26H15Z')+P('M-17 26Q0 43 17 26Z',M)))+C(0,-42,4,M);}
function medal(){return C(0,0,23,M)+C(0,0,17,D)+star+P('M-15 20L-20 42 -4 34 0 24 4 34 20 42 15 20',M);}
function bell(){return P('M-29 20Q-18 13 -18 -12Q-18 -37 0 -38Q18 -37 18 -12Q18 13 29 20Z',M)+R(-30,20,60,6,D)+C(0,28,5,M)+C(0,-41,4,M)+P('M-12 -15Q-12 -28 -3 -32','opacity=".65" stroke-width="2"');}
function flame(){return P('M0 -43Q24 -12 10 -7Q26 -8 25 11Q23 35 0 35Q-23 35 -25 12Q-25 -1 -9 -17Q-11 0 -5 3Q7 -14 0 -43Z',M)+P('M0 4Q15 22 0 30Q-15 22 0 4Z',D);}
function chamber(e,gov){const g=String(gov||'').toLowerCase();const type=g.includes('monarch')?'throne':g.includes('republic')?'assembly':g.includes('theoc')?'sanctuary':g.includes('military')?'war':g.includes('trib')?'round':'council';const seat=(x,y,s)=>G(x,y,s,R(-12,-24,24,31,D)+R(-15,-28,30,6,M)+P('M-13 6H13L17 14H-17Z',M)+L(-12,14,-12,23)+L(12,14,12,23));let base=type==='round'?E(0,12,90,38,D):type==='assembly'?P('M-105 20Q0 -85 105 20L86 40Q0 -35 -86 40Z',D):type==='war'?P('M-85 -18L85 -18 105 31 -105 31Z',D):E(0,15,98,35,D);return A(5,i=>seat(-92+i*46,-40,.64))+base+E(0,12,57,19,M)+E(0,12,48,13,D)+A(4,i=>seat(-72+i*48,48,.72))+(type==='throne'?seat(0,-44,1.2):type==='sanctuary'?G(0,-49,.7,flame()):type==='war'?G(0,0,.38,compass()):type==='assembly'?G(0,-44,.65,scales()):type==='round'?G(0,10,.45,compass()):G(0,10,.45,book()))+(e>=5?A(5,i=>R(-88+i*44,-12,15,5,M)):A(4,i=>C(-65+i*43,13,3,M)));}
// Government-specific ceremonial objects, architecture and furniture.
const chambers={
 tribal_council:['round','compass','flame'],tribal_despotism:['war','military','realm'],tribal_horde:['war','military','compass'],
 chiefdom:['throne','reward','realm'],theocracy:['sanctuary','faith','scroll'],city_state:['assembly','reward','government'],
 despotic_empire:['throne','domination','realm'],monarchy:['throne','cultural','military'],republic:['assembly','government','scroll'],
 absolute_monarchy:['throne','victory','domination'],constitutional_monarchy:['assembly','victory','government'],democratic_republic:['assembly','government','diplomacy'],
 vanguard_state:['council','organization','mission'],military_junta:['war','military','organization'],corporate_directorate:['council','reward','research'],
 planetary_hegemony:['assembly','exodus','diplomacy']
};
function councilScene(e,gov){const v=chambers[gov]||['council','court','government'];const form=v[0]==='throne'?'monarchy':v[0]==='assembly'?'republic':v[0]==='sanctuary'?'theocracy':v[0]==='war'?'military':v[0]==='round'?'tribal':'council';return G(0,0,.96,chamber(e,form))+G(-142,-10,.44,(symbols[v[1]]||compass)())+G(142,-10,.44,(symbols[v[2]]||book)())+G(-142,35,.20,architecture(e))+G(142,35,.20,architecture(e));}
function arrow(){return P('M-35 10L8 10 8 26 37 0 8 -26 8 -10 -35 -10Z',M)+L(-28,-5,10,-5)+L(-28,5,10,5);}
function front(){return P('M-36 25L-24 1 -6 11 9 -13 32 -28','stroke-width="4"')+A(4,i=>C(-36+i*22,25-i*17,4,M))+P('M32 -28L17 -25 28 -14Z',M)+A(5,i=>L(-30+i*13,-29,-22+i*13,-20,'opacity=".55"'));}
function trench(){return P('M-37 17L-25 -12 -13 10 0 -18 13 10 25 -12 37 17','stroke-width="9" stroke="#493628"')+P('M-37 17L-25 -12 -13 10 0 -18 13 10 25 -12 37 17','stroke-width="4"')+A(8,i=>L(-36+i*10,27,-36+i*10,34,'opacity=".7"'));}
const symbols={move:arrow,attack:sword,defend:shield,raid:flame,front,trenches:trench,halt:()=>R(-16,-16,32,32,M),scroll,compass,domination:()=>shield()+G(-26,13,.7,sword()),ascension:()=>G(0,0,2,star)+C(0,0,32),exodus:()=>P('M0 -39Q16 -25 13 7L25 22H9L0 38 -9 22H-25L-13 7Q-16 -25 0 -39Z',M)+C(0,-9,6,D)+G(24,-24,.55,star),cultural:()=>G(0,1,.42,architecture(2))+G(0,-29,.6,star),diplomatic:scales,mission:scroll,reward:chest,government:scales,realm:shield,military:sword,cities:()=>G(0,4,.38,architecture(2)),research:compass,diplomacy:globe,court:medal,people:medal,council:()=>G(0,0,.34,chamber(2,'republic')),faith:flame,navy:()=>G(0,0,.61,ship(4)),air:()=>G(0,0,.68,plane(6)),armory:gear,orders:compass,organization:gear,records:book,laws:scales,history:hourglass,handbook:book,automation:gear,notification:bell,era:hourglass,'era-map':hourglass,victory:medal,missions:scroll,'army-roster':book,'army-orders':compass,'army-organization':gear};
function scene(k,e,g){switch(k){
case 'victory':return G(-95,0,.94,shield())+G(0,-6,1.15,medal())+G(95,0,.94,globe())+A(6,i=>G(-138+i*55,-42,.38,star));
case 'history':return G(-90,6,.82,book())+G(0,-3,1,hourglass())+G(93,0,.65,architecture(e));
case 'era-map':return A(8,i=>G(-124+i*35,16-i*4,.22,architecture(i)))+P('M-137 35L137 5','stroke-width="2" stroke-dasharray="5 4"')+G(0,-32,.52,compass());
case 'era-card':return G(0,0,1.05,architecture(e))+G(-135,9,.45,compass())+G(135,9,.45,hourglass());
case 'council':return councilScene(e,g);
case 'people':return G(-92,2,.75,book())+G(0,-4,1.05,medal())+G(91,2,.85,scroll());
case 'faith':return G(0,5,.97,architecture(e))+G(-120,4,.78,flame())+G(120,4,.78,flame());
case 'laws':return G(-87,0,.82,scroll())+G(0,1,1.08,scales())+G(94,0,.78,book());
case 'missions':return G(-90,0,.9,compass())+G(0,0,1.02,scroll())+G(95,6,.9,chest());
case 'handbook':return G(-105,5,.63,compass())+G(0,0,1.14,book())+G(110,0,.72,scroll());
case 'armory':return G(-95,8,.93,shield())+G(0,-4,.94,weapon(e))+G(96,4,.82,gear());
case 'military':return G(-97,4,.85,shield())+G(0,-3,1.05,weapon(e))+G(97,4,.85,medal());
case 'army-orders':return G(-94,4,.68,weapon(e))+G(0,1,1.23,compass())+P('M55 24L86 -5 111 10 136 -30','stroke-width="3" stroke-dasharray="5 3"')+P('M136 -30L122 -26 132 -15Z',M)+A(3,i=>C(55+i*25,28-i*5,5,M));
case 'army-roster':return G(-100,5,.78,shield())+G(0,0,1,book())+G(99,1,.84,medal());
case 'army-organization':return G(-96,3,.76,gear())+G(0,0,1,shield())+G(96,3,.76,gear());
case 'navy':return G(-106,0,.56,compass())+G(0,1,1.24,ship(e))+G(105,8,.55,shield());
case 'air':return G(-101,3,.61,compass())+G(0,3,1.1,plane(e))+G(100,3,.58,gear());
case 'notification':return G(-95,0,.68,scroll())+G(0,0,1.05,bell())+G(95,0,.68,compass());
default:if(k.startsWith('auto-'))return G(-95,0,.76,gear())+G(0,0,1,(symbols[k.slice(5)]||symbols.realm)())+G(95,0,.65,gear());return G(0,0,.94,architecture(e));}}
function svg(p,w,h,b){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" color="'+p[3]+'" fill="none" stroke="'+p[2]+'" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="metal" x2=".2" y2="1"><stop stop-color="'+p[3]+'"/><stop offset=".52" stop-color="'+p[2]+'"/><stop offset="1" stop-color="'+p[1]+'"/></linearGradient><linearGradient id="dark" x2="0" y2="1"><stop stop-color="'+p[1]+'"/><stop offset="1" stop-color="'+p[0]+'"/></linearGradient><radialGradient id="bg"><stop stop-color="'+p[1]+'"/><stop offset="1" stop-color="'+p[0]+'"/></radialGradient><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="'+p[2]+'" stroke-width=".35" opacity=".22"/></pattern></defs>'+b+'</svg>';}
const cache=new Map();function uri(k,f){if(!cache.has(k))cache.set(k,'data:image/svg+xml,'+encodeURIComponent(f()).replace(/'/g,'%27'));return cache.get(k);}
function fallbackBanner(k,era,gov=''){const e=Math.max(0,eras.indexOf(era)),p=colors[e];return uri('b:'+k+':'+e+':'+gov,()=>svg(p,640,150,R(0,0,640,150,'fill="url(#bg)" stroke="none"')+R(0,0,640,150,'fill="url(#hatch)" stroke="none"')+R(5,5,630,140,'rx="4" stroke-width="1.2" opacity=".8"')+R(10,10,620,130,'rx="3" opacity=".35"')+A(2,i=>G(i?595:45,75,1,C(0,0,26,'opacity=".4"')+C(0,0,20,'opacity=".3"')+G(0,0,.8,star)+L(0,-56,0,-27,'opacity=".5"')+L(0,27,0,56,'opacity=".5"')))+G(320,70,.99,scene(k,e,gov))+L(115,131,525,131,'opacity=".4"')));}
function fallbackEmblem(k,era){const e=Math.max(0,eras.indexOf(era)),p=colors[e];return uri('i:'+k+':'+e,()=>svg(p,96,96,C(48,48,45,'fill="url(#dark)" stroke-width="2"')+C(48,48,39,'opacity=".6"')+A(8,i=>G(48+42*Math.sin(i*Math.PI/4),48+42*Math.cos(i*Math.PI/4),.2,star))+G(48,48,.72,(symbols[k]||symbols.realm)())));}
function fallbackHeader(k,era){const e=Math.max(0,eras.indexOf(era)),p=colors[e];return uri('h:'+k+':'+e,()=>svg(p,640,80,R(0,0,640,80,'fill="url(#dark)" stroke="none"')+R(0,0,640,80,'fill="url(#hatch)" stroke="none"')+L(0,5,640,5,'opacity=".75"')+L(0,75,640,75,'opacity=".75"')+G(39,40,.58,(symbols[k]||symbols.realm)())+G(601,40,.58,(symbols[k]||symbols.realm)())+A(5,i=>L(85+i*8,10,105+i*8,70,'opacity=".2"')+L(555-i*8,10,535-i*8,70,'opacity=".2"'))));}

// Work Order A artwork — exact production files, preserving existing navigation.
function productionArt(family,era,key){
 const rel=family+'/'+(era?era+'/':'')+key+'.webp';
 return phase102Assets.has(rel)?new URL('../assets/phase102/'+rel,import.meta.url).href:null;
}
export function phase102Banner(k,era,gov='',culture=''){
 const key=k==='council'&&gov?'council-'+gov:k;
 const match=culture&&cultureBannerKey(k,era,culture);
 if(match)return new URL('../assets/phase102/'+match+'.webp',import.meta.url).href;
 return productionArt('heroes',era,key)||fallbackBanner(k,era,gov);
}
export function phase102Header(k,era){
 return productionArt('headers',era,k)||fallbackHeader(k,era);
}
export function phase102Emblem(k,era){
 const isAction=['move','attack','defend','raid','front','trenches'].includes(k);
 return productionArt(isAction?'page-actions':'emblems',era,k)||fallbackEmblem(k,era);
}
/** The emblem of a branch of war (siege, guns, navy, air, missiles, drones, orbit, works). An age without one uses the nearest age's. */
export function phase102Arm(k,era){
 const at=Math.max(0,eras.indexOf(era));
 return [...eras].sort((a,b)=>Math.abs(eras.indexOf(a)-at)-Math.abs(eras.indexOf(b)-at)).map(e=>productionArt('page-actions',e,k)).find(Boolean)||null;
}
/** The emblem of a council office, for its empty chair, or null. */
const OFFICE={war:'military',treasury:'reward',science:'research',infrastructure:'cities',diplomacy:'diplomacy',steward:'realm',space:'exodus',logistics:'mission'};
export function phase102Office(k,era){return productionArt('emblems','office',k)||(OFFICE[k]?productionArt('emblems',era,OFFICE[k])||productionArt('emblems','modern',OFFICE[k]):null);}
/** One object of the council chamber: furniture or the ruler's seat. */
export const phase102Chamber=k=>productionArt('council','',k);
export function phase102Resource(k){return productionArt('resources','',k);}
