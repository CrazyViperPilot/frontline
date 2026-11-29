// Baustellen der Stadt gemalt (seit v5.45, Daniels Wunsch „schaue welche Assets noch nicht verbessert wurden“): eine ausgewiesene
// oder gesetzte Zelle, die noch wächst (Stufe 0, CITY.growTime), ist eine Baustelle, die mit dem Fortschritt sichtbar wächst:
// Baugrube mit Bagger und Absteckpflöcken → Bodenplatte mit Anschlusseisen und Muldenkipper → Erdgeschoss mit Gerüst → Rohbau mit
// Geschossdecke → Dachstuhl mit Richtkranz. Bauzaun mit Planen in der Farbe der Zellenart (Wohnen grün, Gewerbe blau …), Dixi-Klo,
// Ziegel- und Sandhaufen; Großbauten mit Baukran und Baucontainern, seit v5.46 mit Stützen und Treppenkern im Rohbau, Kaserne und
// Fabrikhalle mit Lagerplatz (Stahlträger, Steine, Lkw). Iso (für jede Drehung dasselbe Bild, wie die Stadtgebäude) und
// 2D von oben, je Maßstab zwischengespeichert (spritecache.js). Den Boden (Erde, Rand in der Farbe der Zellenart) malt citylayer.js,
// den Fortschrittsbalken drawCityBadges. Nur Zeichnen.

const STEPS = 5;
const SLAB = '#b9b6ad';
const PIT = '#5e4b39';
const PIT_WALL = '#6f5a44';
const SOIL = '#7b6249';
const SAND = '#d8bf86';
const BRICK = '#b5563c';
const BLOCK = '#d3cdbf';
const PALLET = '#9c7a52';
const TIMBER = '#b08850';
const SCAF = '#9aa0a6';
const PLANK = '#c79a5c';
const REBAR = '#7d4a2a';
const DIXI = '#2f7fbf';
const CRANE = '#d9b13a';
const BOX_OFFICE = '#6f8faa';
const INSIDE = '#8d8a83'; // Boden im offenen Rohbau
// Rohbau je Zellenart: Wohnen Kalksandstein (eine Variante Ziegel), sonst Beton
const WALLS = { res: ['#d8d2c3', '#dcd6c8', '#b9694c'], com: ['#bdbab2', '#c4c0b6', '#b4b1a9'] };
const WALL_DEFAULT = ['#b9b6ae', '#c0bdb5', '#b3b0a8'];

/** Bauabschnitt 0 … 4 aus dem Fortschritt f (0 … 1). */
export const siteStep = (f) => Math.max(0, Math.min(STEPS - 1, Math.floor((Number.isFinite(f) ? f : 0) * STEPS)));

/**
 * Maße einer Baustelle mit n × n Zellen (Weltpixel ab der Mitte): e Bauzaun (0 = keiner), L Reichweite der Baustoffe und Geräte,
 * U0 … V1 Grundriss des Rohbaus, Hf Höhe des fertigen Rohbaus, crane Höhe des Krans (0 = keiner), yard Lagerplatz mit Stahlträgern,
 * Steinen und Lkw (Kaserne, Fabrikhalle). Ab 4 × 4 Zellen ohne Bauzaun (sonst würde das Bild sehr groß), der Rest ist Erde.
 */
function dims(n) {
  if (n <= 1) return { e: 26, L: 26, U0: -15, U1: 11, V0: -12, V1: 8, Hf: 18, crane: 0, yard: false };
  const half = n * 32 - 5;
  const yard = n >= 4;
  const c = Math.min(Math.round(half * 0.55), yard ? 58 : 44);
  return { e: yard ? 0 : half, L: yard ? 88 : Math.min(half, 60), U0: -c, U1: c, V0: -c, V1: c - 2, Hf: n === 2 ? 24 : 28, crane: 50 + 8 * Math.min(2, n - 2), yard };
}

/** Lage der Geräte und Baustoffe (Iso und 2D gleich): Aushub/Steine hinten, Dixi hinten rechts, vorn Palette und Sand. */
function layout(d, flip) {
  const { L, U0, U1, V0, V1 } = d;
  const big = !!d.crane;
  return {
    back: big ? [flip ? U1 - 12 : U0 + 14, V0 - 9] : [flip ? U1 + 6 : U0 - 3, V0 - 7], // Großbau: neben dem Kran an der Hinterkante
    dixi: [L - 6, -L + 6],
    digger: [U0 - 6, (V0 + V1) / 2 + 2],
    truck: [U1 + 8, (V0 + V1) / 2],
    crane: [U0 - 7, V0 - 7],
    office: [-L + 8, L - 6],
    pallet: [flip ? L - 7 : -L + 7, L - 13],
    sand: [flip ? -L + 9 : L - 9, L - 9],
    // Lagerplatz (nur Kaserne, Fabrikhalle): Träger vorn links, Steine rechts neben dem Rohbau, Lkw vorn rechts
    beams: [-L + 34, L - 12],
    stock: [U1 + 15, V0 + 12],
    lorry: [U1 + 16, V1 - 6],
  };
}

