// Baukasten 3D (Plan „3D mit three.js“, Stufe 2, Paket „Baukasten 3D“): die Bauteile aus render/isokit.js als echte three-Geometrie
// (alle Seiten, auch die hinteren), damit Gebäude in jeder Drehung stimmen. Gleiche Namen und Maße wie isokit.js: örtliche
// Koordinaten u = Welt-x, v = Welt-y ab dem Ankerpunkt, h = Höhe (Welt-px). Ein Gebäude ist ein Kit3D, in das alle Teile schreiben;
// geometry() liefert eine einzige BufferGeometry (zusammengeführt wie mergeGeometries, nur ohne Umweg): ein Draw-Call je Gebäude,
// ein Material (makeKitMaterial) für alle Gebäude. Gebaut wird je Variante einmal, unabhängig von Jahreszeit und Tageszeit.
//
// Je Ecke: position, normal (Spielachsen, z oben), color (sRGB wie die gemalten Farben, ohne Umrechnung), aUv (Welt-px entlang der
// Fläche: Wände waagrecht/senkrecht, Dächer entlang First/Hang, Flächen u/v) und aInfo = (Material, Fenster, Schnee):
//   Material 0 = ohne Foto, sonst 1 + Index in KIT_MATS (Fotos aus materials.js, Mischung „overlay“ mit Deckkraft und Kachelgröße
//   aus MATS wie im gemalten Bild); Fenster = Zufallswert / Anteil beleuchteter Fenster (≤ 1: am Tag warm beleuchtet wie gemalt,
//   nachts gehen mehr an, NIGHT_MORE), sonst 99; Schnee 1 = Oberseite darf Schnee tragen (Dächer), 2 = Bodenfläche (Rasen, Wege:
//   Schnee, aber kein Sonnenlicht, volle Farbe wie die gemalten Bodenflächen), 0 = nie.
// aGloss = Glanzklasse (Paket „Glanz – Gebäude“, Nummer aus BALANCE.gloss3d.classes, shade3d.js glossIndex): o.gloss der Fläche, sonst
//   Fenster → glass, Foto Blech → sheet, Ziegel und Dachziegel → brick, Putz und Beton → plaster, Lack → paint; Bodenflächen, Glut,
//   Teamfarbe und Flächen ohne Foto matt (kitGloss).
// aDmg = Schadensstufe / 3 je Instanz (Paket „Zerstörung – Grundlage“, Town3D, damage3d.js): Ruß, Einschüsse, Löcher (discard) mit dunklen
//   Innenseiten; fehlt das Attribut, gilt 0 (heil).
// Schnee und Nacht wirken im Shader (uSnow, uNight): Schnee auf Flächen, die nach oben zeigen, gemischt wie season.js snowy (0,72).
// Licht wie Einheiten und Bäume (units3d.js): Helligkeit 0,56 + 0,44 · max(0, n · Sonne), Sonne = Renderer.lightVec. Gebäude
// werfen Schatten (Ebene CAST) und empfangen sie (Schattenkarte der Sonne, sun3d.js; Stärke wie der Schattenfänger, uShade).
// Umlaufsinn: gegen den Uhrzeiger um die Außennormale in Spielachsen (three spiegelt selbst, camera3d.js); poly() dreht nach dem
// Normalenhinweis um. Nur Darstellung, liest nichts vom Spiel.
import * as THREE from '../vendor/three/three.module.min.js';
import { SHADE_GLSL, GLOSS_VS_GLSL, GLOSS_UNIFORMS, POINT_LIGHT_UNIFORMS, glossIndex } from './shade3d.js';
import { BALANCE } from '../data/balance.js';
import { FOG_EXPLORED_ALPHA } from '../render/ground.js';
import { MATS, wallMat, roofMat, flatMat } from '../render/materials.js';
import { rgbOf } from '../render/color.js';
import { shade, tint, GLASS, SILL, LEAF, rnd } from '../render/isokit.js';
import { HEIGHT_SCALE } from './camera3d.js';
import { indexGeometry } from './index3d.js';
import { DMG_GLSL, DMG_TINT_GLSL, DMG_INSIDE } from './damage3d.js';

const MAP_W = BALANCE.map.width;

/** Materialfotos der Gebäude in der Reihenfolge der Texturebenen (aInfo.x − 1). */
export const KIT_MATS = ['plaster', 'brick', 'concrete', 'tile', 'metal', 'wood', 'gravel', 'paint'];
const MAT_INDEX = new Map(KIT_MATS.map((m, i) => [m, i + 1]));
const NO_WIN = 99; // aInfo.y für alles, was kein Fenster ist
const TEAM_WIN = 97; // aInfo.y für Flächen in Teamfarbe (Werke): der Shader nimmt die Farbe der Instanz (instanceColor)
const TINT_WIN = 96; // aInfo.y für getönte Flächen (Kartenstadt): der Shader multipliziert Eckfarbe · instanceColor
const WINDOW_GLASS = '#365068';
const WARM = '#ffbe6e'; // warmes Innenlicht nach Art Direction
export const NIGHT_MORE = 2.5; // nachts brennt Licht in so viel mehr Fenstern (Faktor auf den Anteil)
export const GLOW_NIGHT = 1.6; // Leuchtwert (aInfo.y) für Licht nur bei Nacht: Schaufenster, Laternen, Glaskanzeln
const SNOW_MIX = 0.72; // wie season.js ROOF_SNOW
const SNOW_COL = [226, 232, 240];
const LOT_SNOW = [216, 224, 230];
const LOT_GRASS = ['#6a854b', '#738d53'];
const LEAVES = { gloss: 'leaves' };
const FACE_N = { s: [0, 1, 0], n: [0, -1, 0], e: [1, 0, 0], w: [-1, 0, 0] };
const FACE_SEED = { s: 0, e: 7, n: 3, w: 11 }; // Zufall der Fensterbeleuchtung je Seite ('s', 'e' wie isokit.js)
const TAU = Math.PI * 2;
const FLOOR_H = 6; // Quader ab dieser Höhe (Welt-px) sind Gebäudekörper mit Innenboden (Zerstörung: durch Löcher sichtbar)
const FLOOR_Z = BALANCE.ruin3d.floor; // Höhe des Innenbodens (Schutt; über den Grashalmen, die unter Häusern wachsen)
/** Glanzklasse je Materialfoto (BALANCE.gloss3d.classes); Fotos ohne Eintrag und Flächen ohne Foto sind matt. */
export const MAT_GLOSS = { metal: 'sheet', brick: 'brick', tile: 'brick', plaster: 'plaster', concrete: 'plaster', paint: 'paint' };

/**
 * Glanzklasse (Name) einer Fläche: o.gloss geht vor; Bodenflächen, Glut (z ≥ 2) und Teamfarbe matt, Fenster (Leuchtwert < 96) Glas,
 * sonst nach dem Foto (MAT_GLOSS).
 */
export function kitGloss(o, z, w) {
  if (o.gloss !== undefined) return o.gloss;
  if (z >= 2 || w === TEAM_WIN) return 'matte';
  if (w < TINT_WIN) return 'glass';
  return (o.mat && MAT_GLOSS[o.mat]) || 'matte';
}

