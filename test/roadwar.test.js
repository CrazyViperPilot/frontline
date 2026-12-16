// Straßen zerstören und räumen (Paket „Straßen“, Teil 3, PRD §15 „Straßentransport“, §6 „Bagger“): Beschuss nur auf Befehl, Schutt
// unterbricht Wege, Baufahrzeug und Bagger räumen ihn, der Bagger reißt gegnerische Straßen ab, die KI räumt eigenen Schutt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { CITY } from '../js/data/city.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { roadTarget, isRubble, cellCenter, damageRoad, roadWeapon } from '../js/game/roadwar.js';
import { supplyOf, trainRate, transportOf } from '../js/game/transport.js';
import { cityTrainers } from '../js/game/city/query.js';
import { canZone } from '../js/game/city/cells.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { MAP_ROAD } from '../js/game/roads.js';

const DT = 0.1;
const run = (g, s) => {
  for (let k = 0; k < Math.round(s / DT); k++) g.update(DT);
};
const kas = (g, t = 0) => cityTrainers(g, t).find((e) => e.produces.includes('rifleman'));

/** Spiel mit Stadt; eine eigene Straßenzelle auf dem Versorgungsweg der Kaserne von Team 0. */
function setup() {
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  const path = supplyOf(g, c, kas(g).cityCell).path;
  const i = [...path].find((j) => c.kind[j] === KIND_ID.road);
  assert.ok(i !== undefined, 'eigene Straße auf dem Weg der Kaserne');
  return { g, c, i, ...cellCenter(g, i) };
}

test('Waffen: Panzer, Schützenpanzer, Panzerabwehr und Kampfhubschrauber können Straßen beschießen, Schützen und Jets nicht', () => {
  const g = new Game({ seed: 3 });
  const has = (type) => !!roadWeapon(g.spawnUnit(type, 0, 500, 500));
  for (const t of ['tank', 'ifv', 'at', 'gunship', 'pzh']) assert.ok(has(t), t);
  for (const t of ['rifleman', 'truck', 'f16']) assert.equal(has(t), false, t);
});

test('Beschuss nur auf Befehl: ein Panzer neben der Straße schießt nicht von selbst darauf', () => {
  const { g, i, x, y } = setup();
  g.spawnUnit('tank', 1, x + 150, y);
  run(g, 10);
  assert.ok(roadTarget(g, i), 'Straße steht');
  assert.equal(g.roadHp?.[i], undefined, 'kein Schaden');
});

test('Befehl shellRoad: Panzer zerstört die Straße, Schutt unterbricht die Versorgung der Kaserne; Baufahrzeug räumt, die Straße ist wieder da', () => {
  const { g, c, i, x, y } = setup();
  const k = kas(g);
  assert.ok(trainRate(g, k) > 0);
  // eigener Panzer sprengt die eigene Straße (erlaubt; ein gegnerischer würde von der Startarmee beschossen)
  const tank = g.spawnUnit('tank', 0, x + 200, y);
  const r = g.issue(0, { type: 'shellRoad', ids: [tank.id], c0: i % c.cols, r0: Math.floor(i / c.cols) });
  assert.ok(r.ok, r.reason);
  for (let s = 0; s < 60 && roadTarget(g, i); s++) run(g, 1);
  assert.equal(roadTarget(g, i), null, 'Straße zerstört');
  assert.ok(isRubble(g, i), 'Schutt');
  assert.equal(c.kind[i], 0);
  assert.equal(canZone(g, c, i), false, 'auf Schutt wird nicht gebaut');
  assert.equal(tank.order.type, 'idle', 'Auftrag erledigt');
  assert.equal(trainRate(g, k), 0, 'Weg unterbrochen: Ausbildung steht');
  // Baufahrzeug räumt
  const eng = g.spawnUnit('engineer', 0, x - 80, y);
  const q = g.issue(0, { type: 'clearRubble', ids: [eng.id], c0: i % c.cols, r0: Math.floor(i / c.cols) });
  assert.ok(q.ok, q.reason);
  run(g, CITY.roadWar.clearTime + 6);
  assert.equal(isRubble(g, i), false, 'geräumt');
  assert.equal(c.kind[i], KIND_ID.road, 'eigene Straße wieder da');
  assert.ok(trainRate(g, k) > 0, 'Versorgung wieder da');
});

