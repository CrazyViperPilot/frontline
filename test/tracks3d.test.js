import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { FS_GROUND3D } from '../js/render3d/ground3d.js';
import { movementStamps, trackMapSize } from '../js/render3d/tracks3d.js';

const tank = { id: 1, type: 'tank', x: 18, y: 30, alive: true, def: { armor: 'heavy', radius: 15 } };
const previous = new Map([[tank.id, { x: 18, y: 10 }]]);

test('Ketten und Räder stempeln zwei unterschiedlich breite Spuren in Bewegungsrichtung', () => {
  const [a, b] = movementStamps([tank], previous);
  assert.equal(a.angle, Math.PI / 2);
  assert.equal(b.angle, a.angle);
  assert.equal(a.y, 20);
  assert.equal(b.y, 20);
  assert.equal((a.x + b.x) / 2, 18);
  assert.ok(a.x > b.x);
  const [wheel] = movementStamps([{ ...tank, type: 'truck', def: { armor: 'light', radius: 10 } }], previous);
  assert.ok(wheel.width < a.width);
  assert.deepEqual(movementStamps([{ ...tank, type: 'tank2', def: { ...tank.def, model: 'tank' } }], previous), [a, b]);
  assert.deepEqual(previous.get(tank.id), { x: 18, y: 10 });
});

test('Nur lebende Bodenfahrzeuge stempeln und nur nach einer kurzen Fahrt', () => {
  for (const u of [
    { ...tank, def: { ...tank.def, air: true } },
    { ...tank, def: { ...tank.def, armor: 'inf' } },
    { ...tank, alive: false },
    { ...tank, id: 2 },
    { ...tank, y: 10 },
    { ...tank, y: 11 },
    { ...tank, y: 1100 },
  ]) assert.deepEqual(movementStamps([u], previous), []);
});

test('Spurenkarte bleibt unter der Texturgrenze und ist auf Niedrig aus', () => {
  assert.deepEqual(trackMapSize(BALANCE.map.width, BALANCE.map.height), { width: 1846, height: 1846 });
  assert.deepEqual(trackMapSize(20000, 10000, 4096), { width: 2048, height: 1024 });
  assert.deepEqual(trackMapSize(20000, 10000, 1024), { width: 1024, height: 512 });
  assert.equal(BALANCE.detail3d.levels.low.tracks, false);
});

test('Spurenfarbe wird vor der Nässe gemischt und der Boden-Shader behält Nässe und Abschluss', () => {
  const tracks = FS_GROUND3D.indexOf('texture2D(uTracks, vPos * uTrackScale)');
  const wet = FS_GROUND3D.indexOf('if (uWet > 0.001');
  const pts = FS_GROUND3D.lastIndexOf('shadePoints(');
  assert.ok(tracks > 0 && wet > tracks && pts > wet);
  assert.ok(FS_GROUND3D.includes('gl_FragColor = vec4(col, 1.0);') && FS_GROUND3D.includes('gl_FragColor = glossOut(col, pt);'));
});
