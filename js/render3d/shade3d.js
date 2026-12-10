// Licht der Objekte (Paket „Objektlicht“): ein gemeinsamer GLSL-Baustein für Einheiten, Wracks, Props, Natur, Bäume und Gebäude des
// Baukastens. Vorher galt überall k = 0,56 + 0,44 · max(0, n · L): Alles, was von der Sonne wegzeigt, war gleich hell, die Körper wirkten
// flach. Jetzt:
// - Himmelslicht von oben (Halbkugel): Oberseiten heller als Seiten, Unterseiten dunkler; so trennen sich Dach, Wand und Wanne auch im Schatten.
// - Sonne: warmer Ton auf der Sonnenseite, kühler Ton im Eigenschatten (wie draußen: Schatten bekommt das blaue Himmelslicht).
// - Kantenlicht: Flächen, die fast quer zum Blick stehen, werden etwas heller; der Umriss kleiner Einheiten hebt sich vom Boden ab.
// Mittlere Helligkeit wie vorher (Oberseite in der Sonne ≈ 1, Seite im Eigenschatten ≈ 0,5), damit Stimmung, Nacht und Nebel stimmen.
// Achsen: n, L und Blick in Spielachsen (x, y, z oben), wie vN der Shader.
//
// Glanz (Paket „Glanz – Grundlage“, Vertrag: docs/architektur/render3d.md, Abschnitt „Glanz“): Materialklassen aus BALANCE.gloss3d
// (gloss, metal) je Ecke über aGloss (Klassennummer, solids3d.js), Sonnenglanz (energieerhaltendes Blinn-Phong) und Spiegelung des Himmels
// (Verlauf Horizont → Zenit je Lichtstimmung, ohne Textur) mit Fresnel (Schlick). Alles Glänzende ist mit gloss gewichtet: gloss 0 (Klasse
// matte, Detail ohne „gloss“) ergibt exakt das Licht von shade(). Mit HDR darf Glanz über Weiß gehen: glossOut legt den Überschuss im
// Alphakanal ab, glossLift gibt ihn nach der Klemme (post3d.js clamp) zurück; ohne HDR wird bei 1 begrenzt.
import * as THREE from '../vendor/three/three.module.min.js';
import { HEIGHT_SCALE } from './camera3d.js';
import { BALANCE } from '../data/balance.js';

/** Werte des Lichts (nur Bild, keine Spielwerte). */
export const SHADE = {
  ambLow: 0.3, // Himmelslicht auf Unterseiten
  ambHigh: 0.68, // Himmelslicht auf Oberseiten (Seiten: Mittelwert)
  sun: 0.5, // Sonne bei senkrechtem Einfall
  cool: [0.92, 0.96, 1.05], // Farbton im Eigenschatten (kühl)
  warm: [1.06, 1.0, 0.92], // Farbton in voller Sonne (warm)
  rim: 0.35, // Kantenlicht am Umriss (Anteil heller)
  rimPow: 2, // je größer, desto schmaler der Saum
};

const G = BALANCE.gloss3d;

/** Namen der Materialklassen in der Reihenfolge von aGloss (0 = matte). */
export const GLOSS_CLASSES = Object.keys(G.classes);

/** Nummer einer Materialklasse für aGloss; ohne Angabe 0 (matt). Unbekannter Name: Fehler (Tippfehler fallen beim Bauen auf). */
export function glossIndex(name) {
  if (name === undefined || name === null) return 0;
  const i = GLOSS_CLASSES.indexOf(name);
  if (i < 0) throw new Error(`Unbekannte Glanzklasse „${name}“ (BALANCE.gloss3d.classes)`);
  return i;
}

const f = (v) => v.toFixed(4);
const v3 = (a) => `vec3(${a.map(f).join(', ')})`;
const LOG_PMIN = Math.log2(G.pMin);
const LOG_PMAX = Math.log2(G.pMax);
const NORM = 1 / (8 * Math.PI); // Normierung des Blinn-Phong: (p + 8) / (8π)

// ---------- gemeinsame Uniforms (einmal je Bild gesetzt, alle Materialien teilen dieselben Objekte) ----------

