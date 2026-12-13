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
