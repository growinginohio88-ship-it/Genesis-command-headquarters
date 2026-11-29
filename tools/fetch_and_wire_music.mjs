#!/usr/bin/env node
/**
 * Honor of Empires — Build 4.1 Music Fetcher & Auto-Wirer
 * Usage: node tools/fetch_and_wire_music.mjs [--no-normalize]
 *
 * 1. Downloads all 32 CC-BY 4.0 tracks listed in music_manifest.json into src/audio/music/
 * 2. Loudness-normalizes to -18 LUFS, encoded as 40 kbps Opus in WebM like the rest of the soundtrack (keeps the app under 100 MB) (if ffmpeg is installed)
 * 3. Idempotently wires every downloaded track into PLAYLISTS in src/ui/music.js
 */
import { readFile, writeFile, mkdir, stat, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = new URL('../', import.meta.url).pathname;
const musicDir = join(root, 'src/audio/music');
const manifestPath = join(root, 'music_manifest.json');
const musicJsPath = join(root, 'src/ui/music.js');
const skipNorm = process.argv.includes('--no-normalize');

await mkdir(musicDir, { recursive: true });
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
console.log(`Loaded ${manifest.tracks.length} tracks. ffmpeg normalization: ${hasFfmpeg ? 'ON (-18 LUFS, Opus 40k)' : 'OFF'}`);

const okTracks = [];
const failed = [];

async function exists(p) { try { const st = await stat(p); return st.size > 16384; } catch { return false; } }

for (const tr of manifest.tracks) {
  const dest = join(musicDir, `${tr.slug}.webm`);
  if (await exists(dest)) {
    console.log(`  [SKIP] ${tr.slug}.webm (already present)`);
    okTracks.push(tr);
    continue;
  }
  const tmp = dest + '.raw.mp3';
  try {
    const res = await fetch(tr.url, { headers: { 'User-Agent': 'HonorOfEmpiresBuildTool/4.1' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 16384) throw new Error(`Too small (${buf.length} bytes)`);
    await writeFile(tmp, buf);
    if (hasFfmpeg) {
      const ff = spawnSync('ffmpeg', ['-y', '-i', tmp, ...(skipNorm ? [] : ['-af', 'loudnorm=I=-18:TP=-1.5:LRA=11']), '-vn', '-c:a', 'libopus', '-b:a', '40k', '-vbr', 'constrained', '-application', 'audio', '-ar', '48000', dest], { stdio: 'ignore' });
      if (ff.status === 0) { await unlink(tmp); }
      else { throw new Error('ffmpeg could not convert the track to Opus'); }
    } else {
      throw new Error('ffmpeg (with libopus) is required: the game plays Opus/WebM music');
    }
    console.log(`  [OK]   ${tr.slug}.webm (${tr.title})`);
    okTracks.push(tr);
  } catch (err) {
    try { await unlink(tmp); } catch {}
    console.error(`  [FAIL] ${tr.slug}.webm (${tr.url}): ${err.message}`);
    failed.push(tr);
  }
}

// Auto-wire all downloaded tracks into src/ui/music.js PLAYLISTS (idempotent)
let js = await readFile(musicJsPath, 'utf8');
let added = 0;
for (const tr of okTracks) {
  if (js.includes(`'${tr.slug}'`)) continue;
  const entry = `T('${tr.slug}', '${tr.title.replace(/'/g, "\\'")}')`;
  const era = tr.era;
  const mood = tr.mood;
  const re = new RegExp(String.raw`(${era}:\s*\{[\s\S]*?${mood}:\s*\[)([^\]]*)(\])`);
  if (!re.test(js)) { console.warn(`Could not locate PLAYLISTS.${tr.era}.${tr.mood}`); continue; }
  js = js.replace(re, (_, pre, body, post) => `${pre}${body.trim() ? body.trim() + ', ' : ''}${entry}${post}`);
  added++;
}
if (added > 0) {
  await writeFile(musicJsPath, js, 'utf8');
  console.log(`Wired ${added} new track(s) into src/ui/music.js.`);
} else {
  console.log('src/ui/music.js already up to date.');
}

// Keep in-game credits synchronized with tracks that are actually present.
const indexPath = join(root, 'index.html');
let html = await readFile(indexPath, 'utf8');
const creditMatch = html.match(/(<p class=\"tracklist\">)([\s\S]*?)(<\/p>)/);
if (creditMatch) {
  let list = creditMatch[2];
  let creditAdded = 0;
  for (const tr of okTracks) {
    if (list.includes(tr.title)) continue;
    list += (list.trim() ? ' · ' : '') + tr.title;
    creditAdded++;
  }
  if (creditAdded) {
    html = html.replace(creditMatch[0], creditMatch[1] + list + creditMatch[3]);
    await writeFile(indexPath, html, 'utf8');
    console.log(`Added ${creditAdded} available track title(s) to in-game credits.`);
  }
}

const creditPath = join(root, 'src/audio/music/KEVIN_MACLEOD_CC_BY_4.0_CREDITS.md');
const creditRows = okTracks.map(tr => `| ${tr.era} | ${tr.mood} | ${tr.title} | ${tr.isrc || '—'} | [Incompetech MP3](${tr.url}) |`);
if (okTracks.length) {
  const creditText = [
    '# Kevin MacLeod music attribution', '',
    'Kevin MacLeod (incompetech.com), licensed under Creative Commons Attribution 4.0 International (CC BY 4.0).', '',
    'Attribution: “Track title” Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 — https://creativecommons.org/licenses/by/4.0/', '',
    '| Era | Mood | Track | ISRC | Source |', '|---|---|---|---|---|', ...creditRows, ''
  ].join('\n');
  await writeFile(creditPath, creditText, 'utf8');
}

console.log(`Done: ${okTracks.length}/${manifest.tracks.length} tracks ready, ${failed.length} failed.`);
if (failed.length) process.exitCode = 1;
