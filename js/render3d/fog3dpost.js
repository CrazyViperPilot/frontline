// Höhennebel und Lichtschächte der Nachbearbeitung (Paket „Bodennebel und Lichtschächte“, docs/architektur/render3d.md, „HDR-Bildkette“).
// Höhennebel: post3d.js rekonstruiert je Pixel den Weltpunkt aus dem Tiefenbild und integriert entlang des Blickstrahls (Bildebene → Punkt)
// analytisch ein Höhenprofil: dicht am Boden der Schicht (Wasserspiegel RELIEF.water + base), nach oben exponentiell dünner, ab top = base +
// thick null. Darum liegt er in Senken, Tälern und über Wasser, Hügelkuppen ragen heraus. Er wird mit dem Luftdunst zu einer Mischung
// zusammengeführt (Deckkraft 1 − (1 − Dunst)(1 − Nebel), Farbe nach Anteilen), nicht doppelt gemischt. Werte: BALANCE.post3d.fog.
import * as THREE from '../vendor/three/three.module.min.js';
import { RELIEF } from '../game/relief.js';
import { HEIGHT_SCALE } from './camera3d.js';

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
uniform float uFogBase, uFogTop, uFogH, uFogFloor;
vec3 worldAt(vec2 uv, float raw) {
  vec4 p = uInvVP * vec4(uv * 2.0 - 1.0, raw * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
float fogHeight(vec3 p) { return p.y / ${glf(HEIGHT_SCALE)}; }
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
    uFogBase: { value: 0 }, uFogTop: { value: 1 }, uFogH: { value: 1 }, uFogFloor: { value: 0 },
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
}

