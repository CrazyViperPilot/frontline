// Höhennebel der Nachbearbeitung (Paket „Bodennebel und Lichtschächte“, render3d/fog3dpost.js, post3d.js; docs/architektur/render3d.md):
// Nebelintegral als JS-Spiegel des Shaders (monoton mit dem Weg, 0 über der Schicht, gleich der numerischen Summe der Dichte),
// Werte und Schalter in BALANCE, Uniforms je Stufe und Lichtstimmung, ?fog=0; Lichtschächte (Shafts3D) nur auf Hoch mit Schattenkarte.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { Camera } from '../js/render/camera.js';
import { Post3D } from '../js/render3d/post3d.js';
import { fogDepth, fogDensity, fogLayer, fogAmount, FOG_GLSL, Shafts3D, MAX_STEPS } from '../js/render3d/fog3dpost.js';
import { makeRenderer3D } from '../tools/node3d.mjs';

const F = BALANCE.post3d.fog;
const K = 0.05;

/** Numerisches Integral der Dichte entlang der Strecke (Mittelpunktregel). */
function numeric(h0, h1, len, k, n = 20000) {
  let s = 0;
  for (let i = 0; i < n; i++) s += fogDensity(h0 + ((h1 - h0) * (i + 0.5)) / n, k, F);
  return (s * len) / n;
}

test('Höhennebel: Werte und Schalter vorhanden, Niedrig ohne, Mittel und Hoch mit', () => {
  assert.ok(F.thick > 0 && F.scale > 0, 'Schicht');
  for (const m of ['morning', 'day', 'evening', 'night']) {
    const v = F.mood[m];
    assert.ok(v.k >= 0 && v.max >= 0 && v.max <= 1 && v.color.length === 3, m);
  }
  assert.ok(F.mood.morning.k > F.mood.evening.k && F.mood.evening.k > F.mood.day.k, 'morgens deutlich, mittags kaum');
  const ev = F.mood.evening.color;
  assert.ok(ev[0] > ev[2], 'abends warm');
  const ni = F.mood.night.color;
  assert.ok(ni[2] > ni[0], 'nachts bläulich');
  const { low, mid, high } = BALANCE.detail3d.levels;
  assert.equal(low.fog, false);
  assert.equal(mid.fog, true);
  assert.equal(high.fog, true);
});

test('Nebelintegral: 0 über der Schicht, monoton mit dem Weg, gleich der Summe der Dichte', () => {
  const { base, top } = fogLayer(F);
  assert.equal(fogDepth(top + 5, top + 200, 500, K, F), 0, 'ganz über der Decke');
  assert.equal(fogDensity(top, K, F), 0, 'Dichte an der Decke null');
  assert.ok(Math.abs(fogDensity(top - 1e-6, K, F)) < 1e-6, 'stetig an der Decke');
  assert.equal(fogDepth(base, base + 10, 0, K, F), 0, 'ohne Weg kein Nebel');
  // Strahl von hoch oben bis zum Boden: länger (tiefer) = mehr Nebel
  let prev = 0;
  for (let i = 1; i <= 60; i++) {
    const h1 = top + 100 - (i * (top + 100 - base)) / 60;
    const len = 2 * (top + 100 - h1); // Blick unter 30°: Weg = 2 · Höhenunterschied
    const d = fogDepth(top + 100, h1, len, K, F);
    assert.ok(d >= prev - 1e-12, `fällt bei ${h1}`);
    prev = d;
  }
  assert.ok(prev > 0);
  // waagrechter Weg: proportional zur Länge, unten dichter als oben
  assert.ok(Math.abs(fogDepth(base + 10, base + 10, 200, K, F) - 2 * fogDepth(base + 10, base + 10, 100, K, F)) < 1e-9);
  assert.ok(fogDepth(base + 5, base + 5, 100, K, F) > fogDepth(base + 50, base + 50, 100, K, F));
  // analytisch = numerisch, auch über die Decke hinaus und in beide Richtungen
  for (const [h0, h1, len] of [[top + 80, base + 20, 300], [base + 30, top + 40, 200], [base, base + 60, 90], [base + 40, base + 41, 50]]) {
    const a = fogDepth(h0, h1, len, K, F);
    const n = numeric(h0, h1, len, K);
    assert.ok(Math.abs(a - n) < 1e-4 * Math.max(1, n), `${h0}→${h1}: ${a} ≠ ${n}`);
  }
  // Deckkraft: 0 ohne Nebel, wächst, höchstens max
  assert.equal(fogAmount(0, 0.7), 0);
  assert.ok(fogAmount(1, 0.7) < fogAmount(2, 0.7) && fogAmount(50, 0.7) <= 0.7);
});

