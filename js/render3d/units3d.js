// 3D-Einheiten (Plan „3D mit three.js“, Pakete „3D-Einheiten“ und „Einheiten 3D: Wracks und Instancing“): Fahrzeuge, Soldaten und
// Luftfahrzeuge als InstancedMesh je Modellteil (Wanne, Turm, Soldat je Pose) über alle Teams gemeinsam. Geometrie aus denselben
// Körperlisten wie die gemalten Bilder (unitpaint.js unitModel, Umsetzung solids3d.js modelTeamGeometry). Teamfarbe je Instanz über
// aTeam (Index in uPal, alle 7 Rollen der Lackierung inklusive gemischter Tarnfarben); Lackfoto (armor/paint aus materials.js) wie im
// Baukasten (kit3d.js) per overlay, wenn geladen. Drehung stufenlos (u.angle, Turm folgt aim); Rotoren und Nachbrenner malt weiter
// unitpaint.js (drawUnitIso mit body = false). Licht und Glanz aus shade3d.js (Teamlack seidenmatt, Metall glänzend, Glas mit
// Himmelsspiegelung, Reifen und Planen matt), am Boden etwas dunkler. Fahrzeuge, Luftfahrzeuge und seit Paket „Rest nach 3D“ auch
// Soldaten werfen Schatten (Ebene CAST); gemalt wird kein Fußschatten mehr.
import * as THREE from '../vendor/three/three.module.min.js';
import { unitModel, unitLook, unitModelTypes, paintOf, SHOWROOM, FLAME, unitBurn, ISO_SCALE } from '../render/unitpaint.js';
import { rgbOf } from '../render/color.js';
import { MATS } from '../render/materials.js';
import { modelTeamGeometry, cachedTeamGeometry, UNIT_MATS, UNIT_ROLES, trisOf } from './solids3d.js';
import { HEIGHT_SCALE } from './camera3d.js';
import { CAST } from './sun3d.js';
import { SHADE_GLSL, GLOSS_VS_GLSL, GLOSS_UNIFORMS, POINT_LIGHT_UNIFORMS } from './shade3d.js';
import { BALANCE } from '../data/balance.js';
import { UNITS } from '../data/units.js';

export { ISO_SCALE }; // Übergröße der Modelle gegenüber ihrer Grundfläche (unitpaint.js)
const INIT_CAP = 64; // Startkapazität je InstancedMesh; wächst bei Bedarf (Verdopplung)
const TEX_SIZE = 256; // Kantenlänge der Lackfotos (armor, paint)
const G = BALANCE.gloss3d;
// Glanz (Paket „Glanz – Fahrzeuge“, shade3d.js): Teamlack der Fahrzeuge und Luftfahrzeuge als Klasse „paint“ (seidenmatt),
// Westen und Soldaten bleiben matt. Klasse je Farbrolle (UNIT_ROLES) der Teamlackierung.
const TEAM_GLOSS = { body: 'paint', dark: 'paint', light: 'paint', camo: 'paint', mark: 'paint', air: 'paint' };
// Materialklassen fester Fahrzeugfarben (shapes.js, f22.js, jets.js, planes.js, u2.js, wheeled.js):
// Rohre/Ketten/Felgen/Metall/Düsen → metal, Kanzeln/Fenster/Lichter → glass, gelber Baufahrzeug-Lack → paint, Reifen/Planen → matte.
const UNIT_COL_GLOSS = {
  '#2c3032': 'metal', // GUN (Rohre, MGs, Antennen, Werferrohre)
  '#3b3f42': 'metal', // METAL (Luken, Stoßfänger, Kufen, Fahrwerk, Schaufel)
  '#2a2c2e': 'metal', // TRACK (Stahlketten)
  '#4a4e51': 'metal', // HUB (Felgen, Laufrollen-Naben)
  '#4a4e52': 'metal', // NOZ / RAMP (Triebwerksdüsen, Laderampe)
  '#55595d': 'metal', // NOZ (F-22 Schubvektordüsen)
  '#7d8288': 'metal', // Flugzeug-Metallteile / Außenlasten
  '#9aa0a6': 'metal', // Flugzeug-Metallteile / Propeller
  '#9da3a8': 'metal', // C-130 Metallteile / Propeller
  '#4f6b80': 'glass', // GLASS (Kanzeln, Frontscheiben, Seitenfenster, Optiken)
  '#977c3f': 'glass', // GOLD (F-22 goldene Kanzel)
  '#dcc98e': 'glass', // F-22 Kanzel-Reflex
  '#9fb4c4': 'glass', // U-2 Kanzel-Reflex
  '#ddd5a4': 'glass', // Scheinwerfer
  '#e8e2b8': 'glass', // LKW-Scheinwerfer
  '#a3302b': 'glass', // Rücklichter
  '#c9a227': 'paint', // YELLOW (Bagger, Pionier, FOB-LKW Lack)
  '#917827': 'paint', // dunkles Gelb (Bagger-Gegengewicht)
  '#2b2d2f': 'matte', // WHEEL (Gummireifen)
  '#56603f': 'matte', // OLIVE (Planen, Taschen, Säcke)
  '#56686b': 'matte', // LKW-Plane (Team-0-Mischung mix(body, OLIVE, 0.45) überschreibt TEAM_GLOSS)
  '#465455': 'matte', // Planen-Spriegel / Bergepanzer-Holzkiste (mix(dark, OLIVE, 0.4))
};

