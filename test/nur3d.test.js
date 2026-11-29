// Neues Aussehen nur in 3D (CLAUDE.md Regel 12, Paket „Rest nach 3D“): Die gemalten Maler in js/render/ sind nur noch der Rückfall
// ohne WebGL und bekommen keine neuen Arten mehr. Neue Gebäude, Werke, Teilarten bauen allein ihre 3D-Geometrie (js/render3d/); im
// Rückfall zeigen sie einen Platzhalter. Dieser Test hält die Listen der gemalten Arten fest; wächst eine, ist dort ein Maler dazugekommen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = (f) => readFileSync(fileURLToPath(new URL(`../js/render/${f}`, import.meta.url)), 'utf8');
const between = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const MSG = 'Neues Aussehen nur in 3D (CLAUDE.md Regel 12): Geometrie in js/render3d/ statt eines Malers; der Rückfall zeigt einen Platzhalter';

test('Militärgebäude: gemalt nur die alten Typen (milbuild.js)', () => {
  const body = between(src('milbuild.js'), 'function paintIsoMil(', '\n}\n');
  const cases = [...body.matchAll(/case '([a-z]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(cases, ['aa', 'drill', 'fob', 'gate', 'mortar', 'phalanx', 'tower', 'wall'], MSG);
});

test('Werke und 1 × 1-Häuser: gemalt nur die alten Arten (works.js, townhouses.js)', () => {
  assert.deepEqual([...new Set(between(src('works.js'), 'const ISO = {', '}').slice('const ISO = {'.length).match(/[a-z]+/g))].sort(), ['bm', 'fuel', 'kero', 'mun', 'power', 'steel'], MSG);
  const town = [...between(src('townhouses.js'), 'const ISO = {', '};').matchAll(/^\s+([a-z]+):/gm)].map((m) => m[1]).sort();
  assert.deepEqual(town, ['com', 'dc', 'heliport', 'hospital', 'market', 'res'], MSG);
});

test('Großbauten: gemalt nur die alten Teilarten (bigbuild.js drawBigPart)', () => {
  const body = between(src('bigbuild.js'), 'export function drawBigPart(', '\n}\n');
  const types = [...new Set([...body.matchAll(/p\.t [!=]== '([a-z]+)'/g)].map((m) => m[1]))].sort();
  assert.deepEqual(types, ['ab', 'box', 'cyl', 'flag'], MSG);
});
