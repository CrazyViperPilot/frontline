// Werke und Kraftwerk als 2 × 2-Großbauten (Werke seit v5.08, alle neu gezeichnet seit v5.18, PRD §15). Jede Anlage hat je
// Ausbaustufe ein eigenes Bild, in 2D (von oben) und isometrisch (für jede Drehung der Karte dasselbe Bild, Daniel dreht nie):
//   Kraftwerk:     Kesselhaus, Maschinenhaus, Schornstein, Kühlturm mit Dampf, Kohlelager mit Förderbrücke, Umspannwerk
//   BM-Werk:       Ziegelei (Ringofen mit Ziegelschornstein, Trockenschuppen, Palettenlager) mit Holzlager und Sägeschuppen
//   Munitionswerk: Fertigungshalle mit Sheddach, Erdbunker, Kistenlager, Wache am Tor, Geschoss-Denkmal
//   Raffinerie:    Tanklager in der Auffangwanne, Destillationskolonnen, Rohrbrücken, Kugeltanks, Fackel, Verladestation
//   Stahlwerk:     Hochofen mit Winderhitzern und Schrägaufzug, Gießhalle mit Glut, Erz- und Kokshalden, Torpedowagen
//   Kerosin-Raf.:  Kugel- und Rundtanks mit blauen Ringen, Kolonne, Pumpenhaus, Rohrbrücke, Drucktanks, Verladestation, Fackel
// Stufe 2 und 3 fügen Anlagen hinzu. Wie die 1 × 1-Stadtgebäude (townhouses.js) wird jedes Bild über spritecache.js einmal je
// Maßstab gemalt und danach nur kopiert. Örtliche Koordinaten ab der Mitte des Quadrats (±64, bemalt bis ±58), Bauteile aus
// isokit.js. Nur Zeichnen: liest b = { x, y, kind, level, color, damage }.
import { clampLv } from './isokit.js';

import { WORKS_KINDS, WORKS_TALL as TALL } from './cityspec.js';

export { WORKS_KINDS };
/** Boden unter dem fertigen Werk (sichtbar am Rand des Grundstücks). */
export const WORKS_GROUND = { bm: '#b39a74', mun: '#8b9273', fuel: '#8f9398', steel: '#7a756f', power: '#b3afa4', kero: '#a3aaaf' };

const E = 58; // bemalte Fläche ±E (Grundstücksrahmen ab ±61)
const CONCRETE = '#bab5a9';
const GRAVEL = '#a39d90';
const BRICK = '#a9523b';
const BRICKS = '#b9583d'; // Ziegel auf Paletten
const RAW = '#9c9a8c'; // ungebrannte Rohlinge
const RUST = '#7a4b37';
const TANK = '#e9ecef';
const PIPE = '#9aa1a8';
const GRASS = '#7f9a52';
const BRASS = '#d4a94a';
const OLIVE = '#5f6b3e';
const RED = '#c0392b';
const HOT = '#ffb347';
const COAL = '#2c2a27';

// ---------- Bauteile der Industrie (isometrisch) ----------

// ---------- Kraftwerk ----------

// ---------- BM-Werk (Ziegelei mit Holzlager) ----------

// ---------- Munitionswerk ----------

// ---------- Raffinerie ----------

// ---------- Stahlwerk ----------

// ---------- Kerosin-Raffinerie (Öl zu Kerosin, seit v5.20) ----------
// Helle Kugeltanks mit blauem Gürtel, Rundtanks mit gewölbtem Dach und blauen Tankringen in der Auffangwanne, Kolonne, Pumpenhaus
// mit blauem Band, Rohrbrücke mit blauen Leitungen, liegende Drucktanks, Verladestation mit blau-weißen Flugfeld-Tankwagen, ab
// Stufe 3 die Fackel. Anders als die Raffinerie (Schwimmdachtanks, Ofen mit Kamin): hell, blau, Kugeln vorn sichtbar.

const BLUE = '#2f6fb3';
const KTANK = '#eef2f5';

// ---------- 2D von oben ----------
// x = u, y = v; Licht von links oben, Schatten nach rechts unten (wie isokit.js). Dieselbe Anlage wie im Iso-Bild.
// ---------- Schnittstelle ----------

// Höhe des höchsten Punkts je Art und Stufe: cityspec.js WORKS_TALL (gemeinsam mit der Ansicht 3D).

/** Höhe (Weltpixel) über dem höchsten Teil, für das Schild darüber. */
export function worksLift(kind, level) {
  return (TALL[kind] ?? TALL.bm)[clampLv(level)] + 8;
}

/** Farben der Anlagen für die 3D-Werke (render3d/works3d.js), damit beide Darstellungen dieselben Töne nehmen. */
export const WORKS_PAL = { E, CONCRETE, GRAVEL, BRICK, BRICKS, RAW, RUST, TANK, PIPE, GRASS, BRASS, OLIVE, RED, HOT, COAL, BLUE, KTANK };

/** Dampffahnen eines Werks: [u, v, Höhe, Größe] ab der Mitte (Kühltürme des Kraftwerks), wie die gemalten in power(). In 3D bleiben sie gemalt (Effekt). */
export function worksSteam(kind, level) {
  if (kind !== 'power') return [];
  const lv = clampLv(level);
  const big = lv >= 2;
  const out = [[37, -41, (big ? 60 : 54) + (big ? 13.9 : 13.2) * 0.35, (big ? 13.9 : 13.2) * 0.62]];
  if (lv >= 3) out.push([42, -13, 44 + 10.1 * 0.35, 10.1 * 0.62]);
  return out;
}