/** Glanzklasse eines Fahrzeug-Körpers (Team-0-Farbe): feste Werkstoffe vor Teamlack, Soldaten immer matt. */
export function unitSolidGloss(so, type) {
  if (UNITS[type]?.armor === 'inf') return 'matte';
  if (so.gloss !== undefined) return so.gloss;
  return UNIT_COL_GLOSS[so.col];
}

const unitSolidsCache = new WeakMap(); // S → flache Kopie mit gloss (ohne je Bild neu anzulegen)
function unitSolids(S, type) {
  let out = unitSolidsCache.get(S);
  if (!out) {
    out = S.map((so) => {
      const g = unitSolidGloss(so, type);
      return g === undefined ? so : { ...so, gloss: g };
    });
    unitSolidsCache.set(S, out);
  }
  return out;
}

const TEAM_SLOTS = [0, 1, 2, 3, -1, SHOWROOM]; // 0..3 Teams, 4 neutral, 5 Ausstellungsstück
const PAL_RGB = TEAM_SLOTS.map((t) => UNIT_ROLES.map((r) => rgbOf(paintOf(t)[r])));
const PAL_VEC = PAL_RGB.flat().map(([r, g, b]) => new THREE.Vector3(r / 255, g / 255, b / 255));

/** Teamindex für aTeam (0..3 Team, 4 neutral, 5 Ausstellungsstück). */
export const teamSlotOf = (team) => (team === SHOWROOM ? 5 : team >= 0 && team <= 3 ? team | 0 : 4);

const EMBLEM_FILL = 0.7; // Anteil des Zeichens in Teamfarbe, der Rest bis zum Rand ist der dunkle Kontrastrand
const RIM_V = rgbOf(BALANCE.teamMark.rim).map((v) => (v / 255).toFixed(4)).join(', ');

const DIRT = BALANCE.unitDirt;
const DIRT_V = rgbOf(DIRT.color).map((v) => (v / 255).toFixed(4)).join(', ');
const HASH_GLSL = 'float hash21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }';

const VS = `
uniform float uS;
uniform vec3 uPal[${PAL_VEC.length}];
attribute float aTeam;
attribute vec2 aPaint;
attribute vec2 aUv;
attribute float aMat;
attribute float aGloss;
attribute float aDirt;
varying float vDirt;
varying vec3 vN;
varying vec3 vCol;
varying float vZ;
varying vec2 vUv;
varying float vMat;
varying vec2 vGloss;
varying vec3 vWPos;
varying float vTeam;
${GLOSS_VS_GLSL}
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  // Normale: Modell → three mit modelMatrix·instanceMatrix (Wurzel X = x, Y = S·z, Z = y), zurück in Spielachsen (x, y, z)
  vec3 r = mat3(m) * normal;
  vN = normalize(vec3(r.x, r.z, r.y / uS));
  int idx = int(aTeam + 0.5) * ${UNIT_ROLES.length} + int(aPaint.x + 0.5);
  vCol = mix(uPal[idx], color, aPaint.y);
  vZ = position.z;
  vUv = aUv;
  vMat = aMat;
  vTeam = floor(aTeam + 0.5);
  vDirt = aDirt;
  vGloss = glossOf(aGloss);
  vec4 wp = m * vec4(position, 1.0);
  vWPos = vec3(wp.x, wp.z, wp.y / uS);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FS = `
