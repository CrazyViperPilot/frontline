// Wasser 3D (Paket „Wasser“, js/render3d/ground3d.js FS_WATER, js/render3d/fx3d.js):
// Werte in BALANCE.water3d, Fresnel-Spiegelung (envColor) und HDR-Sonnenglitzern (FS_WATER_HDR), Wellenrichtung
// (Fluss oder Wind), Fontäne und Gischt statt Erdklumpen bei Einschlag im Wasser (reine Funktion und Teilchen)
// sowie Kielwelle und Spritzer für fahrende Fahrzeuge in Furten. Läuft in Node ohne DOM und WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { RELIEF } from '../js/game/relief.js';
import { Ground3D, FS_WATER, FS_WATER_HDR, FS_GROUND3D, waterFlow } from '../js/render3d/ground3d.js';
import { setGlossFrame } from '../js/render3d/shade3d.js';
import {
  Fx3D, effect3d, aftermath3d, isWaterImpact, impactKind, fordVehicles, fordWake3d,
  SOFT, CHUNK, SMOKE, EMIT,
} from '../js/render3d/fx3d.js';
import { makeWorldRoot, makeIsoCamera, syncIsoCamera } from '../js/render3d/camera3d.js';

const mockGl = () => ({
  capabilities: { getMaxAnisotropy: () => 4 },
  shadowMap: { type: 0, autoUpdate: false, enabled: false },
  initTexture() {},
});

const CAM = { x: 1000, y: 1000, zoom: 1, rot: 0, viewW: 1280, viewH: 800 };

function setupFx(rot = 0, zoom = 1, time = 10) {
  const cam = { ...CAM, rot, zoom };
  const cam3 = makeIsoCamera();
  syncIsoCamera(cam3, cam);
  const root = makeWorldRoot();
  root.updateMatrixWorld();
  const fx = new Fx3D();
  fx.begin(cam3, root, zoom, 2, [0.5, -0.6, 0.62], time);
  return { fx, cam3, root };
}

function assertValidFx(fx, name) {
  assert.ok(fx.count > 0, `${name}: keine Teilchen`);
  for (const a of fx.attrs) {
    for (let i = 0; i < fx.count * a.itemSize; i++) assert.ok(Number.isFinite(a.array[i]), `${name}: nicht endlich`);
  }
  const [, , , W, C, K] = fx.attrs;
  for (let i = 0; i < fx.count; i++) {
    const a = C.array[i * 4 + 3];
    assert.ok(a > 0 && a <= 1, `${name}: Deckkraft ${a}`);
    const k = K.array[i * 2];
    assert.ok(k >= SOFT && k <= SMOKE && Number.isInteger(k), `${name}: Form ${k}`);
    assert.ok(W.array[i * 4] >= 0 && W.array[i * 4 + 1] >= 0 && W.array[i * 4 + 2] >= 0, `${name}: Breite`);
  }
}

test('BALANCE.water3d: alle Blöcke vollständig und im gültigen Bereich', () => {
  const W = BALANCE.water3d;
  assert.ok(W && W.wave && W.depth && W.fresnel && W.glint && W.foam && W.splash && W.ford);
  assert.equal(W.wave.wind.length, 2);
  assert.ok(W.wave.scale1 > 0 && W.wave.scale2 > 0 && W.wave.normal > 0);
  assert.equal(W.depth.shallow.length, 3);
  assert.equal(W.depth.deep.length, 3);
  assert.equal(W.depth.bed.length, 3);
  assert.ok(W.fresnel.f0 > 0 && W.fresnel.f0 < 0.2 && W.fresnel.strength > 0);
  assert.ok(W.glint.sharpPow > W.glint.broadPow && W.glint.sharpK > 0 && W.glint.winterMul > 0 && W.glint.winterMul <= 1);
  assert.ok(W.foam.width > 0 && W.foam.k > 0 && W.foam.k <= 1);
  assert.ok(W.splash.life > 0 && W.splash.jets >= 1 && W.splash.mistLife > 0 && W.splash.ringLife > 0);
  assert.ok(W.ford.minSpeed > 0 && W.ford.wakeLen > 0 && W.ford.splashes >= 1);
});

