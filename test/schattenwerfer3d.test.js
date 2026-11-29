// Schattenwerfer und Fernform 3D (render3d/town3d.js, nature3d.js, props3d.js, sun3d.js, renderer3d.js): grober Gebäude-Werfer nur auf
// CAST mit geteilter Matrix, Kleinkram ohne Schatten auf Stufe Mittel, Busch-Fernform, Schatten-Signatur (Karte nur bei Änderung neu).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Camera } from '../js/render/camera.js';
import { CAST, Sun3D } from '../js/render3d/sun3d.js';
import { trisOf } from '../js/render3d/solids3d.js';
import { Nature3D, bushGeometry, PALETTES } from '../js/render3d/nature3d.js';
import { Props3D } from '../js/render3d/props3d.js';
import { box } from '../js/render/units/shapes.js';
import { makeRenderer3D, renderObjectsFrame, snapshotStaticVersions, staticUploadsSince, frameFlags3D, makeGl, ensureDom } from '../tools/node3d.mjs';
import { SCENES } from '../tools/bench3d.mjs';

const ON_CAST = 1 << CAST;
const onCast = (m) => m.layers.isEnabled(CAST);

/** Renderer auf Szene name aus bench3d (Zoom z, Schattenstufe level), ein Bild gezeichnet. */
function sceneRenderer(name, z = 1, level = 'off') {
  const sc = SCENES.find((s) => s.name === name);
  const g = sc.make();
  const cam = new Camera(g.map.width, g.map.height);
  const r = makeRenderer3D(g, cam, { shadows: level });
  cam.resize(1280, 800);
  if (sc.season) r.season = sc.season;
  cam.zoom = z;
  const p = sc.at(g, r);
  cam.centerOn(p.x, p.y);
  frame(r, 1000);
  return { g, cam, r };
}

function frame(r, now) {
  frameFlags3D(r);
  renderObjectsFrame(r, now);
}

test('Schattenwerfer 3D: Gebäude fein mit grobem Werfer nur auf CAST, geteilte Matrix, kein Hochladen beim Cache-Treffer', () => {
  const { r } = sceneRenderer('seed3-kartenstadt', 1);
  const shown = [...r.towns3d.sets.values()].filter((s) => s.n > 0);
  const lodSets = shown.filter((s) => s.fam.lod && !s.glass);
  assert.ok(lodSets.length > 5, 'Kartenstadt mit Gebäuden im Bild');
  const withCaster = lodSets.filter((s) => s.caster);
  assert.ok(withCaster.length >= lodSets.length / 2, `die meisten Sätze mit Werfer (${withCaster.length}/${lodSets.length})`);
  for (const s of withCaster) {
    assert.equal(s.caster.layers.mask, ON_CAST, 'Werfer nur auf Ebene CAST');
    assert.ok(s.caster.castShadow);
    assert.equal(onCast(s.mesh), false, 'Anzeige-Mesh verlässt CAST');
    assert.equal(s.mesh.castShadow, false);
    assert.equal(s.caster.instanceMatrix, s.mesh.instanceMatrix, 'Matrix geteilt');
    assert.ok(trisOf(s.caster.geometry) < trisOf(s.mesh.geometry), 'grob < fein');
    assert.equal(s.caster.count, s.n);
    assert.equal(s.caster.visible, true);
  }
  // Sätze ohne lod oder ohne gröbere Form werfen selbst
  for (const s of shown.filter((x) => !x.caster && !x.glass)) assert.ok(onCast(s.mesh) && s.mesh.castShadow);
  const st = r.towns3d.stats();
  assert.equal(st.casters, withCaster.length);
  assert.ok(st.shadowTris < st.tris, `Schatten-Dreiecke ${st.shadowTris} < ${st.tris}`);
  // Cache-Treffer: weder Anzeige noch Werfer laden hoch
  const snap = snapshotStaticVersions(r);
  frame(r, 1016);
  frame(r, 1032);
  assert.equal(staticUploadsSince(r, snap), 0);
  r.dispose();
});

