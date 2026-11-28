// Gelände-Kacheln 3D (js/render3d/ground3d.js, fog3d.js, sun3d.js, lights3d.js, ways3d.js):
// Kacheln decken das Höhennetz (346 × 346 × 2 Dreiecke) lückenlos und ohne Doppel, „trocken“ lässt genau die Dreiecke ganz unter
// uWater − 0,6 weg (ohne discard in FS_GROUND3D), Hüllkörper folgen Höhenänderungen (auch Teilzeilen, Hügel am Bildrand bleibt im Frustum),
// alle Nutzer teilen dieselben Kachel-Geometrien mit frustumCulled = true. Läuft in Node ohne DOM und WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { Game } from '../js/game/game.js';
import { RELIEF, FINE_N } from '../js/game/relief.js';
import { BALANCE } from '../js/data/balance.js';
import { Camera } from '../js/render/camera.js';
import { makeWorldRoot, makeIsoCamera, syncIsoCamera } from '../js/render3d/camera3d.js';
import { Ground3D, TILE, TILE_N, WATER_CUT, tileKey, tileIndex, FS_GROUND3D } from '../js/render3d/ground3d.js';
import { Fog3D } from '../js/render3d/fog3d.js';
import { Sun3D } from '../js/render3d/sun3d.js';
import { Lights3D } from '../js/render3d/lights3d.js';
import { Ways3D } from '../js/render3d/ways3d.js';

const W = BALANCE.map.width;
const TOTAL_TRIS = (FINE_N - 1) * (FINE_N - 1) * 2;

const mockGl = () => ({
  capabilities: { getMaxAnisotropy: () => 4 },
  shadowMap: { type: 0, autoUpdate: false, enabled: false },
  initTexture() {},
});

test('Gelände-Kacheln: decken das Netz (346 × 346 × 2 Dreiecke) lückenlos und ohne Doppel', () => {
  let total = 0;
  const seen = new Set();
  for (let ty = 0; ty < TILE_N; ty++) {
    for (let tx = 0; tx < TILE_N; tx++) {
      const { index, count } = tileIndex(tx, ty);
      assert.equal(index.length, count);
      assert.equal(count % 6, 0);
      for (let i = 0; i < count; i += 3) {
        const key = `${index[i]},${index[i + 1]},${index[i + 2]}`;
        assert.ok(!seen.has(key), `Dreieck doppelt in Kachel ${tx},${ty}`);
        seen.add(key);
        for (let k = 0; k < 3; k++) {
          const v = index[i + k];
          assert.ok(v >= 0 && v < FINE_N * FINE_N);
          const x = (v % FINE_N) * RELIEF.step;
          const y = Math.floor(v / FINE_N) * RELIEF.step;
          assert.ok(x >= tx * TILE && x <= (tx + 1) * TILE && y >= ty * TILE && y <= (ty + 1) * TILE);
        }
      }
      total += count / 3;
    }
  }
  assert.equal(total, TOTAL_TRIS, `erwartet ${TOTAL_TRIS} Dreiecke`);
  assert.equal(seen.size, TOTAL_TRIS);
});

test('Gelände-Kacheln: FS_GROUND3D enthält kein discard', () => {
  assert.ok(!/\bdiscard\b/.test(FS_GROUND3D), 'FS_GROUND3D darf kein discard mehr enthalten');
});

