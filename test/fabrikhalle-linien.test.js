// Fabrikhalle mit Fertigungslinien (Paket „Ausbildung: Warteschlange“): Stufe 1/2/3 = 1/2/3 Fahrzeuge gleichzeitig, Ausbau nur per
// Befehl cityUpgrade (1000 Geld + 1000 BM, dann 3000 + 3000), kein Wachsen von selbst; die KI baut aus, wenn genug übrig bleibt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { UNITS } from '../js/data/units.js';
import { CITY } from '../js/data/city.js';
import { aiCity } from '../js/ai/cityai.js';
import { run, trainerFor } from './cityhelp.js';

const level = (g, b) => g.city[b.team].level[b.cityCell];
const upgrade = (g, b, team = 0) => g.issue(team, { type: 'cityUpgrade', buildingId: b.id });

test('Werte der Fabrikhalle', () => {
  assert.deepEqual(CITY.factoryLines, [0, 1, 2, 3]);
  assert.deepEqual(CITY.factoryUpgrade, { 2: { money: 1000, bm: 1000 }, 3: { money: 3000, bm: 3000 } });
});

test('Fabrikhalle Stufe 1 baut ein Fahrzeug nach dem anderen', () => {
  const g = new Game({ seed: 3, startMoney: 20000 });
  g.city[0].popF = 200;
  const fab = trainerFor(g, 'truck');
  assert.equal(level(g, fab), 1);
  assert.equal(fab.trainSlots, 1);
  const n0 = g.units.filter((u) => u.team === 0 && u.type === 'truck').length;
  assert.ok(g.issue(0, { type: 'train', buildingId: fab.id, unit: 'truck' }).ok);
  assert.ok(g.issue(0, { type: 'train', buildingId: fab.id, unit: 'truck' }).ok);
  assert.equal(fab.queue[1].wait, true, 'zweiter LKW wartet auf die Linie');
  run(g, UNITS.truck.buildTime * 1.1);
  assert.equal(g.units.filter((u) => u.team === 0 && u.type === 'truck').length, n0 + 1, 'genau einer fertig');
});

test('Fabrikhalle wächst nicht von selbst [langsam]', () => {
  const g = new Game({ seed: 3, startMoney: 20000 });
  const fab = trainerFor(g, 'truck');
  for (let k = 0; k < 6; k++) {
    g.city[0].popF = 2000;
    run(g, 20);
  }
  assert.equal(level(g, fab), 1);
});

test('Ausbau der Fabrikhalle: 1000 Geld + 1000 BM, dann 3000 + 3000', () => {
  const g = new Game({ seed: 3, startMoney: 500 });
  const fab = trainerFor(g, 'truck');
  const main = g.mainFob(0);
  let r = upgrade(g, fab);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Geld/);
  g.teams[0].res.money = 5000;
  main.store.bm = 5000;
  r = upgrade(g, fab);
  assert.ok(r.ok, r.reason);
  assert.equal(level(g, fab), 2);
  assert.equal(fab.trainSlots, 2);
  assert.equal(g.teams[0].res.money, 4000);
  assert.equal(main.store.bm, 4000);
  assert.ok(upgrade(g, fab).ok);
  assert.equal(level(g, fab), 3);
  assert.equal(fab.trainSlots, 3);
  assert.equal(g.teams[0].res.money, 1000);
  assert.equal(main.store.bm, 1000);
  r = upgrade(g, fab);
  assert.equal(r.ok, false);
  assert.match(r.reason, /voll ausgebaut/);
});

test('Ausbau ohne Baumaterial abgelehnt', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  g.mainFob(0).store.bm = 10;
  const r = upgrade(g, trainerFor(g, 'truck'));
  assert.equal(r.ok, false);
  assert.match(r.reason, /Baumaterial/);
});

test('KI baut die Fabrikhalle aus, wenn genug Geld und Baumaterial übrig bleiben', () => {
  const g = new Game({ seed: 3 });
  const fab = trainerFor(g, 'truck', 1);
  g.teams[1].res.money = 20000;
  g.mainFob(1).store.bm = 5000;
  aiCity(g, 1, 'normal');
  assert.equal(level(g, fab), 2);
});
