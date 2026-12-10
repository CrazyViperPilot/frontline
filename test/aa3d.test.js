// Kantenglättung (Paket „Grafik HDR – Kantenglättung“, render3d/aa3d.js): ohne WebGL prüfbar ist die Übergabe der Werte als Uniforms,
// ein Zeichenaufruf je Bild, der Shadertext (FXAA 3.11, Helligkeit aus RGB, begrenzte Suche) und dispose.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Aa3D, SEARCH_STEPS } from '../js/render3d/aa3d.js';

const fakeGl = () => ({ autoClear: true, calls: 0, clearDuring: null, render() { this.calls++; this.clearDuring = this.autoClear; } });

test('Werte: Block post3d.aa mit edge, edgeMin, sub im sinnvollen Bereich', () => {
  const c = BALANCE.post3d.aa;
  assert.deepEqual(Object.keys(c).sort(), ['edge', 'edgeMin', 'sub']);
  assert.ok(c.edge > 0 && c.edge < 0.5, 'edge');
  assert.ok(c.edgeMin > 0 && c.edgeMin < c.edge, 'edgeMin');
  assert.ok(c.sub >= 0 && c.sub <= 1, 'sub');
});

test('draw: Werte und Größe werden Uniforms, ein Aufruf, autoClear bleibt erhalten', () => {
  const a = new Aa3D();
  const gl = fakeGl();
  const tex = new THREE.Texture();
  const cfg = { edge: 0.2, edgeMin: 0.05, sub: 0.5 };
  a.draw(gl, tex, 200, 100, cfg);
  const u = a.mat.uniforms;
  assert.equal(gl.calls, 1);
  assert.equal(gl.clearDuring, false, 'während des Zeichnens kein Löschen');
  assert.equal(gl.autoClear, true, 'danach wieder wie vorher');
  assert.equal(u.tSrc.value, tex);
  assert.equal(u.uEdge.value, 0.2);
  assert.equal(u.uEdgeMin.value, 0.05);
  assert.equal(u.uSub.value, 0.5);
  assert.deepEqual([u.uTexel.value.x, u.uTexel.value.y], [1 / 200, 1 / 100]);
  // neue Größe und neue Werte beim nächsten Bild
  a.draw(gl, tex, 50, 40, BALANCE.post3d.aa);
  assert.deepEqual([u.uTexel.value.x, u.uTexel.value.y], [1 / 50, 1 / 40]);
  assert.equal(u.uEdge.value, BALANCE.post3d.aa.edge);
  a.dispose();
});

test('draw: Größe 0 gibt keine unendlichen Texelmaße', () => {
  const a = new Aa3D();
  a.draw(fakeGl(), new THREE.Texture(), 0, 0, BALANCE.post3d.aa);
  assert.ok(Number.isFinite(a.mat.uniforms.uTexel.value.x));
  a.dispose();
});

test('Shader: FXAA 3.11 mit Helligkeit aus RGB, begrenzte Suche, Schwellen als Uniforms', () => {
  const a = new Aa3D();
  const f = a.mat.fragmentShader;
  for (const u of ['tSrc', 'uTexel', 'uEdge', 'uEdgeMin', 'uSub']) assert.match(f, new RegExp(`uniform [A-Za-z0-9]+ ${u};`), u);
  assert.match(f, /dot\(c, vec3\(0\.299, 0\.587, 0\.114\)\)/, 'Helligkeit aus RGB');
  assert.match(f, new RegExp(`i < ${SEARCH_STEPS.length};`), 'Schleife mit fester Obergrenze');
  assert.ok(SEARCH_STEPS.length <= 12 && SEARCH_STEPS.every((s) => s >= 1));
  assert.ok(!/texture2D\(tSrc,[^)]*\)\.a\b/.test(f), 'kein Alphakanal als Helligkeit');
  a.dispose();
});

test('dispose: Material und Geometrie freigegeben', () => {
  const a = new Aa3D();
  let m = 0, g = 0;
  a.mat.addEventListener('dispose', () => m++);
  a.scene.children[0].geometry.addEventListener('dispose', () => g++);
  a.dispose();
  assert.deepEqual([m, g], [1, 1]);
});