/**
 * Uniforms des Glanzes: in die uniforms eines ShaderMaterials einmischen ({ ...eigene, ...GLOSS_UNIFORMS }); die Werte setzt
 * setGlossFrame einmal je Bild für alle Materialien. uGlossTab: (gloss, metal) je Klasse (Detail ohne Glanz: alle 0);
 * uSkyH, uSkyZ: Himmel Horizont und Zenit (0 … 1); uSunSpec: Farbe × Stärke des Sonnenglanzes; uGlossHdr: hdrMax mit HDR, sonst 0.
 */
export const GLOSS_UNIFORMS = {
  uGlossTab: { value: GLOSS_CLASSES.map((k) => new THREE.Vector2(G.classes[k].gloss, G.classes[k].metal)) },
  uSkyH: { value: new THREE.Vector3() },
  uSkyZ: { value: new THREE.Vector3() },
  uSunSpec: { value: new THREE.Vector3() },
  uGlossHdr: { value: 0 },
};

/** Werte einer Lichtstimmung (sRGB 0 … 1): Himmel h, z und Sonnenglanz sun; fehlende Stimmung = none. */
export function glossMood(mood) {
  const sky = G.sky[mood] ?? G.sky.none;
  const sun = G.sun[mood] ?? G.sun.none;
  const c = (a, k = 1) => a.map((v) => (v / 255) * k);
  return { h: c(sky.h), z: c(sky.z), sun: c(sun, G.sun.k) };
}

const lift = { value: new THREE.Vector3() }; // Farbe der Glanz-Rückgabe (Sonnenfarbe, hellster Kanal 1, mal hdrMax)

/**
 * Einmal je Bild vor „Objekte“: Lichtstimmung mood, hdr = Zwischenbild mit Werten über 1 (renderer.hdr), on = Detail „gloss“.
 * Ohne Glanz sind alle Klassen matt (Bild wie ohne Glanz), ohne HDR wird Glanz bei 1 begrenzt.
 */
export function setGlossFrame(mood, hdr, on) {
  const m = glossMood(mood);
  const U = GLOSS_UNIFORMS;
  U.uSkyH.value.fromArray(m.h);
  U.uSkyZ.value.fromArray(m.z);
  U.uSunSpec.value.fromArray(m.sun);
  GLOSS_CLASSES.forEach((k, i) => U.uGlossTab.value[i].set(on ? G.classes[k].gloss : 0, on ? G.classes[k].metal : 0));
  U.uGlossHdr.value = on && hdr ? G.hdrMax : 0;
  const top = Math.max(...m.sun) || 1;
  lift.value.set((m.sun[0] / top) * G.hdrMax, (m.sun[1] / top) * G.hdrMax, (m.sun[2] / top) * G.hdrMax);
}
setGlossFrame(null, false, true); // Startwerte für Ansichten ohne Renderer3D (Vorschauen): ohne Stimmung, ohne HDR

// ---------- GLSL ----------

/**
 * GLSL für den Vertex-Shader: uGlossTab und glossOf(aGloss) = (gloss, metal) der Klasse; als varying vec2 an den Fragment-Shader geben.
 * Die Geometrie muss aGloss haben (solids3d.js: immer bei Einheiten, sonst opts.gloss oder ein Körper mit gloss).
 */
export const GLOSS_VS_GLSL = `
uniform vec2 uGlossTab[${GLOSS_CLASSES.length}];
vec2 glossOf(float k) {
  return uGlossTab[int(k + 0.5)];
}`;

/**
 * GLSL: shadeK(n, L) = Lichtfaktor (vec3, Farbton eingerechnet) ohne Kantenlicht; shadeRim(n) = Faktor ≥ 1 fürs Kantenlicht;
 * eyeDir() = Blickrichtung zur Kamera in Spielachsen. Im Fragment-Shader einbinden (braucht viewMatrix).
 * Glanz (gm = (gloss, metal) aus glossOf): envColor(dir) Himmel in Richtung dir; shadeSpec(c, n, L, eye, gm) Sonnenglanz und Spiegelung;
 * shadeKd(n, eye, gm) Anteil der eigenen Farbe (1 bei gloss 0); shadeGloss(c, n, L, gm) = shade(c, n, L) · shadeKd;
 * glossOut(diffus, glanz) = Ausgabe deckender Materialien (begrenzt, mit HDR Überschuss im Alpha).
 */
