// Wetter in 3D (Plan „3D mit three.js“, Paket „Wetter 3D“): ersetzt in der Ansicht 3D den gemalten Durchlauf „Wetter“ (render/weatherfx.js)
// durch Teilchen in echter Tiefe. Regen (Striche, die auf das Gelände fallen, mit Ringen am Boden) und Schnee (weiche Flocken, die in
// Böen treiben und taumeln) sind je ein Draw-Call aus InstancedBufferGeometry (Nebelbänke gibt es seit Paket „Ohne Wetternebel“ nicht
// mehr). Alles hat Tiefentest gegen den Tiefenpuffer des Durchlaufs „Objekte“: Gebäude, Einheiten und Bäume davor verdecken Tropfen.
// Nasser Boden: ground3d.js und kit3d.js bekommen `uWet` (dunkler, satter, Pfützen spiegeln den Himmel, Glanz in der Sonne), siehe wetGround.
//
// Kein Zustand außer festen Zufallswerten je Teilchen (makeRng mit festem Startwert, nie game.rng): die Lage jedes Teilchens rechnet der
// Vertex-Shader aus Zeit und Zufallswert. Teilchen sind an die Welt gebunden (Kachel in Bildachsen, am Rand umgebrochen), nicht ans Bild:
// beim Schieben der Karte ziehen sie mit dem Gelände. Die Kachel (`tileFor`) deckt das, was im Bild sichtbar ist, samt Geländehöhe.
// Bildachsen: a = rechts im Bild, b = zum Betrachter (Einheitsvektoren in Weltachsen, wie syncIsoCamera). Ein Punkt der Höhe z liegt im
// Bild um z · Zoom höher, ein Bodenpunkt im Abstand d zum Betrachter um d/2 · Zoom tiefer: sichtbar ist b ∈ [−2hh + 2z, 2hh + 2z].
// Stärke und Übergang folgen game.weather (weatherShares); Wirkung auf das Spiel steht in js/game/weather.js, Zufall der Darstellung ist eigen.
import * as THREE from '../vendor/three/three.module.min.js';
import { makeRng } from '../core/rng.js';
import { ROT } from '../render/camera.js';
import { windDrift } from '../render/weatherfx.js';
import { BALANCE } from '../data/balance.js';
import { FINE_N, RELIEF } from '../game/relief.js';
import { SHADE_GLSL, GLOSS_CLASSES, glossIndex } from './shade3d.js';

const W = BALANCE.map.width;
export const MAX_RAIN = 6000; // Tropfen im Puffer (Kachel größer als das Bild: nur ein Teil ist sichtbar)
export const MAX_SNOW = 5000;
export const MAX_SPLASH = 2600;
const MARGIN = 90; // Rand der Kachel über das Bild hinaus (px): Wind trägt Teilchen bis dorthin, ohne dass man den Umbruch sieht
const TOP_RAIN = 230; // Fallhöhe (px über dem Gelände)
const TOP_SNOW = 260;
const FALL_RAIN = 640; // Fallgeschwindigkeit (px/s), nahe Tropfen etwas schneller
const SLANT = 0.17; // Neigung der Tropfen (Weg zur Seite je Weg nach unten), Wind nach rechts im Bild
// Dichte: so viele Teilchen im Bild je Bildschirmfläche (px² je Teilchen), wie bei gemalt (weatherfx.js: 2000 und 1700 px² je Strich bzw. Flocke)
const AREA_RAIN = 1300;
const AREA_SNOW = 1100;
const AREA_SPLASH = 4200;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/**
 * Anteile der Wetterarten am Bild (Übergang: das alte blendet aus, das neue ein) und Nässe des Bodens (wie der Regen).
 * Ohne Wetter alles 0.
 */
export function weatherShares(w) {
  if (!w?.on) return { rain: 0, snow: 0, wet: 0 };
  const share = (kind) => (w.kind === kind ? w.mix : 0) + (w.prev === kind ? 1 - w.mix : 0);
  const rain = share('rain');
  const snow = share('snow');
  return { rain, snow, wet: clamp(rain, 0, 1) };
}

/**
 * Bildachsen der Ansicht: Mitte (cx, cy), a = rechts im Bild, b = zum Betrachter (Einheitsvektoren), halbe Bildbreite hw und -höhe hh in
 * Welt-px (viewW / 2 / Zoom; mit Perspektive so groß, dass der Kasten die Bildecken am Boden einschließt). Gleiche Formeln wie camera3d.js.
 */
