// Zerstörung (Paket „Zerstörung – Grundlage“): Schaden an Gebäuden in Stufen, ohne Geometrie-Varianten. Stadtzellen (c.ents), Häuser der
// Kartenstadt (garrison.js hp/maxHp) und Militärgebäude (b.hp/b.maxHp) tragen ihren Schadensanteil als Stufe 0 … 3 (damageStage aus
// BALANCE.ruin3d.stages); Town3D schreibt sie je Instanz in das Attribut aDmg (= Stufe / 3, stageValue), der Shader des Baukastens (kit3d.js)
// malt daraus Einschüsse und Ruß (Stufe 1), Löcher in Wänden und Dach (Stufe 2) und verkohlte, offene Gebäude (Stufe 3). Löcher folgen
// einem Rauschen in Objektkoordinaten (DMG_GLSL, gleich im Bild und in der Schattenkarte: makeDamageDepthMaterial); durch Löcher sind die
// Innenseiten dunkel zu sehen. Ereignisse „Stufenwechsel“ für Folgepakete (Trümmer, Brand): DamageWatch, scanDamage, renderer.damageEvents
// (Vertrag in docs/architektur/render3d.md, Abschnitt „Zerstörung“). Nur Darstellung, liest das Spiel, ändert es nie.
import * as THREE from '../vendor/three/three.module.min.js';
import { BALANCE } from '../data/balance.js';
import { KINDS, FLAT_KINDS } from '../data/citykinds.js';
import { cellRect, bigCenter, bigSizeAt } from '../game/city/cells.js';

const R = BALANCE.ruin3d;
const TILE = BALANCE.map.tile;
/** Stufe eines eingestürzten bzw. zerstörten Gebäudes (Ruine, Schutt) in den Ereignissen. */
export const RUINED = R.stages.length + 1;
const NST = R.stages.length + 1; // Stufen 0 … 3

/** Schadensstufe 0 … 3 zum Schadensanteil d (0 = heil, 1 = zerstört): Zahl der Schwellen aus BALANCE.ruin3d.stages, die d erreicht. */
export function damageStage(d, stages = R.stages) {
  let s = 0;
  for (let i = 0; i < stages.length; i++) if (d >= stages[i]) s++;
  return s;
}

/** Wert des Instanz-Attributs aDmg zu einer Stufe (0 … 1); ändert sich nur beim Stufenwechsel, nicht bei jedem Treffer. */
export const stageValue = (s) => s / R.stages.length;

/** Schadensanteil 0 … 1 aus Trefferpunkten (hp, maxHp); ohne maxHp 0. */
export const hpDamage = (hp, maxHp) => (maxHp > 0 ? Math.max(0, Math.min(1, 1 - hp / maxHp)) : 0);

// ---------- Rauschen (GLSL und gleicher JS-Spiegel für die Schwellen) ----------

const fract = (x) => x - Math.floor(x);
const hash3 = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const c = (a, b, d) => hash3(ix + a, iy + b, iz + d);
  const z0 = lerp(lerp(c(0, 0, 0), c(1, 0, 0), fx), lerp(c(0, 1, 0), c(1, 1, 0), fx), fy);
  const z1 = lerp(lerp(c(0, 0, 1), c(1, 0, 1), fx), lerp(c(0, 1, 1), c(1, 1, 1), fx), fy);
  return lerp(z0, z1, fz);
}
/** Feld der Löcher und Flecken (wie dFbm im GLSL): zwei Oktaven Wertrauschen, 0 … 1. */
export const dmgFbm = (x, y, z) => 0.62 * noise3(x, y, z) + 0.38 * noise3(x * 2.17 + 5.3, y * 2.17 + 1.7, z * 2.17 + 3.1);

// Verteilung des Felds einmal messen (feste Folge, kein Zufall des Spiels): Schwelle zu einem Flächenanteil p = Wert, über dem p liegt
const SAMPLE = (() => {
  const n = 6000;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = dmgFbm(fract(i * 0.7548776662) * 53, fract(i * 0.5698402910) * 47, fract(i * 0.4301597090) * 41);
  return out.sort();
})();
/** Schwelle des Felds, über der der Anteil p der Fläche liegt (p ≤ 0: nie, 2). */
export function dmgThreshold(p) {
  if (p <= 0) return 2;
  if (p >= 1) return -1;
  return SAMPLE[Math.min(SAMPLE.length - 1, Math.floor((1 - p) * SAMPLE.length))];
}

const f = (x) => Number(x).toFixed(4);
const arr = (list) => `float[${NST}](${list.map((x) => f(x)).join(', ')})`;
const thr = (list, add = 0) => arr(list.map((p) => (p > 0 ? dmgThreshold(p + add) : 2)));

