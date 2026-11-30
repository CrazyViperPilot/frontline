// Leistungsmessung 3D (tools/bench3d.mjs, tools/node3d.mjs): Billboards und Brücken laden ohne Änderung nichts hoch,
// mit Schaden, Jahreszeit, Relief und bewegter Furtstange schon; Rauchtest des Messwerkzeugs (alle Spalten, kurze Bildzahl).
import test from 'node:test';
import { BALANCE } from '../js/data/balance.js';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Billboards } from '../js/render3d/billboards.js';
import { Bridge3D } from '../js/render3d/bridge3d.js';
import { trisOf } from '../js/render3d/solids3d.js';
import { ensureDom, makeGl, snapshotVersions, uploadsSince } from '../tools/node3d.mjs';
import { runBench, formatBench, parseArgs, ZOOMS, MOTIONS } from '../tools/bench3d.mjs';
import * as THREE from '../js/vendor/three/three.module.min.js';

test('Leistungsmessung 3D: Billboards.end ohne Vierecke lädt nichts hoch', () => {
  ensureDom();
  const bb = new Billboards(makeGl());
  const g = bb.mesh.geometry;
  const v0 = ['position', 'uv', 'aPage', 'aAlpha'].map((k) => g.attributes[k].version);
  bb.begin(1280, 800);
  bb.end();
  assert.deepEqual(['position', 'uv', 'aPage', 'aAlpha'].map((k) => g.attributes[k].version), v0, 'n = 0: kein Versionssprung');
  assert.equal(bb.mesh.visible, false);
  bb.dispose();
});

/** Relief-Attrappe: flaches Gelände in Höhe h (bridgeState fragt nur displayAt und version). */
const flatRelief = (h) => ({ version: 0, h, displayAt() { return this.h; } });

/** Ein Bild nur mit Brücke b und Furtstangen ps; Hochladungen der Gruppe. */
function bridgeFrame(b3, b, season, relief, ps = []) {
  const snap = snapshotVersions(b3.group);
  b3.begin([0.5, -0.5, 0.7]);
  b3.bridge(b, season, relief);
  for (const p of ps) b3.ford(p, 50);
  b3.end();
  return uploadsSince(b3.group, snap);
}

test('Leistungsmessung 3D: Bridge3D lädt nur bei geändertem Zustand oder Lage hoch', () => {
  const g = new Game({ seed: 7, river: true });
  const b = { ...g.bridges[0] };
  const relief = flatRelief(60);
  const b3 = new Bridge3D();
  const posts = [{ x: 100, y: 200 }, { x: 130, y: 210 }];

  assert.ok(bridgeFrame(b3, b, 'summer', relief, posts) > 0, 'erstes Bild baut und lädt hoch');
  assert.equal(bridgeFrame(b3, b, 'summer', relief, posts), 0, 'gleicher Zustand: keine Hochladung');
  assert.equal(bridgeFrame(b3, b, 'summer', relief, posts), 0);

  // Schaden in Stufen: neues Netz
  b.hp = b.maxHp * 0.5;
  assert.ok(bridgeFrame(b3, b, 'summer', relief, posts) > 0, 'Schaden lädt hoch');
  assert.equal(bridgeFrame(b3, b, 'summer', relief, posts), 0);

  // Jahreszeit
  assert.ok(bridgeFrame(b3, b, 'winter', relief, posts) > 0, 'Jahreszeit lädt hoch');
  assert.equal(bridgeFrame(b3, b, 'winter', relief, posts), 0);

  // Relief: neue Version mit geänderter Geländehöhe an den Widerlagern
  relief.h = 40;
  relief.version++;
  assert.ok(bridgeFrame(b3, b, 'winter', relief, posts) > 0, 'Relief lädt hoch');
  assert.equal(bridgeFrame(b3, b, 'winter', relief, posts), 0);
  // Reliefversion ohne Änderung an der Brücke: Zustand neu geprüft, nichts hochzuladen
  relief.version++;
  assert.equal(bridgeFrame(b3, b, 'winter', relief, posts), 0);

  // Furtstange bewegt bzw. neu
  assert.ok(bridgeFrame(b3, b, 'winter', relief, [posts[0], { x: 131, y: 210 }]) > 0, 'bewegte Furtstange lädt hoch');
  assert.equal(bridgeFrame(b3, b, 'winter', relief, [posts[0], { x: 131, y: 210 }]), 0);
  assert.equal(bridgeFrame(b3, b, 'winter', relief, [posts[0]]), 0, 'weniger Stangen: nur count');
  assert.equal(b3.posts.count, 1);
  assert.ok(bridgeFrame(b3, b, 'winter', relief, [posts[0], { x: 160, y: 220 }]) > 0, 'neue Furtstange lädt hoch');
  b3.dispose();
});

test('Leistungsmessung 3D: trisOf zählt mit Index und drawRange', () => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
  assert.equal(trisOf(geo), 4 / 3);
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  assert.equal(trisOf(geo), 2);
  geo.setDrawRange(0, 3);
  assert.equal(trisOf(geo), 1);
});

test('Leistungsmessung 3D: Rauchtest bench3d (alle Spalten, kurze Bildzahl)', () => {
  const rows = runBench({ frames: 2, scenes: ['winter-bruecke'] });
  assert.equal(rows.length, ZOOMS.length * MOTIONS.length);
  for (const r of rows) {
    assert.equal(r.scene, 'winter-bruecke');
    for (const k of ['draw', 'shadow', 'tris', 'stris', 'verts', 'bytes', 'uploads', 'ms']) assert.ok(Number.isFinite(r[k]) && r[k] >= 0, `${k} fehlt`);
    assert.ok(r.draw > 0 && r.tris > 0 && r.verts > 0 && r.bytes > 0);
    assert.equal(typeof r.uploadsBy, 'object');
  }
  // Stehend bei Zoom 1 ohne Einheiten im Bild: keine Hochladung (Brücken, Billboards, statische Schichten)
  assert.equal(rows.find((r) => r.zoom === 1 && r.motion === 'stehend').uploads, 0);
  const txt = formatBench(rows, true);
  for (const h of ['Draw', 'Schatten', 'Dreiecke', 'S-Drei', 'Ecken', 'KB', 'Upl/B', 'ms']) assert.ok(txt.includes(h), `Spalte ${h}`);
  assert.deepEqual(parseArgs(['--frames', '5', '--scene', 'wald,stress', '--json']), { frames: 5, scenes: ['wald', 'stress'], shadows: 'off', fov: BALANCE.camera3d.fov, json: true, by: false });
});
