// Großstadt-Gebäude der Kartenstadt in 3D (Paket „Office City“): Wolkenkratzer und Bürogebäude für feste Karten und den Karteneditor
// (Gruppen „Wolkenkratzer“ und „Bürogebäude“ in game/mapdata.js CITY_HOUSE_STYLES, Feld sky). Aus dem Baukasten (kit3d.js) mit
// denselben Glasfassaden, Fensterbändern und Materialfotos wie die Bürotürme der Spielerstadt (townplots3d.js): Fenster tragen den
// Leuchtwert (am Tag einzelne warm, nachts mehr, NIGHT_MORE), Foyers und Kronen leuchten nachts (GLOW_NIGHT), Flugwarnlichter rot.
//   Wolkenkratzer: Glas-Wolkenkratzer (2×2, gestuft, Stahlkrone, Antenne), Art-déco-Hochhaus (2×2, Naturstein, Hochzeitstorte, Spitze),
//                  Prisma-Turm (2×2, achteckig, Leuchtkrone), Nadelturm (1×1, schlank, Antenne)
//   Bürogebäude:   Büroriegel (2×1, Fensterbänder, Sonnenschutz), Kontorhaus (2×1, Klinker mit Pfeilern, Staffelgeschoss),
//                  Büro-Campus (2×2, U-Form um einen Hof, Parkplatz), Bürowürfel (1×1), Parkhaus (2×1, offene Decks mit Autos)
// Örtliche Koordinaten ab der Mitte des Grundstücks im Nennmaß bw × bh (u = Welt-x entlang der langen Seite, v = Welt-y, h = Höhe);
// maptown3d.js streckt auf das Maß des Hauses und dreht hochkant stehende 2×1-Bauten. Varianten v (0–2): Glasfarbe, Steinton.
import { Kit3D, NIGHT_MORE, GLOW_NIGHT } from './kit3d.js';
import { CAR_COLORS, DECK, shade, tint, rnd } from '../render/isokit.js';
import { mix } from '../render/color.js';
import { frame, flatRoof, winBand, glassBox, line, parkingRow } from './townplots3d.js';

const TAU = Math.PI * 2;
const GLASS3 = ['#46759c', '#3c7a7c', '#536880']; // Glas je Variante (wie Bürotürme der Spielerstadt)
const STONE3 = ['#d8cdb4', '#cfc6b8', '#ddd3c0']; // Naturstein (Art déco) je Variante
const PLAZA_C = '#d3cdc0'; // Vorplatz
const RED = '#ff4a3a'; // Flugwarnlicht

// ---------- Bauteile ----------

/** Rotes Flugwarnlicht (nachts leuchtend) auf Höhe h. */
function beacon(k, u, v, h, s = 0.9) {
  k.box(u - s, u + s, v - s, v + s, h, h + 2 * s, RED, RED, { mat: null, win: GLOW_NIGHT, snow: false, gloss: 'matte' });
}

/** Vorplatz mit Plattenfugen von -E bis E (Quadrat) bzw. Rechteck. */
function plaza(k, u0, u1, v0, v1, col = PLAZA_C, step = 16) {
  k.flat(u0, u1, v0, v1, col, 0.02, { snow: false });
  for (let p = u0 + step; p < u1 - 1; p += step) line(k, p, v0, p, v1, shade(col, 0.07), 0.5, 0.04);
  for (let p = v0 + step; p < v1 - 1; p += step) line(k, u0, p, u1, p, shade(col, 0.07), 0.5, 0.04);
}

/** Viereck einer Wand zwischen den Grundrisspunkten (x0, y0) → (x1, y1) (Außenseite rechts der Richtung bei Umlauf gegen den Uhrzeiger), t0 … t1 entlang, off davor. */
function seg(k, x0, y0, x1, y1, t0, t1, h0, h1, col, off, o = {}) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1;
  const nx = dy / L;
  const ny = -dx / L;
  const P = (t, h) => [x0 + dx * t + nx * off, y0 + dy * t + ny * off, h];
  k.poly([P(t0, h0), P(t1, h0), P(t1, h1), P(t0, h1)], col, { mat: null, snow: false, ...o, n: [nx, ny, 0] });
}

