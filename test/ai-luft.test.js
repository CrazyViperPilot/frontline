// KI nutzt die neuen Lufteinheiten (Paket K3, „KI nutzt die neuen Einheiten“): Aufklärungsdrohne am Heliport, Kamikazedrohnen
// gegen Panzer nahe der Konfliktzone und die A-10 statt eines Teils der F-16. Gezielte Lagen mit festen Stubs, kein KI-gegen-KI-Lauf.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { needA10 } from '../js/ai/army/combat.js';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { CITY } from '../js/data/city.js';
import { DRONE_ARMY, DRONE_FROM, DRONE_MONEY, FPV_ARMY, FPV_MONEY } from '../js/data/ai.js';

BALANCE.slotCap = 1000; // diese Tests prüfen nicht das Einheitenlimit

/** Szene: leere Karte, die KI (Team 1) mit einem Heliport als einzigem Ausbildungsgebäude; Befehle werden nur gesammelt. */
function scene(army) {
  const g = new Game({ seed: 7 });
  for (const u of g.units) u.alive = false; // Startarmeen weg
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, 'normal'); // legt selbst einen Befehl an (Schwierigkeit), daher erst danach die Sammlung
  const issued = [];
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  ai.pickProducer = () => ({ id: 9, queue: [] }); // der Heliport ist frei
  const z = g.zone;
  const s = {
    home: true,
    ax: z.x - 800,
    ay: z.y,
    zone: z,
    combat: Array.from({ length: army }, () => ({ x: 0, y: 0 })),
    units: [],
    producers: [],
    enemies: [],
  };
  return { g, ai, s, z, issued };
}

test('Aufklärungsdrohne: erst ab DRONE_ARMY Kampfeinheiten, DRONE_FROM s und Geld mit DRONE_MONEY Reserve', () => {
  const { g, ai, s, issued } = scene(DRONE_ARMY - 1);
  g.time = DRONE_FROM + 1;
  ai.drone(s);
  assert.equal(issued.length, 0, 'unter DRONE_ARMY keine Drohne');
  s.combat.push({ x: 0, y: 0 });
  g.time = DRONE_FROM - 1;
  ai.drone(s);
  assert.equal(issued.length, 0, 'vor DRONE_FROM keine Drohne');
  g.time = DRONE_FROM + 1;
  ai.drone(s);
  assert.deepEqual(issued, [{ type: 'train', buildingId: 9, unit: 'drone', now: true }], 'dann eine Drohne am Heliport');
  issued.length = 0;
  g.teams[1].res.money = UNITS.drone.cost.money + DRONE_MONEY - 1;
  ai.drone(s);
  assert.equal(issued.length, 0, 'ohne Geldreserve keine Drohne');
});

test('Aufklärungsdrohne: fliegt an den Zonenrand zur Gegnerseite und kehrt bei wenig Treibstoff heim', () => {
  const { g, ai, s, z, issued } = scene(DRONE_ARMY);
  g.time = DRONE_FROM + 1;
  const dr = { id: 4, type: 'drone', x: z.x - 3000, y: z.y, fuel: 40, def: UNITS.drone, order: { type: 'idle' }, alive: true };
  s.units.push(dr);
  ai.drone(s);
  assert.equal(issued.length, 1, 'Flugbefehl');
  assert.equal(issued[0].type, 'move');
  assert.deepEqual(issued[0].ids, [4]);
  const foe = g.map.spawns[0];
  const towardFoe = (issued[0].x - z.x) * (foe.x - z.x) + (issued[0].y - z.y) * (foe.y - z.y);
  assert.ok(towardFoe > 0, 'Ziel liegt auf der Seite des Gegners');
  dr.fuel = 0.2 * UNITS.drone.fuelMax; // unter SCOUT_FUEL: zurück zur Hauptstadt
  g.time += 60;
  ai.drone(s);
  assert.equal(issued.at(-1).x, s.ax, 'kehrt zur Hauptstadt zurück');
});

test('Kamikazedrohnen: nur mit gesehenem Panzer nahe der Zone kaufen, Angriff auf den nächsten, nicht auf ferne', () => {
  const { g, ai, s, z, issued } = scene(FPV_ARMY);
  g.teams[1].res.money = UNITS.fpv.cost.money + FPV_MONEY;
  ai.kamikaze(s);
  assert.equal(issued.length, 0, 'ohne Panzer kein Kauf');
  const near = { id: 21, type: 'tank', x: z.x + 100, y: z.y, def: { armor: 'heavy', air: false } };
  const far = { id: 22, type: 'tank', x: z.x + z.r + 1000, y: z.y, def: { armor: 'heavy', air: false } };
  s.enemies.push(far, near);
  ai.kamikaze(s);
  assert.deepEqual(issued, [{ type: 'train', buildingId: 9, unit: 'fpv', now: true }], 'mit Panzer nahe der Zone: eine Kamikazedrohne');
  issued.length = 0;
  g.time = 100;
  s.units.push({ id: 1, type: 'fpv', order: { type: 'idle' } }, { id: 2, type: 'fpv', order: { type: 'attack' } });
  g.teams[1].res.money = 0;
  ai.kamikaze(s);
  assert.deepEqual(issued, [{ type: 'attack', ids: [1], targetId: 21 }], 'nur die bereite Drohne greift den nahen Panzer an');
  issued.length = 0;
  s.units.push({ id: 3, type: 'fpv', order: { type: 'idle' } });
  ai.kamikaze(s);
  assert.equal(issued.length, 0, 'innerhalb FPV_EVERY s kein neuer Befehl');
});

