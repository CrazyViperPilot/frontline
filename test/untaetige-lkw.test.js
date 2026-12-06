// Paket „Untätige LKW“ (PRD §8 „Steuerung“): Taste V und Knopf „LKW“ wählen reihum die eigenen LKW ohne Auftrag
// (js/ui/controller.js `idleTrucks`, `selectNextIdleTruck`). Läuft über den echten Controller, ohne DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Controller } from '../js/ui/controller.js';
import { Camera } from '../js/render/camera.js';
import { BALANCE } from '../js/data/balance.js';

const controllerOf = (game, team = 0) => new Controller(game, team, new Camera(BALANCE.map.width * BALANCE.map.tile, BALANCE.map.height * BALANCE.map.tile));
const trucksOf = (game, team) => game.units.filter((u) => u.alive && u.team === team && u.type === 'truck').sort((a, b) => a.id - b.id);

test('Untätige LKW: reihum nur eigene LKW ohne Auftrag, Auswahl genau einer', () => {
  const game = new Game({ seed: 7 });
  const c = controllerOf(game);
  const trucks = trucksOf(game, 0);
  assert.equal(trucks.length, 3, 'Start mit 3 LKW');
  assert.ok(trucks.every((u) => u.order.type === 'idle'), 'beim Start untätig');
  assert.deepEqual(c.idleTrucks().map((u) => u.id), trucks.map((u) => u.id));

  // Ein LKW bekommt einen Marschbefehl: zählt nicht mehr
  const busy = trucks[1];
  assert.ok(game.issue(0, { type: 'move', ids: [busy.id], x: busy.x + 200, y: busy.y }).ok);
  assert.notEqual(busy.order.type, 'idle');
  const idle = c.idleTrucks();
  assert.deepEqual(idle.map((u) => u.id), [trucks[0].id, trucks[2].id]);

  // reihum: erster, zweiter, wieder erster; immer genau einer gewählt
  const seen = [c.selectNextIdleTruck(), c.selectNextIdleTruck(), c.selectNextIdleTruck()].map((u) => u.id);
  assert.deepEqual(seen, [trucks[0].id, trucks[2].id, trucks[0].id]);
  assert.deepEqual([...c.view.selection], [trucks[0].id]);

  // gegnerische LKW zählen nie
  const foe = new Set(trucksOf(game, 1).map((u) => u.id));
  assert.ok(foe.size > 0 && c.idleTrucks().every((u) => !foe.has(u.id)));
});

test('Untätige LKW: keiner untätig = null, Auswahl bleibt', () => {
  const game = new Game({ seed: 7 });
  const c = controllerOf(game);
  const trucks = trucksOf(game, 0);
  assert.ok(game.issue(0, { type: 'move', ids: trucks.map((u) => u.id), x: trucks[0].x + 200, y: trucks[0].y }).ok);
  c.view.selection.add(trucks[0].id);
  assert.equal(c.idleTrucks().length, 0);
  assert.equal(c.selectNextIdleTruck(), null);
  assert.deepEqual([...c.view.selection], [trucks[0].id], 'Auswahl unverändert');
});
