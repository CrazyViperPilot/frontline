// Wärmesuchraketen und Flares (Paket „Wärmesuchraketen“, js/game/heatseeker.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { UNITS } from '../js/data/units.js';
import { BALANCE } from '../js/data/balance.js';
import { BUILDINGS } from '../js/data/buildings.js';
import { createEmptyMap } from '../js/game/mapdata.js';
import { launchMissile } from '../js/game/heatseeker.js';

const DT = 0.05;
const run = (g, s) => {
  for (let i = 0; i < s / DT; i++) g.update(DT);
};

/** Jet vom Typ type für Team team frei in der Luft bei (x, y), ohne Heimflug-Logik zu stören (reichlich Treibstoff). */
function airJet(g, type, team, x, y) {
  const u = g.spawnUnit(type, team, x, y);
  u.jet = { ...(u.jet ?? {}), ready: true, phase: 'air', alt: 1 };
  u.parked = false;
  u.fuel = 1e6;
  return u;
}

/** Zufall der Partie festlegen: next() liefert immer v (Trefferwurf, Ablenkwurf). */
const fixRng = (g, v) => {
  g.rng.next = () => v;
};

test('Wärmesuchraketen: F-16, F-22 und Su-27 tragen sie, alle Flugzeuge haben 5 Flares', () => {
  for (const t of ['f16', 'f22', 'su27']) assert.ok(UNITS[t].weapons.some((w) => w.heat && w.targets.includes('air')), `${t}: Wärmesuchrakete`);
  for (const [t, d] of Object.entries(UNITS)) if (d.jet) assert.equal(d.flares, 5, `${t}: 5 Flares`);
  const g = new Game({ seed: 1 });
  const z = g.zone;
  assert.equal(g.spawnUnit('f22', 0, z.x, z.y).flares, 5);
  assert.equal(g.spawnUnit('tank', 0, z.x, z.y).flares, 0);
});

test('Wärmesuchrakete: entsteht beim Abschuss, fliegt dem Ziel nach und trifft erst beim Einschlag', () => {
  const g = new Game({ seed: 2 });
  const z = g.zone;
  const f = airJet(g, 'f22', 0, z.x - 300, z.y);
  const heli = g.spawnUnit('gunship', 1, z.x + 200, z.y); // Hubschrauber: keine Flares
  heli.hp = heli.maxHp = 1e6;
  g.fog[0].revealAll?.();
  assert.ok(g.issue(0, { type: 'attack', ids: [f.id], targetId: heli.id }).ok);
  let seen = false;
  for (let i = 0; i < 200 && !seen; i++) {
    g.update(DT);
    if (g.missiles.length) seen = true;
  }
  assert.ok(seen, 'Rakete im Flug');
  const m = g.missiles[0];
  assert.equal(m.targetId, heli.id);
  assert.equal(heli.hp, 1e6, 'noch kein Schaden beim Abschuss');
  const hp0 = heli.hp;
  for (let i = 0; i < 80 && g.missiles.some((x) => x.id === m.id); i++) g.update(DT);
  assert.ok(!g.missiles.some((x) => x.id === m.id), 'Rakete ist angekommen');
  if (m.hits) assert.ok(heli.hp < hp0, 'Einschlag macht Schaden');
});

test('Wärmesuchrakete folgt einem ausweichenden Ziel (reine Verfolgung)', () => {
  const g = new Game({ seed: 3 });
  const z = g.zone;
  const a = airJet(g, 'f16', 0, z.x - 400, z.y);
  const heli = g.spawnUnit('gunship', 1, z.x, z.y);
  heli.hp = heli.maxHp = 1e6;
  launchMissile(g, a, UNITS.f16.weapons[0], heli, 500, true);
  heli.y += 150; // Ziel weicht aus, nachdem die Rakete gestartet ist
  run(g, 1.5);
  assert.equal(g.missiles.length, 0);
  assert.ok(heli.hp < 1e6, 'trifft trotzdem');
});

test('Flares: das Ziel wirft einen Täuschkörper, die abgelenkte Rakete trifft nicht', () => {
  const g = new Game({ seed: 4 });
  const z = g.zone;
  const a = airJet(g, 'f16', 0, z.x - 1500, z.y); // außer Sicht: beide schießen nicht selbst
  const b = airJet(g, 'su27', 1, z.x, z.y);
  const hp0 = b.hp;
  fixRng(g, 0); // Ablenkwurf gelingt immer (0 < decoy)
  launchMissile(g, a, UNITS.f16.weapons[0], b, 500, true);
  let flare = false;
  for (let i = 0; i < 2.5 / DT; i++) {
    g.update(DT);
    flare ||= g.effects.some((e) => e.type === 'flare' && e.team === 1);
  }
  assert.ok(flare, 'Täuschkörper als Effekt');
  assert.equal(g.missiles.length, 0, 'Rakete zerlegt');
  assert.equal(b.flares, 4, 'ein Täuschkörper verbraucht');
  assert.equal(b.hp, hp0, 'kein Schaden');
});

