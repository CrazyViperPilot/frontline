// Paket WEGE, Phase 2: A1 (closePath weggelassen) und A2 gegen den alten Stand prüfen: Pfade des alten buildRoads (aus origin/main, ohne die
// Z-Befehle von closePath, die fill() selbst setzt) gegen roadPaths des neuen Standes, Kachel für Kachel, in mehreren Partien (flach und mit Gelände).
// Aufruf im Wurzelordner: node docs/superpowers/plans/ki-perf/wege-skripte/vergleich-alt.mjs
import { execSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';

globalThis.Path2D = class {
  constructor() {
    this.ops = [];
  }
  moveTo(x, y) {
    this.ops.push('M', x, y);
  }
  lineTo(x, y) {
    this.ops.push('L', x, y);
  }
  closePath() {
    this.ops.push('Z');
  }
};
const tmp = 'js/render/_citylayer_alt.js';
const alt = execSync('git show origin/main:js/render/citylayer.js', { maxBuffer: 1 << 26 }).toString('utf8').replace(/\r\n/g, '\n');
writeFileSync(tmp, `${alt}\nexport { buildRoads as __buildRoads, roadView as __roadView };\n`);
try {
  const Old = await import(`../../../../../${tmp}`);
  const New = await import('../../../../../js/render/citylayer.js');
  const HILL = { relief: { displayAt: (x, y) => 0.013 * x - 0.007 * y + 4 * Math.sin(x / 90) }, u: [0.82, -0.31, 0.55, 0.68] };
  const FLAT = { relief: null, u: [1, 0, 0, 1] };
  let checks = 0;
  let cells = 0;
  for (const [seed, view] of [[7, FLAT], [3, HILL], [11, FLAT]]) {
    const g = new Game({ seed });
    const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
    const known = (x, y) => g.isExplored(0, x, y);
    const cache = New.makeRoadCache();
    let next = 0;
    for (let step = 0; step < (10 * 60) / 0.05; step++) {
      for (const a of ais) a.update(0.05);
      g.update(0.05);
      if (g.time < next) continue;
      next = g.time + 30;
      const v = Old.__roadView(g, 0, known);
      const oldChunks = Old.__buildRoads(g, v, view.relief, ...view.u, 'summer');
      const neu = New.roadPaths(cache, g, 0, known, view.relief, ...view.u, 'summer');
      const key = (m) => JSON.stringify([...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, ch]) => [k, Object.keys(ch.p).sort().map((n) => [n, ch.p[n].ops.filter((o) => o !== 'Z').join(',')])]));
      if (key(oldChunks) !== key(neu)) throw new Error(`Seed ${seed} bei ${g.time.toFixed(0)} s: Pfade weichen vom alten Stand ab`);
      checks++;
      cells += v.kind.reduce((n, k) => n + (k && k !== 2 ? 1 : 0), 0);
    }
  }
  console.log(`gleich: ${checks} Stände (Seeds 7, 3, 11; flach und mit Gelände), zusammen ${cells} Straßenzellen`);
} finally {
  rmSync(tmp, { force: true });
}