test('Nebelintegral: Senken und Wasser nebliger als Hügel (Morgen, Blick unter 30°)', () => {
  const k = F.mood.morning.k;
  const { base } = fogLayer(F);
  const at = (h) => fogAmount(fogDepth(h + 400, h, 800, k, F), F.mood.morning.max);
  assert.ok(at(base) > at(20) && at(20) > at(60), 'Wasser > Senke > Mittelhöhe');
  assert.equal(at(base + F.thick + 1), 0, 'Hügel über der Schicht klar');
  assert.ok(at(20) > 0.2, `Morgen deutlich: ${at(20)}`);
});

let shared = null;
function frame(detail, opts = {}) {
  if (!shared) {
    const g = new Game({ seed: 3 });
    shared = makeRenderer3D(g, new Camera(g.map.width, g.map.height));
  }
  const r = shared;
  r.noPost = false;
  r.noFog = opts.fog === false;
  r.gl.extensions = undefined;
  r.post3d.dispose();
  r.post3d = new Post3D();
  r.setDetail(detail);
  r.mood = opts.mood === undefined ? 'morning' : opts.mood;
  if (opts.mood !== null) r.render();
  return r;
}

test('Höhennebel im Bild: Hoch und Mittel setzen Dichte und Schicht, ?fog=0 und Niedrig nicht', () => {
  const hi = frame('high');
  const u = hi.post3d.mat.uniforms;
  if (hi.outlineDrawn) {
    assert.equal(u.uFog.value, F.mood.morning.k);
    assert.equal(u.uFogMax.value, F.mood.morning.max);
    const { base, top } = fogLayer(F);
    assert.equal(u.uFogBase.value, base);
    assert.equal(u.uFogTop.value, top);
    assert.ok(u.uInvVP.value.determinant() !== 0, 'inverse Projektion gesetzt');
    const day = frame('high', { mood: 'day' });
    assert.equal(day.post3d.mat.uniforms.uFog.value, F.mood.day.k);
    const mid = frame('mid');
    assert.equal(mid.post3d.mat.uniforms.uFog.value, F.mood.morning.k);
  }
  const off = frame('high', { fog: false });
  assert.equal(off.fogOn, false);
  assert.equal(off.post3d.mat.uniforms.uFog.value, 0, '?fog=0');
  const low = frame('low');
  assert.equal(low.fogOn, false);
  assert.equal(low.postOn, false);
});

test('Shader: Nebel vor Bloom und Tonkurve, mit dem Dunst in einer Mischung', () => {
  const fs = new Post3D().mat.fragmentShader;
  assert.ok(fs.includes(FOG_GLSL.trim().split('\n')[0]));
  const iFog = fs.indexOf('fogDepth(fogHeight(p0)');
  const iBloom = fs.indexOf('texture2D(tBloom');
  const iTone = fs.indexOf('c = toneMap(c)');
  assert.ok(iFog > 0 && iFog < iBloom && iBloom < iTone);
  assert.ok(fs.includes('(1.0 - aH) * (1.0 - aF)'), 'eine gemeinsame Deckkraft');
  // tiefes Wasser steht nicht im Tiefenbild (Tiefe 1): Strahl endet am Wasserspiegel, in beiden Durchläufen
  assert.ok(fs.includes('fogEnd(vUv, raw, p0, p1)') && new Shafts3D().mat.fragmentShader.includes('fogEnd(vUv, raw, p0, p1)'));
});

test('Lichtschächte: Werte vorhanden, nur Stufe Hoch, höchstens MAX_STEPS Schritte', () => {
  const S = F.shafts;
  assert.ok(S.k > 0 && S.k <= 1 && S.scale > 0 && S.scale <= 1 && S.sigma > 0);
  assert.ok(S.steps >= 1 && S.steps <= MAX_STEPS);
  const { low, mid, high } = BALANCE.detail3d.levels;
  assert.equal(low.shafts, false);
  assert.equal(mid.shafts, false);
  assert.equal(high.shafts, true);
});

