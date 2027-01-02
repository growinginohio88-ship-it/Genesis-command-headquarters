/**
 * Painted terrain (Core Build 0.16). A WebGL fragment shader paints the world from two baked textures
 * (tools/build_terrain.py) and adds procedural detail whose finest octave always matches the screen's pixel size:
 * the closer you zoom, the more ridges, valleys, tree clumps and fields appear. Zoomed out it is a soft painted map.
 *
 * Passes (one shader, three outputs, each copied straight onto the 2-D map canvas):
 *   SEA   — the sea: deep to shallow water by distance from the coast, faint swell when zoomed in.
 *   LAND  — painted land everywhere (the map clips it to the territory outlines, so coasts stay crisp).
 *   SHADE — relief only, grey (0.5 = flat), laid over political or other map-mode colours with 'soft-light'.
 * No WebGL → `ready` stays false and the map falls back to flat colours.
 */
import { MAP_WIDTH, MAP_HEIGHT, LATITUDE, TERRAIN_FILES } from '../data/active_map.js';
const f1 = (n) => Number(n).toFixed(2), SIZE = `vec2(${f1(MAP_WIDTH)}, ${f1(MAP_HEIGHT)})`;
const VS = `attribute vec2 a; varying vec2 vPix; uniform vec2 uRes;
void main(){ vPix = (a * 0.5 + 0.5) * uRes; vPix.y = uRes.y - vPix.y; gl_Position = vec4(a, 0.0, 1.0); }`;

