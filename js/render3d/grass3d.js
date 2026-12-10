// 3D-Gras (Paket „Grafik: Landschaft“): Büschel aus wenigen Halmen als ein InstancedMesh, nur in der Nähe der Kamera (Zoom ab
// BALANCE.grass3d.minZoom) und nur auf Detail „Hoch“ (BALANCE.detail3d.levels.*.grass). Die Halme wiegen sich im Wind (Vertex-Shader:
// Spitze nach Zeit und Lage ausgelenkt, Böen als langsame Welle über die Karte), Farbe aus dem Bodenbild unter dem Büschel.
//
// Lage: ein festes Raster (cell Welt-px), je Zelle höchstens ein Büschel, versetzt nach einem Hash der Zelle (gleiche Stelle bei jedem
// Bild, kein Zufall des Spiels). Gras nur, wo das Bodenbild Wiese ist (grün, wie veg in FS_GROUND), über dem Wasser, nicht am Steilhang
// und nicht auf Straßen, Wegen, Feldern und Pflaster (Grasmaske der Wege-Kacheln, ways3d.js blocked). Neu gebaut wird nur, wenn sich
// das Raster im Bild (in Blöcken), das Bodenbild, das Relief oder die Wege ändern; sonst bleiben die Instanzen stehen.
// Geometrie in Spielachsen (x, y, z = Höhe) unter objRoot wie die Bäume (trees3d.js). Wirft keinen Schatten.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { RELIEF } from '../game/relief.js';

const W = BALANCE.map.width;
const MS = 16; // Welt-px je Texel der Wiesenmaske (aus dem Bodenbild)
const SNAP = 192; // Bildausschnitt in Blöcken dieser Größe (Welt-px): Neubau erst beim Wechsel des Blocks
const STEEP = 0.45; // Neigung, ab der kein Gras wächst (Höhe je Welt-px; Fels beginnt in FS_GROUND etwa hier)

/** Hash zweier ganzer Zahlen → 0 … 1 (fest je Zelle). */
function hash(i, j, s) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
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
  vec3 c = vCol * mix(0.62, 1.12, vY) * sun; // unten im Büschel dunkel, Spitzen im Licht
  c = mix(c, c * vec3(1.06, 1.05, 0.86), smoothstep(0.7, 1.0, vY) * 0.5); // Spitzen trockener
  gl_FragColor = vec4(c, 1.0);
}`;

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

  /**
   * Je Bild: ren = Renderer3D (camera, ways3d, terrainGL), relief, zeit (s), light (Lichtvektor), season.
   * Baut die Büschel nur bei geändertem Ausschnitt (Blöcke) oder Grundlagen neu.
   */
  update(ren, relief, time, light, season) {
    const cam = ren.camera;
    const cfg = this.cfg;
    const on = this.share > 0 && season !== 'winter' && cam.zoom >= cfg.minZoom && !!relief;
    this.group.visible = on;
    if (!on) return;
    this.uniforms.uTime.value = time;
    this.uniforms.uLight.value.set(light[0], light[1], light[2]).normalize();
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
    const key = `${x0},${y0},${x1},${y1}|${ren.ways3d.blockVer}|${relief.version ?? 0}|${this.share}`;
    if (key === this.key) return;
    this.key = key;
    this.build(ren, relief, Math.max(0, x0), Math.max(0, y0), Math.min(W, x1), Math.min(W, y1));
  }

  build(ren, relief, x0, y0, x1, y1) {
    const cfg = this.cfg;
    const c = cfg.cell;
    const m = this.mask;
    const n = this.maskN;
    const ways = ren.ways3d;
    const M = this.mesh.instanceMatrix.array;
    const C = this.col.array;
    const water = RELIEF.water + 1.5;
    let k = 0;
    const i0 = Math.floor(x0 / c);
    const j0 = Math.floor(y0 / c);
    const i1 = Math.ceil(x1 / c);
    const j1 = Math.ceil(y1 / c);
    for (let j = j0; j < j1 && k < this.cap; j++) {
      for (let i = i0; i < i1 && k < this.cap; i++) {
        if (hash(i, j, 7) >= this.share) continue;
        const x = (i + hash(i, j, 8)) * c;
        const y = (j + hash(i, j, 9)) * c;
        const mi = Math.min(n - 1, (y / MS) | 0) * n + Math.min(n - 1, (x / MS) | 0);
        const veg = m[mi * 4 + 3];
        if (veg < 0.35 + hash(i, j, 10) * 0.5) continue;
        if (ways.blocked(x, y)) continue;
        const h = relief.displayAt(x, y);
        if (h < water) continue;
        const sl = Math.abs(relief.displayAt(x + 6, y) - h) + Math.abs(relief.displayAt(x, y + 6) - h);
        if (sl > STEEP * 6) continue;
        const a = hash(i, j, 11) * Math.PI * 2;
        const s = 1 + (hash(i, j, 12) - 0.5) * 2 * cfg.spread;
        const hs = cfg.height * s;
        const ca = Math.cos(a) * s * 1.4;
        const sa = Math.sin(a) * s * 1.4;
        const o = k * 16;
        M[o] = ca; M[o + 1] = sa; M[o + 2] = 0; M[o + 3] = 0;
        M[o + 4] = -sa; M[o + 5] = ca; M[o + 6] = 0; M[o + 7] = 0;
        M[o + 8] = 0; M[o + 9] = 0; M[o + 10] = hs; M[o + 11] = 0;
        M[o + 12] = x; M[o + 13] = y; M[o + 14] = h - 0.3; M[o + 15] = 1;
        // Farbe: Bodenbild, etwas satter und heller; je Büschel leicht anders (gelblich bis blaugrün)
        const t = hash(i, j, 13) - 0.5;
        C[k * 3] = m[mi * 4] * (1.08 + t * 0.25);
        C[k * 3 + 1] = m[mi * 4 + 1] * (1.14 + t * 0.08);
        C[k * 3 + 2] = m[mi * 4 + 2] * (0.95 - t * 0.2);
        k++;
      }
    }
    this.count = k;
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.col.needsUpdate = true;
  }

  stats() {
    return { tufts: this.count, calls: this.group.visible && this.count ? 1 : 0 };
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