/** Ecken eines regelmäßigen n-Ecks (Umlauf gegen den Uhrzeiger), Halbmesser R, erste Ecke im Winkel rot. */
const ngon = (u, v, R, n, rot) => Array.from({ length: n }, (_, i) => [u + R * Math.cos(rot + (i / n) * TAU), v + R * Math.sin(rot + (i / n) * TAU)]);

/**
 * Glasprisma über dem Grundriss pts (n-Eck) von h0 bis h1: Glas mit Verlauf (unten dunkler, oben Himmel), Geschossbänder, Pfosten,
 * Fenster je Geschoss und Feld mit Leuchtwert (wie glassBox in townplots3d.js), Dach als Fläche.
 */
function glassPrism(k, pts, h0, h1, gl, seed, { fl = 7.4, step = 4, band = '#dce4ea', mullion = '#c8d2da', roof = '#8f969c' } = {}) {
  const top = tint(gl, 0.42);
  const bot = shade(gl, 0.2);
  const hm = h0 + (h1 - h0) * 0.45;
  const colAt = (h) => (h >= hm ? mix(gl, top, (h - hm) / (h1 - hm)) : mix(bot, gl, (h - h0) / (hm - h0)));
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % n];
    const S = (t0, t1, z0, z1, col, off, o = {}) => seg(k, x0, y0, x1, y1, t0, t1, z0, z1, col, off, o);
    // Grundfläche seidenmatt: schräge Seiten stehen sonst im streifenden Licht ganz weiß (Fresnel), beleuchtete Fenster bleiben Glas
    S(0, 1, h0, hm, [bot, bot, gl, gl], 0, { gloss: 'paint' });
    S(0, 1, hm, h1, [gl, gl, top, top], 0, { gloss: 'paint' });
    const cols = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let h = h0, r = 0; h < h1 - 2; h += fl, r++) {
      for (let c = 0; c < cols; c++) {
        const win = rnd(seed + r * 37 + c * 7 + i * 13) / 0.14;
        if (win > NIGHT_MORE) continue;
        const z0 = h + 0.6;
        const z1 = Math.min(h1, h + fl - 0.6);
        S(c / cols, (c + 1) / cols, z0, z1, [colAt(z0), colAt(z0), colAt(z1), colAt(z1)], 0.04, { win, gloss: 'paint' });
      }
    }
    if (!k.coarse) for (let c = 1; c < cols; c++) S(c / cols - 0.006, c / cols + 0.006, h0, h1, mullion, 0.07);
    for (let h = h0 + fl; h < h1 - 1; h += fl) S(0, 1, h - 0.36, h + 0.36, band, 0.09);
  }
  k.poly(pts.map(([x, y]) => [x, y, h1]), roof, { n: [0, 0, 1] });
}

/** Steinschaft mit Lochfenstern (Materialfoto der Wand, Fenster mit Rahmen und Leuchtwert wie Altbauten): Quader und Fensterreihen auf allen vier Seiten. */
function stoneShaft(k, u0, u1, v0, v1, h0, h1, wall, seed, { bay = 6, fl = 7, ww = 3.2, lit = 0.22, pier = true } = {}) {
  k.box(u0, u1, v0, v1, h0, h1, wall, shade(wall, 0.08));
  const rows = [];
  for (let h = h0 + 1.6; h + fl - 1.6 <= h1 - 0.5; h += fl) rows.push([h, h + fl - 2.4]);
  for (const [face, plane, a0, a1] of [['s', v1, u0, u1], ['n', v0, u0, u1], ['e', u1, v0, v1], ['w', u0, v0, v1]]) {
    const n = Math.max(1, Math.round((a1 - a0) / bay));
    k.wins(face, plane, a0 + 1, a1 - 1, n, rows, ww, { seed: seed + plane * 3, lit, frame: '#bcb3a0', glass: '#2f3d48' });
    if (pier && !k.coarse) {
      // senkrechte Pfeiler zwischen den Fensterachsen (Art déco, Kontorhaus)
      const step = (a1 - a0 - 2) / n;
      for (let i = 0; i <= n; i++) {
        const a = a0 + 1 + step * i;
        k.facePanel(face, plane, a - 0.55, a + 0.55, h0, h1, tint(wall, 0.08), 0.35, { mat: null });
      }
    }
  }
}