test('Flares: misslingt die Ablenkung, trifft die Rakete; ohne Flares wird keiner geworfen', () => {
  const g = new Game({ seed: 5 });
  const z = g.zone;
  const a = airJet(g, 'f16', 0, z.x - 1500, z.y);
  const b = airJet(g, 'su27', 1, z.x, z.y);
  b.hp = b.maxHp = 1e6;
  fixRng(g, 0.99); // Ablenkwurf misslingt (0,99 ≥ decoy)
  launchMissile(g, a, UNITS.f16.weapons[0], b, 500, true);
  run(g, 2.5);
  assert.equal(b.flares, 4, 'geworfen, aber ohne Wirkung');
  assert.ok(b.hp < 1e6, 'Treffer');
  b.flares = 0;
  fixRng(g, 0);
  const hp1 = b.hp;
  launchMissile(g, a, UNITS.f16.weapons[0], b, 500, true);
  run(g, 2.5);
  assert.equal(b.flares, 0);
  assert.ok(b.hp < hp1, 'ohne Flares keine Ablenkung');
});

test('Wärmesuchrakete ohne Ziel zerlegt sich nach höchstens life Sekunden', () => {
  const g = new Game({ seed: 6 });
  const z = g.zone;
  const a = airJet(g, 'f16', 0, z.x - 500, z.y);
  const heli = g.spawnUnit('gunship', 1, z.x + 4000, z.y);
  launchMissile(g, a, UNITS.f16.weapons[0], heli, 500, true);
  heli.hp = 0; // Ziel weg: die Rakete fliegt zur letzten Position, ist aber zu weit weg
  run(g, BALANCE.airFire.heat.life + 0.5);
  assert.equal(g.missiles.length, 0);
});

test('Wärmesuchraketen vom Boden: SAM-Startrampe, MANPADS und SAM auf dem Festungsturm', () => {
  for (const t of ['sam', 'manpads']) assert.ok(UNITS[t].weapons.some((w) => w.heat), `${t}: Wärmesuchrakete`);
  assert.ok(BUILDINGS.tower.roofs.sam.weapon.heat, 'Turm-SAM: Wärmesuchrakete');
  for (const type of ['sam', 'manpads']) {
    const g = new Game({ seed: 7 });
    const z = g.zone;
    const s = g.spawnUnit(type, 0, z.x - 200, z.y);
    const heli = g.spawnUnit('transporter', 1, z.x, z.y);
    heli.hp = heli.maxHp = 1e6;
    g.fog[0].revealAll?.();
    assert.ok(g.issue(0, { type: 'attack', ids: [s.id], targetId: heli.id }).ok);
    let m = null;
    for (let i = 0; i < 200 && !m; i++) {
      g.update(DT);
      m = g.missiles.find((x) => x.team === 0) ?? null;
    }
    assert.ok(m, `${type}: Rakete im Flug`);
    assert.equal(m.fromAir, false, 'vom Boden');
    assert.equal(heli.hp, 1e6, `${type}: kein Sofortschaden`);
  }
});

test('Festungsturm mit SAM-Dach startet eine Wärmesuchrakete, die Flares ablenken können', () => {
  const g = new Game({ map: createEmptyMap('Festung') });
  for (const u of g.units) u.alive = false;
  g.cleanup();
  const fob = g.buildings.find((b) => b.main && b.team === 0);
  const t = g.spawnBuilding('tower', 0, fob.cx + 6, fob.cy, { built: true });
  assert.ok(g.issue(0, { type: 'roof', buildingId: t.id, kind: 'sam' }).ok);
  run(g, BUILDINGS.tower.roofs.sam.time + 1);
  assert.equal(t.roof, 'sam');
  const crew = g.spawnUnit('rifleman', 0, t.x - 70, t.y);
  g.issue(0, { type: 'garrison', ids: [crew.id], houseId: t.id });
  run(g, 8);
  assert.ok(t.occupants.length > 0, 'besetzt');
  const jet = airJet(g, 'f16', 1, t.x + 300, t.y);
  jet.hp = jet.maxHp = 1e6;
  fixRng(g, 0); // Ablenkwurf gelingt immer
  let launched = false;
  for (let i = 0; i < 6 / DT && jet.flares === 5; i++) {
    jet.x = t.x + 300; // auf der Stelle halten
    jet.y = t.y;
    g.update(DT);
    launched ||= g.missiles.some((m) => m.team === 0);
  }
  assert.ok(launched, 'Turm hat eine Rakete gestartet');
  run(g, 1.5);
  assert.ok(jet.flares < 5, 'Flare gegen die Turm-Rakete');
  assert.equal(jet.hp, 1e6, 'abgelenkt, kein Schaden');
});
