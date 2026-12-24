// Original Phase 10.1 vector art; scalable and fully offline.
const motifs=[
 [/bear paw|polar bear paw/,'<path d="M12 17q0-6 6-7 6 1 6 7-2 3-6 1-4 2-6-1z"/><ellipse cx="10" cy="9" rx="2.2" ry="3"/><ellipse cx="15" cy="5.5" rx="2" ry="3"/><ellipse cx="21" cy="5.5" rx="2" ry="3"/><ellipse cx="26" cy="9" rx="2.2" ry="3"/>'],
 [/snowflake|ice crystal/,'<path d="M18 3v18M10 7l16 10M10 17 26 7M18 7l-3-2m3 2 3-2M18 17l-3 2m3-2 3 2M14 10l-4 1m4-1V6M22 14l4-1m-4 1v4M14 14l-4-1m4 1v4M22 10l4 1m-4-1V6" stroke="currentColor" fill="none" stroke-width="1.3"/>'],
 [/fleur.de.lis|fleur/,'<path d="M18 3q6 8 1 12h-2q-5-4 1-12zM15 14q-8 0-7-5 3-4 7 2zm6 0q8 0 7-5-3-4-7 2zM12 16h12v2H12zm4 3h4l2 3h-8z"/>'],
 [/scarab/,'<ellipse cx="18" cy="12" rx="5" ry="8"/><path d="M14 6 8 3 4 8 10 12 4 16 9 21 14 18m8-12 6-3 4 5-6 4 6 4-5 5-5-3M18 7v12" stroke="currentColor" stroke-width="1.4" fill="none"/>'],
 [/lion/,'<path d="M8.6 10.2Q13 8.6 20 9.4L24 14Q21.6 15.4 20.4 15.4L21.2 19.4H22.8V21H18.8L17.4 16H13.6L12.8 19.4H14.2V21H10.2L10.6 15.6Q7.6 14.2 8.6 10.2Z"/><path d="M21.6 12.6L27.6 15.2L30.2 14.4L30.6 16L27.4 17.2L20.4 15.2Z"/><path d="M9.4 11.2Q4.4 11.4 5.6 7.4Q6.6 4.6 4.2 3.4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="4.2" cy="3.2" r="1.5"/><path d="M24 2.2L25.8 3.6L28 3.2L28.6 5.2L30.4 6.4L29.6 8.4L30.2 10.4L28.4 11.4L27.6 13.4L25.4 13L23.4 14L22 12.4L19.8 12L20 9.8L18.6 8L20 6.4L20.2 4.2L22.4 4Z"/><path d="M23.6 5.6Q27.4 5 28 7.4L30.6 8.2Q30.4 10 28 10.2Q26 11.4 24.2 10" fill="none" stroke="#302519" stroke-width=".75"/><circle cx="26.4" cy="7.4" r=".6" fill="#302519"/>'],
 [/tiger|jaguar|leopard/,'<path d="M8.6 10.2Q13 8.6 20 9.4L24 14Q21.6 15.4 20.4 15.4L21.2 19.4H22.8V21H18.8L17.4 16H13.6L12.8 19.4H14.2V21H10.2L10.6 15.6Q7.6 14.2 8.6 10.2Z"/><path d="M21.6 12.6L27.6 15.2L30.2 14.4L30.6 16L27.4 17.2L20.4 15.2Z"/><path d="M9.4 11.2Q4.4 11.4 5.6 7.4Q6.6 4.6 4.2 3.4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="4.2" cy="3.2" r="1.5"/><path d="M20.4 11.4L20.8 6.2L22 4L24 5.6H26L28 4.2L28.6 6.6L30.8 8.6Q30.4 10.4 27.8 10.6Q25.8 13.6 21.6 13Z"/><circle cx="26.4" cy="7.6" r=".6" fill="#302519"/><path d="M12 10.6v1.8M14.8 10.4v2.2M17.6 10.6v2M13.4 13.4v1.2M16.4 13.4v1.2" stroke="#302519" stroke-width=".8"/>'],
 [/elephant/,'<path d="M7 16Q6.2 8.6 12 8.2H20.6Q22 5 25.4 5.6Q28.4 6.4 28 10.4L29.4 15.6L27.2 16.2L25.8 12.6Q24.2 13.4 23.4 12.8V20H20.4V16.2H13V20H10V14.4Q9 15.2 8.4 17Z"/><path d="M20.8 8Q22.6 9 21.6 12" fill="none" stroke="#302519" stroke-width=".7"/><circle cx="25.2" cy="8.4" r=".6" fill="#302519"/>'],
 [/stag|reindeer|elk/,'<path d="M7 15l4-5 9 1 3-5 5 2-1 5-5 2-1 6h-2v-6l-6 1-2 5H8l2-6z"/><path d="M23 7l-3-5m3 5 2-6m1 6 5-5m-5 5 1-5" fill="none" stroke="currentColor" stroke-width="1.1"/>'],
 [/horse|stallion/,'<path d="M8 21l5-8 1-7 5-3 3 4 6 3-2 5-7-2-2 4 5 4z"/><path d="M16 6 11 8 8 15" stroke="currentColor" fill="none" stroke-width="2"/><circle cx="22" cy="8" r=".7" fill="#302519"/>'],
 [/bull|zebu|ram/,'<path d="M11 8q-7-1-7-6 6 1 9 4h10q3-3 9-4 0 5-7 6l-1 7-6 5-6-5z"/><path d="M14 11h2m4 0h2" stroke="#302519" stroke-width="1.2"/>'],

 [/double.headed|double.eagle|twin eagles/,'<path d="M18 7l-3-4-4 1 2 3-5-1-5-3 2 8 6 4 3-1-3 6 7-3 7 3-3-6 3 1 6-4 2-8-5 3-5 1 2-3-4-1z"/><path d="M8 7l4 5m16-5-4 5M16 12h4v4h-4z" fill="none" stroke="#231c16" stroke-width=".6"/>'],
 [/eagle|aquila|falcon|condor|hawk|raven|quetzal|hummingbird/,'<path d="M18 4l3 3 10-4-2 7-5 4-3 1 2 5-5-2-5 2 2-5-3-1-5-4-2-7 10 4z"/><path d="M7 7l6 4m-3-6 5 4m14-2-6 4m3-6-5 4" stroke="#35281c" stroke-width=".65" fill="none"/>'],
 [/lion|tiger|jaguar|leopard|wolf|stag|gazelle|bull|boar|horse|mammoth|bear|reindeer|elk/,'<path d="M7 15l3-5 6-2 6 1 3-5 5 2-1 5-5 2-2 7h-3l1-5-6 1-2 4H9l2-5z"/><path d="M10 11 5 7m20-2 1-3 3 3" stroke="currentColor" stroke-width="1.1" fill="none"/><circle cx="27" cy="7.5" r=".7" fill="#332719"/>'],
 [/dragon|serpent/,'<path d="M9 17Q7 8 15 8Q20 8 18 13Q16 18 23 17Q28 16 26 9L23 7 25 4 28 7 31 6 29 10 30 13Q30 22 20 21Q12 21 14 14Q16 10 12 12z"/><path d="M10 11L7 7m13 10 1-4" stroke="currentColor" fill="none" stroke-width="1.1"/>'],
 [/antler|horn|tusk/,'<path d="M18 20q-8-1-8-8L5 4q8 0 10 8l3 2 3-2q2-8 10-8l-5 8q0 7-8 8z"/><path d="M10 8 8 3m18 5 2-5" stroke="currentColor" fill="none" stroke-width="1.2"/>'],
 [/paw/,'<path d="M12 17q0-6 6-7 6 1 6 7-2 3-6 1-4 2-6-1z"/><ellipse cx="10" cy="9" rx="2.2" ry="3"/><ellipse cx="15" cy="5.5" rx="2" ry="3"/><ellipse cx="21" cy="5.5" rx="2" ry="3"/><ellipse cx="26" cy="9" rx="2.2" ry="3"/>'],
 [/wheel|chakra|compass|sky.disc/,'<circle cx="18" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="12" r="1.8"/><path d="M18 5v14M11 12h14m-12-5 10 10m0-10-10 10" stroke="currentColor" fill="none" stroke-width=".9"/>'],
 [/harpoon|spear|lance|sword|dagger|halberd|axe|scimitar|katana/,'<path d="M18 3l4 8-3 2v8h-2v-8l-3-2z"/><path d="M13 19L7 8m16 11 6-11" stroke="currentColor" stroke-width="1.3" fill="none"/>'],
 [/bow|archer/,'<path d="M12 4Q27 12 12 20L15 12Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 12h20l-4-3v6l4-3" stroke="currentColor" stroke-width="1.1" fill="none"/>'],
 [/crescent|moon/,'<path d="M20.6 5.2A7.6 7.6 0 1 0 20.6 18.8A6.2 6.2 0 1 1 20.6 5.2Z"/><path d="m25 7 1.2 3.2 3.3.2-2.5 2.1.8 3.3-2.8-1.8-2.8 1.8.8-3.3-2.5-2.1 3.3-.2z"/>'],
 [/sun|solar|chrysanthemum|sunburst/,'<circle cx="18" cy="12" r="4.8"/><path d="M18 3v3m0 12v3M9 12h3m12 0h3M11.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1m-8.6 8.6-2.1 2.1" fill="none" stroke="currentColor" stroke-width="1.5"/>'],
 [/canoe|ship|boat|galley|anchor|outrigger|longboat/,'<path d="M5 15h26l-5 5H10zM17 4v10H8zm2 0 9 10h-9z"/><path d="M4 22q4-2 8 0t8 0t8 0" fill="none" stroke="currentColor" stroke-width=".9"/>'],
 [/fish|whale/,'<path d="M5 12l7-5q9-5 16 5-7 10-16 5zM5 12l-3-5v10z"/><circle cx="24" cy="11" r="1" fill="#30271d"/><path d="M17 8q-4 4 0 8" stroke="#30271d" fill="none" stroke-width=".7"/>'],
 [/tree|cedar|pine|fir|palm|forest/,'<path d="M18 3l-7 9h4l-6 6h8v3h2v-3h8l-6-6h4z"/><path d="M18 7v10m-5-2 5-2 5 2" stroke="#34291e" stroke-width=".65" fill="none"/>'],
 [/leaf|wheat|millet|hollyhock/,'<path d="M10 17Q7 4 27 5Q27 19 14 19L9 22l3-6z"/><path d="M13 17 23 8m-6 5-1-5m4 2 5 1" stroke="#31261c" fill="none" stroke-width=".8"/>'],
 [/mountain|peak|volcano/,'<path d="M4 20 13 5l6 10 4-7 9 12z"/><path d="M10 10l3-5 3 5-3-1zM21 12l2-4 3 5-3-1z" fill="#f6efe0" opacity=".8"/>'],
 [/temple|pyramid|mound|gate|fortress|obelisk|longhouse|facade/,'<path d="M5 20h26v2H5zm3-4h20v3H8zm3-4h14v3H11zm3-4h8v3h-8zm2-4h4v3h-4z"/><path d="M16 16h4v5h-4z" fill="#34291e"/>'],
 [/lotus|fleur/,'<path d="M18 18Q7 16 6 8q7 0 10 6Q12 6 18 3q6 3 2 11 3-6 10-6-1 8-12 10zM10 20h16v2H10z"/>'],
 [/spiral|triskele|orbit|ring/,'<path d="M29 12a11 9 0 1 1-22 0 8 6 0 1 1 16 0 4 3 0 1 1-8 0 1.4 1.4 0 1 1 2 1" stroke="currentColor" stroke-width="1.9" fill="none"/>'],
 [/mask|stone head|idol|taotie/,'<path d="M7 5l11 2 11-2-2 13-9 4-9-4z"/><path d="M11 10h5m4 0h5m-7 1-2 5h4m-6 2h8" stroke="#31261c" stroke-width="1.2" fill="none"/>'],
 [/eye|horus/,'<path d="M5 12q13-14 26 0-13 14-26 0z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="12" r="4"/><path d="M18 16l-2 6m5-6 5 5" stroke="currentColor" fill="none" stroke-width="1.5"/>'],
 [/crown|royal|throne/,'<path d="M7 7l6 5 5-8 5 8 6-5-3 12H10zM10 20h16v2H10z"/><circle cx="18" cy="15" r="1.4" fill="#392b1a"/>'],
 [/star|pentagram|snowflake/,'<path d="m18 3 2.5 6.1 6.5.5-5 4.2 1.6 6.3-5.6-3.4-5.6 3.4 1.6-6.3-5-4.2 6.5-.5z"/>'],
 [/trident|tamga|rune|seal|glyph|script|calligraphy/,'<path d="M18 3v18m-8-15v7l8 4 8-4V6M10 6l-3 3m19-3 3 3M12 21h12" stroke="currentColor" stroke-width="1.8" fill="none"/>']
];
export function detailedCharge(description,fg,accent){
 const motif=String(description||'').toLowerCase().split(/\s+on\s+/)[0];
 const parts=motif.split(/\s*(?:&| and | with )\s*/);
 const chosen=parts.map(t=>motifs.find(([re])=>re.test(t))?.[1]).filter(Boolean);
 if(!chosen.length)return '';
 const group=(body,color,transform='')=>'<g color="'+color+'" fill="'+color+'"'+(transform?' transform="'+transform+'"':'')+'>'+body+'</g>';
 return chosen.length>1&&chosen[0]!==chosen[1]?group(chosen[0],fg,'translate(1.5 3) scale(.7)')+group(chosen[1],fg,'translate(15 7) scale(.50)'):group(chosen[0],fg);
}
export function clothFinish(seed){
 const id='hoe-cloth-'+(seed>>>0).toString(36);
 return '<defs><linearGradient id="'+id+'" x1="0%" y1="18%" x2="100%" y2="82%"><stop stop-color="#000" stop-opacity=".31"/><stop offset=".12" stop-color="#fff" stop-opacity=".15"/><stop offset=".26" stop-color="#000" stop-opacity=".12"/><stop offset=".40" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#000" stop-opacity=".20"/><stop offset=".72" stop-color="#fff" stop-opacity=".16"/><stop offset=".85" stop-color="#000" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs><rect width="36" height="24" fill="url(#'+id+')"/><path d="M.7 .7h34.6v22.6H.7z" fill="none" stroke="#edddae" stroke-opacity=".55" stroke-width=".55"/><path d="M1.2 1.2h33.6v21.6H1.2z" fill="none" stroke="#211a14" stroke-opacity=".45" stroke-width=".35" stroke-dasharray=".8 .6"/>';
}
/* The eight national traits: gold medallions with a navy enamel field. Steel and parchment set off the gold; every
   shape is solid, so it still reads at 30 pixels. */
