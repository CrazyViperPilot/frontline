// 3D-Props (Plan „3D mit three.js“, Paket „Props 3D“): Zäune, Mauern, Militär-, Industrie-, Raffinerie- und Zivilprops der Karte
// (mapprops.js), geparkte Autos, Parkbänke, Heuballen und Versorgungskisten (props.js) als InstancedMesh.
// - Die Modelle sind schon Körperlisten (Maße, Farben, Schnee je Jahreszeit); der Körper-Wandler (solids3d.js) macht daraus Geometrie.
//   Je Form (Art, Verbindung, Tor, Trümmer, Farb- und Detailvariante, Lagen, Jahreszeit) eine Geometrie; Formen mit gleichem Inhalt
//   (Prüfsumme der Ecken) teilen sich eine, also auch einen Draw-Call. Je Form ein InstancedMesh.
// - Zäune und Mauern: Die Kachel ist schon durchgehende Geometrie (mapprops.js fenceModel: die Arme reichen bis zur Zellkante und
//   verbinden sich nach den vier Nachbarn wie gemalt), je Kachel eine Instanz. Verschmelzen ganzer Linien zu einem Netz ergäbe nur
//   Draw-Calls gespart, aber jede Zerstörung (propVersion) baute die Linie neu und die Kacheln stehen je auf eigener Geländehöhe.
// - Fahnentuch (Zelt, Funkmast, Kontrollpunkt): Körper mit FLAG_MARK; die Ecken bekommen aTeam = 1, der Shader nimmt dort die Farbe
//   der Instanz (instanceColor, propFlagColor). Eine Geometrie für alle Teams.
// - Durchscheinende Körper (Maschendraht, Glas, Tarnnetz) je Deckkraft eine eigene Geometrie ohne Schatten.
// - Flächen mit vary (Schotter, Stein) bekommen je Fläche eine leicht andere Farbe wie gemalt. Materialfotos (mat) fehlen, die
//   Flächenfarben bleiben.
// - Licht wie die Einheiten (units3d.js): 0,56 + 0,44 · max(0, n · L), bodennah etwas dunkler. Alles wirft Schatten (Ebene CAST), außer
//   durchscheinenden Körpern. Höhe, Drehung, Maßstab je Instanz.
import * as THREE from '../vendor/three/three.module.min.js';
import { SHADE_GLSL, GLOSS_VS_GLSL, GLOSS_UNIFORMS, POINT_LIGHT_UNIFORMS, glossIndex } from './shade3d.js';
import { solidsToGeometry, trisOf, charColor } from './solids3d.js';
import { joinIndex } from './index3d.js';
import { HEIGHT_SCALE } from './camera3d.js';
import { CAST } from './sun3d.js';
import { BALANCE } from '../data/balance.js';
import { FLAG_MARK } from '../render/mapprops.js';
import { crateSolids3d } from '../render/props.js';
import { rgbOf } from '../render/color.js';

const CAP = 512; // Instanzen je Form und Bild; darüber malt der Renderer wie bisher
const CAP_CAR = 2048;
const G = BALANCE.gloss3d;
const PAINT_IDX = glossIndex('paint').toFixed(1);

// Glanz (Paket „Glanz – Fahrzeuge“): Autos (Lack seidenmatt, Fenster/Lichter Glas, Felgen/Reling Metall, Reifen/Stoßfänger matt,
// verkohlte Autos matt mit Metallfelgen) und Versorgungskisten (Holz matt, Spanngurte/Schnallen Metall, Plombe Lack).
const CAR_GLASS_COLS = new Set(['#2e4254', '#f3edcf', '#b3322b']); // CGLASS, HEAD, TAIL
const CAR_METAL_COLS = new Set(['#a9afb3', '#2b2e30']); // RIM, Dachreling
const CRATE_METAL_COLS = new Set(['#8c8f86', '#2c3120']); // Schnallen, STRAP

/** Glanzklasse eines Auto-Körpers (props.js carModel): Lack seidenmatt, Glas, Metallfelgen, Reifen/Trim matt; verkohlt matt + Felgen. */
export function carSolidGloss(so, charred = false) {
  if (so.gloss !== undefined) return so.gloss;
  if (CAR_METAL_COLS.has(so.col)) return 'metal';
  if (charred) return 'matte';
  if (so.tint) return 'paint';
  if (CAR_GLASS_COLS.has(so.col)) return 'glass';
  return 'matte';
}