export function viewFrame(cam) {
  const [ra, rb, rc, rd] = ROT[cam.rot];
  const k = Math.SQRT1_2;
  const R = [(ra - rc) * k, (rb - rd) * k];
  const T = [(ra + rc) * k, (rb + rd) * k];
  let hw = cam.viewW / (2 * cam.zoom);
  let hh = cam.viewH / (2 * cam.zoom);
  if (cam.fov > 0) {
    // Perspektive: der Boden im Bild ist ein Trapez, fern breiter und tiefer; Kasten so weit, dass er die Bildecken am Boden einschließt
    for (const p of cam.visibleQuad()) {
      hw = Math.max(hw, Math.abs((p.x - cam.x) * R[0] + (p.y - cam.y) * R[1]));
      hh = Math.max(hh, Math.abs((p.x - cam.x) * T[0] + (p.y - cam.y) * T[1]) / 2);
    }
  }
  return { cx: cam.x, cy: cam.y, R, T, hw, hh, ca: cam.x * R[0] + cam.y * R[1], cb: cam.x * T[0] + cam.y * T[1] };
}

/** Geländehöhe (Mindest- und Höchstwert) im Bildausschnitt: Raster aus Stichproben über den Bodenausschnitt, zweimal (Höhe verschiebt den Ausschnitt). */
export function heightRange(frame, heightAt, n = 7) {
  let lo = Infinity;
  let hi = -Infinity;
  let top = 0;
  for (let pass = 0; pass < 2; pass++) {
    lo = Infinity;
    hi = -Infinity;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = frame.ca + (i / (n - 1) - 0.5) * 2 * (frame.hw + MARGIN);
        const b = frame.cb + -2 * frame.hh - MARGIN + (j / (n - 1)) * (4 * frame.hh + 2 * MARGIN + 2 * top);
        const x = a * frame.R[0] + b * frame.T[0];
        const y = a * frame.R[1] + b * frame.T[1];
        const h = heightAt(x, y);
        if (Number.isFinite(h)) {
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      }
    }
    top = Math.max(0, hi);
  }
  if (!Number.isFinite(lo)) return { lo: 0, hi: 0 };
  return { lo: Math.max(0, lo), hi: Math.max(lo, hi) };
}

/**
 * Kachel der Teilchen in Bildachsen: [a0, b0, Länge a, Länge b] so, dass jeder Punkt zwischen den Höhen zLo und zHi, der im Bild liegen kann,
 * darin liegt. zLo, zHi: tiefster und höchster Punkt der Teilchen (Welt-Höhe).
 */
export function tileFor(frame, zLo, zHi, margin = MARGIN) {
  const a0 = frame.ca - frame.hw - margin;
  const b0 = frame.cb - 2 * frame.hh - margin + 2 * zLo;
  const b1 = frame.cb + 2 * frame.hh + margin + 2 * zHi;
  return [a0, b0, 2 * (frame.hw + margin), b1 - b0];
}

/** Zahl der Teilchen, damit im Bild etwa areaScreen / areaEach · share zu sehen sind; Anteil im Bild = Bildhöhe (4hh) / Länge b der Kachel. */
export function particleCount(share, cssW, cssH, areaEach, tile, hh, max, k = 1) {
  if (share <= 0.002) return 0;
  const f = clamp((4 * hh) / tile[3], 0.1, 1);
  return Math.min(max, Math.round(((cssW * cssH) / areaEach / f) * share * k));
}

/** Feste Zufallswerte je Teilchen (4 je Teilchen, [0, 1)): Lage, Größe und Phase; eigener Zufall mit festem Startwert, nie game.rng. */
export function seedData(n, seed = 0x3d47) {
  const rng = makeRng(seed);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = rng.next();
  return a;
}

// ---------- Shader ----------

// Gemeinsam: Kachel in Bildachsen → Welt, Geländehöhe aus der Höhentextur (R8, linear)
const COMMON = `
uniform vec4 uTile;   // a0, b0, Länge a, Länge b (Bildachsen)
uniform vec2 uAx;     // Einheitsvektor a (rechts im Bild) in Weltachsen
uniform vec2 uBx;     // Einheitsvektor b (zum Betrachter)
uniform sampler2D uHm;
uniform vec4 uHmap;   // Höhe min, Höhe Spanne, Skala (1 / Kartenbreite · (N − 1) / N), Versatz (halbes Texel)
uniform float uTime;
float groundAt(vec2 xy) { return uHmap.x + uHmap.y * texture2D(uHm, clamp(xy * uHmap.z + uHmap.w, 0.0, 1.0)).r; }
vec2 hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
vec2 wrapTile(vec2 raw) { return uTile.xy + mod(raw - uTile.xy, uTile.zw); } // Welt gebunden: Lage mod Kachel
vec2 toWorld(vec2 ab) { return ab.x * uAx + ab.y * uBx; }
`;

