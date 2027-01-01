/** Optional embroidered finish for large founding banners. Pure SVG, no raster
 * textures, filters, global IDs or animation. Small markers keep the approved art. */
const line=(d,ink,w=1.8,opacity=.8)=>`<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" opacity="${opacity}"/>`;
const fill=(d,ink,opacity=1)=>`<path d="${d}" fill="${ink}" opacity="${opacity}"/>`;
const flip=s=>`<g transform="translate(360 0) scale(-1 1)">${s}</g>`;
const mirror=s=>s+flip(s);
const gold='#fff0b5',shade='#986526',silver='#ffffff',steel='#768ba0';
const DETAILS=Object.freeze({
 'Woodland People':()=>mirror(line('M91 48Q90 73 118 87L146 99 171 105M111 47Q111 73 129 82M135 59Q135 80 157 94M144 99L153 111 166 114M166 120Q161 144 175 158M165 145L172 150M71 201Q103 185 121 151M81 176L92 185M101 161L108 172',shade,2.1,.9)+line('M96 58Q105 78 129 88M143 71L152 89M171 108L174 118M166 134L171 142',gold,1.6,.85))+line('M180 109L180 139M177 168L180 174 183 168',gold,2,.85),
 'Plains People':()=>{const etch=line('M180 34L180 66M179 77V193',shade,2,.9)+line('M176 81V193M176 45L171 66',gold,1.6,.9)+line('M175 89H185M175 93H185M175 97H185M175 183H185M175 188H185',shade,1.6,.95);return `<g transform="rotate(-25 180 198)">${etch}</g>${etch}<g transform="rotate(25 180 198)">${etch}</g>`+mirror(line('M86 158Q134 173 167 199',shade,2,.85));},
 'Mountain People':()=>line('M52 137L116 69 137 91 181 37 223 87 244 68 308 137M181 57L180 46M117 88L117 76M244 81L244 91M143 150L157 172 180 153 204 172 219 150',silver,2,.9)+line('M75 127L116 80M149 106L181 48 216 100M246 74L289 126M136 171L180 202 224 171 180 141 136 171Z',steel,1.8,.9),
 'Desert People':()=>Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30} 180 120)">${line('M180 38L180 66','#e9bb84',1.5,.95)}${fill('M180 77L185 85 180 90 175 85Z','#e9bb84')}</g>`).join('')+line('M180 71A49 49 0 1 1 179.9 71M180 87L213 120 180 153 147 120Z','#f6dbad',2,.9),
 'Arctic People':()=>line('M77 156Q97 128 115 123Q155 98 193 104L233 118M103 142Q121 134 140 138M139 154Q156 142 175 145M177 126Q197 115 215 127M201 153L208 171 208 187M246 114L260 109M276 132L293 130M84 184L97 185M151 185L165 185M214 189L228 193',steel,2.3,.95)+line('M109 115Q137 105 170 100M208 109L236 115M69 205L105 195 132 209 173 196 206 211 253 200 290 209',silver,1.8,.9)+line('M86 37Q74 53 93 66M272 30Q262 42 278 56','#bbdbe4',1.8,.85),
 'Coastal People':()=>mirror(line('M178 55V119M128 70L131 92 141 115Q155 129 176 128M178 141V190M58 157Q102 139 146 168Q160 181 178 180M84 185Q115 176 151 202Q167 212 178 212',shade,2,.95)+line('M175 55V113M125 82L130 106Q141 123 161 127M67 152Q101 138 130 154',gold,1.6,.9))
});
const cloth=()=>fill('M36 0H112Q89 66 112 120T112 240H36Q58 170 36 120T36 0Z','#000',.085)+fill('M111 0H146Q126 60 146 120T146 240H111Q126 180 111 120T111 0Z','#fff',.065)+fill('M237 0H274Q258 65 274 120T274 240H237Q254 170 237 120T237 0Z','#000',.075)+fill('M296 0H330Q308 65 330 120T330 240H296Q316 180 296 120T296 0Z','#fff',.06);
function stitching(){
 const top=Array.from({length:27},(_,i)=>`M${37+i*11} 11h5`).join(' ');
 return `<g opacity=".65">${line('M35 8H325M35 232H325','#140e09',1.4,.8)}${line(top,'#fff4d4',1.7,1)}<g transform="translate(0 240) scale(1 -1)">${line(top,'#fff4d4',1.7,1)}</g>${mirror(line('M8 9V231M34 10V230','#100e0a',1.4,.8))}</g>`;
}
/** Add the finish to trusted, deterministic renderer output. The original field,
 * emblem, borders and 36×24 viewBox remain unchanged. */
export function enrichFoundingDrawing(people,drawing){
 if(!drawing||!Object.hasOwn(DETAILS,people))return drawing;
 const fieldEnd=drawing.indexOf('/>'),end=drawing.lastIndexOf('</g>');
 if(fieldEnd<0||end<fieldEnd)return drawing;
 return drawing.slice(0,fieldEnd+2)+`<g data-flag-finish="cloth">${cloth()}</g>`+drawing.slice(fieldEnd+2,end)+`<g data-flag-finish="engraving">${DETAILS[people]()}${stitching()}</g>`+drawing.slice(end);
}
