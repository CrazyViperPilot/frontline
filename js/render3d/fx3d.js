// Effekte in 3D (Plan „3D mit three.js“, Paket „Effekte 3D“): ersetzt in der Ansicht 3D den aufrechten Teil des Durchlaufs „Effekte“
// (render/layers/isoview.js isoFxUp): Feuerball, Rauchpilz, Blitz, Funken und Brocken der Explosion, Leuchtspur, Geschoss mit
// Rauchspur, Mündungsfeuer, Abfangen in der Luft, Mörsergranate im Bogen, Rauchsäulen, Feuer, Staub und Nebelwände. Bodenteile
// (Zielring, Feuerschein, Druckring), Minen und Wegziel bleiben gemalt; Krater liegen schon als Bodenbild im Durchlauf „Boden“.
//
// Alles ist ein Teilchen in einem einzigen InstancedBufferGeometry (ein Draw-Call): ein Strich von A nach B in Weltkoordinaten
// (x, y, Höhe) mit Versatz in der Bildebene (Welt-px, y nach oben), Halbbreite an A und B und Verlängerung über die Enden. Ohne Länge
// ist es ein Fleck (Halbmesser r, Drehung). Formen im Fragment-Shader: weich (SOFT), beleuchtete Schwade (LIT), Wolke (PUFF) wie die
// gemalten Flecken aus fx.js (dot), Flammenzunge, Brocken, Strich, Scheibe. Die Maße stammen aus den gemalten Iso-Malern: ein Maß
// „× Zoom in Bildschirm-px“ ist hier dasselbe Maß in Welt-px (die Kamera bildet Welt-px × Zoom ab).
//
// Tiefe: jedes Effektbild ist eine Gruppe mit dem Tiefenwert seines Fußpunkts, etwas zum Betrachter gerückt (bias), damit der Feuerball
// vor der getroffenen Einheit liegt; Häuser, Einheiten und Bäume davor verdecken ihn über den Tiefenpuffer des Durchlaufs „Objekte“.
// Gruppen werden von hinten nach vorn sortiert, innerhalb einer Gruppe bleibt die Malreihenfolge der gemalten Fassung.
// Lichtblitz: Leuchtfleck in der Luft, der gemalte Feuerschein am Boden; ein echtes Punktlicht bräuchte Lichtquellen in allen
// Shadern (Baukasten, Natur, Props, Einheiten, Boden) und gehört zum Paket „Tag und Nacht 3D“.
//
// Leuchtende Quellen (HDR-Bildkette, Paket „Grafik HDR – Leuchtende Quellen“): Was glüht, schreibt bei renderer.hdr Werte über 1 ins
// Zwischenbild (Tonkurve und Bloom machen daraus weißgelbe Kerne und Schein). Jedes Teilchen trägt eine Leuchtart (EMIT: Feuer, Blitz,
// Leuchtspur) und ein Gewicht 0 … 1 (heiße Kerne 1, Schein und Abkühlendes weniger); der Fragment-Shader multipliziert nur die Farbe
// (nie die Deckkraft, die Mischung ist vormultipliziert) mit 1 + (Faktor − 1) · Gewicht. Faktoren: BALANCE.post3d.emit.{fire, flash,
// tracer} als Uniform uEmit; ohne hdr (Stufe Niedrig, Geräte ohne Fließkomma-Zwischenbild) immer 1, das Bild bleibt pixelgleich.
// Rauch, Staub, Erdklumpen, Brocken und Nebelwände haben Leuchtart 0 und bleiben bei 1.
// Feuerschein im Rauch (Paket „Kamerawackeln und Feuerschein“): weicher Rauch (Form SMOKE) über Feuer, brennenden Wracks und Häusern
// wird von unten orange angeleuchtet (Gewicht in aA.w über fireLitWeight, Stärke BALANCE.fx3d.fireLit nach fx.night, bei HDR × uEmit.y).
// Wasser (Paket „Wasser“): Einschläge im Wasser (isWaterImpact) werfen Fontäne, Gischt und Wellenring statt Erdklumpen und Staub
// (BALANCE.water3d.splash); fahrende Bodenfahrzeuge in Furten (fordVehicles, fordWake3d) ziehen V-Kielwelle und Spritzer (BALANCE.water3d.ford).
// Zerstörung – Trümmer und Brand (Paket „Zerstörung – Trümmer und Brand“, BALANCE.fx3d.ruin): ausgelöst von renderer.damageEvents;
// Stufenwechsel werfen Staubwolke aus Öffnungen und Trümmer im Bogen (Brocken, Ziegel, glitzerndes Glas), Einsturz eine große
// Staubwalze am Boden samt kurzem Kamerawackeln (collapseShakeEvents), Stufe-3-Gebäude brennen mit Fensterflammen (EMIT.fire) und
// dichtem Rauch mit Feuerschein. Alles rein deterministisch (scarRng aus Ort und Zeit) und mit Obergrenzen je Bild.
import * as THREE from '../vendor/three/three.module.min.js';
import { clamp } from '../render/color.js';
import { ease, SIZE, partsOf, scarRng, fireCol, smokeIn, MISSILE, FLAK, GUN_H, HIT_H, AIRBURST_H, ARC } from '../render/fx.js';
import { BALANCE } from '../data/balance.js';
import { KINDS, FLAT_KINDS } from '../data/citykinds.js';
import { cellRect, bigCenter, bigSizeAt } from '../game/city/cells.js';
import { RELIEF } from '../game/relief.js';
import { damageStage, hpDamage, RUINED } from './damage3d.js';

const TAU = Math.PI * 2;
const TILE = BALANCE.map.tile;
const FLAT = new Set(FLAT_KINDS);
// Formen (Fragment-Shader)
export const SOFT = 0; // weich, gleichmäßig (Licht, Blitz, Schein)
const LIT = 1; // weiche Schwade, zur Sonne hin hell (Rauchsäulen)
const PUFF = 2; // Wolke mit festerem Rand (Feuerball, Explosionsrauch, Flakwolke)
export const FLAME = 3; // Flammenzunge vom Fuß A zur Spitze B
export const CHUNK = 4; // Brocken: Rechteck 2r × 1,2r
const LINE = 5; // Strich mit runden Enden, Breite von A nach B verlaufend
export const DISC = 6; // Scheibe mit hartem Rand (Glut, Funken des Feuers)
export const SMOKE = 7; // weiche Rauchwolke mit Rauschrand und Licht von der Sonne (Detail „Mittel“/„Hoch“, softFx); Drehung = Muster
const FX = BALANCE.fx3d;
const WATER_FX = BALANCE.water3d;
// Leuchtarten (Attribut aEmit.x; Faktor je Art aus BALANCE.post3d.emit): 0 leuchtet nicht (Rauch, Staub, Erdklumpen, Brocken, Nebelwände, Gischt)
export const EMIT = { none: 0, fire: 1, flash: 2, tracer: 3 };

const START = 4096; // Teilchen zu Beginn (50 Explosionen ≈ 1 500); wächst bei Bedarf (verdoppelt, neue Geometrie)
// Tiefenversatz zum Betrachter (Welt-px) je Effekt: Feuerball vor der getroffenen Einheit, Rauch vor dem eigenen Dach
const BIAS = { explosion: 24, line: 4, intercept: 10, muzzle: 8, shell: 6, unit: 16, low: 0.8, column: 8, flare: 10 };
const JET_H = BALANCE.jets.lift; // Flughöhe der Jets (Täuschkörper starten dort)

/** Zahl als GLSL-Fließkommazahl (immer mit Punkt). */
const glf = (x) => x.toFixed(3);

const VS = `
attribute vec4 aA;   // Anfang: Welt x, y, Höhe; Deckkraft-Anteil am Anfang (Strich)
attribute vec3 aB;   // Ende: Welt x, y, Höhe
attribute vec4 aOff; // Versatz in der Bildebene (Welt-px, y nach oben) an A (xy) und B (zw)
attribute vec4 aW;   // Halbbreite an A, an B, Verlängerung über die Enden, Drehung (Fleck ohne Länge)
attribute vec4 aCol; // Farbe 0–1, Deckkraft
attribute vec2 aKind; // Form, Tiefenversatz zum Betrachter (Welt-px)
attribute vec2 aEmit; // Leuchtart (EMIT), Gewicht 0 … 1
uniform vec2 uL;     // Sonne in der Bildebene (Einheitsvektor, y nach oben)
uniform float uPx;   // ein Gerätepixel in Welt-px (Kantenglättung)
varying vec2 vUv;
varying vec2 vL;
varying vec2 vW;
varying vec4 vCol;
varying float vAlong;
varying float vT;
varying float vLen;
varying float vKind;
varying float vA0;
varying float vSeed;
varying vec2 vEmit;
void main() {
  vSeed = aW.w;
  vEmit = aEmit;
  vec4 a = modelViewMatrix * vec4(aA.xyz, 1.0);
  a.xy += aOff.xy;
  vec4 b = modelViewMatrix * vec4(aB, 1.0);
  b.xy += aOff.zw;
  vec2 d = b.xy - a.xy;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(cos(aW.w), sin(aW.w));
  vec2 nrm = vec2(-dir.y, dir.x);
  bool edge = (aKind.x > 2.5 && aKind.x < 3.5) || (aKind.x > 4.5 && aKind.x < 5.5); // Flamme, Strich: Rand für die Glättung
  float m = edge ? uPx : 0.0;
  float hw = max(aW.x, aW.y) + m;
  float ext = aW.z + m;
  float along = mix(-ext, len + ext, position.x);
  float across = position.y * hw;
  float u = len > 1e-4 ? clamp(along / len, 0.0, 1.0) : 0.0;
  gl_Position = projectionMatrix * vec4(a.xy + dir * along + nrm * across, mix(a.z, b.z, u) + aKind.y, 1.0);
  vUv = vec2(along - len * 0.5, across) / max(aW.x, 1e-4);
  vL = vec2(dot(uL, dir), dot(uL, nrm));
  vW = aW.xy;
  vCol = aCol;
  vAlong = along;
  vT = across;
  vLen = len;
  vKind = aKind.x;
  vA0 = aA.w;
}`;