const FS = `precision highp float;
varying vec2 vPix;
uniform sampler2D uShade, uData;
uniform vec2 uOrigin;      // world position of the top-left pixel
uniform float uUpp;        // world units per pixel
uniform float uPass;       // 0 sea, 1 land, 2 shade
uniform float uDetail;     // 0..1, how much close-up detail to show
uniform float uRise;       // world units a full-height peak is lifted toward the eye (tilted view)

float hash(vec2 i){ i = mod(i, 1024.0); vec3 q = fract(vec3(i.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// gradient noise (no square cells showing), 0..1
vec2 grd(vec2 i){ float h = hash(i) * 6.2831853; return vec2(cos(h), sin(h)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n = mix(mix(dot(grd(i), f), dot(grd(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
                mix(dot(grd(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(grd(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
  return clamp(0.5 + n * 0.85, 0.0, 1.0); }
const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);
// gradient noise with its exact derivative (value in .x, d/dp in .yz), for lighting the close-up relief per pixel
vec3 noised(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = grd(i), gb = grd(i + vec2(1.0, 0.0)), gc = grd(i + vec2(0.0, 1.0)), gd = grd(i + vec2(1.0, 1.0));
  float va = dot(ga, f), vb = dot(gb, f - vec2(1.0, 0.0)), vc = dot(gc, f - vec2(0.0, 1.0)), vd = dot(gd, f - vec2(1.0, 1.0));
  float k = va - vb - vc + vd;
  return vec3(va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * k,
              ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(vb, vc) - va));
}
vec3 fbmD(vec2 p, float f0, float gain, float ridged){
  float s = 0.0, a = 0.5, t = 0.0, f = f0, fmax = 0.45 / uUpp; vec2 g = vec2(0.0); mat2 M = mat2(1.0);
  for (int k = 0; k < 7; k++){
    float w = clamp(2.0 - f / fmax * 2.0, 0.0, 1.0);
    if (w <= 0.0) break;
    vec3 nd = noised(p * f + float(k) * 17.13);
    float n = 0.5 + 0.85 * nd.x; vec2 dn = 0.85 * nd.yz * f;
    if (ridged > 0.5){ float q = 2.0 * n - 1.0; float r = 1.0 - abs(q); dn = 2.0 * r * (-2.0 * sign(q)) * dn; n = r * r; }
    s += a * w * n; g += a * w * vec2(dot(M[0], dn), dot(M[1], dn)); t += a;
    a *= gain; f *= 2.03; p = ROT * p; M = ROT * M;
  }
  return t > 0.0 ? vec3(s, g) / t : vec3(0.5, 0.0, 0.0);
}
// fractal noise whose octaves stop at the pixel size (no shimmer), so detail grows as you zoom in
float fbm(vec2 p, float f0, float gain, float ridged){
  float s = 0.0, a = 0.5, t = 0.0, f = f0, fmax = 0.45 / uUpp;
  for (int k = 0; k < 7; k++){
    float w = clamp(2.0 - f / fmax * 2.0, 0.0, 1.0);
    if (w <= 0.0) break;
    float n = vnoise(p * f + float(k) * 17.13); p = ROT * p;
    if (ridged > 0.5){ n = 1.0 - abs(2.0 * n - 1.0); n *= n; }
    s += a * w * n; t += a; a *= gain; f *= 2.03;
  }
  return t > 0.0 ? s / t : 0.5;
}
float fbm3(vec2 p, float f){ return (vnoise(p * f) * 0.57 + vnoise(p * f * 2.03 + 5.2) * 0.29 + vnoise(p * f * 4.1 + 9.7) * 0.14); }
vec4 data(vec2 p){ return texture2D(uData, clamp(p / ${SIZE}, vec2(0.0), vec2(1.0))); }
vec4 shadeTex(vec2 p){ return texture2D(uShade, clamp(p / ${SIZE}, vec2(0.0), vec2(1.0))); }
// close-up height: gentle rolls everywhere, sharp ridges in the mountains
vec3 detailH(vec2 p, float mount){
  vec3 g = fbmD(p, 0.8, 0.45, 0.0);
  if (mount < 0.01) return g * 0.05;
  vec3 r = fbmD(p + 31.7, 0.32, 0.47, 1.0);
  return mix(g * 0.05, r * 0.75 + g * 0.06, mount);
}
void main(){
  vec2 p = uOrigin + vPix * uUpp;
  p.x = mod(p.x, ${f1(MAP_WIDTH)}); // same periodic world as the wrapped province geometry
  vec4 D = data(p);
  vec4 S = shadeTex(p);
  float sd = (S.a * 255.0 - 128.0) / 16.0;
  // tilted view: high ground is lifted toward the eye, so mountains stand up from the plain (the coast stays where it is)
  if (uRise > 0.001 && uPass > 0.5){
    float lift = uRise * smoothstep(0.3, 2.5, sd); vec2 q = p;
    for (int i = 0; i < 3; i++){ float hq = data(q).r; q = p + vec2(0.0, lift * hq * hq); }
    D = data(q); vec4 S2 = shadeTex(q); S = vec4(S2.rgb, S.a); p = q;
  }
  float h = D.r * D.r, arid = D.g, forest = D.b;
  float lat = ${f1(LATITUDE[0])} - p.y / ${f1(LATITUDE[1])};
  if (uPass < 0.5){                                     // ── SEA
    float depth = smoothstep(0.0, -9.0, sd);
    vec3 shallow = vec3(0.20, 0.38, 0.47), mid = vec3(0.10, 0.23, 0.34), deep = vec3(0.05, 0.13, 0.22);
    vec3 c = mix(shallow, mid, smoothstep(0.0, 0.35, depth)); c = mix(c, deep, smoothstep(0.35, 1.0, depth));
    float sw = uDetail > 0.0 ? fbm(p * vec2(1.0, 2.2), 1.6, 0.55, 0.0) : 0.5;
    c *= 0.94 + 0.12 * fbm3(p, 0.08) + uDetail * 0.10 * (sw - 0.5);
    c = mix(c, vec3(0.90, 0.95, 1.0), smoothstep(64.0, 80.0, abs(lat)) * 0.55 * (0.7 + 0.3 * fbm3(p, 0.4)));   // pack ice
    gl_FragColor = vec4(c, 1.0); return;
  }
  float mount = smoothstep(0.09, 0.34, h);
  vec3 dh = detailH(p, mount); float d0 = dh.x;
  vec2 grad = dh.yz * (1.1 + 0.55 * mount);   // slope of the close-up relief per world unit, scaled so ridges read strongly and plains stay calm

  vec3 n = normalize(vec3(-grad, 1.0)); vec3 L = normalize(vec3(-0.62, -0.62, 0.48));
  float detailLight = (dot(n, L) - L.z) * uDetail;
  float light = (S.r * 2.0 - 1.0) * 1.15 * (1.0 + 0.4 * mount) + detailLight * 0.85 * (1.0 + 0.3 * mount);
  float canopy = fbm3(p + 7.7, 0.9);
  float fcov = smoothstep(0.46, 0.70, forest + (canopy - 0.5) * 0.5 - mount * 0.3 * d0);
  if (uPass > 1.5){                                     // ── SHADE (relief for the political and other map modes)
    float land = smoothstep(-0.2, 0.2, sd);
    float g = 0.5 + light * 0.42 - fcov * 0.07 * uDetail;
    gl_FragColor = vec4(vec3(mix(0.5, g, land)), 1.0); return;
  }
  // ── LAND: painted colours
  vec2 wq = p + (vec2(fbm3(p, 0.35), fbm3(p + 9.1, 0.35)) - 0.5) * 3.0;   // organic biome edges
  float a2 = clamp(data(wq).g + (fbm3(p, 0.6) - 0.5) * 0.16, 0.0, 1.0);
  float temp = 1.0 - abs(lat) / 72.0 - h * 0.8 + (fbm3(p, 0.3) - 0.5) * 0.08;
  vec3 lush = vec3(0.36, 0.50, 0.21), grass = vec3(0.49, 0.58, 0.28), steppe = vec3(0.72, 0.67, 0.42);
  vec3 sand = vec3(0.87, 0.76, 0.54), redsand = vec3(0.80, 0.60, 0.40), tundra = vec3(0.57, 0.56, 0.45);
  vec3 forestC = vec3(0.23, 0.37, 0.17), taiga = vec3(0.20, 0.31, 0.22), jungle = vec3(0.15, 0.34, 0.13);
  vec3 rock = vec3(0.50, 0.47, 0.43), snow = vec3(0.95, 0.96, 0.98);
  vec3 c = mix(lush, grass, smoothstep(0.10, 0.32, a2));
  c = mix(c, steppe, smoothstep(0.32, 0.58, a2));
  c = mix(c, mix(sand, redsand, fbm3(p, 0.15)), smoothstep(0.6, 0.82, a2));
  // dunes and wind ripples in the deserts, close up
  float dune = sin((p.x * 0.8 + p.y * 2.6) * 2.2 + fbm3(p, 0.5) * 9.0);
  c *= 1.0 + smoothstep(0.7, 0.9, a2) * uDetail * 0.06 * dune;
  c = mix(c, tundra, smoothstep(0.30, 0.12, temp));
  // farmland patchwork on fertile, flat, temperate ground (only close up)
  float fieldMask = smoothstep(0.42, 0.25, a2) * smoothstep(0.5, 0.3, forest) * smoothstep(0.12, 0.04, h) * smoothstep(0.25, 0.4, temp)
                    * smoothstep(0.35, 0.75, fbm3(p, 0.25)) * uDetail;
  if (fieldMask > 0.01){
    float ang = fbm3(p, 0.05) * 6.28; mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 q = rot * p * 2.4; vec2 cell = floor(q); float hv = hash(cell);
    vec3 crop = hv < 0.33 ? vec3(0.66, 0.62, 0.33) : hv < 0.66 ? vec3(0.42, 0.52, 0.24) : vec3(0.55, 0.47, 0.30);
    float edge = smoothstep(0.0, 0.08, min(min(fract(q.x), 1.0 - fract(q.x)), min(fract(q.y), 1.0 - fract(q.y))));
    c = mix(c, mix(c * 0.85, crop, 0.55), fieldMask * mix(0.6, 1.0, edge));
  }
  // forest: canopy clumps, darker in the north, jungle in the wet tropics
  vec3 fc = mix(mix(forestC, jungle, smoothstep(18.0, 6.0, abs(lat))), taiga, smoothstep(0.42, 0.22, temp));
  // tree crowns: clumps of darker and lighter canopy once zoomed in
  float tree = fbm(p + 3.3, 1.6, 0.62, 0.0);
  fc *= mix(1.0, 0.72 + 0.56 * tree, uDetail);
  c = mix(c, fc, fcov * 0.92);
  // rock and snow on the heights; the snow line falls toward the poles
  float ridge = d0 / 0.8;
  c = mix(c, rock, smoothstep(0.22, 0.5, h * 0.8 + ridge * 0.35 * mount + length(grad) * 0.08) * 0.9);
  float snowline = 0.75 * pow(cos(radians(clamp(abs(lat), 0.0, 88.0))), 1.5) + 0.10;
  float sn = smoothstep(snowline - 0.02, snowline + 0.05, h * 0.92 + (ridge - 0.3) * 0.3 * mount + max(0.0, light) * 0.03);
  sn = max(sn, smoothstep(0.08, -0.06, temp));                       // ice caps and polar snow
  c = mix(c, snow, sn);
  // beaches: a thin band of pale sand along warm coasts
  c = mix(c, vec3(0.86, 0.80, 0.62), smoothstep(0.55, 0.0, sd) * smoothstep(0.2, 0.45, temp) * 0.55 * (1.0 - sn));
  // light: warm sun, cool shadow, a painterly variation in tone
  c *= 0.93 + 0.14 * fbm3(p, 0.12);
  vec3 lit = c * (1.0 + light * 0.95);
  lit = mix(lit, lit * vec3(0.72, 0.80, 1.05), clamp(-light, 0.0, 1.0) * 0.6);
  lit += vec3(0.10, 0.08, 0.03) * clamp(light, 0.0, 1.0) * 0.5;
  gl_FragColor = vec4(clamp(lit, 0.0, 1.0), 1.0);
}`;