export const SHADE_GLSL = `
uniform vec3 uSkyH;
uniform vec3 uSkyZ;
uniform vec3 uSunSpec;
uniform float uGlossHdr;
vec3 eyeDir() {
  return normalize(vec3(viewMatrix[0][2], viewMatrix[2][2], viewMatrix[1][2] / ${HEIGHT_SCALE.toFixed(5)}));
}
vec3 shadeK(vec3 n, vec3 L) {
  float d = max(0.0, dot(n, L));
  float amb = mix(${f(SHADE.ambLow)}, ${f(SHADE.ambHigh)}, 0.5 + 0.5 * n.z);
  float sun = ${f(SHADE.sun)} * d;
  return (amb + sun) * mix(${v3(SHADE.cool)}, ${v3(SHADE.warm)}, sun / (amb + sun));
}
float shadeRim(vec3 n) {
  float e = 1.0 - clamp(abs(dot(n, eyeDir())), 0.0, 1.0);
  return 1.0 + ${f(SHADE.rim)} * pow(e, ${f(SHADE.rimPow)});
}
vec3 shade(vec3 c, vec3 n, vec3 L) {
  return c * shadeK(n, L) * shadeRim(n);
}
vec3 envColor(vec3 d) {
  vec3 sky = mix(uSkyH, uSkyZ, sqrt(clamp(d.z, 0.0, 1.0)));
  vec3 ground = mix(uSkyH, uSkyH * ${f(G.ground)}, clamp(-4.0 * d.z, 0.0, 1.0));
  return d.z >= 0.0 ? sky : ground;
}
float schlick(float c) {
  return pow(1.0 - clamp(c, 0.0, 1.0), 5.0);
}
vec3 shadeSpec(vec3 c, vec3 n, vec3 L, vec3 eye, vec2 gm) {
  if (gm.x <= 0.0) return vec3(0.0);
  vec3 F0 = mix(vec3(${f(G.f0)}), c, gm.y);
  vec3 h = normalize(L + eye);
  float p = exp2(mix(${f(LOG_PMIN)}, ${f(LOG_PMAX)}, gm.x));
  vec3 sun = uSunSpec * (F0 + (1.0 - F0) * schlick(dot(eye, h))) * ((p + 8.0) * ${f(NORM)}) * pow(max(dot(n, h), 0.0), p) * max(dot(n, L), 0.0);
  vec3 env = envColor(reflect(-eye, n)) * (F0 + (1.0 - F0) * schlick(dot(n, eye))) * ${f(G.env)};
  return gm.x * (sun + env);
}
float shadeKd(vec3 n, vec3 eye, vec2 gm) {
  float fd = ${f(G.f0)} + ${f(1 - G.f0)} * schlick(dot(n, eye));
  return 1.0 - gm.x * (1.0 - (1.0 - gm.y) * (1.0 - fd));
}
vec3 shadeGloss(vec3 c, vec3 n, vec3 L, vec2 gm) {
  return shade(c, n, L) * shadeKd(n, eyeDir(), gm);
}
vec4 glossOut(vec3 d, vec3 s) {
  vec3 o = min(d, 1.0) + s;
  float e = max(o.r, max(o.g, o.b)) - 1.0;
  float a = uGlossHdr > 0.0 ? 1.0 - clamp(e, 0.0, uGlossHdr) / uGlossHdr : 1.0;
  return vec4(min(o, 1.0), a);
}`;

// ---------- JS-Spiegel (Tests; gleiche Rechnung wie SHADE_GLSL) ----------

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const schlick = (c) => (1 - clamp01(c)) ** 5;

/** shadeK wie im Shader. */
export function shadeKJs(n, L) {
  const d = Math.max(0, dot(n, L));
  const amb = SHADE.ambLow + (SHADE.ambHigh - SHADE.ambLow) * (0.5 + 0.5 * n[2]);
  const sun = SHADE.sun * d;
  const t = sun / (amb + sun);
  return SHADE.cool.map((c, i) => (amb + sun) * (c + (SHADE.warm[i] - c) * t));
}

