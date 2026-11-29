// Universität (seit v5.00, PRD §15): 3 × 3-Großbau der Stadt, ein Kuppelbau mit vierfacher Symmetrie. Weil die Anlage von allen
// vier Seiten gleich aussieht, zeichnet die Iso-Ansicht für jede Drehung der Karte dasselbe Bild (Daniels Idee): die Drehung der
// Kamera wird hier bewusst nicht beachtet. Stufe 1: Kuppelbau mit vier Säulenportalen; Stufe 2: dazu vier Flügel (Kreuzform),
// höhere Kuppel mit Laterne; Stufe 3: Ecktürme mit Fahnen in Teamfarbe, Bäume im Hof. 2D: dieselbe Anlage von oben.
// Helfer (iso, poly, box, lit, FACE, DETAIL) nutzen auch isokit.js und darüber das Regierungsviertel der Hauptstadt (cityhall.js, govquarter.js), dazu pyramid und OUTLINE die
// 2 × 2-Werke (works.js, seit v5.08).
// Nur Zeichnen (liest b = { x, y, level, color, damage }; Rauch bei Schaden zeichnet render/layers/world.js), keine Spielregeln. Boden (Pflaster, Rasen) zeichnet citylayer.js.
import { shade } from './sprites.js';
import { snowy } from './season.js';
import { wallMat, flatMat, texWall, texFlat } from './materials.js';

const WALL = '#e6d9bb'; // Sandstein
const STONE = '#f4efe3'; // Säulen, Gesims, Treppen
const FLAT = '#d8cfb8'; // Flachdach des Kuppelbaus
const ROOF = '#b4553c'; // Ziegeldach der Flügel und Portale
const SLATE = '#56636f'; // Turmdächer
const GLASS = '#34506d';
const GOLD = '#e2b444';
const DOME = ['#b5e2cf', '#64a58d', '#2c584b']; // Kupfer mit Patina: Licht, Mitte, Schatten
const LEAF = ['#8fc46a', '#4f8a3c', '#2b5a26'];
export const OUTLINE = 'rgba(40,30,20,0.45)';
export const DETAIL = 0.42; // darunter keine Fenster, Säulen und Rippen (Leistung, zu klein zum Sehen)

/** Maße je Stufe in Weltpixeln ab der Mitte (das Quadrat reicht bis ±96). */
const LV = [
  null,
  { core: 34, coreH: 30, drum: 10, dome: 21, arm: 0, armW: 0, armH: 0, towers: false, lantern: false, trees: 62 },
  { core: 38, coreH: 34, drum: 13, dome: 25, arm: 64, armW: 19, armH: 22, towers: false, lantern: true, trees: 62 },
  { core: 40, coreH: 36, drum: 16, dome: 28, arm: 66, armW: 20, armH: 23, towers: true, lantern: true, trees: 49 },
];
const TOWER = { at: 73, half: 10, h: 44, roof: 18 };

// Licht von links oben (wie die Stadthäuser: linke Wand hell, rechte dunkler); Helligkeit = Grundlicht + Lambert
const LIGHT = (() => {
  const v = [-0.35, 0.45, 0.82];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();
export function lit(color, nu, nv, nh) {
  const n = Math.hypot(nu, nv, nh) || 1;
  const d = Math.max(0, (nu * LIGHT[0] + nv * LIGHT[1] + nh * LIGHT[2]) / n);
  return shade(color, 1 - (0.56 + 0.44 * d));
}
export const FACE = { top: [0, 0, 1], s: [0, 1, 0], e: [1, 0, 0] };

/** Zeichenkontext für eine Universität: Projektion lokaler Koordinaten (u, v nach rechts unten/links unten, h nach oben). */

export function poly(g, pts, fill, stroke = OUTLINE) {
  const { ctx } = g;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(0.6, 0.9 * g.z);
    ctx.stroke();
  }
}

/** Quader: sichtbar sind die Wand nach +v (links), nach +u (rechts) und das Dach. */
export function box(g, u0, u1, v0, v1, h0, h1, wall, top = wall, stroke = OUTLINE) {
  const { P } = g;
  const mat = wallMat(wall);
  const S = [P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)];
  poly(g, S, lit(wall, ...FACE.s), null);
  texWall(g, S, 's', v1, mat);
  if (stroke) poly(g, S, 'rgba(0,0,0,0)', stroke);
  const E = [P(u1, v0, h0), P(u1, v1, h0), P(u1, v1, h1), P(u1, v0, h1)];
  poly(g, E, lit(wall, ...FACE.e), null);
  texWall(g, E, 'e', u1, mat);
  if (stroke) poly(g, E, 'rgba(0,0,0,0)', stroke);
  const T = [P(u0, v0, h1), P(u1, v0, h1), P(u1, v1, h1), P(u0, v1, h1)];
  poly(g, T, lit(top, ...FACE.top), null);
  texFlat(g, T, h1, top === wall ? mat : flatMat(top)); // Klötze in einer Farbe wie die Wand, sonst graues Flachdach als Kies
  if (stroke) poly(g, T, 'rgba(0,0,0,0)', stroke);
}