test('Schattenwerfer 3D: bei grober Anzeige wirft das Anzeige-Mesh selbst', () => {
  const { r } = sceneRenderer('seed3-kartenstadt', 0.4);
  const coarse = [...r.towns3d.sets.entries()].filter(([id, s]) => s.n > 0 && id.endsWith('|c'));
  assert.ok(coarse.length > 0, 'grobe Sätze im Bild');
  for (const [, s] of coarse) {
    assert.equal(s.caster, null);
    assert.ok(onCast(s.mesh) && s.mesh.castShadow);
  }
  r.dispose();
});

test('Schattenwerfer 3D: Stufe Mittel nimmt Bank, Ballen, Kiste und Farn aus der Schattenkarte, Hoch wieder hinein', () => {
  ensureDom();
  assert.deepEqual(BALANCE.shadows3d.noCast.mid, ['bench', 'bale', 'crate', 'fern']);
  const P = new Props3D();
  const N = new Nature3D();
  const S = [box(-4, 4, -2, 2, 0, 3, '#808080')];
  P.begin([0.5, -0.5, 0.7]);
  P.add({ key: 'test-bank', S }, 0, 0, 0, null, 'bench');
  P.add({ key: 'test-auto', S: [box(-6, 6, -3, 3, 0, 4, '#606060')] }, 10, 0, 0, null, 'car');
  P.end();
  N.begin([0.5, -0.5, 0.7], 'summer');
  N.bush({ kind: 'fern', shape: 0, h: 0, size: 1, P: PALETTES[0] }, 0, 0, 0);
  N.bush({ kind: 'shrub', shape: 0, h: 0, size: 1, P: PALETTES[0] }, 5, 0, 0);
  N.end();
  const sets = (M, art) => [...M.sets.values()].filter((s) => s.art === art);
  const check = (cast) => {
    for (const s of [...sets(P, 'bench'), ...sets(N, 'fern')]) assert.equal(onCast(s.mesh), cast);
    for (const s of [...sets(P, 'car'), ...sets(N, 'shrub')]) assert.equal(onCast(s.mesh), true, 'andere werfen immer');
  };
  check(true);
  P.setNoCast(BALANCE.shadows3d.noCast.mid);
  N.setNoCast(BALANCE.shadows3d.noCast.mid);
  check(false);
  // neue Sätze nach dem Stufenwechsel ebenso
  P.begin([0.5, -0.5, 0.7]);
  P.add({ key: 'test-ballen', S: [box(-3, 3, -3, 3, 0, 5, '#c0a040')] }, 0, 0, 0, null, 'bale');
  P.end();
  assert.ok(sets(P, 'bale').every((s) => !onCast(s.mesh)));
  P.setNoCast([]);
  N.setNoCast([]);
  check(true);
  assert.ok(sets(P, 'bale').every((s) => onCast(s.mesh)));
  P.dispose();
  N.dispose();

  // über den Renderer: setShadows schaltet die Sätze, ohne neue Sätze oder Anzeige-Draw-Calls
  const { r } = sceneRenderer('wald', 1, 'high');
  const ferns = sets(r.nature3d, 'fern').filter((s) => s.n > 0);
  assert.ok(ferns.length > 0, 'Farne im Wald');
  const n0 = r.nature3d.sets.size;
  r.setShadows('mid');
  assert.ok(ferns.every((s) => !onCast(s.mesh) && s.mesh.layers.isEnabled(0)));
  assert.equal(r.nature3d.sets.size, n0);
  r.setShadows('high');
  assert.ok(ferns.every((s) => onCast(s.mesh)));
  r.dispose();
});