uniform vec3 uLight;
uniform float uTexOn;
uniform sampler2D uArmor;
uniform sampler2D uPaint;
uniform vec2 uTile;
uniform vec2 uMatAlpha;
varying vec3 vN;
varying vec3 vCol;
varying float vZ;
varying vec2 vUv;
varying float vMat;
varying vec2 vGloss;
varying vec3 vWPos;
varying float vTeam;
varying float vDirt;
${HASH_GLSL}
${SHADE_GLSL}
void main() {
  vec3 col = vCol;
  if (vMat > 2.5) {
    // Dachzeichen (Paket MAT): Form-Code je Team, vUv 0 … 1 über das Quadrat, x nach vorn. f < 1 innen, Rand ab ${EMBLEM_FILL.toFixed(2)}
    vec2 p = (vUv - 0.5) * 2.0;
    float f;
    if (vTeam < 0.5) f = max(-p.x / 0.8, (abs(p.y) + 0.55 * p.x) / 0.5);          // ▲ Dreieck, Spitze nach vorn
    else if (vTeam < 1.5) f = (abs(p.x) + abs(p.y)) / 0.95;                         // ◆ Raute
    else if (vTeam < 2.5) f = max(abs(p.x), abs(p.y)) / 0.8;                        // ■ Quadrat
    else f = length(p) / 0.92;                                                       // ● Kreis
    if (f > 1.0 || vTeam > 3.5) discard; // neutral und Ausstellungsstücke ohne Zeichen
    col = f > ${EMBLEM_FILL.toFixed(2)} ? vec3(${RIM_V}) : col;
  }
  if (uTexOn > 0.5 && vMat > 0.5 && vMat < 2.5) {
    bool isPaint = vMat > 1.5;
    float tile = isPaint ? uTile.y : uTile.x;
    float a = isPaint ? uMatAlpha.y : uMatAlpha.x;
    float t = isPaint ? texture2D(uPaint, vUv / tile).r : texture2D(uArmor, vUv / tile).r;
    vec3 ov = mix(2.0 * col * t, 1.0 - 2.0 * (1.0 - col) * (1.0 - t), step(0.5, col));
    col = mix(col, ov, a);
  }
  // Bodenschmutz (Paket MAT): Staub und Schlamm an Ketten, Rädern und Unterwanne, fleckig nach Lage; nimmt Glanz weg
  float dirt = 0.0;
  vec2 gloss = vGloss;
  if (vDirt > 0.0) {
    vec2 q = vWPos.xy * 0.35 + vWPos.z * 0.2;
    vec2 i = floor(q);
    vec2 fr = fract(q);
    fr = fr * fr * (3.0 - 2.0 * fr);
    float n = mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), fr.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), fr.x), fr.y);
    dirt = clamp(vDirt * (1.0 + ${DIRT.grain.toFixed(3)} * (n - 0.5) * 2.0), 0.0, 1.0);
    col = mix(col, vec3(${DIRT_V}), dirt * ${DIRT.amount.toFixed(3)});
    gloss *= 1.0 - ${DIRT.glossCut.toFixed(3)} * dirt;
  }
  float ao = vZ < 7.0 ? 0.8 + 0.2 * max(0.0, vZ) / 7.0 : 1.0; // bodennahe Flächen etwas dunkler
  vec3 n = normalize(vN);
  vec3 eye = eyeDir();
  vec3 spec = shadeSpec(col, n, uLight, eye, gloss);
  // Senkrechte Fenster spiegeln aus der Draufsicht den Himmel statt des Bodens (Vertrag docs/architektur/render3d.md)
  if (vGloss.x > 0.9 && vGloss.y < 0.05) {
    vec3 r = reflect(-eye, n);
    if (r.z < 0.0) {
      float f = ${G.f0.toFixed(4)} + ${(1 - G.f0).toFixed(4)} * schlick(dot(n, eye));
      spec += vGloss.x * (envColor(vec3(r.xy, -r.z)) - envColor(r)) * f * ${G.env.toFixed(4)};
    }
  }
  vec3 pt = shadePoints(col, n, vWPos, eye, gloss);
  // Licht, Glanz und Gefechtslicht: shade3d.js (matt: wie shade(), deckend, mit HDR Überschuss über 1 im Alpha)
  gl_FragColor = glossOut(shadeGloss(col, n, uLight, gloss) * ao, spec * ao + pt);
}`;

// ---------- Lackfotos (armor, paint; wie kit3d.js, einmal je Browser-Lauf) ----------

let unitTex = null; // { armor, paint }
let unitTexReady = false;
const unitMats = new Set();

function blankTex() {
  const t = new THREE.DataTexture(new Uint8Array([128]), 1, 1, THREE.RedFormat);
  t.needsUpdate = true;
  return t;
}

function loadUnitTextures() {
  if (unitTex) return unitTex;
  unitTex = { armor: blankTex(), paint: blankTex() };
  if (typeof Image === 'undefined' || typeof document === 'undefined') return unitTex;
  const load = (url) =>
    new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => ok(null);
      im.src = url.href;
    });
  Promise.all(UNIT_MATS.map((name) => load(MATS[name].url))).then((ims) => {
    if (ims.some((im) => !im)) return;
    const cv = document.createElement('canvas');
    cv.width = cv.height = TEX_SIZE;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const make = (im) => {
      ctx.drawImage(im, 0, 0, TEX_SIZE, TEX_SIZE);
      const px = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;
      const data = new Uint8Array(TEX_SIZE * TEX_SIZE);
      for (let i = 0; i < data.length; i++) data[i] = px[i * 4];
      const t = new THREE.DataTexture(data, TEX_SIZE, TEX_SIZE, THREE.RedFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    };
    const next = { armor: make(ims[0]), paint: make(ims[1]) };
    unitTex.armor.dispose();
    unitTex.paint.dispose();
    unitTex = next;
    unitTexReady = true;
    for (const m of unitMats) {
      m.uniforms.uArmor.value = next.armor;
      m.uniforms.uPaint.value = next.paint;
      m.uniforms.uTexOn.value = 1;
    }
  });
  return unitTex;
}

/** Schlüssel eines Modells ohne Team (alle Teams teilen sich Geometrie und InstancedMesh). */
const baseKeyOf = (type, look) => `${type}|${look.frame ?? ''}|${look.missiles ?? ''}|${look.gear ? 1 : 0}|${look.camo ?? ''}${look.prone ? 'p' : ''}`;

/** Flache Kopie der Geometrie-Referenzen (Attribute und Index) plus eigenes Instanz-Attribut aTeam (keine Kopie der Eckenpuffer). */
function wrapGeo(baseGeo, teamAttr) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(baseGeo.attributes)) g.setAttribute(name, attr);
  g.setIndex(baseGeo.index);
  g.boundingBox = baseGeo.boundingBox;
  g.setAttribute('aTeam', teamAttr);
  return g;
}

/** Schreibt Drehung um z (yaw), Maßstab (sx, sy, sz) und Lage (x, y, z) in die Instanzmatrix-Liste. */
function writeMatrix3(arr, index, x, y, z, yaw, sx, sy, sz) {
  const o = index * 16;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  arr[o] = c * sx;
  arr[o + 1] = s * sx;
  arr[o + 2] = 0;
  arr[o + 3] = 0;
  arr[o + 4] = -s * sy;
  arr[o + 5] = c * sy;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = 0;
  arr[o + 9] = 0;
  arr[o + 10] = sz;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

/** Schreibt Drehung um z (yaw), einheitlichen Maßstab k und Lage (x, y, z) in die Instanzmatrix-Liste. */
function writeMatrix(arr, index, x, y, z, yaw, k) {
  writeMatrix3(arr, index, x, y, z, yaw, k, k, k);
}

// ---------- Rotoren und Nachbrenner als 3D-Meshes (Paket „Restliche Billboards“) ----------

const FX_VS = `
attribute float aAlpha;
varying vec3 vCol;
varying float vAlpha;
void main() {
  vCol = color;
  vAlpha = aAlpha;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;

const FX_FS = `
varying vec3 vCol;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(vCol, vAlpha);
}`;

const TAU = Math.PI * 2;
const rotorCache = new Map();
let tailGeoCache = null;
const flameCache = new Map();

function buildFxGeo(pos, col, alp) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alp, 1));
  g.computeBoundingBox();
  return g;
}