/**
 * GLSL der Zerstörung (Bild und Schattenkarte): dmgStage(aDmg) → 0 … 3, dmgSeed(Lage des Gebäudes) → Versatz des Rauschens je Gebäude,
 * dmgField(o, seed) → Feld in Objektkoordinaten o (Welt-px, z = Höhe), dmgOpen(n, Stufe) bzw. dmgRim(n, Stufe) → Schwelle des Lochs bzw.
 * des verkohlten Rands (Feld darüber: offen bzw. verkohlt; 2 = nie), dmgCut(o, n, aDmg, Lage) → 1 = Loch (Fläche fehlt).
 * Wände: |n.z| ≤ 0,3, sonst Dach (auch Unterseiten); Löcher erst ab der Höhe minH.
 */
export const DMG_GLSL = `
const float D_WALL[${NST}] = ${thr(R.wall)};
const float D_ROOF[${NST}] = ${thr(R.roof)};
const float D_WALL_RIM[${NST}] = ${thr(R.wall, R.rim)};
const float D_ROOF_RIM[${NST}] = ${thr(R.roof, R.rim)};
const float D_SOOT[${NST}] = ${thr(R.soot)};
const float D_SHOTS[${NST}] = ${arr(R.shots)};
const float D_LIT[${NST}] = ${arr(R.lit)};
int dmgStage(float v) { return int(v * ${f(R.stages.length)} + 0.5); }
float dHash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dNoise3(vec3 p) {
  vec3 i = floor(p), q = fract(p);
  q = q * q * (3.0 - 2.0 * q);
  float z0 = mix(mix(dHash3(i), dHash3(i + vec3(1.0, 0.0, 0.0)), q.x), mix(dHash3(i + vec3(0.0, 1.0, 0.0)), dHash3(i + vec3(1.0, 1.0, 0.0)), q.x), q.y);
  float z1 = mix(mix(dHash3(i + vec3(0.0, 0.0, 1.0)), dHash3(i + vec3(1.0, 0.0, 1.0)), q.x), mix(dHash3(i + vec3(0.0, 1.0, 1.0)), dHash3(i + 1.0), q.x), q.y);
  return mix(z0, z1, q.z);
}
float dFbm(vec3 p) { return 0.62 * dNoise3(p) + 0.38 * dNoise3(p * 2.17 + vec3(5.3, 1.7, 3.1)); }
vec3 dmgSeed(vec2 s) {
  vec2 c = floor(s / 4.0 + 0.37); // Kante des Rasters nicht auf glatten Lagen (sonst flackert der Wert je Pixel zwischen zwei Häusern)
  return vec3(fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453) * 37.0, fract(sin(dot(c, vec2(39.346, 11.135))) * 24634.6345) * 29.0, 0.0);
}
// Feld an der Mitte des Steins (Wand: Mauerverband brick, versetzte Reihen; Dach: Ziegelraster), damit Lochränder gemauert aussehen
float dmgField(vec3 o, vec3 n, vec3 seed) {
  vec3 q = o;
  if (abs(n.z) > 0.3) q.xy = (floor(o.xy / ${f(R.brick[0])}) + 0.5) * ${f(R.brick[0])};
  else {
    float row = floor(o.z / ${f(R.brick[1])});
    float off = mod(row, 2.0) * ${f(R.brick[0] / 2)};
    q = vec3((floor((o.xy + off) / ${f(R.brick[0])}) + 0.5) * ${f(R.brick[0])} - off, (row + 0.5) * ${f(R.brick[1])});
  }
  return dFbm(q * ${f(1 / R.scale)} + seed);
}
float dmgOpen(vec3 n, int st) { return abs(n.z) > 0.3 ? D_ROOF[st] : D_WALL[st]; }
float dmgRim(vec3 n, int st) { return abs(n.z) > 0.3 ? D_ROOF_RIM[st] : D_WALL_RIM[st]; }
float dmgCut(vec3 o, vec3 n, float dmg, vec2 s) {
  int st = dmgStage(dmg);
  if (st < 2 || o.z < ${f(R.minH)}) return 0.0;
  return step(dmgOpen(n, st), dmgField(o, n, dmgSeed(s)));
}`;

/**
 * Farbe einer beschädigten Fläche (nur Baukasten, nach DMG_GLSL einbinden): Ruß in Flecken (Anteil soot je Stufe), verkohlter Rand um
 * Löcher (v = Feld, t/r = Schwellen aus dmgOpen/dmgRim), Einschüsse an Wänden (Raster shotSize). Gibt die Farbe zurück; dmgSoot = Rußanteil
 * der Stelle (macht matt).
 */