const colOf = (c) => rgbOf(c).map((x) => x / 255);
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-12 ? null : [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Punkt auf einer Wand: 's' (Ebene v = plane, nach +v), 'n' (nach −v), 'e' (Ebene u = plane, nach +u), 'w' (nach −u); off ragt heraus. */
function onFace(face, plane) {
  switch (face) {
    case 's': return (a, h, off = 0) => [a, plane + off, h];
    case 'n': return (a, h, off = 0) => [a, plane - off, h];
    case 'e': return (a, h, off = 0) => [plane + off, a, h];
    default: return (a, h, off = 0) => [plane - off, a, h];
  }
}

/** Flächenbasis der Fotos: X waagrecht entlang der Fläche, Y den Hang hinab bzw. nach unten; Flächen nach oben: u, v. */
function uvAxes(n) {
  if (Math.abs(n[2]) > 0.95) return [[1, 0, 0], [0, 1, 0]];
  const X = norm([-n[1], n[0], 0]);
  const Y = norm(cross(n, X));
  return [X, Y[2] > 0 ? [-Y[0], -Y[1], -Y[2]] : Y];
}

/** Sammelt die Dreiecke eines Gebäudes (alle Teile, ein Puffer). */
export class Kit3D {
  constructor(opts = {}) {
    this.p = [];
    this.n = [];
    this.c = [];
    this.t = [];
    this.i = [];
    this.g = []; // Glanzklasse je Ecke (aGloss)
    this.team = false; // true: Teile in Teamfarbe (aInfo.y = TEAM_WIN), mit der Farbe der Instanz getönt
    this.tint = false; // true: Flächen werden mit instanceColor multipliziert (aInfo.y = TINT_WIN, Kartenstadt-Hausfarbe)
    this.coarse = !!opts.coarse; // true: grobe Fern-Geometrie (spart Fensterkreuze, Rahmen, Zaunpfosten, Rippen, Segmentzahl)
  }

  get tris() {
    return this.p.length / 9;
  }

  vert(p, n, col, uv, info) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.c.push(col[0], col[1], col[2]);
    this.t.push(uv[0], uv[1]);
    this.i.push(info[0], info[1], info[2]);
    this.g.push(info[3] ?? 0);
  }

  /**
   * aInfo einer Fläche aus den Optionen o (mat: Name oder null, win: Fensterwert, snow: false = nie Schnee, ground: Bodenfläche,
   * bare: Bodenfläche ohne Schnee in voller Farbe wie die gemalten Werke, emit: leuchtet selbst, ohne Licht, Schnee und Schatten
   * (Glut, Flammen), inner: Innenboden (nur durch Löcher beschädigter Gebäude zu sehen, damage3d.js), gloss: Glanzklasse, sonst kitGloss). Ist this.team gesetzt, trägt die Fläche die Teamfarbe der Instanz (Werke);
   * bei this.tint/o.tint TINT_WIN. Ergebnis [Material, Fenster, Schnee, Glanzklasse].
   */
  info(o) {
    const z = o.inner ? 5 : o.emit ? 4 : o.bare ? 3 : o.snow === false ? 0 : o.ground ? 2 : 1;
    const w = o.win ?? (this.team ? TEAM_WIN : (o.tint ?? this.tint) ? TINT_WIN : NO_WIN);
    return [o.mat ? MAT_INDEX.get(o.mat) ?? 0 : 0, w, z, glossIndex(kitGloss(o, z, w))];
  }

  /**
   * Ebene Fläche (konvex, Ecken der Reihe nach) in Farbe col. o.n: Normalenhinweis (zeigt die errechnete Normale weg, wird die
   * Fläche umgedreht), o.mat, o.win, o.snow wie info().
   */
  poly(pts, col, o = {}) {
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k];
      const b = pts[(k + 1) % pts.length];
      nx += (a[1] - b[1]) * (a[2] + b[2]);
      ny += (a[2] - b[2]) * (a[0] + b[0]);
      nz += (a[0] - b[0]) * (a[1] + b[1]);
    }
    let n = norm([nx, ny, nz]);
    if (!n) return;
    let cols = Array.isArray(col) ? col : null; // Farbe je Ecke (Verlauf, z. B. Glasfassade)
    if (o.n && dot(n, o.n) < 0) {
      pts = pts.slice().reverse();
      if (cols) cols = cols.slice().reverse();
      n = [-n[0], -n[1], -n[2]];
    }
    const [X, Y] = uvAxes(n);
    const C = cols ? cols.map(colOf) : colOf(col);
    const info = this.info(o);
    for (let k = 1; k < pts.length - 1; k++) {
      for (const j of [0, k, k + 1]) {
        const p = pts[j];
        this.vert(p, n, cols ? C[j] : C, [dot(p, X), dot(p, Y)], info);
      }
    }
  }

  /** Viereck auf einer Wand (face, plane) von a0 bis a1 und h0 bis h1, off vor der Wand. */
  facePanel(face, plane, a0, a1, h0, h1, col, off = 0, o = {}) {
    const p = onFace(face, plane);
    this.poly([p(a0, h0, off), p(a1, h0, off), p(a1, h1, off), p(a0, h1, off)], col, { ...o, n: FACE_N[face] });
  }

  /** Fläche am Boden (Rasen, Weg) auf Höhe h: ungeschattet in voller Farbe wie isokit.flat (nur Schatten und Schnee wirken). */
  flat(u0, u1, v0, v1, col, h = 0.05, o = {}) {
    this.poly([[u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h]], col, { ground: true, ...o, mat: o.mat !== undefined ? o.mat : flatMat(col), n: [0, 0, 1] });
  }

  /** Grundstücksrasen mit weichen Farbverläufen über dieselbe Fläche, ohne aufgesetzte Mähstreifen. */
  lawn(u0, u1, v0, v1, h = 0.02) {
    const corner = Math.floor(rnd(u0 * 73 + v0 * 31 + u1 * 17 + v1 * 47) * 4);
    const colors = Array(4).fill(LOT_GRASS[0]);
    colors[corner] = LOT_GRASS[1];
    this.flat(u0, u1, v0, v1, colors, h, { mat: null });
  }

  /**
   * Quader mit allen vier Wänden und Deckel (wie isokit.box, dort nur die sichtbaren). Wandfoto wallMat(wall), Deckel wie die Wand
   * oder flatMat(top). o.top = false: ohne Deckel (für parapet), o.bottom: mit Boden, o.floor = false: ohne Innenboden (sonst bei Körpern
   * ab dem Boden, mindestens FLOOR_H hoch, für Löcher beschädigter Gebäude), o.mat/o.topMat: Fotos vorgeben, o.win: Wände
   * als Fenster (Leuchtwert wie winsAt, z. B. GLOW_NIGHT für Glaskanzeln und Laternen).
   */
  box(u0, u1, v0, v1, h0, h1, wall, top = wall, o = {}) {
    const mat = o.mat !== undefined ? o.mat : wallMat(wall);
    const w = { mat, snow: o.snow, win: o.win, gloss: o.gloss };
    this.facePanel('s', v1, u0, u1, h0, h1, wall, 0, w);
    this.facePanel('n', v0, u0, u1, h0, h1, wall, 0, w);
    this.facePanel('e', u1, v0, v1, h0, h1, wall, 0, w);
    this.facePanel('w', u0, v0, v1, h0, h1, wall, 0, w);
    if (o.top !== false) {
      const tm = o.topMat !== undefined ? o.topMat : top === wall ? mat : flatMat(top);
      this.poly([[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], top, { mat: tm, snow: o.snow, n: [0, 0, 1] });
    }
    if (o.bottom) this.poly([[u0, v0, h0], [u1, v0, h0], [u1, v1, h0], [u0, v1, h0]], wall, { mat, n: [0, 0, -1] });
    // Innenboden eines Gebäudekörpers (ab dem Boden, mindestens FLOOR_H hoch): nur durch Löcher zu sehen (Zerstörung, damage3d.js)
    if (h0 <= 0.5 && h1 - h0 >= FLOOR_H && o.floor !== false) this.poly([[u0, v0, FLOOR_Z], [u1, v0, FLOOR_Z], [u1, v1, FLOOR_Z], [u0, v1, FLOOR_Z]], wall, { inner: true, mat: null, n: [0, 0, 1] });
  }

  /** Sockel: dunkler Streifen unten um alle vier Wände, d vor der Wand. */
  plinth(u0, u1, v0, v1, col, h = 1.6, d = 0.25) {
    this.box(u0 - d, u1 + d, v0 - d, v1 + d, 0, h, shade(col, 0.3), shade(col, 0.3), { mat: null });
  }

  /** Gesims: umlaufendes Band auf Höhe h (Dicke t), d vor der Wand; col z. B. shade(wall, 0.15). */
  ledge(u0, u1, v0, v1, h, col, d = 0.5, t = 0.7) {
    this.box(u0 - d, u1 + d, v0 - d, v1 + d, h - t / 2, h + t / 2, col, col, { mat: null });
  }

  /** Farbband auf allen vier Wänden von h0 bis h1 (knapp vor der Wand). */
  wallBand(u0, u1, v0, v1, h0, h1, col, d = 0.06) {
    const mat = wallMat(col);
    this.facePanel('s', v1, u0 - d, u1 + d, h0, h1, col, d, { mat });
    this.facePanel('n', v0, u0 - d, u1 + d, h0, h1, col, d, { mat });
    this.facePanel('e', u1, v0 - d, v1 + d, h0, h1, col, d, { mat });
    this.facePanel('w', u0, v0 - d, v1 + d, h0, h1, col, d, { mat });
  }

  /**
   * Fenster an den Stellen at (Mitte entlang der Wand), je Reihe [h0, h1], Breite ww (wie isokit.winsAt): Rahmen, Glas, wahlweise
   * Kreuz (o.cross) und Läden (o.shutter: Farbe). o.lit: Anteil beleuchteter Fenster (Standard 0,2), o.seed, o.skip(i, r), o.glass, o.frame.
   */
  winsAt(face, plane, at, rows, ww, o = {}) {
    const glass = o.glass ?? WINDOW_GLASS;
    const frame = o.frame ?? SILL;
    const litShare = o.lit ?? 0.2;
    rows.forEach(([h0, h1], r) => {
      at.forEach((a, i) => {
        if (o.skip?.(i, r)) return;
        const x0 = a - ww / 2;
        const x1 = a + ww / 2;
        const seed = (o.seed ?? 0) + i * 31 + r * 17 + FACE_SEED[face];
        const patina = rnd(seed + 83);
        if (frame !== false && !this.coarse) {
          this.facePanel(face, plane, x0 - 0.45, x1 + 0.45, h0 - 0.6, h1 + 0.45, shade(frame, 0.12 + 0.14 * patina), 0.08, { snow: false });
        }
        const win = rnd(seed) / litShare;
        this.facePanel(face, plane, x0, x1, h0, h1, win <= 1 ? WARM : shade(glass, 0.16 * patina), 0.14, { win, snow: false, gloss: 'glass' });
        if (o.cross && !this.coarse) this.facePanel(face, plane, a - 0.22, a + 0.22, h0, h1, '#c7c2b8', 0.2, { snow: false });
        if (o.shutter && !this.coarse) {
          this.facePanel(face, plane, x0 - 1.5, x0 - 0.45, h0, h1, o.shutter, 0.16, { snow: false });
          this.facePanel(face, plane, x1 + 0.45, x1 + 1.5, h0, h1, o.shutter, 0.16, { snow: false });
        }
      });
    });
  }

  /** n Fenster gleichmäßig zwischen a0 und a1. */
  wins(face, plane, a0, a1, n, rows, ww, o = {}) {
    const step = (a1 - a0) / n;
    this.winsAt(face, plane, Array.from({ length: n }, (_, i) => a0 + step * (i + 0.5)), rows, ww, o);
  }

  /** Tür mit hellem Rahmen. */
  door(face, plane, a, w, h, col = '#6a4a32') {
    this.facePanel(face, plane, a - w / 2 - 0.6, a + w / 2 + 0.6, 0, h + 0.6, SILL, 0.08, { snow: false });
    this.facePanel(face, plane, a - w / 2, a + w / 2, 0, h, col, 0.16, { mat: 'wood', snow: false });
  }

  /**
   * Satteldach über [u0,u1]×[v0,v1], Traufe auf h, First rh höher (wie isokit.gable: Überstand o, Traufe dabei tiefer, First 0,8
   * länger), axis = Richtung des Firsts. Dachplatte t dick (Oberseite wie gemalt), Giebeldreiecke an beiden Enden in Wandfarbe.
   */
  gable(axis, u0, u1, v0, v1, h, rh, roof, wall, o = 1.6, t = 0.8) {
    const P = axis === 'u' ? (a, b, z) => [a, b, z] : (a, b, z) => [b, a, z];
    const [A0, A1, B0, B1] = axis === 'u' ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const bm = (B0 + B1) / 2;
    const w = (B1 - B0) / 2;
    const he = h - (o * rh) / w;
    const a0 = A0 - 0.8;
    const a1 = A1 + 0.8;
    const top = h + rh;
    const mat = roofMat(roof);
    const edge = shade(roof, 0.4);
    const eave = shade(roof, 0.10);
    const ridge = tint(roof, 0.04);
    for (const [be, sgn] of [[B0 - o, -1], [B1 + o, 1]]) {
      const hint = P(0, sgn * rh, w + o);
      this.poly([P(a0, be, he), P(a1, be, he), P(a1, bm, top), P(a0, bm, top)], [eave, eave, ridge, ridge], { mat, n: hint });
      this.poly([P(a0, be, he), P(a1, be, he), P(a1, be, he - t), P(a0, be, he - t)], edge, { mat: null, n: P(0, sgn, 0), snow: false });
      for (const [a, s2] of [[a0, -1], [a1, 1]]) {
        this.poly([P(a, be, he), P(a, bm, top), P(a, bm, top - t), P(a, be, he - t)], edge, { mat: null, n: P(s2, 0, 0), snow: false });
      }
    }
    const wm = wallMat(wall);
    for (const [a, s2] of [[A0, -1], [A1, 1]]) this.poly([P(a, B0, h), P(a, B1, h), P(a, bm, top - t * 0.5)], wall, { mat: wm, n: P(s2, 0, 0), snow: false });
  }

  /** Walmdach über [u0,u1]×[v0,v1] (First entlang der längeren Seite, wie isokit.hip: Überstand o, Traufe 0,7 tiefer), Traufkante t. */
  hip(u0, u1, v0, v1, h, rh, roof, o = 1.3, t = 0.7) {
    u0 -= o;
    u1 += o;
    v0 -= o;
    v1 += o;
    const he = h - 0.7;
    const top = h + rh;
    const mat = roofMat(roof);
    const along = u1 - u0 >= v1 - v0;
    const P = along ? (a, b, z) => [a, b, z] : (a, b, z) => [b, a, z];
    const [A0, A1, B0, B1] = along ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const w = (B1 - B0) / 2;
    const bm = (B0 + B1) / 2;
    const r1 = P(A0 + w, bm, top);
    const r2 = P(A1 - w, bm, top);
    this.poly([P(A0, B0, he), P(A1, B0, he), r2, r1], roof, { mat, n: P(0, -rh, w) });
    this.poly([P(A0, B1, he), P(A1, B1, he), r2, r1], roof, { mat, n: P(0, rh, w) });
    this.poly([P(A0, B0, he), r1, P(A0, B1, he)], roof, { mat, n: P(-rh, 0, w) });
    this.poly([P(A1, B0, he), r2, P(A1, B1, he)], roof, { mat, n: P(rh, 0, w) });
    const edge = shade(roof, 0.35);
    this.facePanel('s', v1, u0, u1, he - t, he, edge, 0, { snow: false });
    this.facePanel('n', v0, u0, u1, he - t, he, edge, 0, { snow: false });
    this.facePanel('e', u1, v0, v1, he - t, he, edge, 0, { snow: false });
    this.facePanel('w', u0, v0, v1, he - t, he, edge, 0, { snow: false });
  }

  /** Flachdach mit Attika nach einem Quader mit o.top = false bis h: vertiefte Dachfläche (Kies) und Innenseiten der Brüstung. */
  parapet(u0, u1, v0, v1, h, wall, deck = '#8f8d86', rim = 1.1) {
    const a0 = u0 + rim;
    const a1 = u1 - rim;
    const b0 = v0 + rim;
    const b1 = v1 - rim;
    const d = h - 1.3;
    this.poly([[a0, b0, d], [a1, b0, d], [a1, b1, d], [a0, b1, d]], deck, { mat: flatMat(deck), n: [0, 0, 1] });
    const m = wallMat(wall);
    this.facePanel('n', b1, a0, a1, d, h, wall, 0, { mat: m });
    this.facePanel('s', b0, a0, a1, d, h, wall, 0, { mat: m });
    this.facePanel('w', a1, b0, b1, d, h, wall, 0, { mat: m });
    this.facePanel('e', a0, b0, b1, d, h, wall, 0, { mat: m });
    // Krone der Brüstung
    this.poly([[u0, v0, h], [u1, v0, h], [u1, b0, h], [u0, b0, h]], wall, { mat: m, n: [0, 0, 1] });
    this.poly([[u0, b1, h], [u1, b1, h], [u1, v1, h], [u0, v1, h]], wall, { mat: m, n: [0, 0, 1] });
    this.poly([[u0, b0, h], [a0, b0, h], [a0, b1, h], [u0, b1, h]], wall, { mat: m, n: [0, 0, 1] });
    this.poly([[a1, b0, h], [u1, b0, h], [u1, b1, h], [a1, b1, h]], wall, { mat: m, n: [0, 0, 1] });
  }

  /** Balkon vor einer Wand (wie isokit.balcony): Platte (h − 1 … h), d tief, Brüstung in Farbe rail bis 4,2 über der Platte. */
  balcony(face, plane, a0, a1, h, d, rail) {
    const slab = '#e3dfd5';
    const box = (a, b, d0, d1, z0, z1, col) => {
      const p = onFace(face, plane);
      const P0 = p(a, z0, d0);
      const P1 = p(b, z0, d1);
      this.box(Math.min(P0[0], P1[0]), Math.max(P0[0], P1[0]), Math.min(P0[1], P1[1]), Math.max(P0[1], P1[1]), z0, z1, col, col, { mat: null, snow: col === slab });
    };
    if (this.coarse) {
      box(a0, a1, 0, d, h - 1, h + 4.2, rail);
      return;
    }
    box(a0, a1, 0, d, h - 1, h, slab);
    box(a0, a1, d - 0.35, d, h, h + 4.2, rail);
    box(a0, a0 + 0.35, 0, d, h, h + 4.2, rail);
    box(a1 - 0.35, a1, 0, d, h, h + 4.2, rail);
  }

  /**
   * Kegelstumpf (r0 unten, r1 oben) um (u, v) von h0 bis h1, n Seiten, glatt; o.top: Deckel (Standard ja), o.mat: Foto.
   * r1 = 0 ergibt eine Spitze (Kegel).
   */
  frustum(u, v, r0, r1, h0, h1, col, o = {}) {
    const n0 = o.n ?? 16;
    const n = this.coarse ? Math.max(6, Math.round(n0 * 0.5)) : n0;
    const C = colOf(col);
    const info = this.info({ mat: o.mat ?? null, snow: o.snow, win: o.win, gloss: o.gloss }); // o.win: Leuchtwert (Glaskanzel nachts, GLOW_NIGHT)
    const slope = (r0 - r1) / (h1 - h0 || 1);
    const ring = (k) => {
      const a = (k / n) * TAU;
      return [Math.cos(a), Math.sin(a)];
    };
    const circ = TAU * Math.max(r0, r1);
    for (let k = 0; k < n; k++) {
      const [c0, s0] = ring(k);
      const [c1, s1] = ring(k + 1);
      const N0 = norm([c0, s0, slope]);
      const N1 = norm([c1, s1, slope]);
      const p00 = [u + c0 * r0, v + s0 * r0, h0];
      const p10 = [u + c1 * r0, v + s1 * r0, h0];
      const p01 = [u + c0 * r1, v + s0 * r1, h1];
      const p11 = [u + c1 * r1, v + s1 * r1, h1];
      const x0 = (k / n) * circ;
      const x1 = ((k + 1) / n) * circ;
      // gegen den Uhrzeiger um die Außennormale: p00 → p10 → p11 (→ p01); inside: Innenwand (Umlaufsinn und Normalen umgekehrt)
      const [M0, M1] = o.inside ? [N0.map((x) => -x), N1.map((x) => -x)] : [N0, N1];
      const q = o.inside ? [p00, p11, p10] : [p00, p10, p11];
      const qn = [M0, M1, M1];
      const qt = o.inside ? [[x0, -h0], [x1, -h1], [x1, -h0]] : [[x0, -h0], [x1, -h0], [x1, -h1]];
      for (let j = 0; j < 3; j++) this.vert(q[j], qn[j], C, qt[j], info);
      if (r1 > 1e-6) {
        const q2 = o.inside ? [p00, p01, p11] : [p00, p11, p01];
        const qn2 = o.inside ? [M0, M0, M1] : [M0, M1, M0];
        const qt2 = o.inside ? [[x0, -h0], [x0, -h1], [x1, -h1]] : [[x0, -h0], [x1, -h1], [x0, -h1]];
        for (let j = 0; j < 3; j++) this.vert(q2[j], qn2[j], C, qt2[j], info);
      }
    }
    if (o.top !== false && !o.inside && r1 > 1e-6) {
      const pts = [];
      for (let k = 0; k < n; k++) {
        const [c, s] = ring(k);
        pts.push([u + c * r1, v + s * r1, h1]);
      }
      this.poly(pts, o.topCol ?? tint(col, 0.2), { mat: o.mat ?? null, snow: o.snow, n: [0, 0, 1] });
    }
  }

  /** Zylinder (Tank, Säule). */
  cyl(u, v, r, h0, h1, col, o = {}) {
    this.frustum(u, v, r, r, h0, h1, col, o);
  }

  /** Flaches Kegeldach über einem Zylinder: Spitze rh über dem Rand auf Höhe h. */
  coneRoof(u, v, r, h, rh, col, n = 16) {
    this.frustum(u, v, r, 0, h, h + rh, col, { n, top: false });
  }

  /** Halbkugel- oder Spitzhaube mit Radius r auf Höhe h; tall = Höhe/Radius (wie isokit.cap). */
  cap(u, v, r, h, col, tall = 1, n = 16, rings = 4) {
    this.dome(u, v, h, r, r * tall, col, 0, n, rings);
  }

  /** Kugel (Baumkrone, Busch), Halbachsen r (waagrecht) und rz (senkrecht), Mitte auf Höhe h. */
  ball(u, v, h, r, col, rz = r, n = 10, rings = 6, o = {}) {
    this.dome(u, v, h, r, rz, col, -1, n, rings, o);
  }

  /** Ellipsoid-Kappe von Breite lat0 (−1 = Südpol, 0 = Äquator) bis zum Nordpol, glatte Normalen. */
  dome(u, v, h, r, rz, col, lat0, n, rings, o = {}) {
    const C = colOf(col);
    const info = this.info(o);
    const b0 = lat0 * (Math.PI / 2);
    const P = (i, k) => {
      const b = b0 + ((Math.PI / 2 - b0) * i) / rings;
      const a = (k / n) * TAU;
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const p = [u + Math.cos(a) * cb * r, v + Math.sin(a) * cb * r, h + sb * rz];
      const N = norm([(Math.cos(a) * cb) / r, (Math.sin(a) * cb) / r, sb / rz]);
      return { p, N, uv: [(k / n) * TAU * r, -p[2]] };
    };
    for (let i = 0; i < rings; i++) {
      for (let k = 0; k < n; k++) {
        const A = P(i, k);
        const B = P(i, k + 1);
        const Cc = P(i + 1, k + 1);
        const D = P(i + 1, k);
        if (i === 0 && lat0 === -1) {
          for (const q of [A, Cc, D]) this.vert(q.p, q.N, C, q.uv, info); // unterster Ring: Dreiecke vom Südpol
        } else if (i < rings - 1) {
          for (const q of [A, B, Cc, A, Cc, D]) this.vert(q.p, q.N, C, q.uv, info);
        } else {
          for (const q of [A, B, D]) this.vert(q.p, q.N, C, q.uv, info); // oberster Ring: Dreiecke zum Pol
        }
      }
    }
    if (lat0 === 0) {
      const pts = [];
      for (let k = 0; k < n; k++) pts.push([u + Math.cos((k / n) * TAU) * r, v + Math.sin((k / n) * TAU) * r, h]);
      this.poly(pts, shade(col, 0.2), { ...o, n: [0, 0, -1] }); // Boden der Haube (falls sie frei steht)
    }
  }

  /** Grundstücksbaum mit versetzter Krone. Die grobe Form wirft den Schatten und bleibt aus der Ferne lesbar. */
  tree(u, v, s = 1, t = 0) {
    const L = LEAF[((t % 3) + 3) % 3];
    const ang = TAU * rnd(u * 13 + v * 29 + t * 7);
    const dx = Math.cos(ang) * s;
    const dy = Math.sin(ang) * s;
    const trunk = '#655747';
    this.frustum(u, v, s, 0.5 * s, 0, 14 * s, trunk, { n: 6, top: false, mat: null });
    if (!this.coarse) this.rod([u, v, 6.5 * s], [u + 4 * dx, v + 4 * dy, 13 * s], 0.7 * s, trunk);
    this.ball(u + 2.8 * dx, v + 2.8 * dy, 13.1 * s, 4.65 * s, shade(L[1], 0.05), 4.1 * s, 7, 4, LEAVES);
    this.ball(u - 1.2 * dx, v - 1.2 * dy, 16.8 * s, 6.2 * s, shade(L[0], 0.12), 6 * s, 8, this.coarse ? 4 : 5, LEAVES);
  }

  /** Busch (flache Kugel, wie isokit.bush); h: Boden darunter (Pflanzkübel auf einem Sockel). */
  bush(u, v, s = 1, t = 0, h = 0) {
    this.ball(u, v, h + 2.6 * s, 3.8 * s, LEAF[((t % 3) + 3) % 3][1], 3 * s, this.coarse ? 6 : 8, 4, LEAVES);
  }

  /** Auto (Kasten mit Kabine), along = 'u' oder 'v' (wie isokit.car). */
  car(u, v, along, col) {
    const [hu, hv] = along === 'u' ? [4.3, 2.1] : [2.1, 4.3];
    this.box(u - hu, u + hu, v - hv, v + hv, 0.6, 3.1, col, tint(col, 0.08), { mat: 'paint', snow: false });
    const [cu, cv] = along === 'u' ? [2.4, 1.8] : [1.8, 2.4];
    const du = along === 'u' ? -0.5 : 0;
    const dv = along === 'u' ? 0 : -0.5;
    this.box(u + du - cu, u + du + cu, v + dv - cv, v + dv + cv, 3.1, 4.8, '#2c3a47', tint(col, 0.12), { mat: null });
  }

  // ---------- Bauteile der Stadthäuser (Paket „Stadthäuser 3D“, Namen und Maße wie isokit.js bzw. townhouses.js) ----------

  /** Stab mit quadratischem Querschnitt (Breite w) von a nach b (Mast, Pfosten, Strebe; gemalt eine Linie der Stärke w), ohne Enden. */
  rod(a, b, w, col, o = {}) {
    const d = norm(sub(b, a));
    if (!d) return;
    const X = norm(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const Y = cross(d, X);
    const r = w / 2;
    const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, t]) => [0, 1, 2].map((i) => (X[i] * s + Y[i] * t) * r));
    for (let k = 0; k < 4; k++) {
      const c0 = c[k];
      const c1 = c[(k + 1) % 4];
      const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
      this.poly([add(a, c0), add(a, c1), add(b, c1), add(b, c0)], col, { mat: null, snow: false, ...o, n: add(c0, c1) });
    }
  }

  /** Rohr (Kegelstumpf, n Seiten) entlang beliebiger Achse von a (Radius r0) nach b (r1), ohne Enden (Windsack). */
  tube(a, b, r0, r1, col, n = 8, o = {}) {
    const d = norm(sub(b, a));
    if (!d) return;
    const X = norm(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const Y = cross(d, X);
    const at = (p, r, t) => [0, 1, 2].map((i) => p[i] + (X[i] * Math.cos(t) + Y[i] * Math.sin(t)) * r);
    for (let k = 0; k < n; k++) {
      const t0 = (k / n) * TAU;
      const t1 = ((k + 1) / n) * TAU;
      const tm = (t0 + t1) / 2;
      const hint = [0, 1, 2].map((i) => X[i] * Math.cos(tm) + Y[i] * Math.sin(tm));
      this.poly([at(a, r0, t0), at(a, r0, t1), at(b, r1, t1), at(b, r1, t0)], col, { mat: null, snow: false, ...o, n: hint });
    }
  }

  /** Kreisscheibe in einer Wandebene (Uhr), Mitte a entlang der Wand auf Höhe h, off vor der Wand (wie isokit.disc). */
  disc(face, plane, a, h, r, col, off = 0, n = 16, o = {}) {
    const p = onFace(face, plane);
    const pts = [];
    for (let k = 0; k < n; k++) pts.push(p(a + r * Math.cos((k / n) * TAU), h + r * Math.sin((k / n) * TAU), off));
    this.poly(pts, col, { snow: false, ...o, n: FACE_N[face] });
  }

  /** Kreis waagrecht auf Höhe h (Bodenmarke, Wasser, Rotor von oben; wie isokit.groundRing als Fläche). */
  ring(u, v, r, h, col, n = 24, o = {}) {
    const pts = [];
    for (let k = 0; k < n; k++) pts.push([u + r * Math.cos((k / n) * TAU), v + r * Math.sin((k / n) * TAU), h]);
    this.poly(pts, col, { ...o, n: [0, 0, 1] });
  }

  /**
   * Schaufenster (wie townhouses.storefront): dunkler Rahmen, Glasband (nachts beleuchtet), bunte Auslagen, Pfosten alle step,
   * Glastür bei doorAt (null = ohne).
   */
  storefront(face, plane, a0, a1, h0, h1, step, doorAt, seed = 0) {
    const F = (x0, x1, z0, z1, col, off, o = {}) => this.facePanel(face, plane, x0, x1, z0, z1, col, off, { mat: null, snow: false, ...o });
    F(a0 - 0.5, a1 + 0.5, h0 - 0.6, h1 + 0.5, '#3c3f42', 0.06);
    F(a0, a1, h0, h1, '#5a7f99', 0.1, { win: GLOW_NIGHT });
    const n = Math.max(2, Math.round((a1 - a0) / 2.2));
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
      if (doorAt !== null && Math.abs(a - doorAt) < 2.6) continue;
      const c = ['#e2b04a', '#c8574a', '#6aa35a', '#e8e2d2', '#4f86b8'][(seed + i * 3) % 5];
      F(a - 0.7, a + 0.7, h0, h0 + 1.6 + rnd(seed + i) * 1.6, c, 0.14);
    }
    for (let a = a0 + step; a < a1 - 0.5; a += step) F(a - 0.3, a + 0.3, h0, h1, '#2c3034', 0.17);
    if (doorAt !== null) {
      F(doorAt - 1.7, doorAt + 1.7, 0, h1 - 0.8, '#2a3c4a', 0.2);
      F(doorAt - 0.25, doorAt + 0.25, 0, h1 - 0.8, '#c8cdd2', 0.23);
    }
  }

  /** Markise mit Streifen (cols abwechselnd), ragt d vor die Wand und fällt dabei um drop; vorn ein Volant (wie isokit.awning). */
  awning(face, plane, a0, a1, h, d, drop, cols, n = 8) {
    const p = onFace(face, plane);
    const out = FACE_N[face];
    const side = face === 's' || face === 'n' ? (s) => [s, 0, 0] : (s) => [0, s, 0];
    for (let i = 0; i < n; i++) {
      const b0 = a0 + ((a1 - a0) * i) / n;
      const b1 = a0 + ((a1 - a0) * (i + 1)) / n;
      const c = cols[i % 2];
      this.poly([p(b0, h, 0), p(b1, h, 0), p(b1, h - drop, d), p(b0, h - drop, d)], c, { mat: null, n: [out[0] * d, out[1] * d, drop] });
      this.facePanel(face, plane, b0, b1, h - drop - 1.5, h - drop, c, d, { mat: null, snow: false });
    }
    for (const [a, s, c] of [[a0, -1, cols[0]], [a1, 1, cols[(n - 1) % 2]]]) {
      this.poly([p(a, h, 0), p(a, h - drop, d), p(a, h - drop - 1.5, d)], c, { mat: null, snow: false, n: side(s) });
    }
  }

  /** Rundbogenfenster (Rechteck bis h1, darüber ein Halbkreis) mit hellem Rahmen und Kreuz (wie isokit.archWins). */
  archWins(face, plane, at, h0, h1, ww, o = {}) {
    const p = onFace(face, plane);
    const r = ww / 2;
    const shape = (a, e, off) => {
      const pts = [p(a - r - e, h0 - e, off), p(a + r + e, h0 - e, off)];
      for (let k = 0; k <= 8; k++) {
        const t = (k / 8) * Math.PI;
        pts.push(p(a + (r + e) * Math.cos(t), h1 + (r + e) * Math.sin(t), off));
      }
      return pts;
    };
    const fs = { s: 0, e: 5, n: 9, w: 13 }[face];
    at.forEach((a, i) => {
      this.poly(shape(a, 0.55, 0.08), o.frame ?? SILL, { snow: false, n: FACE_N[face] });
      const win = rnd((o.seed ?? 0) + i * 13 + fs) / (o.lit ?? 0.2);
      this.poly(shape(a, 0, 0.14), win <= 1 ? WARM : o.glass ?? GLASS, { win, snow: false, gloss: 'glass', n: FACE_N[face] });
      this.facePanel(face, plane, a - 0.2, a + 0.2, h0, h1 + r, '#ebe8e0', 0.2, { snow: false });
      this.facePanel(face, plane, a - r, a + r, h1 - 0.2, h1 + 0.2, '#ebe8e0', 0.2, { snow: false });
    });
  }

  /** Halbrundes Fächerfenster (Giebel der Markthalle) mit Speichen (wie isokit.fanWin). */
  fanWin(face, plane, a, h, r) {
    const p = onFace(face, plane);
    const half = (rr, off) => {
      const pts = [];
      for (let k = 0; k <= 12; k++) pts.push(p(a + rr * Math.cos((k / 12) * Math.PI), h + rr * Math.sin((k / 12) * Math.PI), off));
      return pts;
    };
    this.poly(half(r + 0.7, 0.08), SILL, { snow: false, n: FACE_N[face] });
    this.poly(half(r, 0.14), GLASS, { snow: false, gloss: 'glass', n: FACE_N[face] });
    for (let k = 1; k < 5; k++) {
      const t = (k / 5) * Math.PI;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      const w = 0.22;
      this.poly([p(a - s * w, h + c * w, 0.2), p(a + s * w, h - c * w, 0.2), p(a + r * c + s * w, h + r * s - c * w, 0.2), p(a + r * c - s * w, h + r * s + c * w, 0.2)], '#ebe8e0', { snow: false, n: FACE_N[face] });
    }
  }

  /**
   * Tonnendach über [u0,u1]×[v0,v1], First entlang axis ('u' oder 'v'); Traufe auf h, Scheitel rh höher, Überstand 0,9 an den Seiten
   * und 0,6 an den Enden (wie isokit.vault), Giebel (Bogen in Wandfarbe) an beiden Enden.
   */
  vault(axis, u0, u1, v0, v1, h, rh, roof, wall, n = 10, mat = roofMat(roof, 'metal')) {
    const alongU = axis === 'u';
    const [a0, a1, c0, c1] = alongU ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const M = alongU ? (a, c, z) => [a, c, z] : (a, c, z) => [c, a, z];
    const cm = (c0 + c1) / 2;
    const w = (c1 - c0) / 2;
    const ov = 0.9;
    const at = (ww, t) => [cm - ww * Math.cos(t), h + rh * Math.sin(t)];
    for (let k = 0; k < n; k++) {
      const ta = (k / n) * Math.PI;
      const tb = ((k + 1) / n) * Math.PI;
      const tm = (ta + tb) / 2;
      const [ca, ha] = at(w + ov, ta);
      const [cb, hb] = at(w + ov, tb);
      this.poly([M(a0 - 0.6, ca, ha), M(a1 + 0.6, ca, ha), M(a1 + 0.6, cb, hb), M(a0 - 0.6, cb, hb)], roof, { mat, n: M(0, -rh * Math.cos(tm), (w + ov) * Math.sin(tm)) });
    }
    const wm = wallMat(wall);
    for (const [a, s] of [[a0, -1], [a1, 1]]) {
      const gab = [M(a, c0, h), M(a, c1, h)];
      for (let k = n - 1; k > 0; k--) {
        const [c, hh] = at(w, (k / n) * Math.PI);
        gab.push(M(a, c, hh));
      }
      this.poly(gab, wall, { mat: wm, snow: false, n: M(s, 0, 0) });
    }
  }

  /** Zeltdach (Pyramide) über dem Quadrat um (u, v) mit halber Seite s, Traufe h, Spitze rh höher (wie university.pyramid). */
  pyramid(u, v, s, h, rh, col) {
    const top = [u, v, h + rh];
    const c = [[u - s, v - s, h], [u + s, v - s, h], [u + s, v + s, h], [u - s, v + s, h]];
    const hint = [[0, -rh, s], [rh, 0, s], [0, rh, s], [-rh, 0, s]];
    for (let k = 0; k < 4; k++) this.poly([c[k], c[(k + 1) % 4], top], col, { mat: null, n: hint[k] });
  }

  /** Lüfter (Gehäuse mit dunklem Rotor) auf Höhe h (wie isokit.fan). */
  fan(u, v, h, r) {
    this.cyl(u, v, r, h, h + 1.1, '#8d9398', { n: 10, top: false });
    this.ring(u, v, r, h + 1.1, '#2b2f33', 10, { mat: null, snow: false });
    const b = r * 0.85;
    this.poly([[u - b, v - 0.22, h + 1.15], [u + b, v - 0.22, h + 1.15], [u + b, v + 0.22, h + 1.15], [u - b, v + 0.22, h + 1.15]], '#80868b', { snow: false, n: [0, 0, 1] });
    this.poly([[u - 0.22, v - b, h + 1.15], [u + 0.22, v - b, h + 1.15], [u + 0.22, v + b, h + 1.15], [u - 0.22, v + b, h + 1.15]], '#80868b', { snow: false, n: [0, 0, 1] });
  }

  /** Parabolantenne auf einem Sockel (wie isokit.dish): Schale nach vorn oben geneigt, vorn hell, hinten Kegel, Empfänger am Arm. */
  dish(u, v, h, r) {
    this.cyl(u, v, r * 0.22, h, h + r * 0.9, '#9aa0a5', { n: 8 });
    const C = [u, v, h + r * 1.25];
    const N = norm([0.35, 0.55, 0.75]);
    const X = norm(cross(N, [0, 0, 1]));
    const Y = cross(N, X);
    const n = 14;
    const rim = [];
    for (let k = 0; k < n; k++) {
      const t = (k / n) * TAU;
      rim.push([0, 1, 2].map((i) => C[i] + (X[i] * Math.cos(t) + Y[i] * Math.sin(t)) * r));
    }
    this.poly(rim, '#e4e7ea', { mat: null, snow: false, n: N });
    const back = [0, 1, 2].map((i) => C[i] - N[i] * r * 0.35);
    for (let k = 0; k < n; k++) this.poly([rim[(k + 1) % n], rim[k], back], '#b4b9bd', { mat: null, n: sub(rim[k], back) });
    this.rod(C, [0, 1, 2].map((i) => C[i] + N[i] * r * 0.75), 0.35, '#6d7277');
  }

  /** Gittermast (wie isokit.mast): vier Eckstiele von r0 unten nach r1 oben, Streben im Zickzack auf allen Seiten, rotes Licht. */
  mast(u, v, h0, h1, r0, r1, col = '#a7adb2', light = true) {
    const C = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    const pt = (c, t) => [u + c[0] * (r0 + (r1 - r0) * t), v + c[1] * (r0 + (r1 - r0) * t), h0 + (h1 - h0) * t];
    for (const c of C) this.rod(pt(c, 0), pt(c, 1), 0.6, col);
    const n = Math.max(3, Math.round((h1 - h0) / 5));
    for (let k = 0; k < n; k++) {
      for (let s = 0; s < 4; s++) {
        const [ca, cb] = k % 2 ? [C[s], C[(s + 1) % 4]] : [C[(s + 1) % 4], C[s]];
        this.rod(pt(ca, k / n), pt(cb, (k + 1) / n), 0.32, col);
      }
    }
    if (light) this.ball(u, v, h1 + 0.8, 1.1, '#ff4a3a', 1.1, 6, 3);
  }

  /** Zaun um [u0,u1]×[v0,v1] (alle vier Seiten; gemalt in 'back' und 'front' geteilt): zwei Latten, Pfosten etwa alle 4,5. */
  fence(u0, u1, v0, v1, h = 3.2) {
    const col = '#4a5056';
    const sides = [[[u0, v1], [u1, v1]], [[u1, v1], [u1, v0]], [[u1, v0], [u0, v0]], [[u0, v0], [u0, v1]]];
    for (const [[a0, b0], [a1, b1]] of sides) {
      for (const hh of this.coarse ? [h] : [h, h * 0.55]) this.rod([a0, b0, hh], [a1, b1, hh], 0.3, col);
      if (this.coarse) continue;
      const n = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / 4.5));
      for (let j = 0; j < n; j++) {
        const t = j / n;
        this.rod([a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, 0], [a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, h + 0.3], 0.4, col);
      }
    }
  }

  /** Senkrechte Rippen der Metallverkleidung auf allen vier Wänden (wie isokit.ribs), etwas dunkler als die Wand col. */
  ribs(u0, u1, v0, v1, h0, h1, step = 1.8, col = '#5a636b') {
    if (this.coarse) return;
    const c = shade(col, 0.16);
    for (let a = u0 + step; a < u1 - 0.3; a += step) {
      this.facePanel('s', v1, a - 0.25, a + 0.25, h0, h1, c, 0.08, { mat: null, snow: false });
      this.facePanel('n', v0, a - 0.25, a + 0.25, h0, h1, c, 0.08, { mat: null, snow: false });
    }
    for (let a = v0 + step; a < v1 - 0.3; a += step) {
      this.facePanel('e', u1, a - 0.25, a + 0.25, h0, h1, c, 0.08, { mat: null, snow: false });
      this.facePanel('w', u0, a - 0.25, a + 0.25, h0, h1, c, 0.08, { mat: null, snow: false });
    }
  }

  /** Lüftungs- oder Klimakasten auf dem Dach mit dunkler Lüfteröffnung (wie isokit.acUnit). */
  acUnit(u, v, h, s = 2.4, col = '#b9bdc0') {
    this.box(u - s, u + s, v - s * 0.7, v + s * 0.7, h, h + s * 1.1, col, tint(col, 0.12), { mat: null });
    this.ring(u, v, s * 0.55, h + s * 1.1 + 0.05, '#5f6468', 10, { mat: null, snow: false });
  }

  /** Laterne: Mast und Leuchte (nachts hell). */
  lamp(u, v, h = 9) {
    this.rod([u, v, 0], [u, v, h - 1.2], 0.9, '#3e4246');
    this.box(u - 0.8, u + 0.8, v - 0.8, v + 0.8, h - 1.2, h, '#f1df9a', '#55595d', { mat: null, win: GLOW_NIGHT, snow: false, gloss: 'matte' });
  }

  /** Fahnenmast mit Fahne in Teamfarbe (wie isokit.flagpole: Fahne 8 lang nach Bild-rechts in Drehung 0, beidseitig). */
  flagpole(u, v, h0, len, color, team = false) {
    const H = h0 + len;
    this.rod([u, v, h0], [u, v, H], 0.7, '#d9d6cc');
    const d = 8 * Math.SQRT1_2;
    const pts = [[u, v, H], [u + d, v - d, H - 1.2], [u + d, v - d, H - 5.6], [u, v, H - 5]];
    this.team = team; // Fahne in Teamfarbe der Instanz (Werke)
    this.poly(pts, color, { mat: null, snow: false, n: [1, 1, 0] });
    this.poly(pts, color, { mat: null, snow: false, n: [-1, -1, 0] });
    this.team = false;
  }

  /** Krankenwagen oder Lieferwagen (wie isokit.van): hoher Kasten, Band an beiden Seiten, Frontscheibe vorn (+u bzw. +v), Blaulicht. */
  van(u, v, along, col, band, light = false) {
    const [hu, hv] = along === 'u' ? [5, 2.3] : [2.3, 5];
    this.box(u - hu, u + hu, v - hv, v + hv, 0.6, 6, col, tint(col, 0.05), { mat: 'paint', snow: false });
    const P = (face, plane, a0, a1, h0, h1, c) => this.facePanel(face, plane, a0, a1, h0, h1, c, 0.06, { snow: false });
    if (along === 'u') {
      if (band) for (const [f, pl] of [['s', v + hv], ['n', v - hv]]) P(f, pl, u - hu, u + hu, 2.4, 3.5, band);
      P('e', u + hu, v - hv + 0.5, v + hv - 0.5, 3.4, 5.4, '#2c3a47');
    } else {
      if (band) for (const [f, pl] of [['e', u + hu], ['w', u - hu]]) P(f, pl, v - hv, v + hv, 2.4, 3.5, band);
      P('s', v + hv, u - hu + 0.5, u + hu - 0.5, 3.4, 5.4, '#2c3a47');
    }
    if (light) {
      const [lu, lv] = along === 'u' ? [u + hu - 1.6, v] : [u, v + hv - 1.6];
      const [su, sv] = along === 'u' ? [0.8, 1.4] : [1.4, 0.8];
      this.box(lu - su, lu + su, lv - sv, lv + sv, 6, 6.9, '#3d7bf0', '#7fb0ff', { mat: null, snow: false });
    }
  }

  /** Kiste aus Holz (wie isokit.crate). */
  crate(u, v, s = 1.1, h = 2.2, col = '#a07a4f') {
    this.box(u - s, u + s, v - s, v + s, 0, h, col, tint(col, 0.14), { mat: 'wood' });
  }

  /** Pflaster eines Platzes (ganzes Grundstück) mit feinen Fugen (wie isokit.cobble). */
  cobble(col = '#d2c6ad') {
    const o = { snow: false }; // gemalt schneefrei wie alle Plätze
    this.flat(-25, 25, -25, 25, col, 0.02, o);
    const j = shade(col, 0.07);
    for (let k = -21; k <= 21; k += 6) {
      this.flat(k - 0.25, k + 0.25, -25, 25, j, 0.04, o);
      this.flat(-25, 25, k - 0.25, k + 0.25, j, 0.04, o);
    }
  }

  /** Solarzellen: Reihe von u0 bis u1 ab v0, dv tief, schräg von h0 auf h1 (zur Sonne geneigt), Zellfugen, Rückseite, zwei Stützen. */
  solar(u0, u1, v0, dv, h0, h1) {
    const pts = [[u0, v0, h0], [u1, v0, h0], [u1, v0 + dv, h1], [u0, v0 + dv, h1]];
    this.poly(pts, '#2b4a78', { mat: null, snow: true, n: [0, -(h1 - h0), dv] });
    this.poly(pts, '#55595d', { mat: null, snow: false, n: [0, h1 - h0, -dv] });
    const e = 0.05;
    for (let u = u0 + 4; u < u1 - 0.5; u += 4.2) {
      this.poly([[u - 0.2, v0, h0 + e], [u + 0.2, v0, h0 + e], [u + 0.2, v0 + dv, h1 + e], [u - 0.2, v0 + dv, h1 + e]], '#9fb4cf', { mat: null, snow: false, n: [0, -(h1 - h0), dv] });
    }
    for (const u of [u0 + 1, u1 - 1]) this.rod([u, v0 + dv - 0.3, h0 - 0.4], [u, v0 + dv - 0.3, h1], 0.4, '#7d8186');
  }

  /** Hubschrauber-Landeplatz (Boden oder Dach, wie townhouses.helipad): Scheibe, weißer Ring, „H“, Randlichter; unbeleuchtet wie Boden. */
  helipad(u, v, r, h = 0) {
    const g = { ground: true, mat: null, snow: false };
    this.ring(u, v, r + 1, h + 0.03, '#8f8e86', 24, g);
    this.ring(u, v, r, h + 0.06, '#45484c', 24, g);
    this.ring(u, v, r * 0.86, h + 0.09, '#ecebe4', 24, g);
    this.ring(u, v, r * 0.76, h + 0.12, '#45484c', 24, g);
    const b = r * 0.38;
    const w = r * 0.27;
    const t = r * 0.075;
    const m = '#f2f0e6';
    this.flat(u - w - t, u - w + t, v - b, v + b, m, h + 0.15, g);
    this.flat(u + w - t, u + w + t, v - b, v + b, m, h + 0.15, g);
    this.flat(u - w, u + w, v - t, v + t, m, h + 0.15, g);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      const x = u + (r + 0.45) * Math.cos(a);
      const y = v + (r + 0.45) * Math.sin(a);
      this.flat(x - 0.45, x + 0.45, y - 0.45, y + 0.45, k % 2 ? '#ffe27a' : '#8af08f', h + 0.18, g);
    }
  }

  /** Brunnen (wie townhouses.fountain): Becken mit Rand und Wasser, Säule mit Schale, Strahl. */
  fountain(u, v, r) {
    this.cyl(u, v, r, 0, 1.8, '#bdb6a6', { n: 16, top: false });
    this.ring(u, v, r, 1.8, '#ddd7ca', 16, { mat: null });
    this.ring(u, v, r - 0.8, 1.85, '#6fa8d2', 16, { mat: null, snow: false });
    this.cyl(u, v, 0.7, 1.5, 4.8, '#cfc8b8', { n: 8 });
    this.frustum(u, v, 0.8, 2.3, 4.5, 5.3, '#cfc8b8', { n: 12, topCol: '#8fbfdf' });
    this.ball(u, v, 7.4, 0.9, '#cde8fa', 1.9, 8, 4);
  }

  /** Uhr an einer Wand (wie townhouses.clockFace): dunkler Ring, Zifferblatt, zwei Zeiger. */
  clockFace(face, plane, a, h, r) {
    this.disc(face, plane, a, h, r + 0.5, '#3b3f44', 0.12);
    this.disc(face, plane, a, h, r, '#f4f1e6', 0.2);
    this.facePanel(face, plane, a - 0.28, a + 0.28, h, h + r * 0.75, '#2b2b2b', 0.25, { snow: false });
    const p = onFace(face, plane);
    const [ex, ey] = [r * 0.5, -r * 0.2];
    const l = Math.hypot(ex, ey);
    const [nx, ny] = [(-ey / l) * 0.35, (ex / l) * 0.35];
    this.poly([p(a - nx, h - ny, 0.25), p(a + nx, h + ny, 0.25), p(a + ex + nx, h + ey + ny, 0.25), p(a + ex - nx, h + ey - ny, 0.25)], '#2b2b2b', { snow: false, n: FACE_N[face] });
  }

  // ---------- Bauteile der Werke (Paket „Werke 3D“, Namen und Maße wie isokit.js bzw. works.js) ----------

  /** Fläche in einer Wandebene mit beliebigem Umriss: Punkte [a, h] entlang der Wand (Ofentür mit Rundbogen), off vor der Wand. */
  facePoly(face, plane, pts, col, off = 0, o = {}) {
    const p = onFace(face, plane);
    this.poly(pts.map(([a, h]) => p(a, h, off)), col, { mat: null, snow: false, ...o, n: FACE_N[face] });
  }

  /** Körper aus übereinander gesetzten Kegelstümpfen: Profil [[r, h], …] von unten nach oben (Kühlturm, Schüttkegel), glatt, ohne Deckel. */
  lathe(u, v, prof, col, o = {}) {
    for (let i = 0; i + 1 < prof.length; i++) this.frustum(u, v, prof[i][0], prof[i + 1][0], prof[i][1], prof[i + 1][1], col, { n: 16, ...o, top: false });
  }

  /** Farbring um einen Zylinder (wie isokit.band, rundum): r = Radius des Zylinders, gleiche Seitenzahl n wie er. */
  band(u, v, r, h0, h1, col, n = 16) {
    this.frustum(u, v, r + 0.06, r + 0.06, h0, h1, col, { n, top: false, mat: null, snow: false });
  }

  /** Naht um einen Zylinder (wie isokit.seam): dünner Ring auf Höhe h. */
  seam(u, v, r, h, col = '#7c8288', n = 16) {
    this.frustum(u, v, r + 0.05, r + 0.05, h - 0.18, h + 0.18, col, { n, top: false, mat: null, snow: false });
  }

  /**
   * Runder Schornstein (wie works.stack): Kegelstumpf mit Nähten, roten Ringen (o.bands), dunkler Krone, Mündung und Flugwarnlicht (o.light).
   * o.color (Standard #d6d2c9), o.n Seiten.
   */
  stack(u, v, r0, r1, H, o = {}) {
    const col = o.color ?? '#d6d2c9';
    const n = o.n ?? 14;
    const rAt = (h) => r0 + ((r1 - r0) * h) / H;
    this.frustum(u, v, r0, rAt(H - 1.4), 0, H - 1.4, col, { n, top: false });
    const step = Math.max(9, H / 8);
    for (let h = step; h < H - 6; h += step) this.seam(u, v, rAt(h), h, shade(col, 0.16), n);
    for (let k = 0; k < (o.bands ?? 0); k++) {
      const h1 = H - 2 - k * 10;
      this.frustum(u, v, rAt(h1 - 5) + 0.06, rAt(h1) + 0.06, h1 - 5, h1, '#c0392b', { n, top: false, mat: null, snow: false });
    }
    this.cyl(u, v, r1 + 0.5, H - 1.4, H, shade(col, 0.22), { n, topCol: shade(col, 0.3) });
    this.ring(u, v, r1 * 0.8, H + 0.06, '#262627', n, { mat: null, snow: false });
    if (o.light) this.ball(u, v, H + 1.2, 0.9, '#ff4a3a', 0.9, 6, 3);
  }

  /** Kugeltank auf acht Stützen (wie works.sphere): Kugel r, Unterkante auf h0, Treppe zur Kuppe. */
  sphere(u, v, r, h0, col = '#e4e7ea') {
    for (let k = 0; k < 8; k++) {
      const t = ((k + 0.5) / 8) * TAU;
      const x = u + r * 0.82 * Math.cos(t);
      const y = v + r * 0.82 * Math.sin(t);
      this.rod([x, y, 0], [x, y, h0 + r * 0.45], 1.2, '#7d858c');
    }
    this.ball(u, v, h0 + r, r, col, r, 14, 7);
    this.rod([u + r * 1.25, v + r * 0.5, 0], [u + r * 0.35, v + r * 0.25, h0 + 2 * r - 0.4], 0.8, '#464b55');
  }

  /** Liegender Zylinder entlang axis ('u' oder 'v') von a0 bis a1 bei c (quer), Achse auf Höhe h, Radius r, mit beiden Stirnseiten (wie works.hcyl). */
  hcyl(axis, a0, a1, c, h, r, col, n = 14, o = {}) {
    const P = axis === 'u' ? (a, cc, z) => [a, cc, z] : (a, cc, z) => [cc, a, z];
    const ring = (a) => Array.from({ length: n }, (_, k) => P(a, c + r * Math.cos((k / n) * TAU), h + r * Math.sin((k / n) * TAU)));
    const r0 = ring(a0);
    const r1 = ring(a1);
    for (let k = 0; k < n; k++) {
      const tm = ((k + 0.5) / n) * TAU;
      this.poly([r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]], col, { mat: null, snow: false, ...o, n: P(0, Math.cos(tm), Math.sin(tm)) });
    }
    this.poly(r1, col, { mat: null, snow: false, ...o, n: P(1, 0, 0) });
    this.poly(r0, col, { mat: null, snow: false, ...o, n: P(-1, 0, 0) });
  }

  /** Rohr als Linienzug durch Punkte [u, v, h], d = Durchmesser (wie works.pipe). */
  pipe(pts, d, col = '#9aa1a8') {
    for (let i = 0; i + 1 < pts.length; i++) this.tube(pts[i], pts[i + 1], d / 2, d / 2, col, 6);
  }

  /** Rohrbrücke entlang axis von a0 bis a1 bei c (quer), Höhe h: Stützen alle 9 mit Traverse, Rohre in den Farben cols (wie works.rack). */
  rack(axis, a0, a1, c, h, cols = ['#a3aab0', '#c9a24a', '#8a6f5a']) {
    const Q = axis === 'u' ? (a, cc, z) => [a, cc, z] : (a, cc, z) => [cc, a, z];
    for (let a = a0; a <= a1 + 0.1; a += 9) {
      this.rod(Q(a, c - 2.2, 0), Q(a, c - 2.2, h), 0.8, '#6b7177');
      this.rod(Q(a, c + 2.2, 0), Q(a, c + 2.2, h), 0.8, '#6b7177');
      this.rod(Q(a, c - 2.6, h), Q(a, c + 2.6, h), 0.8, '#6b7177');
    }
    cols.forEach((col, k) => {
      const cc = c - 1.5 + (k * 3) / Math.max(1, cols.length - 1);
      this.tube(Q(a0, cc, h + 0.7), Q(a1, cc, h + 0.7), 0.55, 0.55, col, 6);
    });
  }

  /** Leitung zwischen zwei Punkten [u, v, h] mit Durchhang sag in der Mitte (wie works.wire), vier dünne Stäbe. */
  wire(a, b, sag = 2.5) {
    const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - 4 * sag * t * (1 - t)];
    for (let k = 0; k < 4; k++) this.rod(at(k / 4), at((k + 1) / 4), 0.3, '#2d2d30');
  }

  /** Überdachte Förderbrücke von a = [u, v, h] nach b, Breite w, Höhe hh: Wände mit Fensterband, Dach, Stirnseiten, Stützen (wie works.gallery). */
  gallery(a, b, w = 3.2, hh = 3, col = '#b3b7ba') {
    const [u0, v0, h0] = a;
    const [u1, v1, h1] = b;
    const L = Math.hypot(u1 - u0, v1 - v0);
    const nu = -(v1 - v0) / L;
    const nv = (u1 - u0) / L;
    const pu = (nu * w) / 2;
    const pv = (nv * w) / 2;
    const P = (t, side, h) => [u0 + (u1 - u0) * t + pu * side, v0 + (v1 - v0) * t + pv * side, h0 + (h1 - h0) * t + h];
    for (const s of [1, -1]) {
      this.poly([P(0, s, 0), P(1, s, 0), P(1, s, hh), P(0, s, hh)], col, { mat: null, snow: false, n: [nu * s, nv * s, 0] });
      this.poly([P(0, s, hh * 0.45), P(1, s, hh * 0.45), P(1, s, hh * 0.65), P(0, s, hh * 0.65)].map(([x, y, z]) => [x + nu * s * 0.06, y + nv * s * 0.06, z]), '#32404d', { mat: null, snow: false, n: [nu * s, nv * s, 0] });
    }
    this.poly([P(0, -1, hh), P(1, -1, hh), P(1, 1, hh), P(0, 1, hh)], tint(col, 0.06), { mat: null, n: [0, 0, 1] });
    for (const [t, s] of [[0, -1], [1, 1]]) this.poly([P(t, -1, 0), P(t, 1, 0), P(t, 1, hh), P(t, -1, hh)], shade(col, 0.2), { mat: null, snow: false, n: [(u1 - u0) * s, (v1 - v0) * s, 0] });
    const n = Math.max(1, Math.round(L / 12));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const h = h0 + (h1 - h0) * t;
      if (h < 2) continue;
      for (const s of [1, -1]) this.rod([P(t, s, 0)[0], P(t, s, 0)[1], 0], [P(t, s, 0)[0], P(t, s, 0)[1], h], 0.8, '#6b7075');
    }
  }

  /** Förderband von (u0, v0, h0) nach (u1, v1, h1) auf Stützen (wie isokit.conveyor): dunkles Band, helle Randschiene, Stützen alle 7. */
  conveyor(u0, v0, h0, u1, v1, h1, w = 1.3) {
    const L = Math.hypot(u1 - u0, v1 - v0);
    const n = Math.max(1, Math.round(L / 7));
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1);
      const h = h0 + (h1 - h0) * t;
      if (h > 0.5) this.rod([u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, 0], [u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, h], 0.7, '#5d6266');
    }
    const pu = (-(v1 - v0) / L) * (w / 2);
    const pv = ((u1 - u0) / L) * (w / 2);
    this.poly([[u0 + pu, v0 + pv, h0], [u1 + pu, v1 + pv, h1], [u1 - pu, v1 - pv, h1], [u0 - pu, v0 - pv, h0]], '#3b3e41', { mat: null, n: [0, 0, 1] });
    for (const s of [1, -1]) this.rod([u0 + pu * s, v0 + pv * s, h0 + 0.35], [u1 + pu * s, v1 + pv * s, h1 + 0.35], 0.5, '#9aa0a5');
  }

  /** Schüttkegel (Erz, Lehm, Kohle; wie isokit.heap): gewölbtes Profil, r am Fuß, h hoch; ohne Schnee wie gemalt. */
  heap(u, v, r, h, col, n = 12) {
    const prof = [[1, 0], [0.69, 0.4], [0.425, 0.7], [0.19, 0.9], [0, 1]];
    this.lathe(u, v, prof.map(([a, b]) => [a * r, b * h]), col, { n, snow: false });
  }

  /** Schienen entlang u bei v mit Schwellen alle 1,6 und zwei Schienenköpfen (wie isokit.rails). */
  rails(u0, u1, v, h = 0.14) {
    const g = { bare: true, mat: null };
    for (let a = u0; a <= u1; a += 1.6) this.flat(a - 0.4, a + 0.4, v - 1.5, v + 1.5, '#6b5a48', h, g);
    for (const d of [-0.95, 0.95]) this.box(u0, u1, v + d - 0.3, v + d + 0.3, h, h + 0.55, '#45484b', '#45484b', { mat: null, snow: false });
  }

  /** Holzstapel (Stämme entlang u, Prisma mit zwei Hangflächen, Stirnscheiben an beiden Enden; wie isokit.logPile). */
  logPile(u0, u1, v0, v1, rows) {
    const r = (v1 - v0) / (2 * rows);
    const H = r * (2 + 1.7 * (rows - 1));
    const vm = (v0 + v1) / 2;
    this.poly([[u0, v0, 0], [u1, v0, 0], [u1, vm, H], [u0, vm, H]], '#6e4c2e', { mat: null, snow: false, n: [0, -H, r * rows] });
    this.poly([[u0, vm, H], [u1, vm, H], [u1, v1, 0], [u0, v1, 0]], '#7d5734', { mat: null, snow: false, n: [0, H, r * rows] });
    this.poly([[u1, v0, 0], [u1, v1, 0], [u1, vm, H]], '#5d4027', { mat: null, snow: false, n: [1, 0, 0] });
    this.poly([[u0, v0, 0], [u0, v1, 0], [u0, vm, H]], '#5d4027', { mat: null, snow: false, n: [-1, 0, 0] });
    for (let row = 0; row < rows; row++) {
      for (let k = 0; k < rows - row; k++) {
        const vv = v0 + r * (1 + row) + k * 2 * r;
        const hh = r + row * r * 1.7;
        this.disc('e', u1, vv, hh, r * 0.92, '#dcb47e', 0.1, 10);
        this.disc('w', u0, vv, hh, r * 0.92, '#dcb47e', 0.1, 10);
      }
    }
  }

  /** Schuttkegel mit Grat (Kohlemiete, wie works.pile): Walmform ohne Dachfoto, Grat entlang der langen Seite. */
  mound(u0, u1, v0, v1, h, col) {
    const along = u1 - u0 >= v1 - v0;
    const P = along ? (a, b, z) => [a, b, z] : (a, b, z) => [b, a, z];
    const [A0, A1, B0, B1] = along ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
    const w = (B1 - B0) / 2;
    const bm = (B0 + B1) / 2;
    const top = h + 0.7;
    const r1 = P(A0 + w, bm, top);
    const r2 = P(A1 - w, bm, top);
    this.poly([P(A0, B0, 0), P(A1, B0, 0), r2, r1], col, { mat: null, n: P(0, -top, w) });
    this.poly([P(A0, B1, 0), P(A1, B1, 0), r2, r1], col, { mat: null, n: P(0, top, w) });
    this.poly([P(A0, B0, 0), r1, P(A0, B1, 0)], col, { mat: null, n: P(-top, 0, w) });
    this.poly([P(A1, B0, 0), r2, P(A1, B1, 0)], col, { mat: null, n: P(top, 0, w) });
  }

  // ---------- Bauteile der Großbauten (Paket „Großbauten 3D“, Namen wie university.js bzw. cityhall.js) ----------

  /**
   * Rippen einer Kuppel (wie university.dome, cityhall.domeShape): count Meridiane als schmale Bänder der Breite w knapp über der
   * Ellipsoid-Kappe (Mitte u, v, Fuß h, Halbachsen r und rz), um phase gedreht; sehr dünn, damit sie wenige Dreiecke kosten.
   */
  domeRibs(u, v, h, r, rz, count, col, segs = 8, w = 0.8, phase = 0) {
    for (let i = 0; i < count; i++) {
      const a = phase + (i / count) * TAU;
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      const at = (f) => {
        const b = (f * Math.PI) / 2;
        return [u + ca * Math.cos(b) * (r + 0.3), v + sa * Math.cos(b) * (r + 0.3), h + Math.sin(b) * (rz + 0.3), Math.cos(b)];
      };
      for (let j = 0; j < segs; j++) {
        const p0 = at(j / segs);
        const p1 = at((j + 1) / segs);
        const w0 = (w / 2) * Math.max(0.15, p0[3]);
        const w1 = (w / 2) * Math.max(0.15, p1[3]);
        const bm = (((j + 0.5) / segs) * Math.PI) / 2;
        this.poly(
          [[p0[0] + sa * w0, p0[1] - ca * w0, p0[2]], [p0[0] - sa * w0, p0[1] + ca * w0, p0[2]], [p1[0] - sa * w1, p1[1] + ca * w1, p1[2]], [p1[0] + sa * w1, p1[1] - ca * w1, p1[2]]],
          col,
          { mat: null, snow: false, n: [(ca * Math.cos(bm)) / r, (sa * Math.cos(bm)) / r, Math.sin(bm) / rz] },
        );
      }
    }
  }

  /** Fenster rund um einen Zylinder (Tambour, Laterne): je Winkel in angles ein Viereck der Breite w von h0 bis h1 knapp vor der Wand. */
  cylWins(u, v, r, h0, h1, angles, w, col, o = {}) {
    for (const a of angles) {
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      const c = [u + ca * (r + 0.12), v + sa * (r + 0.12)];
      const [tx, ty] = [-sa * (w / 2), ca * (w / 2)];
      this.poly([[c[0] - tx, c[1] - ty, h0], [c[0] + tx, c[1] + ty, h0], [c[0] + tx, c[1] + ty, h1], [c[0] - tx, c[1] - ty, h1]], col, { mat: null, snow: false, ...o, n: [ca, sa, 0] });
    }
  }

  /** Säulenkranz um einen Zylinder (Tambour des Rathauses): n Säulen mit Radius cr auf dem Kreis r, von h0 bis h1. */
  colonnade(u, v, r, h0, h1, n, col, cr = 0.9) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      this.cyl(u + Math.cos(a) * r, v + Math.sin(a) * r, cr, h0, h1, col, { n: 6, mat: null });
    }
  }

  /** Fahne (Rechteck der Länge w nach Bild-rechts in Drehung 0, Höhe hgt, Oberkante h) beidseitig; team: Farbe der Instanz (wie wave in cityhall.js). */
  banner(u, v, h, w, hgt, color, team = false) {
    const d = w * Math.SQRT1_2;
    const pts = [[u, v, h], [u + d, v - d, h], [u + d, v - d, h - hgt], [u, v, h - hgt]];
    const was = this.team;
    this.team = team;
    this.poly(pts, color, { mat: null, snow: false, n: [1, 1, 0] });
    this.poly(pts, color, { mat: null, snow: false, n: [-1, -1, 0] });
    this.team = was;
  }

  /**
   * Quader um die Mitte (x, y), Länge len entlang der Richtung a (Bogenmaß, Welt-x = 0), Breite wid quer dazu, von h0 bis h1
   * (Schuttplatten und -balken, wie iso.drawRotBox); Seiten col, Deckel top, o wie box (o.mat, o.snow).
   */
  rbox(x, y, len, wid, a, h0, h1, col, top = col, o = {}) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const L = len / 2;
    const W = wid / 2;
    const pt = [[-L, -W], [L, -W], [L, W], [-L, W]].map(([i, j]) => [x + i * c - j * s, y + i * s + j * c]);
    const mat = o.mat !== undefined ? o.mat : null;
    for (let k = 0; k < 4; k++) {
      const p = pt[k];
      const q = pt[(k + 1) % 4];
      this.poly([[p[0], p[1], h0], [q[0], q[1], h0], [q[0], q[1], h1], [p[0], p[1], h1]], col, { mat, snow: o.snow, n: [q[1] - p[1], p[0] - q[0], 0] });
    }
    this.poly(pt.map((p) => [p[0], p[1], h1]), top, { mat, snow: o.snow, n: [0, 0, 1] });
  }

  /** Alle Teile als eine BufferGeometry (Spielachsen, örtlich, indiziert: indexGeometry); boundingBox gesetzt. */
  geometry() {
    // Wer Ecken an vert() vorbei kopiert (airbase3d.js merge, maptown3d.js scaled), muss alle Puffer mitnehmen, auch g (aGloss)
    if (this.g.length * 3 !== this.p.length) throw new Error('Kit3D: aGloss fehlt für kopierte Ecken (Puffer g mitkopieren)');
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.i, 3));
    g.setAttribute('aGloss', new THREE.Float32BufferAttribute(this.g, 1));
    indexGeometry(g);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- Material ----------

