// Höhennebel und Lichtschächte der Nachbearbeitung (Paket „Bodennebel und Lichtschächte“, docs/architektur/render3d.md, „HDR-Bildkette“).
// Höhennebel: post3d.js rekonstruiert je Pixel den Weltpunkt aus dem Tiefenbild und integriert entlang des Blickstrahls (Bildebene → Punkt)
// analytisch ein Höhenprofil: dicht am Boden der Schicht (Wasserspiegel RELIEF.water + base), nach oben exponentiell dünner, ab top = base +
// thick null. Darum liegt er in Senken, Tälern und über Wasser, Hügelkuppen ragen heraus. Er wird mit dem Luftdunst zu einer Mischung
// zusammengeführt (Deckkraft 1 − (1 − Dunst)(1 − Nebel), Farbe nach Anteilen), nicht doppelt gemischt. Werte: BALANCE.post3d.fog.
// Lichtschächte (nur Stufe shafts): eigener Durchlauf in halber Auflösung (Shafts3D) tastet den Strahl innerhalb der Schicht in `steps`
// Schritten (Versatz je Pixel) gegen die Schattenkarte der Sonne (sun3d.js) ab: Anteil des Nebels im Licht, nach Dichte gewichtet. post3d.js
// dunkelt damit die Nebelfarbe ab (Schatten von Bäumen und Häusern im Nebel) und skaliert kantenbewahrend hoch (Tiefenvergleich, shaftGlsl).
import * as THREE from '../vendor/three/three.module.min.js';
import { RELIEF } from '../game/relief.js';
import { HEIGHT_SCALE } from './camera3d.js';

/** Höchstzahl der Schritte eines Lichtschacht-Strahls (Schleifengrenze im Shader). */
export const MAX_STEPS = 16;

/** Unter- und Obergrenze der Schicht in Welt-px (Höhe): Boden = Wasserspiegel + base, Decke = Boden + thick. */
export function fogLayer(cfg) {
  const base = RELIEF.water + cfg.base;
  return { base, top: base + cfg.thick };
}

/**
 * Dichte des Höhenprofils in Höhe h (Welt-px) je Welt-px Weg, Faktor k der Lichtstimmung: k · (e^(−(h − base)/scale) − e^(−thick/scale))
 * unter der Decke, darüber 0 (an der Decke stetig null). Unter dem Boden der Schicht wie am Boden.
 */
export function fogDensity(h, k, cfg) {
  const { base, top } = fogLayer(cfg);
  if (h >= top) return 0;
  const y = Math.max(h, base) - base;
  return k * (Math.exp(-y / cfg.scale) - Math.exp(-cfg.thick / cfg.scale));
}

/**
 * Optische Tiefe des Höhennebels entlang einer geraden Strecke der Länge len (Welt-px) von Höhe h0 nach h1 (Welt-px): analytisches Integral
 * von fogDensity über die Strecke (Höhe linear im Weg). 0, wenn beide Enden über der Decke liegen; wächst monoton mit dem Weg.
 * Höhen unter dem Boden der Schicht zählen als Boden (Wasser liegt darauf). Gleiche Rechnung wie fogDepth im Shader (FOG_GLSL).
 */
export function fogDepth(h0, h1, len, k, cfg) {
  const { base, top } = fogLayer(cfg);
  h0 = Math.max(h0, base);
  h1 = Math.max(h1, base);
  if ((h0 >= top && h1 >= top) || len <= 0 || k <= 0) return 0;
  const dh = h1 - h0;
  // auf den Teil unter der Decke kürzen (Höhe ist linear im Weg, also höchstens ein Teilstück)
  let ta = 0;
  let tb = 1;
  if (h0 > top) ta = (top - h0) / dh;
  if (h1 > top) tb = (top - h0) / dh;
  const ha = h0 + dh * ta;
  const hb = h0 + dh * tb;
  const l = len * (tb - ta);
  const H = cfg.scale;
  const ea = Math.exp(-(ha - base) / H);
  const eb = Math.exp(-(hb - base) / H);
  const d = hb - ha;
  const mean = Math.abs(d) < 1e-3 ? 0.5 * (ea + eb) : (H * (ea - eb)) / d; // Mittel von e^(−y/H) über das Teilstück
  return Math.max(0, k * l * (mean - Math.exp(-cfg.thick / H)));
}

/** Deckkraft des Nebels aus der optischen Tiefe tau: max · (1 − e^(−tau)). */
export function fogAmount(tau, max) {
  return max * (1 - Math.exp(-tau));
}

const glf = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/**
 * GLSL: Uniforms der Schicht und Funktionen fogDensity(h) (ohne k), fogDepth(h0, h1, len) (ohne k) und worldAt(uv, rawDepth) (Weltpunkt im
 * three-Raum aus Tiefe, über uInvVP = Weltmatrix der Kamera · inverse Projektion). Höhe im Spiel = three-y / HEIGHT_SCALE.
 */