const VS_RAIN = `${COMMON}
attribute vec4 aSeed;
uniform float uTop;
uniform float uFall;
uniform float uSlant;
uniform float uPx;    // CSS-Pixel in Ansichts-Einheiten (1 / Zoom)
uniform float uPxDev; // Gerätepixel in Ansichts-Einheiten
uniform float uAlpha;
varying float vA;
varying vec2 vUv;
void main() {
  float c = aSeed.z;
  float fall = uFall * (0.82 + 0.36 * c);
  float ph = aSeed.w * 13.0 + uTime * fall / uTop;
  float cyc = floor(ph);
  float s = ph - cyc; // 0 oben … 1 am Boden
  vec2 raw = hash2(aSeed.xy * 91.7 + cyc * vec2(0.618, 0.317)) * uTile.zw;
  vec2 ab = wrapTile(raw);
  ab.x += uSlant * uTop * s; // Wind trägt den Tropfen auf dem Weg nach unten zur Seite
  vec2 xy = toWorld(ab);
  float z = groundAt(xy) + uTop * (1.0 - s);
  float lenT = 0.015 + 0.02 * c;
  vec3 head = vec3(xy, z);
  vec3 tail = vec3(xy - uAx * (uSlant * fall * lenT), z + fall * lenT);
  vec4 A = modelViewMatrix * vec4(head, 1.0);
  vec4 B = modelViewMatrix * vec4(tail, 1.0);
  vec2 d = B.xy - A.xy;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(0.0, 1.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float w = (0.8 + 0.8 * c) * uPx;
  float hw = max(0.5 * w, 0.5 * uPxDev);
  vec2 p = mix(A.xy, B.xy, position.x) + nrm * position.y * hw;
  gl_Position = projectionMatrix * vec4(p, mix(A.z, B.z, position.x), 1.0);
  vA = uAlpha * mix(0.3, 0.65, c) * (0.5 * w / hw) * smoothstep(0.0, 0.07, s) * (1.0 - smoothstep(0.95, 1.0, s)) * (1.0 - 0.6 * position.x);
  vUv = vec2(position.x, position.y);
}`;

const FS_RAIN = `
varying float vA;
varying vec2 vUv;
void main() {
  float a = vA * (1.0 - smoothstep(0.45, 1.0, abs(vUv.y)));
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(0.808, 0.855, 0.925) * a, a); // vormultipliert
}`;

const VS_SNOW = `${COMMON}
attribute vec4 aSeed;
uniform float uTop;
uniform float uDrift;   // Weg des Windes bis jetzt (px, stetig)
uniform float uPxDev;
uniform float uAlpha;
varying float vA;
varying vec2 vUv;
varying float vC;
void main() {
  float c = aSeed.z;
  float fall = mix(22.0, 64.0, c);
  float ph = aSeed.w * 13.0 + uTime * fall / uTop;
  float cyc = floor(ph);
  float s = ph - cyc;
  vec2 raw = hash2(aSeed.xy * 57.3 + cyc * vec2(0.414, 0.732)) * uTile.zw;
  float sway = sin(uTime * (0.7 + c) + aSeed.x * 40.0) * (4.0 + 10.0 * c); // taumeln
  raw.x += uDrift * (0.4 + c) + sway; // nahe Flocken treiben schneller
  vec2 ab = wrapTile(raw);
  vec2 xy = toWorld(ab);
  float z = groundAt(xy) + uTop * (1.0 - s);
  float r = max(mix(1.5, 5.4, c * c), 0.9 * uPxDev);
  vec4 A = modelViewMatrix * vec4(xy, z, 1.0);
  A.xy += position.xy * r;
  gl_Position = projectionMatrix * A;
  vA = uAlpha * mix(0.78, 0.92, c) * smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.94, 1.0, s));
  vUv = position.xy;
  vC = c;
}`;

const FS_SNOW = `
varying float vA;
varying vec2 vUv;
varying float vC;
void main() {
  float d = length(vUv);
  if (d >= 1.0) discard;
  float a = vA * (1.0 - smoothstep(0.35, 1.0, d));
  vec3 col = mix(vec3(0.985, 0.99, 1.0), vec3(0.84, 0.89, 0.97), smoothstep(0.3, 1.0, d)); // zarter kühler Rand: auf Schnee sichtbar
  gl_FragColor = vec4(col * a, a);
}`;

