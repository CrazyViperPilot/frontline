// Stufen von Kaserne und Heliport nach Einwohnern (Paket „Ausbildung: Warteschlange“): Stufe 2 ab CITY.trainerPop[2] (300),
// Stufe 3 ab [3] (900), je nach CITY.upgradeTime s Ausbau; kein Abstieg, wenn die Einwohner sinken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { CITY } from '../js/data/city.js';
import { paint, trainerFor } from './cityhelp.js';

const level = (g, b) => g.city[b.team].level[b.cityCell];
/** s Sekunden laufen lassen und die Einwohnerzahl dabei festhalten (ohne Wohnraum wandern je Schritt 0,1 ab: etwas Puffer). */
function hold(g, pop, s) {
  for (let t = 0; t < s * 20; t++) {
    g.city[0].popF = pop + 0.5;
    g.update(0.05);
  }
}

test('Einwohnerschwellen der Kaserne und des Heliports', () => {
  assert.deepEqual(CITY.trainerPop, [0, 0, 300, 900]);
});

test('Kaserne: unter 300 Einwohnern Stufe 1, ab 300 Stufe 2, ab 900 Stufe 3, kein Abstieg', () => {
  const g = new Game({ seed: 3 });
  const kas = trainerFor(g, 'rifleman');
  assert.equal(level(g, kas), 1);
  hold(g, 250, CITY.upgradeTime * 3);
  assert.equal(level(g, kas), 1, 'unter der Schwelle kein Aufstieg');
  hold(g, 300, CITY.upgradeTime + 1);
  assert.equal(level(g, kas), 2);
  assert.equal(kas.trainSlots, CITY.trainSlots[2]);
  hold(g, 899, CITY.upgradeTime + 1);
  assert.equal(level(g, kas), 2);
  hold(g, 900, CITY.upgradeTime + 1);
  assert.equal(level(g, kas), 3);
  hold(g, 100, 5);
  assert.equal(level(g, kas), 3, 'kein Abstieg');
});

test('Heliport folgt derselben Schwelle', () => {
  const g = new Game({ seed: 3 });
  paint(g, 'road', 0, 0, 9, 0);
  paint(g, 'heliport', 8, 1, 8, 1);
  hold(g, 100, CITY.growTime + 1);
  const heli = trainerFor(g, 'littlebird');
  assert.ok(heli, 'Heliport steht');
  hold(g, 100, CITY.upgradeTime * 2);
  assert.equal(level(g, heli), 1);
  hold(g, 300, CITY.upgradeTime + 1);
  assert.equal(level(g, heli), 2);
});
