// Besetzte Häuser gemalt (seit v5.48, Daniels Wunsch „schaue welche Assets noch nicht verbessert wurden und verbessere diese genau wie
// die anderen“): Bis v5.47 sah ein besetztes Haus aus wie jedes andere, nur das Schild darüber verriet Besatzung und Ausbau. Jetzt weht
// am besetzten Haus eine Fahne in Teamfarbe (Mast an der linken Ecke, das Tuch flattert), und die Ausbauten des Häuserkampfs (PRD §7)
// stehen sichtbar am Haus: Sandsäcke in zwei Lagen vor den Wänden (Lücke als Durchgang), ein MG-Nest an der vorderen Ecke (Ring aus
// Sandsäcken, MG auf Dreibein mit Munitionskiste) und Stacheldraht in Rollen auf Pfählen mit Abstand ums Haus (Durchgang vorn). Ausbauten
// bleiben, wenn die Besatzung geht, und verschwinden mit dem Einsturz. Iso je Drehung zwei Bilder (hinter und vor dem Haus) über
// spritecache.js, 2D ein Bild von oben; die Fahne wird jedes Bild neu gezeichnet. Nur Bild.

const BAG = '#b9a477'; // Sandsack (Jute)
const BAG_TOP = '#ccb88b';
const WIRE = '#9a9ea4'; // verzinkter Draht, hell gegen Gras und Erde
const POST = '#6b5338';
const MG = '#2b2e30';
const BOX = '#58613f'; // Munitionskiste
const OFF = 14; // Abstand des Drahts von der Wand
const BAG_L = 6.2; // Länge eines Sacks
const BAG_D = 3.4; // Tiefe eines Sacks (quer zur Wand)
const BAG_H = 2.25; // Höhe einer Lage
const GAP = 4.6; // halber Durchgang in der Mitte jeder Wand

/** Ausbauten eines Hauses als Bitmaske: 1 Sandsäcke, 2 MG-Nest, 4 Stacheldraht. */
export function worksMask(h) {
  const w = h?.works ?? {};
  return (w.sandbags ? 1 : 0) | (w.mgnest ? 2 : 0) | (w.wire ? 4 : 0);
}

const q8 = (x) => Math.max(40, Math.round(x / 8) * 8);

// ---------- Bauteile (isometrisch) ----------

/** Säcke einer Wand: Reihe entlang der Achse (axis 'u': Wand bei u = at, Säcke entlang v), zwei Lagen versetzt, Durchgang in der Mitte. */
function wallBags(axis, at, a0, a1, gapMid = true) {
  const out = [[], []];
  for (let layer = 0; layer < 2; layer++) {
    const off = layer ? BAG_L / 2 : 0;
    for (let a = a0 - off; a < a1 - 0.6; a += BAG_L) {
      const s0 = Math.max(a0, a + 0.12);
      const s1 = Math.min(a1, a + BAG_L - 0.12);
      if (s1 - s0 < 1.4) continue;
      if (gapMid && Math.abs((s0 + s1) / 2) < GAP) continue;
      const d0 = at - BAG_D / 2 + (layer ? 0.3 : 0);
      const d1 = at + BAG_D / 2 - (layer ? 0.3 : 0);
      out[layer].push(axis === 'u' ? [d0, d1, s0, s1] : [s0, s1, d0, d1]);
    }
  }
  return out;
}

/** Ein Sack: Quader mit abgesetzter Oberseite und Naht (fein). */

/** Stacheldraht von (u0, v0) nach (u1, v1): Pfähle, Rolle als Schraube um die Linie; gap = halber Durchgang in der Mitte (0 = keiner). */

/** MG-Nest bei (u, v): Ring aus Säcken mit Zugang zum Haus (−u, −v), MG auf Dreibein nach +u, Munitionskiste. */

/** Bild hinter dem Haus (part 'back': Draht der hinteren Seiten) oder davor ('front': Säcke, MG-Nest, vorderer Draht). */

/** Bildausmaße eines Teils in Einheiten um die Hausmitte (Iso). */

/** Bildschirmpunkt der Hausmitte; body (Altbau mit Hof, maptown.houseYardIso): Mitte der Hofmauer. */

/**
 * Ausbauten eines Hauses isometrisch (Ankerpunkt = Hausmitte am Boden, Kamera mit Geländehöhe gesetzt): part 'back' vor dem Haus
 * zeichnen, 'front' danach. h: Haus aus garrison.js (pw, ph, works); body: Hofmauer eines Altbaus (Säcke außen davor, Lücke am Tor),
 * sonst null.
 */

/** Fahne (Bildschirm-Pixel, jedes Bild neu): Mast von (x, y) bis top nach oben, Tuch nach links, flattert mit der Zeit t (s). */

const POLE = { house: 40, hall: 50, factory: 58, station: 46 };

/** Fahne am besetzten Haus (Iso): Mast an der linken Ecke des Hauses (außen; Altbau: an der Hofmauer, body), jede Drehung. */

// ---------- 2D von oben ----------

// ---------- Für die Ansicht 3D (render3d/mil3d.js fortGeometry) ----------

/** Maße und Farben der Ausbauten für render3d/mil3d.js (dieselben Werte wie das gemalte Bild). */
export const FORT_DIM = { BAG, BAG_TOP, WIRE, POST, MG, BOX, OFF, BAG_H, BAG_D, wallBags, q8, POLE };
