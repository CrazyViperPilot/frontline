// 3D-Boden (Plan „3D mit three.js“, Paket „3D-Boden“): Höhennetz aus relief.fine als BufferGeometry mit dem Boden-Shader von
// render/ground.js (Gras, Fels, Ufer, Wasser, Schnee; FS_GROUND mit Nässe und Spuren) als ShaderMaterial, dazu der Erdschnitt am
// Kartenrand. Das Bodenbild (buildTerrain(map, 'gl'), ohne Gebäude und Bäume) ist die Textur. Liegt in Weltkoordinaten (x, y, Höhe)
// unter der Wurzelgruppe (camera3d.js), steht also im selben Tiefenpuffer wie spätere 3D-Objekte.
// Sichtbare Höhe wie relief.displayAt: Seen als ebene Wasserfläche. Gelände-Änderungen (Editor) laden nur die geänderten Zeilen.
// Licht vorerst wie im Shader (Lichtvektor aus Renderer.lightVec); three-Licht und Schattenempfang: Paket „Licht und Schatten“.
// Wasser (Paket „Wasser 3D“): eigenes Mesh über Seen und Fluss (FS_WATER unten), Begründung dort.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { RELIEF, FINE_N } from '../game/relief.js';
import { FS_GROUND, SKIRT_BOTTOM, NOISE_N, noiseTexture } from '../render/ground.js';
import { groundDetail, DETAIL_N } from '../render/groundtex.js';
import { HEIGHT_SCALE } from './camera3d.js';
import { wetGround, WET_LAMP_UNIFORMS } from './weather3d.js';
import { SHADE_GLSL, GLOSS_UNIFORMS, POINT_LIGHT_UNIFORMS, glossIndex } from './shade3d.js'; // Wasser (FS_WATER), nasser Boden (weather3d.js) und Gefechtslicht

const W = BALANCE.map.width;
const STEP = RELIEF.step;
export const TILE = 512; // Weltpixel je Kachel (Vielfaches von RELIEF.step, wie ways3d.js)
const PER = TILE / STEP; // Netzzellen je Kachel und Seite
export const TILE_N = Math.ceil(W / TILE); // Kacheln je Seite
export const WATER_CUT = 0.6; // Tiefe (px), ab der FS_WATER deckend übermalt (smoothstep 0 … 0,6)

/** Nummer einer Kachel. */
export const tileKey = (tx, ty) => ty * TILE_N + tx;

/**
 * Netz einer Kachel: die Dreiecke des Bodennetzes im Quadrat (tx, ty) als Indexliste; Lage und Höhen kommen vom Bodennetz
 * (geteilte Attribute). Ohne fine: alle Dreiecke; mit fine und cut: nur Dreiecke, die nicht ganz unter cut liegen („trocken“).
 * Rückgabe { index (Uint32Array), ni, nj, i0, j0, count }.
 */
export function tileIndex(tx, ty, fine = null, cut = -Infinity) {
  const i0 = tx * PER;
  const j0 = ty * PER;
  const ni = Math.max(0, Math.min(PER, FINE_N - 1 - i0));
  const nj = Math.max(0, Math.min(PER, FINE_N - 1 - j0));
  const idx = new Uint32Array(ni * nj * 6);
  const count = fillTileIndex(idx, i0, j0, ni, nj, fine, cut);
  return { index: count === idx.length ? idx : idx.subarray(0, count), ni, nj, i0, j0, count };
}

/** Schreibt die Dreiecksindizes einer Kachel in out (ohne Allokation); Rückgabe: Anzahl Indizes. */
function fillTileIndex(out, i0, j0, ni, nj, fine, cut) {
  let k = 0;
  for (let j = 0; j < nj; j++) {
    const row = (j0 + j) * FINE_N + i0;
    for (let i = 0; i < ni; i++) {
      const a = row + i;
      const b = a + 1;
      const c = a + FINE_N;
      const d = c + 1;
      if (!fine || fine[a] >= cut || fine[b] >= cut || fine[c] >= cut) {
        out[k] = a;
        out[k + 1] = b;
        out[k + 2] = c;
        k += 3;
      }
      if (!fine || fine[b] >= cut || fine[d] >= cut || fine[c] >= cut) {
        out[k] = b;
        out[k + 1] = d;
        out[k + 2] = c;
        k += 3;
      }
    }
  }
  return k;
}

/** Hüllkörper (Box und Kugel) einer Kachel von Hand aus aH.x (fine) und Wasserspiegel (nie computeBoundingBox: Attribute sind geteilt). */
function updateTileBounds(tile, fine, water) {
  const { i0, j0, ni, nj } = tile;
  let lo = Infinity;
  let hi = -Infinity;
  if (fine) {
    for (let j = j0; j <= j0 + nj; j++) {
      const row = j * FINE_N;
      for (let i = i0; i <= i0 + ni; i++) {
        const h = Math.max(fine[row + i], water);
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      }
    }
  }
  if (!Number.isFinite(lo)) {
    lo = water;
    hi = water;
  }
  const box = tile.geo.boundingBox ?? (tile.geo.boundingBox = new THREE.Box3());
  box.min.set(i0 * STEP, j0 * STEP, lo);
  box.max.set((i0 + ni) * STEP, (j0 + nj) * STEP, hi);
  const sph = tile.geo.boundingSphere ?? (tile.geo.boundingSphere = new THREE.Sphere());
  box.getBoundingSphere(sph);
  tile.groundGeo.boundingBox = box;
  tile.groundGeo.boundingSphere = sph;
}

