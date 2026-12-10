// Leuchtschein um sehr helle Bildteile (Bloom) für die HDR-Bildkette (Paket „Grafik HDR – Bloom“; Vorgabe docs/architektur/render3d.md,
// Abschnitt „HDR-Bildkette“). Werte: BALANCE.post3d.bloom.
// Verfahren: Hellanteil ab threshold mit weichem Knie (knee) → erste Verkleinerung mit Karis-Mittel (einzelne sehr helle Pixel flimmern
// nicht) → Kette aus `levels` Stufen (Größe der ersten: scale · Bild, jede weitere halb so groß), 13-Tap-Verkleinerung → beim Vergrößern
// 3×3-Zelt, Stufe für Stufe mit der nächstkleineren gemischt. radius = Breite: Die gröbere Stufe zählt mit r / (1 + r), die feinere
// mit 1 / (1 + r); die Gewichte der Stufen ergeben zusammen 1, k (post3d.js) hängt so nicht von der Stufenzahl ab.
import * as THREE from '../vendor/three/three.module.min.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Verkleinerung mit 13 Abtastungen (Jimenez, „Next Generation Post Processing in Call of Duty: Advanced Warfare“): eine Mitte und vier
// überlappende 2×2-Kästen. uStep = ein Zieltexel in UV. PREFILTER: jede Abtastung zuerst auf den Hellanteil, die fünf Gruppen dann mit
// Gewicht 1 / (1 + Helligkeit) gemittelt (Karis).
const FRAG_DOWN = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uStep;
uniform float uThreshold;
uniform float uKnee;
varying vec2 vUv;
vec3 tap(vec2 o) {
  vec3 c = texture2D(tSrc, vUv + o * uStep).rgb;
  #ifdef PREFILTER
  float br = max(c.r, max(c.g, c.b));
  float x = max(br - uThreshold, 0.0);
  c *= x * x / (x + uKnee + 1e-5) / max(br, 1e-4); // weiches Knie: ab threshold sanft, weit darüber linear
  #endif
  return c;
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  vec3 a = tap(vec2(-1.0, 1.0)),  b = tap(vec2(0.0, 1.0)),  c = tap(vec2(1.0, 1.0));
  vec3 d = tap(vec2(-1.0, 0.0)),  e = tap(vec2(0.0, 0.0)),  f = tap(vec2(1.0, 0.0));
  vec3 g = tap(vec2(-1.0, -1.0)), h = tap(vec2(0.0, -1.0)), i = tap(vec2(1.0, -1.0));
  vec3 j = tap(vec2(-0.5, 0.5)),  k = tap(vec2(0.5, 0.5));
  vec3 l = tap(vec2(-0.5, -0.5)), m = tap(vec2(0.5, -0.5));
  #ifdef PREFILTER
  vec3 g0 = (j + k + l + m) * 0.25;
  vec3 g1 = (a + b + d + e) * 0.25;
  vec3 g2 = (b + c + e + f) * 0.25;
  vec3 g3 = (d + e + g + h) * 0.25;
  vec3 g4 = (e + f + h + i) * 0.25;
  float w0 = 0.5 / (1.0 + luma(g0));
  float w1 = 0.125 / (1.0 + luma(g1));
  float w2 = 0.125 / (1.0 + luma(g2));
  float w3 = 0.125 / (1.0 + luma(g3));
  float w4 = 0.125 / (1.0 + luma(g4));
  vec3 col = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  #else
  vec3 col = (j + k + l + m) * 0.125 + (a + b + d + e) * 0.03125 + (b + c + e + f) * 0.03125 + (d + e + g + h) * 0.03125 + (e + f + h + i) * 0.03125;
  #endif
  gl_FragColor = vec4(col, 1.0);
}
`;

// Vergrößerung: 3×3-Zelt (1 2 1 / 2 4 2 / 1 2 1) auf der kleineren Stufe tLow (uStep = ein Texel von tLow), gemischt mit der Stufe tHigh
// in der Größe des Ziels: mix(tHigh, Zelt, uMix).
const FRAG_UP = /* glsl */ `
precision highp float;
uniform sampler2D tLow;
uniform sampler2D tHigh;
uniform vec2 uStep;
uniform float uMix;
varying vec2 vUv;
vec3 tap(float x, float y) { return texture2D(tLow, vUv + vec2(x, y) * uStep).rgb; }
void main() {
  vec3 t = tap(0.0, 0.0) * 4.0
    + (tap(-1.0, 0.0) + tap(1.0, 0.0) + tap(0.0, -1.0) + tap(0.0, 1.0)) * 2.0
    + tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0);
  gl_FragColor = vec4(mix(texture2D(tHigh, vUv).rgb, t * 0.0625, uMix), 1.0);
}
`;

/**
 * Größen der Verkleinerungskette: erste Stufe scale · Bild, jede weitere halb so groß (nicht unter 1 Pixel); die Kette endet nach
 * `levels` Stufen oder sobald eine Stufe höchstens 2 Pixel misst (kleinere Stufen bringen nichts).
 * @returns {{ w: number, h: number }[]}
 */
export function bloomSizes(w, h, levels, scale) {
  const out = [];
  let lw = Math.max(1, Math.round(w * scale));
  let lh = Math.max(1, Math.round(h * scale));
  const n = Math.max(1, Math.floor(levels));
  for (let i = 0; i < n; i++) {
    out.push({ w: lw, h: lh });
    if (Math.max(lw, lh) <= 2) break;
    lw = Math.max(1, lw >> 1);
    lh = Math.max(1, lh >> 1);
  }
  return out;
}

/** Bloom aus dem HDR-Zwischenbild. */
export class Bloom3D {
  constructor() {
    this.down = []; // Verkleinerungskette (Stufe 0 = Hellanteil)
    this.up = []; // Vergrößerungskette, Stufe i mischt down[i] mit up[i + 1] (die letzte Stufe hat keine eigene: down[n − 1])
    this._key = '';
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = (frag, defines, uniforms) => new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: frag, defines, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    });
    this.matPre = mat(FRAG_DOWN, { PREFILTER: 1 }, {
      tSrc: { value: null }, uStep: { value: new THREE.Vector2() }, uThreshold: { value: 1 }, uKnee: { value: 0.5 },
    });
    this.matDown = mat(FRAG_DOWN, {}, { tSrc: { value: null }, uStep: { value: new THREE.Vector2() }, uThreshold: { value: 1 }, uKnee: { value: 0.5 } });
    this.matUp = mat(FRAG_UP, {}, { tLow: { value: null }, tHigh: { value: null }, uStep: { value: new THREE.Vector2() }, uMix: { value: 0.5 } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.matPre);
    this.scene.add(this.quad);
  }

  _target(w, h) {
    return new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
  }

  /** Ziele nur bei geänderter Bild- oder Kettengröße neu anlegen. */
  _ensure(w, h, cfg) {
    const sizes = bloomSizes(w, h, cfg.levels, cfg.scale);
    const key = sizes.map((s) => `${s.w}x${s.h}`).join(',');
    if (key === this._key) return;
    this._free();
    this.down = sizes.map((s) => this._target(s.w, s.h));
    this.up = sizes.slice(0, -1).map((s) => this._target(s.w, s.h));
    this._key = key;
  }

  _free() {
    for (const t of this.down) t.dispose();
    for (const t of this.up) t.dispose();
    this.down = [];
    this.up = [];
    this._key = '';
  }

  _pass(gl, mat, target) {
    this.quad.material = mat;
    gl.setRenderTarget(target);
    gl.render(this.scene, this.cam);
  }

  /**
   * gl: THREE.WebGLRenderer; srcTexture: HDR-Zwischenbild (HalfFloat, Werte über 1 möglich); w, h: Größe in Gerätepixeln;
   * cfg: BALANCE.post3d.bloom ({ k, threshold, knee, radius, levels, scale }). Ergebnis: Textur, die post3d.js mit cfg.k gewichtet addiert
   * (Größe der ersten Stufe, wird bilinear auf das Bild gezogen), oder null (kein Bloom: k = 0 oder keine Quelle).
   * Darf das Ziel (setRenderTarget) ändern; Post3D.end setzt es danach selbst.
   */
  render(gl, srcTexture, w, h, cfg) {
    if (!srcTexture || !(cfg.k > 0)) return null;
    this._ensure(w, h, cfg);
    const { down, up } = this;
    const n = down.length;
    const ac = gl.autoClear;
    gl.autoClear = false; // jeder Durchlauf überschreibt sein ganzes Ziel

    // 1. Hellanteil und erste Verkleinerung (Karis-Mittel)
    const pre = this.matPre.uniforms;
    pre.tSrc.value = srcTexture;
    pre.uStep.value.set(1 / down[0].width, 1 / down[0].height);
    pre.uThreshold.value = cfg.threshold;
    pre.uKnee.value = cfg.knee;
    this._pass(gl, this.matPre, down[0]);

    // 2. Verkleinern
    const dn = this.matDown.uniforms;
    for (let i = 1; i < n; i++) {
      dn.tSrc.value = down[i - 1].texture;
      dn.uStep.value.set(1 / down[i].width, 1 / down[i].height);
      this._pass(gl, this.matDown, down[i]);
    }

    // 3. Vergrößern und aufaddieren, von der gröbsten Stufe nach oben
    const r = Math.max(0, cfg.radius);
    const mix = r / (1 + r);
    const upm = this.matUp.uniforms;
    upm.uMix.value = mix;
    let low = down[n - 1];
    for (let i = n - 2; i >= 0; i--) {
      upm.tLow.value = low.texture;
      upm.tHigh.value = down[i].texture;
      upm.uStep.value.set(1 / low.width, 1 / low.height);
      this._pass(gl, this.matUp, up[i]);
      low = up[i];
    }
    gl.autoClear = ac;
    return low.texture;
  }

  dispose() {
    this._free();
    this.matPre.dispose();
    this.matDown.dispose();
    this.matUp.dispose();
    this.quad.geometry.dispose();
  }
}
