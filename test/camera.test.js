// Kamera (js/render/camera.js, Paket „Kamera nur 3D“): es gibt nur noch die Ansicht schräg von oben (drehbar, neigbar), keine
// Draufsicht und keine Schalter iso/three. Die Mitte bleibt in der Karte; centerOn legt Ziele in die freie Mitte zwischen den
// Leisten des HUD (insetTop, insetBottom).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Camera, ROT } from '../js/render/camera.js';

const W = 4000;
const H = 3000;

function cam(insetTop = 0, insetBottom = 0, zoom = 1) {
  const c = new Camera(W, H);
  c.resize(1180, 820);
  c.zoom = zoom;
  c.insetTop = insetTop;
  c.insetBottom = insetBottom;
  return c;
}

test('neue Kamera: keine Schalter iso/three, Grundstellung Drehung 0, Neigung 30°, Bodenformel wie die Iso-Projektion', () => {
  const c = cam();
  assert.equal('iso' in c, false);
  assert.equal('three' in c, false);
  assert.deepEqual(c.axes(), ROT[0]);
  assert.equal(c.squash(), 0.5);
  assert.ok(Math.abs(c.heightPx(10) - 10 * Math.cos(Math.PI / 6)) < 1e-12); // echte Höhen (Paket „Echte Höhen“): h · cos 30°
  const p = c.worldToScreen(c.x + 100, c.y);
  assert.ok(Math.abs(p.x - (c.viewW / 2 + 100 * Math.SQRT1_2)) < 1e-9 && Math.abs(p.y - (c.viewH / 2 + 50 * Math.SQRT1_2)) < 1e-9);
});

test('die Mitte bleibt in der Karte, egal wie weit verschoben wird', () => {
  for (const zoom of [0.35, 1, 1.6]) {
    const c = cam(68, 202, zoom);
    c.pan(-1e6, -1e6);
    assert.ok(c.x >= 0 && c.x <= W && c.y >= 0 && c.y <= H, `Zoom ${zoom}: ${c.x}, ${c.y}`);
    c.pan(1e6, 1e6);
    assert.ok(c.x >= 0 && c.x <= W && c.y >= 0 && c.y <= H, `Zoom ${zoom}: ${c.x}, ${c.y}`);
  }
});

test('centerOn: das Ziel steht in der Mitte der freien Fläche zwischen den Leisten', () => {
  const c = cam(68, 202);
  c.centerOn(2000, 1500);
  const p = c.worldToScreen(2000, 1500);
  assert.ok(Math.abs(p.x - c.viewW / 2) < 0.01);
  assert.ok(Math.abs(p.y - (68 + (c.viewH - 202 - 68) / 2)) < 0.01, `y ${p.y}`);
});

test('Bild ↔ Welt ohne Gelände hin und zurück in allen vier Drehungen', () => {
  const c = cam();
  for (let rot = 0; rot < 4; rot++) {
    c.rot = rot;
    for (const [x, y] of [[1800, 1400], [2300, 900], [100, 2900]]) {
      const s = c.worldToScreen(x, y);
      const w = c.screenToWorld(s.x, s.y);
      assert.ok(Math.abs(w.x - x) < 1e-6 && Math.abs(w.y - y) < 1e-6, `Drehung ${rot}`);
    }
  }
});
