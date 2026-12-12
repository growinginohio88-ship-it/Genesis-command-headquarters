import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ui = readFileSync(new URL('../honor-of-empires/web/src/ui/game_ui.js', import.meta.url), 'utf8');
const saves = readFileSync(new URL('../honor-of-empires/web/src/sim/save_repository.js', import.meta.url), 'utf8');

test('protected era milestones are never exposed in player-facing save UI', () => {
  assert.doesNotMatch(ui, /getMilestones|listMilestones|MILESTONE SAVES|ERA MILESTONES/i);
  const start = ui.indexOf('async openSaveLoad()');
  assert.ok(start >= 0, 'campaign save menu must exist');
  const end = ui.indexOf('\n  openGameOptions()', start + 1);
  assert.ok(end > start, 'save menu must be isolated from unrelated advisor options');
  const menu = ui.slice(start, end < 0 ? ui.length : end);
  assert.match(menu, /getManualSlots\(\)/);
  assert.match(menu, /getAutosaves\(\)/);
  assert.doesNotMatch(menu, /saveRepository\.list\(/);
  assert.match(menu, /10 MANUAL SLOTS/);
  assert.doesNotMatch(menu, /milestone/i);
});

test('milestones remain internal protected records, separate from player save listings', () => {
  assert.match(saves, /saveMilestone\(session, eraId\)/);
  assert.match(saves, /AUTOSAVE_IDS/);
  assert.match(saves, /MANUAL_IDS/);
  assert.match(saves, /async getAutosaves\(\)/);
  assert.match(saves, /async getManualSlots\(\)/);
  assert.doesNotMatch(saves, /getMilestones\(|listMilestones\(/);
  assert.match(saves, /preserveExisting:\s*true/);
});
