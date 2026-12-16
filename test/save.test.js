// Spielstand: Speichern, JSON, Laden und Weiterspielen muss bitgenau dasselbe ergeben wie ohne Unterbrechung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { pack, unpack, encode, decode } from '../js/core/snapshot.js';
import { generateMap } from '../js/game/map.js';
import { demolish } from '../js/game/city/clearing.js';
import { CITY } from '../js/data/city.js';
import { transportOf, transportInfo, supplyOf } from '../js/game/transport.js';
import { cityTrainers } from '../js/game/city/query.js';
import { stateSum } from '../js/game/replay.js';

const DT = 0.05;
const run = (g, ai, n) => {
  for (let i = 0; i < n; i++) {
    ai.update(DT);
    g.update(DT);
  }
};

test('Laden und Weiterspielen ist identisch zum durchgehenden Spiel [langsam]', async () => {
  const opts = { seed: 11, weather: 'random', research: true, river: true };
  const g1 = new Game(opts);
  const a1 = new AI(g1, 1, 'normal');
  run(g1, a1, 1500);
  const snap = snapshotGame(g1, a1);
  const bytes = await pack(snap);
  const { game: g2, ai: a2 } = restoreGame(await unpack(bytes));
  assert.equal(g2.time, g1.time);
  assert.equal(g2.units.length, g1.units.length);
  assert.equal(g2.teams[0].res.bm, g1.teams[0].res.bm);
  assert.equal(g2.units[0].ammo, g1.units[0].ammo);
  sameDerived(g2, g1);
  // Abgeleitetes steht nicht im Stand (v5.62): Gelände nur als Grobraster, Raster nur als Unterschied, keine Sichtfelder der Entities
  const sg = gameOf(snap);
  assert.deepEqual(Object.keys(sg.relief), ['coarse'], 'Zufallskarte: nur das Grobraster des Geländes');
  assert.deepEqual(Object.keys(sg.grid).sort(), ['delta', 'keep']);
  assert.ok(!JSON.stringify(snap).includes('"fogCells"'), 'keine Sichtfelder im Stand');
  run(g1, a1, 1200);
  run(g2, a2, 1200);
  assert.deepEqual(snapshotGame(g2, a2), snapshotGame(g1, a1));
  console.log('Spielstand gz-Bytes:', bytes.length);
});

/** Wurzel-Spielobjekt eines Abbilds (Felder von Game), Verweise aufgelöst. */
function gameOf(snap) {
  const at = (v) => (v && v.$r !== undefined ? snap.table[v.$r] : v);
  return at(at(snap.root).game).p;
}

/** Beim Laden neu erzeugtes Gelände und Raster gleichen bitgenau dem Original. */
function sameDerived(g2, g1) {
  assert.deepEqual(Array.from(g2.relief?.fine ?? []), Array.from(g1.relief?.fine ?? []), 'Gelände (Feinraster)');
  assert.deepEqual(Object.keys(g2.grid), Object.keys(g1.grid));
  for (const k of Object.keys(g1.grid)) {
    const a = g1.grid[k];
    if (ArrayBuffer.isView(a)) assert.ok(g2.grid[k].constructor === a.constructor && Buffer.compare(Buffer.from(g2.grid[k].buffer), Buffer.from(a.buffer)) === 0, `Raster ${k}`);
    else assert.deepEqual(g2.grid[k], a, `Raster ${k}`);
  }
}

test('Karte aus dem Editor (Gelände aus map.relief): Stand ohne Gelände, Raster mit gerodeten Häusern, Weiterspielen identisch', async () => {
  const map = JSON.parse(JSON.stringify(generateMap(5, { river: true }))); // wie eine gespeicherte Karte: Gelände nur als Text
  const g1 = new Game({ seed: 5, map, river: true, startMoney: 5000 });
  const a1 = new AI(g1, 1, 'normal');
  run(g1, a1, 600);
  assert.equal(gameOf(snapshotGame(g1, a1)).relief, null, 'Gelände entspricht map.relief: nicht gespeichert');
  // Räumen streicht ein Haus aus der Karte: das Grundraster des Stands muss danach zur geänderten Karte passen
  const b = map.town.buildings.find((o) => CITY.clearable.includes(o.kind) && !o.angle && !g1.houseBySrc.get(o)?.occupants.length);
  const n = map.town.buildings.length;
  demolish(g1, b, { rects: [] });
  assert.equal(map.town.buildings.length, n - 1);
  const snap = snapshotGame(g1, a1);
  const { game: g2, ai: a2 } = restoreGame(await unpack(await pack(snap)));
  sameDerived(g2, g1);
  run(g1, a1, 600);
  run(g2, a2, 600);
  assert.deepEqual(snapshotGame(g2, a2), snapshotGame(g1, a1));
});

