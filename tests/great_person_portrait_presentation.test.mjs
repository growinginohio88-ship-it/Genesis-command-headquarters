import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('honor-of-empires/web/src/ui/game.css', 'utf8');
const forge = readFileSync('honor-of-empires/web/src/ui/portrait_forge.js', 'utf8');

test('Great Person portrait frames use the Art Bible 3:4 portrait composition', () => {
  assert.match(css, /\.gp-frame\s*\{[^}]*width:\s*48px;[^}]*height:\s*64px;[^}]*aspect-ratio:\s*3\s*\/\s*4/s);
  assert.match(css, /\.gp-frame\.sm\s*\{[^}]*width:\s*34px;[^}]*height:\s*45px;[^}]*aspect-ratio:\s*3\s*\/\s*4/s);
  assert.match(css, /\.gp-frame img\s*\{[^}]*object-fit:\s*cover;[^}]*object-position:\s*center 34%/s);
});

test('all six foundational culture groups retain deterministic 17-face portrait routing', () => {
  for (const group of ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic']) {
    assert.ok(forge.includes(`'${group}'`), `${group} remains a supported portrait group`);
  }
  assert.match(forge, /faceIdx = \(h % 17\) \+ 1/);
});