const FS = `
uniform float uPx;
uniform vec4 uEmit; // Helligkeitsfaktor je Leuchtart: x (keine) 1, y Feuer, z Blitz, w Leuchtspur; ohne HDR alle 1
uniform vec3 uMoodInv; // Kehrwert der Multiplikation der Lichtstimmung (nur bei HDR, sonst 1): Leuchtendes behält seine Farbe
uniform vec3 uFireLit; // Feuerschein von unten im weichen Rauch (Farbe × Stärke nach Tageszeit, BALANCE.fx3d.fireLit)
varying vec2 vUv;
varying vec2 vL;
varying vec2 vW;
varying vec4 vCol;
varying float vAlong;
varying float vT;
varying float vLen;
varying float vKind;
varying float vA0;
varying float vSeed;
varying vec2 vEmit;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float a = 0.0;
  vec3 c = vCol.rgb;
  int k = int(vKind + 0.5);
  if (k <= 2) {
    float r = length(vUv);
    if (r >= 1.0) discard;
    if (k == 0) a = r < 0.45 ? mix(1.0, 0.62, r / 0.45) : mix(0.62, 0.0, (r - 0.45) / 0.55);
    else {
      // wie dot() in fx.js: helle Mitte zur Sonne hin versetzt, Farbe in der Mitte, dunkler Rand
      bool puff = k == 2;
      float rl = clamp(length(vUv - vL * 0.27) / 1.27, 0.0, 1.0);
      vec3 lc = c + (1.0 - c) * (puff ? 0.38 : 0.32);
      vec3 dc = c * (puff ? 0.66 : 0.72);
      c = rl < 0.5 ? mix(lc, c, rl / 0.5) : mix(c, dc, clamp((rl - 0.5) / (puff ? 0.34 : 0.32), 0.0, 1.0));
      if (puff) a = r < 0.84 ? mix(1.0, 0.95, r / 0.84) : r < 0.93 ? mix(0.95, 0.5, (r - 0.84) / 0.09) : mix(0.5, 0.0, (r - 0.93) / 0.07);
      else a = r < 0.5 ? mix(1.0, 0.92, r / 0.5) : r < 0.82 ? mix(0.92, 0.5, (r - 0.5) / 0.32) : mix(0.5, 0.0, (r - 0.82) / 0.18);
    }
  } else if (k == 3) {
    // Flammenzunge: Umriss der gemalten Zunge (quadratische Kurven vom Fuß zur Spitze), unten am breitesten
    float u = vAlong / max(vLen, 1e-4);
    if (u < 0.0 || u > 1.0) discard;
    // (Paket FX) weicher Kern statt harter Dreieckskante: gefederter Rand, Flackern zur Seite, die Spitze löst sich auf
    float hw = vW.x * pow(max(0.0, 1.0 - pow(u, 2.2)), 0.9);
    float fs = vW.x * 37.0;
    float wob = (vnoise(vec2(u * 3.2 + fs, fs * 0.31)) - 0.5) * 0.36 * vW.x * u;
    a = 1.0 - smoothstep(hw * 0.3 - uPx, hw + uPx, abs(vT - wob));
    a *= 1.0 - 0.7 * smoothstep(0.6, 1.0, u);
  } else if (k == 4) {
    if (abs(vUv.x) > 1.0 || abs(vUv.y) > 0.6) discard;
    a = 1.0;
  } else if (k == 5) {
    float u = clamp(vAlong / max(vLen, 1e-4), 0.0, 1.0);
    float hw = mix(vW.x, vW.y, u);
    float hv = max(hw, 0.5 * uPx); // dünner als ein halbes Gerätepixel: blasser statt flimmernd
    float dx = vAlong < 0.0 ? -vAlong : max(0.0, vAlong - vLen);
    float d = length(vec2(dx, vT));
    a = (1.0 - smoothstep(hv - 0.5 * uPx, hv + 0.5 * uPx, d)) * (hw / hv) * mix(vA0, 1.0, u);
  } else if (k == 7) {
    // weiche Rauchwolke: Rand und Dichte aus zwei Lagen Rauschen, zur Sonne hin hell, unten dunkler; über Feuer von unten orange angeleuchtet
    float r = length(vUv);
    if (r >= 1.0) discard;
    vec2 q = vUv * 2.3 + vec2(vSeed * 3.7, vSeed * 1.9);
    float n = vnoise(q) * 0.62 + vnoise(q * 2.2 + 5.0) * 0.38;
    float e = r + (n - 0.5) * 0.6;
    a = (1.0 - smoothstep(0.25, 0.98, e)) * (0.7 + 0.6 * n);
    float lit = clamp(0.5 + dot(vUv, vL) * 0.55 + (n - 0.5) * 0.45, 0.0, 1.0);
    c = mix(c * ${glf(1 - FX.plume.lit * 1.25)}, c + (1.0 - c) * ${glf(FX.plume.lit)}, lit); // Sonnenseite hell, Schattenseite dunkel (BALANCE.fx3d.plume.lit)
    if (vA0 > 0.001) {
      float upY = vUv.x * sin(vSeed) + vUv.y * cos(vSeed); // Höhe in der Bildebene (−1 unten … +1 oben)
      float below = smoothstep(0.55, -0.75, upY) * (0.65 + 0.35 * n);
      c += uFireLit * (vA0 * below) * uEmit.y * uMoodInv; // bei HDR über BALANCE.post3d.emit.fire und ohne Nacht-Blaufärbung
    }
  } else {
    float r = length(vUv);
    a = 1.0 - smoothstep(1.0 - uPx / max(vW.x, 1e-4), 1.0, r);
  }
  a *= vCol.a;
  if (a < 0.004) discard;
  float em = vEmit.x < 0.5 ? 1.0 : vEmit.x < 1.5 ? uEmit.y : vEmit.x < 2.5 ? uEmit.z : uEmit.w;
  c *= 1.0 + (em - 1.0) * vEmit.y; // Leuchten: nur die Farbe über 1 heben, nie die Deckkraft (ohne HDR em = 1: exakt c)
  if (vEmit.x > 0.5) c *= mix(vec3(1.0), uMoodInv, vEmit.y); // Lichtquellen nimmt die Stimmung (z. B. Blau der Nacht) nicht die Farbe
  gl_FragColor = vec4(c * a, a); // vormultipliert, Mischung ONE, ONE_MINUS_SRC_ALPHA
}`;

const cols = new Map();
/** Farbe '#rrggbb' oder [r, g, b] (0–255) → [r, g, b] 0–1 (zwischengespeichert für Texte). */
function rgb01(col) {
  if (typeof col !== 'string') return [col[0] / 255, col[1] / 255, col[2] / 255];
  let c = cols.get(col);
  if (!c) {
    const n = parseInt(col.slice(1), 16);
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    cols.set(col, c);
  }
  return c;
}

// Felder je Teilchen (Reihenfolge wie die Attribute)
const LAYOUT = [['aA', 4], ['aB', 3], ['aOff', 4], ['aW', 4], ['aCol', 4], ['aKind', 2], ['aEmit', 2]];
const STRIDE = LAYOUT.reduce((s, [, n]) => s + n, 0);