// Verwitterung (Paket „Grafik: Gebäude“, BALANCE.build3d): im Shader gemalt, keine eigenen Texturen. Wände: Schmutz am Sockel,
// Schmutzstreifen unter Kanten und Fenstern (senkrechtes Rauschen entlang der Wand), fleckiger Putz; Dächer: Farbton je Gebäude
// gestreut, verwitterte Flecken (Moos, Ruß) und hellere, ausgeblichene Stellen. Fenster, Teamfarbe, Bodenflächen bleiben unberührt.
const W = BALANCE.build3d;
const G3 = BALANCE.gloss3d;
const f = (x) => Number(x).toFixed(4);
const WEAR_GLSL = `
float wMatte; // Glanzanteil nach der Verwitterung (1 = voll; wear() setzt ihn)
float wHash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float wNoise(vec2 p) {
  vec2 i = floor(p), q = fract(p);
  q = q * q * (3.0 - 2.0 * q);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), q.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + 1.0), q.x), q.y);
}
float wFbm(vec2 p) { return mix(wNoise(p), wNoise(p * 2.13 + 7.1), 0.32); }
vec3 wear(vec3 c, vec3 n) {
  float s = wHash(floor(vSeed / 4.0));
  if (n.z > 0.3) {
    float s2 = wHash(floor(vSeed / 4.0) + 17.0);
    // Dach: Ton je Gebäude (heller/dunkler, wärmer/kühler), Flecken nach Weltlage
    c *= 1.0 + uWear * ${f(W.roof.tint)} * (2.0 * s - 1.0);
    c.rb *= 1.0 + uWear * ${f(W.roof.hue)} * (2.0 * s2 - 1.0) * vec2(1.0, -1.0);
    float m = smoothstep(0.5, 0.85, wFbm(vWorld / ${f(W.roof.scale)} + s * 31.0));
    c = mix(c, c * vec3(${W.roof.moss.map(f).join(', ')}), uWear * ${f(W.roof.patch)} * m);
    float b = smoothstep(0.55, 0.9, wFbm(vWorld / ${f(W.roof.scale * 0.6)} + s2 * 13.0));
    c = mix(c, mix(c, vec3(dot(c, vec3(0.333))), 0.6) * 1.12, uWear * ${f(W.roof.bleach)} * b);
    wMatte = 1.0 - uWear * ${f(W.gloss.roof)} * max(m, b);
    return c;
  }
  if (abs(n.z) > 0.3) return c;
  // Wand: Fassaden etwas ungleich gefärbt, Sockel verschmutzt, Streifen von oben (Regen) nach unten auslaufend
  float u = vUv.x;
  float h = max(vDmgO.z, 0.0);
  c *= 1.0 + uWear * ${f(W.wall.tint)} * (2.0 * s - 1.0);
  c *= 1.0 - uWear * ${f(W.wall.blotch)} * smoothstep(0.35, 0.8, wFbm(vec2(u, h) / ${f(W.wall.blotchScale)} + s * 23.0));
  float runnel = wNoise(vec2(u / ${f(W.wall.streakW)} + s * 41.0, h / ${f(W.wall.streakL)}));
  float bs = 1.0 - smoothstep(0.0, ${f(W.wall.baseH)}, h);
  c *= 1.0 - uWear * ${f(W.wall.base)} * bs * (0.58 + 0.25 * runnel) * vec3(0.81, 1.0, 1.18);
  float st = smoothstep(0.56, 0.92, runnel);
  c *= 1.0 - uWear * ${f(W.wall.streak)} * st;
  wMatte = 1.0 - uWear * ${f(W.gloss.wall)} * max(bs, st);
  return c;
}`;

