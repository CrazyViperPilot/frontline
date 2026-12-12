// Größengrenze des PRD (Paket „PRD-Größen“): Agenten lesen Themen-Dateien abschnittsweise, aber eine Suche oder ein versehentliches
// Lesen ganzer 40–90-KB-Dateien kostet viel Kontext. Darum hat jede Datei unter docs/prd/ und PRD.md höchstens 40 000 Bytes.
// Ausgenommen sind nur erzeugte Nachschlagedateien (Bereiche <!-- auto:… -->), die in .ignore stehen und damit nicht in der Suche
// auftauchen (ki-konstanten.md: Wert und Bedeutung jeder KI-Konstante stehen auch als Kommentar in der Datendatei).
import test from './formtest.js';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const MAX_BYTES = 40000;
const ROOT = new URL('../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ROOT), 'utf8');
const ignored = () => read('.ignore').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

test('PRD-Größen: .ignore nimmt die erzeugte Nachschlagetabelle docs/prd/ki-konstanten.md von der Suche aus', () => {
  assert.ok(ignored().includes('docs/prd/ki-konstanten.md'),
    '.ignore nennt docs/prd/ki-konstanten.md nicht: Agenten sollen KI-Werte in js/data/ suchen, nicht in der erzeugten Tabelle');
});

test(`PRD-Größen: PRD.md und jede Datei unter docs/prd/ höchstens ${MAX_BYTES} Bytes (außer erzeugten Dateien in .ignore)`, () => {
  const skip = new Set(ignored());
  const files = ['PRD.md', ...readdirSync(new URL('docs/prd/', ROOT)).filter((f) => f.endsWith('.md')).map((f) => 'docs/prd/' + f)];
  assert.ok(files.length >= 10, 'zu wenige Themen-Dateien gefunden: Muster prüfen');
  const big = [];
  for (const file of files) {
    const text = read(file);
    if (skip.has(file)) {
      assert.match(text, /<!-- auto:[\w-]+:start -->/, `${file} steht in .ignore, ist aber keine erzeugte Datei: nur erzeugte Tabellen ausnehmen`);
      continue;
    }
    const bytes = Buffer.byteLength(text, 'utf8');
    if (bytes > MAX_BYTES) big.push(`${file}: ${bytes} Bytes`);
  }
  assert.deepEqual(big, [], `PRD-Dateien über ${MAX_BYTES} Bytes: an einer Abschnittsgrenze (## oder ###) in eine neue Themen-Datei teilen, `
    + 'ganze Abschnitte verschieben, Kopfzeile wie die übrigen, beide Dateien aufeinander verweisen lassen, die neue Datei in der Tabelle '
    + 'von PRD.md verlinken und die Spalte PRD in docs/feature-landkarte.md anpassen');
});