export const FOG_GLSL = /* glsl */ `
uniform mat4 uInvVP;
uniform float uFogBase, uFogTop, uFogH, uFogFloor, uFogWater;
vec3 worldAt(vec2 uv, float raw) {
  vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, raw * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
float fogHeight(vec3 p) { return p.y / ${glf(HEIGHT_SCALE)}; }
// Ende des Blickstrahls: Punkt aus der Tiefe; ohne Tiefe (1: tiefes Wasser steht nicht im Tiefenbild, darunter fehlt der Boden) der
// Schnitt mit dem Wasserspiegel uFogWater. false: Strahl trifft nichts (Himmel), kein Nebel.
bool fogEnd(vec2 uv, float raw, vec3 p0, out vec3 p1) {
  if (raw < 0.99999) {
    p1 = worldAt(uv, raw);
    return true;
  }
  vec3 pf = worldAt(uv, 1.0);
  float h0 = fogHeight(p0);
  float hf = fogHeight(pf);
  if (!(h0 > uFogWater && hf < uFogWater)) return false;
  p1 = mix(p0, pf, (h0 - uFogWater) / (h0 - hf));
  return true;
}
float fogDensity(float h) {
  if (h >= uFogTop) return 0.0;
  return exp(-(max(h, uFogBase) - uFogBase) / uFogH) - uFogFloor;
}
float fogDepth(float h0, float h1, float len) {
  h0 = max(h0, uFogBase);
  h1 = max(h1, uFogBase);
  if (h0 >= uFogTop && h1 >= uFogTop) return 0.0;
  float dh = h1 - h0;
  float ta = h0 > uFogTop ? (uFogTop - h0) / dh : 0.0;
  float tb = h1 > uFogTop ? (uFogTop - h0) / dh : 1.0;
  float ha = h0 + dh * ta;
  float hb = h0 + dh * tb;
  float ea = exp(-(ha - uFogBase) / uFogH);
  float eb = exp(-(hb - uFogBase) / uFogH);
  float d = hb - ha;
  float mean = abs(d) < 1e-3 ? 0.5 * (ea + eb) : uFogH * (ea - eb) / d;
  return max(0.0, len * (tb - ta) * (mean - uFogFloor));
}
`;

/** Uniforms für FOG_GLSL (in ein ShaderMaterial einmischen). */
export function fogUniforms() {
  return {
    uInvVP: { value: new THREE.Matrix4() },
    uFogBase: { value: 0 }, uFogTop: { value: 1 }, uFogH: { value: 1 }, uFogFloor: { value: 0 }, uFogWater: { value: 0 },
  };
}

/** Uniforms von FOG_GLSL für dieses Bild: Schicht aus cfg, Kamera cam3 (Matrizen müssen aktuell sein). */
export function setFogUniforms(u, cfg, cam3) {
  const { base, top } = fogLayer(cfg);
  u.uInvVP.value.multiplyMatrices(cam3.matrixWorld, cam3.projectionMatrixInverse);
  u.uFogBase.value = base;
  u.uFogTop.value = top;
  u.uFogH.value = cfg.scale;
  u.uFogFloor.value = Math.exp(-cfg.thick / cfg.scale);
  u.uFogWater.value = RELIEF.water;
}

/**
 * GLSL für post3d.js: shaftVis(z) liest den Lichtschacht-Durchlauf (tShaft, Größe uShaftSize) an den vier nächsten Texeln und mischt sie
 * bilinear, gewichtet nach Tiefenähnlichkeit (e^(−|Δz| / uShaftSigma), Welt-px): Kanten von Häusern und Bäumen bleiben scharf.
 * Braucht linDepth(uv) und vUv des Zusammensetzens.
 */
