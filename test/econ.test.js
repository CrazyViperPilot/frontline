// Messwerkzeug Wirtschaft (tools/econ.mjs): ein kurzer Lauf liefert je Team alle Kennzahlen; --set ändert Datenwerte, Vergleich je Minute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runSeed, parseArgs, applySets, compareRuns, format, bookSummary, BAND_GOODS } from '../tools/econ.mjs';
import { IN_KEYS, OUT_KEYS } from '../js/game/ledger.js';
import { CITY } from '../js/data/city.js';

test('econ: runSeed mit 1 Spielminute liefert je Team alle Felder', async () => {
  const run = await runSeed(3, { min: 1 });
  assert.equal(run.periods.length, 1);
  assert.equal(run.periods[0].min, 1);
  const teams = run.periods[0].teams;
  assert.equal(teams.length, 2);
  for (const v of teams) {
    for (const k of ['money', 'importCost', 'importScale', 'share', 'arrived', 'cutOff', 'edgePoints', 'stations', 'stationsLinked', 'atStation', 'roadLoad', 'roadOver', 'trained', 'kills', 'pop'])
      assert.equal(typeof v[k], 'number', k);
    assert.ok(v.importScale >= 0 && v.importScale <= 1);
    assert.ok(v.share >= 0 && v.share <= 1.001);
    for (const k of ['bm', 'mun', 'fuel', 'steel', 'kero']) assert.equal(typeof v.works[k], 'number', k);
    for (const k of ['bm', 'mun', 'fuel', 'metal', 'kero']) assert.equal(typeof v.stock[k], 'number', k);
    assert.ok(v.pop > 0);
    // Kassenbuch der Periode: Raten je s nach Quelle/Zweck, Front-Anteil 0…1
    for (const [k, x] of Object.entries(v.income)) assert.ok(IN_KEYS.includes(k) && x > 0, `ein ${k}`);
    for (const [k, x] of Object.entries(v.spend)) assert.ok(OUT_KEYS.includes(k) && typeof x === 'number', `aus ${k}`);
    assert.ok(Object.keys(v.income).length > 0);
    assert.ok(v.front >= 0 && v.front <= 1);
  }
  // Lagerbänder je Team und Ware: Anteile der Messpunkte, zusammen höchstens 1
  assert.equal(run.stockBands.length, 2);
  for (const b of run.stockBands)
    for (const gd of BAND_GOODS) {
      assert.ok(b[gd].low >= 0 && b[gd].high >= 0 && b[gd].low + b[gd].high <= 1.001, gd);
    }
  const bs = bookSummary([run]);
  assert.ok(Object.keys(bs.income).length > 0);
  assert.deepEqual(Object.keys(bs.bands), BAND_GOODS);
  assert.match(format(run).at(-1), /Lager <200\/>2500 .*Blau bm \d+%\/\d+%/);
  assert.match(format(run).join('\n'), /Blau: Geld \d+/);
  const cmp = compareRuns({ label: 'a', runs: [run] }, { label: 'b', runs: [run] });
  assert.match(cmp[1], /1 min: an\/s/);
  assert.match(cmp[1], /ein\/s [\d.]+ → [\d.]+ · Front [\d.]+ → [\d.]+ · aus\/s/);
  assert.match(cmp.join('\n'), /ein\/s je Quelle: .*→/);
  assert.match(cmp.join('\n'), /aus\/s je Zweck: /);
  assert.match(cmp.join('\n'), /Lager <200\/>2500: bm \d+%\/\d+% → /);
});

test('econ: Optionen und --set', async () => {
  const o = parseArgs(['--seeds', '1,2', '--min', '10', '--conquest', '--build', '0', '--set', 'CITY.transport.cap=18']);
  assert.deepEqual(o.seeds, [1, 2]);
  assert.equal(o.min, 10);
  assert.equal(o.conquest, true);
  assert.equal(o.build, false);
  const old = CITY.transport.cap;
  await applySets(['CITY.transport.cap=18']);
  assert.equal(CITY.transport.cap, 18);
  CITY.transport.cap = old;
  await assert.rejects(applySets(['CITY.gibtsnicht=1']), /gibt es nicht/);
});
