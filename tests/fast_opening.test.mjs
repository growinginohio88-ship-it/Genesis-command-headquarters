/** The opening menu must not draw and load everything in one go: on a slow phone that froze the app for seconds. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const web = new URL('../honor-of-empires/web/', import.meta.url);
const read = f => readFileSync(new URL(f, web), 'utf8');

test('the menu buttons wait and are let in one at a time', () => {
  const html = read('index.html');
  assert.equal(html.match(/class="plaque[^"]*\brise wait"/g)?.length, 7);
  assert.match(html, /\.rise\.wait\{ visibility:hidden/);
  assert.match(html, /classList\.remove\('wait'\);requestAnimationFrame/);
});
test('the velvet behind the menu is a ready picture, not a blur worked out on the phone', () => {
  for (const f of ['src/ui/menu_polish.css', 'src/ui/campaign_setup.css']) {
    assert.match(read(f), /menu_velvet\.webp/); assert.doesNotMatch(read(f), /menu_velvet\.svg/);
  }
  assert.equal(readFileSync(new URL('src/assets/ui/menu_velvet.webp', web)).subarray(8, 12).toString(), 'WEBP');
});
test('nation cards and their flags are built when the nation page opens, not at the start', () => {
  const js = read('src/ui/main.js');
  assert.match(js, /\nrenderNationChoices\(false\);\n/);
  assert.match(js, /\$\('setup-next'\)\.addEventListener\('click', \(\) => \{[^\n]*renderNationChoices\(\);/);
});