/** Foyer: Glasband (nachts hell) rings um einen Sockel von u0 … u1 × v0 … v1, Höhe h; Vordach auf der Südseite. */
function lobby(k, u0, u1, v0, v1, h, seed, canopy = '#3a4046') {
  k.storefront('s', v1, u0 + 2, u1 - 2, 0.6, h - 1, 5, (u0 + u1) / 2, seed);
  k.storefront('n', v0, u0 + 2, u1 - 2, 0.6, h - 1, 5, null, seed + 3);
  k.storefront('e', u1, v0 + 2, v1 - 2, 0.6, h - 1, 5, null, seed + 5);
  k.storefront('w', u0, v0 + 2, v1 - 2, 0.6, h - 1, 5, null, seed + 7);
  const m = (u0 + u1) / 2;
  k.box(m - 9, m + 9, v1, v1 + 5, h - 0.4, h + 0.6, canopy, canopy, { mat: 'metal' });
}

/** Dachtechnik: Lüfter und ein Technikkasten auf Höhe h im Feld u0 … u1 × v0 … v1. */
function rooftop(k, u0, u1, v0, v1, h, seed) {
  if (k.coarse) return;
  const n = 3;
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / n;
    const v = v0 + (v1 - v0) * (0.25 + 0.5 * rnd(seed + i * 7));
    k.acUnit(u, v, h, 2.2);
  }
}

// ---------- Wolkenkratzer ----------

/** Glas-Wolkenkratzer (2×2): Ladensockel mit Gründach, Turm in drei Stufen, offene Stahlkrone mit Teamband, Antenne mit Warnlicht. */
function skyGlas(k, o) {
  const gl = GLASS3[o.v];
  const E = 60;
  plaza(k, -E, E, -E, E);
  // Sockel mit Läden und Gründach
  k.box(-50, 50, -50, 32, 0, 14, '#cfd3d6', '#7b9c5c');
  lobby(k, -50, 50, -50, 32, 13, o.seed);
  // Turm: drei Stufen
  glassBox(k, -34, 34, -42, 22, 14, 128, gl, o.seed + 11, { fl: 7.4, mullion: '#c8d2da', band: '#dce4ea', step: 4 });
  glassBox(k, -27, 27, -36, 16, 128, 170, tint(gl, 0.05), o.seed + 23, { fl: 7.4, mullion: '#c8d2da', band: '#dce4ea', step: 4 });
  glassBox(k, -19, 19, -29, 9, 170, 196, tint(gl, 0.1), o.seed + 37, { fl: 7.4, mullion: '#c8d2da', band: '#dce4ea', step: 4 });
  // Terrassen mit Bäumchen auf den Rücksprüngen
  for (const u of [-30, 30]) k.bush(u, 18, 0.7, o.v, 128.2);
  for (const u of [-23, 23]) k.bush(u, 12, 0.6, o.v, 170.2);
  // Krone: Technikgeschoss, Teamband, offene Stahllamellen
  k.box(-18, 18, -28, 8, 196, 202, '#c8cdd2', '#9ea4aa');
  k.team = true;
  k.wallBand(-18.2, 18.2, -28.2, 8.2, 198.5, 200.8, '#888888');
  k.team = false;
  if (!k.coarse) {
    for (let a = -18; a <= 18; a += 4) {
      k.rod([a, -28, 202], [a, -28, 210], 0.6, '#9aa2aa');
      k.rod([a, 8, 202], [a, 8, 210], 0.6, '#9aa2aa');
    }
    for (let b = -24; b <= 4; b += 4) {
      k.rod([-18, b, 202], [-18, b, 210], 0.6, '#9aa2aa');
      k.rod([18, b, 202], [18, b, 210], 0.6, '#9aa2aa');
    }
  }
  k.rod([0, -10, 202], [0, -10, 236], 1.3, '#5a6066');
  beacon(k, 0, -10, 236, 1);
  for (const [u, v] of [[-17, -27], [17, -27], [-17, 7], [17, 7]]) beacon(k, u, v, 210, 0.6);
  // Vorplatz: Brunnen, Fahnen, Bäume
  k.fountain(-38, 46, 6);
  for (const u of [24, 32, 40]) k.flagpole(u, 52, 0, 18, '#888888', true);
  for (const [u, v] of [[-54, -54], [54, -54], [54, 54], [-54, 54]]) k.tree(u, v, 0.95, o.v);
}