/** shadeRim wie im Shader (eye = Blickrichtung zur Kamera). */
export const shadeRimJs = (n, eye) => 1 + SHADE.rim * (1 - clamp01(Math.abs(dot(n, eye)))) ** SHADE.rimPow;

/** shade(c, n, L) wie im Shader. */
export function shadeJs(c, n, L, eye) {
  const k = shadeKJs(n, L);
  const r = shadeRimJs(n, eye);
  return c.map((v, i) => v * k[i] * r);
}

/** envColor wie im Shader; m = glossMood(…). */
export function envColorJs(d, m) {
  if (d[2] >= 0) {
    const t = Math.sqrt(clamp01(d[2]));
    return m.h.map((h, i) => h + (m.z[i] - h) * t);
  }
  const t = clamp01(-4 * d[2]);
  return m.h.map((h) => h + (h * G.ground - h) * t);
}

/** shadeSpec wie im Shader; gm = [gloss, metal], m = glossMood(…). */
export function shadeSpecJs(c, n, L, eye, gm, m) {
  if (gm[0] <= 0) return [0, 0, 0];
  const F0 = c.map((v) => G.f0 + (v - G.f0) * gm[1]);
  const h = norm([L[0] + eye[0], L[1] + eye[1], L[2] + eye[2]]);
  const p = 2 ** (LOG_PMIN + (LOG_PMAX - LOG_PMIN) * gm[0]);
  const lobe = (p + 8) * NORM * Math.max(dot(n, h), 0) ** p * Math.max(dot(n, L), 0);
  const nv = dot(n, eye);
  const R = [2 * nv * n[0] - eye[0], 2 * nv * n[1] - eye[1], 2 * nv * n[2] - eye[2]];
  const env = envColorJs(R, m);
  const fs = schlick(dot(eye, h));
  const fe = schlick(nv);
  return F0.map((f0, i) => gm[0] * (m.sun[i] * (f0 + (1 - f0) * fs) * lobe + env[i] * (f0 + (1 - f0) * fe) * G.env));
}

/** shadeKd wie im Shader. */
export function shadeKdJs(n, eye, gm) {
  const fd = G.f0 + (1 - G.f0) * schlick(dot(n, eye));
  return 1 - gm[0] * (1 - (1 - gm[1]) * (1 - fd));
}

/** glossOut wie im Shader; hdr = uGlossHdr (hdrMax oder 0). Ergebnis [r, g, b, a]. */
export function glossOutJs(d, s, hdr) {
  const o = d.map((v, i) => Math.min(v, 1) + s[i]);
  const e = Math.max(...o) - 1;
  const a = hdr > 0 ? 1 - Math.min(Math.max(e, 0), hdr) / hdr : 1;
  return [...o.map((v) => Math.min(v, 1)), a];
}

// ---------- Glanz-Rückgabe nach der Klemme ----------

const LIFT_VS = `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;
const LIFT_FS = `
uniform vec3 uLift;
void main() {
  gl_FragColor = vec4(uLift, 1.0);
}`;
let liftScene = null;
let liftCam = null;

/**
 * Nach post3d.clamp (nur mit HDR und Glanz): Vollbild-Viereck addiert uLift · (1 − Alpha) des Zwischenbilds und setzt Alpha wieder auf 1.
 * glossOut schrieb Alpha = 1 − Überschuss / hdrMax: Matte Flächen (Alpha 1) bleiben unverändert, Glanz über Weiß kommt in der Farbe der
 * Sonne zurück (Bloom, Tonkurve). Feste Mischung, kein Auslesen.
 */
export function glossLift(gl) {
  if (!(GLOSS_UNIFORMS.uGlossHdr.value > 0)) return;
  if (!liftScene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: LIFT_VS,
      fragmentShader: LIFT_FS,
      uniforms: { uLift: lift },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneMinusDstAlphaFactor,
      blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.ZeroFactor,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    liftScene = new THREE.Scene();
    liftScene.add(mesh);
    liftCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  const ac = gl.autoClear;
  gl.autoClear = false;
  gl.render(liftScene, liftCam);
  gl.autoClear = ac;
}