function pushTri(pos, col, alp, a, b, c, r, g, bl, al) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (let i = 0; i < 3; i++) {
    col.push(r, g, bl);
    alp.push(al);
  }
}

/** Hauptrotor (Einheitsradius 1 in der xy-Ebene): durchscheinende Unschärfe-Scheibe und n Blätter. */
export function rotorGeometry(n = 4) {
  const k = Math.max(2, n | 0);
  let g = rotorCache.get(k);
  if (g) return g;
  const pos = [];
  const col = [];
  const alp = [];
  const segs = 18;
  const dr = 28 / 255;
  const dg = 30 / 255;
  const db = 32 / 255;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    pushTri(pos, col, alp, [0, 0, 0], [Math.cos(a0), Math.sin(a0), 0], [Math.cos(a1), Math.sin(a1), 0], dr, dg, db, 0.18);
  }
  const hw = 0.055;
  const br = 30 / 255;
  const bg = 32 / 255;
  const bb = 34 / 255;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa * hw;
    const py = ca * hw;
    const p0 = [ca * 0.04 + px, sa * 0.04 + py, 0.02];
    const p1 = [ca * 0.04 - px, sa * 0.04 - py, 0.02];
    const p2 = [ca - px, sa - py, 0.02];
    const p3 = [ca + px, sa + py, 0.02];
    pushTri(pos, col, alp, p0, p1, p2, br, bg, bb, 0.78);
    pushTri(pos, col, alp, p0, p2, p3, br, bg, bb, 0.78);
  }
  g = buildFxGeo(pos, col, alp);
  rotorCache.set(k, g);
  return g;
}