// Ringe am Boden: wo der Tropfen aufschlägt, geht ein Ring auf und verblasst (wie gemalt: Lebensdauer 45 % des Umlaufs)
const VS_SPLASH = `${COMMON}
attribute vec4 aSeed;
uniform float uPx;
uniform float uPxDev;
uniform float uAlpha;
varying float vA;
varying vec2 vP;
varying float vRho;
varying float vEdge;
void main() {
  float c = aSeed.z;
  float ph = uTime / (0.5 + 0.35 * c) + aSeed.x * 7.0;
  float cyc = floor(ph);
  float g = (ph - cyc) / 0.45;
  if (g >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vA = 0.0; vP = vec2(0.0); vRho = 0.0; vEdge = 1.0;
    return;
  }
  vec2 raw = hash2(aSeed.yw * 73.1 + cyc * vec2(0.271, 0.853)) * uTile.zw;
  vec2 xy = toWorld(wrapTile(raw));
  float rho = 1.2 + 5.5 * g;
  float edge = 1.2 * uPxDev;
  float q = rho + edge + 0.5 * uPx;
  vec3 pos = vec3(xy + position.xy * q, groundAt(xy) + 0.6);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  vA = uAlpha * (g < 0.5 ? 0.5 : 0.24);
  vP = position.xy * q;
  vRho = rho;
  vEdge = edge;
}`;

const FS_SPLASH = `
uniform float uPx;
varying float vA;
varying vec2 vP;
varying float vRho;
varying float vEdge;
void main() {
  float d = abs(length(vP) - vRho);
  float hw = 0.45 * uPx;
  float a = vA * (1.0 - smoothstep(hw, hw + vEdge, d));
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(0.847, 0.894, 0.957) * a, a);
}`;

// ---------- Nasser Boden ----------

// Nasser Boden (Darstellung, keine Spielwerte): Nässe dunkelt leicht ab und lässt es dezent glänzen; Pfützen sind selten und klein, liegen
// eher in Senken (niedrig, nahe dem Wasserspiegel) und auf Wegen, Straßen und Pflaster als auf Gras, spiegeln dunkel (Himmelsfarbe stark
// abgedunkelt) und haben einen weichen Rand.
const WET_DARK = 0.16; // Abdunkelung bei voller Nässe (0 … 1)
const WET_SAT = 0.15; // mehr Sättigung bei voller Nässe
const WET_GLOSS = 0.10; // breiter Sonnenglanz auf nassem Boden (Stärke)
const PUDDLE_AT = 0.65; // Schwelle des Rauschens für Pfützen (höher = seltener, kleiner)
const PUDDLE_SOFT = 0.07; // Breite des weichen Rands
const PUDDLE_LOW = 0.07; // Zuschlag in Senken (Gelände nahe dem Wasserspiegel)
const PUDDLE_PATH = 0.12; // Zuschlag auf Wegen, Straßen und Pflaster (wo keine Wiese ist)
const PUDDLE_MIRROR = 0.55; // Deckkraft der dunklen Spiegelung in der Pfütze
const PUDDLE_SKY = 0.2; // Himmelsfarbe in der Pfütze (Anteil, dunkel)
const PUDDLE_GLINT = 0.25; // Sonnenglanz in der Pfütze (Stärke)

