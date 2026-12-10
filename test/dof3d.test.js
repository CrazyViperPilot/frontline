// Tilt-Shift (Paket „Tilt-Shift“, render3d/dof3d.js, post3d.js; docs/architektur/render3d.md, Abschnitt „HDR-Bildkette“):
// Werte und Schalter in BALANCE, Unschärfekreis und Zoom-Stärke als reine Funktionen, Ziele je Stufe in Node (ohne WebGL),
// Stufe Niedrig und Mittel unverändert, Pausenmenü-Schalter und ?dof=.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { Camera, TILT_MIN, TILT_MAX } from '../js/render/camera.js';
import { Post3D } from '../js/render3d/post3d.js';
import { Dof3D, dofCoc, dofStrength, dofDistance, MAX_TAPS } from '../js/render3d/dof3d.js';
import { makeRenderer3D } from '../tools/node3d.mjs';
import { pauseHtml } from '../js/ui/menu/pause.js';

const D = BALANCE.post3d.dof;

test('Tilt-Shift: Werte und Schalter vorhanden, nur Stufe Hoch', () => {
  for (const k of ['band', 'reach', 'radius', 'zoomFar', 'zoomNear', 'min', 'taps', 'scale', 'blend']) assert.equal(typeof D[k], 'number', k);
  assert.ok(D.band > 0 && D.band + D.reach <= 0.75, 'Band und Auslauf passen in das Bild');
  assert.ok(D.taps >= 1 && D.taps <= MAX_TAPS && D.scale > 0 && D.scale <= 1 && D.zoomFar < D.zoomNear && D.min >= 0 && D.min < 1);
  const { low, mid, high } = BALANCE.detail3d.levels;
  assert.deepEqual([low.dof, mid.dof, high.dof], [false, false, true]);
  for (const L of [low, mid, high]) if (L.dof) assert.ok(L.post, 'dof nur mit post');
});

test('Unschärfekreis: im Band null, danach monoton bis 1, symmetrisch', () => {
  assert.equal(dofCoc(0, D), 0);
  assert.equal(dofCoc(D.band, D), 0);
  assert.equal(dofCoc(-D.band * 0.99, D), 0);
  let prev = 0;
  for (let i = 0; i <= 200; i++) {
    const s = i * 0.005;
    const c = dofCoc(s, D);
    assert.ok(c >= prev - 1e-12 && c >= 0 && c <= 1, `${s}`);
    assert.equal(c, dofCoc(-s, D));
    prev = c;
  }
  assert.equal(dofCoc(D.band + D.reach, D), 1);
  assert.equal(dofCoc(5, D), 1);
});

test('Stärke nach Zoom: weit voll, nah fast aus (min), dazwischen monoton', () => {
  assert.equal(dofStrength(0.35, D), 1, 'kleinster Zoom der Kamera');
  assert.equal(dofStrength(D.zoomFar, D), 1);
  assert.ok(Math.abs(dofStrength(D.zoomNear, D) - D.min) < 1e-12);
  assert.ok(Math.abs(dofStrength(3, D) - D.min) < 1e-12, 'größter Zoom der Kamera');
  let prev = 1;
  for (let z = 0.3; z <= 3; z += 0.05) {
    const v = dofStrength(z, D);
    assert.ok(v <= prev + 1e-12 && v >= D.min - 1e-12, `${z}`);
    prev = v;
  }
});

test('Tiefenabstand in Bildhöhen: Bodenpunkte am Bildrand liegen bei ±0,5, unabhängig von Neigung und Zoom', () => {
  for (const tilt of [TILT_MIN, Math.PI / 4, TILT_MAX]) {
    for (const span of [200, 900]) {
      // Boden-Punkt, der um eine halbe Bildhöhe über der Mitte liegt: dy · sin(Neigung) = span / 2, Tiefe dy · cos(Neigung)
      const dy = span / 2 / Math.sin(tilt);
      const s = dofDistance(dy * Math.cos(tilt), tilt, span);
      assert.ok(Math.abs(s - 0.5) < 1e-9, `${tilt} ${span}: ${s}`);
    }
  }
});

test('Dof3D: Ziele nur bei Größenänderung neu, Werte als Uniforms, dispose', () => {
  const d = new Dof3D();
  const targets = [];
  let drawn = 0;
  const gl = { autoClear: true, setRenderTarget: (t) => targets.push(t), render: () => drawn++ };
  const view = { near: 1, far: 9, persp: true, span: 500, tilt: Math.PI / 4, strength: 0.5, dpr: 2 };
  const dst = { isDst: true };
  const src = new THREE.Texture();
  const depth = new THREE.Texture();
  d.draw(gl, src, depth, 101, 61, view, D, dst);
  assert.equal(drawn, 2, 'zwei Durchläufe: Faltung, Mischen');
  assert.equal(targets[0], d.rt);
  assert.equal(targets[1], dst);
  assert.equal(d.rt.width, Math.round(101 * D.scale));
  assert.equal(d.rt.height, Math.round(61 * D.scale));
  const rt = d.rt;
  d.draw(gl, src, depth, 101, 61, view, D, null);
  assert.equal(d.rt, rt, 'gleiche Größe: kein neues Ziel');
  assert.equal(targets.at(-1), null, 'Leinwand als Ziel');
  const u = d.mixMat.uniforms;
  assert.equal(u.tSrc.value, src);
  assert.equal(u.tDepth.value, depth);
  assert.equal(u.tBlur.value, rt.texture);
  assert.ok(Math.abs(u.uRadius.value - D.radius * 2 * 0.5) < 1e-12, 'Halbmesser in Gerätepixeln mal Zoom-Stärke');
  assert.ok(Math.abs(u.uTan.value - 1) < 1e-12);
  assert.equal(d.blurMat.uniforms.uTaps.value, D.taps);
  d.draw(gl, src, depth, 200, 100, view, { ...D, taps: 999 }, null);
  assert.equal(d.blurMat.uniforms.uTaps.value, MAX_TAPS, 'Proben begrenzt');
  assert.equal(d.rt.width, Math.round(200 * D.scale), 'Größenänderung passt das Ziel an');
  d.dispose();
});

