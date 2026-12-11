// Stadtgebäude: Arten und Höhen je Bildfamilie (Paket „Gebäude ohne Maler“). Gemeinsam für die Ansicht 3D (render3d/town3d.js,
// works3d.js) und den gemalten Rückfall ohne WebGL (townhouses.js, works.js), damit eine neue Stadtzellenart nur hier eine Zeile und
// in render3d ihre Geometrie braucht (Rezept docs/rezepte/neue-stadtzellenart.md). Kein Malen hier.
// Höhen in Weltpixeln über der Zellmitte (hinten stehende Teile zählen höher), Index = Ausbaustufe 1 … 3 (Index 0 unbenutzt): Größe
// des gemalten Bilds, Höhe des Schilds darüber und Rahmen im Umriss-Test der 3D-Geometrie.

/** 1 × 1-Gebäude (townhouses.js, town3d.js BUILD); Arten ohne Eintrag nehmen 40. */
export const TOWN_TALL = {
  res: [0, 39, 41, 81],
  com: [0, 29, 56, 124],
  market: [0, 36, 32, 59],
  dc: [0, 28, 35, 84],
  hospital: [0, 31, 39, 47],
  heliport: [0, 39, 41, 43],
};

/** Werke 2 × 2 samt Kraftwerk (works.js, works3d.js BUILD): Art → Höhe je Stufe. Reihenfolge = WORKS_KINDS. */
export const WORKS_TALL = {
  bm: [0, 78, 84, 90],
  mun: [0, 50, 52, 52],
  fuel: [0, 48, 54, 81],
  steel: [0, 71, 77, 83],
  power: [0, 128, 138, 148],
  kero: [0, 53, 53, 88],
};
/** Arten, die als Werk (Fläche 2 × 2 mit Anlagen) gezeigt werden. */
export const WORKS_KINDS = Object.keys(WORKS_TALL);

/** Megawerke 4 × 4 (megaworks3d.js): Art → Höhe des höchsten Punkts (Weltpixel, Schild darüber). */
export const MEGA_TALL = {
  bm: 132,
  steel: 148,
  mun: 96,
  fuel: 144,
  kero: 140,
};
