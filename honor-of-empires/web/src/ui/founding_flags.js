import { enrichFoundingDrawing } from './founding_flag_detail.js';
/** Approved fictional founding banners, adapted from the CEO's six-banner concept.
 * Flat textile vector artwork (360×240 logical units) for crisp 3:2 flags at map scale.
 * No external images, embedded fonts, filters, or document-global SVG IDs. */
const path=(d,fill,extra='')=>`<path d="${d}" fill="${fill}"${extra}/>`;
const line=(d,ink,w)=>path(d,'none',` stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const circle=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const mirror=s=>`<g transform="translate(360 0) scale(-1 1)">${s}</g>`;
const gold='#e5b85c',silver='#e0ded3',ivory='#eee2c7',red='#9c2527';
function stag(){
 const antler=path('M174 111Q137 106 113 89Q87 73 85 48L95 34Q89 58 108 71L105 43L116 35Q115 69 132 78L129 48L141 55Q141 87 161 90L157 63L168 73L173 96Z',gold);
 const leaf=path('M95 190Q76 175 58 173Q63 184 82 188Q63 190 65 200Q80 202 95 190M106 179Q98 164 82 153Q77 165 100 178Q81 173 82 186Q94 189 106 179M117 163Q112 146 100 138Q96 151 112 163Q94 158 97 171Q108 174 117 163',gold)+line('M72 205Q111 194 126 149',gold,4);
 return antler+mirror(antler)+path('M172 105L151 92 126 95 140 114 162 119 158 143 165 164 180 181 195 164 202 143 198 119 220 114 234 95 209 92 188 105 180 101Z',gold)+path('M162 128L175 134 166 139ZM198 128L185 134 194 139ZM174 157Q180 153 186 157L180 165Z','#38513b')+leaf+mirror(leaf);
}
function spears(){
 const spear=path('M180 27L196 75 185 70 185 206 175 206 175 70 164 75Z',gold);
 return `<g transform="rotate(-25 180 198)">${spear}</g>${spear}<g transform="rotate(25 180 198)">${spear}</g>`+path('M174 205Q145 161 69 151Q137 176 174 205M186 205Q215 161 291 151Q223 176 186 205',gold);
}
function mountain(){
 return path('M50 140L116 62 137 84 181 30 223 80 244 61 310 140 250 100 242 90 223 115 181 57 143 113 117 88Z',silver)+path('M96 142L131 142 157 163 180 143 204 163 230 142 264 142 219 150 204 181 180 161 157 181 141 150Z',silver)+line('M132 171L180 208 228 171 180 135 132 171Z',silver,6)+line('M156 171L180 189 204 171 180 153 156 171Z',silver,4);
}
function sun(){
 const rays=Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30} 180 120)">${path('M167 73Q174 58 180 28Q184 61 193 73Z',red)}</g>`).join('');
 return rays+circle(180,120,51,red)+circle(180,120,43,ivory)+circle(180,120,36,red)+path('M180 91L209 120 180 149 151 120Z',ivory)+path('M180 104L196 120 180 136 164 120Z',red);
}
function bear(){
 const body=path('M64 169Q68 141 93 125Q105 102 133 102L171 93Q191 89 211 105L236 111 247 102 259 103 264 112 282 119 301 126 299 134 281 139 252 137 231 154 218 179 234 190 233 197 208 197 195 184 199 155 176 155 168 174 172 194 147 194 141 184 144 158 118 154 107 174 105 194 80 194 75 183 82 159 71 172Z',silver);
 return path('M180 26L184 43 201 47 184 51 180 68 176 51 159 47 176 43Z',silver)+path('M86 18Q42 46 90 73Q115 92 102 111Q135 87 104 67Q68 46 86 18M272 17Q236 37 265 57Q303 75 279 101Q323 75 282 50Q257 33 272 17','#78a9bd')+body+circle(269,122,2.4,'#202d3d')+path('M54 207L104 190 132 205 173 190 206 206 253 194 306 209Z',silver);
}
function trident(){
 return path('M180 29L190 53 185 49 185 121Q205 125 219 108L226 83 219 88 232 59 246 90 237 84 231 114Q219 137 185 137V194H175V137Q141 137 129 114L123 84 114 90 128 59 141 88 134 83 141 108Q155 125 175 121V49L170 53Z',gold)+path('M49 159Q101 124 145 162Q181 188 215 156Q255 126 311 159Q262 144 226 172Q184 205 144 177Q103 146 49 159M76 187Q115 160 155 196Q180 217 218 191Q254 168 285 187Q252 180 223 203Q183 232 150 208Q117 181 76 187',gold);
}
const DESIGNS=Object.freeze({
 'Woodland People':['#174732',gold,'braid',stag],
 'Plains People':['#851c25',gold,'diamonds',spears],
 'Mountain People':['#21477e',silver,'braid',mountain],
 'Desert People':['#d9bb85',red,'steps',sun],
 'Arctic People':['#233346',silver,'chevrons',bear],
 'Coastal People':['#135464',gold,'scroll',trident]
});
function border(kind,ink){
 const side=kind==='steps'?path('M12 8H32V35H21V63H32V91H21V119H32V147H21V175H32V203H21V232H12Z',ink):kind==='scroll'?Array.from({length:4},(_,i)=>line(`M28 ${16+i*56}Q9 ${23+i*56} 18 ${39+i*56}Q34 ${51+i*56} 25 ${58+i*56}`,ink,6)).join(''):Array.from({length:4},(_,i)=>kind==='braid'?line(`M15 ${9+i*56}L30 ${30+i*56} 15 ${51+i*56}M30 ${9+i*56}L15 ${30+i*56} 30 ${51+i*56}`,ink,4):kind==='chevrons'?line(`M14 ${11+i*56}L30 ${30+i*56} 14 ${49+i*56}`,ink,5):line(`M22 ${9+i*56}L32 ${30+i*56} 22 ${51+i*56} 12 ${30+i*56}Z`,ink,4)).join('');
 return rect(0,0,360,6,ink)+rect(0,234,360,6,ink)+rect(0,0,5,240,ink)+rect(355,0,5,240,ink)+side+mirror(side);
}
const drawings=new Map(); // at most twelve immutable culture/detail variants
export function foundingFlagDrawing(people,detailed=false){
 if(!Object.hasOwn(DESIGNS,people))return '';
 const key=people+'|'+(detailed?'large':'compact');
 if(drawings.has(key))return drawings.get(key);
 const [field,ink,style,charge]=DESIGNS[people];
 const base=`<g transform="scale(.1)">${rect(0,0,360,240,field)}${border(style,ink)}${charge()}${path('M0 6H12L24 234H0ZM339 6H352L360 234H348Z','#000',' opacity=".10"')}</g>`;
 const drawing=detailed?enrichFoundingDrawing(people,base):base;
 drawings.set(key,drawing);return drawing;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function foundingFlagMarkup(people,size='lg',name=people){
 const drawing=foundingFlagDrawing(people,size==='lg');if(!drawing)return '';
 return `<span class="hoe-flag ${esc(size)}" title="${esc(name)}" data-founding-flag="${esc(people)}"><svg viewBox="0 0 36 24" aria-hidden="true">${drawing}</svg></span>`;
}
/** Only an unnamed-by-roster founding player realm gets this default. Other
 * generated nations, named historical realms, transformed identities and
 * custom banners retain their own art and map ownership colours. */
export function isFoundingBanner(entity){
 return !!(entity?.isPlayer&&!entity.isTribe&&!entity.customBanner&&!entity.nodeId&&!entity.rosterId&&!entity.nationId&&!entity.historicalRealmId&&!entity.proceduralRealm&&!entity.flagDescription&&!entity.flag&&Object.hasOwn(DESIGNS,entity.people));
}