/** Glanzklasse eines Kisten-Körpers (props.js crateSolids3d): Metallbänder/-schnallen glänzend, Plombe seidenmatt, Holz matt. */
export function crateSolidGloss(so) {
  if (so.gloss !== undefined) return so.gloss;
  if (CRATE_METAL_COLS.has(so.col)) return 'metal';
  if (so.col === '#e8b830') return 'paint'; // SEAL (gelbe Plombe)
  return 'matte';
}

export const VS = `
uniform float uS;
attribute float aGloss;
varying vec3 vN;
varying vec3 vCol;
varying float vZ;
varying vec2 vGloss;
varying vec3 vWPos;
#ifdef TEAM
attribute float aTeam;
#endif
#ifdef TINT
attribute float aTint;
#endif
${GLOSS_VS_GLSL}
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec3 r = mat3(m) * normal;
  vN = normalize(vec3(r.x, r.z, r.y / uS));
  vCol = color;
  vGloss = glossOf(aGloss);
#ifdef USE_INSTANCING_COLOR
  #ifdef TEAM
  vCol = mix(vCol, instanceColor, aTeam);
  #endif
  #ifdef TINT
  vCol = mix(vCol, vCol * instanceColor, aTint);
  // Schnee auf Autodächern hat aTint = 0 (solids3d.js) und bleibt matt
  if (aTint < 0.5 && abs(aGloss - ${PAINT_IDX}) < 0.5) vGloss = vec2(0.0);
  #endif
#endif
  vZ = position.z;
  vec4 wp = m * vec4(position, 1.0);
  vWPos = vec3(wp.x, wp.z, wp.y / uS);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const FS = `