export const SHAFT_UP_GLSL = /* glsl */ `
uniform sampler2D tShaft;
uniform vec2 uShaftSize;
uniform float uShaftSigma;
float shaftVis(float z) {
  vec2 hp = vUv * uShaftSize - 0.5;
  vec2 b = floor(hp);
  vec2 f = hp - b;
  float sum = 0.0;
  float wsum = 0.0;
  for (int j = 0; j < 2; j++) {
    for (int i = 0; i < 2; i++) {
      vec2 uv = (b + vec2(float(i), float(j)) + 0.5) / uShaftSize;
      float wb = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y);
      float w = wb * (exp(-abs(linDepth(uv) - z) / uShaftSigma) + 1e-4);
      sum += w * texture2D(tShaft, uv).r;
      wsum += w;
    }
  }
  return wsum > 0.0 ? sum / wsum : 1.0;
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// Lichtschächte: Anteil des Nebels im Sonnenlicht entlang des Strahls (1 = ganz im Licht), nach Nebeldichte gewichtet. compare: Schattenkarte
// mit Vergleichsmodus (PCFShadowMap, sampler2DShadow); sonst rohe Tiefe (BasicShadowMap der Stufe high mit PCSS, sun3d.js), selbst verglichen.
const shaftFrag = (compare) => /* glsl */ `
precision highp float;
precision highp sampler2DShadow;
uniform sampler2D tDepth;
uniform ${compare ? 'sampler2DShadow' : 'sampler2D'} tShadow;
uniform mat4 uShadowM;   // Weltpunkt → Schattenkarte (light.shadow.matrix)
uniform float uBias;     // Versatz gegen Schattenakne (wie BALANCE.shadows3d.bias)
uniform int uSteps;
varying vec2 vUv;
${FOG_GLSL}
float lit(vec3 p) {
  vec4 s = uShadowM * vec4(p, 1.0);
  vec3 q = s.xyz / s.w;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0; // außerhalb der Karte: im Licht
  ${compare ? 'return texture(tShadow, vec3(q.xy, q.z + uBias));' : 'return q.z + uBias <= texture(tShadow, q.xy).r ? 1.0 : 0.0;'}
}
void main() {
  float raw = texture2D(tDepth, vUv).x;
  vec3 p0 = worldAt(vUv, 0.0);
  vec3 p1;
  if (!fogEnd(vUv, raw, p0, p1)) { gl_FragColor = vec4(1.0); return; }
  float h0 = fogHeight(p0);
  float h1 = fogHeight(p1);
  if (h1 >= uFogTop) { gl_FragColor = vec4(1.0); return; }
  float ta = h0 > uFogTop ? (uFogTop - h0) / (h1 - h0) : 0.0;
  // fester Versatz je Pixel (kein Flimmern), verteilt die Schritte über Nachbarpixel; das Hochskalieren mittelt
  float off = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sum = 0.0;
  float wsum = 0.0;
  for (int i = 0; i < ${MAX_STEPS}; i++) {
    if (i >= uSteps) break;
    float t = mix(ta, 1.0, (float(i) + off) / float(uSteps));
    vec3 p = mix(p0, p1, t);
    float w = max(0.0, fogDensity(fogHeight(p)));
    sum += w * lit(p);
    wsum += w;
  }
  gl_FragColor = vec4(vec3(wsum > 1e-6 ? sum / wsum : 1.0), 1.0);
}
`;

/** Durchlauf „Lichtschächte“ in eigener (halber) Auflösung; Ergebnis liest post3d.js (Rot = Anteil im Licht). */
export class Shafts3D {
  constructor() {
    this.rt = null;
    // je Art der Schattenkarte ein Programm (Vergleichstextur bzw. rohe Tiefe); mat = zuletzt benutztes
    this.mats = [true, false].map((compare) => new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: shaftFrag(compare),
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDepth: { value: null }, tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uBias: { value: 0 },
        uSteps: { value: 10 }, ...fogUniforms(),
      },
    }));
    this.mat = this.mats[0];
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /**
   * Zeichnet den Anteil im Licht in this.rt (Größe w · scale × h · scale) und gibt dessen Textur zurück; null ohne Schattenkarte
   * (Sonne aus oder Karte noch nicht gezeichnet). depth: Tiefenbild wie in post3d.js; cam3: three-Kamera; light: DirectionalLight der Sonne;
   * fogCfg = BALANCE.post3d.fog, cfg = fogCfg.shafts; bias = Versatz der Schattenkarte. Setzt das Ziel selbst.
   */
  render(gl, depth, w, h, cam3, light, fogCfg, cfg, bias) {
    const map = light?.shadow?.map?.depthTexture;
    if (!map || !depth) return null;
    const sw = Math.max(1, Math.round(w * cfg.scale));
    const sh = Math.max(1, Math.round(h * cfg.scale));
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(sw, sh, { depthBuffer: false, stencilBuffer: false });
    else if (this.rt.width !== sw || this.rt.height !== sh) this.rt.setSize(sw, sh);
    this.mat = this.mats[map.compareFunction != null ? 0 : 1]; // PCFShadowMap vergleicht, BasicShadowMap (PCSS) liefert rohe Tiefe
    this.quad.material = this.mat;
    const u = this.mat.uniforms;
    u.tDepth.value = depth;
    u.tShadow.value = map;
    u.uShadowM.value.copy(light.shadow.matrix);
    u.uBias.value = bias;
    u.uSteps.value = Math.max(1, Math.min(MAX_STEPS, cfg.steps | 0));
    setFogUniforms(u, fogCfg, cam3);
    gl.setRenderTarget(this.rt);
    const ac = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = ac;
    return this.rt.texture;
  }

  dispose() {
    this.rt?.dispose();
    this.rt = null;
    for (const m of this.mats) m.dispose();
  }
}