/** Art-déco-Hochhaus (2×2): Naturstein mit Pfeilern, Rücksprünge wie eine Hochzeitstorte, leuchtende Krone, Kupferkappen, Spitze. */
function skyDeco(k, o) {
  const stone = STONE3[o.v];
  const copper = '#6f9a86';
  const E = 60;
  plaza(k, -E, E, -E, E, '#d6cfbf');
  // Sockel (3 Geschosse) mit Läden
  stoneShaft(k, -50, 50, -50, 40, 0, 26, shade(stone, 0.06), o.seed, { bay: 7, fl: 8.5, ww: 3.6 });
  lobby(k, -50, 50, -50, 40, 8, o.seed + 1, '#3d3326');
  k.ledge(-50, 50, -50, 40, 26, copper, 0.6, 1);
  // Schaft und Stufen
  stoneShaft(k, -34, 34, -38, 28, 26, 138, stone, o.seed + 11);
  k.ledge(-34, 34, -38, 28, 138, copper, 0.6, 1.2);
  stoneShaft(k, -26, 26, -31, 21, 138, 166, stone, o.seed + 23);
  k.ledge(-26, 26, -31, 21, 166, copper, 0.6, 1.2);
  stoneShaft(k, -18, 18, -24, 14, 166, 186, tint(stone, 0.04), o.seed + 31, { bay: 5 });
  k.ledge(-18, 18, -24, 14, 186, copper, 0.6, 1.2);
  // Laterne: Kupferkrone mit Lichtbändern, Spitze
  k.box(-11, 11, -16, 6, 186, 200, copper, copper, { mat: 'metal' });
  for (const [face, plane, a0, a1] of [['s', 6, -11, 11], ['n', -16, -11, 11], ['e', 11, -16, 6], ['w', -11, -16, 6]]) {
    for (const h of [189, 193.5, 198]) k.facePanel(face, plane, a0 + 0.5, a1 - 0.5, h - 0.8, h + 0.8, '#f4e2a6', 0.12, { mat: null, win: GLOW_NIGHT, snow: false });
  }
  k.frustum(0, -5, 8, 3, 200, 210, copper, { n: 8, mat: 'metal' });
  k.frustum(0, -5, 3, 0, 210, 240, '#c9ccc8', { n: 8, mat: 'metal' });
  beacon(k, 0, -5, 240, 0.7);
  // Vorplatz
  for (const u of [-40, -30, 30, 40]) k.lamp(u, 52, 9);
  for (const [u, v] of [[-55, -55], [55, -55], [55, 55], [-55, 55]]) k.tree(u, v, 0.9, o.v);
  k.team = true;
  k.flagpole(0, 52, 0, 20, '#888888', true);
  k.team = false;
}

