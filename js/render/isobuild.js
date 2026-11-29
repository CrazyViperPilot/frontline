// Isometrische Gebäude mit Details (Fenster, Türen, Tore, Balkone, Dächer). Alles wird gezeichnet, keine Bilddateien.
// Spätere Sprites (z. B. freies Grafikpaket oder eigene Entwürfe) lassen sich pro Gebäudeart einhängen:
// spriteOverrides.house = (ctx, cam, b) => { …; return true; } ersetzt die gemalte Variante (Rückgabe true = erledigt).
import { TOWN_H } from './iso.js';
import { shade, hexA } from './sprites.js';
import { hashXY } from './color.js';

 // darunter keine Fenster/Türen (Leistung)

/** Kleiner Aufbau auf dem Dach (Schornstein, Lüfter, Klimaanlage). */

const HOUSE_WALLS = ['#d8c9a6', '#cfc0a0', '#dad0bd', '#cfae93', '#bcc7b4', '#d6c07e'];
const HALL_WALLS = ['#9aa0a3', '#a39d8f', '#8c97a0'];
const FACT_WALLS = ['#9a6a55', '#7b7e80', '#8a7f72'];

// ---- Körper der Großbauten mit Schmuck (seit v5.11: Kaserne und Fabrikhalle; Maße und Schmuck in bigbuild.js) ----

// ---- Gebäude der Teams -------------------------------------------------------------------------------------------

/**
 * Spielgebäude (Team): seit v5.21 sind alle Militärgebäude und ihre Baustellen gemalt (milbuild.js), die Hauptstadt ist ein
 * Regierungsgebäude (cityhall.js; das Viertel ringsum zeichnet render/layers/ über govquarter.js). Übrig bleibt nur die Baustelle der
 * Hauptstadt: ein halb durchsichtiger Kasten, der mit dem Fortschritt wächst.
 */

export { hexA };

/** Zahl der Zufallsvarianten des Schutts: Iso und 3D zeigen dieselbe (die 3D-Ansicht baut je Art, Maß, ausgebrannt und Variante eine Geometrie). */
export const RUBBLE_VARIANTS = 16;

/**
 * Zufallsvariante 0 … 15 des Schutts bei b.x, b.y. Auf 16 begrenzt (statt des ganzen Hashes), damit das gemalte Bild und die Ansicht 3D
 * dasselbe zeigen und 3D je Art, Maß, ausgebrannt und Variante nur 16 Geometrien einmal bauen und instanzieren muss; 16 Würfe der
 * Schuttform (Mauerecke, Hügel, Platten, Wandfarbe) sehen nebeneinander noch verschieden genug aus.
 */
export const rubbleVariant = (b) => hashXY(b.x, b.y) % RUBBLE_VARIANTS;

/** Zufallsfolge (LCG) aus einem 32-Bit-Wert: Schutt und seine Hügel (Iso und 3D gleich). */
export function rubbleRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
}

/**
 * Plan des Schutts, rein und ohne Kamera: alle Teile örtlich ab der Mitte (b.x, b.y), Zufall nur aus der Variante v (rubbleVariant).
 * b: { w, h, kind, hgt } (kind: house, hall, factory, station, wreck, wall); burnt = ausgebranntes Teamgebäude (verkohlt, mit Stahlträger).
 * Ergebnis: { v, w, h, H, wall, small, floor (Farbe des Schuttbodens), rim (Umriss des Bodens), pieces } mit pieces aus
 * { t: 'box', x0, y0, x1, y1, h, c } (Mauerstück; post: Stahlträger, x0/y0 = Mitte), { t: 'mound', x, y, r, h, c, seed } (Hügel, seed für
 * rubbleRng) und { t: 'slab', x, y, len, wid, a, h, c } (Platte oder Balken, gedreht um a).
 */