const VS = `
#include <common>
#include <shadowmap_pars_vertex>
uniform float uS;
uniform float uSnow;
attribute vec2 aUv;
attribute vec3 aInfo;
attribute float aGloss; // Glanzklasse (Kit3D.info, BALANCE.gloss3d)
attribute float aDmg; // Schadensstufe / 3 der Instanz (Town3D, damage3d.js); ohne Attribut 0 (defaultAttributeValues)
varying vec4 vDmgO; // Objektkoordinaten (Welt-px, z = Höhe) und aDmg: Löcher und Ruß hängen am Gebäude, nicht an der Welt
varying vec3 vDmgN; // Normale in Objektkoordinaten (Wand oder Dach)
varying vec2 vGloss; // (gloss, metal) der Klasse
varying float vSky; // 1 = Glas: spiegelt auch an senkrechten Flächen den Himmel
${GLOSS_VS_GLSL}
varying vec3 vN;
varying vec3 vCol;
varying vec2 vUv;
varying vec3 vInfo;
varying vec3 vTeam;
varying vec2 vWorld;
varying float vHgt; // Höhe über dem Boden (Welt-px, Spielachse z)
varying vec2 vSeed; // Lage des Gebäudes (Instanz bzw. Mesh), Zufall je Gebäude für die Verwitterung
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vWorld = wp.xz;
  vHgt = wp.y / uS;
  vec4 o = vec4(0.0, 0.0, 0.0, 1.0);
  #ifdef USE_INSTANCING
  o = instanceMatrix * o;
  #endif
  vSeed = (modelMatrix * o).xz;
  vec3 r = mat3(modelMatrix) * normal; // three-Raum → zurück in Spielachsen (wie units3d.js)
  #ifdef USE_INSTANCING
  mat3 mI = mat3(instanceMatrix); // Instanz um z gedreht und in x, y gestreckt (Kartenstadt 3D): Normale mit der Gegenstreckung
  vec3 sI = vec3(length(mI[0]), length(mI[1]), length(mI[2]));
  r = mat3(modelMatrix) * (mI * (normal / (sI * sI)));
  #endif
  vN = normalize(vec3(r.x, r.z, r.y / uS));
  float leaves = 1.0 - step(0.5, abs(aGloss - ${glossIndex('leaves').toFixed(1)}));
  float winterLeaves = leaves * uSnow;
  // Winterlaub wechselt den Grundton auch an den Seiten; Schnee liegt zusätzlich oben auf der Krone.
  vCol = mix(color, vec3(dot(color, vec3(0.33))) * vec3(1.06, 1.0, 0.91), winterLeaves);
  vUv = aUv;
  vInfo = aInfo;
  vDmgO = vec4(position, aDmg);
  vDmgN = normal;
  vGloss = glossOf(aGloss);
  vGloss.x *= 1.0 - winterLeaves;
  vSky = 1.0 - step(0.5, abs(aGloss - ${glossIndex('glass').toFixed(1)}));
  #ifdef USE_INSTANCING_COLOR
  vTeam = instanceColor; // Teamfarbe der Instanz (Werke)
  #else
  vTeam = color;
  #endif
}`;