// Glanz – Nässe (Paket „Glanz – Nässe“, Vertrag docs/architektur/render3d.md „Glanz“): Mit Detail „gloss“ (uGlossTab der Klasse „wet“
// über 0) rechnen Boden (wetGround) und Wege, Straßen, Pflaster (ways3d.js) die Nässe mit dem Baustein aus shade3d.js: Spiegelung des
// Himmels (envColor) mit Fresnel (shadeSpec, shadeKd), Klassen „wet“ (nasser Belag) und „puddle“ (Pfütze) aus BALANCE.gloss3d. Ohne
// „gloss“ (Stufe low) bleibt der Boden wie vorher (Zweig oben in wetGround) und die Wege trocken. Trocken (uWet 0) ändert sich nichts.
// Aus der Draufsicht liegt das Spiegelbild der Sonne nie im Bild (bei Drehung 0 rund 58° neben dem Blick, gemessen): Der Glanz der
// tiefen Sonne ist darum ein gestreckter Streifen aus Rauschen entlang der Sonnenrichtung (WET_STREAK), nicht der Glanzpunkt.
export const WET_ASPH = 1; // Glanz auf Asphalt und Pflaster (grau, Anteil der Klasse „wet“)
export const WET_SOIL = 0.45; // Glanz auf Erde, Feldwegen (bunt), Anteil
export const WET_GRASS = 0.3; // Glanz auf Wiese und Feldern, Anteil
const WET_SPEC = 1.6; // Verstärkung von shadeSpec (Himmelsspiegelung ist aus der Draufsicht schwach: Fresnel bei steilem Blick)
const WET_RIPPLE = 0.18; // Regenringe: Störung der Normale in Pfützen (0 = glatt)
const WET_STREAK = 0.3; // Glanzstreifen der tiefen Sonne (Abend, Morgen), mal Sonnenfarbe uSunSpec
const WET_STREAK_AT = 0.72; // Rauschschwelle der Streifen (höher = seltener)
const WET_STREAK_LEN = 800; // Länge der Streifen entlang der Sonnenrichtung (px, Rauschmaßstab)
const WET_STREAK_W = 70; // Breite der Streifen quer dazu (px)
const WET_SUN_LOW = [0.6, 0.4]; // Sonnenhöhe (uLight.z): ab dem ersten Wert beginnt der Streifen, beim zweiten volle Stärke
export const WET_LAMPS = 16; // Lichtflecken der Laternen, die nasse Straßen spiegeln (die der Bildmitte nächsten, ways3d.js)
const WET_LAMP = 0.9; // Verstärkung der Lichtflecken auf nassen Straßen (Anteil ihrer Farbe)
const WET_LAMP_LEN = 2.2; // Spiegelstreifen der Laterne zum Betrachter hin: Länge in Radien des Flecks

const n2 = (v) => v.toFixed(2);
const IW = glossIndex('wet');
const IP = glossIndex('puddle');

/**
 * GLSL für Fragment-Shader mit Nässe (Boden, Wege): bindet SHADE_GLSL ein (envColor, shadeSpec, shadeKd; braucht GLOSS_UNIFORMS im
 * Material) und uGlossTab. Erwartet vorher deklariert: sampler2D uNoise (a = weiches Rauschen, kachelbar), float uTime, float uWater.
 * wetOn() = Detail „gloss“ an; wetPuddle(p, h, slope, path) = Pfützenmaske 0 … 1 (Weltlage p, Höhe h, Neigung, path = Belag 0 … 1);
 * wetLook(col, n, L, eye, p, wk, gk, pud) = nasse Farbe (col beleuchtet, wk Nässe der Fläche, gk Glanz der Fläche, pud Pfütze), begrenzt auf 1.
 */
export const WET_GLSL = `
uniform vec2 uGlossTab[${GLOSS_CLASSES.length}];
${SHADE_GLSL}
bool wetOn() {
  return uGlossTab[${IW}].x > 0.0;
}
float wetNz(vec2 p, float s) {
  return texture2D(uNoise, p / (256.0 * s)).a;
}
float wetPuddle(vec2 p, float h, float slope, float path) {
  float calm = 1.0 - smoothstep(0.03, 0.14, slope);
  float low = 1.0 - smoothstep(uWater + 4.0, uWater + 70.0, h);
  float pn = 0.55 * wetNz(p + 1500.0, 5.0) + 0.45 * wetNz(p + 2600.0, 1.8) + ${n2(PUDDLE_LOW)} * low + ${n2(PUDDLE_PATH)} * path;
  return smoothstep(${n2(PUDDLE_AT)}, ${n2(PUDDLE_AT + PUDDLE_SOFT)}, pn) * calm;
}
vec3 wetLook(vec3 col, vec3 n, vec3 L, vec3 eye, vec2 p, float wk, float gk, float pud) {
  col *= 1.0 - ${n2(WET_DARK)} * wk;
  float lum = dot(col, vec3(0.30, 0.59, 0.11));
  col = mix(vec3(lum), col, 1.0 + ${n2(WET_SAT)} * wk);
  vec2 rip = vec2(wetNz(p + vec2(uTime * 9.0, 0.0), 0.07), wetNz(p + vec2(31.0, -uTime * 8.0), 0.07)) - 0.5;
  vec3 nw = normalize(n + vec3(rip * ${n2(WET_RIPPLE)} * pud, 0.0));
  vec2 gm = vec2(mix(uGlossTab[${IW}].x * gk, uGlossTab[${IP}].x, pud), 0.0);
  float fr = schlick(dot(nw, eye));
  vec3 env = envColor(reflect(-eye, nw));
  col = mix(col, col * 0.4 + env * ${n2(PUDDLE_SKY)}, pud * ${n2(PUDDLE_MIRROR)} * (0.7 + 0.6 * fr));
  vec3 c = col * shadeKd(nw, eye, gm) + shadeSpec(col, nw, L, eye, gm) * ${n2(WET_SPEC)};
  float low = smoothstep(${n2(WET_SUN_LOW[0])}, ${n2(WET_SUN_LOW[1])}, L.z);
  if (low > 0.0 && gm.x > 0.0) {
    vec2 s = normalize(L.xy + vec2(1e-5, 0.0));
    vec2 q = vec2(dot(p, s) / ${WET_STREAK_LEN.toFixed(1)}, dot(p, vec2(-s.y, s.x)) / ${WET_STREAK_W.toFixed(1)});
    float st = smoothstep(${n2(WET_STREAK_AT)}, 0.92, texture2D(uNoise, q).a) * (0.6 + 0.4 * max(0.0, -dot(eye.xy, s)));
    c += uSunSpec * (${n2(WET_STREAK)} * low * st * gm.x * gm.x); // quadratisch: Straßen und Pfützen, Wiese und Felder kaum (Glanz – Abnahme)
  }
  return min(c, 1.0);
}`;

