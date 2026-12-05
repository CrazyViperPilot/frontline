// Rathaus und Lager (PRD §15 „Stadt“, Paket „Rathaus und Lager“): Startlager, ein Lager je Team, Vorrat geht mit dem Lager verloren.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { CITY } from '../js/data/city.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { depotCell, cellsOf } from '../js/game/city/cells.js';
import { mainAccess } from '../js/game/transport.js';

const stepN = (g, n) => { for (let t = 0; t < n; t++) g.update(0.05); };

test('Startlager: steht zum Start im Startviertel, hält den Startvorrat, Werke liefern dorthin', () => {
  for (const seed of [1, 3, 7]) {
    const g = new Game({ seed });
    for (const team of [0, 1]) {
      const d = g.depotOf(team);
      assert.ok(d, `Seed ${seed} Team ${team}: Startlager`);
      assert.equal(g.city[team].kind[depotCell(g.city[team])], KIND_ID.depot);
      assert.equal(d.store, g.mainFob(team).store, 'ein Vorrat, am Lager gebucht');
      assert.equal(d.store.bm, CITY.startStock.bm);
      assert.ok(mainAccess(g, g.city[team]).length > 0, 'Straße am Lager: Werke können liefern');
    }
  }
});

test('Lager: nicht weit weg von Rathaus und FOBs', () => {
  const g = new Game({ seed: 1, startMoney: 5000 });
  const c = g.city[0];
  const far = g.issue(0, { type: 'city', kind: 'depot', c0: c.cols - 3, r0: c.rows - 3, c1: c.cols - 3, r1: c.rows - 3 });
  assert.equal(far.ok, false);
  assert.match(far.reason, /Radius/);
});

test('Lager zerstört: Vorrat verloren (auch Stahl und Kerosin), kein Handel, bis ein neues steht', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = g.city[0];
  const d = g.depotOf(0);
  c.metal = 500;
  c.kero = 300;
  d.hp = 0;
  d.alive = false;
  stepN(g, 2);
  assert.equal(g.depotOf(0), null, 'kein Lager mehr');
  const m = g.mainFob(0);
  assert.equal(m.store.bm, 0);
  assert.equal(m.store.mun, 0);
  assert.equal(m.store.fuel, 0);
  assert.equal(c.metal, 0);
  assert.equal(c.kero, 0);
  assert.equal(g.issue(0, { type: 'trade', good: 'bm', dir: 'buy' }).ok, false, 'kein Handel');
  stepN(g, 20 * 10);
  assert.equal(m.store.bm, 0, 'ohne Lager liefern die Werke nichts ein');
});

test('Hauptlager zerstört: das nächste Lager wird Hauptlager und bringt seinen eigenen Vorrat mit, der alte ist verloren', async () => {
  const { fobAt } = await import('./gamehelp.js');
  const { spot } = await import('./cityhelp.js');
  const { placeBuilt, rebuildList } = await import('../js/game/city/state.js');
  const { isHall } = await import('../js/game/city/cells.js');
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = g.city[0];
  const m = g.mainFob(0);
  const f = fobAt(g, 0, m.x, m.y);
  const p = spot(g, 2, 2, 0, f);
  placeBuilt(g, c, p.r * c.cols + p.c, 'depot');
  rebuildList(c);
  c.ver++;
  stepN(g, 2);
  const a = c.list.find((i) => isHall(c, i));
  assert.ok(a != null, 'Außenlager');
  const hall = c.ents.get(a);
  hall.store = { bm: 700, mun: 0, fuel: 0 };
  const old = g.depotOf(0);
  m.store.bm = 4000;
  old.hp = 0;
  old.alive = false;
  stepN(g, 2);
  assert.equal(g.depotOf(0), hall, 'Außenlager ist jetzt Hauptlager');
  assert.equal(hall.store, m.store, 'sein Vorrat ist der des Teams');
  assert.ok(m.store.bm >= 650 && m.store.bm < 1000, `nur sein eigener Vorrat (${m.store.bm})`);
  assert.equal(isHall(c, a), false);
});
