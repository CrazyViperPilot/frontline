// Wahrzeichen fester Karten (Paket „Feste Karten“): große Fabrikhalle (`plant`) und Strommast (`pylon`) samt Hochspannungsleitung,
// gemalt wie die übrigen Kartengebäude (maptown.js ruft die Maler; Bilder über spritecache.js). Nur Zeichnen, liest die Karte.
//   Fabrikhalle: lange Shedhalle aus Klinker mit Wellblech-Oberteil und Fensterbändern, Kopfbau mit Wasserbehälter, zwei hohe
//   Schornsteine mit rot-weißen Ringen, Silos mit Förderband, Laderampen. Strommast: Gittermast (Donaumast) mit zwei Traversen,
//   Isolatoren und Erdseilspitze; die Leiterseile hängen durch und verbinden die Masten einer Linie (`line`) in Kartenreihenfolge.
// Örtliche Koordinaten wie maptown.js: a = Längsachse, b = Querachse, Höhen in Bildschirm-px bei Zoom 1.

const BRICK = '#9c4e3a';
const CLAD = '#b7bcbd';
const ROOF = '#6b7176';
const SKY = '#a9c8d8';
const STEEL = '#4f585f';

// ---------- Große Fabrikhalle ----------

// ---------- Strommast und Leitung ----------

// Maße des Gittermasts (Weltpx bzw. Höhen-px): Fuß halbe Breite, Taille bei waist, Spitze; Traversen [Höhe, halbe Länge]
const PY = { foot: 17, waist: 104, mid: 6, tip: 3, top: 156, arms: [[114, 42], [138, 30]], drop: 9, sag: 26 };
/** Höhe des Gittermasts mit Reserve (Weltpx; Umriss-Test der 3D-Geometrie). */
export const PYLON_TALL = PY.top + 8;
/** Höhe der großen Fabrikhalle mit Reserve (Weltpx; Umriss-Test der 3D-Geometrie). */
export const PLANT_TALL = 210;

/** Aufhängepunkte der Leiterseile eines Masts: [quer (Weltpx entlang der Traverse), Höhe]; dazu das Erdseil an der Spitze. */
export const PYLON_WIRES = [...PY.arms.flatMap(([h, w]) => [[-w, h - PY.drop], [w, h - PY.drop]]), [0, PY.top]];

/**
 * Masten einer Karte nach Linie in Kartenreihenfolge, je Mast die Richtung der Linie (Mittel aus Vor- und Nachfolger).
 * Liefert Map Mast → { ang (Richtung der Traversen, quer zur Linie), next (nächster Mast oder null) }.
 */
export function pylonNet(buildings) {
  const lines = new Map();
  for (const b of buildings) if (b.kind === 'pylon') (lines.get(b.line ?? 0) ?? lines.set(b.line ?? 0, []).get(b.line ?? 0)).push(b);
  const out = new Map();
  for (const list of lines.values()) {
    list.forEach((b, i) => {
      const a = list[Math.max(0, i - 1)];
      const z = list[Math.min(list.length - 1, i + 1)];
      const dir = Math.atan2(z.y - a.y, z.x - a.x);
      out.set(b, { ang: dir + Math.PI / 2, next: list[i + 1] ?? null });
    });
  }
  return out;
}

/**
 * Leiterseile zwischen den Masten (über allen Objekten gezeichnet). pt(x, y, h) → Bildschirmpunkt {x, y} oder null; lw = Strichstärke.
 * Iso: pt rechnet Gelände und Höhe ein; 2D: Höhe ohne Wirkung, die Seile laufen gerade.
 */

// Für render3d/maptown3d.js (Ansicht 3D): Farben der Fabrikhalle und Maße des Mastes
export { BRICK as PLANT_BRICK, CLAD as PLANT_CLAD, ROOF as PLANT_ROOF, SKY as PLANT_SKY, STEEL as PLANT_STEEL, PY };