test('Gelände-Kacheln: trocken lässt genau die Dreiecke ganz unter uWater − 0,6 weg und schaltet mit 3D-Wasser um', () => {
  for (const seed of [3, 7]) {
    const g = new Game({ seed, river: true });
    const F = g.relief.fine;
    const water = RELIEF.water;
    const cut = water - WATER_CUT;
    let expDry = 0;
    let expWet = 0;
    for (let j = 0; j < FINE_N - 1; j++) {
      for (let i = 0; i < FINE_N - 1; i++) {
        const a = j * FINE_N + i;
        const b = a + 1;
        const c = a + FINE_N;
        const d = c + 1;
        if (F[a] < cut && F[b] < cut && F[c] < cut) expWet++;
        else expDry++;
        if (F[b] < cut && F[d] < cut && F[c] < cut) expWet++;
        else expDry++;
      }
    }
    assert.ok(expWet > 0 && expDry > 0 && expDry + expWet === TOTAL_TRIS);

    const ground = new Ground3D(mockGl());
    ground.uploadRelief(g.relief);
    let gotDry = 0;
    let gotAll = 0;
    for (const tile of ground.tiles) {
      gotAll += tile.allCount / 3;
      gotDry += tile.dryCount / 3;
      // Jedes Dreieck in der Trocken-Liste muss mindestens eine Ecke >= cut haben
      const idx = tile.groundGeo.index.array;
      const cnt = tile.groundGeo.drawRange.count;
      assert.equal(cnt, tile.dryCount);
      for (let k = 0; k < cnt; k += 3) {
        assert.ok(F[idx[k]] >= cut || F[idx[k + 1]] >= cut || F[idx[k + 2]] >= cut, 'tiefes Wasser-Dreieck in trocken');
      }
      assert.equal(tile.mesh.visible, tile.dryCount > 0);
    }
    assert.equal(gotAll, TOTAL_TRIS);
    assert.equal(gotDry, expDry, `Seed ${seed}: trocken ${gotDry} gegen erwartet ${expDry}`);

    // 3D-Wasser aus → alle Dreiecke aktiv; wieder an → trocken
    ground.water.visible = false;
    ground.update(g.relief, null, [0, 0, 1], 0, 0);
    let sumOff = 0;
    for (const tile of ground.tiles) {
      assert.equal(tile.mesh.visible, true);
      assert.equal(tile.groundGeo.index, tile.allIndex);
      sumOff += tile.groundGeo.drawRange.count / 3;
    }
    assert.equal(sumOff, TOTAL_TRIS);

    ground.water.visible = true;
    ground.update(g.relief, null, [0, 0, 1], 0, 0);
    let sumOn = 0;
    for (const tile of ground.tiles) sumOn += tile.mesh.visible ? tile.groundGeo.drawRange.count / 3 : 0;
    assert.equal(sumOn, expDry);
    ground.dispose();
  }
});

test('Gelände-Kacheln: Grenze genau bei uWater − 0,6 und Änderung von uWater', () => {
  const g = new Game({ seed: 3 });
  const water = RELIEF.water;
  const cut = Math.fround(water - WATER_CUT);
  // Alle Punkte knapp unter cut → 0 trockene Dreiecke; ein Punkt genau auf cut → Dreiecke um diesen Punkt bleiben
  g.relief.fine.fill(cut - 0.01);
  const ci = 5;
  const cj = 5;
  g.relief.fine[cj * FINE_N + ci] = cut;
  const { count } = tileIndex(0, 0, g.relief.fine, cut);
  // Ein innerer Eckpunkt liegt in genau 6 Dreiecken (4 Zellen, je 1 bzw. 2 Dreiecke mit diesem Punkt)
  assert.equal(count / 3, 6, 'ein Punkt genau auf uWater − 0,6 hält genau 6 Dreiecke');

  const ground = new Ground3D(mockGl());
  ground.uploadRelief(g.relief);
  assert.equal(ground.tileAt(0, 0).dryCount / 3, 6);
  assert.equal(ground.tileAt(1, 1).dryCount, 0);
  assert.equal(ground.tileAt(1, 1).mesh.visible, false);

  // Wasserspiegel absenken → alles wird trocken
  ground.uniforms.uWater.value = cut - 10;
  ground.update(g.relief, null, [0, 0, 1], 0, 0);
  assert.equal(ground.tileAt(1, 1).dryCount, ground.tileAt(1, 1).allCount);
  assert.equal(ground.tileAt(1, 1).mesh.visible, true);
  ground.dispose();
});