export function rubblePlan(b, burnt = false, v = rubbleVariant(b)) {
  const rnd = rubbleRng(Math.imul(v + 1, 2654435761));
  let wall;
  if (b.kind === 'house') wall = HOUSE_WALLS[v % HOUSE_WALLS.length];
  else if (b.kind === 'hall') wall = HALL_WALLS[v % HALL_WALLS.length];
  else if (b.kind === 'station') wall = '#cdbb98';
  else wall = FACT_WALLS[v % FACT_WALLS.length];
  if (burnt) wall = '#69635a'; // ausgebranntes Teamgebäude: verrußter Beton
  const H = b.hgt ?? (TOWN_H[b.kind] || 40);
  const small = b.kind === 'wall';
  const x0 = -b.w / 2;
  const y0 = -b.h / 2;
  // Schuttboden mit unregelmäßigem Rand
  const edge = () => 1 + rnd() * 4;
  const rim = [];
  for (let i = 0; i < 8; i++) rim.push([x0 + (b.w * i) / 8, y0 + edge()]);
  for (let i = 0; i < 8; i++) rim.push([x0 + b.w - edge(), y0 + (b.h * i) / 8]);
  for (let i = 8; i > 0; i--) rim.push([x0 + (b.w * i) / 8, y0 + b.h - edge()]);
  for (let i = 8; i > 0; i--) rim.push([x0 + edge(), y0 + (b.h * i) / 8]);
  const floor = burnt ? '#2f2b27' : small ? '#77736b' : '#857e72';
  const pieces = [];
  const grays = burnt ? ['#57524b', '#45403a', '#6a645b', '#3a3632'] : ['#a39c90', '#8f887c', '#b3aa9b', wall];
  if (!small) {
    // Mauerecke: zwei Wandarme, stufig abgebrochen (je Arm vier Stücke, zur Ecke hin am höchsten)
    const ex = rnd() < 0.5 ? x0 : x0 + b.w - 6;
    const ey = rnd() < 0.5 ? y0 : y0 + b.h - 6;
    const sx = ex === x0 ? 1 : -1;
    const sy = ey === y0 ? 1 : -1;
    const lx = b.w * (0.35 + rnd() * 0.25);
    const ly = b.h * (0.3 + rnd() * 0.25);
    const steps = [1, 0.3 + rnd() * 0.2]; // an der Ecke hoch, außen abgebrochen
    const cut = [0, 0.45 + rnd() * 0.2, 1];
    for (let j = 0; j < 2; j++) {
      const hgt = H * 0.55 * steps[j];
      const ax = ex + (sx > 0 ? 0 : 6) + sx * lx * cut[j];
      const bx = ex + (sx > 0 ? 0 : 6) + sx * lx * cut[j + 1];
      pieces.push({ t: 'box', x0: Math.min(ax, bx), y0: ey, x1: Math.max(ax, bx), y1: ey + 6, h: hgt, c: wall });
      const ay = ey + (sy > 0 ? 6 : 0) + sy * (6 + (ly - 6) * cut[j]) - sy * 6;
      const by = ey + (sy > 0 ? 6 : 0) + sy * (6 + (ly - 6) * cut[j + 1]) - sy * 6;
      pieces.push({ t: 'box', x0: ex, y0: Math.min(ay, by), x1: ex + 6, y1: Math.max(ay, by), h: hgt * (j ? 0.7 : 0.85), c: shade(wall, 0.12) });
    }
    if (burnt) pieces.push({ t: 'box', x0: b.w * (rnd() - 0.5) * 0.4, y0: b.h * (rnd() - 0.5) * 0.4, x1: 0, y1: 0, h: H * (0.45 + rnd() * 0.25), c: '#34302c', post: true }); // Stahlträger
  }
  // Schutthügel
  const nm = small ? 1 : Math.max(2, Math.min(6, Math.round((b.w * b.h) / 1800)));
  for (let i = 0; i < nm; i++) {
    const r = Math.min(b.w, b.h) * (small ? 0.42 : 0.16 + rnd() * 0.14);
    pieces.push({ t: 'mound', x: x0 + r + rnd() * Math.max(1, b.w - 2 * r), y: y0 + r + rnd() * Math.max(1, b.h - 2 * r), r, h: Math.min(H * 0.4, r * (0.45 + rnd() * 0.35)), c: grays[i % grays.length], seed: (rnd() * 4294967296) >>> 0 });
  }
  // Platten und Balken
  const ns = Math.max(3, Math.min(10, Math.round((b.w * b.h) / 900)));
  for (let i = 0; i < ns; i++) {
    const beam = !small && i % 3 === 2;
    pieces.push({
      t: 'slab',
      x: x0 + 6 + rnd() * (b.w - 12),
      y: y0 + 6 + rnd() * (b.h - 12),
      len: beam ? 16 + rnd() * 14 : 7 + rnd() * 10,
      wid: beam ? 2.6 : 5 + rnd() * 5,
      a: rnd() * Math.PI,
      h: beam ? 2.6 : 1.4 + rnd() * 1.8,
      c: beam ? (burnt ? '#231f1b' : '#6b5238') : grays[(i + 1) % grays.length],
    });
  }
  return { v, w: b.w, h: b.h, H, wall, small, floor, rim, pieces };
}