// Schritte (je DT), die der Test höchstens auf einen Stau wartet: der erste Stau auf Seed 11 kommt erst um 600 s Spielzeit
// (mit 6000 Schritten = 300 s je Schleife hing der Test an einem Fenster von wenigen Sekunden)
const JAM_WAIT = 16000;

test('Stadt mit Stau (v5.20): Stau-Faktor c.congestion wird gespeichert, Laden und Weiterspielen bleibt identisch [langsam]', async () => {
  const g1 = new Game({ seed: 11, startMoney: 3000 });
  const a1 = new AI(g1, 1, 'normal');
  let k = 0;
  while (!g1.city[1].congestion.some((f) => f < 1) && k < JAM_WAIT) {
    run(g1, a1, 1);
    k++;
  }
  run(g1, a1, 40); // eine Weile weiterspielen, dann mitten in einem Stau speichern (Stau kommt und geht)
  for (k = 0; !g1.city[1].congestion.some((f) => f < 1) && k < JAM_WAIT; k++) run(g1, a1, 1);
  const jam = Array.from(g1.city[1].congestion).filter((f) => f < 1).length;
  assert.ok(jam > 0, 'Straßen mit Stau vor dem Speichern');
  const { game: g2, ai: a2 } = restoreGame(await unpack(await pack(snapshotGame(g1, a1))));
  assert.ok(g2.city[1].congestion instanceof Float32Array, 'Typed Array bleibt Float32Array');
  assert.deepEqual(Array.from(g2.city[1].congestion), Array.from(g1.city[1].congestion));
  run(g1, a1, 400);
  run(g2, a2, 400);
  assert.deepEqual(Array.from(g2.city[1].congestion), Array.from(g1.city[1].congestion));
  assert.deepEqual(snapshotGame(g2, a2), snapshotGame(g1, a1));
});

test('Typed Arrays: gleichförmige als Füllwert plus Stellen (seit v5.62), bitgenau auch für -0, NaN und negative Füllwerte', () => {
  const f32 = new Float32Array(1000).fill(1);
  f32[3] = -0;
  f32[500] = NaN;
  f32[999] = 0.25;
  const i8 = new Int8Array(300).fill(-1);
  i8[7] = 5;
  const dense = Uint8Array.from({ length: 400 }, (_, i) => (i * 37) & 255);
  const f64 = new Float64Array(200);
  f64[1] = -0;
  const root = { f32, i8, dense, f64, short: new Uint16Array([0, 0, 9]) };
  const data = JSON.parse(JSON.stringify(encode(root, {}, {})));
  assert.equal(data.root.f32.n, 1000, 'Float32Array sparse');
  assert.equal(data.root.i8.n, 300, 'Int8Array sparse');
  assert.ok(data.root.dense.b, 'ungleichförmig: alle Bytes');
  const back = decode(data, {}, {});
  for (const k of Object.keys(root)) {
    assert.equal(back[k].constructor, root[k].constructor, k);
    assert.equal(Buffer.compare(Buffer.from(back[k].buffer), Buffer.from(root[k].buffer)), 0, k);
  }
});

test('Spielstand ohne Stadt (vor dem Plan „Stadt ist Kern“) wird mit Meldung abgelehnt, nicht abgestürzt', () => {
  const g = new Game({ seed: 3 });
  g.city = null; // so sahen Stände ohne Stadt aus
  const snap = snapshotGame(g, new AI(g, 1, 'normal'));
  assert.throws(() => restoreGame(snap), /Spielstand ohne Stadt wird nicht mehr unterstützt/);
  const ok = new Game({ seed: 3 });
  assert.ok(restoreGame(snapshotGame(ok, new AI(ok, 1, 'normal'))).game.city, 'Stand mit Stadt lädt');
});

test('Spielstand mit gebautem Sendemast (vor dem Paket „Ohne Sendemast“) wird mit Meldung abgelehnt', () => {
  const g = new Game({ seed: 3 });
  // alter Stand: ein Gebäude verweist auf die Gebäudedaten des Masts, die es nicht mehr gibt
  const old = JSON.parse(JSON.stringify(snapshotGame(g, new AI(g, 1, 'normal'))).replace('"$d":"BUILDINGS\\u0001fob"', '"$d":"BUILDINGS\\u0001radio"'));
  assert.throws(() => restoreGame(old), /Spielstand mit Sendemast wird nicht mehr unterstützt/);
});

test('Passagiere behalten nach dem Laden ihre Munition als Eigenschaft (ammo liest und setzt die Waffen)', () => {
  const g = new Game({ seed: 3 });
  const ifv = g.spawnUnit('ifv', 0, 1000, 1000);
  const rider = g.spawnUnit('rifleman', 0, 1010, 1000);
  assert.ok(g.issue(0, { type: 'board', ids: [rider.id], heliId: ifv.id }).ok);
  for (let i = 0; i < 60 && !ifv.passengers.length; i++) g.update(0.05);
  assert.equal(ifv.passengers.length, 1, 'eingestiegen');
  const want = rider.ammo;
  assert.ok(want > 0);
  const { game } = restoreGame(JSON.parse(JSON.stringify(snapshotGame(g, []))));
  const p = game.getEntity(ifv.id).passengers[0];
  assert.equal(p.ammo, want, 'Summe der Waffen, nicht null');
  p.ammo = 0;
  assert.ok(p.weapons.every((w) => w.rounds === 0), 'Setzen leert die Waffen');
});

