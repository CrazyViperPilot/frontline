// Einfrieren im Spiel (v5.105 gemeldet): eine gegnerische Granate im Sichtfeld ließ game.sees werfen (Granaten haben kein def), und die
// Ausnahme im Zeichenschritt hielt die Bildschleife für immer an. Beides ist abgesichert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { createShell } from '../js/game/entities.js';
import { createLoop } from '../js/core/loop.js';

test('sees: gegnerische Granate im Sichtfeld wirft nicht', () => {
  const g = new Game({ seed: 3 });
  const own = g.units.find((u) => u.team === 0);
  g.fog[0].visible.fill(1);
  const p = createShell(g.newId(), 1, own.x, own.y, own.x + 50, own.y, { shellSpeed: 300, damage: {}, splash: 30 });
  assert.doesNotThrow(() => g.sees(0, p));
  assert.equal(g.sees(0, p), true);
});

test('Bildschleife bricht fällige Schritte beim ersten Simulationsfehler ab und zählt Zeichenfehler', (t) => {
  let nextFrame;
  globalThis.requestAnimationFrame = (fn) => { nextFrame = fn; };
  globalThis.cancelAnimationFrame = () => {};
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const log = t.mock.method(console, 'error', () => {});
  const err = new Error('Spielschritt kaputt');
  const renderError = new Error('Zeichnen kaputt');
  const reports = [];
  const frames = [];
  let updates = 0;
  let renders = 0;
  const loop = createLoop({
    update() {
      if (++updates >= 2) throw err;
    },
    render() {
      renders++;
      throw renderError;
    },
    onSimError: (e) => reports.push(e),
    onFrame: (f) => frames.push(f),
  });

  loop.start();
  nextFrame(0);
  nextFrame(250); // fünf Schritte wären fällig, nur einer wird vollständig abgeschlossen
  assert.equal(updates, 2);
  assert.equal(frames[1].steps, 1);
  assert.equal(loop.paused, true);
  assert.equal(loop.inconsistent, true);
  assert.deepEqual(reports, [err]);

  loop.paused = false; // gewöhnliche Pause kann die Sperre nicht lösen
  nextFrame(300);
  assert.equal(updates, 2);
  assert.equal(loop.paused, true);

  loop.resumeAfterSimError();
  assert.equal(loop.paused, false);
  assert.equal(loop.inconsistent, true);
  nextFrame(550);
  assert.equal(updates, 3);
  assert.equal(loop.paused, true);
  assert.deepEqual(reports, [err]);
  assert.equal(renders, 4);
  assert.equal(loop.renderErrors, 4);
  assert.equal(frames[3].renderErrors, 4);
  assert.deepEqual(log.mock.calls.map((c) => c.arguments[0]), [renderError, err]);
  loop.stop();
});

test('lineCells: ungültige Koordinaten liefern keine Zellen statt einer Endlosschleife, Bruchzahlen werden gerundet', async () => {
  const { lineCells } = await import('../js/game/grid.js');
  assert.deepEqual(lineCells(0, 0, NaN, 3), []);
  assert.deepEqual(lineCells(0, 0, Infinity, 3), []);
  assert.deepEqual(lineCells(0, 0, 2.4, 0.6), lineCells(0, 0, 2, 1), 'gerundet wie ganze Zahlen');
  assert.deepEqual(lineCells(0, 0, 3, 0), [[0, 0], [1, 0], [2, 0], [3, 0]]);
});

test('Mauerbefehl mit fehlender Koordinate: Ablehnung statt Einfrieren', () => {
  const g = new Game({ seed: 3 });
  const eng = g.units.find((u) => u.team === 0 && u.def.builder === 'all');
  const r = g.issue(0, { type: 'buildWall', ids: [eng.id], x1: eng.x, y1: eng.y, x2: undefined, y2: eng.y });
  assert.equal(r.ok, false);
});