export class TerrainGL {
  constructor(onReady) {
    this.ready = false; this.canvas = document.createElement('canvas');
    const gl = this.gl = this.canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false })
      || this.canvas.getContext('experimental-webgl');
    this.onReady = onReady; this.generation = 0;
    if (!gl) return;
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ready = false; this.generation++; this.onReady?.(); });
    this.canvas.addEventListener('webglcontextrestored', () => this.initialize());
    this.initialize();
  }
  initialize() {
    const gl=this.gl, generation=++this.generation;
    this.ready=false;
    if(!gl||gl.isContextLost())return;
    try {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); this.pr = pr;
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = Object.fromEntries(['uShade', 'uData', 'uOrigin', 'uUpp', 'uPass', 'uDetail', 'uRes', 'uRise'].map(n => [n, gl.getUniformLocation(pr, n)]));
      gl.uniform1i(this.u.uShade, 0); gl.uniform1i(this.u.uData, 1);
    } catch (e) { console.warn('terrain shader unavailable', e); this.onReady?.(); return; }
    let left = 2;
    const load = (unit, file) => {
      const img = new Image();
      img.onerror=()=>{if(generation===this.generation){this.ready=false;this.generation++;this.onReady?.();}};
      img.onload = () => {
        if(generation!==this.generation||gl.isContextLost())return;
        try {
        const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if(gl.getError()!==gl.NO_ERROR)throw new Error('Terrain texture upload failed');
        if (--left === 0) { this.ready = !gl.isContextLost(); this.onReady?.(); }
        }catch(e){this.ready=false;this.generation++;console.warn('Terrain texture unavailable',e);this.onReady?.();}
      };
      img.src = new URL('../data/' + file, import.meta.url).href;
    };
    load(0, TERRAIN_FILES[0]); load(1, TERRAIN_FILES[1]);
  }
  /** Render one pass for a view: w×h pixels, top-left at world (x0, y0), `upp` world units per pixel. */
  render(pass, w, h, x0, y0, upp, detail, rise = 0) {
    const gl = this.gl; if (!this.ready || !gl || gl.isContextLost()) return null;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    if(gl.drawingBufferWidth!==w||gl.drawingBufferHeight!==h||gl.isContextLost())return null;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u.uRes, w, h); gl.uniform2f(this.u.uOrigin, x0, y0); gl.uniform1f(this.u.uUpp, upp);
    gl.uniform1f(this.u.uPass, pass); gl.uniform1f(this.u.uDetail, detail); gl.uniform1f(this.u.uRise, rise);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return gl.isContextLost()?null:this.canvas;
  }
}
export const PASS = { SEA: 0, LAND: 1, SHADE: 2 };