uniform vec3 uLight;
uniform float uAlpha;
varying vec3 vN;
varying vec3 vCol;
varying float vZ;
varying vec2 vGloss;
varying vec3 vWPos;
${SHADE_GLSL}
void main() {
  float ao = vZ < 7.0 ? 0.8 + 0.2 * max(0.0, vZ) / 7.0 : 1.0; // bodennahe Flächen etwas dunkler
  vec3 n = normalize(vN);
  vec3 eye = eyeDir();
  vec3 spec = shadeSpec(vCol, n, uLight, eye, vGloss);
  // Senkrechte Autoscheiben spiegeln aus der Draufsicht den Himmel statt des Bodens (Vertrag docs/architektur/render3d.md)
  if (vGloss.x > 0.9 && vGloss.y < 0.05) {
    vec3 r = reflect(-eye, n);
    if (r.z < 0.0) {
      float f = ${G.f0.toFixed(4)} + ${(1 - G.f0).toFixed(4)} * schlick(dot(n, eye));
      spec += vGloss.x * (envColor(vec3(r.xy, -r.z)) - envColor(r)) * f * ${G.env.toFixed(4)};
    }
  }
  vec3 pt = shadePoints(vCol, n, vWPos, eye, vGloss);
#ifdef ALPHA
  gl_FragColor = vec4(min(shadeGloss(vCol, n, uLight, vGloss) * ao + spec * ao + pt, vec3(1.0)), uAlpha);
#else
  gl_FragColor = glossOut(shadeGloss(vCol, n, uLight, vGloss) * ao, spec * ao + pt); // Licht, Glanz und Gefechtslicht: shade3d.js
#endif
}`;

// ---------- Geometrie ----------

const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hexOf = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

/** Körper mit vary: je Fläche eigene Farbe (wie painter.js: k = 1 + vary · (Zufall − 0,5)), sonst unverändert. */
function toned(so) {
  if (!so.vary) return so;
  const base = hexRgb(so.col);
  const fcol = so.faces.map((_, fi) => {
    const k = 1 + so.vary * (((Math.imul(fi + 1, 2654435761) >>> 0) % 1000) / 1000 - 0.5);
    return hexOf((so.fcol?.[fi] ? hexRgb(so.fcol[fi]) : base).map((v) => v * k));
  });
  return { ...so, fcol };
}

/** Zwei Geometrien (position, normal, color, aGloss, ggf. aTint, ggf. Index) zu einer mit aTeam: 0 für a, 1 für b. */
function withTeam(a, b) {
  const g = new THREE.BufferGeometry();
  const nA = a.getAttribute('position').count;
  const nB = b.getAttribute('position').count;
  for (const name of ['position', 'normal', 'color']) {
    const x = a.getAttribute(name).array;
    const y = b.getAttribute(name).array;
    const arr = new Float32Array(x.length + y.length);
    arr.set(x);
    arr.set(y, x.length);
    g.setAttribute(name, new THREE.Float32BufferAttribute(arr, 3));
  }
  const team = new Float32Array(nA + nB);
  team.fill(1, nA);
  g.setAttribute('aTeam', new THREE.Float32BufferAttribute(team, 1));
  const atA = a.getAttribute('aTint');
  if (atA) {
    const tint = new Float32Array(nA + nB);
    tint.set(atA.array);
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 1));
  }
  const agA = a.getAttribute('aGloss');
  const agB = b.getAttribute('aGloss');
  if (agA || agB) {
    const gl = new Float32Array(nA + nB);
    if (agA) gl.set(agA.array);
    if (agB) gl.set(agB.array, nA);
    g.setAttribute('aGloss', new THREE.Float32BufferAttribute(gl, 1));
  }
  if (a.index || b.index) g.setIndex(joinIndex([a, b])); // Index von b um die Ecken von a versetzt
  g.computeBoundingBox();
  a.dispose();
  b.dispose();
  return g;
}

/** Prüfsumme der Ecken (Lage, Farbe, Team, Tönung, Glanz) und des Index: gleiche Form, gleicher Wert. */
function hashOf(g) {
  let h = 2166136261 >>> 0;
  if (g.index) for (const v of g.index.array) h = Math.imul(h ^ v, 16777619) >>> 0;
  for (const name of ['position', 'color', 'aTeam', 'aTint', 'aGloss']) {
    const at = g.getAttribute(name);
    if (!at) continue;
    const u = new Uint32Array(at.array.buffer, at.array.byteOffset, at.array.length);
    for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
  }
  return `${g.getAttribute('position').count}.${g.index ? g.index.count : 0}.${h.toString(36)}`;
}

const canon = new Map(); // Prüfsumme → Geometrie (gemeinsam für alle gleichen Formen)
const forms = new Map(); // Formschlüssel → [{ geo, hash, alpha, team, tint }]

/**
 * Teilformen eines Körpersatzes: undurchsichtige Körper (mit Fahnentuch als Team-Ecken bzw. Lackflächen als Tint-Ecken), je Deckkraft
 * die durchscheinenden. charred: verbrannt (ausgebranntes Auto).
 */
export function formsOf(key, S, charred = false) {
  const k = `${key}|${charred ? 1 : 0}`;
  let list = forms.get(k);
  if (list) return list;
  list = [];
  const opaque = [];
  const cloth = [];
  const glass = new Map();
  let hasTint = false;
  const glossOf = key.startsWith('car|') ? (so) => carSolidGloss(so, charred) : key === 'crate' ? crateSolidGloss : null;
  const tag = (so) => {
    const t = toned(so);
    if (!glossOf) return t;
    const g = glossOf(so);
    return g === undefined ? t : { ...t, gloss: g };
  };
  for (const so of S) {
    if (so.only === 'top') continue;
    if (so.alpha !== undefined) {
      if (!glass.has(so.alpha)) glass.set(so.alpha, []);
      glass.get(so.alpha).push(tag(so));
    } else if (!charred && so.col === FLAG_MARK) cloth.push(so);
    else {
      if (so.tint) hasTint = true;
      opaque.push(tag(so));
    }
  }
  const add = (geo, alpha, team, tint) => {
    if (!geo.getAttribute('position').count) return geo.dispose();
    const hash = hashOf(geo);
    const same = canon.get(hash);
    if (same) geo.dispose();
    else canon.set(hash, geo);
    list.push({ geo: same ?? geo, hash, alpha, team, tint, setKey: `${hash}|${alpha}|${team ? 1 : 0}|${tint ? 1 : 0}` });
  };
  if (opaque.length || cloth.length) {
    const body = solidsToGeometry(opaque, { charred, tint: hasTint, gloss: true });
    add(cloth.length ? withTeam(body, solidsToGeometry(cloth, { gloss: true })) : body, 1, cloth.length > 0, hasTint);
  }
  for (const [a, g] of glass) add(solidsToGeometry(g, { charred, gloss: true }), a, false, false);
  forms.set(k, list);
  return list;
}

// ---------- Props im Bild ----------

/** Durchscheinende Deckkraftwerte der Props-Körper (render/civprops.js, fences.js, milprops.js, refprops.js). */
const PROP_GLASS_ALPHAS = [0.18, 0.32, 0.35, 0.55, 0.88];

export class Props3D {
  constructor() {
    this.uLight = { value: new THREE.Vector3(0, 0, 1) };
    const uniforms = (alpha) => ({ uLight: this.uLight, uS: { value: HEIGHT_SCALE }, uAlpha: { value: alpha }, ...GLOSS_UNIFORMS, ...POINT_LIGHT_UNIFORMS });
    const make = (alpha, team, tint) => {
      const defines = {};
      if (team) defines.TEAM = '';
      if (tint) defines.TINT = '';
      if (alpha < 1) defines.ALPHA = '';
      const m = new THREE.ShaderMaterial({ uniforms: uniforms(alpha), vertexShader: VS, fragmentShader: FS, vertexColors: true, defines });
      m.shadowSide = THREE.DoubleSide; // dünne, einseitige Teile (Latten, Blech) werfen Schatten
      if (alpha < 1) {
        m.transparent = true;
        m.depthWrite = false;
      }
      return m;
    };
    this.mats = new Map([['o', make(1, false, false)], ['t', make(1, true, false)], ['i', make(1, false, true)]]);
    this.makeMat = make;
    // Vorwärmen: alle in den Props vorkommenden Varianten (Deckkraftwerte aus render/civprops.js, fences.js, milprops.js, refprops.js
    // sowie TEAM+TINT) schon beim Aufbau anlegen, damit sie gemeinsam kompiliert werden können.
    for (const a of PROP_GLASS_ALPHAS) this.matOf(a, false, false);
    this.matOf(1, true, true);
    this.group = new THREE.Group();
    this.group.name = 'props';
    this.sets = new Map(); // Schlüssel → { mesh, n, cap, team, tint, hasCol, art, dyn }
    this.counts = {};
    this.colors = new Map(); // Hexfarbe → [r, g, b] sRGB (0 … 1)
    this._keep = false; // Statische Instanzen-Cache: Props/Autos/Bänke/Ballen stehen lassen, nur Kisten je Bild neu
    this._tmpSets = []; // wiederverwendete Liste für Mehrteil-Props (spart .map/.some/.forEach)
    this._crateM = { key: 'crate', S: null, yaw: 0, k: 1 };
    this.noCast = new Set(); // Arten ohne Schatten auf der Schattenstufe (BALANCE.shadows3d.noCast, setzt Renderer3D.setShadows)
  }

  /** Arten ohne Schatten (art aus add: 'bench', 'bale', 'crate' …): ganze Sätze verlassen die Ebene CAST, neue Sätze ebenso. */
  setNoCast(arts) {
    this.noCast = new Set(arts);
    for (const s of this.sets.values()) this.castLayer(s);
  }

  /** Ebene CAST eines Satzes nach noCast setzen (nur undurchsichtige Sätze werfen). */
  castLayer(s) {
    if (!s.cast) return;
    if (this.noCast.has(s.art)) s.mesh.layers.disable(CAST);
    else s.mesh.layers.enable(CAST);
  }

  /** Bildanfang: Sonne (Welt, z oben); keepStatic behält statische Props bei (Kisten immer neu). */
  begin(light, keepStatic = false) {
    this.uLight.value.set(light[0], light[1], light[2]).normalize();
    this._keep = keepStatic;
    if (keepStatic) {
      for (const s of this.sets.values()) if (s.dyn) s.n = 0;
      if (this.counts.crate !== undefined) this.counts.crate = 0;
    } else {
      for (const s of this.sets.values()) s.n = 0;
      this.counts = {};
    }
  }

  matOf(alpha, team, tint) {
    const k = alpha < 1 ? `a${alpha}` : `${team ? 't' : ''}${tint ? 'i' : ''}` || 'o';
    let m = this.mats.get(k);
    if (!m) this.mats.set(k, (m = this.makeMat(alpha, team, tint)));
    return m;
  }

  /** Satz einer Form (art: Art des ersten Modells, für noCast), beim ersten Gebrauch angelegt. */
  setOf(f, cap, dyn = false, art = 'prop') {
    const key = dyn ? `d|${f.setKey}` : f.setKey;
    let s = this.sets.get(key);
    if (s) return s;
    const hasCol = !!(f.team || f.tint);
    const mesh = new THREE.InstancedMesh(f.geo, this.matOf(f.alpha, f.team, f.tint), cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (hasCol) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = f.alpha >= 1;
    this.group.add(mesh);
    s = { mesh, n: 0, cap, team: f.team, tint: f.tint, hasCol, dyn, art, cast: f.alpha >= 1 };
    this.castLayer(s);
    this.sets.set(key, s);
    return s;
  }

  rgbOfFlag(hex) {
    let c = this.colors.get(hex);
    if (!c) {
      const v = rgbOf(hex);
      this.colors.set(hex, (c = [v[0] / 255, v[1] / 255, v[2] / 255]));
    }
    return c;
  }

  /**
   * Modell m ({ key, S, yaw, k = 1, charred }) am Weltpunkt (x, y) auf Höhe h, um yaw gedreht, Maßstab k; flag: Farbe des Fahnentuchs
   * (Hex) oder null; art: Zähler im Prüfteil. false = ein Satz ist voll (dann malt der Renderer das Bild).
   */
  add(m, x, y, h, flag = null, art = 'prop') {
    const list = formsOf(m.key, m.S, !!m.charred);
    const len = list.length;
    const cap = art === 'car' ? CAP_CAR : CAP;
    const dyn = art === 'crate';
    const sets = this._tmpSets;
    sets.length = len;
    for (let i = 0; i < len; i++) {
      const s = this.setOf(list[i], cap, dyn, art);
      if (s.n >= s.cap) return false;
      sets[i] = s;
    }
    const yaw = m.yaw ?? 0;
    const k = m.k ?? 1;
    const c = Math.cos(yaw) * k;
    const sn = Math.sin(yaw) * k;
    for (let i = 0; i < len; i++) {
      const s = sets[i];
      const a = s.mesh.instanceMatrix.array;
      const o = s.n * 16;
      a[o] = c;
      a[o + 1] = sn;
      a[o + 2] = 0;
      a[o + 3] = 0;
      a[o + 4] = -sn;
      a[o + 5] = c;
      a[o + 6] = 0;
      a[o + 7] = 0;
      a[o + 8] = 0;
      a[o + 9] = 0;
      a[o + 10] = k;
      a[o + 11] = 0;
      a[o + 12] = x;
      a[o + 13] = y;
      a[o + 14] = h;
      a[o + 15] = 1;
      if (s.hasCol) {
        const hex = s.tint ? (m.charred ? charColor(m.tint ?? '#ffffff') : m.tint ?? '#ffffff') : flag ?? '#e8e6dc';
        s.mesh.instanceColor.array.set(this.rgbOfFlag(hex), s.n * 3);
      }
      s.n++;
    }
    this.counts[art] = (this.counts[art] ?? 0) + 1;
    return true;
  }

  /** Versorgungskiste (Kantenlänge s Welt-px) am Weltpunkt, base über der Geländehöhe h (auf dem Rücken eines Trägers). */
  crate(x, y, s, base, h) {
    const cm = this._crateM;
    cm.S ??= crateSolids3d();
    cm.k = s / 16;
    return this.add(cm, x, y, h + base, null, 'crate');
  }

  /** Bildende: Zahl der Instanzen je Satz setzen, leere verstecken. Statische Sätze bei Cache-Treffer nicht neu hochladen. */
  end() {
    const keep = this._keep;
    for (const s of this.sets.values()) {
      if (keep && !s.dyn) continue;
      const m = s.mesh;
      m.count = s.n;
      m.visible = s.n > 0;
      if (!s.n) continue;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, s.n * 16);
      m.instanceMatrix.needsUpdate = true;
      if (s.hasCol) {
        m.instanceColor.clearUpdateRanges();
        m.instanceColor.addUpdateRange(0, s.n * 3);
        m.instanceColor.needsUpdate = true;
      }
    }
  }

  /** Props im Bild je Art und sichtbare Sätze (= Draw-Calls ohne Schattenkarte), Dreiecke. */
  stats() {
    const out = { ...this.counts, total: 0, calls: 0, tris: 0 };
    for (const v of Object.values(this.counts)) out.total += v;
    for (const s of this.sets.values()) {
      if (!s.n) continue;
      out.calls++;
      out.tris += trisOf(s.mesh.geometry) * s.n;
    }
    return out;
  }

  dispose() {
    for (const s of this.sets.values()) s.mesh.dispose();
    for (const m of this.mats.values()) m.dispose();
  }
}