// Lage kommt als position (x, y, sichtbare Höhe), aH = (Höhe für die Farbe, Neigung x, Neigung y) wie in ground.js
const VS = `
attribute vec3 aH;
varying vec2 vPos;
varying float vH;
varying vec2 vG;
void main() {
  vPos = position.xy;
  vH = aH.x;
  vG = aH.yz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Wasser (Paket „Wasser 3D“ und „Wasser“): eigenes Mesh statt nur der Farbe in FS_GROUND. Es teilt Lage und Höhen (position, aH)
// mit dem Bodennetz, hat aber nur die Dreiecke mit einer Ecke unter dem Wasserspiegel (wenige Prozent des Netzes). Gleiche Ecken wie
// der Boden: die Uferlinie liegt genau dort, wo FS_GROUND sein Wasser malt (vH < uWater), ohne Spalt; der Tiefentest gegen das
// Bodennetz (mit polygonOffset zum Betrachter hin) verdeckt Wasser hinter Hügeln, ohne an gleich hohen Flächen zu flimmern. FS_GROUND
// bleibt unverändert; Dreiecke ganz unter tiefem Wasser (< uWater − 0,6) fehlen in der Trocken-Indexliste des Bodens, am Rand blendet
// das Wasser über 0,6 px Tiefe weich über sein Ufer.
// Eigener Shader: Spiegelung des Himmels über envColor (shade3d.js) mit Fresnel, Sonnenglitzern (bei HDR über 1 für Bloom per
// FS_WATER_HDR im Alphakanal für glossLift), zwei wandernde Rauschlagen (Flussrichtung oder Wind), Tiefe mit durchscheinendem Grund,
// weicher Uferschaum und Winter-Eisrand. Werte: BALANCE.water3d.
const W3 = BALANCE.water3d;
const wf = (v) => (Number.isInteger(v) ? `${v}.0` : v.toFixed(4));
const wv3 = (a) => `vec3(${a.map(wf).join(', ')})`;
const W_COS2 = Math.cos(W3.wave.angle2);
const W_SIN2 = Math.sin(W3.wave.angle2);
const windLen = Math.hypot(W3.wave.wind[0], W3.wave.wind[1]) || 1;
const FLOW_DEF = [W3.wave.wind[0] / windLen, W3.wave.wind[1] / windLen];

/** Einheitsvektor der Wellenrichtung: Flussrichtung (falls vorhanden), sonst Wind aus BALANCE.water3d.wave.wind. */
export function waterFlow(flow = null) {
  if (flow && Number.isFinite(flow[0]) && Number.isFinite(flow[1])) {
    const l = Math.hypot(flow[0], flow[1]);
    if (l > 1e-6) return [flow[0] / l, flow[1] / l];
  }
  return FLOW_DEF;
}

const WATER_CORE = `
precision highp float;
uniform sampler2D uNoise;
uniform vec3 uLight;
uniform vec3 uEye; // zum Betrachter (Welt, z oben)
uniform vec2 uFlow; // Fließrichtung des Flusses (falls vorhanden) oder Windrichtung, Einheitsvektor
uniform float uTime;
uniform float uWater;
uniform float uSnow;
varying vec2 vPos;
varying float vH;
varying vec2 vG;
${SHADE_GLSL}
float nz(vec2 p, float s) { return texture2D(uNoise, p / (256.0 * s)).a; }
bool waterEval(out vec3 baseCol, out vec3 glint, out float shoreA) {
  float dpt = uWater - vH; // Wassertiefe über dem Grund
  if (dpt <= 0.0) return false;
  shoreA = smoothstep(0.0, 0.6, dpt);
  float n2 = nz(vPos + 91.0, 1.1); // wie FS_GROUND (Eisrand, Uferschaum)
  float deep = smoothstep(0.0, ${wf(W3.depth.deepDepth)}, dpt);
  // Wellen: zwei wandernde Rauschlagen (Flussrichtung oder Wind), glatte Normale aus Welt-Ableitungen
  vec2 w1 = uFlow;
  vec2 w2 = vec2(w1.x * ${wf(W_COS2)} - w1.y * ${wf(W_SIN2)}, w1.x * ${wf(W_SIN2)} + w1.y * ${wf(W_COS2)});
  vec2 q = vPos + ${wf(W3.wave.warp)} * vec2(sin(vPos.y / 37.0 + uTime * 0.7), sin(vPos.x / 41.0 + uTime * 0.6));
  vec2 qa = q + w1 * (uTime * ${wf(W3.wave.speed1)});
  vec2 qb = q - w2 * (uTime * ${wf(W3.wave.speed2)}) + 53.0;
  float ra = nz(qa, ${wf(W3.wave.scale1)});
  float rb = nz(qb, ${wf(W3.wave.scale2)});
  float rip = ra + rb;
  float eps = 3.0;
  float rx = nz(qa + vec2(eps, 0.0), ${wf(W3.wave.scale1)}) + nz(qb + vec2(eps, 0.0), ${wf(W3.wave.scale2)}) - rip;
  float ry = nz(qa + vec2(0.0, eps), ${wf(W3.wave.scale1)}) + nz(qb + vec2(0.0, eps), ${wf(W3.wave.scale2)}) - rip;
  float calm = smoothstep(0.0, ${wf(W3.wave.calmDepth)}, dpt); // am Ufer flacher
  vec3 n = normalize(vec3(-vec2(rx, ry) * ${wf(W3.wave.normal)} * calm, 1.0));
  // Farbe nach Wassertiefe: tief dunkler, im Flachen (Ufer, Furten) Grund durchscheinend und leicht gebrochen
  vec3 w = mix(${wv3(W3.depth.shallow)}, ${wv3(W3.depth.deep)}, deep);
  w *= 1.0 - ${wf(W3.depth.deepDark)} * deep * deep;
  float shallow = 1.0 - smoothstep(0.0, ${wf(W3.depth.bedDepth)}, dpt);
  if (shallow > 0.001) {
    vec2 refr = vPos + n.xy * dpt * 0.35;
    float peb = 0.86 + 0.28 * nz(refr * 1.4, 0.9);
    vec3 bedN = normalize(vec3(-vG * 1.4, 1.0));
    float bedLit = 0.72 + 0.28 * max(dot(bedN, uLight), 0.0);
    w = mix(w, ${wv3(W3.depth.bed)} * peb * bedLit, shallow * ${wf(W3.depth.bedAlpha)});
  }
  w += vec3(0.05, 0.07, 0.07) * smoothstep(1.12, 1.56, rip) * calm;
  // Fresnel-Spiegelung des Himmels über envColor (shade3d.js); Winter (nicht nachts) etwas kühler bedeckt
  vec3 reflDir = reflect(-uEye, n);
  vec3 sky = envColor(vec3(reflDir.xy, max(reflDir.z, 0.02)));
  float nightK = 1.0 - smoothstep(0.15, 0.45, max(uSkyH.r, max(uSkyH.g, uSkyH.b)));
  sky = mix(sky, vec3(0.72, 0.77, 0.82), uSnow * 0.45 * (1.0 - nightK));
  float ct = clamp(dot(n, uEye), 0.0, 1.0);
  float fr = ${wf(W3.fresnel.f0)} + ${wf(1 - W3.fresnel.f0)} * pow(1.0 - ct, ${wf(W3.fresnel.pow)});
  vec3 col = mix(w, sky, clamp(fr * ${wf(W3.fresnel.strength)} * mix(${wf(W3.fresnel.shallowMul)}, 1.0, deep), 0.0, 0.92));
  // Winter-Eisrand am Ufer (wie FS_GROUND: matt, mit feinen Rissen, ohne Schaum und Glitzern)
  float ice = uSnow * (1.0 - smoothstep(3.0, 12.0 + 6.0 * n2, dpt));
  // Weicher Uferschaum: Wellen laufen aufs Ufer zu, dazu ziehende Flocken
  float near = (1.0 - smoothstep(0.0, ${wf(W3.foam.width)} + ${wf(W3.foam.vary)} * n2, dpt)) * (1.0 - ice);
  if (near > 0.001) {
    float wave = 0.5 + 0.5 * sin(dpt * 1.5 - uTime * 1.8 + nz(vPos + 300.0, 6.0) * 12.0);
    float flake = nz(vPos * 1.35 + w1 * (uTime * 5.0), 0.85);
    float foam = near * smoothstep(0.54, 0.86, wave * 0.52 + flake * 0.62);
    col = mix(col, vec3(0.89, 0.93, 0.93), foam * ${wf(W3.foam.k)});
  }
  col = mix(col, vec3(0.79, 0.85, 0.84), (1.0 - smoothstep(0.0, ${wf(W3.foam.edge)}, dpt)) * 0.48 * (1.0 - ice));
  // Winter: kälteres Wasser und Eisrand am Ufer
  col = mix(col, col * vec3(0.82, 0.95, 1.08), uSnow);
  if (ice > 0.001) {
    float crack = (1.0 - smoothstep(0.0, 0.035, abs(nz(vPos + 777.0, 3.5) - 0.5))) * 0.08;
    vec3 iceCol = vec3(0.80, 0.87, 0.92) * (1.0 - crack) + sky * 0.08;
    col = mix(col, iceCol, ice * 0.9);
  }
  // Sonnenglitzern (Blinn-Phong, bei HDR über 1 für Bloom, im Winter und auf Eis gedämpft)
  vec3 h = normalize(uLight + uEye);
  float nh = max(dot(n, h), 0.0);
  float nl = max(dot(n, uLight), 0.0);
  float spec = ${wf(W3.glint.broadK)} * pow(nh, ${wf(W3.glint.broadPow)}) + ${wf(W3.glint.sharpK)} * pow(nh, ${wf(W3.glint.sharpPow)});
  glint = uSunSpec * spec * nl * calm * mix(1.0, ${wf(W3.glint.winterMul)}, uSnow) * (1.0 - ice);
  if (uPtN > 0) glint += shadePoints(col, n, vec3(vPos, uWater), uEye, vec2(0.85 * (1.0 - ice), 0.0));
  baseCol = col;
  return true;
}`;

export const FS_WATER = `${WATER_CORE}
void main() {
  vec3 col, glint;
  float shoreA;
  if (!waterEval(col, glint, shoreA)) discard;
  gl_FragColor = vec4(min(min(col, 1.0) + glint, 1.0), shoreA);
}`;

// Zweiter Durchgang (nur bei HDR aktiv): schreibt den Glitzer-Überschuss über 1 in den Alphakanal (wie glossOut in shade3d.js),
// damit glossLift ihn nach der Klemme zurückholt und Bloom das Sonnenglitzern strahlen lässt; Farbe und Uferrand bleiben unberührt.
export const FS_WATER_HDR = `${WATER_CORE}
void main() {
  if (uGlossHdr <= 0.0) discard;
  vec3 col, glint;
  float shoreA;
  if (!waterEval(col, glint, shoreA) || shoreA < 0.99) discard;
  vec3 o = min(col, 1.0) + glint;
  float e = max(o.r, max(o.g, o.b)) - 1.0;
  if (e <= 0.001) discard;
  float a = 1.0 - clamp(e, 0.0, uGlossHdr) / uGlossHdr;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;

// Boden-Shader für die Ansicht 3D: FS_GROUND + nasser Boden (weather3d.js), ohne discard (Early-Z/HSR auf Kachel-GPUs).
// Dreiecke ganz unter tiefem Wasser (< uWater − 0,6) werden stattdessen aus der Trocken-Indexliste weggelassen.
// Paket „Grafik: Landschaft“ & GEO (ART §3, §7):
// 1. Kachelfreie Detailtextur: zwei gegeneinander gedrehte, teilerfremde Maßstäbe (512 px / 787 px) werden über weiches Rauschen
//    ohne UV-Verzerrung gemischt und brechen jedes sichtbare Kachelraster.
// 2. Weicher Schnee: im Winter entfällt das sommerliche Grasbüschel-Grieseln (tuftLit * uSnow); weiche Windverwehungen
//    mit kühlen Mulden (#c1ccd6) und hellen Kämmen (#dde3e9) ersetzen es (auf „Niedrig“ ohne Zusatzkosten).
// 3. Mehrfarbige Wiese (uSpots, Detail „land“): drei gegeneinander gedrehte Rauschlagen erzeugen klar unterscheidbare
//    natürliche Zonen (saftige Mulde #465934, Grundton #586942, trockene Kuppe #77764b, erdiges Bankett #635643) für Sommer
//    und Herbst sowie weiche Schneeverwehungen mit Sonnenhang im Winter.
const DETAIL_GEO_GLSL = `  vec2 dp = vPos / ${DETAIL_N.toFixed(1)};
  vec4 d1 = texture2D(uDetail, dp);
  vec4 d2 = texture2D(uDetail, mat2(0.8, 0.6, -0.6, 0.8) * vPos / 787.0 + 0.37);
  float dMix = smoothstep(0.22, 0.78, nz(vPos + 1709.0, 3.8));
  d1 = mix(d1, d2, dMix * 0.45);`;
const SNOW_BASE_GEO_GLSL = `  float snowGrain = (d1.r - 0.5) * 0.025;
  base = mix(base * (1.0 + mix((d1.r - 0.5) * 0.14, snowGrain, uSnow)), gr, veg);`;
const SPOTS_GLSL = `
  if (uSpots > 0.001) {
    float s1 = nz(vPos + 3170.0, 4.8);
    float s2 = nz(mat2(0.6, -0.8, 0.8, 0.6) * vPos + 811.0, 1.9);
    float s3 = nz(mat2(0.866, 0.5, -0.5, 0.866) * vPos + 5303.0, 0.68);
    float k = uSpots * (0.28 + 0.72 * veg) * (1.0 - uSnow);
    if (k > 0.001) {
      float macro = s1 * 0.62 + s2 * 0.38;
      float damp = smoothstep(0.47, 0.24, macro); // feuchte Mulde: sattes dunkles Oliv (#465934 / Herbst #5d5c38)
      float sunny = smoothstep(0.53, 0.77, macro + (s3 - 0.5) * 0.34); // trockene Kuppe: warmes Oliv-Ocker (#77764b / Herbst #8f7b4c)
      float verge = smoothstep(0.66, 0.84, s2 * 0.65 + s3 * 0.35) * (1.0 - damp) * veg; // erdige/kleeige Stellen (#635643)
      base *= 1.0 + k * ((s2 - 0.5) * 0.20 + (s3 - 0.5) * 0.14);
      base *= mix(vec3(1.0), vec3(0.79, 0.86, 0.78), damp * k);
      base *= mix(vec3(1.0), vec3(1.24, 1.12, 0.90), sunny * k * veg);
      base *= mix(vec3(1.0), vec3(1.02, 0.88, 0.80), verge * uSpots * 0.55);
      // feine Halm-/Büschelzeichnung auch außerhalb des 3D-Gras-Bereichs (Nahzoom ohne Verwaschung)
      base *= 1.0 + ((d2.r - 0.5) * 0.18 + (d1.r - 0.5) * 0.10) * veg * uSpots;
    }
    if (uSnow > 0.001) {
      // Weiche, breite Windverwehungen im Schnee (windparallel gestreckt, sanfte kühle Mulden #c1ccd6 und helle Kämme #dde3e9)
      vec2 wdir = vec2(0.82, 0.57);
      vec2 wper = vec2(-0.57, 0.82);
      vec2 wp = vec2(dot(vPos, wdir) * 0.28, dot(vPos, wper) * 0.95);
      float ww = (s1 - 0.5) * 140.0;
      float dr1 = nz(wp + vec2(ww, ww * 0.35), 7.5);
      float dr2 = nz(wp * 1.9 + vec2(317.0, -ww * 0.28), 3.6);
      float dr = dr1 * 0.68 + dr2 * 0.32;
      vec2 lp = vec2(dot(uLight.xy, wdir) * 0.28, dot(uLight.xy, wper) * 0.95) * 34.0;
      float drL = nz(wp + lp + vec2(ww, ww * 0.35), 7.5) * 0.68 + nz((wp + lp) * 1.9 + vec2(317.0, -ww * 0.28), 3.6) * 0.32;
      float drLit = clamp((dr - drL) * 0.90, -0.042, 0.042);
      float snowCover = smoothstep(0.55, 0.82, (base.r + base.g + base.b) / 3.0) * uSnow * uSpots;
      vec3 driftCol = mix(vec3(0.790, 0.824, 0.858), vec3(0.870, 0.892, 0.916), smoothstep(0.18, 0.82, dr));
      base = mix(base, driftCol * (1.0 + drLit), snowCover * 0.34);
      base *= 1.0 + drLit * snowCover * 0.45;
    }
  }
`;
const TRACKS_GLSL = `
  if (uTracksOn > 0.5 && vH >= uWater) {
    vec4 mark = texture2D(uTracks, vPos * uTrackScale);
    float fresh = 0.72 + 0.28 * mark.a;
    float track = mark.r * fresh * mix(${BALANCE.tracks3d.dirtDark}, ${BALANCE.tracks3d.snowDark}, uSnow);
    col *= 1.0 - track * (0.85 + 0.30 * n2);
    vec3 coal = mix(vec3(0.13, 0.084, 0.057), vec3(0.047, 0.039, 0.034), mark.b);
    col = mix(col, coal * shade, mark.g * fresh * 0.94);
    col = mix(col, vec3(0.21, 0.20, 0.18) * shade, mark.b * smoothstep(0.44, 0.66, n2) * 0.30);
  }
`;
// Gefechtslicht (Paket „Gefechtslicht“): nach wetGround angehängt, damit weather3d.js weiter greift; bei uPtN == 0 unverändert.
const WET_IDX = glossIndex('wet');
const POINTS_GLSL = `
  if (uPtN > 0 && uSkirt < 0.5) {
    vec2 pgm = uWet > 0.001 && vH >= uWater && wetOn() ? vec2(uGlossTab[${WET_IDX}].x * uWet * (1.0 - 0.55 * uSnow) * (1.0 - rk), 0.0) : vec2(0.0);
    vec3 pt = shadePoints(col, n, vec3(vPos, max(vH, uWater)), uEye, pgm);
    gl_FragColor = glossOut(col, pt);
  } else {
    gl_FragColor = vec4(col, 1.0);
  }`;
export const FS_GROUND3D = wetGround(FS_GROUND
  .replace('uniform float uSkirt;', 'uniform sampler2D uTracks;\nuniform vec2 uTrackScale;\nuniform float uTracksOn;\nuniform float uSkirt;')
  .replace('  gl_FragColor = vec4(col, 1.0);', TRACKS_GLSL + '  gl_FragColor = vec4(col, 1.0);'))
  .replace('uniform float uSkirt;', 'uniform float uSkirt;\nuniform float uSpots;')
  .replace(`  vec2 dp = vPos / ${DETAIL_N.toFixed(1)};\n  vec4 d1 = texture2D(uDetail, dp);\n  vec4 d2 = texture2D(uDetail, mat2(0.8, 0.6, -0.6, 0.8) * vPos / 1210.0 + 0.37);`, DETAIL_GEO_GLSL)
  .replace('  base = mix(base * (1.0 + (d1.r - 0.5) * 0.15 + tuftLit * 0.4 * uSnow), gr, veg);', SNOW_BASE_GEO_GLSL)
  .replace('  col *= shade * (0.95 + 0.1 * nz(vPos + 37.0, 0.5));', '  col *= shade * (1.0 + (nz(vPos + 37.0, 0.5) - 0.5) * mix(0.10, 0.03, uSnow));')
  .replace('  vec3 n = normalize(vec3(-vG * 1.9, 1.0));', SPOTS_GLSL + '  vec3 n = normalize(vec3(-vG * 1.9, 1.0));')
  .replace('  gl_FragColor = vec4(col, 1.0);\n}', POINTS_GLSL + '\n}');

/** Himmel und Sonnenglanz je Lichtstimmung (render/mood.js; ohne Stimmung wie „day“); Nacht: dunkel wie der Boden, kein Glanz. */
const SKY = {
  day: { sky: [0.62, 0.74, 0.82], sun: [1.0, 0.97, 0.88] },
  morning: { sky: [0.70, 0.72, 0.76], sun: [1.0, 0.86, 0.64] },
  evening: { sky: [0.74, 0.66, 0.62], sun: [1.0, 0.72, 0.46] },
  night: { sky: [0.16, 0.20, 0.30], sun: [0.0, 0.0, 0.0] },
};
const SKY_WINTER = [0.72, 0.77, 0.82]; // bedeckter Winterhimmel (Tag), Glanz halb so stark

/** Kachelbare Datentextur (RGBA, Zweierpotenz) mit Mipmaps und Wiederholung. */
function repeatTex(data, n, aniso) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

export class Ground3D {
  /** gl: THREE.WebGLRenderer (für die anisotrope Filterung). */
  constructor(gl, tracks = {}) {
    const aniso = Math.min(4, gl.capabilities.getMaxAnisotropy());
    this.maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const shared = {
      ...tracks,
      uTex: { value: null },
      uNoise: { value: repeatTex(noiseTexture(), NOISE_N, 1) },
      uDetail: { value: repeatTex(groundDetail(), DETAIL_N, aniso) },
      uLight: { value: new THREE.Vector3(0, 0, 1) },
      uTime: { value: 0 },
      uWater: { value: RELIEF.water },
      uSnow: { value: 0 },
      uSpots: { value: 0 }, // Rauschflecken (Detail „land“, BALANCE.land3d.spots)
      uWet: { value: 0 }, // Nässe 0 … 1 (weather3d.js wetGround); Blick, Himmel und Sonne teilt das Wasser (uEye, uSky, uSun)
      uEye: { value: new THREE.Vector3(0, 0, 1) },
      uSky: { value: new THREE.Vector3() },
      uSun: { value: new THREE.Vector3() },
    };
    const mat = (skirt) =>
      new THREE.ShaderMaterial({ uniforms: { ...shared, ...GLOSS_UNIFORMS, ...POINT_LIGHT_UNIFORMS, ...WET_LAMP_UNIFORMS, uSkirt: { value: skirt } }, vertexShader: VS, fragmentShader: FS_GROUND3D, side: THREE.DoubleSide }); // wie ground.js: ohne Weglassen von Rückseiten
    this.uniforms = shared; // gemeinsame Objekte: Werte gelten für Netz und Rand
    this.groundMat = mat(0);
    this.group = new THREE.Group();
    this.group.name = 'boden';
    this.tilesGroup = new THREE.Group();
    this.tilesGroup.name = 'boden-kacheln';
    this.tilesGroup.matrixAutoUpdate = false;
    this.buildGrid(); // legt posAttr, aHAttr und this.tiles an
    this.skirt = new THREE.Mesh(this.buildSkirt(), mat(1));
    this.water = new THREE.Mesh(this.buildWater(), this.waterMaterial(shared));
    this.water.name = 'wasser';
    this.water.renderOrder = 1; // nach dem Boden (durchsichtig am Rand)
    this.waterGlint = new THREE.Mesh(this.water.geometry, this.waterHdrMaterial());
    this.waterGlint.name = 'wasser-hdr';
    this.waterGlint.renderOrder = 2; // nur bei HDR sichtbar: schreibt Glitzer-Überschuss ins Alpha für glossLift
    this.waterGlint.visible = false;
    this.group.add(this.tilesGroup);
    for (const m of [this.skirt, this.water, this.waterGlint]) {
      m.frustumCulled = false; // klein (Erdschnitt 2 768, Wasser ~8 500 Dreiecke), Kacheln lohnt nicht
      m.matrixAutoUpdate = false;
      this.group.add(m);
    }
    this.relief = null;
    this.version = -1;
    this.texSrc = null;
    this.waterLevel = RELIEF.water;
    this.useDry = true;
  }

  /** Kachel (tx, ty) aus dem Gitter (für ways3d.js). */
  tileAt(tx, ty) {
    return this.tiles[tileKey(tx, ty)];
  }

  /**
   * Gitter FINE_N × FINE_N (Abstand STEP) als geteilte Attribute (position, aH) und TILE_N × TILE_N Kacheln (jeweils eigene
   * Indexliste, frustumCulled = true, Hüllkörper von Hand). Höhen setzt uploadRelief.
   */
  buildGrid() {
    const n = FINE_N;
    const pos = new Float32Array(n * n * 3);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        pos[(j * n + i) * 3] = i * STEP;
        pos[(j * n + i) * 3 + 1] = j * STEP;
      }
    }
    this.posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aHAttr = new THREE.BufferAttribute(new Float32Array(n * n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.tiles = [];
    for (let ty = 0; ty < TILE_N; ty++) {
      for (let tx = 0; tx < TILE_N; tx++) {
        const { index, ni, nj, i0, j0, count } = tileIndex(tx, ty);
        const allIndex = new THREE.BufferAttribute(index, 1);
        // geo: vollständige Kachel (teilen Schattenfänger, Nebel, Nachtmaske und Wege-Kacheln)
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', this.posAttr);
        geo.setAttribute('aH', this.aHAttr);
        geo.setIndex(allIndex);
        // groundGeo: Boden-Kachel (wechselt zwischen trocken und alle, teilt Attribute und Hüllkörper)
        const groundGeo = new THREE.BufferGeometry();
        groundGeo.setAttribute('position', this.posAttr);
        groundGeo.setAttribute('aH', this.aHAttr);
        groundGeo.setIndex(allIndex);
        const mesh = new THREE.Mesh(groundGeo, this.groundMat);
        mesh.name = `boden-${tx}-${ty}`;
        mesh.frustumCulled = true;
        mesh.matrixAutoUpdate = false;
        this.tilesGroup.add(mesh);
        const tile = { key: tileKey(tx, ty), tx, ty, i0, j0, ni, nj, allIndex, allCount: count, dryIndex: null, dryCount: count, geo, groundGeo, mesh };
        updateTileBounds(tile, null, RELIEF.water);
        this.tiles.push(tile);
      }
    }
  }

  /** Wassernetz: dieselben Ecken wie das Bodennetz (geteilte Attribute), eigene Dreiecksliste (waterIndex). */
  buildWater() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('aH', this.aHAttr);
    this.waterCap = 0;
    geo.setDrawRange(0, 0);
    return geo;
  }

  /** Wasser-Material: durchsichtig am Rand (Ziel-Alpha bleibt 1), Tiefentest gegen den Boden, zum Betrachter versetzt. */
  waterMaterial(shared) {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: shared.uNoise, uLight: shared.uLight, uTime: shared.uTime, uWater: shared.uWater, uSnow: shared.uSnow, uEye: shared.uEye,
        uFlow: { value: new THREE.Vector2(FLOW_DEF[0], FLOW_DEF[1]) },
        uSkyH: GLOSS_UNIFORMS.uSkyH, uSkyZ: GLOSS_UNIFORMS.uSkyZ, uSunSpec: GLOSS_UNIFORMS.uSunSpec, uGlossHdr: GLOSS_UNIFORMS.uGlossHdr,
        ...POINT_LIGHT_UNIFORMS,
      },
      vertexShader: VS,
      fragmentShader: FS_WATER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });
    this.waterU = m.uniforms;
    return m;
  }

  /** Zweiter Durchgang (nur bei HDR): schreibt den Sonnenglitzer-Überschuss über 1 in den Alphakanal für glossLift. */
  waterHdrMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: this.waterU,
      vertexShader: VS,
      fragmentShader: FS_WATER_HDR,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.ZeroFactor,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });
  }

  /**
   * Dreiecke des Wassers: jedes Dreieck des Bodennetzes (gleiche Teilung wie buildGrid) mit einer Ecke unter dem Wasserspiegel.
   * Der Puffer wächst nur (Editor: neue Seen), sonst wird er überschrieben und der Zeichenbereich gekürzt.
   */
  waterIndex(F) {
    const n = FINE_N;
    const water = RELIEF.water;
    const geo = this.water.geometry;
    let idx = geo.index?.array ?? null;
    let k = 0;
    for (let pass = 0; pass < 2; pass++) {
      k = 0;
      for (let j = 0; j < n - 1; j++) {
        for (let i = 0; i < n - 1; i++) {
          const a = j * n + i;
          const wa = F[a] < water;
          const wb = F[a + 1] < water;
          const wc = F[a + n] < water;
          const wd = F[a + n + 1] < water;
          if (wa || wb || wc) {
            if (idx && k + 3 <= idx.length) idx.set([a, a + 1, a + n], k);
            k += 3;
          }
          if (wb || wd || wc) {
            if (idx && k + 3 <= idx.length) idx.set([a + 1, a + n + 1, a + n], k);
            k += 3;
          }
        }
      }
      if (idx && k <= idx.length) break;
      idx = new Uint32Array(Math.max(6 * 1024, Math.ceil(k * 1.5))); // zu klein: größer anlegen, zweiter Durchgang füllt ihn
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    const I = geo.index;
    I.clearUpdateRanges();
    I.addUpdateRange(0, Math.max(1, k));
    I.needsUpdate = true;
    geo.setDrawRange(0, k);
    this.waterTris = k / 3;
  }

  /** Erdschnitt: vier Seiten, je Feinpunkt oben (sichtbare Geländehöhe) und unten (SKIRT_BOTTOM); Normale nach außen in aH.yz. */
  buildSkirt() {
    const n = FINE_N;
    this.sides = [(t) => [t * STEP, 0, 0, -1], (t) => [W, t * STEP, 1, 0], (t) => [W - t * STEP, W, 0, 1], (t) => [0, W - t * STEP, -1, 0]];
    const pos = new Float32Array(4 * n * 2 * 3);
    const idx = [];
    let v = 0;
    for (const side of this.sides) {
      for (let t = 0; t < n; t++) {
        const [x, y] = side(t);
        pos.set([x, y, 0, x, y, SKIRT_BOTTOM], v * 3);
        if (t < n - 1) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
        v += 2;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(4 * n * 2 * 3), 3));
    geo.setIndex(idx);
    return geo;
  }

  /** Trocken-Indexliste einer Kachel neu bauen (Dreiecke ganz unter water − WATER_CUT weglassen). */
  updateTileDry(tile, F, water) {
    const scratch = (this._dryScratch ??= new Uint32Array(PER * PER * 6));
    const count = fillTileIndex(scratch, tile.i0, tile.j0, tile.ni, tile.nj, F, Math.fround(water - WATER_CUT));
    tile.dryCount = count;
    if (count > 0 && count < tile.allCount) {
      if (!tile.dryIndex) tile.dryIndex = new THREE.BufferAttribute(new Uint32Array(tile.allCount), 1);
      tile.dryIndex.array.set(scratch.subarray(0, count), 0);
      tile.dryIndex.clearUpdateRanges();
      tile.dryIndex.addUpdateRange(0, count);
      tile.dryIndex.needsUpdate = true;
    }
  }

  /** Kachel-Indexliste umschalten: trocken (3D-Wasser an) oder alle (3D-Wasser aus). */
  applyTileMode(tile, useDry) {
    if (useDry) {
      tile.mesh.visible = tile.dryCount > 0;
      tile.groundGeo.setIndex(tile.dryCount < tile.allCount && tile.dryIndex ? tile.dryIndex : tile.allIndex);
      tile.groundGeo.setDrawRange(0, tile.dryCount);
    } else {
      tile.mesh.visible = tile.allCount > 0;
      tile.groundGeo.setIndex(tile.allIndex);
      tile.groundGeo.setDrawRange(0, tile.allCount);
    }
  }

  /**
   * Höhen und Neigungen aus relief.fine übernehmen. Dasselbe Gelände mit relief.rows (Editor): nur diese Zeilen samt Rand.
   * relief.rows teilt sich der 3D-Boden mit ground.js (Nebel); wer es zuerst liest, löscht es, der andere lädt dann alles.
   * Hüllkörper und Trocken-Indexlisten werden nur für die betroffenen Kachelzeilen nachgeführt.
   */
  uploadRelief(relief) {
    const n = FINE_N;
    const F = relief.fine;
    const P = this.posAttr;
    const A = this.aHAttr;
    const part = relief === this.relief && relief.rows;
    const r0 = part ? Math.max(0, relief.rows[0] - 1) : 0;
    const r1 = part ? Math.min(n - 1, relief.rows[1] + 1) : n - 1;
    const water = this.uniforms.uWater.value;
    for (let j = r0; j <= r1; j++) {
      const jm = Math.max(0, j - 1) * n;
      const jp = Math.min(n - 1, j + 1) * n;
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const im = Math.max(0, i - 1);
        const ip = Math.min(n - 1, i + 1);
        P.array[k * 3 + 2] = Math.max(F[k], water);
        A.array[k * 3] = F[k];
        A.array[k * 3 + 1] = (F[j * n + ip] - F[j * n + im]) / ((ip - im) * STEP);
        A.array[k * 3 + 2] = (F[jp + i] - F[jm + i]) / (((jp - jm) / n) * STEP);
      }
    }
    for (const a of [P, A]) {
      a.clearUpdateRanges();
      a.addUpdateRange(r0 * n * 3, (r1 - r0 + 1) * n * 3);
      a.needsUpdate = true;
    }
    relief.rows = null;
    // Betroffene Kachelzeilen: Grenzzeile ty * PER gehört zu ty − 1 und ty
    const ty0 = Math.max(0, Math.floor((r0 - 1) / PER));
    const ty1 = Math.min(TILE_N - 1, Math.floor(r1 / PER));
    const useDry = this.water.visible;
    this.useDry = useDry;
    this.waterLevel = water;
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = 0; tx < TILE_N; tx++) {
        const tile = this.tiles[tileKey(tx, ty)];
        updateTileBounds(tile, F, water);
        this.updateTileDry(tile, F, water);
        this.applyTileMode(tile, useDry);
      }
    }
    this.waterIndex(F);
    const SP = this.skirt.geometry.attributes.position;
    const SA = this.skirt.geometry.attributes.aH;
    let v = 0;
    for (const side of this.sides) {
      for (let t = 0; t < n; t++) {
        const [x, y, nx, ny] = side(t);
        const h = Math.max(water, relief.heightAt(x, y));
        SP.array[v * 3 + 2] = h;
        SA.array.set([h, nx, ny, SKIRT_BOTTOM, nx, ny], v * 3);
        v += 2;
      }
    }
    SP.needsUpdate = true;
    SA.needsUpdate = true;
    this.relief = relief;
    this.version = relief.version;
  }

  /** Bodenbild (Canvas) als Textur: ohne Farbraum-Umrechnung (wie ground.js), nicht gespiegelt, Mipmaps, anisotrop. */
  setTexture(src) {
    const old = this.uniforms.uTex.value;
    const t = new THREE.CanvasTexture(src);
    t.flipY = false;
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = this.maxAniso;
    this.uniforms.uTex.value = t;
    old?.dispose();
    this.texSrc = src;
  }

  /**
   * Vor dem Zeichnen: Gelände, Bodenbild, Licht (Weltvektor, z oben), Zeit (s) und Winter (Schnee 0/1) abgleichen; für das Wasser
   * die three-Kamera (Blickrichtung), Lichtstimmung (render/mood.js, null = ohne) und optional Flussrichtung [x, y].
   */
  update(relief, tex, light, time, snow, cam3 = null, mood = null, wet = 0, flow = null) {
    const u = this.uniforms;
    if (relief !== this.relief || relief.version !== this.version) this.uploadRelief(relief);
    else if (u.uWater.value !== this.waterLevel) {
      const water = u.uWater.value;
      this.waterLevel = water;
      for (const tile of this.tiles) {
        updateTileBounds(tile, relief.fine, water);
        this.updateTileDry(tile, relief.fine, water);
        this.applyTileMode(tile, this.water.visible);
      }
      this.useDry = this.water.visible;
    }
    if (this.water.visible !== this.useDry) {
      this.useDry = this.water.visible;
      for (const tile of this.tiles) this.applyTileMode(tile, this.useDry);
    }
    if (tex !== this.texSrc) this.setTexture(tex);
    u.uLight.value.set(light[0], light[1], light[2]);
    u.uTime.value = time;
    u.uSnow.value = snow;
    u.uWet.value = wet;
    if (cam3) {
      // zum Betrachter: z-Achse der Kamera, aus three (X = x, Y = Höhe · HEIGHT_SCALE, Z = y) zurück in Weltachsen
      const e = cam3.matrixWorld.elements;
      u.uEye.value.set(e[8], e[10], e[9] / HEIGHT_SCALE).normalize();
    }
    const look = SKY[mood] ?? SKY.day;
    const winter = snow > 0 && mood !== 'night';
    u.uSky.value.fromArray(winter ? SKY_WINTER : look.sky);
    u.uSun.value.fromArray(look.sun).multiplyScalar(winter ? 0.5 : 1);
    const fl = waterFlow(flow);
    this.waterU.uFlow.value.set(fl[0], fl[1]);
    this.waterGlint.visible = this.water.visible && GLOSS_UNIFORMS.uGlossHdr.value > 0;
  }

  /** Zählung fürs Prüfskript: Dreiecke des Wassers (0 = kein Wasser im Netz). */
  waterStats() {
    return { tris: this.waterTris ?? 0, visible: this.water.visible };
  }

  dispose() {
    for (const tile of this.tiles) { // geteilte Attribute (posAttr, aHAttr) gibt three nur einmal frei
      tile.groundGeo.dispose();
      tile.geo.dispose();
    }
    this.groundMat.dispose();
    this.waterGlint.material.dispose(); // Geometrie gehört zu this.water
    for (const m of [this.skirt, this.water]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.uniforms.uTex.value?.dispose();
    this.uniforms.uNoise.value.dispose();
    this.uniforms.uDetail.value.dispose();
  }
}