export class Fx3D {
  constructor() {
    this.smoke = 1; // Detail (3D): Anteil der Schwaden je Rauch- und Dampfsäule, BALANCE.detail3d.levels[…].smoke
    this.soft = true; // Detail (3D): weicher Rauch (Form SMOKE) statt gemalter Schwaden, levels[…].softFx
    this.after = 1; // Detail (3D): Anteil der Nachwirkungen von Einschlägen, levels[…].after (0 = keine)
    this.time = 0; // Spielzeit dieses Bildes (s)
    this.mem = new Map(); // gesehene Einschläge (Effekt → { x, y, h, S, t0, seed }) für Nachrauch, Staub und Erdklumpen
    this.ruinBursts = []; // aktive Stufenwechsel- und Einsturz-Ereignisse aus renderer.damageEvents (BALANCE.fx3d.ruin)
    this.cap = 0;
    this.stage = null; // Teilchen dieses Bildes in Malreihenfolge (STRIDE Zahlen je Teilchen)
    this.n = 0;
    this.groups = []; // { z, start } je Effektbild, z = Tiefe (Bildraum, größer = näher)
    this.M = new THREE.Matrix4(); // Welt (x, y, Höhe) → Bildraum der Kamera
    this.ax = this.ay = this.ah = 0; // Fußpunkt der aktuellen Gruppe
    this.bias = 0;
    this.hdr = false; // je Bild vom Renderer gesetzt (renderer.hdr): nur dann heben die Leuchtarten über 1
    this.night = 0; // je Bild vom Renderer gesetzt (renderer.night3d, 0 Tag … 1 Nacht): Stärke des Feuerscheins im Rauch
    this.moodMult = null; // je Bild vom Renderer gesetzt: Multiplikation der Lichtstimmung [r, g, b] 0 … 255 (render/mood.js MOODS), null = keine
    this.emit = 0; // Leuchtart (EMIT) der folgenden Teilchen, glow() setzt sie, group() löscht sie
    this.emitW = 1; // Gewicht 0 … 1 der Leuchtart
    this.zoom = 1;
    this.box = [0, 0, 0, 0]; // Umriss aller Teilchen in der Bildebene (Welt-px): links, unten, rechts, oben
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uL: { value: new THREE.Vector2(0.6, 0.8) },
        uPx: { value: 1 },
        uEmit: { value: new THREE.Vector4(1, 1, 1, 1) },
        uMoodInv: { value: new THREE.Vector3(1, 1, 1) },
        uFireLit: { value: new THREE.Vector3(0, 0, 0) },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
    });
    this.geometry = null;
    this.mesh = new THREE.Mesh(undefined, this.material);
    this.grow(START);
    this.mesh.frustumCulled = false;
    this.mesh.name = 'effekte';
  }

  /**
   * Platz für mindestens n Teilchen (Inhalt dieses Bildes bleibt). Neue Geometrie statt neuer Attribute: three merkt sich die
   * Instanzzahl einer Geometrie beim ersten Zeichnen (_maxInstanceCount) und zeichnete sonst nie mehr als die alte Größe.
   */
  grow(n) {
    let cap = this.cap || START;
    while (cap < n) cap *= 2;
    if (cap === this.cap) return;
    const old = this.stage;
    this.stage = new Float32Array(cap * STRIDE);
    if (old) this.stage.set(old.subarray(0, this.n * STRIDE));
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.attrs = LAYOUT.map(([name, k]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    });
    geo.instanceCount = 0;
    this.geometry?.dispose();
    this.geometry = geo;
    this.mesh.geometry = geo;
    this.cap = cap;
  }

  /**
   * Neues Bild. cam3, root: three-Kamera (syncIsoCamera) und Wurzelgruppe des Meshs; zoom und dpr der Kamera bzw. Leinwand;
   * light: Sonne in Weltrichtung [x, y, Höhe] (Renderer.lightVec), in die Bildebene gedreht für die beleuchteten Schwaden.
   */
  begin(cam3, root, zoom, dpr, light, time = 0) {
    if (time < this.time) {
      this.mem.clear(); // neue Partie oder geladener Spielstand
      this.ruinBursts.length = 0;
    }
    this.time = time;
    this.M.multiplyMatrices(cam3.matrixWorldInverse, root.matrixWorld);
    this.zoom = zoom || 1;
    this.n = 0;
    this.groups.length = 0;
    this.emit = 0;
    const E = BALANCE.post3d.emit;
    this.material.uniforms.uEmit.value.set(1, this.hdr ? E.fire : 1, this.hdr ? E.flash : 1, this.hdr ? E.tracer : 1);
    // Die Lichtstimmung multipliziert nach den Effekten das ganze Bild (Nacht bläulich, Abend rötlich). Leuchtendes ist Lichtquelle,
    // keine beleuchtete Fläche: bei HDR teilt der Shader die Multiplikation vorher heraus (gewichtet wie das Leuchten); ohne HDR 1, pixelgleich.
    const m = this.hdr && this.moodMult ? this.moodMult : null;
    this.material.uniforms.uMoodInv.value.set(m ? 255 / Math.max(1, m[0]) : 1, m ? 255 / Math.max(1, m[1]) : 1, m ? 255 / Math.max(1, m[2]) : 1);
    const FL = FX.fireLit;
    const fk = FL.day + (FL.night - FL.day) * clamp(this.night, 0, 1);
    this.material.uniforms.uFireLit.value.set((FL.color[0] / 255) * fk, (FL.color[1] / 255) * fk, (FL.color[2] / 255) * fk);
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
    this.material.uniforms.uPx.value = 1 / (this.zoom * (dpr || 1));
    if (light) {
      const [x, y] = this.view(light[0], light[1], light[2], true);
      const l = Math.hypot(x, y) || 1;
      this.material.uniforms.uL.value.set(x / l, y / l);
    }
  }

  /** Weltpunkt (x, y, Höhe) im Bildraum: [rechts, oben, zum Betrachter] in Welt-px; dir: nur Richtung (ohne Verschiebung). */
  view(x, y, h, dir = false) {
    const e = this.M.elements;
    const w = dir ? 0 : 1;
    return [e[0] * x + e[4] * y + e[8] * h + e[12] * w, e[1] * x + e[5] * y + e[9] * h + e[13] * w, e[2] * x + e[6] * y + e[10] * h + e[14] * w];
  }

  /** Neue Gruppe (ein Effektbild) am Fußpunkt (x, y, Höhe h), um bias Welt-px zum Betrachter gerückt. */
  group(x, y, h, bias = 0) {
    this.anchor(x, y, h);
    this.bias = bias;
    this.glow(EMIT.none);
    this.groups.push({ z: this.view(x, y, h)[2] + bias, start: this.n });
  }

  /** Leuchtart (EMIT) und Gewicht 0 … 1 für die folgenden Teilchen (bis zum nächsten glow oder group); EMIT.none = nicht leuchtend. */
  glow(kind, w = 1) {
    this.emit = kind;
    this.emitW = kind ? w : 0;
  }

  /** Fußpunkt für die folgenden Flecken und Striche wechseln, ohne neue Gruppe. */
  anchor(x, y, h) {
    this.ax = x;
    this.ay = y;
    this.ah = h;
  }

  /** Ein Teilchen roh anhängen (siehe Attribute im Vertex-Shader). */
  push(ax, ay, ah, a0, bx, by, bh, oax, oay, obx, oby, w0, w1, ext, rot, col, a, kind) {
    if (!(a > 0.004)) return;
    if (this.n >= this.cap) this.grow(this.n + 1);
    const c = rgb01(col);
    const r = Math.max(w0, w1, ext); // Umriss: beide Enden mit Versatz, um die halbe Breite erweitert
    const b = this.box;
    for (const [x, y, h, ox, oy] of [[ax, ay, ah, oax, oay], [bx, by, bh, obx, oby]]) {
      const [vx, vy] = this.view(x, y, h);
      b[0] = Math.min(b[0], vx + ox - r);
      b[1] = Math.min(b[1], vy + oy - r);
      b[2] = Math.max(b[2], vx + ox + r);
      b[3] = Math.max(b[3], vy + oy + r);
    }
    const s = this.stage;
    let i = this.n * STRIDE;
    s[i++] = ax; s[i++] = ay; s[i++] = ah; s[i++] = a0;
    s[i++] = bx; s[i++] = by; s[i++] = bh;
    s[i++] = oax; s[i++] = oay; s[i++] = obx; s[i++] = oby;
    s[i++] = w0; s[i++] = w1; s[i++] = ext; s[i++] = rot;
    s[i++] = c[0]; s[i++] = c[1]; s[i++] = c[2]; s[i++] = Math.min(1, a);
    s[i++] = kind; s[i++] = this.bias;
    s[i++] = this.emit; s[i++] = this.emitW;
    this.n++;
  }

  /** Fleck am Fußpunkt, Versatz (ox rechts, oy oben) und Halbmesser r in Welt-px, Deckkraft a, Form kind, Drehung rot (Bildebene), fireLit (0 … 1 für Form SMOKE). */
  blob(col, ox, oy, r, a, kind = SOFT, rot = 0, fireLit = 0) {
    if (!(r > 0)) return;
    this.push(this.ax, this.ay, this.ah, fireLit, this.ax, this.ay, this.ah, ox, oy, ox, oy, r, r, r, rot, col, a, kind);
  }

  /** Strich in der Bildebene am Fußpunkt von (x1, y1) nach (x2, y2); Halbbreiten w0, w1; a0 = Deckkraft-Anteil am Anfang. */
  line(col, x1, y1, x2, y2, w0, w1, a, kind = LINE, ext = null, a0 = 1) {
    const { ax, ay, ah } = this;
    this.push(ax, ay, ah, a0, ax, ay, ah, x1, y1, x2, y2, w0, w1, ext ?? (kind === LINE ? Math.max(w0, w1) : 0), 0, col, a, kind);
  }

  /** Strich zwischen zwei Weltpunkten P, Q = [x, y, Höhe] (Leuchtspur, Rauchspur). */
  seg(col, P, Q, w0, w1, a, ext = null, a0 = 1) {
    this.push(P[0], P[1], P[2], a0, Q[0], Q[1], Q[2], 0, 0, 0, 0, w0, w1, ext ?? Math.max(w0, w1), 0, col, a, LINE);
  }

  /** Bild fertig: Gruppen von hinten nach vorn in die Instanzpuffer kopieren. */
  end() {
    const G = this.groups;
    const n = this.n;
    const ends = G.map((g, i) => (i + 1 < G.length ? G[i + 1].start : n));
    const order = G.map((_, i) => i).sort((a, b) => G[a].z - G[b].z || a - b);
    const src = this.stage;
    const dst = this.attrs.map((a) => a.array);
    let j = 0;
    for (const gi of order) {
      for (let p = G[gi].start; p < ends[gi]; p++, j++) {
        let i = p * STRIDE;
        for (let f = 0; f < LAYOUT.length; f++) {
          const k = LAYOUT[f][1];
          const d = dst[f];
          const o = j * k;
          for (let q = 0; q < k; q++) d[o + q] = src[i++];
        }
      }
    }
    for (let f = 0; f < this.attrs.length; f++) {
      const a = this.attrs[f];
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(1, j) * LAYOUT[f][1]);
      a.needsUpdate = true;
    }
    this.geometry.instanceCount = j;
    this.mesh.visible = j > 0;
  }

  /**
   * Rechteck der Teilchen in Gerätepixeln der Leinwand ({ x, y, w, h }, auf die Leinwand beschnitten) oder null: nur dieser Teil des
   * three-Bildes wird in die 2D-Leinwand kopiert. viewW, viewH: Bildgröße in CSS-Pixeln, dpr: Pixeldichte.
   */
  rect(viewW, viewH, dpr) {
    if (!this.count) return null;
    const [l, b, r, t] = this.box;
    const z = this.zoom;
    const x0 = Math.max(0, Math.floor((l * z + viewW / 2) * dpr) - 2);
    const x1 = Math.min(Math.round(viewW * dpr), Math.ceil((r * z + viewW / 2) * dpr) + 2);
    const y0 = Math.max(0, Math.floor((viewH / 2 - t * z) * dpr) - 2);
    const y1 = Math.min(Math.round(viewH * dpr), Math.ceil((viewH / 2 - b * z) * dpr) + 2);
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }

  /** Teilchen dieses Bildes (Messung, Prüfskript). */
  get count() {
    return this.geometry.instanceCount;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ---------- Effekte (Maße wie die Iso-Maler in fx.js, Bildschirm-y nach unten → oy nach oben) ----------

const lerp3 = (P, Q, t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, P[2] + (Q[2] - P[2]) * t];
/** Bildschirm-px (CSS) → Welt-px bei diesem Zoom. */
const wpx = (fx, px) => px / fx.zoom;

/** Flugbahn von Funken und Brocken wie arc in explosionUp: [rechts, oben] nach t (0–1). */
const arc = (v, up, t, sp, S) => [Math.cos(v.a) * v.v * t * sp * S, -(-up * t * 46 + 40 * t * t) * S];

/** Liegt der Einschlagort (x, y) im Wasser (unter dem Wasserspiegel und nicht auf einer intakten Brücke)? */
export function isWaterImpact(relief, x, y, onBridge = false) {
  return !onBridge && !!relief && relief.heightAt(x, y) < RELIEF.water;
}

/** Art der Einschlagswirkung: 'splash' (Fontäne und Gischt) im Wasser, sonst 'land' (Erdklumpen und Staub). */
export function impactKind(relief, x, y, onBridge = false) {
  return isWaterImpact(relief, x, y, onBridge) ? 'splash' : 'land';
}

/** Explosion (explosionUp): an Land Rauch, Blitz, Feuerball, Brocken, Funken; im Wasser Fontäne und Gischt statt Brocken und Staub. */
function explosion3d(fx, e, k, h, wet = false) {
  const S = SIZE[e.snd] ?? 1;
  const P = partsOf(e);
  const q = ease(k);
  fx.group(e.x, e.y, h, BIAS.explosion * S);
  const cy = S * (5 + 15 * q); // Mitte des Feuerballs über dem Boden
  if (fx.after > 0 && !fx.mem.has(e)) fx.mem.set(e, { x: e.x, y: e.y, h, S, t0: fx.time - e.t, seed: hashSeed(e.x, e.y), water: wet });
  if (wet) {
    // Einschlag im Wasser: kurzes Aufblitzen, hohe weiße Wasserfontäne und Gischt statt dunklem Rauch und Erdbrocken
    const kind = fx.soft ? SMOKE : LIT;
    const baseA = Math.pow(1 - k, 0.85) * Math.min(1, k * 8 + 0.25);
    fx.glow(EMIT.none);
    for (let i = 0; i < P.smoke.length; i++) {
      const s = P.smoke[i];
      const d = S * (4 + 18 * q) * s.d;
      const lift = S * (8 + 26 * q) * (0.45 + s.up * 0.55);
      fx.blob(i % 2 ? '#d9edf4' : '#eef7fa', Math.cos(s.a) * d, lift - Math.sin(s.a) * d * 0.35, S * (6 + 12 * q) * s.s, 0.62 * baseA, kind, s.a);
    }
    // zentrale Fontänensäule aus aufsteigenden Wasserstrahlen und Tropfen
    const w = wpx(fx, Math.max(0.9, 1.8 * S)) / 2;
    const t0 = Math.max(0, k - 0.14);
    for (let i = 0; i < P.sparks.length; i++) {
      const sp = P.sparks[i];
      const spUp = (0.85 + sp.up * 0.9) * 1.45;
      const [ax, ay] = arc(sp, spUp, t0, 22, S);
      const [bx, by] = arc(sp, spUp, k, 22, S);
      const ayc = Math.max(0, ay);
      const byc = Math.max(0, by);
      fx.line(i % 2 ? [232, 246, 252] : [202, 232, 242], ax, ayc, bx, byc, w * 1.5, w * 0.8, 0.88 * (1 - k * 0.75), LINE, null, 0.35);
      if (by > 2) fx.blob('#f2fafd', bx, byc, S * (1.5 + sp.v * 1.4) * (1 - k * 0.4), 0.82 * (1 - k * 0.7), DISC);
    }
    fx.glow(EMIT.flash, 0.55);
    if (k < 0.18) fx.blob('#eef9ff', 0, S * 8, S * (11 + 12 * k), (1 - k / 0.18) * 0.85);
    fx.glow(EMIT.none);
    return;
  }
  for (const s of P.smoke) {
    const d = S * (4 + 13 * q) * s.d;
    const soft = fx.soft;
    fx.blob('#3b3733', Math.cos(s.a) * d + k * S * 7, cy + S * (5 + 16 * k) * (0.4 + s.up * 0.6) - Math.sin(s.a) * d * 0.45, S * (7 + 14 * q) * s.s * (soft ? 1.3 : 1), smokeIn(k), soft ? SMOKE : PUFF, s.a);
  }
  fx.glow(EMIT.flash); // Blitz
  if (k < 0.25) fx.blob('#fff6d8', 0, cy, S * (16 + 20 * k), 1 - k / 0.25);
  P.fire.forEach((fl, i) => {
    const d = S * (2 + 10 * q) * fl.d;
    fx.glow(EMIT.fire, clamp(1 - (k * 5 + (i % 3) * 0.5) / 4, 0, 1)); // Feuerball: heiße Stufen der Farbleiter leuchten, abgekühlte nicht
    fx.blob(fireCol(k, i), Math.cos(fl.a) * d, cy - Math.sin(fl.a) * d * 0.6 + fl.up * S * 5 * q, S * (4.5 + 7 * q) * fl.s, 0.95 * Math.pow(1 - k, 1.2), PUFF);
  });
  fx.glow(EMIT.fire); // heißer Kern
  if (k < 0.4) fx.blob('#fff3c0', 0, cy, S * (5 + 5 * k), 1 - k / 0.4);
  fx.glow(EMIT.none); // Brocken
  if (S >= 1) {
    const a = Math.min(1, (1 - k) * 2.5) * clamp((k - 0.06) * 12, 0, 1); // erst nach dem Blitz sichtbar
    for (const d of P.debris) {
      const [dx, dy] = arc(d, d.up * 1.2, k, 56, S);
      fx.blob('#2a2622', dx, cy + dy, 1.4 * S * d.s, a, CHUNK, -(d.r + k * 9 * d.v));
    }
  }
  if (k <= 0.85) {
    const w = wpx(fx, Math.max(0.6, 1.1 * S)) / 2;
    const a = (1 - k / 0.85) * 0.95;
    const t0 = Math.max(0, k - 0.08);
    fx.glow(EMIT.flash); // Funken
    for (const sp of P.sparks) {
      const [ax, ay] = arc(sp, sp.up, t0, 52, S);
      const [bx, by] = arc(sp, sp.up, k, 52, S);
      fx.line([255, 214, 130], ax, cy + ay, bx, cy + by, w, w, a);
    }
  }
}

/** Leuchtspur (tracer in fx.js) von P nach Q (Weltpunkte): Schweif und glühender Kopf; pw = ein Bildschirm-px in Welt-px. */
function tracer3d(fx, P, Q, k, pw, flak) {
  const h = Math.min(1, k * 1.35);
  const t0 = Math.max(0, h - 0.45);
  const A = lerp3(P, Q, t0);
  const B = lerp3(P, Q, h);
  fx.glow(EMIT.tracer, 0.6); // Schweif
  fx.seg(flak ? [255, 96, 40] : [255, 176, 64], A, B, 1.7 * pw, 1.7 * pw, 0.38);
  fx.glow(EMIT.tracer); // glühender Kopf
  fx.seg(flak ? [255, 206, 160] : [255, 248, 214], lerp3(P, Q, t0 + (h - t0) * 0.45), B, 0.65 * pw, 0.65 * pw, flak ? 0.95 : 0.97);
}

/** Rauchband (ribbon in fx.js) entlang der Weltpunkte pts (ältester zuerst): hinten breit und durchsichtig, vorn schmal und dichter. */
function ribbon3d(fx, pts, w0, w1, a) {
  const n = pts.length;
  if (n < 2) return;
  const al = (u, v) => (u < 0.6 ? (v * 0.55 * u) / 0.6 : v * (0.55 + (0.45 * (u - 0.6)) / 0.4)); // Verlauf 0 → 0,55 → 1
  for (const [kk, v] of [[1.9, a * 0.3], [1, a]]) {
    for (let i = 0; i + 1 < n; i++) {
      const u0 = i / (n - 1);
      const u1 = (i + 1) / (n - 1);
      const b = al(u1, v);
      if (b <= 0.004) continue;
      const c = u1 < 1 ? [214, 211, 204] : [236, 233, 226];
      fx.seg(c, pts[i], pts[i + 1], ((w0 + (w1 - w0) * u0) * kk) / 2, ((w0 + (w1 - w0) * u1) * kk) / 2, b, 0, al(u0, v) / b);
    }
  }
}

/** Geschoss im Direktschuss (projectile): Kanone als dicke Leuchtspur, Rakete mit Rauchspur, Feuerstrahl und hellem Kopf. */
function projectile3d(fx, P, Q, k, pw, snd) {
  if (!MISSILE.test(snd ?? '')) return tracer3d(fx, P, Q, k, pw * 1.35, false);
  const h = Math.min(1, k * 1.15);
  ribbon3d(fx, [lerp3(P, Q, Math.max(0, h - 0.8)), lerp3(P, Q, Math.max(0, h - 0.35)), lerp3(P, Q, h)], 7 * pw, 1.6 * pw, 0.75 * (1 - k * 0.5));
  const H = lerp3(P, Q, h);
  fx.glow(EMIT.tracer); // Raketenflamme und Kopf
  fx.seg([255, 170, 60], lerp3(P, Q, Math.max(0, h - 0.06)), H, 1.1 * pw, 1.1 * pw, 0.9);
  fx.anchor(H[0], H[1], H[2]);
  fx.blob('#fff0c0', 0, 0, 3.4 * pw, 1);
}

/** Mündungsfeuer (muzzle): Schein, Stern aus Flammenspitzen in Schussrichtung (vx, vy in der Bildebene, null = nach oben), Kern. */
function muzzle3d(fx, k, s, vx, vy) {
  const a = 1 - k;
  fx.glow(EMIT.flash, 0.6); // Schein
  fx.blob('#ffcf70', 0, 0, s * 2.2, 0.55 * a);
  fx.glow(EMIT.flash);
  const ang = vx === null ? Math.PI / 2 : Math.atan2(vy, vx);
  const L = s * (1.7 - 0.6 * k);
  for (const [g, l] of [[ang, 1.8], [ang + 0.75, 0.8], [ang - 0.75, 0.8], [ang + 2, 0.45], [ang - 2, 0.45]]) {
    fx.line([255, 222, 130], 0, 0, Math.cos(g) * L * l, Math.sin(g) * L * l, s * 0.35, 0, a, LINE, 0);
  }
  fx.blob('#fffbe8', 0, 0, s * 0.7, a);
}

/** Abfangen (intercept): Flakwolke, Blitz, Kern, Splitter; s = Größe, pw = Strichbreite in Welt-px. */
function intercept3d(fx, k, s, pw) {
  const a = 1 - k;
  const g = ease(Math.min(1, k * 2));
  fx.blob('#34312e', k * s * 0.5, k * s * 0.4, s * (0.7 + 1.1 * g), 0.85 * clamp(k * 6, 0, 1) * Math.pow(a, 0.6), PUFF);
  fx.glow(EMIT.flash); // Blitz, Kern und Splitter (die Flakwolke davor leuchtet nicht)
  if (k < 0.35) fx.blob('#fff6d8', 0, 0, s * (1.1 + k * 1.4), 1 - k / 0.35);
  if (k < 0.2) fx.blob('#ffc65a', 0, 0, s * 0.55, 1 - k / 0.2);
  for (let i = 0; i < 7; i++) {
    const gg = (i / 7) * TAU + 0.4;
    const d0 = s * (0.4 + 1.6 * k);
    const d1 = d0 + s * 0.35;
    const dy = k * k * s;
    fx.line([255, 214, 150], Math.cos(gg) * d0, -(Math.sin(gg) * d0 + dy), Math.cos(gg) * d1, -(Math.sin(gg) * d1 + dy), pw / 2, pw / 2, a);
  }
}

/**
 * Ein Effekt aus game.effects (wie drawEffectUp): explosion, tracer, shell, intercept, muzzle. ground(x, y) = Höhe des Bodens
 * (Gelände, auf einer Brücke ihre Fahrbahn), isWater(x, y) = true, wenn der Einschlagort im Wasser liegt (Fontäne statt Klumpen).
 */
export function effect3d(fx, e, ground, isWater = null) {
  const k = clamp(e.t / e.life, 0, 1);
  const f = fx.zoom;
  const h = ground(e.x, e.y);
  switch (e.type) {
    case 'explosion': {
      const wet = typeof isWater === 'function' ? !!isWater(e.x, e.y) : !!isWater;
      explosion3d(fx, e, k, h, wet);
      break;
    }
    case 'tracer':
    case 'shell': {
      const x2 = e.x2 ?? e.x;
      const y2 = e.y2 ?? e.y;
      const P = [e.x, e.y, h + GUN_H];
      const Q = [x2, y2, ground(x2, y2) + HIT_H];
      const pw = wpx(fx, Math.max(0.8, f * 0.9));
      fx.group((P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2, BIAS.line);
      if (e.type === 'shell') projectile3d(fx, P, Q, k, pw, e.snd);
      else tracer3d(fx, P, Q, k, pw, FLAK.test(e.snd ?? ''));
      break;
    }
    case 'flare':
      fx.group(e.x, e.y, h + JET_H, BIAS.flare);
      flare3d(fx, k, e.x + e.y, wpx(fx, Math.max(0.8, f * 0.9)));
      break;
    case 'intercept':
      fx.group(e.x, e.y, h + AIRBURST_H, BIAS.intercept);
      intercept3d(fx, k, 10, wpx(fx, Math.max(0.8, f)));
      break;
    case 'muzzle': {
      const x2 = e.x2 ?? e.x;
      const y2 = e.y2 ?? e.y;
      const p = fx.view(e.x, e.y, h);
      const q = fx.view(x2, y2, ground(x2, y2));
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const far = Math.hypot(dx, dy) * f > 2 && e.snd !== 'mortar';
      fx.group(e.x, e.y, h + GUN_H, BIAS.muzzle);
      muzzle3d(fx, k, 4.2, far ? dx : null, far ? dy : null);
      break;
    }
    default:
      break;
  }
}

/**
 * Täuschkörper (flare, Paket „Wärmesuchraketen“): drei grelle Leuchtkörper fächern vom Flugzeug nach außen und sinken, jeder mit
 * weißer Rauchspur; k = Anteil der Brenndauer, seed streut die Richtung, pw = Strichbreite in Welt-px.
 */
function flare3d(fx, k, seed, pw) {
  const a = 1 - k;
  const g = ease(Math.min(1, k * 1.6));
  const off = (Math.abs(seed) % 97) / 97;
  for (let i = 0; i < 3; i++) {
    const ang = (off + i / 3) * TAU;
    const spread = 48 * g;
    const x = Math.cos(ang) * spread;
    const y = Math.sin(ang) * spread * 0.45 - 60 * k * k; // fächert aus, sinkt immer schneller
    // Rauchspur zurück zum Ausstoßpunkt
    fx.line([236, 233, 226], x * 0.2, -5 * k * k, x, y, 1 * pw, 5 * pw, 0.55 * a, LINE, 0);
    fx.glow(EMIT.tracer, 0.6);
    fx.blob('#ffd98a', x, y, 14 * pw * (0.6 + 0.4 * a), 0.55 * a); // Schein
    fx.glow(EMIT.tracer);
    fx.blob('#fffbe8', x, y, 4 * pw, Math.min(1, a * 1.4)); // glühender Kern
    fx.glow(EMIT.none);
  }
}

/**
 * Wärmesuchrakete im Flug (Paket „Wärmesuchraketen“, game.missiles): Rauchspur hinter dem Kopf, Feuerstrahl, heller Kopf.
 * lift = Höhe des Kopfes über dem Boden (Welt-px, vom Renderer zwischen Schütze und Ziel gemittelt), tailLift = Höhe MISSILE_TRAIL px dahinter.
 */
export const MISSILE_TRAIL = 140; // Länge der Rauchspur (Welt-px)
export function missile3d(fx, m, ground, lift, tailLift = lift) {
  const pw = wpx(fx, Math.max(0.8, fx.zoom * 0.9));
  const H = [m.x, m.y, ground(m.x, m.y) + lift];
  const back = Math.min(m.run, MISSILE_TRAIL);
  const tx = m.x - m.vx * back;
  const ty = m.y - m.vy * back;
  const T = [tx, ty, ground(tx, ty) + tailLift];
  fx.group(H[0], H[1], H[2], BIAS.shell);
  ribbon3d(fx, [T, lerp3(T, H, 0.55), lerp3(T, H, 0.93)], 10 * pw, 2.2 * pw, 0.8);
  fx.glow(EMIT.tracer); // Feuerstrahl und Kopf
  fx.seg([255, 170, 60], lerp3(T, H, back > 0 ? 1 - Math.min(1, 14 / back) : 1), H, 1.8 * pw, 1.4 * pw, 0.95);
  fx.anchor(H[0], H[1], H[2]);
  fx.glow(EMIT.tracer, 0.6);
  fx.blob('#ffcf70', 0, 0, 10 * pw, 0.5);
  fx.glow(EMIT.tracer);
  fx.blob('#fff0c0', 0, 0, 4 * pw, 1);
}

/** Mörsergranate in der Luft (drawShellIso): Bogen über dem Boden, Rauchspur, Glut hinter dem Kopf, dunkler Körper mit Glanz. Bomben fallen aus der Flughöhe. */
export function shell3d(fx, s, ground) {
  const f = s.duration ? clamp(s.t / s.duration, 0, 1) : 0;
  // Bombe (Paket „Bomber“): fällt aus der Flughöhe der Jets, zuerst fast waagrecht mit dem Flugzeug, dann immer steiler (Wurfparabel)
  const lift = s.bomb ? (fi) => BALANCE.jets.lift * (1 - fi * fi) : ARC;
  const pts = [];
  for (let i = 6; i >= 0; i--) {
    const fi = f - i * 0.028;
    if (fi < 0) continue;
    const x = s.sx + (s.tx - s.sx) * fi;
    const y = s.sy + (s.ty - s.sy) * fi;
    pts.push([x, y, ground(x, y) + lift(fi)]);
  }
  if (pts.length < 2) pts.unshift([s.sx, s.sy, ground(s.sx, s.sy) + lift(0)]);
  const H = pts[pts.length - 1];
  const Q = pts[pts.length - 2];
  const u = wpx(fx, Math.max(1, 1.15 * fx.zoom)) * (s.bomb ? 1.9 : 1); // Bombe größer als eine Granate
  fx.group(H[0], H[1], H[2], BIAS.shell);
  if (!s.bomb) ribbon3d(fx, pts, 6 * u, 1.4 * u, 0.6); // Bombe ohne Rauchspur und Glut (kein Treibsatz)
  const ph = fx.view(H[0], H[1], H[2]);
  const pq = fx.view(Q[0], Q[1], Q[2]);
  const l = Math.hypot(ph[0] - pq[0], ph[1] - pq[1]) || 1;
  const cx = (ph[0] - pq[0]) / l; // Flugrichtung in der Bildebene
  const cy = (ph[1] - pq[1]) / l;
  const nx = -cy; // senkrecht dazu (nach oben gedreht)
  const ny = cx;
  fx.anchor(H[0], H[1], H[2]);
  if (!s.bomb) {
    fx.glow(EMIT.tracer, 0.8); // Glut hinter dem Kopf (der dunkle Körper darunter leuchtet nicht)
    fx.blob('#ffc35c', -cx * 2.2 * u, -cy * 2.2 * u, 3.4 * u, 0.9);
    fx.glow(EMIT.none);
  }
  const body = (ox, oy, half, w, col, a) => fx.line(col, ox - cx * half, oy - cy * half, ox + cx * half, oy + cy * half, w, w, a, LINE, w);
  body(0, 0, 1.65 * u, 1.35 * u + wpx(fx, 0.4), [0, 0, 0], 0.65); // Umriss
  body(0, 0, 1.65 * u, 1.35 * u, '#2e302b', 1);
  body(cx * 0.4 * u + nx * 0.5 * u, cy * 0.4 * u + ny * 0.5 * u, 1.2 * u, 0.4 * u, [255, 255, 255], 0.35); // Glanz oben
}

const hashSeed = (x, y) => (Math.imul(Math.round(x) | 0, 73856093) ^ Math.imul(Math.round(y) | 0, 19349663)) >>> 0;

/** Nachwirkungen eines Wassereinschlags: Fontäne aus aufsteigenden Tropfen, Gischt-Wolke und sich ausbreitender Wellenring (nie leuchtend). */
function waterSplashAftermath(fx, m, age, kind) {
  const SP = WATER_FX.splash;
  const S = m.S;
  fx.group(m.x, m.y, m.h, BIAS.column * S);
  // Fontäne: Wasserstrahlen und fallende Tropfen (statt Erdklumpen)
  if (age < SP.life) {
    const rnd = scarRng(m.seed + 1);
    const nj = Math.max(1, Math.round(SP.jets * fx.after));
    const w = wpx(fx, Math.max(0.8, 1.4 * S)) / 2;
    for (let i = 0; i < nj; i++) {
      const a = rnd() * TAU;
      const v = (0.35 + rnd() * 0.75) * S;
      const up = (0.65 + rnd() * 0.65) * SP.up * S;
      const tl = (up / (SP.fall * S)) * 2;
      if (age >= tl) continue;
      const t0 = Math.max(0, age - 0.06);
      const ox0 = Math.cos(a) * v * SP.speed * t0;
      const oy0 = Math.max(0, up * t0 - 0.5 * SP.fall * S * t0 * t0) - Math.sin(a) * v * SP.speed * t0 * 0.35;
      const ox1 = Math.cos(a) * v * SP.speed * age;
      const oy1 = Math.max(0, up * age - 0.5 * SP.fall * S * age * age) - Math.sin(a) * v * SP.speed * age * 0.35;
      const al = Math.min(1, (1 - age / tl) * 2.2) * Math.min(1, (SP.life - age) * 2.5);
      fx.line(i % 2 ? [236, 248, 252] : [196, 228, 240], ox0, Math.max(0, oy0), ox1, Math.max(0, oy1), w * 1.4, w * 0.9, al * 0.85, LINE, null, 0.25);
      fx.blob(i % 3 ? '#eef8fc' : '#cbe6f0', ox1, Math.max(0, oy1), (1.0 + rnd() * 1.1) * Math.min(S, 1.7), al * 0.9, DISC);
    }
  }
  // Gischt-Wolke (statt Nachrauch und Staub)
  const um = age / SP.mistLife;
  if (um < 1) {
    const rnd = scarRng(m.seed);
    const nm = Math.max(1, Math.round(SP.mistPuffs * fx.after));
    const g = ease(um);
    for (let i = 0; i < nm; i++) {
      const a = (i / nm) * TAU + rnd() * 0.9;
      const dist = S * SP.mistReach * g * (0.45 + 0.55 * rnd());
      const up = S * (10 + 26 * g) * (0.5 + 0.5 * rnd());
      const al = SP.mistK * Math.pow(1 - um, 1.35) * Math.min(1, age * 6);
      fx.blob(i % 2 ? '#e3f2f7' : '#f2f9fb', Math.cos(a) * dist, up - Math.sin(a) * dist * 0.4, S * (6 + 11 * g) * (0.75 + 0.45 * rnd()), al, kind, a);
    }
  }
  // Wellen- und Schaumring auf der Wasseroberfläche (flache Gruppe wie Staubring)
  const ur = age / SP.ringLife;
  if (ur < 1) {
    fx.group(m.x, m.y, m.h, BIAS.low);
    const rnd = scarRng(m.seed + 2);
    const nr = Math.max(4, Math.round(8 * fx.after));
    const g = ease(ur);
    for (let i = 0; i < nr; i++) {
      const a = (i / nr) * TAU + rnd() * 0.35;
      const dist = S * (5 + SP.ringReach * g);
      const al = 0.55 * Math.pow(1 - ur, 1.25) * Math.min(1, age * 8);
      fx.blob('#e8f6fa', Math.cos(a) * dist, -Math.sin(a) * dist * 0.5, S * (3.5 + 5.5 * (1 - ur * 0.4)), al, SOFT, a);
    }
  }
}

/**
 * Nachwirkungen der gemerkten Einschläge (nur Bild, Spielzeit fx.time): an Land Erdklumpen, Staubring und Nachrauch;
 * im Wasser (m.water) Fontäne, Gischt und Wellenring (BALANCE.water3d.splash). Anzahl × fx.after (Detailstufe).
 */
export function aftermath3d(fx) {
  const M = fx.mem;
  const SP = WATER_FX.splash;
  const totalLand = Math.max(FX.smoke.life, FX.dust.life, FX.clods.life);
  const totalWater = Math.max(SP.life, SP.mistLife, SP.ringLife);
  for (const [e, m] of M) if (fx.time - m.t0 > (m.water ? totalWater : totalLand) || fx.after <= 0) M.delete(e);
  while (M.size > FX.max) M.delete(M.keys().next().value);
  const kind = fx.soft ? SMOKE : LIT;
  for (const m of M.values()) {
    const age = fx.time - m.t0;
    if (m.water) {
      waterSplashAftermath(fx, m, age, kind);
      continue;
    }
    const S = m.S;
    fx.group(m.x, m.y, m.h, BIAS.column * S);
    // Nachrauch: Schwaden nacheinander, steigen und treiben ab
    let rnd = scarRng(m.seed); // je Teil eigene Folge: sonst sprängen die Formen, wenn ein Teil endet
    const ns = Math.max(1, Math.round(FX.smoke.puffs * fx.after));
    for (let i = 0; i < ns; i++) {
      const a = rnd() * TAU;
      const d = 0.4 + rnd() * 0.6;
      const sz = 0.75 + rnd() * 0.5;
      const lag = i * 0.12;
      const t = age - lag;
      const u = t / (FX.smoke.life - lag);
      if (t <= 0 || u >= 1) continue;
      const g = ease(u);
      const ox = Math.cos(a) * d * S * (6 + 16 * g) + FX.smoke.wind * t * S;
      const oy = S * 20 + FX.smoke.rise * t * (0.7 + 0.3 * sz) * S - Math.sin(a) * d * S * 5;
      const r = S * 10 * sz * (1 + FX.smoke.spread * g);
      const al = FX.smoke.k * Math.pow(1 - u, 1.3) * Math.min(1, t * 4);
      fx.blob(u < 0.15 ? '#3c3834' : u < 0.5 ? '#615c56' : '#8a857e', ox, oy, r, al * (1 - 0.5 * Math.min(1, t)), kind, a); // die ersten Schwaden dicht, dann lockerer
    }
    // Erdklumpen im Bogen, liegen dann kurz und blassen aus
    const C = FX.clods;
    rnd = scarRng(m.seed + 1);
    if (age < C.life) {
      const nc = Math.max(1, Math.round(C.n * fx.after));
      for (let i = 0; i < nc; i++) {
        const a = rnd() * TAU;
        const v = (0.5 + rnd() * 0.7) * S;
        const up = (0.6 + rnd() * 0.6) * C.up * S;
        const tl = up / (C.fall * S) * 2; // Landezeit
        const t = Math.min(age, tl);
        const ox = Math.cos(a) * v * C.speed * t;
        const oy = Math.max(0, up * t - 0.5 * C.fall * S * t * t) - Math.sin(a) * v * C.speed * t * 0.45;
        const al = Math.min(1, (C.life - age) * 3);
        fx.blob(i % 3 ? '#4a3b2b' : '#5f4d38', ox, oy, (0.7 + rnd() * 0.8) * Math.min(S, 1.6), al, CHUNK, a + age * 8 * (age < tl ? 1 : 0));
      }
    }
    // Staubring am Boden: eigene flache Gruppe (kaum zum Betrachter gerückt), damit er Einheiten daneben nicht überdeckt
    const ud = age / FX.dust.life;
    if (ud < 1) {
      fx.group(m.x, m.y, m.h, BIAS.low);
      rnd = scarRng(m.seed + 2);
      const nd = Math.max(1, Math.round(FX.dust.puffs * fx.after));
      const g = ease(ud);
      for (let i = 0; i < nd; i++) {
        const a = (i / nd) * TAU + rnd();
        const dist = S * FX.dust.reach * g * (0.7 + 0.3 * rnd());
        const al = FX.dust.k * Math.pow(1 - ud, 1.2) * Math.min(1, age * 10);
        fx.blob(i % 2 ? '#8d7c64' : '#a3937a', Math.cos(a) * dist, -Math.sin(a) * dist * 0.5 + S * (3 + 6 * g), S * (6 + 10 * g), al, kind, a);
      }
    }
  }
}

/** Feuerschein-Gewicht (0 … 1) einer weichen Rauchschwade in Phase ph (0 am Feuer … 1 oben) über Feuer, brennenden Wracks und Häusern. */
export function fireLitWeight(ph, fire, cfg = FX.fireLit) {
  if (!fire || !cfg || !(cfg.reach > 0) || ph < 0 || ph >= cfg.reach) return 0;
  return Math.pow(1 - ph / cfg.reach, 1.5);
}

/** Rauchsäule (drawSmoke): Schwaden steigen vom Fußpunkt, treiben nach rechts, werden größer und heller. s, k, t, seed wie dort; fire = Feuer darunter. */
function column3d(fx, s, k, t, seed, fire = false) {
  const P = fx.soft ? FX.plume : null; // dichte, geneigte Säule (Paket FX), Niedrig unverändert
  const n = Math.max(2, Math.round((4 + 5 * k) * fx.smoke * (P ? P.puffs : 1)));
  const off = (Math.abs(seed) % 997) / 997;
  const list = [];
  for (let i = 0; i < n; i++) list.push((t * 0.22 + i / n + off) % 1);
  list.sort((a, b) => b - a); // alte (hohe) Schwaden zuerst, die jungen dunklen am Fuß davor
  const soft = fx.soft;
  for (const ph of list) {
    const r = s * (0.6 + (soft ? FX.columnSpread : 1.8) * ph) * (soft ? 1.1 : 1) * (P ? 1 + (P.foot - 1) * (1 - ph) : 1);
    const a = Math.min(0.97, (0.45 + 0.5 * k) * Math.pow(1 - ph, 1.05) * Math.min(1, ph * (soft ? 4 : 7)) * (P ? P.alpha : 1)); // weich: erst über dem Fuß dicht (Feuer bleibt sichtbar)
    const fw = soft ? fireLitWeight(ph, fire) : 0;
    fx.blob(ph < 0.2 ? '#2e2c29' : ph < 0.5 ? '#54504c' : '#8a8782', s * ((P ? P.lean : 2.2) * ph + 0.4 * Math.sin(ph * 6 + off * 40)), s * (P ? P.height : 6.2) * ph, r * 1.25, a, soft ? SMOKE : LIT, off * 50 + Math.floor(t * 0.22 + ph) * 2.3, fw);
  }
}

/** Staub am Bagger (drawDust): ruhiger Kern am Boden, Schwaden quellen auf und steigen ein wenig. */
function dust3d(fx, s, k, t, seed) {
  const off = ((Math.abs(seed) % 997) / 997) * TAU;
  fx.blob('#8f8170', 0, s * 0.1, s * 0.8, 0.7 * k, LIT);
  for (let i = 0; i < 7; i++) {
    const ph = (t * 0.55 + i / 7 + off / TAU) % 1;
    const g = off + i * 0.9;
    const a = 0.85 * k * (1 - ph) * Math.min(1, ph * 5);
    fx.blob(i % 3 === 0 ? '#7e715f' : i % 3 === 1 ? '#a39580' : '#c2b6a2', Math.cos(g) * s * (0.2 + 0.7 * ph), -Math.sin(g) * s * 0.3 + s * 0.8 * ph, s * (0.5 + 0.6 * ph), a, fx.soft ? SMOKE : LIT, g);
  }
}

/** Nebelwand (drawSmokeScreen): helle Schwaden wälzen sich am Ort. */
function screen3d(fx, s, k, t, seed) {
  const off = ((Math.abs(seed) % 997) / 997) * TAU;
  for (let i = 0; i < 4; i++) {
    const g = off + i * 1.7 + t * 0.15 * (i % 2 ? 1 : -1);
    const ox = Math.cos(g) * s * 0.45 + Math.sin(t * 0.4 + i) * s * 0.1;
    const oy = -Math.sin(g) * s * 0.3 + s * (0.15 + 0.12 * i);
    fx.blob(i < 2 ? '#b9b6ae' : '#e4e1da', ox, oy, s * (1.05 + 0.2 * Math.sin(t * 0.7 + i * 2 + off)), 0.55 * k, LIT);
  }
}

/** Feuer (drawFire): Lichtschein, vier flackernde Flammenzungen (rot, orange, gelb), aufsteigende Glut. s = Größe in Welt-px. */
function fire3d(fx, s, t, seed) {
  const off = (Math.abs(seed) % 101) * 0.7;
  fx.glow(EMIT.fire, 0.5); // Schein
  fx.blob('#ff9a3c', 0, s * 0.5, s * 2.1, 0.26 + 0.07 * Math.sin(t * 13 + off));
  for (let i = 0; i < 4; i++) {
    const c = Math.abs(i - 1.5);
    const fl = 0.7 + 0.3 * Math.sin(t * (9 + i * 2.7) + off + i * 1.7);
    const h = s * (1.55 - c * 0.38) * fl;
    const w = s * (0.34 - c * 0.06);
    const x = (i - 1.5) * s * 0.3;
    const sway = Math.sin(t * 7 + i * 1.3 + off) * s * 0.14;
    fx.glow(EMIT.fire, 0.6); // außen rot, innen heißer
    fx.line('#d2401a', x, 0, x + sway, h, w, w, 0.85, FLAME);
    fx.glow(EMIT.fire, 0.85);
    fx.line('#f2862a', x, 0, x + sway * 0.8, h * 0.74, w * 0.72, w * 0.72, 0.85, FLAME);
    fx.glow(EMIT.fire);
    fx.line('#ffd66e', x, 0, x + sway * 0.6, h * 0.46, w * 0.42, w * 0.42, 0.9, FLAME);
  }
  fx.glow(EMIT.fire); // Glut
  for (let j = 0; j < 4; j++) {
    const ph = (t * 0.55 + j / 4 + off) % 1;
    const r = Math.max(wpx(fx, 0.35), s * 0.07) * (1 - ph * 0.6);
    fx.blob('#ffb347', Math.sin(j * 2.3 + off + ph * 3) * s * 0.5 + ph * s * 0.4, s * (1 + 3 * ph), r, (1 - ph) * 0.9, DISC);
  }
  fx.glow(EMIT.none); // die Rauchsäule danach (gleiche Gruppe) leuchtet nicht
}

/**
 * Eine Rauchquelle (Renderer.smokeSources, ohne Minen): Rauchsäule mit Feuer (brennende Gebäude, Häuser, Fahrzeuge, Wracks), Staub,
 * Nebelwand. Fußpunkt bei Bodenhöhe + q.lift; t = Zeit in s.
 */
export function smoke3d(fx, q, t, ground) {
  if (q.mine) return;
  const bias = q.unit ? BIAS.unit : q.screen || q.dust ? q.s * BIAS.low : q.s * BIAS.column;
  fx.group(q.x, q.y, ground(q.x, q.y) + q.lift, bias);
  if (q.screen) return screen3d(fx, q.s, q.k, t, q.seed);
  if (q.dust) return dust3d(fx, q.s, q.k, t, q.seed);
  if (q.fire) fire3d(fx, q.s * 0.7, t, q.seed);
  column3d(fx, q.s, q.k, t, q.seed, !!q.fire);
}

/** Dampffahne eines Kühlturms oder Megawerks (Paket „Restliche Billboards“): helle beleuchtete Schwaden steigen auf. */
export function steam3d(fx, q, t) {
  const s = q.s;
  const n = Math.max(2, Math.round(9 * fx.smoke));
  const off = (Math.abs(q.seed || 0) % 997) / 997;
  fx.group(q.x, q.y, q.h, s * BIAS.column);
  const list = [];
  for (let i = 0; i < n; i++) list.push((t * 0.16 + i / n + off) % 1);
  list.sort((a, b) => b - a);
  for (const ph of list) {
    const r = s * (0.72 + 1.05 * ph);
    const a = 0.52 * Math.pow(1 - ph, 0.95) * Math.min(1, ph * 6);
    const col = ph < 0.35 ? '#eef2f5' : ph < 0.7 ? '#dde3e9' : '#cfd7df';
    fx.blob(col, -s * (2.2 * ph + 0.35 * Math.sin(ph * 5 + off * 31)), s * (0.3 + 3.4 * ph), r * 1.15, a, LIT);
  }
}

/** Dunkler Industriequalm (Megawerk: Hochofen, Konverter, Fackel): grauschwarze Schwaden steigen schräg auf. */
export function megaSmoke3d(fx, q, t) {
  const s = q.s;
  const n = Math.max(2, Math.round(8 * fx.smoke));
  const off = (Math.abs(q.seed || 0) % 997) / 997;
  fx.group(q.x, q.y, q.h, s * BIAS.column);
  const list = [];
  for (let i = 0; i < n; i++) list.push((t * 0.14 + i / n + off) % 1);
  list.sort((a, b) => b - a);
  for (const ph of list) {
    const r = s * (0.68 + 1.15 * ph);
    const a = 0.44 * Math.pow(1 - ph, 1.05) * Math.min(1, ph * 6);
    const col = ph < 0.3 ? '#4b4d50' : ph < 0.65 ? '#66696e' : '#85898f';
    fx.blob(col, -s * (2.5 * ph + 0.3 * Math.sin(ph * 4 + off * 23)), s * (0.3 + 3.6 * ph), r * 1.1, a, LIT);
  }
}

/** Aufsteigende Funken und Glutschein (Hüttenwerk-Megawerk: Konverter, Abstich): leuchtend über HDR-Bloom. */
export function megaSpark3d(fx, q, t) {
  const s = q.s;
  const n = Math.max(3, Math.round(7 * fx.smoke));
  const off = (Math.abs(q.seed || 0) % 997) / 997;
  fx.group(q.x, q.y, q.h, s * BIAS.column);
  fx.glow(EMIT.fire, 0.7);
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.55 + i / n + off) % 1;
    const dx = Math.sin(i * 11.7 + ph * 6 + off * 41) * s * (0.35 + 1.2 * ph);
    const dz = s * (0.4 + 3.8 * ph);
    const col = ph < 0.4 ? '#fff1a6' : ph < 0.75 ? '#ff9c38' : '#e05018';
    fx.blob(col, dx, dz, s * (0.24 - 0.12 * ph), 0.85 * (1 - ph));
  }
}