const FS = `
precision highp sampler2DArray;
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uLight;
uniform float uSnow;
uniform float uNight;
uniform float uShade;
uniform float uTexOn;
uniform sampler2DArray uTex;
uniform float uTile[${KIT_MATS.length}];
uniform float uAlpha[${KIT_MATS.length}];
uniform vec3 uSnowCol;
uniform vec3 uWarm;
uniform vec3 uNightGlow;
uniform float uOpacity;
uniform vec3 uGlowCol; // Farbe des Lichts im Lichter-Durchlauf
uniform float uGlow; // Lichter-Durchlauf (setKitGlow): > 0 nur leuchtende Fenster und Lampen additiv in dieser Stärke
uniform sampler2D uFog; // Kriegsnebel-Textur (fog3d.js), im Lichter-Durchlauf zum Dämpfen
uniform float uFogOn;
uniform float uWet; // Nässe 0 … 1 (Regen), eine gemeinsame Uniform für alle Kit-Materialien (setKitWet)
varying vec3 vN;
varying vec3 vCol;
varying vec2 vUv;
varying vec3 vInfo;
varying vec3 vTeam;
varying vec2 vWorld;
varying float vHgt;
varying vec2 vSeed;
uniform float uWear; // Verwitterung 0 … 1 (Detail „wear“, BALANCE.build3d), eine gemeinsame Uniform (setKitWear)
varying vec2 vGloss;
varying float vSky;
varying vec4 vDmgO;
varying vec3 vDmgN;
${SHADE_GLSL}
${WEAR_GLSL}
${DMG_GLSL}
${DMG_TINT_GLSL}
// Spiegelung des Himmels wie der env-Teil von shadeSpec (shade3d.js, gleiche Werte); up = 1: Richtung nach oben geklappt (Fenster,
// Vertrag „Glanz“: senkrechte Flächen spiegeln aus der Draufsicht sonst nur den Boden), dort verstärkt um BALANCE.build3d.gloss.window.
vec3 kitEnv(vec3 c, vec3 n, vec3 eye, vec2 gm, float up) {
  vec3 r = reflect(-eye, n);
  r.z = mix(r.z, abs(r.z), up);
  vec3 F0 = mix(vec3(${f(G3.f0)}), c, gm.y);
  return gm.x * envColor(r) * (F0 + (1.0 - F0) * schlick(dot(n, eye))) * ${f(G3.env)} * mix(1.0, ${f(W.gloss.window)}, up);
}
void main() {
  wMatte = 1.0;
  // Zerstörung (damage3d.js): ab Stufe 2 Löcher in Wänden (discard), durch die Innenseiten und Innenboden dunkel zu sehen sind; Löcher
  // im Dach zeigen das verkohlte Innere als Farbe (darunter läge sonst Gelände oder Gras), in der Schattenkarte sind sie offen. Rückseiten
  // heiler Gebäude bleiben unsichtbar (das Material ist nur bei Löchern im Bild beidseitig, Town3D)
  int dSt = dmgStage(vDmgO.w);
  vec3 dSeed = vec3(0.0);
  float dV = 0.0, dT = 2.0, dR = 2.0;
  bool dRoof = false; // Fragment liegt in einem Dachloch
  if (dSt > 0) {
    dSeed = dmgSeed(vSeed);
    if (dSt > 1 && vDmgO.z >= ${f(BALANCE.ruin3d.minH)}) {
      dV = dmgField(vDmgO.xyz, vDmgN, dSeed);
      dT = dmgOpen(vDmgN, dSt);
      dR = dmgRim(vDmgN, dSt);
      if (dV >= dT) {
        if (abs(vDmgN.z) <= 0.3 || !gl_FrontFacing || uGlow > 0.0) discard;
        dRoof = true;
      }
    }
  }
  if (!gl_FrontFacing || vInfo.z > 4.5 || dRoof) {
    // Innenseiten, Innenboden (Kit3D inner) und Dachlöcher: nur bei Löchern, dunkel; wo Sonne durch Löcher fällt, heller
    if (dSt < 2 || uGlow > 0.0) discard;
    if (dRoof) {
      float deep = smoothstep(dT, dT + 0.12, dV); // zur Mitte des Lochs tiefer und dunkler
      gl_FragColor = vec4(${DMG_INSIDE} * (0.7 + 0.6 * dFbm(vDmgO.xyz * 0.45 + dSeed)) * (1.6 - 0.8 * deep) * (1.0 - 0.5 * uNight), 1.0);
      return;
    }
    float sunIn = max(dot(gl_FrontFacing ? normalize(vN) : -normalize(vN), uLight), 0.0);
    #ifdef USE_SHADOWMAP
    sunIn *= getShadowMask();
    #endif
    float grain = 0.7 + 0.6 * dFbm(vDmgO.xyz * 0.45 + dmgSeed(vSeed));
    gl_FragColor = vec4(${DMG_INSIDE} * grain * (1.0 + 1.3 * sunIn) * (1.0 - 0.5 * uNight), 1.0);
    return;
  }
  // beleuchtete Fenster: am Tag warm wie gemalt, nachts heller und mehr davon (Wert ≤ 1 + (NIGHT_MORE − 1) · uNight); beschädigt weniger
  float on = 1.0 - step((1.0 + ${(NIGHT_MORE - 1).toFixed(2)} * uNight) * D_LIT[dSt], vInfo.y);
  if (uGlow > 0.0) {
    if (on < 0.5) discard;
    float visMul = 1.0;
    if (uFogOn > 0.5) {
      vec4 fg = texture2D(uFog, vWorld / ${MAP_W.toFixed(1)});
      float vis = smoothstep(0.3, 0.7, fg.r);
      float unk = 1.0 - smoothstep(0.3, 0.7, fg.g);
      visMul = 1.0 - (1.0 - vis) * (${(FOG_EXPLORED_ALPHA / 255).toFixed(4)} + ${(1 - FOG_EXPLORED_ALPHA / 255).toFixed(4)} * unk);
    }
    gl_FragColor = vec4(uGlowCol * uGlow * visMul, 0.0); // rein additiv direkt in den WebGL-Bildpuffer
    return;
  }
  vec3 n = normalize(vN);
  vec3 c = abs(vInfo.y - ${TEAM_WIN.toFixed(1)}) < 0.5 ? vTeam : abs(vInfo.y - ${TINT_WIN.toFixed(1)}) < 0.5 ? vCol * vTeam : vCol;
  // Matte Baustoffe statt Spielzeugfarben; Teamfenster und bewusst eingefärbte Flächen bleiben unverändert.
  if (abs(vInfo.y - ${TEAM_WIN.toFixed(1)}) >= 0.5 && abs(vInfo.y - ${TINT_WIN.toFixed(1)}) >= 0.5) {
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, vec3(lum), 0.20);
  }
  // Schnee auf allem, was nach oben zeigt (Dächer, Rasen), gemischt wie season.js snowy (info.z: 0 nie, 1 Dach, 2 Boden, 3 Boden ohne Schnee, 4 Glut)
  float snow = uSnow * (vInfo.z > 2.5 ? 0.0 : min(vInfo.z, 1.0)) * smoothstep(0.2, 0.45, n.z);
  bool plot = vInfo.z > 1.5 && vInfo.z < 2.5;
  c = mix(c, plot ? vec3(${LOT_SNOW.map((v) => f(v / 255)).join(', ')}) : uSnowCol, snow * (plot ? 1.0 : ${SNOW_MIX.toFixed(2)}));
  int m = int(vInfo.x + 0.5) - 1;
  if (m >= 0 && uTexOn > 0.5) {
    float t = texture(uTex, vec3(vUv / uTile[m], float(m))).r;
    // Helligkeitsdetail auch auf hellem Putz und dunklem Ziegel erhalten. Mipmaps mitteln es in der Ferne.
    float grain = (t - 0.5) * uAlpha[m];
    c *= 1.0 + grain * 1.65;
    // In Ziegel- und Dachfugen sammelt sich dunkler Staub, auf Wellblech fangen die Rippen Licht.
    if (m == ${MAT_INDEX.get('brick') - 1} || m == ${MAT_INDEX.get('tile') - 1}) c *= 1.0 - 0.21 * (1.0 - smoothstep(0.18, 0.46, t));
    if (m == ${MAT_INDEX.get('metal') - 1}) c += vec3(0.065, 0.07, 0.075) * smoothstep(0.48, 0.8, t) * max(dot(n, uLight), 0.0);
  }
  // Verwitterung (WEAR_GLSL) nur auf Wänden und Dächern, nicht auf Fenstern, Teamfarbe, Bodenflächen
  if (uWear > 0.001 && vInfo.y > 95.5 && abs(vInfo.y - ${TEAM_WIN.toFixed(1)}) > 0.5 && vInfo.z < 1.5) c = wear(c, n);
  // Schaden: Ruß, verkohlte Lochränder, Einschüsse (auch auf Teamfarbe und Fenstern; Ruß macht matt)
  if (dSt > 0) {
    c = dmgTint(c, vDmgO.xyz, vDmgN, dSt, dSeed, dV, dT, dR);
    wMatte *= 1.0 - dmgSoot;
  }
  float d = max(0.0, dot(n, uLight));
  vec3 k = vInfo.z > 1.5 ? vec3(1.0) : shadeK(n, uLight) * mix(1.0, shadeRim(n), 0.35); // Bodenflächen ungeschattet wie gemalt; Licht: shade3d.js
  float sh = 1.0; // Sonne nicht verdeckt
  #ifdef USE_SHADOWMAP
  if (vInfo.z < 3.5) sh = 1.0 - uShade * (1.0 - getShadowMask()) * smoothstep(0.0, 0.2, d); // wie der Schattenfänger // nur der Sonne zugewandte Flächen
  #endif
  vec3 alb = c; // eigene Farbe (Metall färbt den Glanz)
  c *= k * sh;
  // Glanz (Paket „Glanz – Gebäude“, shade3d.js): Klasse aus aGloss, Verwitterung und Schnee machen matter; der Glanzpunkt der Sonne
  // fällt im Schlagschatten weg, die Spiegelung des Himmels bleibt. Klasse matt oder Detail ohne Glanz: gm.x = 0, Bild wie vorher.
  vec2 gm = vGloss * vec2(wMatte * (1.0 - snow), 1.0);
  vec3 spec = vec3(0.0);
  if (gm.x > 0.0) {
    vec3 eye = eyeDir();
    vec3 sun = max(shadeSpec(alb, n, uLight, eye, gm) - kitEnv(alb, n, eye, gm, 0.0), 0.0);
    spec = (kitEnv(alb, n, eye, gm, vSky) + sun * sh) * (1.0 - on * uNight * ${f(W.gloss.litNight)});
    c *= shadeKd(n, eye, gm);
  }
  if (uWet > 0.001) {
    // Regen: Flächen dunkler, Glanz der Sonne auf Dächern und Boden (Blick aus der Ansicht: Zeile 2 der Ansichtsmatrix, wie ground3d.js uEye)
    vec3 eye = normalize(vec3(viewMatrix[0][2], viewMatrix[2][2], viewMatrix[1][2] / ${HEIGHT_SCALE.toFixed(5)}));
    float sp = max(dot(reflect(-uLight, n), eye), 0.0);
    c *= 1.0 - 0.14 * uWet;
    c += vec3(1.0, 0.97, 0.9) * uWet * (0.16 * pow(sp, 12.0) + 0.3 * pow(sp, 60.0)) * (0.35 + 0.65 * smoothstep(0.15, 0.5, n.z));
  }
  // Am Tag reflektieren die hellen Scheiben den Himmel. Nachts dominiert das Innenlicht.
  vec3 dayGlass = mix(vec3(0.18, 0.235, 0.275), uWarm, 0.05 + 0.22 * d);
  c = mix(c, mix(dayGlass, uNightGlow, uNight), on);
  // Gefechtslicht (shade3d.js shadePoints, Gesamtabnahme): Explosionen, Mündungsfeuer und Brände strahlen Wände und Dächer an
  // (nicht die beleuchteten Fenster, nicht die Bodenflächen ohne Schatten); mit HDR über glossOut auch über 1
  if (uPtN > 0 && vInfo.z < 1.5) spec += shadePoints(alb, n, vec3(vWorld, vHgt), eyeDir(), gm) * (1.0 - on);
  // deckend: glossOut (mit HDR Überschuss im Alpha); halb durchsichtig: Glanz bei 1 begrenzt (Vertrag „Glanz“)
  gl_FragColor = uOpacity < 0.999 ? vec4(min(c + spec, 1.0), uOpacity) : glossOut(c, spec);
}`;