/** Prisma-Turm (2×2): achteckiger Glasturm auf rundem Foyer, schlankere Spitze und nachts leuchtende Glaskrone, runder Platz mit Brunnen. */
function skyPrisma(k, o) {
  const gl = ['#3f6f95', '#4a7f86', '#5a6b84'][o.v];
  const E = 60;
  plaza(k, -E, E, -E, E, '#cfd0cb');
  k.ring(0, 0, 54, 0.05, '#bfc1bc', 32, { ground: true, mat: null, snow: false });
  // Foyer: dunkles Achteck mit Glasband
  const base = ngon(0, -4, 46, 8, Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const [x0, y0] = base[i];
    const [x1, y1] = base[(i + 1) % 8];
    seg(k, x0, y0, x1, y1, 0, 1, 0, 12, '#3a4148', 0, { mat: 'metal' });
    seg(k, x0, y0, x1, y1, 0.06, 0.94, 0.8, 10.5, '#5a7f99', 0.08, { win: GLOW_NIGHT, gloss: 'glass' });
  }
  k.poly(base.map(([x, y]) => [x, y, 12]), '#7b9c5c', { n: [0, 0, 1] });
  // Turm und Spitze
  glassPrism(k, ngon(0, -4, 38, 8, Math.PI / 8), 12, 176, gl, o.seed + 5);
  glassPrism(k, ngon(0, -4, 28, 8, Math.PI / 8), 176, 198, tint(gl, 0.08), o.seed + 17);
  // Glaskrone (nachts hell) und Mast
  k.frustum(0, -4, 27, 16, 198, 212, shade(gl, 0.05), { n: 8, win: GLOW_NIGHT, gloss: 'paint', topCol: '#8f969c' });
  k.rod([0, -4, 212], [0, -4, 230], 1.1, '#5a6066');
  beacon(k, 0, -4, 230, 0.8);
  k.team = true;
  k.frustum(0, -4, 28.4, 28.4, 196.6, 198.4, '#888888', { n: 8 });
  k.team = false;
  // Platz: Brunnen, Bäume, Bänke
  k.fountain(-40, 44, 6);
  for (const [u, v] of [[-55, -55], [55, -55], [55, 55], [40, 46]]) k.tree(u, v, 0.9, o.v);
}

/** Nadelturm (1×1, Nennmaß 64): schlanker Glasturm auf Foyer, Rücksprung, Antenne mit Warnlicht. */
function skyNadel(k, o) {
  const gl = GLASS3[(o.v + 1) % 3];
  plaza(k, -31, 31, -31, 31, PLAZA_C, 12);
  k.box(-27, 27, -27, 27, 0, 10, '#cfd3d6', '#8f969c', { top: false });
  k.parapet(-27, 27, -27, 27, 10, '#cfd3d6', '#7b9c5c', 0.8);
  lobby(k, -27, 27, -27, 27, 9.5, o.seed);
  glassBox(k, -20, 20, -20, 20, 10, 142, gl, o.seed + 7, { fl: 7.4, mullion: '#cfd6dc', band: '#dce3e8', step: 3.6 });
  glassBox(k, -14, 14, -14, 14, 142, 164, tint(gl, 0.08), o.seed + 19, { fl: 7.4, mullion: '#cfd6dc', band: '#dce3e8', step: 3.6 });
  k.box(-12, 12, -12, 12, 164, 168, '#c8cdd2', '#9ea4aa');
  k.team = true;
  k.wallBand(-12.2, 12.2, -12.2, 12.2, 165, 167, '#888888');
  k.team = false;
  k.mast(0, 0, 168, 188, 2.2, 0.6, '#a7adb2', false);
  beacon(k, 0, 0, 188, 0.7);
}

// ---------- Bürogebäude ----------