/** Heckrotor (Einheitsradius 1 in der xz-Ebene, parallel zum Heckausleger): Unschärfe-Scheibe und vier Blätter. */
export function tailRotorGeometry() {
  if (tailGeoCache) return tailGeoCache;
  const pos = [];
  const col = [];
  const alp = [];
  const segs = 14;
  const dr = 28 / 255;
  const dg = 30 / 255;
  const db = 32 / 255;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    pushTri(pos, col, alp, [0, 0, 0], [Math.cos(a0), 0, Math.sin(a0)], [Math.cos(a1), 0, Math.sin(a1)], dr, dg, db, 0.28);
  }
  const hw = 0.08;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa * hw;
    const pz = ca * hw;
    const p0 = [px, 0.02, pz];
    const p1 = [-px, 0.02, -pz];
    const p2 = [ca - px, 0.02, sa - pz];
    const p3 = [ca + px, 0.02, sa + pz];
    pushTri(pos, col, alp, p0, p1, p2, dr, dg, db, 0.65);
    pushTri(pos, col, alp, p0, p2, p3, dr, dg, db, 0.65);
  }
  tailGeoCache = buildFxGeo(pos, col, alp);
  return tailGeoCache;
}

function parseRgba(s) {
  const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/.exec(s);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255, m[4] === undefined ? 1 : +m[4]];
  const [r, g, b] = rgbOf(s);
  return [r / 255, g / 255, b / 255, 1];
}

/** Nachbrenner-Flamme (Einheitslänge 1 entlang −x, Einheitsbreite 1 in y und z): gekreuzte Dreiecke wie unitpaint.drawFlameIso. */
export function flameGeometry(flameSpec = FLAME) {
  const key = flameSpec.map((f) => f.join(',')).join('|');
  let g = flameCache.get(key);
  if (g) return g;
  const pos = [];
  const col = [];
  const alp = [];
  for (const [w, l, c] of flameSpec) {
    const [r, gr, b, a] = parseRgba(c);
    const tip = [-l, 0, 0];
    pushTri(pos, col, alp, [0, -w, 0], [0, w, 0], tip, r, gr, b, a);
    pushTri(pos, col, alp, [0, 0, -w], [0, 0, w], tip, r, gr, b, a);
  }
  g = buildFxGeo(pos, col, alp);
  flameCache.set(key, g);
  return g;
}

