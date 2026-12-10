// Glanz – Nässe (render3d/weather3d.js WET_GLSL, ways3d.js): nasser Boden und nasse Wege mit dem Glanz-Baustein (shade3d.js),
// Klassen „wet“ und „puddle“ in BALANCE.gloss3d, ohne Glanz (Stufe low) Boden wie vorher und Wege trocken, trocken unverändert,
// gespiegelte Laternen nur aus Lichtflecken des Lichter-Durchlaufs. Läuft in Node (Shader als Text, Uniforms, Auswahl der Laternen).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { FINE_N } from '../js/game/relief.js';
import { FS_GROUND } from '../js/render/ground.js';
import { GLOSS_CLASSES, GLOSS_UNIFORMS, glossIndex, setGlossFrame } from '../js/render3d/shade3d.js';
import { wetGround, WET_GLSL, WET_LAMP_GLSL, WET_LAMPS, WET_LAMP_UNIFORMS } from '../js/render3d/weather3d.js';
import { Ways3D, FS_TILE } from '../js/render3d/ways3d.js';

const G = BALANCE.gloss3d;

test('Nässe: Klassen „wet“ und „puddle“ in BALANCE.gloss3d, Pfütze hinten angefügt und glatter als nasser Belag', () => {
  assert.ok(glossIndex('puddle') > glossIndex('wet'));
  assert.ok(GLOSS_CLASSES.indexOf('puddle') > GLOSS_CLASSES.indexOf('leaves'));
  for (const k of ['wet', 'puddle']) {
    assert.ok(G.classes[k].gloss > 0 && G.classes[k].gloss <= 1, k);
    assert.equal(G.classes[k].metal, 0, `${k}: kein Metall`);
  }
  assert.ok(G.classes.puddle.gloss >= G.classes.wet.gloss);
});

test('Nasser Boden: Glanz-Zweig über wetLook, ohne Glanz der alte Zweig, alles nur bei Nässe', () => {
  const fs = wetGround(FS_GROUND);
  assert.ok(fs.includes('wetOn()') && fs.includes('wetLook(') && fs.includes('wetPuddle(') && fs.includes('wetLamps('));
  assert.ok(fs.includes('envColor(') && fs.includes('shadeSpec(') && fs.includes(`uGlossTab[${glossIndex('wet')}]`) && fs.includes(`uGlossTab[${glossIndex('puddle')}]`));
  // alter Zweig (ohne Glanz) unverändert vorhanden
  assert.ok(fs.includes('col += uSun * (0.10 * pow(sp, 14.0)'));
  // trocken: alles Neue steht hinter „if (uWet > 0.001 …)“, der Rest des Shaders vor der Ausgabe ist FS_GROUND
  const at = fs.indexOf('  if (uWet > 0.001 && uSkirt < 0.5');
  const body = FS_GROUND.slice(FS_GROUND.indexOf('void main()'), FS_GROUND.lastIndexOf('  gl_FragColor = vec4(col, 1.0);'));
  assert.equal(fs.slice(fs.indexOf('void main()'), at).trimEnd(), body.trimEnd());
  assert.ok(!fs.includes('undefined') && !fs.includes('NaN'));
});

test('Nasse Wege: FS_TILE nutzt wetLook und Laternen nur bei Nässe und Glanz; Uniforms geteilt mit Boden und Glanz', () => {
  assert.ok(FS_TILE.includes(WET_GLSL) && FS_TILE.includes(WET_LAMP_GLSL));
  assert.ok(FS_TILE.includes('if (uWet > 0.001 && a > 0.004 && wetOn())'));
  assert.ok(FS_TILE.includes('gl_FragColor = vec4(mix(outc, uTint.rgb * a, uTint.a), a);'));
  assert.ok(!FS_TILE.includes('undefined') && !FS_TILE.includes('NaN'));
  const { w, ground } = rig();
  const t = w.makeTile(2, 3);
  const u = t.mesh.material.uniforms;
  for (const k of ['uWet', 'uSnow', 'uTime', 'uWater']) assert.equal(u[k], ground.uniforms[k], k);
  for (const k of Object.keys(GLOSS_UNIFORMS)) assert.equal(u[k], GLOSS_UNIFORMS[k], k);
  for (const k of Object.keys(WET_LAMP_UNIFORMS)) assert.equal(u[k], WET_LAMP_UNIFORMS[k], `${k}: geteilt mit dem Boden`);
  assert.equal(u.uWetLamp.value.length, WET_LAMPS);
  assert.equal(u.uWetLampCol.value.length, WET_LAMPS);
});

/** Ways3D mit Stummeln für gl und Boden (Uniforms wie ground3d.js). */
function rig() {
  const gl = { capabilities: { getMaxAnisotropy: () => 4 }, initTexture() {} };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FINE_N * FINE_N * 3), 3));
  geo.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(FINE_N * FINE_N * 3), 3));
  const v = (x) => ({ value: x });
  const ground = {
    mesh: { geometry: geo },
    tileAt: () => null,
    uniforms: { uLight: v(new THREE.Vector3(0, 0, 1)), uNoise: v(null), uWet: v(0), uSnow: v(0), uTime: v(0), uWater: v(0) },
  };
  return { w: new Ways3D(gl, ground), ground };
}

/** Lichter-Durchlauf als Stummel: n Flecken, jeder dritte ein Leuchtkopf. */
function lights(n) {
  const aLight = { array: new Float32Array(n * 4) };
  const aCol = { array: new Float32Array(n * 4) };
  for (let i = 0; i < n; i++) {
    aLight.array.set([100 + i, 200, 3, 72], i * 4);
    aCol.array.set([0.4, 0.3, 0.2, i % 3 === 2 ? 1 : 0], i * 4);
  }
  return { aLight, aCol, count: n };
}

test('Gespiegelte Laternen: nur Flecken am Boden, höchstens WET_LAMPS, nur bei Nässe, Glanz und Lichtern in diesem Bild', () => {
  const { w, ground } = rig();
  const ren = { mood: 'night', flashCount: 0, lights3d: lights(40) };
  try {
    setGlossFrame('night', false, true);
    assert.equal(w.wetLamps(ren), 0, 'trocken: keine');
    ground.uniforms.uWet.value = 1;
    assert.equal(w.wetLamps(ren), WET_LAMPS);
    assert.equal(w.wetU.uWetLampN.value, WET_LAMPS);
    assert.deepEqual(w.wetU.uWetLamp.value[2].toArray(), [103, 200, 72, 1], 'Leuchtkopf (Nr. 2) übersprungen');
    ren.lights3d = lights(4);
    assert.equal(w.wetLamps(ren), 3);
    ren.mood = 'day';
    assert.equal(w.wetLamps(ren), 0, 'tags ohne Mündungsfeuer: Lichter-Durchlauf zeichnet nichts');
    ren.flashCount = 2;
    assert.equal(w.wetLamps(ren), 3, 'Mündungsfeuer spiegeln auch tags');
    setGlossFrame('day', false, false);
    assert.equal(w.wetLamps(ren), 0, 'ohne Glanz (Stufe low): keine');
  } finally {
    setGlossFrame(null, false, true);
  }
});