function shaftFrame(detail, { sun = true, fog = true, mood = 'morning', compare = true } = {}) {
  const r = frame(detail, { fog, mood: null });
  r.sun.setLevel(sun ? 'high' : 'off');
  const dt = new THREE.DepthTexture(8, 8);
  dt.compareFunction = compare ? THREE.LessEqualCompare : null;
  r.sun.light.shadow.map = sun ? { depthTexture: dt } : null;
  r.mood = mood;
  const targets = [];
  const set = r.gl.setRenderTarget;
  r.gl.setRenderTarget = (t) => {
    targets.push(t ? t.width + 'x' + t.height : 'canvas');
    return set.call(r.gl, t);
  };
  r.render();
  r.gl.setRenderTarget = set;
  return { r, targets };
}

test('Lichtschächte im Bild: Hoch mit Schattenkarte zeichnet halbe Auflösung vor dem Zusammensetzen, sonst nicht', () => {
  const hi = shaftFrame('high');
  if (!hi.r.outlineDrawn) return; // ohne Tiefenbild kein Nebel
  const p = hi.r.post3d;
  const rt = p.shafts.rt;
  assert.ok(rt, 'Durchlauf gezeichnet');
  assert.equal(rt.width, Math.round(p.rt.width * F.shafts.scale));
  const u = p.mat.uniforms;
  assert.equal(u.uShaft.value, F.shafts.k);
  assert.equal(u.tShaft.value, rt.texture);
  assert.deepEqual([u.uShaftSize.value.x, u.uShaftSize.value.y], [rt.width, rt.height]);
  const iShaft = hi.targets.lastIndexOf(`${rt.width}x${rt.height}`);
  const iCompose = hi.targets.lastIndexOf(`${p.ldr.width}x${p.ldr.height}`);
  assert.ok(iShaft >= 0 && iShaft < iCompose, `Reihenfolge ${hi.targets}`);
  assert.equal(p.shafts.mat, p.shafts.mats[0], 'Vergleichstextur (compareFunction gesetzt) → sampler2DShadow');
  const raw = shaftFrame('high', { compare: false }).r.post3d.shafts;
  assert.ok(raw.rt && raw.mat === raw.mats[1], 'rohe Tiefe (BasicShadowMap, PCSS auf Hoch) → eigener Vergleich');
  const su = p.shafts.mat.uniforms;
  assert.equal(su.uSteps.value, F.shafts.steps);
  assert.equal(su.uBias.value, BALANCE.shadows3d.bias);

  for (const [name, f] of [
    ['Mittel', shaftFrame('mid')],
    ['ohne Sonnenschatten', shaftFrame('high', { sun: false })],
    ['?fog=0', shaftFrame('high', { fog: false })],
    ['mittags ohne Nebel', withDayK0()],
  ]) {
    assert.equal(f.r.post3d.mat.uniforms.uShaft.value, 0, name);
    assert.equal(f.r.post3d.shafts.rt, null, name);
  }
});

/** Lichtstimmung ohne Nebel (k = 0): kein Lichtschacht-Durchlauf. */
function withDayK0() {
  const k = F.mood.day.k;
  F.mood.day.k = 0;
  try {
    return shaftFrame('high', { mood: 'day' });
  } finally {
    F.mood.day.k = k;
  }
}

test('Lichtschächte: Shader mit fester Schleifengrenze, Vergleich gegen die Schattenkarte, kantenbewahrendes Hochskalieren', () => {
  const s = new Shafts3D();
  const [cmp, raw] = s.mats.map((m) => m.fragmentShader);
  assert.ok(cmp.includes('uniform sampler2DShadow tShadow'), 'PCFShadowMap: Vergleichstextur');
  assert.ok(raw.includes('uniform sampler2D tShadow') && raw.includes('texture(tShadow, q.xy).r'), 'BasicShadowMap (PCSS): rohe Tiefe');
  for (const fs of [cmp, raw]) assert.ok(fs.includes(`i < ${MAX_STEPS}`) && fs.includes('if (i >= uSteps) break'));
  s.dispose();
  const post = new Post3D().mat.fragmentShader;
  assert.ok(post.includes('shaftVis(z)') && post.includes('exp(-abs(linDepth(uv) - z) / uShaftSigma)'));
});