/**
 * GLSL von Boden und Wegen (wetGround, ways3d.js; Uniforms WET_LAMP_UNIFORMS, geteilt, je Bild von Ways3D.wetLamps gesetzt): Lichtflecken der Laternen spiegeln sich auf nasser Straße. uWetLamp[i] = Weltlage x, y, Radius, Stärke 0/1,
 * uWetLampCol[i] = Farbe · Stärke (wie lights3d.js aCol), uWetLampN Anzahl. wetLamps(p, eye, gk) = zusätzliche Helligkeit: der Fleck
 * selbst verstärkt und ein Spiegelstreifen zum Betrachter hin. Lichter liegen nach der Lichtstimmung (additiv), dieser Anteil darunter.
 */
export const WET_LAMP_UNIFORMS = {
  uWetLamp: { value: Array.from({ length: WET_LAMPS }, () => new THREE.Vector4()) },
  uWetLampCol: { value: Array.from({ length: WET_LAMPS }, () => new THREE.Vector3()) },
  uWetLampN: { value: 0 },
};
export const WET_LAMP_GLSL = `
uniform vec4 uWetLamp[${WET_LAMPS}];
uniform vec3 uWetLampCol[${WET_LAMPS}];
uniform int uWetLampN;
vec3 wetLamps(vec2 p, vec3 eye, float gk) {
  vec3 o = vec3(0.0);
  vec2 e = normalize(eye.xy + vec2(1e-5, 0.0));
  for (int i = 0; i < ${WET_LAMPS}; i++) {
    if (i >= uWetLampN) break;
    vec4 l = uWetLamp[i];
    vec2 d = p - l.xy;
    float r2 = dot(d, d) / (l.z * l.z);
    float pool = r2 < 1.0 ? (1.0 - r2) * (1.0 - r2) : 0.0;
    float a = dot(d, e) / l.z;
    float b = dot(d, vec2(-e.y, e.x)) / l.z;
    float st = a > 0.0 ? exp(-b * b * 9.0) * exp(-a / ${n2(WET_LAMP_LEN)}) * smoothstep(0.0, 0.4, a) : 0.0;
    o += uWetLampCol[i] * (pool + 0.6 * st);
  }
  return o * ${n2(WET_LAMP)} * gk;
}`;

/**
 * Boden-Shader (FS_GROUND bzw. FS_GROUND3D aus ground3d.js) um nassen Boden erweitern: uWet 0 … 1 (Regen), dunkler und
 * satter, ruhige flache Flecken (Pfützen) spiegeln den Himmel, Glanz der Sonne; im Winter gedämpft. Mit Detail „gloss“ über wetLook
 * (WET_GLSL, Himmel envColor mit Fresnel, Klassen „wet“ und „puddle“), sonst wie vorher (uSky, Fresnel mit uEye, uSun, uLight).
 * Das Material braucht GLOSS_UNIFORMS (shade3d.js) und WET_LAMP_UNIFORMS.
 */
