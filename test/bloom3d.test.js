// Bloom (Paket „Grafik HDR – Bloom“, render3d/bloom3d.js): Stufenzahl und -größen, Ziele nur bei Größenänderung neu, Durchläufe, dispose.
// Läuft in Node ohne WebGL: gl ist eine Attrappe, die Durchläufe mitschreibt.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Bloom3D, bloomSizes } from '../js/render3d/bloom3d.js';

const CFG = BALANCE.post3d.bloom;

function fakeGl() {
  const log = [];
  let target = null;
  return {
    log,
    autoClear: true,
    setRenderTarget(t) { target = t; },
    render() { log.push(target); },
  };
}

test('Werte: Bloom-Block vollständig und sinnvoll', () => {
  assert.ok(CFG.k > 0 && CFG.k <= 2);
  assert.ok(CFG.threshold >= 0.5 && CFG.knee > 0 && CFG.radius > 0);
  assert.ok(Number.isInteger(CFG.levels) && CFG.levels >= 2);
  assert.ok(CFG.scale > 0 && CFG.scale <= 1);
});

test('Stufen: erste Stufe scale · Bild, jede weitere halb so groß, höchstens levels', () => {
  assert.deepEqual(bloomSizes(1920, 1080, 5, 0.5), [
    { w: 960, h: 540 }, { w: 480, h: 270 }, { w: 240, h: 135 }, { w: 120, h: 67 }, { w: 60, h: 33 },
  ]);
  assert.equal(bloomSizes(1920, 1080, 3, 0.5).length, 3);
  assert.equal(bloomSizes(1920, 1080, 1, 0.5).length, 1);
  assert.deepEqual(bloomSizes(1000, 500, 2, 0.25), [{ w: 250, h: 125 }, { w: 125, h: 62 }]);
});

test('Stufen: Kette endet bei winzigen Bildern, nie unter 1 Pixel, nie leer', () => {
  const s = bloomSizes(8, 4, 12, 0.5); // 4×2, 2×1
  assert.deepEqual(s, [{ w: 4, h: 2 }, { w: 2, h: 1 }]);
  for (const l of bloomSizes(1, 1, 5, 0.5)) assert.ok(l.w >= 1 && l.h >= 1);
  assert.equal(bloomSizes(1, 1, 5, 0.5).length, 1);
  assert.equal(bloomSizes(640, 360, 0, 0.5).length, 1, 'levels 0 → eine Stufe');
});

test('render: Zielgrößen entsprechen der Kette, HalfFloat, Ergebnis = feinste Vergrößerungsstufe', () => {
  const b = new Bloom3D();
  const gl = fakeGl();
  const tex = new THREE.Texture();
  const out = b.render(gl, tex, 1920, 1080, CFG);
  const sizes = bloomSizes(1920, 1080, CFG.levels, CFG.scale);
  assert.deepEqual(b.down.map((t) => [t.width, t.height]), sizes.map((s) => [s.w, s.h]));
  assert.equal(b.up.length, sizes.length - 1);
  for (const t of [...b.down, ...b.up]) assert.equal(t.texture.type, THREE.HalfFloatType);
  assert.equal(out, b.up[0].texture);
  // Durchläufe: n Verkleinerungen (die erste mit Hellanteil) + n − 1 Vergrößerungen
  assert.equal(gl.log.length, sizes.length + (sizes.length - 1));
  assert.deepEqual(gl.log.slice(0, sizes.length), b.down);
  assert.equal(gl.autoClear, true, 'autoClear wiederhergestellt');
  b.dispose();
});

test('render: bei gleicher Größe nichts neu anlegen, bei neuer Größe schon (alte freigeben)', () => {
  const b = new Bloom3D();
  const gl = fakeGl();
  const tex = new THREE.Texture();
  b.render(gl, tex, 1280, 800, CFG);
  const first = [...b.down, ...b.up];
  b.render(gl, tex, 1280, 800, CFG);
  assert.deepEqual([...b.down, ...b.up], first, 'dieselben Ziele');
  let freed = 0;
  for (const t of first) t.addEventListener('dispose', () => freed++);
  b.render(gl, tex, 1920, 1080, CFG);
  assert.equal(freed, first.length, 'alte Ziele freigegeben');
  assert.equal(b.down[0].width, 960);
  // andere Stufenzahl bei gleicher Größe: neu
  const before = b.down[0];
  b.render(gl, tex, 1920, 1080, { ...CFG, levels: 3 });
  assert.equal(b.down.length, 3);
  assert.notEqual(b.down[0], before);
  b.dispose();
});

test('render: Uniforms aus cfg (threshold, knee, Mischgewicht aus radius)', () => {
  const b = new Bloom3D();
  const gl = fakeGl();
  b.render(gl, new THREE.Texture(), 640, 360, { ...CFG, threshold: 1.5, knee: 0.25, radius: 3 });
  assert.equal(b.matPre.uniforms.uThreshold.value, 1.5);
  assert.equal(b.matPre.uniforms.uKnee.value, 0.25);
  assert.equal(b.matUp.uniforms.uMix.value, 0.75);
  b.render(gl, new THREE.Texture(), 640, 360, { ...CFG, radius: 1 });
  assert.equal(b.matUp.uniforms.uMix.value, 0.5);
  b.dispose();
});

test('render: k = 0 oder keine Quelle → null ohne Durchlauf und ohne Ziele', () => {
  const b = new Bloom3D();
  const gl = fakeGl();
  assert.equal(b.render(gl, new THREE.Texture(), 640, 360, { ...CFG, k: 0 }), null);
  assert.equal(b.render(gl, null, 640, 360, CFG), null);
  assert.equal(gl.log.length, 0);
  assert.equal(b.down.length, 0);
  b.dispose();
});

test('Einstufige Kette: Ergebnis ist die Hellanteil-Stufe selbst', () => {
  const b = new Bloom3D();
  const gl = fakeGl();
  const out = b.render(gl, new THREE.Texture(), 640, 360, { ...CFG, levels: 1 });
  assert.equal(out, b.down[0].texture);
  assert.equal(gl.log.length, 1);
  b.dispose();
});

test('dispose: alle Ziele und Materialien frei, danach wieder benutzbar', () => {
  const b = new Bloom3D();
  b.render(fakeGl(), new THREE.Texture(), 640, 360, CFG);
  const targets = [...b.down, ...b.up];
  let freed = 0;
  for (const t of targets) t.addEventListener('dispose', () => freed++);
  b.dispose();
  assert.equal(freed, targets.length);
  assert.equal(b.down.length + b.up.length, 0);
  b.dispose(); // doppelt ist harmlos
  assert.ok(b.render(fakeGl(), new THREE.Texture(), 640, 360, CFG), 'neu angelegt');
});
