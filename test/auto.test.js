// AUTO: Befehle, Routinen, Replays und Spielstände (frontline6-replay.md §3–§7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { parkNew } from '../js/game/aircraft.js';
import { armyAutoOn, SQUAD_AUTO } from '../js/game/automation.js';
import { nearestPassable } from '../js/game/movement.js';
import { alertOn } from '../js/game/scramble.js';
import { squadAt } from '../js/game/squads.js';
import { canContinue, replayBody, startReplay, stateSum, stateValue } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { restoreGame, SAVE_FORMAT, snapshotGame } from '../js/game/savegame.js';
import { pack, unpack } from '../js/core/snapshot.js';
import { mkGame, noCrew, run, trainer } from './util.js';
import { setLevel } from './cityhelp.js';

const T = BALANCE.auto.every;
const version = 'test-auto';
const mine = (g, type) => g.units.find((u) => u.team === 0 && u.type === type);
const issue = (g, cmd, team = 0) => {
  const result = g.issue(team, cmd);
  assert.ok(result.ok, result.reason);
  return result;
};
const army = (g, key, on = true) => issue(g, { type: 'armyAuto', key, on });
const toggle = (g, key, on = true, slot = 1) => issue(g, { type: 'squadAuto', key, on, slot });
const form = (g, types, slot = 1) => issue(g, { type: 'squadForm', slot, ids: types.map((type) => mine(g, type).id) }).squad;

test('Automatikschalter: Prüfsumme sieht jeden einzeln, Massenschalter bleiben beim Anhalten gesetzt', () => {
  const g = mkGame({ seed: 3 });
  const a = form(g, ['tank', 'truck']);
  const b = form(g, ['ifv'], 2);
  assert.ok(!('auto' in stateValue(g)));
  const sum = stateSum(g);
  for (const key of Object.keys(SQUAD_AUTO)) {
    toggle(g, key);
    assert.notEqual(stateSum(g), sum, key);
    toggle(g, key, false);
    assert.equal(stateSum(g), sum, key);
  }
  for (const [key, on] of [['paused', true], ['airAlert', false], ['city', true]]) {
    army(g, key, on);
    assert.notEqual(stateSum(g), sum, key);
    army(g, key, !on);
    assert.equal(stateSum(g), sum, key);
  }
  assert.equal(armyAutoOn(g, 0, 'airAlert'), true);
  assert.equal(g.issue(0, { type: 'squadAuto', key: 'supply', on: true, slot: 2 }).ok, false);
  assert.equal(g.issue(1, { type: 'squadAuto', key: 'repair', on: true, slot: 1 }).ok, false);
  assert.equal(g.issue(0, { type: 'armyAuto', key: 'research', on: true }).ok, false);
  issue(g, { type: 'squadAuto', key: 'supply', on: true });
  army(g, 'paused');
  assert.equal(a.auto.supply, true);
  assert.equal(b.auto.supply, true);
  issue(g, { type: 'squadAuto', key: 'supply', on: false });
  assert.equal(a.auto, null);
  assert.equal(b.auto, null);
});

test('Auffüllen: freier Ausbildungsplatz, Pause, genau bis zur Sollstärke', () => noCrew(() => {
  const g = mkGame({ seed: 3 });
  const sq = form(g, ['rifleman']);
  issue(g, { type: 'squadTarget', slot: 1, target: { rifleman: 2 } });
  toggle(g, 'refill');
  army(g, 'paused');
  const b = trainer(g, 'rifleman');
  run(g, T);
  assert.equal(b.queue.length, 0);
  army(g, 'paused', false);
  run(g, T);
  assert.equal(b.queue[0]?.autoSlot, sq.slot);
  const sum = stateSum(g);
  b.queue[0].autoSlot = 2;
  assert.notEqual(stateSum(g), sum);
  b.queue[0].autoSlot = sq.slot;
  assert.equal(stateSum(g), sum);
  b.queueTimes[0] = UNITS.rifleman.buildTime;
  run(g, T);
  assert.equal(sq.ids.length, 2);
  assert.equal(b.queue.length, 0);
}));

test('Reparatur: Werkstattfahrt, Einzelbefehl und Zurückholen', () => {
  const g = mkGame({ seed: 3 });
  const tank = mine(g, 'tank');
  const sq = form(g, ['tank', 'rifleman']);
  g.city[0].metal = 100;
  tank.hp = tank.maxHp * BALANCE.auto.repairBelow / 2;
  toggle(g, 'repair');
  issue(g, { type: 'stop', ids: [tank.id] });
  run(g, T);
  assert.deepEqual(sq.manual, [tank.id]);
  assert.equal(tank.order.type, 'idle');
  issue(g, { type: 'stop', ids: sq.ids });
  run(g, T);
  assert.equal(tank.order.auto, 'repair');
  assert.equal(tank.order.bay.id, trainer(g, 'tank').id);
  issue(g, { type: 'stop', ids: [tank.id] });
  run(g, T);
  assert.equal(tank.order.type, 'idle');
});

test('Reparatur: Fahrzeug unter Schwelle fährt zum nahen Bergepanzer', () => {
  const g = mkGame({ seed: 3 });
  const tank = mine(g, 'tank');
  const r = UNITS.recovery;
  const hq = g.mainFob(0);
  const p = nearestPassable(g.grid, hq.x + r.pickupRange / 2, hq.y, 0);
  const recovery = g.spawnUnit('recovery', 0, p.x, p.y);
  const q = nearestPassable(g.grid, p.x + (r.pickupRange + r.repairRange) / 2, p.y, 0);
  Object.assign(tank, q);
  form(g, ['tank']);
  tank.hp = tank.maxHp / 4;
  toggle(g, 'repair');
  g.steps = T * BALANCE.tickRate - 1;
  run(g, 1 / BALANCE.tickRate);
  assert.equal(tank.order.auto, 'repair');
  assert.equal(tank.order.x, recovery.x);
  assert.equal(tank.order.y, recovery.y);
});

