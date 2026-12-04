// Werkstatt der Fabrikhalle (Paket „Werkstatt“, PRD §15): Reparaturplätze in der südlichen Zellenreihe, Befehl workshop,
// schnellere Reparatur auf dem Platz, Reihe nur für das eigene Team befahrbar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { CITY } from '../js/data/city.js';
import { bayAt, baySpot } from '../js/game/city/cells.js';
import { freeBays } from '../js/game/workshop.js';

const WS = CITY.care.workshop;
const factoryOf = (g, team) => [...g.city[team].ents.values()].find((e) => e.produces?.includes('tank'));

test('Werkstattreihe: für das eigene Team befahrbar, für den Gegner gesperrt; der Rest der Fabrikhalle bleibt gesperrt', () => {
  const g = new Game({ seed: 3 });
  const f = factoryOf(g, 0);
  assert.ok(f, 'Startviertel hat eine Fabrikhalle');
  const G = g.grid;
  for (let k = 0; k < WS.n; k++) {
    const p = baySpot(f, k);
    const [c, r] = [G.toCell(p.x), G.toCell(p.y)];
    assert.ok(G.struct[G.idx(c, r)], 'Platz gehört zur Fabrikhalle (keine fremden Bauten darauf)');
    assert.ok(G.passable(c, r, 0), `Platz ${k}: eigenes Team fährt hinein`);
    assert.ok(!G.passable(c, r, 1), `Platz ${k}: Gegner nicht`);
    assert.ok(!G.free(c, r), 'Kein Bauplatz');
  }
  assert.ok(!G.passable(G.toCell(f.x), G.toCell(f.y), 0), 'Mitte der Fabrikhalle bleibt gesperrt');
});

test('Befehl workshop: Fahrzeuge fahren auf freie Plätze, überzählige warten davor; auf dem Platz geht die Reparatur schneller', () => {
  const g = new Game({ seed: 3 });
  const f = factoryOf(g, 0);
  const tanks = [];
  for (let n = 0; n < WS.n + 2; n++) {
    const u = g.spawnUnit('tank', 0, f.x - 200 + n * 50, f.y + 260);
    u.hp = u.maxHp * 0.3;
    tanks.push(u);
  }
  const r = g.issue(0, { type: 'workshop', ids: tanks.map((u) => u.id), buildingId: f.id });
  assert.equal(r.ok, true);
  assert.equal(r.bays, WS.n);
  assert.equal(freeBays(g, f), 0, 'alle Plätze vergeben');
  for (let t = 0; t < 60 * 30; t++) g.update(1 / 30);
  const c = g.city[0];
  const on = tanks.filter((u) => bayAt(c, f, u.x, u.y) >= 0);
  const off = tanks.filter((u) => bayAt(c, f, u.x, u.y) < 0);
  assert.equal(on.length, WS.n, 'jeder Platz belegt');
  assert.equal(new Set(on.map((u) => bayAt(c, f, u.x, u.y))).size, WS.n, 'je Platz ein Fahrzeug');
  assert.equal(off.length, 2);
  const hp = (list) => Math.min(...list.map((u) => u.hp / u.maxHp));
  const hpOff = Math.max(...off.map((u) => u.hp / u.maxHp));
  assert.ok(hpOff > 0.3, 'davor wird im Umkreis repariert');
  assert.ok(hp(on) > hpOff, `auf dem Platz schneller (${hp(on).toFixed(2)} > ${hpOff.toFixed(2)})`);
});

test('Befehl workshop: nur eigene Fabrikhalle, nur Bodenfahrzeuge', () => {
  const g = new Game({ seed: 3 });
  const f = factoryOf(g, 0);
  const foe = factoryOf(g, 1);
  const tank = g.spawnUnit('tank', 0, f.x, f.y + 260);
  const inf = g.spawnUnit('rifleman', 0, f.x, f.y + 260);
  assert.equal(g.issue(0, { type: 'workshop', ids: [tank.id], buildingId: foe.id }).ok, false);
  assert.match(g.issue(0, { type: 'workshop', ids: [inf.id], buildingId: f.id }).reason, /Bodenfahrzeuge/);
  assert.equal(g.issue(0, { type: 'workshop', ids: [tank.id], buildingId: f.id }).ok, true);
});
