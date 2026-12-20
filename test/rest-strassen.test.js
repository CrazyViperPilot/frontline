// Straßenpfade mit Zeitbudget (Paket „Rest-Spitzen“, roadPaths(…, budgetMs)): Nach einer Änderung der Straßenzellen darf der Neuaufbau über
// mehrere Aufrufe verteilt werden; ist er fertig, stimmt der Stand mit einem vollen Neuaufbau überein. Ohne Budget verhält sich roadPaths wie vorher
// (test/wege-gleich.test.js). Ansichtswechsel baut ohne Grenze (keine fehlenden Straßen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { rebuildList } from '../js/game/city/state.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { BALANCE } from '../js/data/balance.js';
import { makeRoadCache, roadPaths } from '../js/render/citylayer.js';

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

const U = [1, 0, 0, 1];
const dump = (chunks) => {
  const out = {};
  for (const [k, ch] of chunks ?? []) {
    out[k] = {};
    for (const name of Object.keys(ch.p).sort()) out[k][name] = ch.p[name].ops.join(',');
  }
  return JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b))));
};

test('Straßenpfade mit Budget 0: je Aufruf eine Kachel, am Ende gleich dem vollen Neuaufbau; Zahl der Aufrufe > 1', () => {
  const g = new Game({ seed: 7 });
  const c = g.city[0];
  const known = (x, y) => g.isExplored(0, x, y);
  const inc = makeRoadCache();
  roadPaths(inc, g, 0, known, null, ...U, 'summer'); // Start ohne Grenze
  // viele Kacheln ändern: lange Straßen quer über die Stadt
  for (let col = 3; col < c.cols - 3; col++) c.kind[40 * c.cols + col] = KIND_ID.road;
  for (let row = 3; row < c.rows - 3; row++) c.kind[row * c.cols + 50] = KIND_ID.road;
  rebuildList(c);
  let calls = 0;
  do {
    roadPaths(inc, g, 0, known, null, ...U, 'summer', 0);
    calls++;
    assert.ok(calls < 500, 'endet');
  } while (inc.job);
  assert.ok(calls > 3, `verteilt über mehrere Aufrufe (${calls})`);
  const full = makeRoadCache();
  roadPaths(full, g, 0, known, null, ...U, 'summer');
  assert.equal(dump(inc.chunks), dump(full.chunks), 'Stand gleich dem vollen Neuaufbau');
});

test('Straßenpfade mit Budget: neue Änderung mitten in der Arbeit beginnt von vorn und endet gleich dem vollen Neuaufbau', () => {
  const g = new Game({ seed: 7 });
  const c = g.city[0];
  const known = (x, y) => g.isExplored(0, x, y);
  const inc = makeRoadCache();
  roadPaths(inc, g, 0, known, null, ...U, 'summer');
  for (let col = 3; col < c.cols - 3; col++) c.kind[30 * c.cols + col] = KIND_ID.road;
  rebuildList(c);
  roadPaths(inc, g, 0, known, null, ...U, 'summer', 0);
  assert.ok(inc.job, 'Arbeit angefangen');
  for (let row = 3; row < c.rows - 3; row++) c.kind[row * c.cols + 20] = KIND_ID.road;
  rebuildList(c);
  let n = 0;
  do {
    roadPaths(inc, g, 0, known, null, ...U, 'summer', 0);
    n++;
  } while (inc.job && n < 500);
  const full = makeRoadCache();
  roadPaths(full, g, 0, known, null, ...U, 'summer');
  assert.equal(dump(inc.chunks), dump(full.chunks));
});

test('Straßenpfade: Jahreszeit- oder Ansichtswechsel baut sofort alles (Budget gilt nicht), Wert in BALANCE.roadBuild', () => {
  const g = new Game({ seed: 7 });
  const known = (x, y) => g.isExplored(0, x, y);
  const inc = makeRoadCache();
  roadPaths(inc, g, 0, known, null, ...U, 'summer', 0);
  roadPaths(inc, g, 0, known, null, ...U, 'winter', 0);
  assert.equal(inc.job, null, 'nach dem Wechsel nichts offen');
  const full = makeRoadCache();
  roadPaths(full, g, 0, known, null, ...U, 'winter');
  assert.equal(dump(inc.chunks), dump(full.chunks));
  assert.ok(BALANCE.roadBuild.budgetMs > 0);
});