/** Büroriegel (2×1, Nennmaß 128 × 64): verglastes Erdgeschoss, fünf Geschosse mit Fensterbändern, Sonnenschutz-Lamellen im Süden, Dachtechnik. */
function bueroRiegel(k, o) {
  const wall = ['#dcdad3', '#d2d4d6', '#e2ddd2'][o.v];
  const gl = GLASS3[o.v];
  plaza(k, -62, 62, -30, 30, PLAZA_C, 16);
  const [u0, u1, v0, v1] = [-56, 56, -22, 20];
  const H = 50;
  k.box(u0, u1, v0, v1, 0, H, wall, wall, { top: false });
  flatRoof(k, u0, u1, v0, v1, H, 0.6, wall);
  lobby(k, u0, u1, v0, v1, 8, o.seed);
  for (let f = 0; f < 5; f++) {
    const h0 = 10 + f * 8;
    for (const [face, plane, a0, a1] of [['s', v1, u0 + 2, u1 - 2], ['n', v0, u0 + 2, u1 - 2], ['e', u1, v0 + 2, v1 - 2], ['w', u0, v0 + 2, v1 - 2]]) {
      winBand(k, face, plane, a0, a1, h0 + 1, h0 + 5.6, o.seed + f * 17 + plane, { glass: gl, mullion: '#353c42', step: 3.6 });
    }
    if (!k.coarse) k.box(u0 + 1, u1 - 1, v1, v1 + 2.4, h0 + 6, h0 + 6.5, '#8e959b', '#8e959b', { mat: 'metal' });
  }
  // Treppenhauskern mit Firmenband (Akzent)
  k.box(-8, 8, v0 - 3, v0, 0, H + 6, shade(wall, 0.1), shade(wall, 0.15));
  k.team = true;
  k.facePanel('n', v0 - 3, -7, 7, H + 1.5, H + 4.5, '#888888', 0.05);
  k.team = false;
  rooftop(k, u0 + 14, u1 - 14, v0 + 4, v1 - 4, H - 1.3, o.seed);
  k.solar(20, 48, v0 + 3, 8, H, H + 3);
  for (const u of [-48, -24, 24, 48]) k.tree(u, 26, 0.7, o.v);
}

/** Kontorhaus (2×1): dunkler Klinker mit senkrechten Pfeilern, Staffelgeschoss mit Kupferkante, Portal mit Vordach. */
function bueroKontor(k, o) {
  const brick = ['#7e4434', '#8a4a36', '#6e3c30'][o.v];
  const copper = '#6f9a86';
  plaza(k, -62, 62, -30, 30, '#cfc8b8', 16);
  const [u0, u1, v0, v1] = [-58, 58, -24, 22];
  stoneShaft(k, u0, u1, v0, v1, 0, 46, brick, o.seed, { bay: 5.6, fl: 7.5, ww: 2.8, lit: 0.25 });
  k.plinth(u0, u1, v0, v1, '#6b6259', 3.2, 0.3);
  k.ledge(u0, u1, v0, v1, 46, shade(brick, 0.2), 0.6, 1);
  // Staffelgeschoss
  k.box(u0 + 6, u1 - 6, v0 + 5, v1 - 5, 46, 54, '#e6e2d8', copper, { top: false });
  k.parapet(u0 + 6, u1 - 6, v0 + 5, v1 - 5, 54, copper, DECK, 0.8);
  winBand(k, 's', v1 - 5, u0 + 8, u1 - 8, 47.5, 52.5, o.seed + 5, { glass: '#36505f', step: 3.4 });
  winBand(k, 'n', v0 + 5, u0 + 8, u1 - 8, 47.5, 52.5, o.seed + 9, { glass: '#36505f', step: 3.4 });
  // Portal
  k.box(-8, 8, v1, v1 + 1.2, 0, 11, shade(brick, 0.25), shade(brick, 0.25), { mat: 'brick' });
  k.facePanel('s', v1 + 1.2, -5, 5, 0, 8.5, '#f1df9a', 0.05, { mat: null, win: GLOW_NIGHT, snow: false });
  k.box(-10, 10, v1, v1 + 5, 11, 12, copper, copper, { mat: 'metal' });
  for (const u of [-14, 14]) k.lamp(u, v1 + 5, 8);
  for (const u of [-46, 46]) k.tree(u, 27, 0.65, o.v);
}

