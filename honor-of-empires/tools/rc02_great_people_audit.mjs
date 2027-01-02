import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { LEGEND_MANIFEST } from '../web/src/data/legend_manifest.js';
import { normalizeFigureName, TRACK_OF_TRAIT, CAREER_TRACKS, CULTURE_NAMES } from '../web/src/data/great_people.js';
import { legendFor, legendTrait, legendEraEligible } from '../web/src/data/legend_catalog.js';

const eras = ['ancient', 'bronze', 'iron', 'medieval', 'renaissance', 'industrial', 'modern', 'future'];
const ids = new Set(), names = new Set(), errors = [], provisional = [], counts = {};
for (const row of LEGEND_MANIFEST) {
  const fail = reason => errors.push({ id: row.id, name: row.name, reason });
  if (!row.id || ids.has(row.id)) fail('missing or duplicate stable ID');
  if (!row.name || names.has(normalizeFigureName(row.name))) fail('missing or duplicate canonical name');
  ids.add(row.id); names.add(normalizeFigureName(row.name));
  if (!eras.includes(row.homeEra)) fail('invalid home era');
  if (!legendTrait(row) || !TRACK_OF_TRAIT[legendTrait(row)]) fail('unmapped specialty');
  if (legendFor(row.name)?.id !== row.id) fail('canonical lookup does not round-trip');
  if (!CULTURE_NAMES[row.cultureId]) fail('culture has no generated-name pool');
  if (row.fictional && (row.homeEra !== 'future' || eras.slice(0, -1).some(era => legendEraEligible(row, era)))) fail('fictional figure in a historical pool');
  if (!row.fictional && legendEraEligible(row, 'future')) fail('historical figure in future-only pool');
  counts[row.homeEra] = (counts[row.homeEra] || 0) + 1;
  if (!row.fictional && (row.traitBasis === 'description_role' || row.eraBasis === 'source_era_provisional'))
    provisional.push({ id: row.id, name: row.name, traitBasis: row.traitBasis, eraBasis: row.eraBasis });
}
for (const [track, info] of Object.entries(CAREER_TRACKS))
  for (const [band, ranks] of Object.entries(info.ranks))
    if (ranks.length !== 5 || new Set(ranks).size !== 5) errors.push({ track, band, reason: 'career requires five distinct ranks' });
mkdirSync('rc-evidence', { recursive: true });
const report = { figures: LEGEND_MANIFEST.length, counts, errors, provisional,
  scope: 'Data consistency and runtime eligibility. Provisional history is flagged, not certified by a structural audit.' };
writeFileSync('rc-evidence/rc02-great-people-audit.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ figures: report.figures, counts, errors, provisional: provisional.length }, null, 2));
assert.equal(errors.length, 0, 'Great People consistency failures; see audit artifact');