test('A-10: nur bei vielen gesehenen schweren Fahrzeugen und bis CITY.ai.a10Share der Kampfflugzeuge', () => {
  assert.equal(needA10(CITY.ai.a10Heavy - 1, 0, 4), false, 'zu wenige schwere Fahrzeuge: keine A-10');
  assert.equal(needA10(CITY.ai.a10Heavy, 0, 4), true, 'ab a10Heavy: eine A-10 bei vier Kampfflugzeugen');
  assert.equal(needA10(CITY.ai.a10Heavy, 1, 4), false, 'Anteil erreicht: F-16 wie bisher');
  assert.equal(needA10(CITY.ai.a10Heavy, 0, 0), false, 'ohne Kampfflugzeuge keine A-10');
});

test('A-10: greift niemals gegnerische Luftziele an, fliegt aber Boden-Luftschläge', async () => {
  const { airReach } = await import('../js/ai/army/combat.js');
  assert.equal(airReach(UNITS.a10), 0, 'A-10 hat keine Luft-Luft-Reichweite');
  const { KIND_ID } = await import('../js/data/citykinds.js');
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const m = g.mainFob(1);
  const c = g.city[1];
  const stand = { id: 778, alive: true, built: true, team: 1, type: 'stand', x: m.x, y: m.y, queue: [], cityCell: 0 };
  c.kind[0] = KIND_ID.stand;
  c.level[0] = 1;
  c.ents.set(0, stand);
  const issued = [];
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  const a10 = {
    id: 9, kind: 'unit', type: 'a10', team: 1, def: UNITS.a10, x: m.x, y: m.y, alive: true,
    parked: true, jet: { ready: true, qra: null, alert: false, home: 778 }, order: { type: 'idle' },
  };
  const base = ai.snapshot();
  const enemyHeli = { id: 70, kind: 'unit', type: 'gunship', team: 0, def: UNITS.gunship, x: base.zone.x + 1500, y: base.zone.y, alive: true, parked: false };
  g.time = 100;
  ai.jets({ ...base, units: [a10], enemies: [enemyHeli] });
  assert.equal(issued.filter((x) => x.type === 'attack').length, 0, 'A-10 bekommt keinen Luft-Angriffsbefehl');
  // Mit Boden-Panzergruppe: A-10 fliegt Luftschlag
  issued.length = 0;
  g.time = 130;
  const tank = { id: 71, kind: 'unit', type: 'tank', team: 0, def: UNITS.tank, x: base.zone.x, y: base.zone.y, alive: true };
  ai.jets({ ...base, units: [a10], enemies: [enemyHeli, tank] });
  const strikes = issued.filter((x) => x.type === 'airstrike');
  assert.equal(strikes.length, 1, 'A-10 startet Boden-Luftschlag trotz feindlichem Hubschrauber');
  assert.equal(strikes[0].targetId, undefined, 'Flächen-Luftschlag ohne targetId');
});

test('aiNeed(): baut proaktiv Kerosin-Raffinerie ab Heliport/Bahn und begrenzt auf CITY.ai.keroMax', async () => {
  const { aiNeed } = await import('../js/ai/city/need.js');
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  c.stats.powerUse = 0;
  c.stats.fill = 1;
  c.kero = CITY.ai.lowKero + 500; // noch genug Kerosin im Lager
  // Mit Heliport und Grundketten (bm, steel, mun), aber 0 kero: proaktiv eine Kerosin-Raffinerie
  const first = aiNeed(g, c, { res: 10, bm: 1, steel: 1, mun: 1, barracks: 1, factory: 1, heliport: 2 });
  assert.equal(first, 'kero', 'proaktive erste Kerosin-Raffinerie bei vorhandenem Heliport');
  // Obergrenze keroMax greift auch bei kero = 0
  c.kero = 0;
  const capped = aiNeed(g, c, { res: 40, com: 6, bm: 4, mun: 4, fuel: 4, steel: 4, kero: CITY.ai.keroMax, barracks: 2, factory: 2, heliport: 5, hospital: 1, uni: 1, dc: 1 });
  assert.notEqual(capped, 'kero', `ab keroMax (${CITY.ai.keroMax}) keine weitere Kerosin-Raffinerie`);
});