/** Rauch über einem beschädigten Stadtgebäude (o.damage > 0.25, ersetzt die drei Kreise in isoitems.drawTownItemIso). */
export function citySmoke3d(fx, q, t) {
  const k = Math.min(1, q.damage);
  fx.group(q.x, q.y, q.h, 10 * BIAS.column);
  column3d(fx, 9.5, k, t, q.seed || 1);
}

const fordVehicleOk = (u) => !!(u && u.alive && u.def && !u.def.air && !u.house && (u.def.armor === 'light' || u.def.armor === 'heavy'));

/**
 * Sichtbare, fahrende Bodenfahrzeuge in einer Furt (seichtes Wasser unter dem Wasserspiegel, nicht auf einer intakten Brücke).
 * Reine Funktion ohne Spieländerung (Regel 2).
 */
export function fordVehicles(units, grid, relief = null, onBridge = null, shown = null, cfg = WATER_FX.ford) {
  if (!grid?.ford || !units?.length) return [];
  const out = [];
  for (const u of units) {
    if (!fordVehicleOk(u) || (u.speedNow ?? 0) < cfg.minSpeed) continue;
    if (shown && !shown(u)) continue;
    if (!grid.isFord(grid.toCell(u.x), grid.toCell(u.y))) continue;
    if (relief && relief.heightAt(u.x, u.y) >= RELIEF.water) continue;
    if (onBridge && onBridge(u.x, u.y)) continue;
    out.push(u);
  }
  return out;
}