let texArray = null; // gemeinsame Texturebenen aller Kit-Materialien
let texReady = false;
const materials = new Set();

/** Fotos aus materials.js als eine Texturebenen-Textur (je Material eine Ebene, Graustufen); in Node eine neutrale Ebene. */
function textures() {
  if (texArray) return texArray;
  const S = 256;
  texArray = new THREE.DataArrayTexture(new Uint8Array(KIT_MATS.length).fill(128), 1, 1, KIT_MATS.length);
  texArray.format = THREE.RedFormat;
  texArray.needsUpdate = true;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return texArray;
  Promise.all(
    KIT_MATS.map(
      (m) =>
        new Promise((ok) => {
          const im = new Image();
          im.onload = () => ok(im);
          im.onerror = () => ok(null);
          im.src = MATS[m].url.href;
        }),
    ),
  ).then((ims) => {
    if (ims.some((im) => !im)) return; // ohne Fotos weiter (wie materials.js)
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const data = new Uint8Array(S * S * KIT_MATS.length);
    ims.forEach((im, l) => {
      ctx.drawImage(im, 0, 0, S, S);
      const px = ctx.getImageData(0, 0, S, S).data;
      for (let i = 0; i < S * S; i++) data[l * S * S + i] = px[i * 4];
    });
    const t = new THREE.DataArrayTexture(data, S, S, KIT_MATS.length);
    t.format = THREE.RedFormat;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    texArray.dispose();
    texArray = t;
    texReady = true;
    for (const mat of materials) {
      mat.uniforms.uTex.value = t;
      mat.uniforms.uTexOn.value = 1;
    }
  });
  return texArray;
}