test('FS_WATER: nutzt envColor, uFlow, Tiefe/Grund, Schaum und HDR-Glitzern (FS_WATER_HDR); FS_GROUND3D bleibt ohne discard', () => {
  assert.ok(FS_WATER.includes('envColor('), 'FS_WATER muss envColor nutzen');
  assert.ok(FS_WATER.includes('uFlow'), 'FS_WATER muss uFlow nutzen');
  assert.ok(FS_WATER.includes('uSunSpec'), 'FS_WATER muss uSunSpec nutzen');
  assert.ok(FS_WATER.includes('uSnow'), 'FS_WATER muss Winter/Eis erhalten');
  assert.ok(FS_WATER_HDR.includes('uGlossHdr'), 'FS_WATER_HDR schreibt Überschuss über uGlossHdr ins Alpha');
  assert.ok(!/\bdiscard\b/.test(FS_GROUND3D), 'FS_GROUND3D bleibt ohne discard');

  // Wellenrichtung: Flussrichtung normiert, ohne Angabe Windrichtung normiert
  const f = waterFlow([3, 4]);
  assert.ok(Math.abs(f[0] - 0.6) < 1e-9 && Math.abs(f[1] - 0.8) < 1e-9);
  const w = waterFlow(null);
  assert.ok(Math.abs(Math.hypot(w[0], w[1]) - 1) < 1e-9);

  // waterGlint nur bei aktivem HDR sichtbar
  const g = new Game({ seed: 7, river: true });
  const ground = new Ground3D(mockGl());
  try {
    setGlossFrame('day', false, true);
    ground.update(g.relief, null, [0.5, -0.5, 0.7], 1, 0, null, 'day', 0);
    assert.equal(ground.waterGlint.visible, false, 'ohne HDR kein HDR-Glitzer-Durchgang');

    setGlossFrame('day', true, true);
    ground.update(g.relief, null, [0.5, -0.5, 0.7], 1, 0, null, 'day', 0, [0, 1]);
    assert.equal(ground.waterGlint.visible, true, 'mit HDR ist waterGlint aktiv');
    assert.ok(Math.abs(ground.waterU.uFlow.value.x) < 1e-6 && Math.abs(ground.waterU.uFlow.value.y - 1) < 1e-6);

    ground.water.visible = false;
    ground.update(g.relief, null, [0.5, -0.5, 0.7], 1, 0, null, 'day', 0);
    assert.equal(ground.waterGlint.visible, false, 'Wasser aus → waterGlint aus');
  } finally {
    setGlossFrame('day', false, true);
    ground.dispose();
  }
});

test('Einschlag im Wasser (reine Funktion): Fontäne statt Klumpen nur im Wasser und nicht auf einer Brücke', () => {
  const relief = { heightAt: (x) => (x < 500 ? RELIEF.water - 15 : RELIEF.water + 10) };
  assert.equal(isWaterImpact(relief, 200, 100, false), true);
  assert.equal(impactKind(relief, 200, 100, false), 'splash');
  assert.equal(isWaterImpact(relief, 800, 100, false), false);
  assert.equal(impactKind(relief, 800, 100, false), 'land');
  assert.equal(isWaterImpact(relief, 200, 100, true), false, 'intakte Brücke zählt als Land');
  assert.equal(impactKind(relief, 200, 100, true), 'land');
  assert.equal(isWaterImpact(null, 200, 100, false), false, 'ohne Gelände kein Wasser');
});

test('Einschlag im Wasser (Teilchen): Fontäne und Gischt statt Erdklumpen und Staub, Nachwirkungen leuchten nie', () => {
  const ground = () => RELIEF.water;
  const eWater = { type: 'explosion', x: 1000, y: 1000, t: 0.25, life: 0.9, snd: 'cannon', team: 0 };
  const eLand = { type: 'explosion', x: 1000, y: 1000, t: 0.25, life: 0.9, snd: 'cannon', team: 0 };

  const countKind = (fx, k) => {
    let n = 0;
    const K = fx.attrs[5].array;
    for (let i = 0; i < fx.count; i++) if (K[i * 2] === k) n++;
    return n;
  };
  const avgBlueMinusRed = (fx) => {
    let s = 0;
    const C = fx.attrs[4].array;
    for (let i = 0; i < fx.count; i++) s += C[i * 4 + 2] - C[i * 4];
    return s / Math.max(1, fx.count);
  };

  // Einschlag selbst: Wasser ohne CHUNK (Brocken) und bläulich-weiß, Land mit CHUNK
  const w1 = setupFx(0, 1, 10);
  effect3d(w1.fx, eWater, ground, () => true);
  w1.fx.end();
  assertValidFx(w1.fx, 'Wassereinschlag');
  assert.equal(countKind(w1.fx, CHUNK), 0, 'im Wasser keine Erdbrocken (CHUNK)');
  assert.ok(avgBlueMinusRed(w1.fx) > 0, 'Wasserfontäne ist hell-bläulich statt rot/braun');

  const l1 = setupFx(0, 1, 10);
  effect3d(l1.fx, eLand, ground, () => false);
  l1.fx.end();
  assertValidFx(l1.fx, 'Landeinschlag');
  assert.ok(countKind(l1.fx, CHUNK) > 0, 'an Land fliegen Brocken (CHUNK)');

  // Nachwirkungen: im Wasser Fontäne + Gischt ohne CHUNK und ohne Leuchten; endet sauber
  w1.fx.begin(w1.cam3, w1.root, 1, 2, [0.5, -0.6, 0.62], 10.6);
  aftermath3d(w1.fx);
  w1.fx.end();
  assertValidFx(w1.fx, 'Wassernachwirkung');
  assert.equal(countKind(w1.fx, CHUNK), 0, 'Nachwirkung im Wasser ohne Erdklumpen');
  const E = w1.fx.attrs[6].array;
  for (let i = 0; i < w1.fx.count; i++) assert.equal(E[i * 2], EMIT.none, 'Fontäne und Gischt leuchten nie');

  l1.fx.begin(l1.cam3, l1.root, 1, 2, [0.5, -0.6, 0.62], 10.6);
  aftermath3d(l1.fx);
  l1.fx.end();
  assert.ok(countKind(l1.fx, CHUNK) > 0, 'Nachwirkung an Land hat Erdklumpen');

  // Nach Ablauf ist der Wassereinschlag aufgeräumt
  w1.fx.begin(w1.cam3, w1.root, 1, 2, [0.5, -0.6, 0.62], 20);
  aftermath3d(w1.fx);
  w1.fx.end();
  assert.equal(w1.fx.count, 0);
  assert.equal(w1.fx.mem.size, 0);
});