/**
 * Kielwelle (V-förmiger Schaumstreifen) und Spritzer eines fahrenden Fahrzeugs in einer Furt (BALANCE.water3d.ford).
 * Arbeitet in Weltkoordinaten (passt bei jeder Drehung und Neigung), deterministisch über Zeit t und u.id, nie leuchtend.
 */
export function fordWake3d(fx, u, waterH = RELIEF.water, t = 0, cfg = WATER_FX.ford) {
  const spd = u.speedNow ?? 0;
  if (spd < cfg.minSpeed) return;
  const k = clamp((spd - cfg.minSpeed) / 35, 0.25, 1);
  const R = u.def?.radius ?? 14;
  const ang = u.angle ?? 0;
  const hx = Math.cos(ang);
  const hy = Math.sin(ang);
  const sx = -hy;
  const sy = hx;
  const z0 = waterH + 0.6;
  const len = cfg.wakeLen * (0.65 + 0.35 * k);
  const spread = R * 0.62 + len * cfg.wakeSpread;
  const off = (Math.abs(u.id || 1) * 0.371) % 1;

  // V-Kielwelle auf der Wasseroberfläche (niedriger Tiefenversatz, bleibt unter dem Fahrzeug)
  fx.group(u.x, u.y, z0, BIAS.low);
  for (const side of [-1, 1]) {
    const B = [u.x + hx * R * 0.45 + sx * side * R * 0.56, u.y + hy * R * 0.45 + sy * side * R * 0.56, z0];
    const T = [u.x - hx * len + sx * side * spread, u.y - hy * len + sy * side * spread, z0];
    fx.seg([220, 239, 246], T, B, 4.2 * k, 1.4, cfg.wakeAlpha * 0.55 * k, 0, 0);
    fx.seg([244, 252, 255], T, B, 1.9 * k, 0.85, cfg.wakeAlpha * k, 0, 0);
  }
  // Ziehende Schaumflecken entlang der Kielwelle und hinter den Ketten/Rädern
  for (let i = 0; i < 4; i++) {
    const ph = (((t * 1.4 + i / 4 + off) % 1) + 1) % 1;
    const side = i % 2 ? 1 : -1;
    const back = R * 0.2 + len * 0.9 * ph;
    const lat = side * (R * 0.45 + len * cfg.wakeSpread * 0.72 * ph);
    fx.anchor(u.x - hx * back + sx * lat, u.y - hy * back + sy * lat, z0);
    fx.blob('#e6f4f8', 0, 0, (2.2 + 3.8 * ph) * (0.7 + 0.3 * k), cfg.wakeAlpha * 0.75 * k * (1 - ph) * Math.min(1, ph * 6), SOFT);
  }

  // Spritzer an Bug und Flanken: bogenförmige Strahlen und Tropfen im Weltkoordinatensystem
  fx.group(u.x, u.y, z0 + 1, BIAS.low * 2);
  const ns = Math.max(2, Math.round(cfg.splashes * (0.5 + 0.5 * fx.smoke)));
  const sw = wpx(fx, Math.max(0.7, 1.15 * fx.zoom)) / 2;
  for (let i = 0; i < ns; i++) {
    const ph = (((t * 2.5 + i / ns + off * 1.7) % 1) + 1) % 1;
    const p0 = Math.max(0, ph - 0.16);
    const side = i % 2 ? 1 : -1;
    const fore = (0.35 - ((i % 3) * 0.35)) * R;
    const out0 = R * 0.55 + (5 + 11 * k) * p0;
    const out1 = R * 0.55 + (5 + 11 * k) * ph;
    const h0 = cfg.splashH * k * (4 * p0 * (1 - p0));
    const h1 = cfg.splashH * k * (4 * ph * (1 - ph));
    const P = [u.x + hx * (fore - 6 * p0) + sx * side * out0, u.y + hy * (fore - 6 * p0) + sy * side * out0, z0 + h0];
    const Q = [u.x + hx * (fore - 6 * ph) + sx * side * out1, u.y + hy * (fore - 6 * ph) + sy * side * out1, z0 + h1];
    const al = cfg.splashAlpha * k * Math.sin(ph * Math.PI);
    fx.seg(i % 2 ? [238, 249, 253] : [206, 234, 244], P, Q, sw * 1.2, sw * 0.85, al, 0, 0.3);
    fx.anchor(Q[0], Q[1], Q[2]);
    fx.blob('#f2fafd', 0, 0, 1.2 + 0.9 * k, al, DISC);
  }
}

