// Regel 7 und Kopfkommentar von js/ui/helptext.js: Zahlen mit Einheit (px, %, s, min, Felder) in den Hilfetexten kommen aus den Daten
// über `${…}`, nicht von Hand (Paket „Kartenspeicher und Hilfezahlen“). Ausnahmen stehen je Datei mit Grund in ALLOWED.
// Neue Zahl im Text: Datenschlüssel einsetzen; ohne Datenquelle → Spielwert nach js/data, sonst hier eintragen und begründen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ALLOWED = {
  'js/ui/helptext.js': [
    '2 Felder', '2 Felder', // Torbreite: Geometrie des Tors (game/cmd/build.js placeGate, je 2 Zellen ein Tor), kein Datenwert
    '60 %', '100 %', '100 %', // Farben der Straßenlast: Anzeigeschwellen in render/citylayer.js (LOAD_TINT), 100 % = volle Kapazität
  ],
  'js/ui/menu/start-html.js': [
    '2 Felder', // Torbreite (wie oben)
  ],
};

/** Text aller Zeichenketten einer Quelldatei; Einschübe `${…}` werden zu „{}“, Kommentare fallen weg. */
export function stringTexts(src) {
  const out = [];
  let i = 0;
  const code = (inside) => {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') {
        while (i < src.length && src[i] !== '\n') i++;
      } else if (c === '/' && d === '*') {
        i = src.indexOf('*/', i + 2) + 2;
      } else if (c === "'" || c === '"') {
        let s = '';
        for (i++; i < src.length && src[i] !== c; i++) {
          if (src[i] === '\\') i++;
          s += src[i];
        }
        i++;
        out.push(s);
      } else if (c === '`') {
        i++;
        out.push(template());
      } else {
        if (inside && c === '{') depth++;
        if (inside && c === '}' && depth-- === 0) {
          i++;
          return;
        }
        i++;
      }
    }
  };
  const template = () => {
    let s = '';
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') {
        s += src[i + 1];
        i += 2;
      } else if (src[i] === '$' && src[i + 1] === '{') {
        i += 2;
        code(true);
        s += '{}';
      } else s += src[i++];
    }
    i++;
    return s;
  };
  code(false);
  return out;
}

// Zahl (auch 1,5) mit Einheit; Zahlen in Wörtern („F-16“, „2 × 2“) zählen nicht
const WITH_UNIT = /(?<![\w$.,-])\d+(?:[.,]\d+)?\s*(?:(?:px|s|min|Sekunden|Minuten|Feldern|Felder|Feld)(?![\wäöüß])|%)/g;

test('Hilfezahlen: Zerleger findet Zahlen nur außerhalb von ${…}', () => {
  const src = 'const a = `Umkreis ${R} px, 80 px ${f(`${x} s`)} 3 s`; // 9 px\nconst b = \'15 Felder\';';
  const got = stringTexts(src).flatMap((s) => [...s.matchAll(WITH_UNIT)].map((m) => m[0]));
  assert.deepEqual(got.sort(), ['15 Felder', '3 s', '80 px'].sort());
});

for (const [file, allowed] of Object.entries(ALLOWED)) {
  test(`Hilfezahlen: ${file} setzt Zahlen mit Einheit aus den Daten ein`, () => {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const found = stringTexts(src).flatMap((s) => [...s.matchAll(WITH_UNIT)].map((m) => m[0].replace(/\s+/g, ' ')));
    assert.deepEqual(found.sort(), [...allowed].sort(), `Zahlen von Hand in ${file} (Datenschlüssel über \${…} einsetzen oder in ALLOWED begründen)`);
  });
}