export function wetGround(fs) {
  const head = 'uniform float uWet;\nuniform vec3 uEye;\nuniform vec3 uSky;\nuniform vec3 uSun;\n' + WET_GLSL + '\n' + WET_LAMP_GLSL + '\n';
  const wet = `
  if (uWet > 0.001 && uSkirt < 0.5 && vH >= uWater) {
    float wk = uWet * (1.0 - 0.55 * uSnow);
    if (wetOn()) {
      float pud = wetPuddle(vPos, vH, slope, 1.0 - veg) * (1.0 - rk) * wk;
      float gk = wk * mix(${n2(WET_SOIL)}, ${n2(WET_GRASS)}, veg) * (1.0 - rk);
      col = min(wetLook(col, n, uLight, uEye, vPos, wk, gk, pud) + wetLamps(vPos, uEye, max(gk, pud)), 1.0);
    } else {
    float calm = 1.0 - smoothstep(0.03, 0.14, slope);
    float low = 1.0 - smoothstep(uWater + 4.0, uWater + 70.0, vH);
    float pn = 0.55 * nz(vPos + 1500.0, 5.0) + 0.45 * nz(vPos + 2600.0, 1.8) + ${PUDDLE_LOW.toFixed(2)} * low + ${PUDDLE_PATH.toFixed(2)} * (1.0 - veg);
    float pud = smoothstep(${PUDDLE_AT.toFixed(2)}, ${(PUDDLE_AT + PUDDLE_SOFT).toFixed(2)}, pn) * calm * (1.0 - rk) * wk;
    col *= 1.0 - ${WET_DARK.toFixed(2)} * wk;
    float lum = dot(col, vec3(0.30, 0.59, 0.11));
    col = mix(vec3(lum), col, 1.0 + ${WET_SAT.toFixed(2)} * wk);
    float ct = clamp(dot(n, uEye), 0.0, 1.0);
    float fr = 0.05 + 0.55 * pow(1.0 - ct, 3.0);
    col = mix(col, col * 0.4 + uSky * ${PUDDLE_SKY.toFixed(2)}, pud * ${PUDDLE_MIRROR.toFixed(2)} * (0.7 + 0.6 * fr));
    float sp = max(dot(reflect(-uLight, n), uEye), 0.0);
    col += uSun * (${WET_GLOSS.toFixed(2)} * pow(sp, 14.0) * (1.0 - rk) * wk + ${PUDDLE_GLINT.toFixed(2)} * pud * pow(sp, 90.0));
    }
  }
  gl_FragColor = vec4(col, 1.0);`;
  return fs.replace('uniform float uSkirt;', 'uniform float uSkirt;\n' + head).replace('  gl_FragColor = vec4(col, 1.0);\n}', wet + '\n}');
}

// ---------- Weather3D ----------

const matOf = (vs, fs, uniforms) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide });

