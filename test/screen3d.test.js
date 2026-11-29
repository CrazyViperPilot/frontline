// Zwei-Leinwände-Komposition 3D (render3d/screen3d.js, render3d/renderer3d.js):
// Prüft Wetterschleier-Mischung, Lichtstimmung-Durchläufe (pixelgleich zu mood.js MOODS), Bodenmarken-Quad bei Größenänderung
// und dass Renderer3D keine WebGL → Canvas2D-Kopien (drawImage(gl.domElement)) mehr enthält.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Screen3D, composeVeil } from '../js/render3d/screen3d.js';
import { MOODS } from '../js/render/mood.js';

function mockGl() {
  const calls = [];
  return {
    autoClear: true,
    calls,
    render(scene, cam) {
      calls.push({ scene, cam, autoClear: this.autoClear });
    },
  };
}

test('composeVeil: vereint Regen, Schnee und Nebel identisch zu aufeinanderfolgendem source-over', () => {
  assert.deepEqual(composeVeil({ rain: 0, snow: 0, fog: 0 }), [0, 0, 0, 0]);
  const sh = { rain: 0.8, snow: 0.5, fog: 0.6 };
  const [r, g, b, a] = composeVeil(sh);
  // Gegenprobe an einem Beispielpixel (0.4, 0.5, 0.6)
  let px = [0.4, 0.5, 0.6];
  const step = (rgb, al) => {
    px = px.map((v, i) => (rgb[i] / 255) * al + v * (1 - al));
  };
  step([22, 32, 48], 0.2 * sh.rain);
  step([218, 227, 238], 0.12 * sh.snow);
  step([198, 206, 208], 0.1 * sh.fog);
  const direct = [0.4, 0.5, 0.6].map((v, i) => [r, g, b][i] + v * (1 - a));
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(direct[i] - px[i]) < 1e-9, `Kanal ${i}: ${direct[i]} vs ${px[i]}`);
});

test('Screen3D.drawMood: richtige Durchläufe und Uniforms für alle Stimmungen aus MOODS', () => {
  const s = new Screen3D();
  const gl = mockGl();

  s.drawMood(gl, null, 1280, 800);
  s.drawMood(gl, 'off', 1280, 800);
  assert.equal(gl.calls.length, 0);

  // day: mult ist [255, 255, 255] → nur Glow + Vignette (2 Durchläufe)
  s.drawMood(gl, 'day', 1280, 800);
  assert.equal(gl.calls.length, 2);
  assert.equal(gl.calls[0].scene, s.glow.scene);
  assert.equal(gl.calls[1].scene, s.vig.scene);
  assert.equal(gl.calls[0].autoClear, false);
  assert.equal(gl.autoClear, true);

  // morning, evening, night: Multiplikation + Glow + Vignette (3 Durchläufe)
  for (const name of ['morning', 'evening', 'night']) {
    gl.calls.length = 0;
    s.drawMood(gl, name, 1280, 800);
    assert.equal(gl.calls.length, 3, `${name}: erwartet 3 Durchläufe`);
    assert.equal(gl.calls[0].scene, s.mult.scene);
    assert.equal(gl.calls[1].scene, s.glow.scene);
    assert.equal(gl.calls[2].scene, s.vig.scene);
    const m = MOODS[name];
    assert.ok(Math.abs(s.mult.mat.uniforms.uCol.value.x - m.mult[0] / 255) < 1e-6);
    assert.ok(Math.abs(s.glow.mat.uniforms.uGlow.value.w - m.glow[3]) < 1e-6);
    assert.ok(Math.abs(s.vig.mat.uniforms.uTint.value.w - m.vig) < 1e-6);
  }
  s.dispose();
});

test('Screen3D.drawDecals: Textur wird angelegt, bei gleicher Größe wiederverwendet und bei Größenänderung erneuert', () => {
  const s = new Screen3D();
  const gl = mockGl();
  const cv = { width: 800, height: 600 };
  s.drawDecals(gl, cv);
  const t1 = s.decalTex;
  assert.ok(t1 && t1.premultiplyAlpha === true);
  assert.equal(gl.calls.length, 1);

  s.drawDecals(gl, cv);
  assert.equal(s.decalTex, t1, 'gleiche Größe: Textur wiederverwenden');
  assert.equal(gl.calls.length, 2);

  cv.width = 1024;
  s.drawDecals(gl, cv);
  assert.notEqual(s.decalTex, t1, 'neue Größe: neue Textur');
  assert.equal(s.decalW, 1024);
  s.dispose();
});

test('Renderer3D: null WebGL → Canvas2D-Kopien (kein drawImage(gl.domElement) und kein copy3d)', () => {
  const src = readFileSync(fileURLToPath(new URL('../js/render3d/renderer3d.js', import.meta.url)), 'utf8');
  assert.equal(/drawImage\s*\([^)]*gl\.domElement/.test(src), false, 'gl.domElement darf nicht mehr per drawImage kopiert werden');
  assert.equal(/\bcopy3d\s*\(/.test(src), false, 'copy3d sollte entfallen');
});
