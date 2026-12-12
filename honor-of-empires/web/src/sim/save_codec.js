/**
 * Save compression (Build 3.8). Campaign saves grow past 1.5 MB of JSON in long games, and the autosave plus three
 * slots share one ~5 MB localStorage quota per site. Saves are stored as LZW over UTF-8 with 15-bit codes, one code
 * per stored character (U+0100–U+80FF: no control characters, no surrogate halves), typically 4–6× smaller.
 * Plain JSON saves from earlier builds still load.
 */
export const SAVE_MAGIC = 'HOE1Z';
const RESET = 256, FIRST = 257, MAX = 32768, BASE = 0x100;
export const MAX_SAVE_INPUT_CHARS=12*1024*1024;
export const MAX_SAVE_OUTPUT_BYTES=48*1024*1024;

export function compressSave(json) {
  const bytes = new TextEncoder().encode(json);
  const dict = new Map(); let next = FIRST;
  const out = []; const chunks = [];
  const flush = () => { if (out.length) { chunks.push(String.fromCharCode.apply(null, out)); out.length = 0; } };
  const emit = (code) => { out.push(BASE + code); if (out.length >= 8192) flush(); };
  if (!bytes.length) return SAVE_MAGIC;
  let w = bytes[0];
  for (let i = 1; i < bytes.length; i++) {
    const k = bytes[i], key = w * 256 + k, hit = dict.get(key);
    if (hit !== undefined) { w = hit; continue; }
    emit(w);
    if (next < MAX) dict.set(key, next++);
    else { emit(RESET); dict.clear(); next = FIRST; }
    w = k;
  }
  emit(w); flush();
  return SAVE_MAGIC + chunks.join('');
}

export function decompressSave(text) {
  if(typeof text!=='string'||text.length>MAX_SAVE_INPUT_CHARS)throw new Error('Save exceeds import size limit');
  if (!text.startsWith(SAVE_MAGIC)) throw new Error('Not a compressed save');
  const prefix = new Int32Array(MAX), suffix = new Uint8Array(MAX), first = new Uint8Array(MAX), len = new Int32Array(MAX);
  for (let i = 0; i < 256; i++) { prefix[i] = -1; suffix[i] = i; first[i] = i; len[i] = 1; }
  let out = new Uint8Array(Math.max(1024,Math.min(MAX_SAVE_OUTPUT_BYTES,text.length*4))), pos = 0;
  const ensure = (n) => { if(!Number.isSafeInteger(n)||n<0||pos+n>MAX_SAVE_OUTPUT_BYTES)throw new Error('Decompressed save exceeds size limit'); if (pos + n > out.length) { const b = new Uint8Array(Math.min(MAX_SAVE_OUTPUT_BYTES,Math.max(out.length * 2, pos + n))); b.set(out); out = b; } };
  const write = (code) => { const n = len[code]; ensure(n); let c = code; for (let i = n - 1; i >= 0; i--) { out[pos + i] = suffix[c]; c = prefix[c]; } pos += n; };
  let next = FIRST, prev = -1;
  for (let i = SAVE_MAGIC.length; i < text.length; i++) {
    const code = text.charCodeAt(i) - BASE;
    if (code === RESET) { next = FIRST; prev = -1; continue; }
    if (code < 0 || code >= MAX) throw new Error('Corrupt save data');
    let firstByte;
    if (code < next && (code < 256 || code >= FIRST)) { write(code); firstByte = first[code]; }
    else if (code === next && prev !== -1) { write(prev); ensure(1); out[pos++] = first[prev]; firstByte = first[prev]; }
    else throw new Error('Corrupt save data');
    if (prev !== -1 && next < MAX) { prefix[next] = prev; suffix[next] = firstByte; first[next] = first[prev]; len[next] = len[prev] + 1; next++; }
    prev = code;
  }
  return new TextDecoder().decode(out.subarray(0, pos));
}

/** Read whatever is stored in a slot: compressed (3.8+) or plain JSON (older builds). */
export function decodeStoredSave(raw) {
  if(typeof raw!=='string'||raw.length>MAX_SAVE_INPUT_CHARS)throw new Error('Save exceeds import size limit');
  return JSON.parse(raw.startsWith(SAVE_MAGIC) ? decompressSave(raw) : raw);
}