/** Viereck als Instanzvorlage: Strich (x 0 … 1 entlang, y −1 … 1 quer) bzw. Fleck (x, y −1 … 1). */
const quad = (stroke) => {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(stroke ? [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0] : [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  return geo;
};

export class Weather3D {
  constructor() {
    this.particles = 1; // Detail (3D): Anteil der Teilchen, BALANCE.detail3d.levels[…].particles
    this.seed = new THREE.InstancedBufferAttribute(seedData(MAX_RAIN), 4);
    this.hm = new THREE.DataTexture(new Uint8Array(FINE_N * FINE_N), FINE_N, FINE_N, THREE.RedFormat, THREE.UnsignedByteType);
    this.hm.magFilter = this.hm.minFilter = THREE.LinearFilter;
    this.hm.wrapS = this.hm.wrapT = THREE.ClampToEdgeWrapping;
    this.hm.generateMipmaps = false;
    this.hm.unpackAlignment = 1;
    this.hm.colorSpace = THREE.NoColorSpace;
    const N = FINE_N;
    this.u = {
      uAx: { value: new THREE.Vector2(1, 0) },
      uBx: { value: new THREE.Vector2(0, 1) },
      uHm: { value: this.hm },
      uHmap: { value: new THREE.Vector4(0, 1, (N - 1) / N / W, 0.5 / N) },
      uTime: { value: 0 },
    };
    const U = (extra) => ({ ...this.u, uTile: { value: new THREE.Vector4() }, ...extra }); // Kachel je Netz, der Rest geteilt
    this.rainU = U({ uTop: { value: TOP_RAIN }, uFall: { value: FALL_RAIN }, uSlant: { value: SLANT }, uPx: { value: 1 }, uPxDev: { value: 1 }, uAlpha: { value: 1 } });
    this.snowU = U({ uTop: { value: TOP_SNOW }, uDrift: { value: 0 }, uPxDev: { value: 1 }, uAlpha: { value: 1 } });
    this.splashU = U({ uPx: { value: 1 }, uPxDev: { value: 1 }, uAlpha: { value: 1 } });
    const inst = (stroke) => {
      const g = quad(stroke);
      g.setAttribute('aSeed', this.seed);
      g.instanceCount = 0;
      return g;
    };
    this.rain = new THREE.Mesh(inst(true), matOf(VS_RAIN, FS_RAIN, this.rainU));
    this.snow = new THREE.Mesh(inst(false), matOf(VS_SNOW, FS_SNOW, this.snowU));
    this.splash = new THREE.Mesh(inst(false), matOf(VS_SPLASH, FS_SPLASH, this.splashU));
    this.splash.renderOrder = 1;
    this.rain.renderOrder = 2;
    this.snow.renderOrder = 3;
    this.group = new THREE.Group();
    this.group.name = 'wetter';
    for (const m of [this.splash, this.rain, this.snow]) {
      m.frustumCulled = false;
      m.visible = false;
      this.group.add(m);
    }
    this.relief = null;
    this.version = -1;
    this.stats = { rain: 0, snow: 0, splash: 0 };
  }

  /** Höhentextur aus relief.fine (sichtbare Höhe: Seen als Wasserspiegel), nur bei geändertem Gelände. */
  setRelief(relief) {
    if (relief === this.relief && relief.version === this.version) return;
    const F = relief.fine;
    const water = RELIEF.water;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < F.length; i++) {
      const h = Math.max(F[i], water);
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
    const span = Math.max(1, hi - lo);
    const data = this.hm.image.data;
    for (let i = 0; i < F.length; i++) data[i] = Math.round(((Math.max(F[i], water) - lo) / span) * 255);
    this.hm.needsUpdate = true;
    const v = this.u.uHmap.value;
    v.x = lo;
    v.y = span;
    this.relief = relief;
    this.version = relief.version;
  }

  /**
   * Ein Bild vorbereiten: Uniformen, Kachel und Teilchenzahl aus Kamera (Bildmitte, Zoom, Drehung, viewW/viewH), Gelände, Wetter und Zeit
   * (s). dpr: Pixeldichte. Gibt die Anteile zurück ({ rain, snow, wet }); alle 0: nichts zu zeichnen (die Netze sind dann unsichtbar).
   */
  update(cam, relief, weather, t, dpr) {
    const sh = weatherShares(weather);
    const rain = sh.rain > 0.01 ? sh.rain : 0;
    const snow = sh.snow > 0.01 ? sh.snow : 0;
    this.rain.visible = this.splash.visible = rain > 0;
    this.snow.visible = snow > 0;
    this.stats = { rain: 0, snow: 0, splash: 0 };
    this.rain.geometry.instanceCount = this.splash.geometry.instanceCount = this.snow.geometry.instanceCount = 0;
    if (!(rain || snow) || !relief) return sh;
    this.setRelief(relief);
    const frame = viewFrame(cam);
    const { lo, hi } = heightRange(frame, (x, y) => relief.displayAt(x, y));
    const u = this.u;
    u.uAx.value.set(frame.R[0], frame.R[1]);
    u.uBx.value.set(frame.T[0], frame.T[1]);
    u.uTime.value = t;
    const px = 1 / cam.zoom;
    const pxDev = px / dpr;
    const cssW = cam.viewW;
    const cssH = cam.viewH;
    if (rain) {
      const tile = tileFor(frame, lo, hi + TOP_RAIN);
      this.rainU.uTile.value.set(...tile);
      const nR = particleCount(rain, cssW, cssH, AREA_RAIN, tile, frame.hh, MAX_RAIN, this.particles);
      this.rain.geometry.instanceCount = nR;
      this.rainU.uPx.value = this.splashU.uPx.value = px;
      this.rainU.uPxDev.value = this.splashU.uPxDev.value = pxDev;
      this.rainU.uAlpha.value = this.splashU.uAlpha.value = Math.min(1, rain * 1.4);
      const gt = tileFor(frame, lo, hi);
      const nS = particleCount(rain, cssW, cssH, AREA_SPLASH, gt, frame.hh, MAX_SPLASH, this.particles);
      this.splash.geometry.instanceCount = nS;
      this.splashU.uTile.value.set(...gt);
      this.stats.rain = nR;
      this.stats.splash = nS;
    }
    if (snow) {
      const tile = tileFor(frame, lo, hi + TOP_SNOW);
      this.snowU.uTile.value.set(...tile);
      const nF = particleCount(snow, cssW, cssH, AREA_SNOW, tile, frame.hh, MAX_SNOW, this.particles);
      this.snow.geometry.instanceCount = nF;
      this.snowU.uPxDev.value = pxDev;
      this.snowU.uAlpha.value = Math.min(1, snow * 1.5);
      this.snowU.uDrift.value = windDrift(t);
      this.stats.snow = nF;
    }
    return sh;
  }

  dispose() {
    for (const m of [this.splash, this.rain, this.snow]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.hm.dispose();
  }
}