test('Fahrzeuge in Furten: Auswahlfilter (nur fahrende sichtbare Bodenfahrzeuge in Furt) und Kielwelle/Spritzer', () => {
  const g = new Game({ seed: 7, river: true });
  assert.ok(g.grid.ford, 'Flusskarte hat Furtzellen');
  // eine echte Furtzelle finden
  let fxCell = -1;
  let fyCell = -1;
  for (let r = 0; r < g.grid.rows && fxCell < 0; r++) {
    for (let c = 0; c < g.grid.cols; c++) {
      if (g.grid.isFord(c, r) && g.relief.heightAt(g.grid.center(c), g.grid.center(r)) < RELIEF.water) {
        fxCell = g.grid.center(c);
        fyCell = g.grid.center(r);
        break;
      }
    }
  }
  assert.ok(fxCell >= 0, 'Furtzelle unter Wasserspiegel gefunden');

  const mk = (id, x, y, speedNow, armor = 'heavy', extra = {}) => ({
    id, alive: true, x, y, angle: 0.4, speedNow, house: null,
    def: { armor, air: false, radius: 15, ...extra },
  });
  const units = [
    mk(1, fxCell, fyCell, 30, 'heavy'), // fahrender Panzer in Furt → drin
    mk(2, fxCell, fyCell, 2, 'heavy'), // stehender Panzer → raus
    mk(3, fxCell, fyCell, 30, 'inf'), // Infanterie → raus
    mk(4, fxCell, fyCell, 30, 'light', { air: true }), // Hubschrauber → raus
    mk(5, 100, 100, 40, 'heavy'), // an Land → raus
    mk(6, fxCell, fyCell, 28, 'light'), // fahrender LKW in Furt → drin
  ];
  const found = fordVehicles(units, g.grid, g.relief, null, (u) => u.id !== 6);
  assert.deepEqual(found.map((u) => u.id), [1], 'nur sichtbare fahrende Bodenfahrzeuge in der Furt');
  assert.deepEqual(fordVehicles(units, g.grid, g.relief, () => true, null), [], 'auf intakter Brücke keine Furtspritzer');

  // Kielwelle und Spritzer in allen Drehungen gültig, deterministisch und nie leuchtend
  for (const rot of [0, 1, 2, 3]) {
    const a = setupFx(rot, 1.2, 5.25);
    fordWake3d(a.fx, units[0], RELIEF.water, 5.25);
    a.fx.end();
    assertValidFx(a.fx, `Furt-Kielwelle Drehung ${rot}`);
    const E = a.fx.attrs[6].array;
    for (let i = 0; i < a.fx.count; i++) assert.equal(E[i * 2], EMIT.none, 'Kielwelle/Spritzer leuchten nie');
  }
  const a = setupFx(0, 1, 4.2);
  const b = setupFx(0, 1, 4.2);
  fordWake3d(a.fx, units[0], RELIEF.water, 4.2);
  fordWake3d(b.fx, units[0], RELIEF.water, 4.2);
  a.fx.end();
  b.fx.end();
  assert.deepEqual(Array.from(a.fx.attrs[0].array.subarray(0, a.fx.count * 4)), Array.from(b.fx.attrs[0].array.subarray(0, b.fx.count * 4)));
});