/** Sind die Materialfotos als Textur bereit? (Prüfteil wartet darauf.) */

const v3 = (c) => new THREE.Vector3(...c.map((x) => x / 255));

const kitWet = { value: 0 };
/** Nässe aller Gebäude (0 … 1), vor dem Zeichnen setzen (renderer3d.js, aus dem Wetter). */
export const setKitWet = (v) => (kitWet.value = v);

const kitWear = { value: 0 };
/** Verwitterung aller Gebäude (0 … 1, Detail „wear“), renderer3d.js setDetail. */
export const setKitWear = (v) => (kitWear.value = v);

const kitGlow = { value: 0 };
const kitGlowCol = { value: new THREE.Vector3(1, 1, 1) };
const kitFog = { value: null };
const kitFogOn = { value: 0 };
/**
 * Lichter-Durchlauf (renderer3d.js lights3dPass): v > 0 zeichnen alle Gebäude nur ihre leuchtenden Fenster und Lampen additiv in
 * Stärke v und Farbe rgb (0 … 255) direkt in den WebGL-Bildpuffer (mit optionaler Nebeldämpfung über fogTex), sonst 0.
 */
export const setKitGlow = (v, rgb = null, fogTex = null, fogOn = false) => {
  kitGlow.value = v;
  if (rgb) kitGlowCol.value.set(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
  kitFog.value = fogTex;
  kitFogOn.value = v > 0 && fogOn && fogTex ? 1 : 0;
  const on = v > 0;
  for (const mat of materials) {
    if (on) {
      mat.transparent = true;
      mat.depthWrite = false;
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = THREE.OneFactor;
      mat.blendDst = THREE.OneFactor;
      mat.blendSrcAlpha = THREE.ZeroFactor;
      mat.blendDstAlpha = THREE.OneFactor;
    } else {
      const op = mat.uniforms.uOpacity.value;
      mat.transparent = op < 1;
      mat.depthWrite = op >= 1;
      mat.blending = THREE.NormalBlending;
    }
  }
};

/**
 * Ein ShaderMaterial für alle Gebäude des Baukastens (Licht, Fotos, Schnee, Nachtfenster, Schatten der Sonne). opacity < 1: halb
 * durchsichtig (Dach der Überdachung, Röhre des Shelters; schreibt keine Tiefe), Standard 1.
 */
export function makeKitMaterial({ opacity = 1 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      {
        uLight: { value: new THREE.Vector3(0, 0, 1) },
        uS: { value: HEIGHT_SCALE },
        uSnow: { value: 0 },
        uNight: { value: 0 },
        uShade: { value: 0.4 },
        uTexOn: { value: 0 },
        uTex: { value: null },
        uTile: { value: KIT_MATS.map((m) => MATS[m].tile) },
        uAlpha: { value: KIT_MATS.map((m) => MATS[m].alpha) },
        uSnowCol: { value: v3(SNOW_COL) },
        uWarm: { value: v3(rgbOf(WARM)) },
        uNightGlow: { value: v3(rgbOf(WARM)) },
        uOpacity: { value: opacity },
        uWet: { value: 0 },
        uGlow: { value: 0 },
        uGlowCol: { value: new THREE.Vector3(1, 1, 1) },
        uFog: { value: null },
        uFogOn: { value: 0 },
        uWear: { value: 0 },
      },
    ]),
    vertexShader: VS,
    fragmentShader: FS,
    vertexColors: true,
    lights: true,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
  });
  mat.uniforms.uWet = kitWet; // eine Uniform für alle (merge klont)
  mat.uniforms.uGlow = kitGlow;
  mat.uniforms.uGlowCol = kitGlowCol;
  mat.uniforms.uFog = kitFog;
  mat.uniforms.uFogOn = kitFogOn;
  mat.uniforms.uWear = kitWear;
  Object.assign(mat.uniforms, GLOSS_UNIFORMS, POINT_LIGHT_UNIFORMS); // geteilte Glanz- und Gefechtslicht-Uniforms (shade3d.js)
  mat.uniforms.uTex.value = textures();
  mat.uniforms.uTexOn.value = texReady ? 1 : 0;
  mat.defaultAttributeValues.aDmg = [0]; // Geometrie ohne Schadens-Attribut (Vorschau, Prüfteile): heil
  materials.add(mat);
  return mat;
}

/**
 * Bildanfang: Sonne (Welt, z oben, Renderer.lightVec), Schnee (Winter), Nacht 0 … 1 (Fenster), Schattenstärke (wie der
 * Schattenfänger: BALANCE.shadows3d.opacity der Stimmung).
 */
export function setKitFrame(mat, { light, snow = 0, night = 0, shade = 0.4 }) {
  const u = mat.uniforms;
  u.uLight.value.set(light[0], light[1], light[2]).normalize();
  u.uSnow.value = snow;
  u.uNight.value = night;
  u.uShade.value = shade;
}

/** Mesh eines Gebäudes: wirft und empfängt Schatten (Ebene CAST für die Schattenkarte). */

/** Mesh eines Werks mit Teamfarbe (Prüfteil, Fotos): InstancedMesh mit einer Instanz; die Teile mit TEAM_WIN nehmen die Farbe color. */