export const DMG_TINT_GLSL = `
float dmgSoot;
vec3 dmgTint(vec3 c, vec3 o, vec3 n, int st, vec3 seed, float v, float t, float r) {
  dmgSoot = 0.0;
  if (o.z < 0.3) return c; // Bodenflächen des Grundstücks bleiben
  // Ruß in senkrecht gestreckten Fahnen, oben dichter, mit weichem Rand
  float fs = dFbm(o * vec3(${f(0.8 / R.scale)}, ${f(0.8 / R.scale)}, ${f(0.4 / R.scale)}) + seed.yxz + 17.0);
  float s = smoothstep(D_SOOT[st] - 0.07, D_SOOT[st] + 0.05, fs) * (0.55 + 0.45 * smoothstep(0.0, 14.0, o.z));
  if (r < t) s = max(s, smoothstep(r, t, v)); // verkohlter Rand um Löcher (ohne Löcher r = t: smoothstep wäre undefiniert)
  dmgSoot = s;
  c = mix(c, c * ${f(R.sootDark)}, s);
  if (abs(n.z) < 0.3 && o.z > 1.0) {
    // Einschüsse: je Rasterzelle der Wand höchstens einer, dunkler Kern, heller abgeplatzter Rand
    vec2 q = vec2(abs(n.x) > abs(n.y) ? o.y : o.x, o.z) / ${f(R.shotSize)};
    vec3 ci = vec3(floor(q), seed.x);
    float burst = 0.3 + 1.4 * smoothstep(0.35, 0.7, dNoise3(vec3(q * 0.22, seed.z + 3.0))); // Einschüsse in Gruppen (Feuerstöße)
    if (dHash3(ci) < D_SHOTS[st] * burst) {
      vec2 p = fract(q) - 0.5 - (vec2(dHash3(ci + 1.3), dHash3(ci + 2.7)) - 0.5) * 0.4;
      float d = length(p);
      float chip = smoothstep(0.17, 0.25, d) * (1.0 - smoothstep(0.3, 0.4, d));
      c = mix(c, min(c * 1.3 + 0.07, 1.0), chip * 0.6);
      c = mix(c, vec3(0.05, 0.045, 0.04), 1.0 - smoothstep(0.12, 0.19, d));
    }
  }
  return c;
}`;

/** Farbe der Innenseiten (durch Löcher sichtbare Rückseiten) als GLSL-vec3. */
export const DMG_INSIDE = `vec3(${R.inside.map(f).join(', ')})`;

/**
 * Tiefenmaterial der Gebäude für die Schattenkarte (customDepthMaterial der Sätze in Town3D): wie three MeshDepthMaterial, verwirft aber
 * die Löcher (dmgCut), damit Licht durch offene Wände und Dächer fällt. Liest die Attribute aDmg, position, normal.
 */
export function makeDamageDepthMaterial() {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (sh) => damageDepthShader(sh);
  mat.customProgramCacheKey = () => 'ruin3d-depth';
  return mat;
}