test('Busch-Fernform 3D: weniger Dreiecke, eigener Satz unter bushLod, Natur-Cache wird ungültig', () => {
  for (const [kind, bare] of [['berry', false], ['fern', false], ['shrub', true], ['berry', true]]) {
    assert.ok(trisOf(bushGeometry(kind, 0, bare, true)) < trisOf(bushGeometry(kind, 0, bare)), `${kind}${bare ? ' kahl' : ''}: grob < fein`);
  }
  assert.equal(bushGeometry('sapling', 0, false, true), bushGeometry('sapling', 0, false), 'junge Fichte ohne Fernform');
  assert.equal(bushGeometry('shrub', 0, false, true), bushGeometry('shrub', 0, false), 'belaubter Strauch: gleiche Geometrie');
  const L = BALANCE.detail3d.levels;
  assert.ok(L.low.bushLod >= L.mid.bushLod && L.mid.bushLod >= L.high.bushLod);

  const { r, cam } = sceneRenderer('wald', 0.58);
  assert.equal(r.nature3d.lodZoom, L.high.bushLod);
  assert.equal(r.nature3d.lod, false);
  const rb = r._sc.rebuilds.nature;
  frame(r, 1016);
  assert.equal(r._sc.rebuilds.nature, rb, 'gleicher Zoom: Cache-Treffer');
  cam.zoom = 0.52; // unter bushLod (0,55), bushSmall bleibt gleich (< 0,6)
  frame(r, 1032);
  assert.equal(r._sc.rebuilds.nature, rb + 1, 'Busch-LOD macht den Natur-Cache ungültig');
  assert.equal(r.nature3d.lod, true);
  const lodSets = [...r.nature3d.sets.entries()].filter(([k, s]) => k.startsWith('b|') && s.n > 0);
  assert.ok(lodSets.length > 0 && lodSets.every(([k]) => k.endsWith('|1') || k.startsWith('b|sapling')), 'nur Fernform-Sätze im Bild');
  r.setDetail('low');
  assert.equal(r.nature3d.lodZoom, L.low.bushLod);
  r.dispose();
});

test('Busch-Fernform 3D: gleiche Büsche in Fernform mit weniger Dreiecken', () => {
  const run = (zoomLod) => {
    const N = new Nature3D();
    N.lodZoom = zoomLod;
    N.begin([0.5, -0.5, 0.7], 'winter', false, 0.5);
    for (let i = 0; i < 40; i++) N.bush({ kind: ['shrub', 'berry', 'fern', 'sapling'][i % 4], shape: i % 2, h: i * 7919, size: 1, P: PALETTES[0] }, i * 20, 0, 0);
    N.end();
    const st = N.stats();
    N.dispose();
    return st;
  };
  const fine = run(0.1);
  const coarse = run(0.55);
  assert.equal(coarse.bush, fine.bush);
  assert.ok(coarse.tris < fine.tris, `${coarse.tris} < ${fine.tris}`);
});

test('Schatten-Signatur: gleich → keine neue Karte, jede Änderungsquelle einzeln → neue Karte', () => {
  ensureDom();
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 4);
  mesh.castShadow = true;
  mesh.layers.enable(CAST);
  mesh.count = 2;
  root.add(mesh);
  const sun = new Sun3D(makeGl(), scene, root, new THREE.PlaneGeometry(10, 10));
  sun.setLevel('mid');
  const cam3 = new THREE.OrthographicCamera(-100, 100, 100, -100, 1, 1000);
  cam3.position.set(0, 500, 300);
  cam3.lookAt(0, 0, 0);
  cam3.updateMatrixWorld();
  const light = [0.5, -0.5, 0.7];
  const step = (l = light) => {
    sun.update(cam3, l, null);
    return sun.changed(scene, l);
  };
  assert.equal(step(), true, 'erstes Bild');
  assert.equal(step(), false, 'gleich');
  assert.equal(step(), false);
  // Schattenkamera (Ausschnitt verschoben)
  cam3.position.x += 300;
  cam3.updateMatrixWorld();
  assert.equal(step(), true, 'Kamera');
  assert.equal(step(), false);
  // Lichtrichtung
  const l2 = [0.4, -0.6, 0.7];
  assert.equal(step(l2), true, 'Licht');
  assert.equal(step(l2), false);
  // Stufe
  sun.setLevel('high');
  assert.equal(step(l2), true, 'Stufe');
  assert.equal(step(l2), false);
  // Werfer: Matrix hochgeladen, Zahl, sichtbar, Ebene, Geometrie, neuer Werfer
  mesh.instanceMatrix.needsUpdate = true;
  assert.equal(step(l2), true, 'Matrix');
  assert.equal(step(l2), false);
  mesh.count = 3;
  assert.equal(step(l2), true, 'Zahl');
  root.visible = false;
  assert.equal(step(l2), true, 'sichtbar');
  root.visible = true;
  assert.equal(step(l2), true);
  mesh.layers.disable(CAST);
  assert.equal(step(l2), true, 'Ebene');
  mesh.geometry = new THREE.BoxGeometry(2, 1, 1);
  assert.equal(step(l2), true, 'Geometrie');
  const m2 = new THREE.Mesh(geo, mat);
  m2.castShadow = true;
  root.add(m2);
  assert.equal(step(l2), true, 'neuer Werfer');
  assert.equal(step(l2), false);
  sun.dispose();
});

