// 3D-Gras und Baumfuß-Übergänge (Paket „Grafik: Landschaft“ & GEO):
// 1. Grasbüschel aus wenigen Halmen als ein InstancedMesh, nur in der Nähe der Kamera (Zoom ab BALANCE.grass3d.minZoom) und nur auf
//    Detail „Hoch“ (BALANCE.detail3d.levels.*.grass). Weiches Ausblenden an Weg-, Feld- und Grundstückskanten (bilinear aus ways3d
//    blockAt und der Wiesenmaske) sowie natürliche Büschelgruppen per festem Lage-Hash (nie Math.random).
// 2. Baumfuß-Übergang (Detail „Mittel“/„Hoch“, ab Zoom 0,85): ein einzelnes leichtes InstancedMesh (8 Dreiecke je Baum, kein
//    Schattenwurf) unter Park-, Stadt-, Wiesen- und Waldbäumen für Wurzelansatz, Humus/Moos (Sommer), Falllaub (Herbst) und
//    Schneekragen (Winter). Auf „Niedrig“ komplett aus.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { RELIEF } from '../game/relief.js';
import { treeGone } from '../game/city/clearing.js';
import { parkDeco } from '../render/terrain.js';
import { isCapital, quarterRect } from '../render/govquarter.js';

const W = BALANCE.map.width;
const MS = 16; // Welt-px je Texel der Wiesenmaske (aus dem Bodenbild)
const SNAP = 192; // Bildausschnitt in Blöcken dieser Größe (Welt-px): Neubau erst beim Wechsel des Blocks
const STEEP = 0.45; // Neigung, ab der kein Gras wächst (Höhe je Welt-px; Fels beginnt in FS_GROUND etwa hier)
const TREE_BASE_CAP = 1024; // Baumfüße im Bild (ein InstancedMesh, 8 Dreiecke je Baum)
const TREE_BASE_ZOOM = 0.85; // ab diesem Zoom sichtbar (Zoom 0,5 spart Draw-Call und Dreiecke)

/** Hash zweier ganzer Zahlen → 0 … 1 (fest je Zelle). */
function hash(i, j, s) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Weiches deterministisches Wertrauschen (0 … 1) aus Lage-Hashes für natürliche Büschelgruppen. */
function smoothNoise(x, y, scale, seed) {
  const u = x / scale;
  const v = y / scale;
  const ix = Math.floor(u);
  const iy = Math.floor(v);
  let fx = u - ix;
  let fy = v - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

/** Ein Büschel: n Halme um den Fuß, je Halm 3 Dreiecke (unten breit, Spitze), Attribut aY = Höhe 0 … 1, aB = Helligkeit des Halms. */
export function tuftGeometry(n) {
  const p = [];
  const y = [];
  const b = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hash(k, n, 1) * 1.3;
    const r = 0.6 + hash(k, n, 2) * 1.6;
    const cx = Math.cos(a) * r;
    const cy = Math.sin(a) * r;
    const w = 0.45 + hash(k, n, 3) * 0.25; // halbe Breite am Fuß
    const h = 0.7 + hash(k, n, 4) * 0.6;
    const lean = 0.35 + hash(k, n, 5) * 0.5; // nach außen geneigt
    const ox = Math.cos(a) * lean;
    const oy = Math.sin(a) * lean;
    const qx = -Math.sin(a + 0.9);
    const qy = Math.cos(a + 0.9);
    const L = [cx - qx * w, cy - qy * w, 0];
    const R = [cx + qx * w, cy + qy * w, 0];
    const ML = [cx - qx * w * 0.55 + ox * 0.5, cy - qy * w * 0.55 + oy * 0.5, h * 0.55];
    const MR = [cx + qx * w * 0.55 + ox * 0.5, cy + qy * w * 0.55 + oy * 0.5, h * 0.55];
    const T = [cx + ox, cy + oy, h];
    const br = 0.85 + hash(k, n, 6) * 0.3;
    for (const [v, yy] of [[L, 0], [R, 0], [MR, 0.55], [L, 0], [MR, 0.55], [ML, 0.55], [ML, 0.55], [MR, 0.55], [T, 1]]) {
      p.push(v[0], v[1], v[2]);
      y.push(yy * h);
      b.push(br);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('aY', new THREE.Float32BufferAttribute(y, 1));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 1));
  return g;
}

