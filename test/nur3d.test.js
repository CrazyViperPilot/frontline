// Aussehen nur in 3D (CLAUDE.md Regel 12, Pakete „Rest nach 3D“ und „Alte Maler entfernen“): Gebäude, Einheiten, Props, Natur und
// Effekte baut allein js/render3d/; die gemalten Iso-Maler gibt es nicht mehr. In js/render/ bleiben nur Daten (Pläne, Maße, Farben,
// Körperlisten), die Bodenschicht (Texturen für den 3D-Boden), Schatten für „Schatten Aus“ und die Oberfläche (Balken, Marken, Schilder).
// Wächst die Liste der …Iso-Exporte, ist dort wieder ein Maler dazugekommen: stattdessen Geometrie in js/render3d/ bauen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../js/render/', import.meta.url));
const MSG = 'Neues Aussehen nur in 3D (CLAUDE.md Regel 12): Geometrie in js/render3d/ bauen, keinen Iso-Maler in js/render/';

test('die alten Maler-Dateien sind weg', () => {
  for (const f of ['milbuild.js', 'airbase.js', 'isosprites.js']) assert.ok(!existsSync(dir + f), `${f} ist wieder da`);
});

test('js/render exportiert keine neuen …Iso-Maler (nur Schatten und Brückengischt)', () => {
  const found = [];
  const walk = (d) => {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      if (n.isDirectory()) walk(d + n.name + '/');
      else if (n.name.endsWith('.js')) for (const m of readFileSync(d + n.name, 'utf8').matchAll(/^export (?:async )?function (\w+Iso)\b/gm)) found.push(m[1]);
    }
  };
  walk(dir);
  const ALLOWED = ['drawBaleShadowIso', 'drawBenchShadowIso', 'drawBridgeIso', 'drawMapCarShadowIso', 'drawPropShadowIso', 'drawUnitShadowIso', 'natureShadowIso'];
  assert.deepEqual(found.filter((n) => !ALLOWED.includes(n)).sort(), [], MSG);
});