// ---------- Zerstörung – Trümmer und Brand (Paket „Zerstörung – Trümmer und Brand“, BALANCE.fx3d.ruin) ----------

/** Maßstab (minScale … maxScale) aus der Grundfläche (w, h) eines Gebäudes für Staub, Trümmer, Staubwalze und Fensterbrände. */
export function ruinScale(w, h, cfg = FX.ruin) {
  const span = Math.max(w || 0, h || 0);
  return clamp(span > 0 ? span / (cfg.refSize || 64) : 1, cfg.minScale, cfg.maxScale);
}

const ruinTall = (w, d, ref) => (ref?.tall > 0 ? ref.tall : clamp(Math.max(w, d) * 0.44, 16, 52));

/**
 * Filtert renderer.damageEvents auf echte Schadenszunahmen (to > from) und erzeugt Beschreibungen für Staub, Trümmer,
 * Einsturz-Staubwalze und Kamerawackeln (reine Funktion, Zufall nur aus Ort, Kennung und Zeit, nie game.rng).
 * Bei mehr als cfg.maxPerFrame Ereignissen je Bild werden Einstürze (to === RUINED) und größere Gebäude bevorzugt.
 */
export function ruinBurstsFromEvents(events, time = 0, shown = null, ground = null, cfg = FX.ruin) {
  if (!events?.length || !cfg || !(cfg.maxPerFrame > 0)) return [];
  const out = [];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev || !(ev.to > ev.from)) continue;
    if (shown && !shown(ev)) continue;
    const w = ev.w > 0 ? ev.w : cfg.refSize;
    const d = ev.h > 0 ? ev.h : cfg.refSize;
    const scale = ruinScale(w, d, cfg);
    out.push({
      id: ev.id ?? i,
      kind: ev.kind ?? 'city',
      x: ev.x,
      y: ev.y,
      h: ground ? ground(ev.x, ev.y) : 0,
      w,
      d,
      tall: ruinTall(w, d, ev.ref),
      scale,
      from: ev.from,
      to: ev.to,
      collapse: ev.to >= RUINED,
      t0: time,
      seed: (hashSeed(ev.x + ev.to * 17, ev.y + Math.round(time * 10) * 31) ^ ((ev.id | 0) * 2654435761)) >>> 0,
      team: ev.ref?.team ?? -1,
    });
  }
  if (out.length > cfg.maxPerFrame) {
    out.sort((a, b) => (b.collapse - a.collapse) || (b.to - a.to) || (b.scale - a.scale) || (a.id - b.id));
    out.length = cfg.maxPerFrame;
  }
  return out;
}

