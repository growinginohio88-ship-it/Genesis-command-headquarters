import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../honor-of-empires/web/src/' + f, import.meta.url), 'utf8'), ui = src('ui/game_ui.js'), css = src('ui/final_polish.css'), map = src('ui/map_view.js');
test('buildings and wonders are shown by their picture, never by an emblem', () => {
  assert.doesNotMatch(ui, /bIcon|buildingIcon|art-ic/); assert.match(ui, /worksRow\(\{ art: buildingCardArt\(b\)/); assert.match(ui, /worksRow\(\{ art: wonderArt\(w\)/);
  assert.match(ui, /class="phase6-recruit-row works-row/);
});
test('a name stands out from its description, gains are green and losses red', () => {
  assert.match(css, /\.row \.main>b/); assert.match(css, /sg-up[^}]*#17702f/); assert.match(css, /sg-dn[^}]*#b02414/);
});
test('a battle has one sign on the map, over the city and not on it', () => {
  assert.match(map, /mark\.bounds\.top - 17/); assert.match(map, /this\.ownBattleAt\(b\.territoryId\)\) continue/); /* RC-09: finished battles left the map for the reports button */ assert.doesNotMatch(map, /fillText\('AIR',x,y/);
});
test('the + button opens the management list', async () => {
  assert.match(ui, /quickPanelHtml\(/);
  const { quickSections } = await import('../honor-of-empires/web/src/ui/quick_panel.js'); assert.equal(typeof quickSections, 'function');
});
