// HDR-Bildkette der Nachbearbeitung (Paket „Grafik HDR – Grundlage“, render3d/post3d.js, docs/architektur/render3d.md):
// Tonkurve toneMap (bis knee gleich, monoton, unter 1, am knee stetig und glatt), Werte und Schalter in BALANCE,
// Zwischenbild HalfFloat nur bei Stufe hdr und Gerät mit EXT_color_buffer_float, Stufe Niedrig ohne Nachbearbeitung unverändert.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { Camera } from '../js/render/camera.js';
import { Post3D, toneMap, toneMapGlsl, floatTargetOk } from '../js/render3d/post3d.js';
import { Bloom3D } from '../js/render3d/bloom3d.js';
import { Aa3D } from '../js/render3d/aa3d.js';
import { makeRenderer3D } from '../tools/node3d.mjs';

const CFG = BALANCE.post3d.hdr;
const COLORS = [
  [1, 1, 1],
  [1, 0.6, 0.2],
  [0.2, 0.5, 1],
  [0.9, 0.1, 0.05],
];

test('Tonkurve: bis knee unverändert', () => {
  for (const c of COLORS) {
    for (let i = 0; i <= 40; i++) {
      const k = (CFG.knee * i) / 40;
      const rgb = c.map((v) => v * k);
      assert.deepEqual(toneMap(rgb, CFG), rgb, `${rgb}`);
    }
  }
});

test('Tonkurve: monoton, unter 1, Grenzwert 1, Farbton bleibt bis auf whiten', () => {
  for (const c of COLORS) {
    let prev = toneMap(c.map(() => 0), CFG);
    for (let i = 1; i <= 2000; i++) {
      const k = i * 0.01; // 0,01 … 20
      const out = toneMap(c.map((v) => v * k), CFG);
      for (let j = 0; j < 3; j++) {
        assert.ok(out[j] >= prev[j] - 1e-12, `Kanal ${j} fällt bei ${k}`);
        // echt unter 1; ab etwa knee + 30 · (1 − knee) rundet 1 − e^(−x) in Double auf 1
        assert.ok(k <= 2 ? out[j] < 1 : out[j] <= 1, `Kanal ${j} = ${out[j]} bei ${k}`);
      }
      // Reihenfolge der Kanäle bleibt (Farbton), Weißanteil höchstens whiten
      const m = Math.max(...out);
      for (let j = 0; j < 3; j++) assert.ok(out[j] >= c[j] * m - 1e-9 && out[j] <= m + 1e-12);
      prev = out;
    }
    assert.ok(Math.max(...toneMap(c.map((v) => v * 1e4), CFG)) > 0.9999, 'Grenzwert 1');
  }
  // sehr hell: um whiten Richtung Weiß (Feuerkern weißgelb)
  const fire = toneMap([50, 25, 5], CFG);
  assert.ok(Math.abs(fire[2] - (0.1 + 0.9 * CFG.whiten)) < 1e-3, `${fire}`);
});

test('Tonkurve: am knee stetig und stetig differenzierbar', () => {
  const f = (m) => Math.max(...toneMap([m, m * 0.5, m * 0.25], CFG));
  const k = CFG.knee;
  const e = 1e-6;
  assert.ok(Math.abs(f(k + e) - f(k - e)) < 1e-5, 'stetig');
  const left = (f(k) - f(k - e)) / e;
  const right = (f(k + e) - f(k)) / e;
  assert.ok(Math.abs(left - 1) < 1e-4 && Math.abs(right - 1) < 1e-4, `Steigung ${left} / ${right}`);
  // auch der Weißanteil setzt glatt ein (Kanal unter dem hellsten)
  const g = (m) => toneMap([m, m * 0.5, m * 0.25], CFG)[2];
  const gl = (g(k) - g(k - e)) / e;
  const gr = (g(k + e) - g(k)) / e;
  assert.ok(Math.abs(gl - gr) < 1e-3, `Steigung blau ${gl} / ${gr}`);
});

test('Tonkurve: GLSL aus denselben Werten', () => {
  const src = toneMapGlsl({ knee: 0.9, whiten: 0.3 });
  assert.match(src, /vec3 toneMap\(vec3 c\)/);
  assert.match(src, /m <= 0\.9\)/);
  assert.match(src, /0\.3 \* t \* t/);
  assert.match(toneMapGlsl({ knee: 1, whiten: 0 }), /m <= 1\.0\)/, 'ganze Zahlen als GLSL-Fließkomma');
});

test('HDR-Werte: Blöcke hdr, bloom, aa, emit vorhanden (Leuchtfaktoren ≥ 1)', () => {
  const P = BALANCE.post3d;
  assert.deepEqual(Object.keys(P.hdr).sort(), ['knee', 'whiten']);
  assert.ok(P.hdr.knee > 0 && P.hdr.knee < 1 && P.hdr.whiten >= 0 && P.hdr.whiten <= 1);
  assert.deepEqual(Object.keys(P.bloom).sort(), ['k', 'knee', 'levels', 'radius', 'scale', 'threshold']);
  assert.ok(P.bloom.k >= 0 && P.bloom.levels >= 1 && P.bloom.scale > 0 && P.bloom.scale <= 1);
  assert.deepEqual(Object.keys(P.aa).sort(), ['edge', 'edgeMin', 'sub']);
  assert.deepEqual(Object.keys(P.emit).sort(), ['fire', 'flash', 'lamps', 'tracer', 'windows']);
  for (const v of Object.values(P.emit)) assert.ok(v >= 1 && v <= 6, `Leuchtfaktor ${v}: ≥ 1 (heller, nie dunkler) und mäßig`);
});

