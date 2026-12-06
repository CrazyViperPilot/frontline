// Paket „Bomber“: B-2 vom Fliegerhorst (js/data/units.js b2). Bomben fallen aus der Flughöhe voraus (combat.js bombPoint) und treffen
// mit Flächenschaden; Bombenanflug (aircraft.js bombRun); Bombenteppich auf einen Punkt (Befehl mortarTarget). Hilfen: airbasehelp.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { UNITS } from '../js/data/units.js';
import { CITY } from '../js/data/city.js';
import { BALANCE } from '../js/data/balance.js';
import { RESEARCH } from '../js/data/research.js';
import { airbase, run } from './airbasehelp.js';

BALANCE.slotCap = 1000; // diese Tests prüfen nicht das Einheitenlimit

/** Partie mit Fliegerhorst und einer startbereiten B-2 auf dem ersten Stellplatz. */
function withBomber(seed = 3) {
  const g = new Game({ seed });
  const { stands } = airbase(g);
  assert.ok(g.issue(0, { type: 'train', buildingId: stands[0].id, unit: 'b2' }).ok, 'B-2 am Stellplatz ausbildbar');
  for (let k = 0; k < 300 && !g.units.some((x) => x.type === 'b2' && x.jet?.ready); k++) run(g, 1);
  const u = g.units.find((x) => x.type === 'b2');
  assert.ok(u?.jet?.ready, 'B-2 gebaut, betankt, mit Bomben');
  return { g, u };
}

const bombs = (u) => u.weapons[0].rounds;

test('B-2: Daten – Bomber am Stellplatz, nur Bodenziele, Bomben mit Flächenschaden, Freischaltung Erdkampf Stufe 9', () => {
  const b = UNITS.b2;
  assert.ok(b.jet && b.bomber && b.air);
  const [w] = b.weapons;
  assert.ok(w.bomb && w.shell && w.fall > 0 && w.splash > 0, 'Bombe fällt und trifft in der Fläche');
  assert.ok(!w.targets.includes('air'), 'keine Luftziele');
  assert.ok(w.damage.struct > UNITS.pzh.weapons[0].damage.struct, 'stärker als eine Haubitzengranate');
  assert.ok(CITY.produces.stand.includes('b2'));
  assert.equal(RESEARCH.unitReq.b2, 'cas9');
});

test('B-2: Bombenteppich auf einen Punkt – startet, wirft alle Bomben dort ab, Treffer, fliegt heim', () => {
  const { g, u } = withBomber();
  const z = g.zone;
  const tanks = [0, 1, 2].map((i) => g.spawnUnit('tank', 1, z.x + (i - 1) * 40, z.y));
  for (const t of tanks) t.hp = 1e6;
  const hp0 = tanks.reduce((s, t) => s + t.hp, 0);
  assert.ok(g.issue(0, { type: 'mortarTarget', ids: [u.id], x: z.x, y: z.y }).ok);
  const landings = [];
  let minRounds = bombs(u);
  for (let s = 0; s < 240 && !(minRounds === 0 && u.parked); s++) {
    run(g, 1);
    minRounds = Math.min(minRounds, bombs(u));
    for (const p of g.projectiles) if (p.bomb && p.team === 0 && !landings.some((q) => q.id === p.id)) landings.push(p);
  }
  assert.equal(minRounds, 0, 'alle Bomben geworfen');
  assert.equal(landings.length, UNITS.b2.weapons[0].rounds, 'jede Bombe fällt als Geschoss');
  const near = landings.filter((p) => Math.hypot(p.tx - z.x, p.ty - z.y) <= UNITS.b2.weapons[0].range + UNITS.b2.weapons[0].spread + 1);
  assert.equal(near.length, landings.length, 'alle schlagen am Punkt ein');
  assert.ok(tanks.reduce((s, t) => s + t.hp, 0) < hp0 - 1000, 'Panzer getroffen');
  assert.ok(u.parked, 'leer zurück auf dem Stellplatz');
  assert.equal(u.fireTarget, null, 'Bombenteppich beendet');
});

test('B-2: Angriff auf einen Panzer – Anflüge, Bomben treffen, keine eigenen Verluste durch Bomben', () => {
  const { g, u } = withBomber();
  const z = g.zone;
  const tank = g.spawnUnit('tank', 1, z.x, z.y);
  const own = g.spawnUnit('tank', 0, z.x + 30, z.y);
  tank.weapons = []; // der Gegner schießt nicht zurück: Schaden am eigenen Panzer käme nur von den Bomben
  own.weapons = [];
  g.fog[0].revealAll?.();
  assert.ok(g.issue(0, { type: 'attack', ids: [u.id], targetId: tank.id }).ok);
  for (let s = 0; s < 150 && tank.alive; s++) run(g, 1);
  assert.ok(!tank.alive, 'Panzer zerstört');
  assert.equal(own.hp, own.maxHp, 'eigener Panzer daneben unversehrt');
});