test('Gelände-Kacheln: Hüllkörper folgen Höhenänderungen (auch Teilzeilen), Hügel am Bildrand wird nicht weggeschnitten', () => {
  const g = new Game({ seed: 3 });
  g.relief.fine.fill(10); // flache Ebene (über Wasserspiegel)
  g.relief.version++;
  const ground = new Ground3D(mockGl());
  ground.uploadRelief(g.relief);

  const root = makeWorldRoot();
  root.add(ground.group);
  const cam = new Camera(W, W);
  cam.iso = true;
  cam.three = true;
  cam.relief = g.relief;
  cam.resize(1280, 800);
  cam.rot = 0;
  cam.zoom = 1.6;
  const cam3 = makeIsoCamera();

  // Eine Kachel knapp unterhalb des unteren Bildrandes suchen (flach außerhalb des Frustums, mit hohem Hügel darin)
  const tx = 8;
  const ty = 8;
  const tile = ground.tileAt(tx, ty);
  const cx = (tx + 0.5) * TILE;
  const cy = (ty + 0.5) * TILE;
  const frustum = new THREE.Frustum();
  const pm = new THREE.Matrix4();
  const checkIn = () => {
    syncIsoCamera(cam3, cam);
    root.updateMatrixWorld(true);
    cam3.updateMatrixWorld();
    pm.multiplyMatrices(cam3.projectionMatrix, cam3.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pm);
    return frustum.intersectsObject(tile.mesh);
  };

  // Kamera entlang −depthDir schieben, bis die flache Kachel gerade außerhalb des unteren Bildrandes liegt
  const [dx, dy] = cam.depthDir();
  const dl = Math.hypot(dx, dy);
  let off = 200;
  while (off < 3000) {
    cam.centerOn(cx - (dx / dl) * off, cy - (dy / dl) * off);
    if (!checkIn()) break;
    off += 40;
  }
  assert.equal(checkIn(), false, 'flache Kachel liegt knapp außerhalb des Frustums');
  assert.equal(tile.geo.boundingBox.min.z, 10);
  assert.equal(tile.geo.boundingBox.max.z, 10);

  // Jetzt einen 500 px hohen Hügel per Teilzeilen-Update in diese Kachel setzen
  const jMid = tile.j0 + Math.floor(tile.nj / 2);
  const iMid = tile.i0 + Math.floor(tile.ni / 2);
  g.relief.fine[jMid * FINE_N + iMid] = 500;
  g.relief.rows = [jMid, jMid];
  g.relief.version++;
  ground.uploadRelief(g.relief);

  assert.equal(tile.geo.boundingBox.max.z, 500, 'Hüllbox folgt dem Hügel');
  assert.equal(tile.groundGeo.boundingSphere, tile.geo.boundingSphere, 'Boden-Kachel teilt Hüllkugel');
  assert.equal(checkIn(), true, 'Hügel am Bildrand ragt ins Frustum und wird nicht weggeschnitten');
  ground.dispose();
});

test('Gelände-Kacheln: alle Nutzer (Boden, Schattenfänger, Nebel, Nachtmaske, Wege) teilen Kacheln mit frustumCulled = true', () => {
  const gl = mockGl();
  const ground = new Ground3D(gl);
  const fog = new Fog3D(ground);
  const scene = new THREE.Scene();
  const root = makeWorldRoot();
  const sun = new Sun3D(gl, scene, root, ground);
  const lights = new Lights3D(fog);
  const ways = new Ways3D(gl, ground);
  const wt = ways.makeTile(3, 4);

  assert.equal(ground.tiles.length, TILE_N * TILE_N);
  assert.equal(fog.group.children.length, TILE_N * TILE_N);
  assert.equal(sun.catcher.children.length, TILE_N * TILE_N);
  assert.equal(lights.mask.children.length, TILE_N * TILE_N);

  const k = tileKey(3, 4);
  const tile = ground.tiles[k];
  assert.equal(tile.mesh.frustumCulled, true);
  assert.equal(fog.group.children[k].frustumCulled, true);
  assert.equal(sun.catcher.children[k].frustumCulled, true);
  assert.equal(lights.mask.children[k].frustumCulled, true);
  assert.equal(wt.mesh.frustumCulled, true);

  assert.equal(fog.group.children[k].geometry, tile.geo);
  assert.equal(sun.catcher.children[k].geometry, tile.geo);
  assert.equal(lights.mask.children[k].geometry, tile.geo);
  assert.equal(wt.mesh.geometry, tile.geo);
  assert.equal(tile.groundGeo.attributes.position, ground.posAttr);
  assert.equal(tile.geo.attributes.position, ground.posAttr);
  assert.equal(ground.water.geometry.attributes.position, ground.posAttr);

  ways.dispose();
  lights.dispose();
  fog.dispose();
  sun.dispose();
  ground.dispose();
});