test('LKW-Nachschub: Ladungsart, Fahrt zum Verband, Pause bricht Fahrt ab', () => {
  const g = mkGame({ seed: 3 });
  const truck = mine(g, 'truck');
  const tank = mine(g, 'tank');
  const hq = g.mainFob(0);
  const dest = nearestPassable(g.grid, hq.x + 820, hq.y, 0);
  Object.assign(tank, dest);
  tank.ammo = 0;
  tank.fuel = 1;
  form(g, ['truck', 'tank']);
  toggle(g, 'supply');
  run(g, T);
  assert.equal(truck.order.type, 'load');
  assert.equal(truck.preset, 'mun+fuel');
  for (let i = 0; i < 10 && truck.order.type !== 'move'; i++) run(g, T);
  assert.equal(truck.order.auto, 'supply');
  assert.equal(truck.order.type, 'move');
  assert.equal(truck.order.x, tank.x);
  assert.ok(truck.cargo.mun > 0 && truck.cargo.fuel > 0);
  army(g, 'paused');
  assert.equal(truck.order.type, 'idle');
  run(g, T);
  assert.equal(truck.order.type, 'idle');
  army(g, 'paused', false);
  run(g, T);
  assert.equal(truck.order.type, 'move');
  for (let i = 0; i < 30 && tank.ammo === 0; i++) run(g, T);
  assert.ok(tank.ammo > 0 && tank.fuel > 1, 'vorhandenes Nachfüllen aus der LKW-Ladung');
});

test('Forschung: manuelle Warteschlange bleibt, Pause verhindert den automatischen Auftrag', () => {
  const g = mkGame({ seed: 3, research: true, startMoney: 100000 });
  setLevel(g, 'uni', 1);
  army(g, 'research');
  const tech = g.teams[0].tech;
  issue(g, { type: 'research', buildingId: g.mainFob(0).id, key: 'def1' });
  run(g, T);
  assert.equal(tech.cur.key, 'def1');
  assert.deepEqual(tech.queue, []);
  army(g, 'paused');
  issue(g, { type: 'cancelResearch', key: 'def1' });
  run(g, T);
  assert.equal(tech.cur, null);
  army(g, 'paused', false);
  run(g, T);
  assert.ok(tech.cur, 'Forschung startet direkt aus der Simulation');
});

test('Luftbereitschaft: Vorgabe gilt beim Parken eines neuen Jets, Q bleibt je Jet', () => {
  const g = mkGame({ seed: 3 });
  const b = g.depotOf(0);
  const add = () => {
    const u = g.spawnUnit('f16', 0, b.x, b.y);
    parkNew(g, u, b);
    return u;
  };
  const old = add();
  assert.ok(alertOn(old));
  army(g, 'airAlert', false);
  const off = add();
  assert.ok(!alertOn(off));
  assert.ok(alertOn(old));
  issue(g, { type: 'scramble', ids: [off.id], on: true });
  assert.ok(alertOn(off));
  army(g, 'airAlert');
  assert.ok(alertOn(add()));
});

test('Replay zeichnet nur Schalter auf, Spielstand setzt laufende AUTO-Ausbildung und Aufzeichnung bitgleich fort [langsam]', async () => {
  const g = mkGame({ seed: 3, research: true, startMoney: 100000 });
  setLevel(g, 'uni', 1);
  const sq = form(g, ['rifleman']);
  issue(g, { type: 'squadTarget', slot: 1, target: { rifleman: 2 } });
  const old = restoreGame(snapshotGame(g, [])).game;
  assert.equal(squadAt(old, 0, 1).auto, null);
  assert.equal(armyAutoOn(old, 0, 'airAlert'), true);
  startReplay(g, { version, saveFormat: SAVE_FORMAT, snap: JSON.stringify(snapshotGame(g, [])), human: [0] });
  toggle(g, 'refill');
  army(g, 'research');
  army(g, 'city');
  army(g, 'paused');
  run(g, T);
  army(g, 'paused', false);
  run(g, T);
  assert.equal(trainer(g, 'rifleman').queue[0]?.autoSlot, 1);
  assert.ok(g.teams[0].tech.cur);
  const { game: copy } = restoreGame(await unpack(await pack(snapshotGame(g, []))));
  assert.ok(canContinue(copy, version));
  assert.equal(stateSum(copy), stateSum(g));
  army(g, 'airAlert', false);
  army(copy, 'airAlert', false);
  run(g, 15);
  run(copy, 15);
  assert.equal(sq.ids.length, 2);
  assert.deepEqual(snapshotGame(copy, []), snapshotGame(g, []));
  const body = await unpack(await pack(replayBody(g)));
  assert.deepEqual(body.cmds.map(([, , cmd]) => cmd.type), ['squadAuto', 'armyAuto', 'armyAuto', 'armyAuto', 'armyAuto', 'armyAuto']);
  const playback = createPlayback(body);
  while (!playback.done) playback.step();
  assert.equal(playback.mismatch, null);
  assert.ok(playback.endSum);
  assert.equal(stateSum(playback.game), stateSum(g));
});