/** Fensterreihe auf der linken (+v, Ebene v) oder rechten Wand (+u, Ebene u) zwischen a0 und a1. */

/** Satteldach entlang der Achse (u oder v) von a0 bis a1, halbe Breite w, Traufe h, Firsthöhe rh; Giebel am äußeren Ende a1. */

/** Rechteck in Achsen-Koordinaten (a entlang der Achse, b quer) als Quader. */

/** Säulenportal mit Treppe und Dreiecksgiebel vor der Wand bei d (Achse u/v, Richtung s = ±1). */

/** Senkrechter Zylinder (Tambour, Laterne) mit Mitte (0, 0), Radius r, von h0 bis h1. */

/** Halbkugel (Kuppel) mit Radius r auf Höhe h0: oben Umriss der Kugel (Halbachse 1,118 r), unten die vordere Hälfte des Fußkreises. */

/** Pyramidendach (Turm) über dem Quadrat ±s um (cu, cv) ab Höhe h, Spitze rh höher; Rückseiten zuerst. */
export function pyramid(g, cu, cv, s, h, rh, color) {
  const { P } = g;
  const top = P(cu, cv, h + rh);
  const C = snowy(color);
  const c = [P(cu - s, cv - s, h), P(cu + s, cv - s, h), P(cu + s, cv + s, h), P(cu - s, cv + s, h)];
  poly(g, [c[0], c[1], top], lit(C, 0, -rh, s)); // nach −v
  poly(g, [c[3], c[0], top], lit(C, -rh, 0, s)); // nach −u
  poly(g, [c[2], c[3], top], lit(C, 0, rh, s)); // nach +v
  poly(g, [c[1], c[2], top], lit(C, rh, 0, s)); // nach +u
}

/** Turm an der Ecke (cu, cv) mit Fenstern, Fahne in Teamfarbe an beiden sichtbaren Seiten und Pyramidendach. */

/** Flügel entlang der Achse (Richtung s) vom Kuppelbau bis zum Portal, mit Fenstern an der sichtbaren Längsseite. */

/** Kuppelbau in der Mitte: Quader mit zwei Fensterreihen, Gesims, Flachdach, Tambour, Kuppel, Laterne und Fahne. */

/**
 * Isometrisch: ganze Anlage in einem Zug (hinten nach vorne). Gleiches Bild für jede Drehung der Karte, weil die Anlage vierfach
 * symmetrisch ist. b = { x, y, level, color } (Mitte des 3 × 3-Quadrats in Weltkoordinaten).
 */

/** Rasen und Wege des Hofs (Weltkoordinaten relativ zur Mitte): vier Rasenflächen zwischen den Wegen zu den Portalen. */
export const UNI_LAWNS = [[-88, -88, -26, -26], [26, -88, 88, -26], [-88, 26, -26, 88], [26, 26, 88, 88]];

/** Maße und Farben für die 3D-Ansicht (render3d/bigbuild3d.js): Stufen, Turm, Farben des gemalten Baus. */
export const UNI_DIM = { LV, TOWER, WALL, STONE, FLAT, ROOF, SLATE, GLASS, GOLD, DOME, LEAF };
