// Paket CITYPERF: die schnelleren Suchen der Stadt-KI müssen dasselbe liefern wie die einfache Rechnung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../js/core/rng.js';
import { stampDisc } from '../js/game/city/cells.js';

/** Einfache Rechnung: jede Zelle im Quadrat um den Punkt einzeln prüfen (so stempelte enemyNear vor CITYPERF). */
function stampSlow(near, c, x, y, R) {
  const rc = Math.ceil(R / c.cell);
  const cc = Math.floor((x - c.x0) / c.cell);
  const cr = Math.floor((y - c.y0) / c.cell);
  for (let r = Math.max(0, cr - rc); r <= Math.min(c.rows - 1, cr + rc); r++) {
    const dy = c.y0 + (r + 0.5) * c.cell - y;
    for (let q = Math.max(0, cc - rc); q <= Math.min(c.cols - 1, cc + rc); q++) {
      const dx = c.x0 + (q + 0.5) * c.cell - x;
      if (dx * dx + dy * dy <= R * R) near[r * c.cols + q] = 1;
    }
  }
}

test('stampDisc: gleiche Zellen wie die Prüfung jeder Zelle einzeln (Zufallspunkte, Ränder, Grenzfälle)', () => {
  const rng = makeRng(1234).next;
  for (const cell of [32, 40, 48, 37.5]) {
    const c = { cols: 60, rows: 45, cell, x0: 17, y0: -9 };
    const a = new Uint8Array(c.cols * c.rows);
    const b = new Uint8Array(c.cols * c.rows);
    for (let k = 0; k < 400; k++) {
      // auch Punkte außerhalb des Rasters und Punkte genau auf Zellmitten, Radius mit und ohne Grenzfall
      const x = k % 7 === 0 ? c.x0 + (Math.floor(rng() * c.cols) + 0.5) * cell : c.x0 + (rng() * 1.3 - 0.15) * c.cols * cell;
      const y = k % 5 === 0 ? c.y0 + (Math.floor(rng() * c.rows) + 0.5) * cell : c.y0 + (rng() * 1.3 - 0.15) * c.rows * cell;
      const R = k % 3 === 0 ? cell * (1 + Math.floor(rng() * 8)) : rng() * 600;
      a.fill(0);
      b.fill(0);
      stampDisc(a, c, x, y, R);
      stampSlow(b, c, x, y, R);
      assert.deepEqual(a, b, `cell ${cell}, Punkt ${x},${y}, R ${R}`);
    }
  }
});
