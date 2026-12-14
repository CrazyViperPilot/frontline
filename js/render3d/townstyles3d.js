// Zusätzliche 1 × 1-Gebäudetypen für Wohnen und Gewerbe in 3D (zeitgenössische Architektur wie in Deutschland und Polen),
// aus dem Baukasten (kit3d.js). Die bisherigen Typen aus town3d.js bleiben als Stil 0 erhalten; hier stehen die Stile 1 … 3
// je Art und Stufe (jeweils mit drei Farbvarianten o.v):
//   Wohnen Stufe 1: 1 Bauhaus-Villa mit Pool, 2 modernes Stadthaus/Toskanahaus, 3 Klinker-Siedlungshaus mit Gaube
//   Wohnen Stufe 2: 1 Sozialbau-Wohnblock (sanierter Plattenbau, 4 Geschosse), 2 schicke Mehrfamilien-Stadtvilla, 3 Gründerzeit-Mietshaus
//   Wohnen Stufe 3: 1 Sozialbau-Plattenbau-Hochhaus (7 Geschosse), 2 moderner Klinker-Wohnturm, 3 Terrassen-Wohnhaus (Holz & Glas)
//   Gewerbe Stufe 1: 1 Nahversorger/Bäckerei-Pavillon, 2 modernes Büro-/Praxishaus, 3 Klinker-Bistro mit Holzterrasse
//   Gewerbe Stufe 2: 1 Naturstein-&-Glas-Bürohaus, 2 Boutique-Stadthotel, 3 Klinker-Loft/Kaufhaus
//   Gewerbe Stufe 3: 1 gestuftes Terrassen-Hochhaus, 2 Anthrazit-Glas-&-Stahl-Turm, 3 Naturstein-Finanzturm
// Örtliche Koordinaten wie town3d.js: u = Welt-x, v = Welt-y ab der Zellmitte (Grundstück ±25), h = Höhe.
import { NIGHT_MORE } from './kit3d.js';
import { CAR_COLORS, HEDGE, LAWN2, PATH, PAVE, PLAZA, ASPH, DECK, shade, tint, rnd } from '../render/isokit.js';
import { mix } from '../render/color.js';

// ---------- Gemeinsame Hilfen ----------

function line(k, u0, v0, u1, v1, col, w = 0.5, h = 0.06) {
  if (u0 === u1) k.flat(u0 - w / 2, u0 + w / 2, Math.min(v0, v1), Math.max(v0, v1), col, h, { snow: false });
  else k.flat(Math.min(u0, u1), Math.max(u0, u1), v0 - w / 2, v0 + w / 2, col, h, { snow: false });
}

function flatRoof(k, u0, u1, v0, v1, h, t, rim, deck = DECK) {
  k.box(u0, u1, v0, v1, h, h + t, rim, rim, { top: false });
  k.parapet(u0, u1, v0, v1, h + t, rim, deck);
}