/** Text des Tiefen-Shaders anpassen (onBeforeCompile; einzeln prüfbar). */
export function damageDepthShader(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aDmg;\nvarying vec4 vDmgO;\nvarying vec3 vDmgN;\nvarying vec2 vDmgS;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n  vDmgO = vec4(position, aDmg);\n  vDmgN = normal;\n  vec4 dmgO0 = vec4(0.0, 0.0, 0.0, 1.0);\n  #ifdef USE_INSTANCING\n  dmgO0 = instanceMatrix * dmgO0;\n  #endif\n  vDmgS = (modelMatrix * dmgO0).xz;`,
    );
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec4 vDmgO;\nvarying vec3 vDmgN;\nvarying vec2 vDmgS;\n${DMG_GLSL}`)
    .replace('void main() {', 'void main() {\n  if (vDmgO.w > 0.01 && dmgCut(vDmgO.xyz, vDmgN, vDmgO.w, vDmgS) > 0.5) discard;');
  return sh;
}

// ---------- Ereignisse „Stufenwechsel“ ----------

const mixH = (h, v) => Math.imul(h ^ (v | 0), 16777619) >>> 0;

/**
 * Merkt sich je Gebäude die Stufe und meldet Wechsel. Je Bild: begin(), see(…) je Gebäude, end(). events = Liste dieses Bilds
 * ({ kind, id, x, y, w, h, from, to, ref }; to = RUINED: eingestürzt bzw. zerstört), stamp = Prüfwert über alle Stufen (statische Sätze
 * nur bei Änderung neu). Beim ersten Sehen eines Gebäudes kein Ereignis. Verschwindet ein Militärgebäude, ohne abgerissen zu sein
 * (ref.demolished), meldet end() RUINED; verschwindende Stadtzellen und Häuser (geräumt, neu gebaut) melden nichts.
 */
export class DamageWatch {
  constructor() {
    this.prev = new Map(); // Schlüssel → { stage, gen, kind, ref, x, y, w, h }
    this.gen = 0;
    this.events = [];
    this.stamp = 0;
    this._h = 0;
  }

  /** Alles vergessen (neue Partie). */
  reset() {
    this.prev.clear();
    this.events = [];
  }

  begin() {
    this.gen++;
    if (this.events.length) this.events = [];
    this._h = 2166136261;
  }

  /** Gebäude key (Zahl) mit Stufe stage (0 … 3 oder RUINED), Art kind ('city', 'house', 'mil'), Gegenstück ref, Lage und Maß (Welt-px). */
  see(key, stage, kind, ref, x, y, w, h) {
    this._h = mixH(mixH(this._h, key), stage);
    const e = this.prev.get(key);
    if (!e) {
      this.prev.set(key, { stage, gen: this.gen, kind, ref, x, y, w, h });
      return;
    }
    if (e.stage !== stage) this.events.push({ kind, id: key, x, y, w, h, from: e.stage, to: stage, ref });
    e.stage = stage;
    e.gen = this.gen;
    e.ref = ref;
    e.x = x;
    e.y = y;
    e.w = w;
    e.h = h;
  }

  end() {
    for (const [key, e] of this.prev) {
      if (e.gen === this.gen) continue;
      if (e.kind === 'mil' && !e.ref?.demolished && e.stage !== RUINED) {
        this.events.push({ kind: e.kind, id: key, x: e.x, y: e.y, w: e.w, h: e.h, from: e.stage, to: RUINED, ref: e.ref });
      }
      this.prev.delete(key);
    }
    this.stamp = this._h;
    return this.events;
  }
}

const KEY_CITY = 1e9; // Schlüssel: Stadtzelle (Team + 1) · 1e6 + Zelle, Haus 2e9 − id (id < 0), Militär 3e9 + id
const KEY_HOUSE = 2e9;
const KEY_MIL = 3e9;
const FLAT = new Set(FLAT_KINDS);

/**
 * Stufen aller Gebäude des Spiels g in watch eintragen (begin … end, liefert die Ereignisse dieses Bilds): Stadtzellen und Großbauten
 * (Mitte; Ruine = RUINED), Häuser der Kartenstadt (eingestürzt = RUINED), Militärgebäude (fertige; zerstört über end()).
 * Unabhängig von Sicht und Nebel (wer Ereignisse zeigt, prüft den Ort selbst).
 */
export function scanDamage(g, watch) {
  watch.begin();
  const cities = g.city;
  if (cities) {
    for (let ci = 0; ci < cities.length; ci++) {
      const c = cities[ci];
      const list = c.list;
      for (let k = 0; k < list.length; k++) {
        const i = list[k];
        const p = c.part?.[i];
        const a = p ? p - 1 : i;
        if (a !== i) continue; // übrige Zellen eines Großbaus: zählt die Mitte
        const kind = KINDS[c.kind[i] - 1];
        if (!kind || FLAT.has(kind)) continue;
        let stage;
        if (!c.level[i]) {
          if (!(c.timer[a] < 0)) continue; // Baustelle
          stage = RUINED;
        } else {
          const e = c.ents.get(i);
          stage = e ? damageStage(hpDamage(e.hp, e.def.hp)) : 0;
        }
        const key = KEY_CITY + (c.team + 1) * 1e6 + i;
        if (stage === 0 && !watch.prev.has(key)) {
          watch.see(key, 0, 'city', c, 0, 0, 0, 0); // heile Zelle: Lage erst beim Wechsel nötig
          continue;
        }
        const col = i % c.cols;
        const n = p ? bigSizeAt(c, i) : 1;
        const ctr = p ? bigCenter(c, i, n) : cellRect(c, col, (i - col) / c.cols);
        watch.see(key, stage, 'city', c, ctr.x, ctr.y, n * c.cell, n * c.cell);
      }
    }
  }
  const houses = g.houses;
  if (houses) {
    for (let i = 0; i < houses.length; i++) {
      const hs = houses[i];
      const stage = hs.ruined ? RUINED : damageStage(hpDamage(hs.hp, hs.maxHp));
      watch.see(KEY_HOUSE - hs.id, stage, 'house', hs, hs.x, hs.y, hs.pw, hs.ph);
    }
  }
  const blds = g.buildings;
  if (blds) {
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (!b.alive || !b.built) continue;
      watch.see(KEY_MIL + b.id, damageStage(hpDamage(b.hp, b.maxHp)), 'mil', b, b.x, b.y, b.w * TILE, b.h * TILE);
    }
  }
  return watch.end();
}
