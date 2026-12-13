// Landschaft 3D (Paket „Grafik: Landschaft“): Grasbüschel (render3d/grass3d.js) sind gültige, sparsame Geometrie, das Gras ist nur
// auf Stufen mit grass > 0 und nie im Winter an; Bäume streuen fest je Baum (gleicher Baum = gleiche Lage). Node ohne DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tuftGeometry, Grass3D } from '../js/render3d/grass3d.js';
import { Trees3D } from '../js/render3d/trees3d.js';
import { treeLook3d } from '../js/render/nature.js';
import { BALANCE } from '../js/data/balance.js';

test('Gras: Büschel ist gültig, niedrig und sparsam; Detailstufen und Winter schalten es', () => {
  const g = tuftGeometry(BALANCE.grass3d.blades);
  const p = g.getAttribute('position');
  assert.equal(p.count, BALANCE.grass3d.blades * 9); // 3 Dreiecke je Halm
  for (const v of p.array) assert.ok(Number.isFinite(v));
  for (let i = 0; i < p.count; i++) assert.ok(p.getZ(i) >= 0 && p.getZ(i) <= 1.31);
  const L = BALANCE.detail3d.levels;
  assert.equal(L.low.grass, 0);
  assert.ok(L.high.grass > 0);
  const gr = new Grass3D();
  gr.share = 1;
  const ren = { camera: { zoom: 3 }, ways3d: {}, terrainGL: null };
  gr.update(ren, { displayAt: () => 0 }, 0, [0, 0, 1], 'winter');
  assert.equal(gr.group.visible, false, 'Winter: kein Gras');
  gr.update({ ...ren, camera: { zoom: BALANCE.grass3d.minZoom - 0.1 } }, { displayAt: () => 0 }, 0, [0, 0, 1], 'summer');
  assert.equal(gr.group.visible, false, 'weit weg: kein Gras');
});

test('Bäume: Streuung fest je Baum, Größe innerhalb von land3d.trees.size', () => {
  const run = () => {
    const T = new Trees3D();
    T.begin([0, 0, 1], 'summer', 1);
    const out = [];
    for (let i = 0; i < 40; i++) {
      const t = { x: 100 + i * 37, y: 200 + i * 11, r: 16 };
      const L = treeLook3d(t, 'summer');
      T.add(L, t.x, t.y, 0);
      out.push(L);
    }
    return [T, out];
  };
  const [a, la] = run();
  const [b] = run();
  const V = BALANCE.land3d.trees;
  for (const [key, s] of a.sets) {
    const m = s.mesh.instanceMatrix.array;
    assert.deepEqual(Array.from(m.slice(0, s.n * 16)), Array.from(b.sets.get(key).mesh.instanceMatrix.array.slice(0, s.n * 16)));
    assert.deepEqual(Array.from(s.vari.array.slice(0, s.n * 2)), Array.from(b.sets.get(key).vari.array.slice(0, s.n * 2)));
    for (let i = 0; i < s.n * 2; i++) assert.ok(Math.abs(s.vari.array[i]) <= Math.max(V.tint, V.hue) + 1e-9);
  }
  assert.equal(la.length, 40);
});

import { bigPlan } from '../js/render/bigplan.js';
import { FS_GROUND3D } from '../js/render3d/ground3d.js';
import { FS_TILE } from '../js/render3d/ways3d.js';

test('GEO: Winter-Rasen ohne grüne Inseln, weicher Schnee ohne Gras-Grieseln und Bankett im Winter', () => {
  // Kaserne und Fabrik tragen Winter-Schneefarbe für ihre Rasenflächen
  for (const kind of ['barracks', 'factory', 'atc', 'mdepot']) {
    const plan = bigPlan(kind, 2, 0, 0, kind === 'factory' ? 320 : 256, 0);
    const lawns = plan.ground.filter((p) => p.grass);
    assert.ok(lawns.length >= 1, `${kind}: mindestens eine Rasenfläche mit Winterfarbe`);
    for (const l of lawns) assert.equal(l.grass, '#d8e0e6', `${kind}: Winter-Schneefarbe nach ART §3`);
  }
  // Boden-Shader: kein Grasbüschel-Grieseln (tuftLit * 0.4 * uSnow) im Schnee, stattdessen weiche Verwehungen
  assert.ok(!FS_GROUND3D.includes('tuftLit * 0.4 * uSnow'), 'Schnee ohne Sommer-Grasbüschel-Bumpmap');
  assert.ok(FS_GROUND3D.includes('driftCol') && FS_GROUND3D.includes('snowGrain'), 'weiche Schneeverwehungen im 3D-Boden');
  assert.ok(!FS_GROUND3D.includes('undefined') && !FS_GROUND3D.includes('NaN'));
  // Wege-Shader: Winter-Bankett und Asphalt-Patina nur hinter uFringe > 0.001 (Niedrig unberührt)
  assert.ok(FS_TILE.includes('dirtWin') && FS_TILE.includes('greyA'), 'Bankett und Asphalt-Patina im Wege-Shader');
  assert.ok(!FS_TILE.includes('undefined') && !FS_TILE.includes('NaN'));
  // Baumfuß-Übergang: auf Detailstufe Niedrig aus (0 Draw-Calls, 0 Dreiecke)
  const gr = new Grass3D();
  const root = { add() {}, remove() {} };
  const renLow = { objRoot: root, detail: 'low', camera: { zoom: 2, visibleRect: () => ({ x0: 0, y0: 0, x1: 500, y1: 500 }) }, ways3d: {}, terrainGL: null };
  gr.update(renLow, { displayAt: () => 20, version: 1 }, 0, [0, 0, 1], 'summer');
  assert.equal(gr.treeBase.visible, false, 'Niedrig: keine Baumfuß-Instanzen');
  assert.equal(gr.stats().calls, 0, 'Niedrig: 0 Draw-Calls');
  gr.dispose();
});