/** Abgelaufene Stufenwechsel-/Einsturz-Ereignisse entfernen und auf cfg.maxBursts begrenzen (reine Funktion). */
export function pruneRuinBursts(bursts, time, cfg = FX.ruin) {
  if (!bursts?.length || !cfg) return [];
  const stageMax = Math.max(cfg.dust.life, cfg.debris.life);
  const colMax = Math.max(stageMax, cfg.collapse.life, cfg.collapse.shakeLife);
  const active = [];
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    const age = time - b.t0;
    if (age >= 0 && age <= (b.collapse ? colMax : stageMax)) active.push(b);
  }
  const lim = Math.max(0, cfg.maxBursts | 0);
  return active.length > lim ? active.slice(active.length - lim) : active;
}

/**
 * Kurzes Kamerawackeln für aktive Einstürze (burst.collapse === true): erzeugt Einträge (type: 'collapse') für camera3d.js shakeOffset
 * (vorhandenes Wackeln, inkl. Pausenmenü-Schalter, Entfernung, Abklingen und Obergrenze). Reine Funktion.
 */
export function collapseShakeEvents(bursts, time, cfg = FX.ruin) {
  if (!bursts?.length || !cfg?.collapse || !(cfg.collapse.shakeLife > 0)) return [];
  const out = [];
  const C = cfg.collapse;
  for (let i = 0; i < bursts.length; i++) {
    const b = bursts[i];
    if (!b.collapse) continue;
    const age = time - b.t0;
    if (age < 0 || age >= C.shakeLife) continue;
    out.push({
      type: 'collapse',
      x: b.x,
      y: b.y,
      t: age,
      life: C.shakeLife,
      size: C.shakeSize * clamp(b.scale, 0.7, 1.6),
      team: b.team,
    });
  }
  return out;
}

/**
 * Erzeugt die Teilchenliste eines Stufenwechsel- oder Einsturz-Ereignisses zum Alter age (s) (reine Funktion, ohne game.rng):
 * - Stufenwechsel: Staubwolke aus den Öffnungen ('dust') + Trümmer im Bogen ('chunk' Brocken, 'brick' Ziegel, 'glass' glitzerndes Glas).
 * - Einsturz (burst.collapse): zusätzlich mehr Trümmer (collapseMul) und große Staubwalze am Boden ('roll').
 */
export function ruinBurstParticles(burst, age, after = 1, soft = true, cfg = FX.ruin) {
  if (!burst || !(after > 0) || !(age >= 0) || !cfg) return [];
  const out = [];
  const S = burst.scale;
  const hw = burst.w * 0.42;
  const hd = burst.d * 0.42;
  const smokeKind = soft ? SMOKE : LIT;

  // 1. Staubwolke aus den Öffnungen (Wände / Fenster)
  const D = cfg.dust;
  if (age < D.life) {
    const u = age / D.life;
    const g = ease(u);
    const rnd = scarRng(burst.seed + 1);
    const n = clamp(Math.round(D.puffs * S * after), 1, 14);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.75;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const reach = D.spread * S * g * (0.45 + 0.55 * rnd());
      const z0 = burst.tall * (0.25 + 0.55 * rnd());
      const r = D.radius * S * (0.65 + 1.15 * g) * (0.75 + 0.45 * rnd());
      const al = D.k * Math.pow(1 - u, 1.25) * Math.min(1, age * 8 + 0.2);
      out.push({
        role: 'dust',
        x: burst.x + ca * (hw + reach),
        y: burst.y + sa * (hd + reach),
        h: burst.h + z0 + D.rise * S * g * (0.5 + 0.5 * rnd()),
        r,
        a: clamp(al, 0, 1),
        col: i % 3 === 0 ? '#b8afa2' : i % 3 === 1 ? '#9e9588' : '#cfc7ba',
        kind: smokeKind,
        rot: a + rnd() * 2,
        emit: EMIT.none,
        ground: false,
      });
    }
  }

  // 2. Trümmer im Bogen: Brocken, Ziegel, glitzerndes Glas
  const B = cfg.debris;
  if (age < B.life) {
    const mul = burst.collapse ? B.collapseMul : 1;
    const addDebris = (role, baseN, maxN, seedOff, colors, szMin, szSpan, speedMul, upMul, glint) => {
      const rnd = scarRng(burst.seed + seedOff);
      const n = clamp(Math.round(baseN * S * mul * after), 1, maxN);
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU;
        const spd = (0.45 + rnd() * 0.75) * B.speed * speedMul * S;
        const up = (0.55 + rnd() * 0.7) * B.up * upMul * Math.min(S, 1.8);
        const fall = B.fall * Math.min(S, 1.8);
        const z0 = burst.tall * (0.22 + 0.65 * rnd());
        const tl = (up + Math.sqrt(up * up + 2 * fall * z0)) / fall; // Landezeit auf Bodenhöhe
        const t = Math.min(age, tl);
        const z = Math.max(0.5, z0 + up * t - 0.5 * fall * t * t);
        const a0 = rnd() * TAU;
        const spin = (glint ? 15 : 8) + rnd() * (glint ? 12 : 6);
        const fade = Math.min(1, (B.life - age) * 3);
        let al = fade;
        let col = colors[i % colors.length];
        if (glint) {
          const flash = Math.pow(Math.max(0, Math.sin(age * (16 + i * 3.7) + a0)), 4);
          al = fade * (0.5 + 0.5 * flash);
          if (flash > 0.55) col = '#ffffff';
        }
        out.push({
          role,
          x: burst.x + Math.cos(a) * (hw * 0.9 + spd * t),
          y: burst.y + Math.sin(a) * (hd * 0.9 + spd * t),
          h: burst.h + z,
          r: (szMin + rnd() * szSpan) * Math.min(S, 1.75),
          a: clamp(al, 0, 1),
          col,
          kind: CHUNK,
          rot: a0 + (age < tl ? age : tl) * spin,
          emit: EMIT.none,
          ground: false,
        });
      }
    };
    addDebris('chunk', B.chunks, 16, 2, ['#544f48', '#3f3b36', '#6e6860'], 1.2, 1.3, 0.95, 0.95, false);
    addDebris('brick', B.bricks, 16, 3, ['#9c4b34', '#b55c40', '#7e3c2a'], 0.95, 0.85, 1.05, 1.0, false);
    addDebris('glass', B.glass, 14, 4, ['#d8f3ff', '#b7e4fa', '#eefaff'], 0.75, 0.75, 1.25, 1.15, true);
  }

  // 3. Einsturz (to === RUINED): große Staubwalze am Boden
  const C = cfg.collapse;
  if (burst.collapse && age < C.life) {
    const u = age / C.life;
    const g = ease(u);
    const rnd = scarRng(burst.seed + 5);
    const n = clamp(Math.round(C.puffs * S * after), 4, 24);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.45;
      const dist = C.reach * S * g * (0.72 + 0.35 * rnd());
      const z = (3.5 + C.rise * S * Math.pow(u, 0.7)) * (0.7 + 0.5 * rnd());
      const r = C.radius * S * (0.7 + 1.35 * g) * (0.8 + 0.4 * rnd());
      const al = C.k * Math.pow(1 - u, 1.35) * Math.min(1, age * 6 + 0.25);
      out.push({
        role: 'roll',
        x: burst.x + Math.cos(a) * (hw * 0.85 + dist),
        y: burst.y + Math.sin(a) * (hd * 0.85 + dist),
        h: burst.h + z,
        r,
        a: clamp(al, 0, 1),
        col: i % 3 === 0 ? '#afa494' : i % 3 === 1 ? '#948978' : '#c4baaa',
        kind: smokeKind,
        rot: a + rnd() * 2,
        emit: EMIT.none,
        ground: true,
      });
    }
  }
  return out;
}

/**
 * Zeichnet alle aktiven Stufenwechsel- und Einsturz-Ereignisse in fx unter Einhaltung der Teilchen-Obergrenze budget.left.
 * Stufe Niedrig (fx.after <= 0) zeichnet nichts.
 */
export function ruinBursts3d(fx, bursts, inRect = null, budget = null, cfg = FX.ruin) {
  if (!bursts?.length || !(fx.after > 0) || !cfg) return 0;
  let left = budget ? budget.left : cfg.maxParticles;
  let drawn = 0;
  for (let bi = 0; bi < bursts.length && left > 0; bi++) {
    const b = bursts[bi];
    if (inRect && !inRect(b.x, b.y, 160 * b.scale)) continue;
    const age = fx.time - b.t0;
    const parts = ruinBurstParticles(b, age, fx.after, fx.soft, cfg);
    if (!parts.length) continue;
    // Zuerst flache Staubwalze am Boden (niedriger Tiefenversatz), dann Staub/Trümmer aus Öffnungen
    let hasRoll = false;
    let hasAir = false;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].ground) hasRoll = true;
      else hasAir = true;
    }
    if (hasRoll && left > 0) {
      fx.group(b.x, b.y, b.h, BIAS.low * 2);
      for (let i = 0; i < parts.length && left > 0; i++) {
        const p = parts[i];
        if (!p.ground) continue;
        fx.anchor(p.x, p.y, p.h);
        fx.blob(p.col, 0, 0, p.r, p.a, p.kind, p.rot);
        left--;
        drawn++;
      }
    }
    if (hasAir && left > 0) {
      fx.group(b.x, b.y, b.h + b.tall * 0.5, BIAS.column * Math.min(2, b.scale));
      for (let i = 0; i < parts.length && left > 0; i++) {
        const p = parts[i];
        if (p.ground) continue;
        fx.anchor(p.x, p.y, p.h);
        fx.blob(p.col, 0, 0, p.r, p.a, p.kind, p.rot);
        left--;
        drawn++;
      }
    }
  }
  if (budget) budget.left = left;
  return drawn;
}