test('Dof3D: Shader enthalten Schleife mit fester Obergrenze und beide Durchläufe lesen die Tiefe', () => {
  const d = new Dof3D();
  assert.match(d.blurMat.fragmentShader, new RegExp(`i < ${MAX_TAPS}`));
  assert.match(d.blurMat.fragmentShader, /smoothstep\(uBand, uBand \+ uReach, abs\(s\)\)/);
  assert.match(d.mixMat.fragmentShader, /tDepth/);
  d.dispose();
});

// Ein Renderer für alle Fälle; setRenderTarget wird je Bild mitgeschrieben
let shared = null;
function frame(detail, opts = {}) {
  if (!shared) {
    const g = new Game({ seed: 3 });
    shared = makeRenderer3D(g, new Camera(g.map.width, g.map.height));
  }
  const r = shared;
  r.noPost = false;
  r.noHdr = r.noBloom = false;
  r.noAa = opts.aa === false;
  r.noDof = opts.dof === false;
  r.gl.extensions = undefined; // 8-Bit-Zwischenbild wie früher; Tilt-Shift hängt nicht an HDR
  r.post3d.dispose();
  r.post3d = new Post3D();
  r.setDetail(detail);
  r.camera.zoom = opts.zoom ?? 1;
  const targets = [];
  r.gl.setRenderTarget = (t) => targets.push(t ? (t.isDst ? 'dst' : t.width + 'x' + t.height) : 'canvas');
  r.render();
  return { r, targets };
}

test('Tilt-Shift im Bild: Hoch mit aa = Zusammensetzen, Faltung, Tilt-Shift, Kantenglättung; Mittel und Niedrig ohne', () => {
  const hi = frame('high');
  assert.ok(hi.r.dofOn);
  const p = hi.r.post3d;
  assert.ok(p.ldr && p.ldr2, 'zwei 8-Bit-Zwischenbilder (Tilt-Shift schreibt, Kantenglättung liest)');
  assert.equal(p.dof.rt.width, Math.round(p.ldr.width * D.scale));
  // letzte Ziele: ldr (zusammensetzen), Faltung, ldr2, Leinwand
  assert.deepEqual(hi.targets.slice(-4), [`${p.ldr.width}x${p.ldr.height}`, `${p.dof.rt.width}x${p.dof.rt.height}`, `${p.ldr2.width}x${p.ldr2.height}`, 'canvas']);

  const noAa = frame('high', { aa: false });
  assert.equal(noAa.r.post3d.ldr2, null, 'ohne Kantenglättung direkt auf die Leinwand');
  assert.equal(noAa.targets.at(-1), 'canvas');
  assert.ok(noAa.r.post3d.dof.rt, 'Faltung läuft trotzdem');

  const off = frame('high', { dof: false, aa: false });
  assert.equal(off.r.dofOn, false);
  assert.equal(off.r.post3d.ldr, null, '?dof=0 und ?aa=0: Zusammensetzen direkt auf die Leinwand wie früher');
  assert.equal(off.r.post3d.dof.rt, null);

  const mid = frame('mid');
  assert.equal(mid.r.dofOn, false, 'Mittel: Stufe ohne dof');
  assert.equal(mid.r.post3d.dof.rt, null);
  assert.equal(mid.r.post3d.ldr2, null);
  const low = frame('low');
  assert.equal(low.r.postOn, false);
  assert.deepEqual(low.targets, [], 'Niedrig: keine Nachbearbeitung');
});

test('Tilt-Shift: nah herangezoomt (min) kaum, bei Zoom über dem Bereich ohne Stärke gar nicht', () => {
  const far = frame('high', { zoom: 0.5 });
  assert.ok(far.r.post3d.dof.rt, 'weit heraus: aktiv');
  const near = frame('high', { zoom: 3 });
  assert.ok(near.r.post3d.dof.rt, 'min > 0: auch nah noch ein wenig');
  assert.ok(Math.abs(near.r.post3d.dof.mixMat.uniforms.uRadius.value / (D.radius * (near.r.post3d.ldr.height / near.r.camera.viewH)) - D.min) < 1e-9);
});

test('Schalter „Tiefenschärfe“: setDof wirkt sofort, Pausenmenü bietet ihn nur mit display.dof an', () => {
  const { r } = frame('high');
  r.setDof(false);
  assert.equal(r.dofOn, false);
  r.setDof(true);
  assert.equal(r.dofOn, true);
  const display = { get: () => false, set() {}, dof: { get: () => true, set() {} } };
  assert.match(pauseHtml(null, null, display, null), /data-dof="1"[\s\S]*data-dof="0"/);
  assert.doesNotMatch(pauseHtml(null, null, { get: () => false, set() {} }, null), /data-dof/);
});