test('Befehl shellRoad: keine Straße, Brücke oder ohne passende Waffe abgelehnt', () => {
  const { g, c, x, y } = setup();
  const rifle = g.spawnUnit('rifleman', 1, x, y);
  const tank = g.spawnUnit('tank', 1, x, y);
  assert.equal(g.issue(1, { type: 'shellRoad', ids: [rifle.id], c0: 1, r0: 1 }).ok, false, 'Schütze');
  const free = c.kind.findIndex((v, j) => !v && !g.roads?.kind[j] && canZone(g, c, j));
  const r = g.issue(1, { type: 'shellRoad', ids: [tank.id], c0: free % c.cols, r0: Math.floor(free / c.cols) });
  assert.equal(r.ok, false);
  assert.match(r.reason, /keine Straße/);
});

test('Stadtstraße der Karte: Schutt für beide Teams, Bagger räumt ihn (Straße wieder da)', () => {
  const g = new Game({ seed: 3 });
  const R = g.roads;
  const i = R.kind.findIndex((v) => v === MAP_ROAD);
  assert.ok(i >= 0);
  assert.equal(roadTarget(g, i).owner, -1);
  for (let k = 0; k < 10; k++) damageRoad(g, i, 100);
  assert.ok(isRubble(g, i));
  assert.equal(R.kind[i], 0);
  const { x, y } = cellCenter(g, i);
  const ex = g.spawnUnit('excavator', 0, x + 40, y);
  const r = g.issue(0, { type: 'dig', ids: [ex.id], c0: i % R.cols, r0: Math.floor(i / R.cols), c1: i % R.cols, r1: Math.floor(i / R.cols) });
  assert.ok(r.ok, r.reason);
  run(g, 12);
  assert.equal(isRubble(g, i), false);
  assert.equal(R.kind[i], MAP_ROAD, 'Stadtstraße wieder da');
});

test('Bagger reißt eine gegnerische Straße ab (ohne Schutt), gegnerische Gebäude nicht', () => {
  const g = new Game({ seed: 3 });
  const o = g.city[1];
  const i = o.list.find((j) => o.kind[j] === KIND_ID.road);
  const { x, y } = cellCenter(g, i);
  const ex = g.spawnUnit('excavator', 0, x + 40, y);
  const r = g.issue(0, { type: 'dig', ids: [ex.id], c0: i % o.cols, r0: Math.floor(i / o.cols), c1: i % o.cols, r1: Math.floor(i / o.cols) });
  assert.ok(r.ok, r.reason);
  run(g, 10);
  assert.equal(o.kind[i], 0, 'abgerissen');
  assert.equal(isRubble(g, i), false, 'ohne Schutt');
  const b = o.list.find((j) => o.kind[j] && o.kind[j] !== KIND_ID.road);
  const r2 = g.issue(0, { type: 'dig', ids: [ex.id], c0: b % o.cols, r0: Math.floor(b / o.cols), c1: b % o.cols, r1: Math.floor(b / o.cols) });
  assert.equal(r2.ok, false, 'gegnerisches Gebäude: angreifen statt baggern');
});

test('KI räumt Schutt ihrer Straßen mit einem freien Baufahrzeug; Spielstand behält Schutt und Schaden', () => {
  const g = new Game({ seed: 3 });
  const c = g.city[1];
  const i = c.list.find((j) => c.kind[j] === KIND_ID.road);
  for (let k = 0; k < 5; k++) damageRoad(g, i, 100);
  assert.ok(isRubble(g, i));
  const j = c.list.find((x) => c.kind[x] === KIND_ID.road);
  damageRoad(g, j, 50);
  const { game } = restoreGame(snapshotGame(g, null));
  assert.ok(isRubble(game, i), 'Schutt im Spielstand');
  assert.equal(game.roadHp[j], CITY.roadWar.hp - 50, 'Schaden im Spielstand');
  const ai = new AI(g, 1, 'normal');
  ai.repairRoads(ai.snapshot());
  const eng = g.units.find((u) => u.team === 1 && u.order.type === 'clearRubble');
  assert.ok(eng, 'Baufahrzeug räumt');
  for (let s = 0; s < 120 && isRubble(g, i); s++) run(g, 1);
  assert.equal(isRubble(g, i), false, 'geräumt');
  assert.equal(c.kind[i], KIND_ID.road);
});

