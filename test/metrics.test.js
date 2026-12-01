// KI-Kennzahlen (tools/metrics.mjs, seit v5.83): Vergleich der Summen über alle Seeds, Fehler nur bei Ausfall; die Referenzdatei passt zu den Seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare, sumSeeds, KEYS, SEEDS } from '../tools/metrics.mjs';

const team = (v) => Object.fromEntries(Object.keys(KEYS).map((k) => [k, v]));

test('metrics: kleine Schwankungen still, Abweichung über 50 % nur Warnung, Ausfall auf 0 ist Fehler; Punkte und Abschüsse sind Rauschen', () => {
  const ref = [team(100), team(100)];
  assert.deepEqual(compare([team(100), team(100)], ref), { errors: [], warnings: [] });
  assert.deepEqual(compare([team(70), team(140)], ref), { errors: [], warnings: [] });
  const now = [team(100), team(100)];
  now[0].steel = 0;
  now[1].mun = 300;
  now[0].points = 0; // Punkte 0: wer verliert, hat keine (kein Ausfall)
  now[1].kills = 5; // Abschüsse schwanken mit dem Spielverlauf: keine Warnung
  const r = compare(now, ref);
  assert.equal(r.errors.length, 1);
  assert.match(r.errors[0], /Blau Stahl 0/);
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /Rot Mun 300/);
  // kleine Zahlen (unter 10) sind Rauschen: 1 statt 4 Stürme warnt nicht
  assert.deepEqual(compare([team(1), team(1)], [team(4), team(4)]), { errors: [], warnings: [] });
});

test('metrics: Summe über die Seeds glättet Ausreißer eines einzelnen Seeds', () => {
  const by = { 3: [team(10), team(10)], 7: [team(30), team(30)] };
  assert.equal(sumSeeds(by, [3, 7])[1].steel, 40);
  assert.equal(sumSeeds(by, [3, 7, 11])[0].mun, 40, 'fehlender Seed zählt nicht');
});

test('metrics: Referenzwerte für jeden Seed und jede Kennzahl', () => {
  const ref = JSON.parse(readFileSync(new URL('../tools/metrics-ref.json', import.meta.url), 'utf8'));
  for (const s of SEEDS) for (const t of [0, 1]) for (const k of Object.keys(KEYS)) assert.equal(typeof ref[s]?.[t]?.[k], 'number', `Seed ${s} Team ${t} ${k}`);
});