/**
 * Fahrzeuge mit Staubfahne (Paket FX): Boden- und Kettenfahrzeuge, die schnell genug fahren (u.speedNow), sichtbar und im Bild;
 * höchstens cfg.max, bei mehr die nächsten an (cx, cy). Reine Funktion, liest nur den Spielzustand.
 */
export function trailVehicles(units, shown = () => true, inRect = () => true, cx = null, cy = null, cfg = FX.trail) {
  const out = [];
  if (!cfg || !(cfg.max > 0)) return out;
  for (const u of units ?? []) {
    if (!u.alive || u.def.air || (u.def.armor !== 'light' && u.def.armor !== 'heavy')) continue;
    if (!(u.speedNow >= cfg.speedMin) || !inRect(u.x, u.y, 60) || !shown(u)) continue;
    out.push(u);
  }
  if (out.length > cfg.max) {
    if (cx != null && cy != null) out.sort((a, b) => ((a.x - cx) ** 2 + (a.y - cy) ** 2) - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
    out.length = cfg.max;
  }
  return out;
}

/**
 * Staubfahne hinter einem fahrenden Fahrzeug: Schwaden entgegen der Fahrtrichtung, je weiter hinten größer, blasser und höher.
 * Ohne Gedächtnis (nur Lage und Tempo dieses Bildes), flache Gruppe, damit sie Einheiten daneben nicht überdeckt. Gibt die Teilchenzahl zurück.
 */
export function vehicleDust3d(fx, u, ground, cfg = FX.trail) {
  if (!fx.soft || !cfg) return 0;
  const dx = u.x - u.prevX;
  const dy = u.y - u.prevY;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-3) || !(u.speedNow >= cfg.speedMin)) return 0;
  const k = clamp((u.speedNow - cfg.speedMin) / Math.max(1, cfg.speedFull - cfg.speedMin), 0.3, 1);
  const n = Math.max(1, Math.round(cfg.puffs * k * Math.max(0.5, fx.after)));
  const R = u.def.radius;
  const ux = -dx / len;
  const uy = -dy / len;
  fx.group(u.x, u.y, ground(u.x, u.y), BIAS.low);
  const rnd = scarRng((u.id | 0) * 7919 + 13);
  for (let i = 0; i < n; i++) {
    const f = (i + 1) / n;
    const px = u.x + ux * R * cfg.spacing * (i + 1) + (rnd() - 0.5) * R * 0.5;
    const py = u.y + uy * R * cfg.spacing * (i + 1) + (rnd() - 0.5) * R * 0.5;
    fx.anchor(px, py, ground(px, py));
    fx.blob(i % 2 ? '#8d7c64' : '#a3937a', 0, R * 0.25 + cfg.rise * f, R * (0.45 + 0.35 * i) * (0.9 + 0.2 * rnd()), cfg.k * k * Math.pow(1 - f * 0.8, 1.3), SMOKE, rnd() * TAU);
  }
  return n;
}

/**
 * Sichtbare Gebäude auf Schadensstufe 3 (damageStage === 3: Stadtzellen/Großbauten, Häuser der Kartenstadt, Militärgebäude ohne
 * Mauern/Tore) für Fensterbrände und dichten Rauch mit Feuerschein (reine Funktion, ohne game.rng). Begrenzt auf max (nächste an cx, cy).
 */
export function stage3Buildings(game, team, seen, inRect = () => true, cx = null, cy = null, max = FX.ruin.maxFires) {
  if (!game || !(max > 0)) return [];
  const out = [];
  const pad = 140;
  for (const c of game.city ?? []) {
    if (!c?.ents) continue;
    for (const [i, e] of c.ents) {
      if (!e || !e.alive || (c.level && !c.level[i])) continue;
      const kind = c.kind ? KINDS[c.kind[i] - 1] : null;
      if (kind && FLAT.has(kind)) continue;
      if (damageStage(hpDamage(e.hp, e.def?.hp ?? 0)) < 3) continue;
      let x = e.x;
      let y = e.y;
      const p = c.part?.[i];
      const n = p && kind ? bigSizeAt(c, i) : 1;
      if (x == null || y == null) {
        const col = i % c.cols;
        const ctr = p ? bigCenter(c, i, n) : cellRect(c, col, (i - col) / c.cols);
        x = ctr.x;
        y = ctr.y;
      }
      if (!inRect(x, y, pad) || !(c.team === team || seen(x, y))) continue;
      const sz = e.w ? e.w * TILE : n * (c.cell ?? 64);
      out.push({ kind: 'city', x, y, w: sz, d: sz, tall: ruinTall(sz, sz, null), seed: (hashSeed(x, y) ^ ((e.id | 0) * 19 + i)) >>> 0 });
    }
  }
  for (const h of game.houses ?? []) {
    if (!h || !h.alive || h.ruined) continue;
    if (damageStage(hpDamage(h.hp, h.maxHp)) < 3) continue;
    if (!inRect(h.x, h.y, pad) || !(h.team === team || seen(h.x, h.y))) continue;
    const w = h.pw > 0 ? h.pw : FX.ruin.refSize;
    const d = h.ph > 0 ? h.ph : FX.ruin.refSize;
    out.push({ kind: 'house', x: h.x, y: h.y, w, d, tall: ruinTall(w, d, h), seed: (hashSeed(h.x, h.y) ^ (-(h.id | 0) * 7)) >>> 0 });
  }
  for (const b of game.buildings ?? []) {
    if (!b || !b.alive || !b.built || b.def?.blocksAll || b.def?.gate) continue;
    if (damageStage(hpDamage(b.hp, b.maxHp)) < 3) continue;
    if (!inRect(b.x, b.y, pad) || !(b.team === team || seen(b.x, b.y))) continue;
    const w = (b.w || 2) * TILE;
    const d = (b.h || 2) * TILE;
    out.push({ kind: 'mil', x: b.x, y: b.y, w, d, tall: ruinTall(w, d, b), seed: (hashSeed(b.x, b.y) ^ ((b.id | 0) * 13)) >>> 0 });
  }
  if (out.length > max) {
    if (cx != null && cy != null) out.sort((a, b) => ((a.x - cx) ** 2 + (a.y - cy) ** 2) - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
    else out.sort((a, b) => a.seed - b.seed);
    out.length = max;
  }
  return out;
}

/**
 * Stufe-3-Brand an einem schwer beschädigten Gebäude (damageStage === 3): Flammen in Fensteröffnungen rund um die Fassaden
 * (bei HDR leuchtend über BALANCE.post3d.emit.fire) und dichter dunkler Rauch mit orangefarbenem Feuerschein von unten.
 * Hält die Teilchen-Obergrenze budget.left ein.
 */
export function stage3Fire3d(fx, b, t, ground, budget = null, cfg = FX.ruin) {
  if (!b || !cfg?.fire) return 0;
  let left = budget ? budget.left : cfg.maxParticles;
  if (left <= 0) return 0;
  const F = cfg.fire;
  const S = ruinScale(b.w, b.d, cfg);
  const h0 = ground ? ground(b.x, b.y) : 0;
  const rnd = scarRng(b.seed);
  const nWin = clamp(Math.round(F.flames * S), 2, 6);
  const hw = b.w * 0.46;
  const hd = b.d * 0.46;
  let drawn = 0;

  // 1. Fensterflammen auf den Fassaden (EMIT.fire → bei HDR über BALANCE.post3d.emit.fire)
  for (let i = 0; i < nWin && left >= 4; i++) {
    const side = i & 3;
    const along = (rnd() - 0.5) * 0.62;
    const wx = b.x + (side === 0 ? hw : side === 2 ? -hw : along * b.w);
    const wy = b.y + (side === 1 ? hd : side === 3 ? -hd : along * b.d);
    const wz = h0 + b.tall * (0.28 + 0.44 * rnd());
    const off = (Math.abs(b.seed + i * 37) % 101) * 0.7;
    const s = F.size * clamp(S, 0.75, 1.45) * (0.82 + 0.36 * rnd());
    fx.group(wx, wy, wz, 6);
    fx.glow(EMIT.fire, 0.55);
    fx.blob('#ff9634', 0, s * 0.35, s * 1.65, 0.24 + 0.06 * Math.sin(t * 12 + off));
    left--;
    drawn++;
    for (let j = 0; j < 2 && left >= 3; j++) {
      const fl = 0.72 + 0.28 * Math.sin(t * (9.5 + j * 3.1) + off + j * 1.9);
      const fh = s * (1.4 - j * 0.25) * fl;
      const fw = s * (0.34 - j * 0.05);
      const x0 = (j - 0.5) * s * 0.36;
      const sway = Math.sin(t * 7.5 + j * 1.4 + off) * s * 0.16;
      fx.glow(EMIT.fire, 0.65);
      fx.line('#d43d18', x0, 0, x0 + sway, fh, fw, fw, 0.88, FLAME);
      fx.glow(EMIT.fire, 0.85);
      fx.line('#f58624', x0, 0, x0 + sway * 0.8, fh * 0.72, fw * 0.7, fw * 0.7, 0.88, FLAME);
      fx.glow(EMIT.fire);
      fx.line('#ffdf74', x0, 0, x0 + sway * 0.6, fh * 0.44, fw * 0.4, fw * 0.4, 0.92, FLAME);
      left -= 3;
      drawn += 3;
    }
    if (left > 0) {
      const ph = (((t * 0.62 + i / nWin + off * 0.1) % 1) + 1) % 1;
      const er = Math.max(wpx(fx, 0.35), s * 0.08) * (1 - ph * 0.55);
      fx.glow(EMIT.fire, 0.95);
      fx.blob('#ffba4c', Math.sin(i * 2.3 + off + ph * 3) * s * 0.45 + ph * s * 0.35, s * (0.9 + 2.6 * ph), er, (1 - ph) * 0.9, DISC);
      left--;
      drawn++;
    }
    // Rußkragen: dunkler, weicher Fleck über der Öffnung, damit die Flammen nicht auf der hellen Fassade kleben (nur weicher Rauch)
    if (fx.soft && left > 0) {
      fx.glow(EMIT.none);
      fx.blob('#14110f', s * 0.12, s * (1.05 + 0.2 * Math.sin(t * 3 + off)), s * F.sootSize, F.sootAlpha * (0.8 + 0.2 * Math.sin(t * 2.3 + off)), SMOKE, off * 9);
      left--;
      drawn++;
    }
    fx.glow(EMIT.none);
  }

  // 2. Dichter dunkler Rauch mit Feuerschein von unten (EMIT.none, fireLitWeight für Form SMOKE)
  if (left > 0) {
    const P = fx.soft ? FX.plume : null;
    const nSmoke = Math.min(left, Math.max(2, Math.round(F.smokePuffs * Math.min(1.5, S) * Math.max(0.45, fx.smoke) * (P ? P.puffs : 1))));
    const off = (Math.abs(b.seed) % 997) / 997;
    const list = [];
    for (let i = 0; i < nSmoke; i++) list.push((((t * 0.24 + i / nSmoke + off) % 1) + 1) % 1);
    list.sort((a, q) => q - a); // älteste (höchste) Schwaden zuerst
    const soft = fx.soft;
    const ss = F.smokeScale * clamp(S, 0.75, 1.55);
    fx.group(b.x, b.y, h0 + b.tall * 0.72, ss * BIAS.column);
    for (const ph of list) {
      const r = ss * (0.65 + (soft ? FX.columnSpread : 1.8) * ph) * (soft ? 1.15 : 1);
      const al = F.smokeAlpha * Math.pow(1 - ph, 1.0) * Math.min(1, ph * (soft ? 4.5 : 7)) * (P ? P.alpha : 1);
      const fw = soft ? fireLitWeight(ph, true) : 0;
      const col = ph < 0.25 ? '#221f1d' : ph < 0.55 ? '#433e3a' : '#726d68';
      fx.blob(col, ss * ((P ? P.lean * 0.9 : 2.0) * ph + 0.4 * Math.sin(ph * 6 + off * 40)), ss * (P ? P.height * 0.97 : 6.0) * ph, r * 1.2 * (P ? 1 + (P.foot - 1) * (1 - ph) : 1), clamp(al, 0, 0.97), soft ? SMOKE : LIT, off * 50 + Math.floor(t * 0.24 + ph) * 2.3, fw);
      left--;
      drawn++;
    }
  }
  if (budget) budget.left = left;
  return drawn;
}