/** Stahlträger gestapelt (Lagerplatz). */

/**
 * Höhe über der Mitte, über der der Fortschrittsbalken steht (Weltpixel, ohne Kran): Rohbau in Bauabschnitt step, bei Großbauten
 * dazu die hintere Ecke des Rohbaus, die im Iso-Bild höher liegt als die Mitte.
 */
export function siteTall(n, step) {
  const d = dims(n);
  const back = d.crane ? Math.round(d.U1 * 0.6) : 0;
  return ([9, 6, d.Hf * 0.42 + 3, d.Hf * 0.8 + 3, d.Hf + 14][step] ?? 10) + back;
}

const wallOf = (ck, v) => (WALLS[ck] ?? WALL_DEFAULT)[((v % 3) + 3) % 3];

// ---------- Bauteile (isometrisch) ----------

/** Baugrube: Sohle tiefer, hintere Grubenwände sichtbar (beschnitten auf die Öffnung). */

/** Absteckpflöcke an den Ecken (rot-weiß) mit Schnur. */

/** Anschlusseisen: kurze Stäbe rund um die Platte und an den Stützen. */

/** Öffnungen (Fenster, Tür) in einer sichtbaren Wand: Fläche 's' (Ebene v = plane) oder 'e' (Ebene u = plane). */

/** Offener Rohbau: innen Boden (Höhe hF) und Innenseiten der hinteren Wände, außen die beiden sichtbaren Wände bis H, Mauerkrone. */

/** Stützenraster eines großen Rohbaus (16 Weltpixel) und Lage seines Treppenkerns, für Iso und 2D gleich. */
function insideLayout(U0, U1, V0, V1) {
  const cu = U0 + (U1 - U0) * 0.3;
  const cv = V0 + (V1 - V0) * 0.3;
  const cols = [];
  for (let u = U0 + 16; u < U1 - 6; u += 16) for (let v = V0 + 16; v < V1 - 6; v += 16) if (Math.abs(u - cu) > 9 || Math.abs(v - cv) > 8) cols.push([u, v]);
  return { cols: cols.sort((a, b) => a[0] + a[1] - (b[0] + b[1])), core: [cu - 7, cu + 7, cv - 6, cv + 6] };
}

/** Innenleben eines großen Rohbaus (Iso): Stützen über der obersten Decke, Treppenkern ragt über die Wände (hinten nach vorn). */

/** Gerüst vor den beiden sichtbaren Wänden: Ständer, Beläge mit Bordbrett, Geländer, eine Diagonale. */

/** Plane in der Farbe der Zellenart am Gerüst (linke Wand). */

/** Dachstuhl (Satteldach, First entlang u) mit Richtkranz. */

/** Bauzaun (Gitterzaun) mit Planen in der Farbe der Zellenart: part wie fence ('back' zuerst, 'front' zuletzt). */

/** Dixi-Klo. */

/** Palette mit Steinen (Ziegel oder Kalksandstein). */

/** Baukran: Gittermast, Führerhaus, Ausleger nach +u mit Laufkatze und Haken, Gegenausleger mit Ballast. */

/** Baucontainer (zwei übereinander) mit Fensterband. */

// ---------- Baustelle (isometrisch) ----------

// ---------- Baustelle (2D von oben) ----------

// ---------- Schnittstelle ----------

/** Bildausmaße (Einheiten um den Ankerpunkt) einer Baustelle mit n × n Zellen. */
function boundsIso(n) {
  const d = dims(n);
  const half = Math.max(d.e, d.L) + 2;
  const k = Math.SQRT1_2;
  const tall = n > 1 ? d.crane + 8 : d.Hf + 16;
  return [-(2 * half * k + 6), -(half * k + tall), 2 * half * k + 6, half * k + 6];
}

/**
 * Baustelle isometrisch, Ankerpunkt = Mitte am Boden. b: { x, y, n (Zellen je Seite), step (0 … 4, siteStep), variant (0 … 2),
 * zone (Farbe der Zellenart), wall (Farbe des Rohbaus, siteWall) }.
 */

/** Farbe des Rohbaus je Zellenart und Variante (Wohnen meist Kalksandstein, manchmal Ziegel; sonst Beton). */
export const siteWall = wallOf;

/**
 * Maße und Farben der Baustelle für die Ansicht 3D (render3d/site3d.js, Paket „Baustellen und Ruinen 3D“): dieselben Werte wie das
 * gemalte Bild, Maße je Größe n (dims), Lage der Geräte (layout, flip = Variante 2), Stützenraster (insideLayout) und Bildmaß (boundsIso).
 */
export const SITE_DIM = {
  STEPS, SLAB, PIT, PIT_WALL, SOIL, SAND, BRICK, BLOCK, PALLET, TIMBER, SCAF, PLANK, REBAR, DIXI, CRANE, BOX_OFFICE, INSIDE,
  dims, layout, insideLayout, boundsIso,
};