export class Units3D {
  constructor() {
    const tex = loadUnitTextures();
    this.uLight = { value: new THREE.Vector3(0, 0, 1) };
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uLight: this.uLight,
        uS: { value: HEIGHT_SCALE },
        uPal: { value: PAL_VEC },
        uTexOn: { value: unitTexReady ? 1 : 0 },
        uArmor: { value: tex.armor },
        uPaint: { value: tex.paint },
        uTile: { value: new THREE.Vector2(MATS.armor.tile, MATS.paint.tile) },
        uMatAlpha: { value: new THREE.Vector2(MATS.armor.alpha, MATS.paint.alpha) },
        ...GLOSS_UNIFORMS,
        ...POINT_LIGHT_UNIFORMS,
      },
      vertexShader: VS,
      fragmentShader: FS,
      vertexColors: true,
    });
    this.material.shadowSide = THREE.DoubleSide; // auch dünne, einseitige Teile (Bleche, Flügel) werfen Schatten
    unitMats.add(this.material);
    this.fxMaterial = new THREE.ShaderMaterial({
      vertexShader: FX_VS,
      fragmentShader: FX_FS,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.group = new THREE.Group();
    this.group.name = 'einheiten';
    this.sets = new Map(); // Schlüssel ('h|…' oder 't|…') → { mesh, baseGeo, teamAttr, n, cap, shadow }
    this.fxSets = new Map(); // Rotoren und Nachbrenner: Schlüssel ('r|…', 'tail', 'f|…') → { mesh, baseGeo, n, cap }
    this.count = 0; // Einheiten in 3D in diesem Bild
  }

  /** Bildanfang: Lichtrichtung (Welt, z oben, zur Sonne: Renderer.lightVec). */
  begin(light) {
    this.uLight.value.set(light[0], light[1], light[2]).normalize();
    for (const s of this.sets.values()) s.n = 0;
    for (const s of this.fxSets.values()) s.n = 0;
    this.count = 0;
  }

  /** InstancedMesh für einen Modellteil (Wanne oder Turm) holen oder anlegen. */
  setOf(key, baseGeo, shadow) {
    let s = this.sets.get(key);
    if (s) return s;
    const cap = INIT_CAP;
    const teamAttr = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    teamAttr.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.InstancedMesh(wrapGeo(baseGeo, teamAttr), this.material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = shadow;
    if (shadow) mesh.layers.enable(CAST);
    this.group.add(mesh);
    s = { mesh, baseGeo, teamAttr, n: 0, cap, shadow };
    this.sets.set(key, s);
    return s;
  }

  /** Kapazität eines Satzes verdoppeln, wenn mehr Instanzen als cap im Bild stehen. */
  grow(s) {
    const cap = s.cap * 2;
    const teamArr = new Float32Array(cap);
    teamArr.set(s.teamAttr.array);
    const teamAttr = new THREE.InstancedBufferAttribute(teamArr, 1);
    teamAttr.setUsage(THREE.DynamicDrawUsage);
    const mesh = new THREE.InstancedMesh(wrapGeo(s.baseGeo, teamAttr), this.material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.array.set(s.mesh.instanceMatrix.array);
    mesh.frustumCulled = false;
    mesh.count = s.n;
    mesh.visible = s.n > 0;
    mesh.castShadow = s.shadow;
    if (s.shadow) mesh.layers.enable(CAST);
    this.group.remove(s.mesh);
    for (const name of Object.keys(s.baseGeo.attributes)) s.mesh.geometry.deleteAttribute(name);
    s.mesh.geometry.setIndex(null); // gemeinsamer Index bleibt auf der GPU
    s.mesh.geometry.dispose();
    s.mesh.dispose();
    this.group.add(mesh);
    s.mesh = mesh;
    s.teamAttr = teamAttr;
    s.cap = cap;
  }

  /** Eine Instanz in den Satz schreiben. */
  push(s, x, y, z, yaw, teamSlot) {
    if (s.n >= s.cap) this.grow(s);
    writeMatrix(s.mesh.instanceMatrix.array, s.n, x, y, z, yaw, ISO_SCALE);
    s.teamAttr.array[s.n] = teamSlot;
    s.n++;
  }

  /** InstancedMesh für durchscheinende Teile (Rotoren, Nachbrenner) holen oder anlegen. */
  fxSetOf(key, baseGeo) {
    let s = this.fxSets.get(key);
    if (s) return s;
    const cap = INIT_CAP;
    const mesh = new THREE.InstancedMesh(baseGeo, this.fxMaterial, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.renderOrder = 3;
    this.group.add(mesh);
    s = { mesh, baseGeo, n: 0, cap };
    this.fxSets.set(key, s);
    return s;
  }

  growFx(s) {
    const cap = s.cap * 2;
    const mesh = new THREE.InstancedMesh(s.baseGeo, this.fxMaterial, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceMatrix.array.set(s.mesh.instanceMatrix.array);
    mesh.frustumCulled = false;
    mesh.count = s.n;
    mesh.visible = s.n > 0;
    mesh.renderOrder = 3;
    this.group.remove(s.mesh);
    s.mesh.dispose();
    this.group.add(mesh);
    s.mesh = mesh;
    s.cap = cap;
  }

  pushFx(s, x, y, z, yaw, sx, sy, sz) {
    if (s.n >= s.cap) this.growFx(s);
    writeMatrix3(s.mesh.instanceMatrix.array, s.n, x, y, z, yaw, sx, sy, sz);
    s.n++;
  }

  /** Gemeinsame Team-Geometrie für Wanne oder Turm (alle 4 Teams einmal zerlegt, gecacht). */
  geoOf(partKey, type, look, turret) {
    // Je Einheit und Bild gerufen: nach dem ersten Mal nur den Zwischenspeicher lesen (Befund QA: Körper und Schmutzhöhe je Bild neu
    // berechnet kosteten in der Szene stress rund 45 ms je Bild)
    const hit = cachedTeamGeometry(partKey);
    if (hit) return hit;
    const isInf = UNITS[type]?.armor === 'inf';
    const solidsByTeam = [0, 1, 2, 3].map((tm) => {
      const m = unitModel(type, tm, look);
      const S = turret ? m.turret.S : m.S;
      return tm === 0 && !isInf ? unitSolids(S, type) : S;
    });
    if (isInf) return modelTeamGeometry(partKey, solidsByTeam, PAL_RGB, {});
    // Bodenschmutz bis zu einem Anteil der Wannenhöhe (auch beim Turm gleich gemessen: absolute Höhe der Wanne), nicht an Luftfahrzeugen
    const zs = unitModel(type, 0, look).S.flatMap((so) => so.faces.flat().map((p) => p[2])).sort((a, b) => a - b);
    const hullTop = zs[Math.floor(zs.length * 0.9)] ?? 0; // Wannenhöhe ohne Antennen und Rohre (90. Perzentil der Eckhöhen)
    const dirtTop = UNITS[type]?.air ? 0 : Math.max(0, hullTop) * BALANCE.unitDirt.height;
    return modelTeamGeometry(partKey, solidsByTeam, PAL_RGB, { teamGloss: TEAM_GLOSS, dirtTop });
  }

  /**
   * Ansichten (look), in denen eine Einheit der Art type zuerst erscheint: Ruhe (Soldaten zusätzlich die vier Gehbilder, Scharfschützen auch liegend,
   * Jets am Boden und im Flug). Aus unitLook einer Musteroption gewonnen, damit die Schlüssel genau die der Bilder sind.
   */
  warmLooks(type) {
    const def = UNITS[type];
    const proto = { type, def, id: 1, team: 0, speedNow: 0, weapons: [], parked: true, jet: null };
    let idle;
    try {
      idle = unitLook(proto, 0);
    } catch {
      idle = {};
    }
    const looks = [idle];
    if (idle.frame !== undefined) for (let f = 1; f <= 4; f++) looks.push({ ...idle, frame: f });
    if (def?.prone) looks.push({ ...idle, prone: true });
    if (idle.gear !== undefined) looks.push({ ...idle, gear: !idle.gear });
    return looks;
  }

  /**
   * Vorbau (Paket „Rest-Spitzen“): die Geometrie jeder Einheitenart in ihren üblichen Ansichten in freien Bildern bauen statt im Bild, in dem die
   * Art zum ersten Mal erscheint (Modell für alle 4 Teams samt Dachzeichen, Wanne, Turm: 6 bis 17 ms). Stücke einzeln (ein Team, eine Wanne,
   * ein Turm), damit ein Stück kurz bleibt. Baut Stücke, bis budgetMs verbraucht sind (ein Stück gehört immer dazu); gibt die Zahl zurück.
   */
  warmStep(budgetMs) {
    if (!(budgetMs > 0)) return 0;
    if (!this.warmQ) {
      this.warmQ = [];
      const base = unitModelTypes();
      const types = [...base, ...Object.keys(UNITS).filter((t) => !base.includes(t) && base.includes(UNITS[t].model))]; // Ausbaustufen teilen das Modell, haben aber eigene Schlüssel
      for (const type of types) {
        for (const look of this.warmLooks(type)) {
          const bk = baseKeyOf(type, look);
          for (let tm = 0; tm < 4; tm++) this.warmQ.push(() => unitModel(type, tm, look));
          this.warmQ.push(() => {
            if (unitModel(type, 0, look)) this.geoOf(`h|${bk}`, type, look, false);
          });
          this.warmQ.push(() => {
            if (unitModel(type, 0, look)?.turret) this.geoOf(`t|${bk}`, type, look, true);
          });
        }
      }
    }
    if (!this.warmQ.length) return 0;
    const t0 = performance.now();
    let n = 0;
    do {
      this.warmQ.shift()();
      n++;
    } while (this.warmQ.length && performance.now() - t0 < budgetMs);
    return n;
  }

  /**
   * Einheit u in die Szene: Bodenhöhe h (Welt-px), lift über dem Boden, aim = Weltwinkel zum Ziel oder null, now (ms) für die Haltung.
   * false = kein Modell (dann malt der Renderer wie bisher), sonst true (Mesh mit eigenem Schatten).
   */
  show(u, h, lift, aim, now) {
    const look = unitLook(u, now);
    const m = unitModel(u.type, 0, look);
    if (!m) return false;
    const base = baseKeyOf(u.type, look);
    const shadow = true; // auch Soldaten werfen ihren Schatten über die Schattenkarte
    const slot = teamSlotOf(u.team);
    // Soldaten blicken zum Ziel, Fahrzeuge in Fahrtrichtung (wie drawUnitIso)
    const face = m.inf && aim !== null && aim !== undefined ? aim : u.angle ?? 0;
    const z = h + lift;
    const hKey = `h|${base}`;
    const hSet = this.setOf(hKey, this.geoOf(hKey, u.type, look, false), shadow);
    this.push(hSet, u.x, u.y, z, face, slot);
    if (m.turret) {
      const tKey = `t|${base}`;
      const tSet = this.setOf(tKey, this.geoOf(tKey, u.type, look, true), shadow);
      const tx = u.x + Math.cos(face) * m.turret.x * ISO_SCALE;
      const ty = u.y + Math.sin(face) * m.turret.x * ISO_SCALE;
      this.push(tSet, tx, ty, z, aim ?? face, slot);
    }
    {
      const cf = Math.cos(face);
      const sf = Math.sin(face);
      if (m.rotors) {
        const spin = u.parked ? (u.id || 0) * 1.7 : (now / 45 + (u.id || 0) * 1.7) % TAU;
        for (const [i, r] of m.rotors.entries()) {
          const ry = r.y ?? 0;
          const rx = u.x + (r.x * cf - ry * sf) * ISO_SCALE;
          const ryy = u.y + (r.x * sf + ry * cf) * ISO_SCALE;
          const s = this.fxSetOf(`r|${r.n}`, rotorGeometry(r.n));
          const rad = r.r * ISO_SCALE;
          this.pushFx(s, rx, ryy, z + r.z * ISO_SCALE, face + spin * (i % 2 ? -1 : 1), rad, rad, ISO_SCALE);
        }
      }
      if (m.tail) {
        const tx = u.x + m.tail.x * cf * ISO_SCALE;
        const ty = u.y + m.tail.x * sf * ISO_SCALE;
        const s = this.fxSetOf('tail', tailRotorGeometry());
        const rad = m.tail.r * ISO_SCALE;
        this.pushFx(s, tx, ty, z + m.tail.z * ISO_SCALE, face, rad, ISO_SCALE, rad);
      }
      if (unitBurn(m, u)) {
        const { x: nx, z: nz, ys = [0], sy = 1, sz = 1, len: lk = 1, flame = FLAME } = m.nozzle;
        const fKey = `f|${flame === FLAME ? 'ab' : 'glow'}`;
        const s = this.fxSetOf(fKey, flameGeometry(flame));
        const len = (6.5 + Math.sin(now / 40 + (u.id || 0)) * 0.9) * lk;
        for (const oy of ys) {
          const fx = u.x + (nx * cf - oy * sf) * ISO_SCALE;
          const fy = u.y + (nx * sf + oy * cf) * ISO_SCALE;
          this.pushFx(s, fx, fy, z + nz * ISO_SCALE, face, len * ISO_SCALE, sy * ISO_SCALE, sz * ISO_SCALE);
        }
      }
    }
    this.count++;
    return true;
  }

  /** Bildende: Instanzzahlen setzen, geänderte Bereiche hochladen, leere Sätze verstecken. */
  end() {
    for (const s of this.sets.values()) {
      const m = s.mesh;
      m.count = s.n;
      m.visible = s.n > 0;
      if (!s.n) continue;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, s.n * 16);
      m.instanceMatrix.needsUpdate = true;
      s.teamAttr.clearUpdateRanges();
      s.teamAttr.addUpdateRange(0, s.n);
      s.teamAttr.needsUpdate = true;
    }
    for (const s of this.fxSets.values()) {
      const m = s.mesh;
      m.count = s.n;
      m.visible = s.n > 0;
      if (!s.n) continue;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, s.n * 16);
      m.instanceMatrix.needsUpdate = true;
    }
  }

  /** Kennzahlen dieses Bildes: gezeigte Einheiten, aktive InstancedMesh-Sätze (= Draw-Calls ohne Schattenkarte), Dreiecke. */
  stats() {
    let calls = 0;
    let tris = 0;
    let instances = 0;
    for (const s of this.sets.values()) {
      if (!s.n) continue;
      calls++;
      instances += s.n;
      tris += trisOf(s.baseGeo) * s.n;
    }
    for (const s of this.fxSets.values()) {
      if (!s.n) continue;
      calls++;
      instances += s.n;
      tris += trisOf(s.baseGeo) * s.n;
    }
    return { total: this.count, calls, instances, tris };
  }

  dispose() {
    unitMats.delete(this.material);
    for (const s of this.sets.values()) {
      for (const name of Object.keys(s.baseGeo.attributes)) s.mesh.geometry.deleteAttribute(name);
      s.mesh.geometry.setIndex(null);
      s.mesh.geometry.dispose();
      s.mesh.dispose();
    }
    for (const s of this.fxSets.values()) s.mesh.dispose();
    this.sets.clear();
    this.fxSets.clear();
    this.material.dispose();
    this.fxMaterial.dispose();
  }
}