/** Büro-Campus (2×2): weiße Flügel in U-Form mit Fensterbändern um einen begrünten Hof, Glasbrücke, Parkplatz im Süden. */
function bueroCampus(k, o) {
  const wall = '#ecebe6';
  const gl = GLASS3[o.v];
  k.flat(-62, 62, -62, 62, '#c9c3b5', 0.02, { snow: false });
  const H = 36;
  const wings = [[-58, -30, -58, 30], [-30, 30, -58, -32], [30, 58, -58, 30]];
  for (const [u0, u1, v0, v1] of wings) {
    k.box(u0, u1, v0, v1, 0, H, wall, wall, { top: false });
    flatRoof(k, u0, u1, v0, v1, H, 0.6, wall, '#7b9c5c');
    for (let f = 0; f < 4; f++) {
      const h0 = 2 + f * 8.5;
      for (const [face, plane, a0, a1] of [['s', v1, u0, u1], ['n', v0, u0, u1], ['e', u1, v0, v1], ['w', u0, v0, v1]]) {
        winBand(k, face, plane, a0 + 1.5, a1 - 1.5, h0 + 1, h0 + 6, o.seed + f * 11 + plane + a0, { glass: gl, mullion: '#4a5258', step: 3.6 });
      }
    }
  }
  // Hof: Rasen, Weg, Bäume, Glasbrücke über dem Hof
  k.flat(-30, 30, -32, 30, '#86b35c', 0.05);
  k.flat(-3, 3, -32, 30, '#dccfb2', 0.07);
  for (const [u, v] of [[-18, -18], [18, -18], [-18, 10], [18, 10]]) k.tree(u, v, 0.85, o.v);
  glassBox(k, -30, 30, -6, 2, 18, 26, tint(gl, 0.15), o.seed + 41, { fl: 8, step: 4 });
  // Eingang mit Teamfahnen, Parkplatz
  for (const u of [-46, -40]) k.flagpole(u, 34, 0, 14, '#888888', true);
  parkingRow(k, frame('u'), -58, 58, 38, 62, o.seed + 3, { step: 11, fill: 0.7 });
  rooftop(k, -56, -32, -50, 20, H - 1.3, o.seed);
  rooftop(k, 32, 56, -50, 20, H - 1.3, o.seed + 9);
}

/** Bürowürfel (1×1, Nennmaß 64): weißer Kubus mit quadratischen Lochfenstern, verglaste Ecke, Dachterrasse. */
function bueroWuerfel(k, o) {
  const wall = ['#eeede8', '#e4e1da', '#dfe2e3'][o.v];
  const gl = GLASS3[o.v];
  plaza(k, -31, 31, -31, 31, PLAZA_C, 12);
  stoneShaft(k, -26, 26, -26, 22, 0, 38, wall, o.seed, { bay: 6.5, fl: 7.5, ww: 4, lit: 0.22, pier: false });
  // verglaste Südost-Ecke
  glassBox(k, 14, 27, 10, 23, 0, 38, gl, o.seed + 9, { fl: 7.5, step: 3.2 });
  lobby(k, -26, 12, -26, 22, 7, o.seed + 2);
  k.box(-26, 26, -26, 22, 38, 40, wall, wall, { top: false });
  k.parapet(-26, 26, -26, 22, 40, wall, '#a89c86', 0.8);
  for (const u of [-14, 0]) k.bush(u, -8, 0.6, o.v, 38.7);
  rooftop(k, -20, 0, -20, -12, 38.7, o.seed);
  k.tree(-24, 27, 0.6, o.v);
}

