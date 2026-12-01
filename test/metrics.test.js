// KI-Kennzahlen (tools/metrics.mjs, seit v5.83): Vergleich der Summen über alle Seeds, Fehler nur bei Ausfall; die Referenzdatei passt zu den Seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare, sumSeeds, coverOf, coverCount, compareCover, KEYS, SEEDS, COVER } from '../tools/metrics.mjs';
import { AI_GAPS } from '../tools/ai-gaps.mjs';
import { UNITS } from '../js/data/units.js';
import { BUILDINGS } from '../js/data/buildings.js';
import { KINDS } from '../js/data/citykinds.js';
import { COMMANDS } from '../js/game/commands.js';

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

test('KI-Abdeckung: sicher genutzte Typen (≥ 2 Seeds) fallen nur mit Fehler weg, seltene und neue sind ein Hinweis', () => {
  const cov = (units) => [{ cover: { units, buildings: [], kinds: [], cmds: [] } }];
  const ref = { 3: cov(['tank', 'ifv']), 7: cov(['tank']) };
  assert.deepEqual(coverOf(ref, [3, 7]).units, ['ifv', 'tank']);
  const now = { 3: cov(['sam']), 7: cov([]) };
  const r = compareCover(coverCount(now, [3, 7]), coverCount(ref, [3, 7]));
  assert.deepEqual(r.lost, ['Einheit tank'], 'auf beiden Seeds genutzt, jetzt nicht: Fehler');
  assert.deepEqual(r.faded, ['Einheit ifv'], 'nur auf einem Seed: Hinweis');
  assert.deepEqual(r.gained, ['Einheit sam']);
});

test('KI-Abdeckung: jede Einheit, jedes Gebäude, jede Stadtzellenart und jeder Befehl nutzt die KI oder steht mit Grund in AI_GAPS', () => {
  const ref = JSON.parse(readFileSync(new URL('../tools/metrics-ref.json', import.meta.url), 'utf8'));
  const cover = coverOf(ref, SEEDS);
  const all = { units: Object.keys(UNITS), buildings: Object.keys(BUILDINGS), kinds: KINDS, cmds: Object.keys(COMMANDS) };
  for (const k of Object.keys(COVER)) {
    const used = new Set(cover[k]);
    for (const x of all[k]) {
      const gap = AI_GAPS[k][x];
      // „selten“ darf in der Referenz auftauchen (seltene Typen kommen und gehen); „nie“ und „ui“ nicht
      if (used.has(x)) assert.ok(gap === undefined || gap === 'selten', `${COVER[k]} ${x}: die KI nutzt es, in AI_GAPS (tools/ai-gaps.mjs) als ${gap}: streichen oder „selten“`);
      else assert.ok(['selten', 'nie', 'ui'].includes(gap), `${COVER[k]} ${x}: KI nutzt es nie (npm run metrics); KI beibringen oder in AI_GAPS eintragen`);
    }
    for (const x of Object.keys(AI_GAPS[k])) assert.ok(all[k].includes(x), `AI_GAPS.${k}.${x} gibt es nicht (mehr)`);
  }
});