/** Achteck-Fächer (8 Dreiecke, Radius 1) für den weichen Baumfuß-Übergang am Boden. */
function treeBaseGeometry() {
  const seg = 8;
  const p = [0, 0, 0];
  const idx = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    p.push(Math.cos(a), Math.sin(a), 0);
    idx.push(0, i + 1, ((i + 1) % seg) + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}

const VS = `
uniform float uTime;
uniform vec3 uWind; // Auslenkung der Spitze (px), Böen (px), Takt
uniform sampler2D uTracks;
uniform vec2 uTrackScale;
uniform float uTracksOn;
uniform float uGrow; // 0 … 1: Einblenden über den Zoom
attribute float aY;
attribute float aB;
attribute vec3 aCol;
varying vec3 vCol;
varying float vY;
void main() {
  if (uTracksOn > 0.5 && texture2D(uTracks, instanceMatrix[3].xy * uTrackScale).g >= ${BALANCE.tracks3d.grassBurn}) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    return;
  }
  vec4 p = instanceMatrix * vec4(position.xy, position.z * uGrow, 1.0);
  float k = aY * aY;
  vec2 w = vec2(0.82, 0.57); // Windrichtung (Welt)
  float ph = dot(p.xy, vec2(0.021, 0.017));
  float gust = sin(uTime * 0.55 - dot(p.xy, w) * 0.0045) * 0.5 + 0.5; // Böenwelle über die Wiese
  float sway = sin(uTime * uWind.z + ph) + 0.4 * sin(uTime * uWind.z * 2.3 + ph * 1.7);
  p.xy += w * (uWind.x * sway + uWind.y * gust * gust * 1.6) * k * uGrow;
  p.z -= (uWind.y * gust * gust) * 0.25 * k * uGrow; // vom Wind gebeugt etwas niedriger
  vCol = aCol * aB;
  vY = aY;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * p;
}`;

const FS = `
uniform vec3 uLight;
varying vec3 vCol;
varying float vY;
void main() {
  float sun = 0.86 + 0.22 * uLight.z;
  vec3 c = vCol * mix(0.58, 1.14, vY) * sun; // unten im Büschel geerdet dunkel, Spitzen im Licht
  c = mix(c, c * vec3(1.07, 1.04, 0.84), smoothstep(0.68, 1.0, vY) * 0.52); // Spitzen trockener
  gl_FragColor = vec4(c, 1.0);
}`;

const TREE_BASE_VS = `
attribute float aSeed;
varying vec2 vLocal;
varying float vSeed;
void main() {
  vLocal = position.xy;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;

// Baumfuß-Übergang: weicher, organisch gelappter Ring aus Wurzelansatz-Schatten, Humus/Moos (Sommer),
// Falllaub (Herbst) und kühlem Schneekragen (Winter); kein harter Kreis.
const TREE_BASE_FS = `
precision highp float;
uniform vec3 uLight;
uniform float uSeason; // 0 = Sommer, 1 = Herbst, 2 = Winter
varying vec2 vLocal;
varying float vSeed;
void main() {
  float a = atan(vLocal.y, vLocal.x);
  float lobe = 1.0 + 0.14 * sin(a * 3.0 + vSeed * 6.283) + 0.08 * sin(a * 5.0 - vSeed * 11.3);
  float r = length(vLocal) / lobe;
  if (r >= 1.0) discard;
  float sun = 0.80 + 0.26 * max(uLight.z, 0.2);
  float dapple = 0.5 + 0.5 * sin(vLocal.x * 13.0 + vSeed * 17.0) * cos(vLocal.y * 13.0 - vSeed * 23.0);
  // Sommer: dunkler Wurzel-/Humuskern (#3a3124), Übergang zu Moos und erdigem Unterwuchs (#465934 / #5c503c)
  vec3 sumCore = vec3(0.22, 0.19, 0.14);
  vec3 sumRing = mix(vec3(0.275, 0.345, 0.205), vec3(0.37, 0.32, 0.24), dapple);
  vec3 colSum = mix(sumCore, sumRing, smoothstep(0.22, 0.68, r));
  // Herbst: Humus und warmes Falllaub (#8c5a28 / #a67430 / #5c4328)
  vec3 autCore = vec3(0.26, 0.19, 0.12);
  vec3 autRing = mix(vec3(0.54, 0.35, 0.16), vec3(0.68, 0.49, 0.20), dapple);
  vec3 colAut = mix(autCore, autRing, smoothstep(0.20, 0.62, r));
  // Winter: kühler Wurzelschatten im Schnee (#9ca8b4 -> #cfd7df)
  vec3 winCore = vec3(0.60, 0.65, 0.70);
  vec3 winRing = mix(vec3(0.74, 0.79, 0.84), vec3(0.83, 0.87, 0.90), dapple);
  vec3 colWin = mix(winCore, winRing, smoothstep(0.24, 0.72, r));
  vec3 col = uSeason < 0.5 ? colSum : (uSeason < 1.5 ? colAut : colWin);
  float alpha = (1.0 - smoothstep(0.34, 1.0, r)) * (uSeason > 1.5 ? 0.52 : 0.68);
  alpha *= 0.85 + 0.15 * dapple;
  gl_FragColor = vec4(col * sun, alpha);
}`;

/** Sichtbare Bäume im Rechteck [x0..x1, y0..y1] sammeln (Park, Stadt, Karte, Wald; geräumte ausgeschlossen). */
function collectTrees(ren, x0, y0, x1, y1, out) {
  out.length = 0;
  const g = ren.game;
  const map = g?.map;
  if (!map) return out;
  const pad = 40;
  const inR = (x, y, p = pad) => x >= x0 - p && x <= x1 + p && y >= y0 - p && y <= y1 + p;
  const push = (t, checkGone) => {
    if (!inR(t.x, t.y)) return;
    if (checkGone && treeGone(g, t.x, t.y)) return;
    out.push(t);
  };
  const town = map.town;
  if (town?.trees) for (const t of town.trees) push(t, true);
  if (map.trees) for (const t of map.trees) push(t, true);
  if (ren.deco?.trees) for (const t of ren.deco.trees) push(t, true);
  if (town?.parks) {
    for (const p of town.parks) {
      if (!inR(p.x, p.y, p.r + pad)) continue;
      for (const t of parkDeco(p).trees) push(t, false);
    }
  }
  return out;
}

export class Grass3D {
  constructor(tracks = {}) {
    this.cfg = BALANCE.grass3d;
    this.share = 0; // Detail: Anteil der Büschel (0 = aus)
    this.cap = this.cfg.max;
    this.uniforms = {
      ...tracks,
      uTime: { value: 0 },
      uWind: { value: new THREE.Vector3(this.cfg.wind, this.cfg.gust, this.cfg.speed) },
      uGrow: { value: 1 },
      uLight: { value: new THREE.Vector3(0, 0, 1) },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide });
    const geo = tuftGeometry(this.cfg.blades);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aCol', this.col);
    this.mesh = new THREE.InstancedMesh(geo, this.mat, this.cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.name = 'gras';
    this.group = new THREE.Group();
    this.group.name = 'gras';
    this.group.add(this.mesh);
    // Baumfuß-Übergang: eigenes leichtes InstancedMesh (wird bei Bedarf an ren.objRoot gehängt, damit group.visible weiter rein das Gras steuert)
    this.baseU = { uLight: this.uniforms.uLight, uSeason: { value: 0 } };
    this.baseMat = new THREE.ShaderMaterial({
      uniforms: this.baseU,
      vertexShader: TREE_BASE_VS,
      fragmentShader: TREE_BASE_FS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const bGeo = treeBaseGeometry();
    this.baseSeed = new THREE.InstancedBufferAttribute(new Float32Array(TREE_BASE_CAP), 1).setUsage(THREE.DynamicDrawUsage);
    bGeo.setAttribute('aSeed', this.baseSeed);
    this.treeBase = new THREE.InstancedMesh(bGeo, this.baseMat, TREE_BASE_CAP);
    this.treeBase.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.treeBase.count = 0;
    this.treeBase.visible = false;
    this.treeBase.frustumCulled = false;
    this.treeBase.renderOrder = 1;
    this.treeBase.name = 'baumfuss';
    this.baseKey = '';
    this.baseCount = 0;
    this._trees = [];
    this.mask = null; // Wiesenmaske: je Texel Farbe (rgb) und Wiesenanteil (a)
    this.maskSrc = null;
    this.key = '';
    this.count = 0;
  }

  /** Wiesenmaske aus dem Bodenbild (eine Leinwand, Weltmaßstab), einmal je Bodenbild. */
  buildMask(src) {
    this.maskSrc = src;
    this.mask = null;
    if (typeof document === 'undefined' || !src?.width) return;
    const n = Math.ceil(W / MS);
    const cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, src.width, src.height, 0, 0, n, n);
    const d = ctx.getImageData(0, 0, n, n).data;
    const m = new Float32Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const r = d[i * 4] / 255;
      const g = d[i * 4 + 1] / 255;
      const b = d[i * 4 + 2] / 255;
      const veg = Math.min(1, Math.max(0, (g - b) * 7)) * Math.min(1, Math.max(0, (g - r) * 6 + 0.8)); // wie veg in FS_GROUND
      m[i * 4] = r;
      m[i * 4 + 1] = g;
      m[i * 4 + 2] = b;
      m[i * 4 + 3] = veg;
    }
    this.mask = m;
    this.maskN = n;
  }

  /** Bilinear geglätteter Wiesenanteil (0 … 1) aus der Wiesenmaske, damit keine 16-px-Treppen an Rändern entstehen. */
  vegAt(x, y) {
    const m = this.mask;
    const n = this.maskN;
    const u = Math.max(0, Math.min(n - 1.001, x / MS - 0.5));
    const v = Math.max(0, Math.min(n - 1.001, y / MS - 0.5));
    const i0 = u | 0;
    const j0 = v | 0;
    const i1 = Math.min(n - 1, i0 + 1);
    const j1 = Math.min(n - 1, j0 + 1);
    const fx = u - i0;
    const fy = v - j0;
    const a = m[(j0 * n + i0) * 4 + 3];
    const b = m[(j0 * n + i1) * 4 + 3];
    const c = m[(j1 * n + i0) * 4 + 3];
    const d = m[(j1 * n + i1) * 4 + 3];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  /** Baumfuß-Übergänge aktualisieren (Detail „Mittel“/„Hoch“, ab TREE_BASE_ZOOM; auf „Niedrig“ aus). */
  updateTreeBases(ren, relief, season) {
    const cam = ren.camera;
    const on = !!ren.objRoot && ren.detail !== 'low' && cam.zoom >= TREE_BASE_ZOOM && !!relief;
    if (on && this.treeBase.parent !== ren.objRoot) ren.objRoot.add(this.treeBase);
    if (!on) {
      this.treeBase.visible = false;
      this.baseCount = 0;
      return;
    }
    this.baseU.uSeason.value = season === 'winter' ? 2 : season === 'autumn' ? 1 : 0;
    const R = cam.visibleRect();
    const x0 = Math.floor(R.x0 / SNAP) * SNAP;
    const y0 = Math.floor(R.y0 / SNAP) * SNAP;
    const x1 = Math.ceil(R.x1 / SNAP) * SNAP;
    const y1 = Math.ceil(R.y1 / SNAP) * SNAP;
    const fVer = ren.game?.city?.[0]?.felledVer ?? 0;
    const key = `${x0},${y0},${x1},${y1}|${season}|${relief.version ?? 0}|${fVer}`;
    if (key === this.baseKey) {
      this.treeBase.visible = this.baseCount > 0;
      return;
    }
    this.baseKey = key;
    const trees = collectTrees(ren, Math.max(0, x0), Math.max(0, y0), Math.min(W, x1), Math.min(W, y1), this._trees);
    const M = this.treeBase.instanceMatrix.array;
    const S = this.baseSeed.array;
    let k = 0;
    for (let i = 0; i < trees.length && k < TREE_BASE_CAP; i++) {
      const t = trees[i];
      const h = relief.displayAt(t.x, t.y);
      if (h < RELIEF.water + 0.5) continue;
      const rad = Math.max(8, (t.r ?? 14) * 0.92);
      const sd = hash(Math.round(t.x), Math.round(t.y), 31);
      const a = sd * Math.PI * 2;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad;
      const o = k * 16;
      M[o] = ca; M[o + 1] = sa; M[o + 2] = 0; M[o + 3] = 0;
      M[o + 4] = -sa; M[o + 5] = ca; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = 0; M[o + 9] = 0; M[o + 10] = 1; M[o + 11] = 0;
      M[o + 12] = t.x; M[o + 13] = t.y; M[o + 14] = h + 0.18; M[o + 15] = 1;
      S[k] = sd;
      k++;
    }
    this.baseCount = k;
    this.treeBase.count = k;
    this.treeBase.visible = k > 0;
    if (k > 0) {
      this.treeBase.instanceMatrix.clearUpdateRanges();
      this.treeBase.instanceMatrix.addUpdateRange(0, k * 16);
      this.treeBase.instanceMatrix.needsUpdate = true;
      this.baseSeed.clearUpdateRanges();
      this.baseSeed.addUpdateRange(0, k);
      this.baseSeed.needsUpdate = true;
    }
  }

  /**
   * Je Bild: ren = Renderer3D (camera, ways3d, terrainGL), relief, zeit (s), light (Lichtvektor), season.
   * Baut die Büschel nur bei geändertem Ausschnitt (Blöcke) oder Grundlagen neu.
   */
  update(ren, relief, time, light, season) {
    const cam = ren.camera;
    const cfg = this.cfg;
    this.uniforms.uLight.value.set(light[0], light[1], light[2]).normalize();
    this.updateTreeBases(ren, relief, season);
    const on = this.share > 0 && season !== 'winter' && cam.zoom >= cfg.minZoom && !!relief;
    this.group.visible = on;
    if (!on) return;
    this.uniforms.uTime.value = time;
    this.uniforms.uGrow.value = Math.min(1, (cam.zoom - cfg.minZoom) / cfg.fade);
    if (!ren.ways3d.wantBlock) {
      ren.ways3d.wantBlock = true; // Grasmaske ab jetzt mitmalen; schon gemalte Kacheln einmal neu
      ren.ways3d.invalidate();
    }
    if (this.maskSrc !== ren.terrainGL) this.buildMask(ren.terrainGL);
    if (!this.mask) return;
    const R = cam.visibleRect();
    const x0 = Math.floor(R.x0 / SNAP) * SNAP;
    const y0 = Math.floor(R.y0 / SNAP) * SNAP;
    const x1 = Math.ceil(R.x1 / SNAP) * SNAP;
    const y1 = Math.ceil(R.y1 / SNAP) * SNAP;
    let cityN = 0;
    if (ren.game?.city) for (const c of ren.game.city) cityN += c.list.length;
    const key = `${x0},${y0},${x1},${y1}|${ren.ways3d.blockVer}|${relief.version ?? 0}|${this.share}|${season}|${cityN}`;
    if (key === this.key) return;
    this.key = key;
    this.build(ren, relief, Math.max(0, x0), Math.max(0, y0), Math.min(W, x1), Math.min(W, y1), season);
  }

  build(ren, relief, x0, y0, x1, y1, season = 'summer') {
    const cfg = this.cfg;
    const c = cfg.cell;
    const m = this.mask;
    const n = this.maskN;
    const ways = ren.ways3d;
    const M = this.mesh.instanceMatrix.array;
    const C = this.col.array;
    const water = RELIEF.water + 1.5;
    let k = 0;
    const putTuft = (x, y, h, a, wScale, hScale, r, g, b) => {
      if (k >= this.cap) return;
      const ca = Math.cos(a) * wScale;
      const sa = Math.sin(a) * wScale;
      const o = k * 16;
      M[o] = ca; M[o + 1] = sa; M[o + 2] = 0; M[o + 3] = 0;
      M[o + 4] = -sa; M[o + 5] = ca; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = 0; M[o + 9] = 0; M[o + 10] = hScale; M[o + 11] = 0;
      M[o + 12] = x; M[o + 13] = y; M[o + 14] = h - 0.3; M[o + 15] = 1;
      C[k * 3] = r;
      C[k * 3 + 1] = g;
      C[k * 3 + 2] = b;
      k++;
    };
    // Bebaute Stadtgrundstücke und Regierungsviertel für weiches Ausblenden erfassen (kein Gras auf Betonhöfen/Plätzen)
    const g = ren.game;
    const quarters = [];
    if (g?.buildings) {
      for (const b of g.buildings) {
        if (!isCapital(b)) continue;
        const qr = quarterRect(b);
        quarters.push([b.x + qr.x0, b.y + qr.y0, b.x + qr.x1, b.y + qr.y1]);
      }
    }
    const PAD_LOT = 14;
    const lotCover = (x, y) => {
      let cov = 0;
      for (let q = 0; q < quarters.length; q++) {
        const r = quarters[q];
        const dx = x < r[0] ? r[0] - x : x > r[2] ? x - r[2] : 0;
        const dy = y < r[1] ? r[1] - y : y > r[3] ? y - r[3] : 0;
        const d = Math.max(dx, dy);
        if (d <= 0) return 1;
        if (d < PAD_LOT) cov = Math.max(cov, 1 - d / PAD_LOT);
      }
      if (g?.city) {
        for (let ci = 0; ci < g.city.length; ci++) {
          const ct = g.city[ci];
          const S = ct.cell;
          const q = Math.floor((x - ct.x0) / S);
          const r = Math.floor((y - ct.y0) / S);
          if (q >= 0 && r >= 0 && q < ct.cols && r < ct.rows && ct.kind[r * ct.cols + q]) return 1;
          // Sanfter Saum (PAD_LOT) um angrenzende belegte Stadtzellen
          for (let dr = -1; dr <= 1; dr++) {
            const rr = r + dr;
            if (rr < 0 || rr >= ct.rows) continue;
            const cy0 = ct.y0 + rr * S;
            const dy = y < cy0 ? cy0 - y : y > cy0 + S ? y - (cy0 + S) : 0;
            if (dy >= PAD_LOT) continue;
            for (let dq = -1; dq <= 1; dq++) {
              const qq = q + dq;
              if (qq < 0 || qq >= ct.cols || !ct.kind[rr * ct.cols + qq]) continue;
              const cx0 = ct.x0 + qq * S;
              const dx = x < cx0 ? cx0 - x : x > cx0 + S ? x - (cx0 + S) : 0;
              const d = Math.max(dx, dy);
              if (d < PAD_LOT) cov = Math.max(cov, 1 - d / PAD_LOT);
            }
          }
        }
      }
      return cov;
    };
    const i0 = Math.floor(x0 / c);
    const j0 = Math.floor(y0 / c);
    const i1 = Math.ceil(x1 / c);
    const j1 = Math.ceil(y1 / c);
    for (let j = j0; j < j1 && k < this.cap; j++) {
      for (let i = i0; i < i1 && k < this.cap; i++) {
        if (hash(i, j, 7) >= this.share) continue;
        const x = (i + hash(i, j, 8)) * c;
        const y = (j + hash(i, j, 9)) * c;
        // Weicher Übergang an Wiesen- und Grundstücksrändern (bilinear statt 16-px-Rasterkante)
        const veg = this.vegAt(x, y);
        const vegFade = Math.min(1, Math.max(0, (veg - 0.22) / 0.48));
        if (vegFade <= 0.02 || hash(i, j, 10) > vegFade) continue;
        // Weiches Ausblenden an Straßen, Wegen, Feldern, Plätzen, Stadtgrundstücken und Regierungsviertel
        const waysBlk = ways.blockAt ? ways.blockAt(x, y) : (ways.blocked(x, y) ? 1 : 0);
        const blk = Math.max(waysBlk, lotCover(x, y));
        if (blk >= 0.52) continue;
        const edgeFade = blk <= 0.02 ? 1 : Math.max(0, 1 - (blk - 0.02) / 0.50);
        if (edgeFade < 1 && hash(i, j, 14) > edgeFade * edgeFade) continue;
        // Natürliche Büschel- und Krautgruppen per glattem Lage-Hash (kein gleichförmiges Rauschen)
        const clump = smoothNoise(x, y, 42, 19) * 0.65 + smoothNoise(x * 0.8 - y * 0.6, x * 0.6 + y * 0.8, 19, 23) * 0.35;
        if (hash(i, j, 15) > 0.28 + clump * 0.72) continue;
        const h = relief.displayAt(x, y);
        if (h < water) continue;
        const sl = Math.abs(relief.displayAt(x + 6, y) - h) + Math.abs(relief.displayAt(x, y + 6) - h);
        if (sl > STEEP * 6) continue;
        const a = hash(i, j, 11) * Math.PI * 2;
        const edgeMul = 0.42 + 0.58 * Math.min(edgeFade, vegFade);
        const clumpMul = 0.76 + clump * 0.52;
        const s = (1 + (hash(i, j, 12) - 0.5) * 2 * cfg.spread) * clumpMul;
        const hs = cfg.height * s * edgeMul;
        const ws = s * (1.28 + 0.25 * clump) * (0.72 + 0.28 * edgeMul);
        const mi = Math.min(n - 1, (y / MS) | 0) * n + Math.min(n - 1, (x / MS) | 0);
        // Mehrfarbige Wiese (ART §3): saftige Gruppen tiefer olivgrün, offene Stellen und Bankettrand wärmer/trockener
        const t = hash(i, j, 13) - 0.5;
        const dry = Math.max(0, 1 - clump * 1.15) * 0.45 + (1 - edgeFade) * 0.45;
        const r = m[mi * 4] * (1.02 + t * 0.22 + dry * 0.24);
        const g = m[mi * 4 + 1] * (1.10 + t * 0.08 - dry * 0.04 + clump * 0.08);
        const b = m[mi * 4 + 2] * (0.92 - t * 0.18 - dry * 0.08);
        putTuft(x, y, h, a, ws, hs, r, g, b);
      }
    }
    // Wurzel- und Krautbüschel direkt am Baumfuß (auch im Park, nie auf Asphalt)
    const trees = collectTrees(ren, x0, y0, x1, y1, this._trees);
    const aut = season === 'autumn';
    for (let ti = 0; ti < trees.length && k < this.cap; ti++) {
      const tr = trees[ti];
      const tx = Math.round(tr.x);
      const ty = Math.round(tr.y);
      const rad = Math.max(8, tr.r ?? 14);
      for (let bi = 0; bi < 5 && k < this.cap; bi++) {
        const ang = (bi / 5) * Math.PI * 2 + hash(tx, ty, 40 + bi) * 0.9;
        const dist = rad * (0.28 + hash(tx, ty, 50 + bi) * 0.42);
        const bx = tr.x + Math.cos(ang) * dist;
        const by = tr.y + Math.sin(ang) * dist;
        const waysBlk = ways.blockAt ? ways.blockAt(bx, by) : (ways.blocked(bx, by) ? 1 : 0);
        if (Math.max(waysBlk, lotCover(bx, by)) > 0.72) continue;
        const bh = relief.displayAt(bx, by);
        if (bh < water) continue;
        const sc = 0.75 + hash(tx, ty, 60 + bi) * 0.55;
        const cr = aut ? 0.44 : 0.28;
        const cg = aut ? 0.39 : 0.36;
        const cb = aut ? 0.22 : 0.20;
        const shade = 0.88 + hash(tx, ty, 70 + bi) * 0.24;
        putTuft(bx, by, bh, ang + 0.7, sc * 1.35, cfg.height * sc * 0.95, cr * shade, cg * shade, cb * shade);
      }
    }
    this.count = k;
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.col.needsUpdate = true;
  }

  stats() {
    return { tufts: this.count, treeBases: this.baseCount, calls: (this.group.visible && this.count ? 1 : 0) + (this.treeBase.visible && this.baseCount ? 1 : 0) };
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    if (this.treeBase.parent) this.treeBase.parent.remove(this.treeBase);
    this.treeBase.geometry.dispose();
    this.baseMat.dispose();
  }
}