const sword='<path d="M24 6.5 26.3 10.4V28H21.7V10.4z" fill="url(#hoe-steel)"/><path d="M24 8v20" stroke="#7d8ba4" stroke-width=".8"/><path d="M16.8 27.6h14.4v3.2H16.8z"/><path d="M22.5 30.8h3v5.4h-3z" fill="#7a4a22"/><circle cx="24" cy="37.8" r="2.3"/>';
const coin=(x,y)=>'<path d="M'+(x-7)+' '+y+'v3.1a7 2.9 0 0 0 14 0V'+y+'z" fill="#a8752a"/><ellipse cx="'+x+'" cy="'+y+'" rx="7" ry="2.9"/>';
const traitCharges={
 tacticians:'<g transform="translate(24 25.3) scale(1.140) translate(-24 -23)"><g transform="rotate(43 24 23)">'+sword+'</g><g transform="rotate(-43 24 23)">'+sword+'</g></g>',
 iron_will:'<path d="M24 8.5 37 12v11.4C37 31.5 31.4 36.8 24 40 16.6 36.8 11 31.5 11 23.4V12z"/><path d="M24 12.2 33.6 14.8v8.6c0 6-3.9 9.9-9.6 12.7z" fill="#8494ae" stroke="none"/><path d="M24 12.2 14.4 14.8v8.6c0 6 3.9 9.9 9.6 12.7z" fill="#dfe7f3" stroke="none"/><path d="M24 14.6 33.4 20.600v4.500L24 19.100l-9.4 6v-4.500zM24 22.800l8.9 5.7-2.1 3.200L24 27.300l-6.8 4.4-2.1-3.200z" stroke-width=".9"/>',
 builders:'<path d="M24 8.5 39 17.2v3.2H9v-3.2z"/><circle cx="24" cy="15.4" r="2" fill="#0f2247" stroke="none"/><path d="M12.2 22h4.4v11h-4.4zm9.6 0h4.4v11h-4.4zm9.6 0h4.4v11h-4.4z" fill="url(#hoe-page)"/><path d="M10.4 33.6h27.2v2.8H10.4zM8 36.8h32v3H8z"/>',
 merchants:coin(18.4,33.6)+coin(18.4,29.6)+coin(18.4,25.6)+coin(18.4,21.6)+coin(18.4,17.6)+coin(18.4,13.6)+coin(31.2,34.8)+coin(31.2,30.8)+coin(31.2,26.8)+'<path d="m18.4 11.9 2 1.7-2 1.7-2-1.7zM31.2 25.1l2 1.7-2 1.7-2-1.7z" fill="#8a5c1c" stroke="none"/>',
 scholars:'<path d="M7.6 16.2h32.8v20.6H26.5L24 39l-2.5-2.2H7.6z"/><path d="M24 17.2c-3.6-3.4-9-4.2-13.6-3.3v19.6c4.6-.9 10-.1 13.6 3.3 3.6-3.4 9-4.2 13.6-3.3V13.9c-4.6-.9-10-.1-13.6 3.3z" fill="url(#hoe-page)"/><path d="M24 17.2v19.6M13.4 18.6q4-.3 7.4 1.4m-7.4 3q4-.3 7.4 1.4m-7.4 3q4-.3 7.4 1.4M34.6 18.6q-4-.3-7.4 1.4m7.4 3q-4-.3-7.4 1.4m7.4 3q-4-.3-7.4 1.4" stroke="#8d6d38" stroke-width="1.2" fill="none"/><path d="m24 6 1.5 3.3 3.6.4-2.7 2.4.8 3.5-3.2-1.8-3.2 1.8.8-3.5-2.7-2.4 3.6-.4z"/>',
 diplomats:'<path d="M9.5 19.8 13.2 17.400c1.7-1.6 4.6-1.5 6.3.2l1.7 1.900C21 14 23.3 9.6 28.6 7.200c-.3 3.3.4 6 2.3 8.4 2.9 1 6 .6 8.9-1.3-.7 7.3-4.3 12.9-10.4 15.500l6.2 5.6-7.7-.6-2.3 4.7-3.8-7.300C16.6 31.3 12.7 27 12.3 21.300z" fill="url(#hoe-page)"/><path d="M21.2 19.500c2.2 2.6 5.2 3.5 8.7 2.900M22.6 23.600c1.7 1.2 3.7 1.6 5.9 1.2" fill="none" stroke="#8d6d38" stroke-width="1.2"/><circle cx="15.8" cy="19.8" r="1" fill="#2a1a04" stroke="none"/><path d="M9.8 20.200Q7.6 24.6 8.7 30.600M8.5 24.200q-3.6-.6-4-3.8 3.7.1 4 3.800zm.1 3.400q3.5-1.3 3.3-4.5-3.6.9-3.3 4.500zm-.1 2.800q-3.4-.4-4-3.5 3.5 0 4 3.500z" stroke-width=".7" stroke="#3a2707"/>',
 expansionists:'<path d="M7.5 38 18.8 22.500l4.7 5.6 5.2-4.900L40.5 38z" fill="url(#hoe-steel)"/><path d="m18.8 22.5 4.7 5.6-2.1 2-2.2-1.9-3.4 2.6-1.9-1.500z" fill="#fff" stroke="none"/><path d="M17.7 8h2.400v17.500h-2.400z"/><circle cx="18.9" cy="7.6" r="2"/><path d="M20.1 9.800c4.8-2.6 8.4 2.3 15.7-.5-1.6 3.5-1.4 6.2.4 9.5-7.3 2.6-11.3-2.2-16.1.5z" fill="#c93a36"/><path d="M20.1 13.300c4.8-2.6 8.7 2.2 14.8-.1v2.500c-6 2.2-10-2.6-14.8 0z" stroke="none"/>',
 spymasters:'<path d="M24 5.5 26.2 9v27L24 42.5 21.8 36V9z" fill="url(#hoe-steel)"/><path d="M6.5 24C13.5 14.2 34.5 14.2 41.5 24 34.5 33.8 13.5 33.8 6.5 24z"/><path d="M11 24c5.8-6.8 20.2-6.8 26 0-5.8 6.8-20.2 6.8-26 0z" fill="#f6efdc" stroke-width=".7"/><circle cx="24" cy="24" r="5.6" fill="#27519c" stroke-width=".8"/><circle cx="24" cy="24" r="2.5" fill="#0a1428" stroke="none"/><circle cx="26" cy="22" r="1.2" fill="#fff" stroke="none"/>'
};
export function traitSeal(id){
 const grad=(n,a,b,c)=>'<linearGradient id="'+n+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".5" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>';
 return '<svg viewBox="0 0 48 48" aria-hidden="true"><defs>'+grad('hoe-gold','#fff0bb','#e9bd5d','#b07d2c')+grad('hoe-steel','#fff','#c9d4e6','#8c9bb5')+grad('hoe-page','#fffaeb','#efdfb8','#cdb27a')+'<radialGradient id="hoe-enamel" cx=".5" cy=".3" r=".8"><stop stop-color="#3a5c9c"/><stop offset=".6" stop-color="#173161"/><stop offset="1" stop-color="#091634"/></radialGradient></defs>'+
 '<circle cx="24" cy="24" r="23.3" fill="url(#hoe-gold)" stroke="#2c1d05" stroke-width=".8"/><circle cx="24" cy="24" r="20.4" fill="url(#hoe-enamel)" stroke="#5e4214" stroke-width="1.1"/><path d="M6.5 18.500a18.4 18.4 0 0 1 35 0" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>'+
 '<g transform="translate(24 24) scale(.86) translate(-24 -24)" fill="url(#hoe-gold)" stroke="#2c1d05" stroke-width="1" stroke-linejoin="round">'+(traitCharges[id]||traitCharges.iron_will)+'</g></svg>';
}
const eraCaps={
 ancient:'<path d="M10 7 12 2 15 6 18 1 20 7 22 3 23 10H10z" fill="#c5a77b"/>',
 bronze:'<path d="M10 9q0-9 7-9t7 9v3H10z" fill="#b88042"/><path d="M17 1v10" stroke="#e4c08a"/>',
 iron:'<path d="M9 9q0-7 8-7t8 7v3H9z" fill="#b9aaa0"/><path d="M12 3Q17-3 22 3" stroke="#8d2929" stroke-width="3" fill="none"/>',
 medieval:'<path d="M10 8 17 1 24 8v5H10z" fill="#b9c4c8"/><path d="M12 10h10" stroke="#292b2d"/>',
 renaissance:'<path d="M6 9h22l-5-3-4-5-8 2z" fill="#a48b67"/><path d="M20 5 25 0" stroke="#d1b06e" stroke-width="2"/>',
 industrial:'<path d="M8 9h19l-4-4H11z" fill="#62735a"/><path d="M13 5h9V2h-9z" fill="#86937b"/>',
 modern:'<path d="M9 8q0-8 8-8t8 8v4H9z" fill="#7b8c68"/><path d="M10 9h14" stroke="#c9c7a0"/>',
 future:'<path d="M9 3 17 0 25 3v10l-8 4-8-4z" fill="#92b5c9"/><path d="M11 8h12" stroke="#59e4f5" stroke-width="2"/>'
};
const cultureCloth={woodland:'#4b6b40',mountain:'#797a8c',plains:'#af874b',coastal:'#3f7596',desert:'#b18a57',arctic:'#b3c8c8'};
export function commanderSvg(era,people){
 const c=String(people||'').toLowerCase().split(' ')[0],cloth=cultureCloth[c]||cultureCloth.plains;
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 44" width="68" height="88"><ellipse cx="17" cy="41" rx="10" ry="2" fill="#131a1d" opacity=".4"/><g stroke="#26231f" stroke-width=".9" stroke-linejoin="round"><path d="M12 23 22 23 25 36 20 40 17 31 14 40 9 36z" fill="#49453d"/><path d="M12 38 15 38 15 42 8 42zM19 38 22 38 26 42H19z" fill="#292623"/><path d="M10 14 24 14 28 33 20 28 13 31 6 33z" fill="'+cloth+'"/><path d="M11 15 17 12 23 15 22 27 12 27z" fill="#8a8476"/><path d="M12 16l10 8M13 27h9" stroke="#e6c681" stroke-width="2"/><path d="M10 16 5 26 8 28 14 20M23 16 29 24 26 27 21 20" fill="'+cloth+'"/><ellipse cx="17" cy="11" rx="5" ry="6" fill="#c99972"/>'+(eraCaps[era]||eraCaps.ancient)+'<path d="M13 11h2m4 0h2" stroke="#37291e"/><path d="M28 10v29" stroke="#d7bc80" stroke-width="1.5"/><path d="M28 9l3 5-3 3-3-3z" fill="#d9d8c9"/></g></svg>';
}
export function defringeAdvisor(data,w,h){
 const original=new Uint8ClampedArray(data);let changed=false;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,a=original[i+3];if(!a)continue;
 const lo=Math.min(original[i],original[i+1],original[i+2]),hi=Math.max(original[i],original[i+1],original[i+2]);
 if(lo<190||hi-lo>38)continue;
 let open=false,inner=null,best=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h){open=true;continue;}const j=(yy*w+xx)*4;if(original[j+3]<20)open=true;const darkness=255-Math.min(original[j],original[j+1],original[j+2]);if(original[j+3]>220&&darkness>best){best=darkness;inner=j;}}
 if(!open&&a>=245)continue;if(!open&&a>180)continue;
 if(inner!==null&&best>85){for(let k=0;k<3;k++)data[i+k]=original[inner+k];data[i+3]=Math.round(a*.68);}else data[i+3]=Math.round(a*.25);changed=true;
 }
 return changed;
}