/** Parkhaus (2×1): vier offene Decks auf Stützen, Brüstungen, geparkte Autos auf jedem Deck, Treppenturm aus Glas, Zufahrtsrampe. */
function parkhaus(k, o) {
  const conc = '#b9b7b0';
  k.flat(-62, 62, -30, 30, '#8a8c88', 0.02, { snow: false });
  const [u0, u1, v0, v1] = [-54, 54, -24, 24];
  const FL = 7.5;
  const N = 4;
  const deckCar = (u, v, h, col) => {
    k.box(u - 4.3, u + 4.3, v - 2.1, v + 2.1, h + 0.6, h + 3.1, col, tint(col, 0.08), { mat: 'paint', snow: false });
    k.box(u - 2.9, u + 1.9, v - 1.8, v + 1.8, h + 3.1, h + 4.8, '#2c3a47', tint(col, 0.12), { mat: null, snow: false });
  };
  for (let d = 0; d <= N; d++) {
    const h = d * FL;
    if (d > 0) k.box(u0, u1, v0, v1, h - 0.8, h, conc, '#7d7f7b', { mat: 'concrete', floor: false });
    // Brüstung mit Lichtband (nachts) an der Außenseite
    if (d > 0) {
      k.wallBand(u0, u1, v0, v1, h, h + 1.6, shade(conc, 0.05), 0.05);
      if (!k.coarse) k.wallBand(u0, u1, v0, v1, h + 1.6, h + 2.0, '#f1df9a', 0.08);
    }
    if (d === N) continue;
    // Parkreihen beidseits der Fahrgasse
    if (!k.coarse) {
      for (let i = 0; i < 9; i++) {
        const u = u0 + 8 + i * 11.2;
        for (const v of [v0 + 6, v1 - 6]) if (rnd(o.seed + d * 31 + i * 7 + v) < 0.66) deckCar(u, v, h, CAR_COLORS[(o.seed + d * 3 + i * 5 + (v > 0 ? 2 : 0)) % CAR_COLORS.length]);
      }
    }
  }
  // Stützen
  for (let u = u0 + 1; u <= u1 - 1; u += k.coarse ? 27 : 13.5) for (const v of k.coarse ? [v0 + 1, v1 - 1] : [v0 + 1, 0, v1 - 1]) k.box(u - 0.8, u + 0.8, v - 0.8, v + 0.8, 0, N * FL, conc, conc, { mat: 'concrete', floor: false });
  // Treppenturm aus Glas mit Schild (Teamfarbe)
  glassBox(k, u1, u1 + 7, v0 + 2, v0 + 14, 0, N * FL + 5, '#4a6c86', o.seed + 7, { fl: FL, step: 3.5 });
  k.team = true;
  k.facePanel('e', u1 + 7, v0 + 4, v0 + 12, N * FL - 4, N * FL + 3, '#888888', 0.06);
  k.team = false;
  // Zufahrtsrampe im Westen
  k.poly([[u0 - 8, v0 + 4, 0.1], [u0, v0 + 4, FL - 0.8], [u0, v0 + 16, FL - 0.8], [u0 - 8, v0 + 16, 0.1]], '#7d7f7b', { mat: 'concrete', n: [0, 0, 1] });
  k.facePanel('w', u0 - 0.2, v0 + 18, v0 + 22, 0, 9, '#2e5c8a', 0.05, { mat: null, win: GLOW_NIGHT, snow: false });
}

// ---------- Schnittstelle ----------

const BUILDERS = {
  glas: skyGlas,
  deco: skyDeco,
  prisma: skyPrisma,
  nadel: skyNadel,
  riegel: bueroRiegel,
  kontor: bueroKontor,
  campus: bueroCampus,
  wuerfel: bueroWuerfel,
  parkhaus,
};

/** Baupläne der Großstadt-Gebäude (Schlüssel = Feld sky in CITY_HOUSE_STYLES). */
export const SKYLINE_KINDS = Object.keys(BUILDERS);

const cache = new Map();

/** Schlüssel der Geometrie (gleiche Geometrie, gleicher Draw-Call). */
export const skylineKey = (sky, v) => `sky|${sky}|v${v % 3}`;

/** Geometrie eines Großstadt-Gebäudes (Ankerpunkt Mitte am Boden, Nennmaß), je Bauplan und Variante einmal; coarse = grobe Fernform. */
export function skylineGeometry(sky, variant, coarse = false) {
  const fn = BUILDERS[sky];
  if (!fn) return null;
  const v = ((variant % 3) + 3) % 3;
  const key = `${skylineKey(sky, v)}${coarse ? '|c' : ''}`;
  let g = cache.get(key);
  if (!g) {
    const k = new Kit3D({ coarse });
    fn(k, { v, seed: v * 17 + SKYLINE_KINDS.indexOf(sky) * 41 });
    g = k.geometry();
    cache.set(key, g);
  }
  return g;
}