test('Schatten-Signatur im Renderer: ruhiges Bild ohne Einheiten zeichnet die Karte nicht neu, Einheiten und Neuaufbau schon', () => {
  const { g, cam, r } = sceneRenderer('seed7-mitte', 1, 'mid');
  assert.equal(r.shadowRedraw, true, 'erstes Bild');
  frame(r, 1016);
  assert.equal(r.shadowRedraw, false, 'ruhiges Bild');
  frame(r, 1032);
  assert.equal(r.shadowRedraw, false);
  // Schwenk innerhalb des Cache-Rands: Schattenkamera wandert
  cam.pan(200, 0);
  frame(r, 1048);
  assert.equal(r.shadowRedraw, true, 'Schwenk');
  frame(r, 1064);
  assert.equal(r.shadowRedraw, false);
  // Stufe
  r.setShadows('high');
  frame(r, 1080);
  assert.equal(r.shadowRedraw, true, 'Stufe');
  frame(r, 1096);
  assert.equal(r.shadowRedraw, false);
  // Aus und wieder dieselbe Stufe: Karte war verworfen, also neu
  r.setShadows('off');
  frame(r, 1097);
  r.setShadows('high');
  frame(r, 1098);
  assert.equal(r.shadowRedraw, true, 'Aus → Hoch');
  frame(r, 1099);
  assert.equal(r.shadowRedraw, false);
  // Jahreszeit: statische Schichten neu
  r.season = 'winter';
  frame(r, 1112);
  assert.equal(r.shadowRedraw, true, 'Neuaufbau');
  frame(r, 1128);
  assert.equal(r.shadowRedraw, false);
  // Einheit im Bild: dynamischer Werfer, jedes Bild neu
  const c = cam.screenToWorld(640, 400);
  g.spawnUnit('tank', 0, c.x, c.y);
  r.revealAll = true;
  frame(r, 1144);
  frame(r, 1160);
  assert.ok(r.units3d.count > 0, 'Panzer im Bild');
  assert.equal(r.shadowRedraw, true, 'Einheit');
  r.dispose();
});

test('Schattenwerfer 3D: Bank, Ballen und Kiste ohne 3D-Schatten bekommen den gemalten Fußschatten', () => {
  const { g, cam, r } = sceneRenderer('seed3-kartenstadt', 1, 'mid');
  const park = g.map.town.parks[0];
  const items = [
    { t: 7, o: { x: park.x, y: park.y, a: 0 } },
    { t: 14, o: { x: park.x + 40, y: park.y, r: 6, a: 0 } },
    { t: 8, o: { x: park.x - 40, y: park.y, ground: true } },
  ];
  /** Zeichenaufrufe von isoShadows auf eine Attrappe des 2D-Kontexts. */
  const calls = () => {
    let n = 0;
    const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => void n++), set: (t, k, v) => ((t[k] = v), true) });
    frameFlags3D(r);
    r.propShadow3d = r.natureShadow3d = r.treeShadow3d = true;
    r.crateShadow2d = false;
    r.isoShadows({ ctx, cam, dpr: 1, relief: null }, items);
    return n;
  };
  const mid = calls();
  r.setShadows('high');
  const high = calls();
  assert.ok(mid > high + 3, `Mittel malt Fußschatten (${mid} Aufrufe gegen ${high} auf Hoch)`);
  r.dispose();
});