test('Gemeinsame Kartenstraße und Nachbarspur: Zerstören und Räumen aktualisiert Spuren, Liste und Stau beider Teams', () => {
  const g = new Game({ seed: 3, startMoney: 20000 });
  g.mainFob(0).store.bm = 30000;
  const R = g.roads;
  const c0 = g.city[0];
  const c1 = g.city[1];
  // Zusammenhängendes Paar auf einer Kartenstraße mit zwei freien Nachbarzellen für eine eigene Nachbarspur von Team 0
  let pick = null;
  for (let r = 2; r < R.rows - 2 && !pick; r++) {
    for (let q = 2; q < R.cols - 3 && !pick; q++) {
      const m0 = r * R.cols + q;
      const m1 = m0 + 1;
      const o0 = (r + 1) * R.cols + q;
      const o1 = o0 + 1;
      if (R.kind[m0] !== MAP_ROAD || R.kind[m1] !== MAP_ROAD) continue;
      if (!canZone(g, c0, o0) || !canZone(g, c0, o1) || c0.kind[o0] || c0.kind[o1]) continue;
      pick = { q, r, m0, m1, o0, o1 };
    }
  }
  assert.ok(pick, 'Kartenstraße mit freiem Rand für Nachbarspur');

  const isSorted = (arr) => { for (let k = 1; k < arr.length; k++) if (arr[k] <= arr[k - 1]) return false; return true; };
  assert.ok(g.issue(0, { type: 'city', kind: 'road', c0: pick.q, r0: pick.r + 1, c1: pick.q + 1, r1: pick.r + 1 }).ok);
  const tr0Init = supplyOf(g, c0, kas(g, 0).cityCell);
  assert.ok(tr0Init.path);

  const readBoth = () => {
    const t0 = transportOf(g, c0);
    const t1 = transportOf(g, c1);
    assert.ok(isSorted(t0.list) && isSorted(t1.list), 'Straßenlisten aufsteigend geordnet');
    return {
      t0: { lanes: [t0.lanes[pick.m0], t0.lanes[pick.o0]], cap: [t0.cap[pick.m0], t0.cap[pick.o0]], list: [...t0.list], fO0: t0.factor[pick.o0], fM0: t0.factor[pick.m0], lO0: t0.load[pick.o0], lM0: t0.load[pick.m0] },
      t1: { lanes: [t1.lanes[pick.m0], t1.lanes[pick.o0]], cap: [t1.cap[pick.m0], t1.cap[pick.o0]], list: [...t1.list], fM0: t1.factor[pick.m0], lM0: t1.load[pick.m0] },
    };
  };

  // Ausgangsstand: bei Team 0 bildet eigene Straße mit Kartenstraße mindestens 2 Spuren; bei Team 1 zählt nur die Kartenstraße
  const s0 = readBoth();
  assert.ok(s0.t0.lanes[0] >= 2 && s0.t0.lanes[1] >= 2, `Team 0 mehrspurig (${s0.t0.lanes})`);
  assert.equal(s0.t0.cap[0], CITY.transport.mapCap * s0.t0.lanes[0]);
  assert.equal(s0.t0.cap[1], CITY.transport.cap * s0.t0.lanes[1]);
  assert.equal(s0.t1.lanes[1], 0, 'Team 1 sieht fremde Straße nicht');
  assert.equal(s0.t1.cap[1], 0);

  // Stau und Last auf eigener Straße o0 und Kartenstraße m0 setzen
  const tr0 = transportOf(g, c0);
  const tr1 = transportOf(g, c1);
  tr0.factor[pick.o0] = 0.5;
  tr0.load[pick.o0] = 10;
  tr0.factor[pick.m0] = 0.6;
  tr1.factor[pick.m0] = 0.7;

  // 1) Eigene Straße o0 zerstören -> Team 0 verliert o0 (Stau/Last zurückgesetzt), Team 1 behält m0
  for (let k = 0; k < 10 && !isRubble(g, pick.o0); k++) damageRoad(g, pick.o0, 100);
  assert.ok(isRubble(g, pick.o0), 'eigene Straße zerstört');
  const sOwnCut = readBoth();
  assert.equal(sOwnCut.t0.lanes[1], 0);
  assert.equal(sOwnCut.t0.cap[1], 0);
  assert.equal(sOwnCut.t0.fO0, 1, 'Stau auf zerstörter eigener Straße zurückgesetzt');
  assert.equal(sOwnCut.t0.lO0, 0, 'Last auf zerstörter eigener Straße zurückgesetzt');
  assert.ok(Math.abs(sOwnCut.t0.fM0 - 0.6) < 1e-6, 'Stau auf verbliebener Kartenstraße bleibt erhalten');
  assert.ok(Math.abs(sOwnCut.t1.fM0 - 0.7) < 1e-6, 'Team 1 Stau auf Kartenstraße unverändert');

  // Eigene Straße wiederherstellen (Baufahrzeug räumt)
  const ptO = cellCenter(g, pick.o0);
  const eng = g.spawnUnit('engineer', 0, ptO.x - 40, ptO.y);
  assert.ok(g.issue(0, { type: 'clearRubble', ids: [eng.id], c0: pick.q, r0: pick.r + 1 }).ok);
  run(g, CITY.roadWar.clearTime + 6);
  assert.equal(isRubble(g, pick.o0), false);
  const sOwnBack = readBoth();
  assert.deepEqual(sOwnBack.t0.lanes, s0.t0.lanes, 'Team 0 Spuren wiederhergestellt');
  assert.deepEqual(sOwnBack.t0.cap, s0.t0.cap, 'Team 0 Kapazität wiederhergestellt');
  assert.deepEqual(sOwnBack.t0.list, s0.t0.list, 'Team 0 Straßenliste wiederhergestellt');

  // 2) Gemeinsame Kartenstraße m0 zerstören -> beide Teams verlieren m0 inkl. Stau-Reset
  transportOf(g, c0).factor[pick.m0] = 0.55;
  transportOf(g, c1).factor[pick.m0] = 0.65;
  for (let k = 0; k < 10 && !isRubble(g, pick.m0); k++) damageRoad(g, pick.m0, 100);
  assert.ok(isRubble(g, pick.m0), 'Kartenstraße zerstört');
  const sMapCut = readBoth();
  assert.equal(sMapCut.t0.lanes[0], 0);
  assert.equal(sMapCut.t0.cap[0], 0);
  assert.equal(sMapCut.t0.fM0, 1, 'Team 0 Stau auf zerstörter Kartenstraße zurückgesetzt');
  assert.equal(sMapCut.t1.lanes[0], 0);
  assert.equal(sMapCut.t1.cap[0], 0);
  assert.equal(sMapCut.t1.fM0, 1, 'Team 1 Stau auf zerstörter Kartenstraße zurückgesetzt');

  // Kartenstraße räumen -> beide Teams bekommen exakt die vorherigen Spuren und Listen zurück
  const ptM = cellCenter(g, pick.m0);
  const eng2 = g.spawnUnit('engineer', 0, ptM.x - 40, ptM.y);
  assert.ok(g.issue(0, { type: 'clearRubble', ids: [eng2.id], c0: pick.q, r0: pick.r }).ok);
  run(g, CITY.roadWar.clearTime + 6);
  assert.equal(isRubble(g, pick.m0), false);
  const sMapBack = readBoth();
  assert.deepEqual(sMapBack.t0.lanes, s0.t0.lanes);
  assert.deepEqual(sMapBack.t0.cap, s0.t0.cap);
  assert.deepEqual(sMapBack.t0.list, s0.t0.list);
  assert.deepEqual(sMapBack.t1.lanes, s0.t1.lanes);
  assert.deepEqual(sMapBack.t1.cap, s0.t1.cap);
  assert.deepEqual(sMapBack.t1.list, s0.t1.list);
});