test('HDR-Schalter je Detailstufe: Niedrig aus, Mittel hdr und aa, Hoch alles; bloom nur mit hdr, beide nur mit post', () => {
  const { low, mid, high } = BALANCE.detail3d.levels;
  for (const L of [low, mid, high]) {
    for (const k of ['hdr', 'bloom', 'aa']) assert.equal(typeof L[k], 'boolean', k);
    if (L.bloom) assert.ok(L.hdr);
    if (L.hdr || L.aa) assert.ok(L.post);
  }
  assert.deepEqual([low.hdr, low.bloom, low.aa], [false, false, false]);
  assert.deepEqual([mid.hdr, mid.bloom, mid.aa], [true, false, true]);
  assert.deepEqual([high.hdr, high.bloom, high.aa], [true, true, true]);
});

test('Bloom3D mit k = 0 liefert null (kein Durchlauf), Aa3D zeichnet die Quelle 1 : 1 ins aktuelle Ziel', () => {
  const b = new Bloom3D();
  assert.equal(b.render({}, new THREE.Texture(), 4, 4, { ...BALANCE.post3d.bloom, k: 0 }), null);
  b.dispose();
  const a = new Aa3D();
  const tex = new THREE.Texture();
  let drawn = 0;
  a.draw({ autoClear: true, render: () => drawn++ }, tex, 4, 4, BALANCE.post3d.aa);
  assert.equal(drawn, 1);
  assert.equal(a.mat.uniforms.tSrc.value, tex);
  a.dispose();
});

// Ein Renderer für alle Fälle (Aufbau der Deko kostet Sekunden); Schalter wie ?hdr=0, ?aa=0, ?post=0 je Bild setzen.
let shared = null;
/** Ein Bild mit Detailstufe und Schaltern; setRenderTarget wird mitgeschrieben (Ziel-Art: Texturtyp oder 'canvas'). */
function frame(detail, opts = {}, ext = false) {
  if (!shared) {
    const g = new Game({ seed: 3 });
    shared = makeRenderer3D(g, new Camera(g.map.width, g.map.height));
  }
  const r = shared;
  r.noPost = opts.post === false;
  r.noHdr = opts.hdr === false;
  r.noAa = opts.aa === false;
  r.noBloom = opts.bloom === false;
  r.noDof = opts.dof === false; // Tilt-Shift (Paket „Tilt-Shift“) hängt am Zwischenbild: hier nur, wo gewollt
  r.gl.extensions = ext ? { has: (n) => n === 'EXT_color_buffer_float' } : undefined;
  r.post3d.dispose();
  r.post3d = new Post3D(); // frisch: Zwischenbilder und Prüfung des Geräts neu
  r.setDetail(detail);
  const targets = [];
  r.gl.setRenderTarget = (t) => targets.push(t ? t.texture.type : 'canvas');
  r.render();
  return { r, targets };
}

test('HDR-Kette: Stufe Niedrig ohne Nachbearbeitung unverändert (kein Zwischenbild, renderer.hdr aus)', () => {
  const { r, targets } = frame('low', {}, true);
  assert.equal(r.postOn, false);
  assert.equal(r.hdr, false);
  assert.equal(r.post3d.rt, null);
  assert.equal(r.post3d.ldr, null);
  assert.deepEqual(targets, []);
});

test('HDR-Kette: HalfFloat nur bei Stufe hdr und Gerät mit EXT_color_buffer_float, sonst 8 Bit wie früher', () => {
  assert.equal(floatTargetOk({ capabilities: { isWebGL2: true } }), false);
  assert.equal(floatTargetOk({ capabilities: { isWebGL2: false }, extensions: { has: () => true } }), false);
  const plain = frame('high');
  assert.equal(plain.r.hdr, false, 'ohne Erweiterung kein HDR');
  assert.equal(plain.r.post3d.rt.texture.type, THREE.UnsignedByteType);
  const hdr = frame('high', {}, true);
  assert.equal(hdr.r.hdr, true);
  assert.equal(hdr.r.post3d.rt.texture.type, THREE.HalfFloatType);
  assert.equal(hdr.targets[0], THREE.HalfFloatType, 'alle Durchläufe ins HalfFloat-Zwischenbild');
  // aa: Zusammensetzen ins 8-Bit-Zwischenbild, dann Aa3D auf die Leinwand
  assert.deepEqual(hdr.targets.slice(-2), [THREE.UnsignedByteType, 'canvas']);
  assert.equal(hdr.r.post3d.ldr.texture.type, THREE.UnsignedByteType);
  const off = frame('high', { hdr: false, aa: false, dof: false }, true);
  assert.equal(off.r.hdr, false, '?hdr=0');
  assert.equal(off.r.post3d.rt.texture.type, THREE.UnsignedByteType);
  assert.equal(off.targets.at(-1), 'canvas');
  assert.equal(off.r.post3d.ldr, null, '?aa=0 ohne Tilt-Shift: direkt auf die Leinwand');
  const nopost = frame('high', { post: false }, true);
  assert.equal(nopost.r.hdr, false, '?post=0 schaltet auch HDR ab');
});

test('Licht-Basis: Post3D.end setzt uContrast je Stimmung (Nacht flacher gegen Schattenabsaufen, sonst grade.contrast)', () => {
  const { r } = frame('high', {}, true);
  const M = BALANCE.post3d.mood;
  assert.ok(M.night.contrast < M.day.contrast, 'Nacht braucht flachere Kontrastkurve als Tag');
  r.mood = 'night';
  r.render();
  assert.equal(r.post3d.mat.uniforms.uContrast.value, M.night.contrast);
  r.mood = 'day';
  r.render();
  assert.equal(r.post3d.mat.uniforms.uContrast.value, M.day.contrast);
});