test('Ausbildung unter Stau: HUD-Abfragen zwischen Bauaufträgen und Laden liefern identische Wege, Stau und Prüfsummen', async () => {
  const setup = () => {
    const g = new Game({ seed: 7, startMoney: 20000 });
    g.teams[0].res.money = 1e6;
    g.city[0].metal = 5000;
    g.city[0].popF = 500;
    g.mainFob(0).store.bm = 30000;
    return g;
  };
  const g1 = setup();
  const g2 = setup();
  const fab1 = cityTrainers(g1, 0).find((e) => e.produces.includes('tank'));
  const fab2 = cityTrainers(g2, 0).find((e) => e.produces.includes('tank'));
  assert.ok(fab1 && fab2);
  for (let k = 0; k < 2; k++) {
    assert.ok(g1.issue(0, { type: 'train', buildingId: fab1.id, unit: 'tank' }).ok);
    assert.ok(g2.issue(0, { type: 'train', buildingId: fab2.id, unit: 'tank' }).ok);
  }
  for (let t = 0; t < 40; t++) { g1.update(DT); g2.update(DT); }
  // Stau auf dem Versorgungsweg der Fabrikhalle setzen (Float32)
  const p1 = supplyOf(g1, g1.city[0], fab1.cityCell).path;
  assert.ok(p1 && p1.length > 0);
  for (const i of p1) {
    g1.city[0].congestion[i] = 0.6;
    g2.city[0].congestion[i] = 0.6;
  }
  // Zwei freie Straßenzellen für Bauaufträge neben der vorhandenen Straße finden
  const c1 = g1.city[0];
  const buildSpots = [];
  for (let r = 2; r < c1.rows - 2 && buildSpots.length < 2; r++) {
    for (let q = 2; q < c1.cols - 2 && buildSpots.length < 2; q++) {
      const i = r * c1.cols + q;
      if (c1.kind[i] || c1.blocked[i] || c1.mapRoads?.[i]) continue;
      if (g1.city[1].kind[i]) continue;
      const testRes = g1.issue(0, { type: 'city', kind: 'road', c0: q, r0: r, c1: q, r1: r });
      if (testRes.ok) {
        assert.ok(g2.issue(0, { type: 'city', kind: 'road', c0: q, r0: r, c1: q, r1: r }).ok);
        // Nur in g1 HUD-Abfragen zwischen Bauaufträgen ausführen (Lesen darf den Spielzustand nicht verändern)
        transportInfo(g1, g1.city[0], fab1.cityCell);
        supplyOf(g1, g1.city[0], fab1.cityCell);
        buildSpots.push({ q, r });
      }
    }
  }
  assert.equal(buildSpots.length, 2, 'zwei Bauaufträge ausgeführt');

  // g2 speichern und neu laden (kalter Transportcache mit gespeichertem c.congestion)
  const { game: g2Loaded } = restoreGame(await unpack(await pack(snapshotGame(g2, null))));
  const fab2L = g2Loaded.getEntity(fab2.id);

  // Schrittweiser Vergleich über 60 Schritte (3 s): Wege, Kapazität, Float32-Stau, Fortschritt, Lager und stateSum
  for (let step = 0; step < 60; step++) {
    g1.update(DT);
    g2Loaded.update(DT);
    if (step % 15 === 0) {
      const tr1 = transportOf(g1, g1.city[0]);
      const tr2 = transportOf(g2Loaded, g2Loaded.city[0]);
      assert.deepEqual([...tr2.supply.get(fab2L.cityCell)], [...tr1.supply.get(fab1.cityCell)], `Pfad Schritt ${step}`);
      assert.deepEqual(Array.from(tr2.cap), Array.from(tr1.cap), `Kapazität Schritt ${step}`);
      assert.deepEqual(Array.from(tr2.factor), Array.from(tr1.factor), `Float32-Stau Schritt ${step}`);
      assert.deepEqual(fab2L.queue, fab1.queue, `Warteschlange Schritt ${step}`);
      assert.deepEqual(fab2L.queueTimes, fab1.queueTimes, `Fortschritt Schritt ${step}`);
      assert.deepEqual(g2Loaded.mainFob(0).store, g1.mainFob(0).store, `Lager Schritt ${step}`);
      assert.equal(stateSum(g2Loaded), stateSum(g1), `Prüfsumme Schritt ${step}`);
    }
  }
  assert.deepEqual(snapshotGame(g2Loaded, null), snapshotGame(g1, null));
});

