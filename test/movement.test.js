// Veralteter Weg: Entsteht nach der Wegplanung ein Hindernis auf dem Weg (Stadt baut in die Straße, Mauer), plant die Einheit neu,
// statt für immer davor zu ruckeln (Paket „Festung auf Seed 2“: Baufahrzeuge hingen vor neuen Stadtzellen, Türme blieben Baustellen).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkGame, run } from './util.js';

/** Linke obere Zelle eines freien Blocks n×n (kein Gelände, Gebäude, Prop), mittig im größten freien Quadrat; null, wenn keins reicht. */
function freeBlock(g, n) {
  const gr = g.grid;
  const dp = new Int32Array(gr.cols * gr.rows);
  let best = 0;
  let at = null;
  for (let r = 0; r < gr.rows; r++) {
    for (let c = 0; c < gr.cols; c++) {
      const i = gr.idx(c, r);
      if (!gr.free(c, r)) continue;
      dp[i] = r && c ? 1 + Math.min(dp[i - 1], dp[i - gr.cols], dp[i - gr.cols - 1]) : 1;
      if (dp[i] > best) {
        best = dp[i];
        at = { c: c - best + 1, r: r - best + 1 };
      }
    }
  }
  if (best < n) return null;
  const off = Math.floor((best - n) / 2);
  return { c: at.c + off, r: at.r + off };
}

test('Neues Hindernis quer über dem geplanten Weg: die Einheit plant neu und fährt außen herum ans Ziel', () => {
  const g = mkGame();
  const gr = g.grid;
  const N = 30;
  const b = freeBlock(g, N);
  assert.ok(b, 'freier Block');
  // Ziel leicht seitlich versetzt: am Hindernis gleitet die Einheit sonst endlos in kleinen Schritten zur Zielspalte
  const u = g.spawnUnit('engineer', 0, gr.center(b.c + 15), gr.center(b.r + 27));
  const goal = { x: gr.center(b.c + 16) + 9, y: gr.center(b.r + 2) };
  assert.ok(g.issue(0, { type: 'move', ids: [u.id], ...goal }).ok);
  run(g, 1);
  assert.ok(u.path.length > 0 && u.y < gr.center(b.r + 27), 'fährt los');
  // Mauerzeile quer über den Weg, nach der Planung; außen (Spalten 0–4 und 26–29 des Blocks) bleibt Platz
  for (let i = 5; i <= 25; i++) g.spawnBuilding('wall', 0, b.c + i, b.r + 14);
  run(g, 60);
  const d = Math.hypot(u.x - goal.x, u.y - goal.y);
  assert.ok(d < 40, `am Ziel (Abstand ${Math.round(d)} px, steht bei Zelle ${gr.toCell(u.x)},${gr.toCell(u.y)}, Mauer in Zeile ${b.r + 14})`);
});
