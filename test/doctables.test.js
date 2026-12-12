// Die Wertetabellen des PRD (docs/prd/, seit v5.79) müssen zur Config passen (erzeugt mit `npm run docs`, tools/doc-tables.mjs).
import test from './formtest.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyAll } from '../tools/doc-tables.mjs';
import * as AI from '../js/data/ai.js';
import { CITY } from '../js/data/city.js';
import { BALANCE } from '../js/data/balance.js';

test('PRD-Tabellen sind aktuell (sonst: npm run docs)', () => {
  for (const [path, { before, after }] of Object.entries(applyAll())) {
    assert.ok(after === before, `${path}: Tabellen passen nicht mehr zu js/data/: \`npm run docs\` ausführen`);
  }
});

// Paket „KI-PRD gliedern“: docs/prd/ki-konstanten.md nennt jede Konstante aus js/data/ai.js, jeden Schlüssel von CITY.ai und
// BALANCE.difficulty je in einer eigenen Tabellenzeile (die Tabellen sind erzeugt, der Test oben prüft, dass sie aktuell sind).
test('KI-Konstanten: jeder KI-Wert hat eine Zeile in docs/prd/ki-konstanten.md', () => {
  const text = readFileSync(new URL('../docs/prd/ki-konstanten.md', import.meta.url), 'utf8');
  const rows = new Set([...text.matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]));
  const keys = [...Object.keys(AI), ...Object.keys(CITY.ai), ...Object.keys(BALANCE.difficulty.normal)];
  assert.deepEqual(keys.filter((k) => !rows.has(k)), [], 'KI-Werte ohne Tabellenzeile: `npm run docs` ausführen');
  assert.ok(Object.keys(AI).length > 400, 'zu wenige Exporte aus js/data/ai.js gefunden');
});