/** Glasfassade (wie town3d.curtain) mit anpassbarer Geschosshöhe, Sprossen und dunklem/hellem Rahmen. */
function glassTower(k, u0, u1, v0, v1, h0, h1, gl, seed, { fl = 7.4, mullion = null, band = '#dde4ea', step = 3.4 } = {}) {
  const top = tint(gl, 0.42);
  const bot = shade(gl, 0.22);
  const hm = h0 + (h1 - h0) * 0.45;
  const colAt = (h) => (h >= hm ? mix(gl, top, (h - hm) / (h1 - hm)) : mix(bot, gl, (h - h0) / (hm - h0)));
  const mulCol = mullion ?? shade(gl, 0.32);
  for (const [face, plane, a0, a1, fs] of [['s', v1, u0, u1, 0], ['e', u1, v0, v1, 3], ['n', v0, u0, u1, 5], ['w', u0, v0, v1, 9]]) {
    const F = (x0, x1, z0, z1, col, off, o = {}) => k.facePanel(face, plane, x0, x1, z0, z1, col, off, { mat: null, snow: false, ...o });
    F(a0, a1, h0, hm, [bot, bot, gl, gl], 0, { gloss: 'glass' });
    F(a0, a1, hm, h1, [gl, gl, top, top], 0, { gloss: 'glass' });
    const cols = Math.max(2, Math.round((a1 - a0) / step));
    for (let h = h0, r = 0; h < h1 - 2; h += fl, r++) {
      for (let c = 0; c < cols; c++) {
        const win = rnd(seed + r * 41 + c * 7 + fs) / 0.14;
        if (win > NIGHT_MORE) continue;
        const b0 = a0 + ((a1 - a0) * c) / cols;
        const b1 = a0 + ((a1 - a0) * (c + 1)) / cols;
        const c0 = colAt(h + 0.6);
        const c1 = colAt(Math.min(h1, h + fl - 0.6));
        F(b0, b1, h + 0.6, Math.min(h1, h + fl - 0.6), [c0, c0, c1, c1], 0.04, { win, gloss: 'glass' });
      }
    }
    if (!k.coarse) {
      for (let c = 1; c < cols; c++) {
        const a = a0 + ((a1 - a0) * c) / cols;
        F(a - 0.24, a + 0.24, h0, h1, mulCol, 0.07);
      }
    }
    for (let h = h0 + fl; h < h1 - 1; h += fl) F(a0, a1, h - 0.38, h + 0.38, band, 0.09);
  }
  k.poly([[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], '#8f969c', { n: [0, 0, 1] });
}

/** Durchgehendes Fensterband für moderne Büro- und Praxishäuser. */
function winBand(k, face, plane, a0, a1, h0, h1, seed = 0, { glass = '#3f5f78', mullion = '#353c42', step = 3.2 } = {}) {
  const F = (x0, x1, col, off, o = {}) => k.facePanel(face, plane, x0, x1, h0, h1, col, off, { mat: null, snow: false, ...o });
  F(a0, a1, glass, 0.08, { gloss: 'glass' });
  const n = Math.max(2, Math.round((a1 - a0) / step));
  const fs = { s: 0, e: 3, n: 5, w: 9 }[face];
  for (let i = 0; i < n; i++) {
    const b0 = a0 + ((a1 - a0) * i) / n;
    const b1 = a0 + ((a1 - a0) * (i + 1)) / n;
    const win = rnd(seed + i * 11 + fs) / 0.24;
    if (win <= NIGHT_MORE) F(b0, b1, glass, 0.11, { win, gloss: 'glass' });
    if (i && !k.coarse) F(b0 - 0.22, b0 + 0.22, mullion, 0.14);
  }
}

/** Kleiner Swimmingpool mit hellgrauer Einfassung, türkisem Wasser und Holzdeck. */
function miniPool(k, u0, u1, v0, v1) {
  k.flat(u0 - 1.2, u1 + 1.2, v0 - 1.2, v1 + 1.2, '#ded9ce', 0.08, { snow: false });
  k.flat(u0, u1, v0, v1, '#3eb5cf', 0.12, { snow: false, gloss: 'glass', mat: null });
  k.flat(u0 + 0.8, u1 - 0.8, v0 + 0.8, v1 - 0.8, '#58cae0', 0.14, { snow: false, gloss: 'glass', mat: null });
}

/** Sonnenschirm mit kleinem Tisch für Bistro/Terrasse. */
function umbrella(k, u, v, col) {
  k.cyl(u, v, 1.3, 0, 2.4, '#ebe8e0', { n: 8 });
  k.rod([u, v, 2.4], [u, v, 7.2], 0.5, '#55595e');
  k.frustum(u, v, 4.2, 0.25, 6.4, 8.2, col, { n: 8, top: false });
}

// =========================================================================
// WOHNEN STUFE 1 (Stile 1 … 3)
// =========================================================================

const VILLA_WALL = ['#f4f2ec', '#ece7dc', '#e7e9eb'];
const VILLA_WOOD = ['#b68452', '#9c6c42', '#706b65'];
const VILLA_TRIM = ['#373d44', '#44484d', '#2f3840'];

/** Wohnen 1, Stil 1: Schicke moderne Bauhaus-Villa mit auskragendem Obergeschoss, Holzlamellen, Gartenpool und Carport. */
function res1Villa(k, o) {
  const wall = VILLA_WALL[o.v];
  const wood = VILLA_WOOD[o.v];
  const trim = VILLA_TRIM[o.v];
  k.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  // Moderne dunkle Einfahrt und Holzterrasse am Pool
  k.flat(10, 23, -10, 25, '#8b8d8e', 0.06, { snow: false });
  k.flat(-20, 6, 4, 18, '#b48a5c', 0.06, { mat: 'wood', snow: false });
  miniPool(k, -19, -5, 11, 20);
  // Moderne Hecke hinten und seitlich
  k.box(-25, 25, -25, -23.2, 0, 3.8, HEDGE, HEDGE, { mat: null });
  k.box(-25, -23.2, -23.2, 25, 0, 3.8, HEDGE, HEDGE, { mat: null });
  // Erdgeschoss-Kubus (weißer Putz, bodentiefe Panoramafenster)
  k.box(-18, 8, -17, 4, 0, 9.5, wall, wall, { top: false });
  k.plinth(-18, 8, -17, 4, '#5a5f64', 1);
  winBand(k, 's', 4, -15.5, 4.5, 1, 8.6, o.seed, { glass: '#365872', mullion: trim, step: 4.5 });
  winBand(k, 'e', 8, -14, 1.5, 1.4, 8.4, o.seed + 3, { glass: '#365872', mullion: trim, step: 4.5 });
  winBand(k, 'n', -17, -14, 5, 2.2, 8.2, o.seed + 5, { glass: '#365872', mullion: trim, step: 5 });
  winBand(k, 'w', -18, -14, 1, 2.2, 8.2, o.seed + 7, { glass: '#365872', mullion: trim, step: 5 });
  // Obergeschoss-Kubus (versetzt auskragend über die Terrasse, Holzverkleidung an der Seite)
  k.box(-16, 11, -15, 7, 9.5, 18.5, wall, wall, { top: false });
  k.facePanel('s', 7, 1, 11, 9.8, 18.2, wood, 0.08, { mat: 'wood', snow: false });
  k.facePanel('e', 11, -15, 7, 9.8, 18.2, wood, 0.08, { mat: 'wood', snow: false });
  winBand(k, 's', 7, -14, 0, 11.2, 17.4, o.seed + 9, { glass: '#3a607c', mullion: trim, step: 4 });
  winBand(k, 'n', -15, -13, 8, 11.4, 17.2, o.seed + 11, { glass: '#3a607c', mullion: trim, step: 5 });
  winBand(k, 'w', -16, -12, 4, 11.4, 17.2, o.seed + 13, { glass: '#3a607c', mullion: trim, step: 4.5 });
  // Schmaler Anthrazit-Dachrand & Kies-Flachdach mit Solarpanelen
  flatRoof(k, -16.6, 11.6, -15.6, 7.6, 18.5, 1.2, trim, '#9b9d9c');
  if (!k.coarse) k.solar(-11, 5, -10, 5, 19.2, 21.2);
  // Stützen unter dem Überhang & schicker Carport rechts
  k.rod([10, 6.2, 0], [10, 6.2, 9.5], 0.8, trim);
  k.box(11, 23, -12, 4, 8.4, 9.4, trim, '#7a7e82', { mat: 'metal' });
  for (const [u, v] of [[22.2, -11], [22.2, 3.2], [11.6, 3.2]]) k.rod([u, v, 0], [u, v, 8.4], 0.7, trim);
  k.car(17, 12, 'v', ['#2c3238', '#ecebe6', '#2a5682'][o.v]);
  // Zierbäume & Liegen am Pool
  k.tree(19, -19, 0.9, o.v);
  k.tree(-20, -19, 0.8, o.v + 2);
  if (!k.coarse) {
    k.box(-1.5, 3.5, 12.5, 14.5, 0.1, 1.2, '#f0ece2', '#f0ece2', { mat: null });
    k.box(-1.5, 3.5, 15.8, 17.8, 0.1, 1.2, '#f0ece2', '#f0ece2', { mat: null });
  }
  k.bush(7, 21.5, 0.8, o.v + 1);
}

/** Wohnen 1, Stil 2: Modernes Stadthaus / Toskanahaus (Neubaugebiet in Deutschland/Polen) mit dunklem Walmdach und Klinkerecke. */
function res1Stadthaus(k, o) {
  const wall = ['#ddd4c2', '#c7cbc9', '#cfc2ab'][o.v];
  const roof = ['#4c545c', '#565c62', '#784b3a'][o.v];
  const brick = ['#8e4d3c', '#6c6f73', '#9d6245'][o.v];
  k.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  k.flat(-6, 1, 7, 25, PAVE, 0.06, { snow: false });
  k.flat(11, 23, -8, 25, '#86898b', 0.06, { snow: false });
  k.box(-25, 25, -25, -23.2, 0, 3.4, HEDGE, HEDGE, { mat: null });
  k.box(-25, -23.2, -23.2, 25, 0, 3.4, HEDGE, HEDGE, { mat: null });
  // Zweigeschossige Stadtvilla (quadratischer Grundriss)
  k.box(-16, 9, -15, 7, 0, 17.5, wall, wall, { top: false });
  k.plinth(-16, 9, -15, 7, '#6b6d70', 1.2);
  // Klinker-Akzentfeld am Eingang
  k.facePanel('s', 7, -6.5, 1.5, 0, 17.5, brick, 0.06, { mat: 'brick', snow: false });
  k.door('s', 7, -2.5, 3.6, 8.6, '#39414a');
  k.box(-6.4, 1.4, 7, 10, 9.2, 10, '#3e444b', '#525860', { mat: 'metal' });
  const win = { seed: o.seed, frame: '#3b4148', lit: 0.26 };
  k.winsAt('s', 7, [-11.5, 5.2], [[2.2, 8.4], [10.6, 15.8]], 4, win);
  k.winsAt('s', 7, [-2.5], [[10.8, 15.8]], 3.6, { ...win, seed: o.seed + 2 });
  const rows = [[2.2, 8.4], [10.6, 15.8]];
  k.wins('e', 9, -15, 7, 3, rows, 3.6, { ...win, seed: o.seed + 4 });
  k.wins('w', -16, -15, 7, 3, rows, 3.6, { ...win, seed: o.seed + 6 });
  k.wins('n', -15, -16, 9, 4, rows, 3.6, { ...win, seed: o.seed + 8 });
  k.hip(-16, 9, -15, 7, 17.5, 7, roof, 1.8);
  // Garage an der rechten Seite + Auto
  k.box(9, 22, -13, 2, 0, 9, wall, '#828588');
  k.facePanel('s', 2, 10.6, 20.4, 0, 7.2, '#474d54', 0.1, { mat: 'metal', snow: false });
  k.car(16, 13, 'v', CAR_COLORS[(o.seed + 2) % CAR_COLORS.length]);
  k.tree(-19, 18, 0.9, o.v + 1);
  k.tree(19, -19, 0.85, o.v);
  k.bush(6, 20.5, 0.75, o.v + 2);
}

/** Wohnen 1, Stil 3: Klinker-Siedlungshaus (Norddeutschland/Polen) mit steilem Dach, Gaube, Zaun und Gartenschuppen. */
function res1Klinker(k, o) {
  const wall = ['#8f5140', '#7c483b', '#9b624b'][o.v];
  const roof = ['#4c545c', '#964a38', '#784b3a'][o.v];
  k.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  k.flat(-4, 1, 6, 25, PATH, 0.06, { snow: false });
  k.fence(-24, 24, -24, 24, 2.8);
  k.box(-16, 10, -13, 6, 0, 14.5, wall, wall, { top: false, mat: 'brick' });
  k.plinth(-16, 10, -13, 6, '#5c5955', 1.4);
  const win = { seed: o.seed, frame: '#f2efe6', cross: true, lit: 0.28 };
  k.winsAt('s', 6, [-11.5, 5.5], [[3.4, 9.2]], 3.6, win);
  k.door('s', 6, -1.5, 3.6, 8.8, '#3f5a4a');
  k.box(-4.6, 1.6, 6, 8.6, 9.4, 10.2, '#4a4e52', '#5f6469', { mat: 'metal' });
  k.winsAt('e', 10, [-7.5, 1], [[3.4, 9.2]], 3.4, { ...win, seed: o.seed + 3 });
  k.winsAt('w', -16, [-7.5, 1], [[3.4, 9.2]], 3.4, { ...win, seed: o.seed + 4 });
  k.winsAt('n', -13, [-11, -3, 5], [[3.4, 9.2]], 3.4, { ...win, seed: o.seed + 5 });
  k.gable('u', -16, 10, -13, 6, 14.5, 13.5, roof, wall);
  // Giebelfenster und Dachgaube vorn
  k.winsAt('e', 10, [-3.5], [[16.5, 21.5]], 3, { ...win, seed: o.seed + 7 });
  k.winsAt('w', -16, [-3.5], [[16.5, 21.5]], 3, { ...win, seed: o.seed + 8 });
  k.box(-8, 2, -1, 5.2, 16, 22.8, '#ece8df', roof);
  k.winsAt('s', 5.2, [-5.2, -0.8], [[17.2, 21.4]], 2.6, { ...win, seed: o.seed + 9 });
  k.box(-12, -9.4, -10.5, -7.8, 16, 29, '#7a4538', '#563228', { mat: 'brick' });
  // Gartenschuppen rechts hinten und Baum
  k.box(13, 22, -20, -11, 0, 7, '#7d5b3e', '#59422e', { mat: 'wood' });
  k.car(17.5, 12, 'v', CAR_COLORS[(o.seed + 3) % CAR_COLORS.length]);
  k.tree(-19, -19, 0.95, o.v);
  k.tree(-18, 18, 0.85, o.v + 2);
  k.bush(8, 19, 0.85, o.v + 1);
}

// =========================================================================
// WOHNEN STUFE 2 (Stile 1 … 3)
// =========================================================================

const SOZ_WALL = ['#e8dfd0', '#dce2da', '#e6ded6'];
const SOZ_BAND = ['#d58448', '#598d72', '#527da8'];

/** Wohnen 2, Stil 1: Sozialbau-Wohnblock / sanierter Plattenbau (4 Geschosse, typisch Polen & Ost-/Westdeutschland). */
function res2Sozialbau(k, o) {
  const wall = SOZ_WALL[o.v];
  const acc = SOZ_BAND[o.v];
  const H = 40;
  k.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  k.flat(-25, 25, 14, 25, '#8a8d8e', 0.04, { snow: false }); // Parkstreifen vorn
  k.flat(-4, 2, 10, 25, PAVE, 0.06, { snow: false });
  // Hauptkörper (4 Geschosse + Sockel)
  k.box(-22, 20, -18, 10, 0, H, wall, wall, { top: false });
  k.wallBand(-22, 20, -18, 10, 0, 4.2, '#8b8a84');
  // Sanierte Wärmedämmung: farbiges Band am Treppenhaus und oben
  k.facePanel('s', 10, -22, 20, H - 4.2, H, acc, 0.05, { snow: false });
  k.facePanel('n', -18, -22, 20, H - 4.2, H, acc, 0.05, { snow: false });
  // Waagrechte Plattenfugen je Geschoss
  for (const h of [12, 21, 30]) k.ledge(-22, 20, -18, 10, h, '#b5b1a8', 0.1, 0.35);
  // Vorspringender Treppenhauskern mit vertikalem Glasstreifen und Betonvordach
  k.box(-5.2, 3.2, 10, 11.4, 0, H + 2.5, tint(wall, 0.06), '#9e9b93', { mat: 'concrete' });
  for (let f = 0; f < 3; f++) k.facePanel('s', 11.4, -3.2, 1.2, 10 + f * 9, 16 + f * 9, '#5e849e', 0.08, { win: 0.45, snow: false, gloss: 'glass' });
  k.door('s', 11.4, -1, 3.4, 7.6, '#434a50');
  k.box(-5.6, 3.6, 11.4, 15, 7.8, 8.8, '#b9b6ae', '#a4a199', { mat: 'concrete' });
  // Fenster und Loggien/Balkone mit farbigen Brüstungen
  const rows = [[5.2, 10], [14.2, 19], [23.2, 28], [32.2, 37]];
  const sideCols = [-17.5, -10.5, 8.5, 15.5];
  k.winsAt('s', 10, sideCols, rows, 4.4, { seed: o.seed, frame: false, lit: 0.28 });
  for (let f = 1; f < 4; f++) {
    const h = 4 + f * 9;
    k.balcony('s', 10, -20.2, -8, h, 2.8, f % 2 ? acc : '#e3dfd6');
    k.balcony('s', 10, 6, 18.2, h, 2.8, f % 2 ? '#e3dfd6' : acc);
  }
  k.wins('n', -18, -21, 19, 5, rows, 4.2, { seed: o.seed + 10, frame: false, lit: 0.24 });
  // Schmale Giebelfenster
  k.winsAt('e', 20, [-9, 1], rows, 3.2, { seed: o.seed + 20, frame: false, lit: 0.2 });
  k.winsAt('w', -22, [-9, 1], rows, 3.2, { seed: o.seed + 30, frame: false, lit: 0.2 });
  flatRoof(k, -22.4, 20.4, -18.4, 10.4, H, 1.4, '#a8a59d', '#878680');
  if (!k.coarse) {
    k.rod([-14, -12, H + 1.4], [-14, -12, H + 8], 0.4, '#5a5f64');
    k.rod([-16, -12, H + 6.5], [-12, -12, H + 6.5], 0.3, '#5a5f64');
  }
  // Geparkte Autos & Bäume im Grünen
  k.car(-15, 19.5, 'u', CAR_COLORS[o.seed % CAR_COLORS.length]);
  k.car(13, 19.5, 'u', CAR_COLORS[(o.seed + 3) % CAR_COLORS.length]);
  k.tree(-20, -21, 0.85, o.v);
  k.tree(21, -20, 0.8, o.v + 1);
}

/** Wohnen 2, Stil 2: Schicke Mehrfamilien-Stadtvilla (3 Geschosse + zurückgesetztes Staffelgeschoss mit Dachterrasse). */
function res2Stadtvilla(k, o) {
  const wall = ['#f3f0e8', '#e8e4da', '#eaecef'][o.v];
  const acc = ['#464e56', '#7b6855', '#4c6272'][o.v];
  const H = 29;
  k.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  k.flat(-22, 22, 11, 25, PAVE, 0.05, { snow: false });
  k.box(-19, 17, -17, 11, 0, H, wall, wall, { top: false });
  k.wallBand(-19, 17, -17, 11, 0, 9.2, shade(wall, 0.08));
  k.plinth(-19, 17, -17, 11, '#757572', 1.2);
  for (const h of [9.6, 19.2]) k.ledge(-19, 17, -17, 11, h, shade(wall, 0.14), 0.3, 0.55);
  // Fenster und elegante Glasbalkone
  const rows = [[2.2, 8.2], [11.6, 17.6], [21.2, 27.2]];
  k.winsAt('s', 11, [-13.5, -5.5, 4.5, 12], rows, 4.2, { seed: o.seed, frame: acc, lit: 0.3, skip: (i, r) => r === 0 && (i === 1 || i === 2) });
  k.storefront('s', 11, -5.5, 4.5, 0.6, 8.2, 3.2, -0.5, o.seed + 1);
  k.box(-6.8, 5.8, 11, 14.5, 8.6, 9.4, acc, '#626870', { mat: 'metal' });
  for (const h of [10.4, 20]) {
    k.balcony('s', 11, -17.5, -9, h, 3, '#9cb6c7');
    k.balcony('s', 11, 8, 16, h, 3, '#9cb6c7');
  }
  k.wins('e', 17, -17, 11, 3, rows, 4.2, { seed: o.seed + 4, frame: acc, lit: 0.28 });
  k.wins('w', -19, -17, 11, 3, rows, 4.2, { seed: o.seed + 6, frame: acc, lit: 0.28 });
  k.wins('n', -17, -19, 17, 4, rows, 4.2, { seed: o.seed + 8, frame: acc, lit: 0.28 });
  // Flachdach + zurückgesetztes Staffelgeschoss (Penthouse) mit Begrünung
  flatRoof(k, -19.4, 17.4, -17.4, 11.4, H, 1.2, tint(wall, 0.08), '#c7c1b3');
  k.box(-14, 12, -13, 5, H, H + 9.5, tint(wall, 0.04), wall, { top: false });
  winBand(k, 's', 5, -12, 10, H + 1.4, H + 8.2, o.seed + 12, { glass: '#3b607c', mullion: acc, step: 4.5 });
  winBand(k, 'e', 12, -11, 3, H + 1.4, H + 8.2, o.seed + 14, { glass: '#3b607c', mullion: acc, step: 4.5 });
  winBand(k, 'w', -14, -11, 3, H + 1.4, H + 8.2, o.seed + 16, { glass: '#3b607c', mullion: acc, step: 4.5 });
  winBand(k, 'n', -13, -12, 10, H + 1.4, H + 8.2, o.seed + 18, { glass: '#3b607c', mullion: acc, step: 5 });
  flatRoof(k, -14.6, 12.6, -13.6, 5.6, H + 9.5, 1.2, acc, '#8e9296');
  for (const [u, v] of [[-15.5, 8.5], [13.5, 8.5], [14, -13.5]]) k.bush(u, v, 0.45, o.v, H + 0.3);
  k.car(15, 19.5, 'u', CAR_COLORS[(o.seed + 1) % CAR_COLORS.length]);
  k.tree(-21, 20, 0.85, o.v + 2);
  k.tree(21, -21, 0.85, o.v);
}

/** Wohnen 2, Stil 3: Gründerzeit-Mietshaus / Kamienica (Leipzig/Berlin/Łódź/Breslau) mit Sandsteinsockel, Erker und Mansarddach. */
function res2Mietshaus(k, o) {
  const wall = ['#e6cfa4', '#d9a48c', '#c7d3bd'][o.v];
  const roof = ['#515861', '#8e4a38', '#46544e'][o.v];
  const H = 31;
  k.flat(-25, 25, -25, 25, PAVE, 0.02, { snow: false });
  k.flat(-25, 25, -25, -14, null, 0.04, { lawn: true }); // kleiner Hinterhofgarten
  k.box(-22, 22, -14, 13, 0, H, wall, wall, { top: false });
  k.wallBand(-22, 22, -14, 13, 0, 9.5, '#c4b8a4'); // Erdgeschoss in Sandstein
  k.ledge(-22, 22, -14, 13, 9.8, '#f0eadc', 0.45, 0.9);
  k.ledge(-22, 22, -14, 13, 20.2, '#f0eadc', 0.3, 0.6);
  k.ledge(-22, 22, -14, 13, H - 0.5, '#f0eadc', 0.8, 1.1);
  // Mittelerker über dem Hauseingang
  k.box(-5.5, 5.5, 13, 15.8, 10, H - 1.2, tint(wall, 0.06), roof);
  k.door('s', 13, 0, 4.4, 8.8, '#4a2e1e');
  const rows = [[12.4, 18.4], [22.4, 28.4]];
  k.winsAt('s', 15.8, [-2.5, 2.5], rows, 3.2, { seed: o.seed + 1, frame: '#f5f1e6', cross: true, lit: 0.34 });
  k.winsAt('s', 13, [-16.5, -10.5, 10.5, 16.5], [[2.8, 8.2], ...rows], 3.4, { seed: o.seed, frame: '#f5f1e6', cross: true, lit: 0.32 });
  k.balcony('s', 13, -19.5, -12.5, 11.2, 2.4, '#2f3438');
  k.balcony('s', 13, 12.5, 19.5, 11.2, 2.4, '#2f3438');
  k.wins('n', -14, -20, 20, 5, [[2.8, 8.2], ...rows], 3.4, { seed: o.seed + 12, frame: '#f5f1e6', cross: true, lit: 0.25 });
  // Seitenwände mit wenigen Treppenhaus-/Giebelfenstern
  k.winsAt('e', 22, [-6, 4], rows, 3.2, { seed: o.seed + 15, frame: '#f5f1e6', lit: 0.2 });
  k.winsAt('w', -22, [-6, 4], rows, 3.2, { seed: o.seed + 18, frame: '#f5f1e6', lit: 0.2 });
  k.hip(-22, 22, -14, 13, H, 10.5, roof, 1.2);
  // Gauben vorn
  for (const u of [-12, 12]) {
    k.box(u - 3, u + 3, 5.5, 11.2, H + 1.5, H + 6.5, '#f0eadc', roof);
    k.winsAt('s', 11.2, [u], [[H + 2.4, H + 5.6]], 2.8, { seed: o.seed + u, cross: true });
  }
  k.box(-17, -14.2, -4, -1.2, H + 3, H + 13, '#8f523e', '#63382a', { mat: 'brick' });
  k.tree(-16, -20, 0.85, o.v);
  k.lamp(-20, 19.5);
  k.lamp(20, 19.5);
}

// =========================================================================
// WOHNEN STUFE 3 (Stile 1 … 3)
// =========================================================================

/** Wohnen 3, Stil 1: Sozialbau-Plattenbau-Hochhaus (7 Geschosse, Punkthochhaus wie in Polen/Deutschland). */
function res3Plattenbau(k, o) {
  const wall = ['#e5ddd0', '#d8dfda', '#dfe0e2'][o.v];
  const acc = ['#c86f42', '#4d8a72', '#4c79a8'][o.v];
  const acc2 = ['#e5b44a', '#96b99c', '#88a9c7'][o.v];
  const FL = 7;
  const FH = 9.2;
  const B0 = 4;
  const H = B0 + FL * FH; // 68.4
  k.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  k.flat(-25, 25, 14, 25, '#7f8285', 0.04, { snow: false });
  k.flat(-5, 3, 10, 25, PAVE, 0.06, { snow: false });
  k.box(-19, 17, -18, 11, 0, H, wall, wall, { top: false });
  k.wallBand(-19, 17, -18, 11, 0, B0, '#7c7b75');
  // Farbiges Sanierungsband an den oberen Geschossen & an der Ecke
  k.facePanel('s', 11, -19, -11, B0, H, acc, 0.04, { snow: false });
  k.facePanel('e', 17, -18, -8, B0, H, acc2, 0.04, { snow: false });
  k.facePanel('n', -18, 9, 17, B0, H, acc, 0.04, { snow: false });
  // Waagrechte Plattenfugen je Geschoss
  for (let f = 1; f < FL; f++) k.ledge(-19, 17, -18, 11, B0 + f * FH, '#9e9b93', 0.1, 0.3);
  const rows = Array.from({ length: FL }, (_, f) => [B0 + f * FH + 2.4, B0 + f * FH + 7.2]);
  // Vorspringendes Treppenhaus mit blauem Glasband
  k.box(-5.5, 2.5, 11, 13, 0, H + 5, '#c7c3b8', '#a3a097', { mat: 'concrete' });
  for (let f = 0; f < FL; f++) k.facePanel('s', 13, -3.5, 0.5, B0 + f * FH + 3.2, B0 + f * FH + 8.2, '#5a7f99', 0.08, { win: 0.4, snow: false, gloss: 'glass' });
  k.door('s', 13, -1.5, 3.6, 7.6, '#3e4449');
  k.box(-6.2, 3.2, 13, 16.5, 8.2, 9.2, '#b9b6ae', '#a3a098', { mat: 'concrete' });
  // Fenster und Loggien auf allen Seiten
  k.winsAt('s', 11, [-15, -9, 7, 13], rows, 4, { seed: o.seed, frame: false, lit: 0.3 });
  for (let f = 1; f < FL; f++) {
    const h = B0 + f * FH + 0.5;
    k.balcony('s', 11, 4.5, 15.5, h, 2.8, f % 2 ? acc : '#e9e5dc');
    if (f % 2 === 0) k.balcony('s', 11, -17.5, -7.5, h, 2.8, '#e9e5dc');
  }
  k.wins('e', 17, -17, 10, 4, rows, 3.8, { seed: o.seed + 7, frame: false, lit: 0.28 });
  k.wins('w', -19, -17, 10, 4, rows, 3.8, { seed: o.seed + 13, frame: false, lit: 0.28 });
  k.wins('n', -18, -18, 16, 4, rows, 4, { seed: o.seed + 19, frame: false, lit: 0.26 });
  // Aufzugs-Maschinenhaus & Antennen auf dem Dach
  flatRoof(k, -19.5, 17.5, -18.5, 11.5, H, 1.5, '#a8a59c', '#82807a');
  k.box(-7, 5, -9, 3, H + 0.3, H + 8.5, '#b8b4aa', '#9b988f', { mat: 'concrete' });
  if (!k.coarse) {
    k.rod([10, -10, H + 1.5], [10, -10, H + 12], 0.45, '#595f64');
    k.rod([7.5, -10, H + 9.5], [12.5, -10, H + 9.5], 0.3, '#595f64');
    k.dish(-13, -11, H + 0.5, 2.2);
  }
  k.car(-14, 19.5, 'u', CAR_COLORS[(o.seed + 1) % CAR_COLORS.length]);
  k.car(12, 19.5, 'u', CAR_COLORS[(o.seed + 4) % CAR_COLORS.length]);
  k.tree(21, -21, 0.85, o.v);
  k.tree(-21, -21, 0.8, o.v + 1);
}

/** Wohnen 3, Stil 2: Moderner Klinker-Wohnturm (6 Geschosse, zeitgenössischer Neubau wie Berlin/Hamburg/Warschau). */
function res3KlinkerTurm(k, o) {
  const brick = ['#964d3c', '#7c4539', '#a66242'][o.v];
  const upper = ['#f0ece2', '#e4e6e8', '#ebe2d3'][o.v];
  const trim = '#373d44';
  const H = 62;
  k.flat(-25, 25, -25, 25, PAVE, 0.02, { snow: false });
  k.flat(-25, 25, 17, 25, null, 0.04, { lawn: true });
  // Zweigeschossiger Klinkersockel + heller Putz darüber + dunkle Fensterrahmen
  k.box(-20, 18, -19, 12, 0, H, upper, upper, { top: false });
  k.wallBand(-20, 18, -19, 12, 0, 22, brick);
  k.plinth(-20, 18, -19, 12, '#5a5855', 1.4);
  k.ledge(-20, 18, -19, 12, 22.2, '#e3dfd5', 0.45, 0.8);
  k.storefront('s', 12, -16, 4, 0.6, 8.6, 3.8, -6, o.seed);
  k.box(-10, -2, 12, 16, 8.8, 9.6, trim, '#525860', { mat: 'metal' });
  const rows = [[12.6, 19.4], [24.6, 31.4], [34.6, 41.4], [44.6, 51.4], [54.2, 60]];
  k.wins('s', 12, -19, 17, 5, rows, 4.2, { seed: o.seed, frame: trim, lit: 0.32 });
  k.wins('e', 18, -18, 11, 4, [[2.6, 9], ...rows], 4, { seed: o.seed + 5, frame: trim, lit: 0.28 });
  k.wins('w', -20, -18, 11, 4, [[2.6, 9], ...rows], 4, { seed: o.seed + 9, frame: trim, lit: 0.28 });
  k.wins('n', -19, -19, 17, 5, [[2.6, 9], ...rows], 4, { seed: o.seed + 13, frame: trim, lit: 0.26 });
  // Eckbalkone mit anthrazitfarbenem Geländer
  for (const h of [23.2, 33.2, 43.2, 53.2]) {
    k.balcony('s', 12, 6, 17.5, h, 3.2, trim);
    k.balcony('e', 18, 1, 11.5, h, 3.2, trim);
  }
  flatRoof(k, -20.5, 18.5, -19.5, 12.5, H, 1.4, trim, '#9b9e9c');
  // Staffelgeschoss-Penthouse mit Dachgarten
  k.box(-14, 11, -14, 5, H, H + 9.5, upper, upper, { top: false });
  winBand(k, 's', 5, -12, 9, H + 1.5, H + 8.2, o.seed + 21, { glass: '#395d79', mullion: trim, step: 4.5 });
  winBand(k, 'e', 11, -12, 3, H + 1.5, H + 8.2, o.seed + 23, { glass: '#395d79', mullion: trim, step: 4.5 });
  winBand(k, 'n', -14, -12, 9, H + 1.5, H + 8.2, o.seed + 25, { glass: '#395d79', mullion: trim, step: 5 });
  winBand(k, 'w', -14, -12, 3, H + 1.5, H + 8.2, o.seed + 27, { glass: '#395d79', mullion: trim, step: 5 });
  flatRoof(k, -14.6, 11.6, -14.6, 5.6, H + 9.5, 1.2, trim, '#7a9e58');
  for (const [u, v] of [[-16, 8.5], [14, 8.5], [14, -14]]) k.bush(u, v, 0.45, o.v, H + 0.3);
  k.tree(-20, 21, 0.85, o.v + 1);
  k.tree(20, 21, 0.8, o.v + 2);
}

/** Wohnen 3, Stil 3: Zeitgenössisches Terrassen-Wohnhaus (Holz, weißer Putz, tiefe Loggien, Gründach). */
function res3Terrasse(k, o) {
  const wall = ['#f2efe7', '#e9e5dc', '#e5e9ec'][o.v];
  const wood = ['#ba8752', '#a17042', '#c49662'][o.v];
  const trim = '#3c434a';
  k.flat(-25, 25, -25, 25, PAVE, 0.02, { snow: false });
  k.flat(-25, 25, 16, 25, null, 0.04, { lawn: true });
  // Unterer Teil (3 Geschosse, breiter)
  const H1 = 34;
  k.box(-21, 19, -19, 13, 0, H1, wall, wall, { top: false });
  k.wallBand(-21, 19, -19, 13, 0, 10, '#63686d');
  k.storefront('s', 13, -10, 8, 0.6, 8.4, 3.6, -1, o.seed);
  for (const h of [11, 22]) k.ledge(-21, 19, -19, 13, h, '#dcd8ce', 0.4, 0.7);
  for (const h of [12.5, 23.5]) {
    winBand(k, 's', 13, -18, 16, h, h + 7.5, o.seed + h, { glass: '#3c617d', mullion: trim, step: 4.5 });
    winBand(k, 'e', 19, -16, 10, h, h + 7.5, o.seed + h + 3, { glass: '#3c617d', mullion: trim, step: 4.5 });
    winBand(k, 'w', -21, -16, 10, h, h + 7.5, o.seed + h + 5, { glass: '#3c617d', mullion: trim, step: 4.5 });
    winBand(k, 'n', -19, -18, 16, h, h + 7.5, o.seed + h + 7, { glass: '#3c617d', mullion: trim, step: 5 });
    k.facePanel('s', 13, -19, -11, h - 0.5, h + 8.2, wood, 0.05, { mat: 'wood', snow: false });
    k.balcony('s', 13, -8, 16, h - 1, 3.2, '#9bb5c4');
  }
  const roofGarden = shade(LAWN2, 0.19);
  flatRoof(k, -21.5, 19.5, -19.5, 13.5, H1, 1.4, wall, roofGarden);
  // Oberer versetzter Teil (3 weitere Geschosse bis H2 = 66)
  const H2 = 66;
  k.box(-17, 15, -17, 4, H1, H2, wall, wall, { top: false });
  for (const h of [44, 55]) k.ledge(-17, 15, -17, 4, h, '#dcd8ce', 0.35, 0.65);
  for (const h of [36, 46.5, 57]) {
    winBand(k, 's', 4, -14.5, 12.5, h, h + 7, o.seed + h, { glass: '#3c617d', mullion: trim, step: 4.5 });
    winBand(k, 'e', 15, -14, 2, h, h + 7, o.seed + h + 2, { glass: '#3c617d', mullion: trim, step: 4.5 });
    winBand(k, 'w', -17, -14, 2, h, h + 7, o.seed + h + 4, { glass: '#3c617d', mullion: trim, step: 4.5 });
    winBand(k, 'n', -17, -14.5, 12.5, h, h + 7, o.seed + h + 6, { glass: '#3c617d', mullion: trim, step: 5 });
    k.facePanel('s', 4, 5, 14, h - 0.4, h + 7.5, wood, 0.05, { mat: 'wood', snow: false });
  }
  k.balcony('s', 4, -15, 3, 45.2, 3, '#9bb5c4');
  k.balcony('s', 4, -15, 3, 55.8, 3, '#9bb5c4');
  flatRoof(k, -17.5, 15.5, -17.5, 4.5, H2, 1.5, trim, roofGarden);
  for (const [u, v] of [[-14, 9], [0, 9], [12, 9]]) k.bush(u, v, 0.55, o.v + (u > 0 ? 1 : 0), H1 + 0.3);
  if (!k.coarse) k.solar(-12, 10, -13, 0, H2 + 0.5, H2 + 2.5);
  k.tree(-20, 20.5, 0.85, o.v);
  k.tree(20, 20.5, 0.8, o.v + 2);
}

// =========================================================================
// GEWERBE STUFE 1 (Stile 1 … 3)
// =========================================================================

/** Gewerbe 1, Stil 1: Zeitgenössischer Nahversorger / Bäckerei- & Spätkauf-Pavillon (wie Żabka/Bäcker/REWE-to-go). */
function com1Pavillon(k, o) {
  const brand = ['#2e8b4e', '#d96b27', '#2b6cb0'][o.v];
  const wall = ['#ecebe6', '#e6e3db', '#e2e5e8'][o.v];
  const dark = '#353a40';
  k.flat(-25, 25, -25, 25, PLAZA, 0.02, { snow: false });
  k.flat(13, 25, -25, 6, ASPH, 0.04, { snow: false });
  for (const v of [-15, -5]) line(k, 13.5, v, 24.5, v, '#f0f0eb', 0.5);
  k.van(19, -18, 'u', '#f1f0ec', brand, false);
  k.car(19, -9.5, 'u', CAR_COLORS[(o.seed + 2) % CAR_COLORS.length]);
  // Pavillonkörper mit weit vorkragendem Flachdach und Leuchtband in Markenfarbe
  k.box(-20, 10, -18, 5, 0, 13.5, wall, wall, { top: false });
  k.plinth(-20, 10, -18, 5, dark, 1);
  k.storefront('s', 5, -18, 8, 0.6, 9.5, 3.6, -5, o.seed);
  k.storefront('e', 10, -15, 3, 0.6, 9.5, 3.6, null, o.seed + 2);
  k.winsAt('n', -18, [-13, -4, 5], [[3.4, 8.6]], 3.2, { seed: o.seed + 5 });
  k.winsAt('w', -20, [-12, -3], [[3.4, 8.6]], 3.2, { seed: o.seed + 6 });
  // Auskragendes modernes Vordach + leuchtender Markenstreifen
  k.box(-22, 12, -19, 10, 11.4, 13.8, dark, '#8a8e92', { mat: 'metal' });
  k.facePanel('s', 10, -21.5, 11.5, 11.9, 13.3, brand, 0.08, { snow: false, ground: true });
  k.facePanel('e', 12, -18.5, 9.5, 11.9, 13.3, shade(brand, 0.12), 0.08, { snow: false, ground: true });
  for (const u of [-19, 9]) k.rod([u, 8.8, 0], [u, 8.8, 11.4], 0.9, dark);
  k.acUnit(-10, -9, 13.8, 2.4);
  k.acUnit(0, -10, 13.8, 2.2);
  // Stehtische / Sitzbank & Fahrradbügel vorn
  umbrella(k, -12, 16.5, brand);
  umbrella(k, 2, 16.5, '#f0ece2');
  k.bush(-21, 20.5, 0.8, o.v);
  k.bush(12, 20.5, 0.8, o.v + 1);
}

/** Gewerbe 1, Stil 2: Modernes 2-geschossiges Büro- & Praxishaus (weiß/anthrazit mit Fensterbändern). */
function com1Praxis(k, o) {
  const wall = ['#f2f1ed', '#e5e7ea', '#ece6da'][o.v];
  const acc = ['#3a6e9e', '#3c7a66', '#b86238'][o.v];
  const dark = '#363c42';
  const H = 22;
  k.flat(-25, 25, -25, 25, PAVE, 0.02, { snow: false });
  k.flat(-25, -14, -25, 25, null, 0.04, { lawn: true });
  k.flat(14, 25, -25, 10, ASPH, 0.04, { snow: false });
  k.car(19.5, -13, 'u', CAR_COLORS[(o.seed + 1) % CAR_COLORS.length]);
  k.car(19.5, -3, 'u', CAR_COLORS[(o.seed + 5) % CAR_COLORS.length]);
  k.box(-16, 12, -17, 7, 0, H, wall, wall, { top: false });
  k.plinth(-16, 12, -17, 7, dark, 1.2);
  // Verglastes Treppenhaus links, zwei Bürogeschosse rechts
  k.facePanel('s', 7, -14, -7.5, 0.8, H - 1.5, '#466a85', 0.1, { win: 1.5, snow: false, gloss: 'glass' });
  k.box(-14.8, -6.7, 7, 10.5, 8.8, 9.6, acc, acc, { mat: 'metal' });
  for (const h of [2.4, 12.6]) {
    winBand(k, 's', 7, -5.5, 10, h, h + 6.8, o.seed + h, { glass: '#3d617c', mullion: dark, step: 3.4 });
    winBand(k, 'e', 12, -14.5, 4.5, h, h + 6.8, o.seed + h + 3, { glass: '#3d617c', mullion: dark, step: 3.8 });
    winBand(k, 'n', -17, -14, 10, h, h + 6.8, o.seed + h + 5, { glass: '#3d617c', mullion: dark, step: 4.5 });
    winBand(k, 'w', -16, -14.5, 4.5, h, h + 6.8, o.seed + h + 7, { glass: '#3d617c', mullion: dark, step: 4.5 });
  }
  k.facePanel('s', 7, -16, 12, 10.4, 11.4, acc, 0.08, { snow: false });
  flatRoof(k, -16.5, 12.5, -17.5, 7.5, H, 1.4, dark, '#8c9094');
  k.acUnit(3, -8, H + 0.3, 2.4);
  if (!k.coarse) k.solar(-12, -1, -12, -2, H + 0.5, H + 2.2);
  k.tree(-20, -18, 0.85, o.v);
  k.tree(-20, 17, 0.8, o.v + 2);
  k.lamp(11, 18);
}

/** Gewerbe 1, Stil 3: Klinker-Bistro / Handwerker-Eckladen mit Holzterrasse und steilem Dach. */
function com1Bistro(k, o) {
  const brick = ['#994f3d', '#844637', '#a96243'][o.v];
  const roof = ['#697378', '#7b8388', '#6a7074'][o.v]; // Kühler Schiefer über dem Gewerbe
  const umb = ['#945b50', '#5a7765', '#9a814c'][o.v];
  k.flat(-25, 25, -25, 25, PLAZA, 0.02, { snow: false });
  k.flat(-20, 14, 5, 22, '#a87d52', 0.05, { mat: 'wood', snow: false }); // Holzterrasse
  k.box(-19, 13, -19, 5, 0, 14.5, brick, brick, { top: false, mat: 'brick' });
  k.plinth(-19, 13, -19, 5, '#4c4946', 1.2);
  k.storefront('s', 5, -17, 11, 1, 10.2, 3.6, -3, o.seed);
  k.storefront('e', 13, -16, 2, 1, 10.2, 3.6, null, o.seed + 3);
  k.winsAt('n', -19, [-13, -3, 7], [[3.6, 9.4]], 3.4, { seed: o.seed + 5, frame: '#3b3f44' });
  k.winsAt('w', -19, [-12, -3], [[3.6, 9.4]], 3.4, { seed: o.seed + 7, frame: '#3b3f44' });
  // Schwarze Stahltafel über dem Eingang
  k.facePanel('s', 5, -16, 10, 11, 13.6, '#2b2f34', 0.1, { snow: false });
  k.facePanel('s', 5, -12, 4, 11.8, 12.8, '#e8cfa0', 0.15, { snow: false });
  k.gable('u', -19, 13, -19, 5, 14.5, 9, roof, brick);
  for (const u of [-12, 0, 10]) umbrella(k, u, 14.5, umb);
  k.tree(20, -18, 0.85, o.v);
  k.bush(20, 16, 0.85, o.v + 1);
  k.lamp(-21, 19);
}

// =========================================================================
// GEWERBE STUFE 2 (Stile 1 … 3)
// =========================================================================

/** Gewerbe 2, Stil 1: Zeitgenössisches Naturstein-&-Glas-Bürohaus (4 Geschosse, Rasterfassade wie in Berlin/Warschau/München). */
function com2Buero(k, o) {
  const stone = ['#e2dacb', '#d4d6d8', '#ddd2be'][o.v];
  const glass = ['#3c5f7a', '#355f62', '#4d5d6e'][o.v];
  const H = 44;
  k.flat(-25, 25, -25, 25, PLAZA, 0.02, { snow: false });
  for (let s = -20; s <= 20; s += 10) line(k, s, -25, s, 25, shade(PLAZA, 0.07), 0.4, 0.04);
  k.box(-20, 18, -19, 12, 0, H, stone, stone, { top: false });
  k.plinth(-20, 18, -19, 12, '#6f7173', 1);
  // Hohe verglaste Lobby im Erdgeschoss
  k.storefront('s', 12, -18, 16, 0.4, 10.5, 4.2, -1, o.seed);
  k.storefront('e', 18, -17, 10, 0.4, 10.5, 4.2, null, o.seed + 3);
  k.storefront('n', -19, -18, 16, 0.4, 10.5, 4.2, null, o.seed + 5);
  k.storefront('w', -20, -17, 10, 0.4, 10.5, 4.2, null, o.seed + 7);
  k.box(-7.5, 5.5, 12, 16.5, 9.6, 10.5, '#3a4046', '#5c636a', { mat: 'metal' });
  // Drei Bürogeschosse mit durchgehenden Glasbändern und Naturstein-Lisenen
  for (let f = 0; f < 3; f++) {
    const h0 = 13.5 + f * 9.8;
    const h1 = h0 + 6.4;
    winBand(k, 's', 12, -18.5, 16.5, h0, h1, o.seed + f * 13, { glass, mullion: stone, step: 4.4 });
    winBand(k, 'e', 18, -17.5, 10.5, h0, h1, o.seed + f * 13 + 3, { glass, mullion: stone, step: 4.4 });
    winBand(k, 'n', -19, -18.5, 16.5, h0, h1, o.seed + f * 13 + 5, { glass, mullion: stone, step: 4.8 });
    winBand(k, 'w', -20, -17.5, 10.5, h0, h1, o.seed + f * 13 + 7, { glass, mullion: stone, step: 4.8 });
    k.ledge(-20, 18, -19, 12, h0 - 1.2, shade(stone, 0.12), 0.25, 0.5);
  }
  flatRoof(k, -20.5, 18.5, -19.5, 12.5, H, 1.6, tint(stone, 0.1), '#8e9296');
  k.box(-12, 4, -13, -3, H + 0.3, H + 5.2, '#b9bec2', '#9ea4a8', { mat: 'metal' });
  k.acUnit(9, -10, H + 0.3, 2.8);
  k.tree(-21, 20, 0.8, o.v);
  k.tree(21, -21, 0.8, o.v + 1);
  k.lamp(19, 19);
}

/** Gewerbe 2, Stil 2: Modernes Boutique-Stadthotel (4 Geschosse, vertikale Lamellen, Vorfahrt und Leuchtschrift). */
function com2Hotel(k, o) {
  const wall = ['#ece8df', '#d7dde2', '#e4d8c8'][o.v];
  const fin = ['#5a4636', '#3d4c5c', '#6e493a'][o.v];
  const signCol = ['#d69c2e', '#3278b8', '#c94338'][o.v];
  const H = 46;
  k.flat(-25, 25, -25, 25, PLAZA, 0.02, { snow: false });
  k.flat(-22, 22, 13, 23, ASPH, 0.04, { snow: false }); // Hotel-Vorfahrt
  k.box(-20, 18, -19, 10, 0, H, wall, wall, { top: false });
  k.wallBand(-20, 18, -19, 10, 0, 10.5, '#3b4046');
  k.storefront('s', 10, -17, 15, 0.6, 9.2, 4, -1, o.seed);
  k.storefront('e', 18, -15, 8, 0.6, 9.2, 4, null, o.seed + 4);
  // Weites Hotel-Vordach über der Vorfahrt
  k.box(-9.5, 7.5, 10, 17, 8.8, 10, fin, '#7d8185', { mat: 'metal' });
  for (const u of [-8.5, 6.5]) k.rod([u, 16, 0], [u, 16, 8.8], 0.8, '#d4d0c7');
  // Hotelzimmer-Fenster (4 Obergeschosse) + vertikale Fassaden-Finnen
  const rows = [[13.2, 18.8], [21.6, 27.2], [30, 35.6], [38.4, 44]];
  k.wins('s', 10, -19, 17, 6, rows, 3.4, { seed: o.seed, frame: fin, lit: 0.38 });
  k.wins('e', 18, -18, 9, 4, rows, 3.4, { seed: o.seed + 5, frame: fin, lit: 0.34 });
  k.wins('n', -19, -19, 17, 6, rows, 3.4, { seed: o.seed + 9, frame: fin, lit: 0.28 });
  k.wins('w', -20, -18, 9, 4, rows, 3.4, { seed: o.seed + 13, frame: fin, lit: 0.28 });
  if (!k.coarse) {
    for (const u of [-13, -1, 11]) k.facePanel('s', 10, u - 0.35, u + 0.35, 11, H, fin, 0.25, { snow: false });
  }
  flatRoof(k, -20.5, 18.5, -19.5, 10.5, H, 1.5, fin, '#8c9094');
  // Beleuchtetes Hotelschild auf der Dachkante
  k.box(-10, 8, 7.5, 9.2, H + 1.5, H + 6, signCol, signCol, { mat: null, snow: false, ground: true });
  k.facePanel('s', 9.2, -8, 6, H + 2.8, H + 4.8, '#fbf7ec', 0.08, { snow: false, ground: true });
  k.car(10, 18.5, 'u', '#272c32'); // Taxi/Limousine vor dem Hotel
  k.tree(-21, -21, 0.85, o.v + 1);
  k.bush(-18, 19.5, 0.75, o.v);
}

/** Gewerbe 2, Stil 3: Modernes Klinker-Loft / Kaufhaus (3 hohe Geschosse, Backstein + schwarzer Stahl wie in Warschau/Hamburg). */
function com2Loft(k, o) {
  const brick = ['#9a4c3b', '#864234', '#75463b'][o.v];
  const steel = '#2e3338';
  const H = 39;
  k.flat(-25, 25, -25, 25, PLAZA, 0.02, { snow: false });
  k.box(-21, 19, -19, 12, 0, H, brick, brick, { top: false, mat: 'brick' });
  k.plinth(-21, 19, -19, 12, steel, 1.4);
  k.storefront('s', 12, -19, 17, 0.8, 11.2, 4.4, -1, o.seed);
  k.storefront('e', 19, -17, 10, 0.8, 11.2, 4.4, null, o.seed + 2);
  // Große Loft-Sprossenfenster in 2 hohen Obergeschossen
  const rows = [[14.5, 24], [26.8, 36.2]];
  k.wins('s', 12, -20, 18, 5, rows, 5, { seed: o.seed + 4, frame: steel, cross: true, lit: 0.34 });
  k.wins('e', 19, -18, 11, 4, rows, 4.8, { seed: o.seed + 8, frame: steel, cross: true, lit: 0.3 });
  k.wins('n', -19, -20, 18, 5, [[2, 10], ...rows], 4.8, { seed: o.seed + 12, frame: steel, cross: true, lit: 0.25 });
  k.wins('w', -21, -18, 11, 4, [[2, 10], ...rows], 4.8, { seed: o.seed + 16, frame: steel, cross: true, lit: 0.25 });
  for (const h of [12.4, 25.4]) k.ledge(-21, 19, -19, 12, h, steel, 0.35, 0.7);
  // Begrüntes Dach mit Oberlicht
  flatRoof(k, -21.5, 19.5, -19.5, 12.5, H, 1.8, steel, '#789c56');
  k.box(-10, 8, -11, 2, H + 0.3, H + 4.2, '#4a6c82', '#7ba4bc', { mat: null, gloss: 'glass' });
  k.lamp(-21, 19);
  k.lamp(19, 19);
  k.tree(21.5, -21, 0.8, o.v);
}

// =========================================================================
// GEWERBE STUFE 3 (Stile 1 … 3)
// =========================================================================

/** Gewerbe 3, Stil 1: Gestuftes Terrassen-Hochhaus (Warsaw Unit / Frankfurter Stil) mit grünen Sky-Terrassen und Teamkrone. */
function com3Gestuft(k, o) {
  const gl = ['#4e7b9e', '#478284', '#58718a'][o.v];
  const frame = '#d8dde2';
  const ground = '#d6d1c6';
  k.flat(-25, 25, -25, 25, ground, 0.02, { snow: false });
  // Sockel
  k.box(-21, 19, -20, 13, 0, 10, '#cfd4d8', '#89a36c');
  k.storefront('s', 13, -19, 17, 0.6, 8.6, 4.2, -1, o.seed);
  k.storefront('e', 19, -18, 11, 0.6, 8.6, 4.2, null, o.seed + 2);
  k.storefront('n', -20, -19, 17, 0.6, 8.6, 4.2, null, o.seed + 4);
  k.storefront('w', -21, -18, 11, 0.6, 8.6, 4.2, null, o.seed + 6);
  // Untere Stufe (bis 56)
  glassTower(k, -17, 15, -16, 10, 10, 56, gl, o.seed, { fl: 7.6, mullion: frame, band: frame, step: 3.6 });
  // Mittlere Stufe versetzt (bis 86) + Dachgrün auf der Terrasse
  k.flat(-16, 14, 1, 9, '#739a54', 56.15);
  for (const u of [-12, 0, 10]) k.bush(u, 5.5, 0.5, o.v, 56.1);
  glassTower(k, -16, 13, -16, 1, 56, 86, gl, o.seed + 17, { fl: 7.5, mullion: frame, band: frame, step: 3.6 });
  // Oberste Stufe (bis 108) + Krone in Teamfarbe
  glassTower(k, -14, 7, -15, -2, 86, 108, tint(gl, 0.08), o.seed + 31, { fl: 7.2, mullion: frame, band: frame, step: 3.5 });
  k.box(-14.3, 7.3, -15.3, -1.7, 108, 112.5, '#d4d9de', '#a9afb5');
  k.team = true;
  k.wallBand(-14.3, 7.3, -15.3, -1.7, 109.5, 111.5, '#888888');
  k.team = false;
  k.rod([-3.5, -8.5, 112.5], [-3.5, -8.5, 126], 1.0, '#62686e');
  k.ball(-3.5, -8.5, 126, 1.2, '#ff4a3a', 1.2, 6, 3);
  k.box(-7, 5, 13, 18, 7.6, 8.5, '#d6dbe0', '#d6dbe0', { mat: 'metal' });
  for (const u of [-18, -14]) k.flagpole(u, 21.5, 0, 14, '#888888', true);
  k.tree(19, 20.5, 0.85, o.v);
}

/** Gewerbe 3, Stil 2: Schlanker Anthrazit-Glas-&-Stahl-Turm (dunkle moderne Fassade mit Stahlrippen und Vorplatz). */
function com3Anthrazit(k, o) {
  const gl = ['#2e4354', '#2c4647', '#3f3d47'][o.v];
  const steel = '#272c32';
  const H = 104;
  k.flat(-25, 25, -25, 25, '#cbc8bf', 0.02, { snow: false });
  // Sockel mit schwarzem Stahlrahmen
  k.box(-20, 18, -19, 12, 0, 10, steel, '#6e7378', { mat: 'metal' });
  k.storefront('s', 12, -18, 16, 0.6, 8.8, 4.4, -1, o.seed);
  k.storefront('e', 18, -17, 10, 0.6, 8.8, 4.4, null, o.seed + 3);
  k.storefront('n', -19, -18, 16, 0.6, 8.8, 4.4, null, o.seed + 5);
  k.storefront('w', -20, -17, 10, 0.6, 8.8, 4.4, null, o.seed + 7);
  glassTower(k, -14.5, 12.5, -14.5, 9.5, 10, H, gl, o.seed + 5, { fl: 7.2, mullion: steel, band: '#535b63', step: 3.2 });
  // Markante äußere Eckpfeiler in Anthrazit
  for (const [u, v] of [[-14.5, 9.5], [12.5, 9.5], [-14.5, -14.5], [12.5, -14.5]]) {
    k.box(u - 0.9, u + 0.9, v - 0.9, v + 0.9, 10, H + 4, steel, steel, { mat: 'metal' });
  }
  // Schräg abgeschnittene Glaskrone & Band in Teamfarbe
  k.box(-14.5, 12.5, -14.5, 9.5, H, H + 4, steel, '#767c82', { mat: 'metal' });
  k.team = true;
  k.wallBand(-14.6, 12.6, -14.6, 9.6, H + 1.2, H + 3, '#888888');
  k.team = false;
  // Schräger Aufbau oben (sauber eben geneigtes Glasdach nach +v)
  k.poly([[-13, -13, H + 4], [11, -13, H + 4], [11, 8, H + 14], [-13, 8, H + 14]], gl, { gloss: 'glass', mat: null, n: [0, -10, 21] });
  k.poly([[-13, -13, H + 4], [-13, 8, H + 4], [-13, 8, H + 14]], steel, { mat: 'metal', n: [-1, 0, 0] });
  k.poly([[11, -13, H + 4], [11, 8, H + 14], [11, 8, H + 4]], steel, { mat: 'metal', n: [1, 0, 0] });
  k.poly([[-13, 8, H + 4], [11, 8, H + 4], [11, 8, H + 14], [-13, 8, H + 14]], tint(gl, 0.2), { gloss: 'glass', mat: null, n: [0, 1, 0] });
  // Vorplatz-Vordach & Brunnen/Skulptur
  k.box(-7, 5, 12, 17, 7.6, 8.4, steel, '#5a6066', { mat: 'metal' });
  k.fountain(17, 19, 3.6);
  k.tree(-20, 20.5, 0.85, o.v + 2);
}

/** Gewerbe 3, Stil 3: Klassisch-moderner Naturstein-Finanzturm (helle Steinpfeiler + tiefblaues Glas + Doppelantenne). */
function com3Naturstein(k, o) {
  const stone = ['#e1d7c4', '#d6d4cc', '#d7c8b2'][o.v];
  const gl = ['#3a5e7d', '#3a686e', '#4c5e72'][o.v];
  const H = 94;
  k.flat(-25, 25, -25, 25, '#d5cec0', 0.02, { snow: false });
  // Kolonnaden-Sockel
  k.box(-20, 18, -19, 13, 0, 11, stone, '#aba89e');
  k.storefront('s', 13, -17, 15, 0.6, 9.4, 4.4, -1, o.seed);
  k.storefront('e', 18, -16, 10, 0.6, 9.4, 4.4, null, o.seed + 2);
  k.storefront('n', -19, -17, 15, 0.6, 9.4, 4.4, null, o.seed + 4);
  k.storefront('w', -20, -16, 10, 0.6, 9.4, 4.4, null, o.seed + 6);
  // Turmschaft aus Glas mit markanten Naturstein-Lisenen
  glassTower(k, -15, 13, -15, 9, 11, H, gl, o.seed + 9, { fl: 7.5, mullion: stone, band: stone, step: 4.6 });
  if (!k.coarse) {
    for (const u of [-15, -5.7, 3.7, 13]) {
      k.box(u - 0.8, u + 0.8, 8.8, 9.8, 11, H + 1, stone, stone);
      k.box(u - 0.8, u + 0.8, -15.8, -14.8, 11, H + 1, stone, stone);
    }
    for (const v of [-15, -7, 1, 9]) {
      k.box(12.8, 13.8, v - 0.8, v + 0.8, 11, H + 1, stone, stone);
      k.box(-15.8, -14.8, v - 0.8, v + 0.8, 11, H + 1, stone, stone);
    }
  }
  // Zurückgesetzte Krone in Naturstein & Teamfarbe + Doppelmast
  k.box(-12, 10, -12, 6, H, H + 9, stone, '#9da1a4');
  k.team = true;
  k.wallBand(-12.2, 10.2, -12.2, 6.2, H + 6.5, H + 8.2, '#888888');
  k.team = false;
  k.rod([-6, -3, H + 9], [-6, -3, H + 22], 0.9, '#5e6368');
  k.rod([4, -3, H + 9], [4, -3, H + 22], 0.9, '#5e6368');
  for (const u of [-18, -14]) k.flagpole(u, 21, 0, 15, '#888888', true);
  k.tree(19, 20.5, 0.85, o.v);
  k.tree(21.5, -21, 0.8, o.v + 1);
}

// ---------- Zuordnung (Stil 1 … 3; Stil 0 bleibt das Original in town3d.js) ----------

const TOWN_STYLES = {
  res: [
    [res1Villa, res1Stadthaus, res1Klinker],
    [res2Sozialbau, res2Stadtvilla, res2Mietshaus],
    [res3Plattenbau, res3KlinkerTurm, res3Terrasse],
  ],
  com: [
    [com1Pavillon, com1Praxis, com1Bistro],
    [com2Buero, com2Hotel, com2Loft],
    [com3Gestuft, com3Anthrazit, com3Naturstein],
  ],
};

/** Bau-Funktion für 1 × 1-Stil >= 1, oder null (dann nutzt town3d.js sein Original). */
export function townStyleBuilder(ck, level, style) {
  if (!style || style <= 0) return null;
  const list = TOWN_STYLES[ck]?.[level - 1];
  return list ? list[(style - 1) % list.length] : null;
}
