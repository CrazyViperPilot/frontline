// Zusammengelegte Wohn- und Gewerbegebäude in 3D (2 × 1, 1 × 2, 2 × 2, 4 × 4, 4 × 8, 8 × 4) aus dem Baukasten (kit3d.js),
// zeitgenössische Architektur wie in Deutschland und Polen:
//   Gewerbe 4 × 8 / 8 × 4: Großes Einkaufszentrum / Galeria (mit Glas-Atrium, Parkplatz, Vorplatz, Brunnen, Laderampe)
//   Gewerbe 4 × 4:         Mittleres Einkaufszentrum / Fachmarktzentrum
//   Gewerbe 2 × 2:         Stufe 1 Supermarkt / Autohaus, Stufe 2 Bürokomplex / Stadthotel, Stufe 3 Büro-Doppelturm / Business-Turm
//   Gewerbe 2 × 1 / 1 × 2: Stufe 1 Ladenzeile / Tankstelle, Stufe 2 Geschäftshaus / Klinker-Gewerbehof, Stufe 3 Bürohochhaus / Terrassen-Büroblock
//   Wohnen  2 × 2:         Stufe 1 Schicke Park-Villa mit Pool / Landhaus-Anwesen, Stufe 2 Wohnanlage mit Innenhof / Hofblock, Stufe 3 Winkel-Plattenbau / Wohnturm-Ensemble
//   Wohnen  2 × 1 / 1 × 2: Stufe 1 Reihenhaus-Zeile / Doppel-Stadtvillen, Stufe 2 Sozialbau-Riegel / Klinker-Wohnzeile, Stufe 3 Großer Plattenbau-Riegel / Moderner Wohnriegel
// Örtliche Koordinaten ab der Mitte des Grundstücks: u = Welt-x, v = Welt-y, h = Höhe.
import { Kit3D, NIGHT_MORE } from './kit3d.js';
import { CAR_COLORS, HEDGE, LAWN, LAWN2, PATH, PAVE, PLAZA, ASPH, DECK, shade, tint, clampLv, rnd } from '../render/isokit.js';
import { mix } from '../render/color.js';

// ---------- Rahmen für Rechtecke (waagrecht oder senkrecht, wie maptown3d.js) ----------

export function frame(long) {
  const L = long === 'u';
  return {
    L,
    axis: L ? 'u' : 'v',
    cross: L ? 'v' : 'u',
    R: (a0, a1, b0, b1) => (L ? [a0, a1, b0, b1] : [b0, b1, a0, a1]),
    at: (a, b) => (L ? [a, b] : [b, a]),
    face: L ? { b1: 's', b0: 'n', a1: 'e', a0: 'w' } : { b1: 'e', b0: 'w', a1: 's', a0: 'n' },
  };
}

export function flatRoof(k, u0, u1, v0, v1, h, t, rim, deck = DECK) {
  k.box(u0, u1, v0, v1, h, h + t, rim, rim, { top: false });
  k.parapet(u0, u1, v0, v1, h + t, rim, deck);
}

export function winBand(k, face, plane, a0, a1, h0, h1, seed = 0, { glass = '#3d617d', mullion = '#353c42', step = 4 } = {}) {
  const F = (x0, x1, col, off, o = {}) => k.facePanel(face, plane, x0, x1, h0, h1, col, off, { mat: null, snow: false, ...o });
  F(a0, a1, glass, 0.08, { gloss: 'glass' });
  const n = Math.max(2, Math.round((a1 - a0) / step));
  const fs = { s: 0, e: 3, n: 5, w: 9 }[face];
  for (let i = 0; i < n; i++) {
    const b0 = a0 + ((a1 - a0) * i) / n;
    const b1 = a0 + ((a1 - a0) * (i + 1)) / n;
    const win = rnd(seed + i * 11 + fs) / 0.24;
    if (win <= NIGHT_MORE) F(b0, b1, glass, 0.11, { win, gloss: 'glass' });
    if (i && !k.coarse) F(b0 - 0.24, b0 + 0.24, mullion, 0.14);
  }
}

export function glassBox(k, u0, u1, v0, v1, h0, h1, gl, seed, { fl = 7.4, mullion = null, band = '#d8e0e6', step = 3.8 } = {}) {
  const top = tint(gl, 0.42);
  const bot = shade(gl, 0.2);
  const hm = h0 + (h1 - h0) * 0.45;
  const colAt = (h) => (h >= hm ? mix(gl, top, (h - hm) / (h1 - hm)) : mix(bot, gl, (h - h0) / (hm - h0)));
  const mulCol = mullion ?? shade(gl, 0.3);
  for (const [face, plane, a0, a1, fs] of [['s', v1, u0, u1, 0], ['e', u1, v0, v1, 3], ['n', v0, u0, u1, 5], ['w', u0, v0, v1, 9]]) {
    const F = (x0, x1, z0, z1, col, off, o = {}) => k.facePanel(face, plane, x0, x1, z0, z1, col, off, { mat: null, snow: false, ...o });
    F(a0, a1, h0, hm, [bot, bot, gl, gl], 0, { gloss: 'glass' });
    F(a0, a1, hm, h1, [gl, gl, top, top], 0, { gloss: 'glass' });
    const cols = Math.max(2, Math.round((a1 - a0) / step));
    for (let h = h0, r = 0; h < h1 - 2; h += fl, r++) {
      for (let c = 0; c < cols; c++) {
        const win = rnd(seed + r * 37 + c * 7 + fs) / 0.14;
        if (win > NIGHT_MORE) continue;
        const b0 = a0 + ((a1 - a0) * c) / cols;
        const b1 = a0 + ((a1 - a0) * (c + 1)) / cols;
        F(b0, b1, h + 0.6, Math.min(h1, h + fl - 0.6), [colAt(h + 0.6), colAt(h + 0.6), colAt(Math.min(h1, h + fl - 0.6)), colAt(Math.min(h1, h + fl - 0.6))], 0.04, { win, gloss: 'glass' });
      }
    }
    if (!k.coarse) {
      for (let c = 1; c < cols; c++) {
        const a = a0 + ((a1 - a0) * c) / cols;
        F(a - 0.24, a + 0.24, h0, h1, mulCol, 0.07);
      }
    }
    for (let h = h0 + fl; h < h1 - 1; h += fl) F(a0, a1, h - 0.36, h + 0.36, band, 0.09);
  }
  k.poly([[u0, v0, h1], [u1, v0, h1], [u1, v1, h1], [u0, v1, h1]], '#8f969c', { n: [0, 0, 1] });
}

export function line(k, u0, v0, u1, v1, col, w = 0.6, h = 0.07) {
  if (u0 === u1) k.flat(u0 - w / 2, u0 + w / 2, Math.min(v0, v1), Math.max(v0, v1), col, h, { snow: false });
  else k.flat(Math.min(u0, u1), Math.max(u0, u1), v0 - w / 2, v0 + w / 2, col, h, { snow: false });
}

/** Parkplatzreihe entlang Achse a (zwischen a0 und a1, Tiefe b0..b1) mit weißen Linien und geparkten Autos. */
export function parkingRow(k, f, a0, a1, b0, b1, seed, { step = 11.5, skip = null, fill = 0.68 } = {}) {
  const bm = (b0 + b1) / 2;
  const n = Math.max(1, Math.floor((a1 - a0) / step));
  const w = (a1 - a0) / n;
  for (let i = 0; i <= n; i++) {
    const a = a0 + i * w;
    if (skip?.(a)) continue;
    k.flat(...f.R(a - 0.35, a + 0.35, b0 + 0.6, b1 - 0.6), '#efefe8', 0.08, { snow: false });
  }
  if (k.coarse) return;
  for (let i = 0; i < n; i++) {
    const am = a0 + (i + 0.5) * w;
    if (skip?.(am)) continue;
    if (rnd(seed + i * 19) > fill) continue;
    k.car(...f.at(am, bm), f.cross, CAR_COLORS[(seed + i * 5) % CAR_COLORS.length]);
  }
}

function umbrella(k, u, v, col) {
  k.cyl(u, v, 1.3, 0, 2.5, '#ebe8e0', { n: 8 });
  k.rod([u, v, 2.5], [u, v, 7.2], 0.5, '#55595e');
  k.frustum(u, v, 4.4, 0.25, 6.4, 8.2, col, { n: 8, top: false });
}

// =========================================================================
// GEWERBE 4 × 8 / 8 × 4: GROSSES EINKAUFSZENTRUM (GALERIA / SHOPPING MALL)
// =========================================================================

function comMallLarge(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const lv = o.lv;
  const s = o.style & 1; // 0 = Galeria (Sandstein/Terrakotta + Tonnenglasdach), 1 = City Center (Weiß/Anthrazit + Glasprismen + Kino-Aufbau)
  const wall = s ? ['#eceef0', '#e3e6e9', '#eae9e4'][o.v] : ['#e4d9c4', '#dfd2ba', '#d9d3c7'][o.v];
  const trim = s ? '#323840' : '#4a4642';
  const acc1 = s ? ['#2b78b8', '#2f8a6e', '#c95c2e'][o.v] : ['#c75638', '#336ea8', '#c88b2e'][o.v];
  const acc2 = s ? ['#e0a62e', '#4c88c4', '#389078'][o.v] : ['#e0a832', '#3d8a64', '#9c4c3a'][o.v];
  const H = lv === 1 ? 22 : lv === 2 ? 32 : 42;
  const HA = 250; // ±250 entlang langer Achse (8 Zellen = 512 px)
  const HB = 122; // ±122 entlang kurzer Achse (4 Zellen = 256 px)

  // Grundfläche: Asphalt-Parkplatz, heller Vorplatz vor dem Haupteingang, Grünstreifen am Rand
  k.flat(...R(-HA, HA, -HB, HB), ASPH, 0.02, { snow: false });
  k.flat(...R(-HA, HA, -HB, -HB + 8), LAWN, 0.04);
  k.flat(...R(-HA, HA, HB - 8, HB), LAWN, 0.04);
  k.flat(...R(-90, 90, 26, HB - 8), PLAZA, 0.05, { snow: false });
  // Zufahrten und Parkplatz-Reihen links, rechts und vorn
  parkingRow(k, f, -HA + 12, -96, 36, 56, o.seed + 1, { fill: 0.72 });
  parkingRow(k, f, -HA + 12, -96, 72, 92, o.seed + 23, { fill: 0.68 });
  parkingRow(k, f, 96, HA - 12, 36, 56, o.seed + 41, { fill: 0.72 });
  parkingRow(k, f, 96, HA - 12, 72, 92, o.seed + 67, { fill: 0.65 });
  // Seitliche Parkplätze
  parkingRow(k, f, -HA + 12, -196, -80, -60, o.seed + 83, { fill: 0.55 });
  parkingRow(k, f, -HA + 12, -196, -24, -4, o.seed + 97, { fill: 0.65 });
  parkingRow(k, f, 196, HA - 12, -80, -60, o.seed + 113, { fill: 0.55 });
  parkingRow(k, f, 196, HA - 12, -24, -4, o.seed + 127, { fill: 0.65 });
  // Bäume in grünen Inseln im Parkplatz
  for (const a of [-218, -145, 145, 218]) {
    k.flat(...R(a - 5, a + 5, 59, 69), LAWN, 0.06);
    k.tree(...f.at(a, 64), 0.9, o.v + (a > 0 ? 1 : 0));
  }
  for (const a of [-235, -120, 120, 235]) k.tree(...f.at(a, HB - 4), 0.85, o.v + 2);

  // Hauptkomplex des Einkaufszentrums (a: -184..184, b: -94..28)
  const MA0 = -184, MA1 = 184, MB0 = -94, MB1 = 28;
  k.box(...R(MA0, MA1, MB0, MB1), 0, H, wall, wall, { top: false });
  k.plinth(...R(MA0, MA1, MB0, MB1), trim, 1.8);
  // Vorspringende moderne Ladenflügel links & rechts an der Front
  for (const [xa0, xa1, col] of [[-174, -84, acc1], [84, 174, acc2]]) {
    k.box(...R(xa0, xa1, MB1, MB1 + 10), 0, H - 2, tint(wall, 0.06), wall, { top: false });
    k.facePanel(f.face.b1, MB1 + 10, xa0 + 4, xa1 - 4, H - 10, H - 3.6, col, 0.1, { snow: false, ground: true });
    k.facePanel(f.face.b1, MB1 + 10, xa0 + 18, xa1 - 18, H - 8.2, H - 5.4, '#f8f5ec', 0.16, { snow: false, ground: true });
    k.storefront(f.face.b1, MB1 + 10, xa0 + 6, xa1 - 6, 0.8, 10.5, 5.2, (xa0 + xa1) / 2, o.seed + Math.abs(xa0));
    flatRoof(k, ...R(xa0 - 0.6, xa1 + 0.6, MB1 - 0.5, MB1 + 10.6), H - 2, 1.4, trim, '#8d9296');
  }
  // Schaufenster und Obergeschoss-Glasbänder entlang der Front und Seiten
  k.storefront(f.face.b1, MB1, -82, -46, 0.8, 10.5, 4.8, null, o.seed + 7);
  k.storefront(f.face.b1, MB1, 46, 82, 0.8, 10.5, 4.8, null, o.seed + 9);
  k.storefront(f.face.a1, MA1, -50, 20, 0.8, 10.5, 5.4, -15, o.seed + 11);
  k.storefront(f.face.a0, MA0, -50, 20, 0.8, 10.5, 5.4, -15, o.seed + 13);
  if (lv >= 2) {
    winBand(k, f.face.b1, MB1, -172, -46, 13.5, 20.5, o.seed + 21, { glass: '#426a86', mullion: trim, step: 6 });
    winBand(k, f.face.b1, MB1, 46, 172, 13.5, 20.5, o.seed + 25, { glass: '#426a86', mullion: trim, step: 6 });
    winBand(k, f.face.a1, MA1, -80, 18, 13.5, 20.5, o.seed + 29, { glass: '#426a86', mullion: trim, step: 6 });
    winBand(k, f.face.a0, MA0, -80, 18, 13.5, 20.5, o.seed + 31, { glass: '#426a86', mullion: trim, step: 6 });
  }
  if (lv >= 3) {
    winBand(k, f.face.b1, MB1, -172, -46, 24.5, 32, o.seed + 41, { glass: '#4a7694', mullion: trim, step: 6 });
    winBand(k, f.face.b1, MB1, 46, 172, 24.5, 32, o.seed + 45, { glass: '#4a7694', mullion: trim, step: 6 });
    winBand(k, f.face.b0, MB0, -165, 165, 24.5, 32, o.seed + 49, { glass: '#4a7694', mullion: trim, step: 8 });
  }
  // Rückseite: Anlieferung / Laderampen mit Rolltoren und Lieferwagen
  for (const a of [-120, -60, 60, 120]) {
    k.facePanel(f.face.b0, MB0, a - 8, a + 8, 0, 10.5, '#4c5258', 0.1, { mat: 'metal', snow: false });
    k.facePanel(f.face.b0, MB0, a - 7, a + 7, 1, 9.5, '#7f868d', 0.14, { mat: 'metal', snow: false });
  }
  if (!k.coarse) {
    k.van(...f.at(-120, MB0 - 11), f.cross, '#eef0ee', acc1, false);
    k.van(...f.at(60, MB0 - 11), f.cross, '#e9e6dc', acc2, false);
  }

  // Großes gläsernes Hauptportal / Eingangs-Atrium in der Mitte (a: -44..44, b: 28..48)
  const EH = H + 7;
  glassBox(k, ...R(-44, 44, MB1, MB1 + 20), 0, EH, '#4a7896', o.seed + 55, { fl: 9, mullion: trim, band: '#d5dde4', step: 6 });
  // Auskragendes Eingangsvordach mit Leuchtband und Teamfarbe
  k.box(...R(-50, 50, MB1 + 14, MB1 + 32), 11, 13.4, trim, '#7a8086', { mat: 'metal' });
  k.team = true;
  k.facePanel(f.face.b1, MB1 + 32, -48, 48, 11.4, 13, '#888888', 0.08, { snow: false, ground: true });
  k.team = false;
  for (const a of [-44, -18, 18, 44]) k.rod([...f.at(a, MB1 + 30), 0], [...f.at(a, MB1 + 30), 11], 1.2, '#cfd4d8');
  // Leuchtschrift-Kasten über dem Glasportal
  k.box(...R(-34, 34, MB1 + 17, MB1 + 20.5), EH, EH + 6.5, acc1, acc1, { mat: null, snow: false, ground: true });
  k.facePanel(f.face.b1, MB1 + 20.5, -26, 26, EH + 1.8, EH + 4.8, '#fffcf2', 0.08, { snow: false, ground: true });

  // Hauptdach mit Attika, gläserner Einkaufsgalerie (Oberlicht) und Technik/Solar
  flatRoof(k, ...R(MA0 - 1, MA1 + 1, MB0 - 1, MB1 + 1), H, 2.2, trim, '#8d9092');
  const R0 = H + 0.5;
  if (!s) {
    // Stil 0 („Galeria“): großes gewölbtes Glas-Tonnendach entlang der Einkaufspassage + Quer-Atrium
    k.vault(f.axis, ...R(-152, 152, -48, -14), R0, 12, '#73a6c2', '#4c6576', 10, 'metal');
    k.vault(f.cross, ...R(-30, 30, -24, 24), R0, 10, '#73a6c2', '#4c6576', 8, 'metal');
  } else {
    // Stil 1 („City Center“): moderne Glas-Oberlicht-Riegel + Kino-/Foodcourt-Aufbau in der Mitte
    k.box(...R(-156, -56, -46, -14), R0, R0 + 7.5, '#4b7694', '#7db0cc', { mat: null, gloss: 'glass' });
    k.box(...R(56, 156, -46, -14), R0, R0 + 7.5, '#4b7694', '#7db0cc', { mat: null, gloss: 'glass' });
    k.box(...R(-48, 48, -68, -6), R0, R0 + 13, trim, '#6e7378', { mat: 'metal' });
    k.team = true;
    k.wallBand(...R(-48.4, 48.4, -68.4, -5.6), R0 + 9.5, R0 + 11.8, '#888888');
    k.team = false;
  }
  // Solarfelder & Rückkühler auf dem großen Flachdach
  if (!k.coarse) {
    for (const a of [-148, -108, 72, 112]) {
      const [u0, u1, v0, v1] = R(a, a + 32, -84, -64);
      k.solar(u0, u1, v0, Math.min(8, v1 - v0), R0 + 0.8, R0 + 3.2);
    }
    for (const a of [-140, -118, 118, 140]) k.acUnit(...f.at(a, 10), R0, 4.2);
  }

  // Vorplatz: runder Springbrunnen, Café-Schirme, Fahnenmasten & Werbepylon an der Einfahrt
  k.fountain(...f.at(0, 82), 11);
  for (const a of [-62, -46, 46, 62]) k.flagpole(...f.at(a, 104), 0, 22, '#888888', true);
  if (!k.coarse) {
    for (const a of [-74, -58, 58, 74]) umbrella(k, ...f.at(a, 72), a < 0 ? acc1 : acc2);
    for (const a of [-82, 82]) {
      k.tree(...f.at(a, 46), 1.0, o.v);
      k.tree(...f.at(a, 94), 0.95, o.v + 1);
    }
    // Hoher Werbepylon an der Ecke des Parkplatzes
    k.box(...R(-104, -96, 104, 110), 0, 28, trim, trim, { mat: 'metal' });
    k.facePanel(f.face.b1, 110, -103.5, -96.5, 19, 26.5, acc1, 0.1, { snow: false, ground: true });
    k.facePanel(f.face.b1, 110, -103.5, -96.5, 11, 17.5, acc2, 0.1, { snow: false, ground: true });
  }
}

// =========================================================================
// GEWERBE 4 × 4: MITTLERES EINKAUFSZENTRUM / FACHMARKTZENTRUM
// =========================================================================

function comMallMedium(k, o) {
  const f = frame('u');
  const lv = o.lv;
  const s = o.style & 1; // 0 = Einkaufszentrum, 1 = L-förmiges Fachmarktzentrum mit großem Parkplatz
  const wall = ['#e5dbc7', '#e7eaec', '#dfd5c3'][o.v];
  const trim = '#353b42';
  const acc1 = ['#c85436', '#2e74b5', '#2f8a58'][o.v];
  const acc2 = ['#e0a42c', '#c94c38', '#3c7ab0'][o.v];
  const H = lv === 1 ? 18 : lv === 2 ? 28 : 38;
  const E = 122;

  k.flat(-E, E, -E, E, ASPH, 0.02, { snow: false });
  k.flat(-E, E, -E, -E + 7, LAWN, 0.04);
  k.flat(-E, E, E - 7, E, LAWN, 0.04);

  if (!s) {
    // Stil 0: Kompaktes Einkaufszentrum mit zentralem Glas-Atrium und Vorplatz
    k.flat(-58, 58, 30, E - 8, PLAZA, 0.05, { snow: false });
    parkingRow(k, f, -114, -62, 42, 62, o.seed + 3, { fill: 0.72 });
    parkingRow(k, f, -114, -62, 76, 96, o.seed + 19, { fill: 0.65 });
    parkingRow(k, f, 62, 114, 42, 62, o.seed + 37, { fill: 0.72 });
    parkingRow(k, f, 62, 114, 76, 96, o.seed + 53, { fill: 0.65 });

    k.box(-102, 102, -96, 30, 0, H, wall, wall, { top: false });
    k.plinth(-102, 102, -96, 30, trim, 1.6);
    k.storefront('s', 30, -92, -36, 0.8, 10, 4.8, -64, o.seed + 1);
    k.storefront('s', 30, 36, 92, 0.8, 10, 4.8, 64, o.seed + 5);
    k.storefront('e', 102, -74, 18, 0.8, 10, 5.2, null, o.seed + 9);
    k.storefront('w', -102, -74, 18, 0.8, 10, 5.2, null, o.seed + 11);
    if (lv >= 2) {
      winBand(k, 's', 30, -94, -36, 13, 21, o.seed + 15, { glass: '#406884', mullion: trim, step: 6 });
      winBand(k, 's', 30, 36, 94, 13, 21, o.seed + 19, { glass: '#406884', mullion: trim, step: 6 });
      winBand(k, 'e', 102, -80, 18, 13, 21, o.seed + 23, { glass: '#406884', mullion: trim, step: 6 });
      winBand(k, 'w', -102, -80, 18, 13, 21, o.seed + 27, { glass: '#406884', mullion: trim, step: 6 });
    }
    if (lv >= 3) {
      winBand(k, 's', 30, -94, -36, 24, 32, o.seed + 31, { glass: '#4a7694', mullion: trim, step: 6 });
      winBand(k, 's', 30, 36, 94, 24, 32, o.seed + 35, { glass: '#4a7694', mullion: trim, step: 6 });
    }
    // Glasportal & Vordach
    glassBox(k, -34, 34, 30, 46, 0, H + 5, '#4b7a98', o.seed + 41, { fl: 9, mullion: trim, step: 5.5 });
    k.box(-40, 40, 40, 56, 10.5, 12.6, trim, '#7a8085', { mat: 'metal' });
    k.team = true;
    k.facePanel('s', 56, -38, 38, 10.9, 12.2, '#888888', 0.08, { snow: false, ground: true });
    k.team = false;
    k.box(-26, 26, 43.5, 46.5, H + 5, H + 10.5, acc1, acc1, { mat: null, snow: false, ground: true });
    k.facePanel('s', 46.5, -20, 20, H + 6.4, H + 9.2, '#faf6ec', 0.08, { snow: false, ground: true });
    flatRoof(k, -103, 103, -97, 31, H, 2, trim, '#8d9092');
    k.vault('u', -76, 76, -54, -14, H + 0.5, 11, '#75a8c4', '#4d6574', 10, 'metal');
    k.fountain(0, 86, 9);
    for (const u of [-42, 42]) k.flagpole(u, 106, 0, 20, '#888888', true);
    for (const u of [-98, -56, 56, 98]) k.tree(u, 112, 0.9, o.v + (u > 0 ? 1 : 0));
  } else {
    // Stil 1: L-förmiges Fachmarktzentrum (typisch DE/PL) mit 3 bunten Fachmärkten rund um den großen Parkplatz
    const HB = Math.min(28, H);
    k.box(-108, 108, -106, -34, 0, HB, wall, wall, { top: false });
    k.box(-108, -32, -34, 92, 0, HB, wall, wall, { top: false });
    k.plinth(-108, 108, -106, -34, trim, 1.4);
    k.plinth(-108, -32, -34, 92, trim, 1.4);
    // Drei bunte Ladenfronten am Nordflügel
    const bays = [[-102, -38, acc1], [-32, 34, acc2], [40, 102, '#3d74b0']];
    for (const [u0, u1, col] of bays) {
      k.storefront('s', -34, u0 + 4, u1 - 4, 0.8, 9.6, 4.6, (u0 + u1) / 2, o.seed + Math.abs(u0));
      k.facePanel('s', -34, u0, u1, HB - 6.5, HB - 1.2, col, 0.1, { snow: false, ground: true });
      k.facePanel('s', -34, u0 + 12, u1 - 12, HB - 5, HB - 2.6, '#f8f5ec', 0.16, { snow: false, ground: true });
    }
    // Ladenfronten am Westflügel (nach Osten zum Parkplatz)
    k.storefront('e', -32, -26, 82, 0.8, 9.6, 4.8, 28, o.seed + 33);
    k.facePanel('e', -32, -28, 86, HB - 6.5, HB - 1.2, acc2, 0.1, { snow: false, ground: true });
    // Vordach entlang der gesamten Ladenzeile
    k.box(-108, 108, -34, -22, 10.2, 11.8, trim, '#7a8085', { mat: 'metal' });
    k.box(-32, -20, -22, 92, 10.2, 11.8, trim, '#7a8085', { mat: 'metal' });
    flatRoof(k, -108.8, 108.8, -106.8, -33.2, HB, 1.8, trim, '#8d9092');
    flatRoof(k, -108.8, -31.2, -34, 92.8, HB, 1.8, trim, '#8d9092');
    if (lv >= 2) {
      // Zusätzlicher Obergeschoss-Turm in der Ecke
      k.box(-106, -34, -104, -36, HB, HB + (lv === 3 ? 16 : 9), tint(wall, 0.04), wall, { top: false });
      winBand(k, 's', -36, -100, -40, HB + 2, HB + 7.5, o.seed + 44, { glass: '#426884', mullion: trim, step: 5 });
      winBand(k, 'e', -34, -98, -42, HB + 2, HB + 7.5, o.seed + 48, { glass: '#426884', mullion: trim, step: 5 });
      flatRoof(k, -106.6, -33.4, -104.6, -35.4, HB + (lv === 3 ? 16 : 9), 1.6, trim, '#8a8e92');
    }
    // Großer Parkplatz im Innenwinkel mit 3 Reihen Autos, Einkaufswagen-Box & Werbepylon
    parkingRow(k, f, -8, 104, -8, 12, o.seed + 61, { fill: 0.72 });
    parkingRow(k, f, -8, 104, 30, 50, o.seed + 79, { fill: 0.75 });
    parkingRow(k, f, -8, 104, 70, 90, o.seed + 91, { fill: 0.68 });
    // Einkaufswagen-Unterstand
    k.box(38, 56, 14, 24, 0, 5.5, '#59829c', '#88b4cc', { mat: null, gloss: 'glass' });
    // Werbepylon an der Südostecke
    k.box(98, 106, 98, 104, 0, 26, trim, trim, { mat: 'metal' });
    k.facePanel('s', 104, 98.4, 105.6, 18, 24.5, acc1, 0.1, { snow: false, ground: true });
    k.facePanel('s', 104, 98.4, 105.6, 10.5, 16.5, acc2, 0.1, { snow: false, ground: true });
    for (const [u, v] of [[-102, 108], [108, -102], [108, 108], [0, 110]]) k.tree(u, v, 0.9, o.v);
  }
}

// =========================================================================
// GEWERBE 2 × 2 (Stufen 1 … 3, je 2 Stile)
// =========================================================================

/** Gewerbe 2 × 2, Stufe 1: Stil 0 = Supermarkt/Discounter (Lidl/Aldi/Biedronka), Stil 1 = Modernes Autohaus/Showroom. */
function com2x2Lv1(k, o) {
  const f = frame('u');
  const s = o.style & 1;
  const E = 58;
  const trim = '#363c42';
  k.flat(-E, E, -E, E, ASPH, 0.02, { snow: false });
  k.flat(-E, E, -E, -E + 5, LAWN, 0.04);

  if (!s) {
    // Supermarkt mit großem Parkplatz vorn
    const brand = [['#2962a8', '#e5b828'], ['#c8382e', '#f0c42a'], ['#2e8249', '#e8c43a']][o.v];
    k.flat(-52, 52, -4, 10, PAVE, 0.05, { snow: false });
    k.box(-50, 48, -50, -4, 0, 14.5, '#eceae2', '#eceae2', { top: false });
    k.plinth(-50, 48, -50, -4, trim, 1.4);
    k.storefront('s', -4, -44, 24, 0.8, 9.6, 4.6, -12, o.seed);
    k.storefront('e', 48, -42, -10, 0.8, 9.6, 4.6, null, o.seed + 3);
    // Schräges/flaches Discounter-Dach mit Marken-Leuchtband
    k.box(-53, 51, -51, 3, 12.6, 15.6, trim, '#7a7e82', { mat: 'metal' });
    k.facePanel('s', 3, -52.5, 50.5, 13.1, 15.1, brand[0], 0.08, { snow: false, ground: true });
    k.facePanel('s', 3, -24, 24, 13.6, 14.6, brand[1], 0.14, { snow: false, ground: true });
    k.facePanel('e', 51, -50, 2, 13.1, 15.1, shade(brand[0], 0.1), 0.08, { snow: false, ground: true });
    // Rückseite: Anlieferung
    k.facePanel('n', -50, -34, -18, 0, 9.5, '#686e74', 0.1, { mat: 'metal', snow: false });
    k.acUnit(-20, -30, 15.6, 3.2);
    k.acUnit(18, -30, 15.6, 3.2);
    // Einkaufswagen-Box & 2 Reihen Parkplätze
    k.box(30, 46, 0, 9, 0, 5.2, '#5a829c', '#88b4cc', { mat: null, gloss: 'glass' });
    parkingRow(k, f, -50, 48, 16, 34, o.seed + 7, { fill: 0.72 });
    parkingRow(k, f, -50, 48, 40, 54, o.seed + 29, { fill: 0.62 });
    // Werbeschild-Pylon
    k.box(-53, -47, 46, 51, 0, 20, trim, trim, { mat: 'metal' });
    k.facePanel('s', 51, -52.6, -47.4, 13, 19, brand[0], 0.1, { snow: false, ground: true });
    k.facePanel('s', 51, -52.6, -47.4, 14.8, 17.2, brand[1], 0.15, { snow: false, ground: true });
    k.tree(53, 52, 0.85, o.v);
    k.tree(-53, -52, 0.85, o.v + 1);
  } else {
    // Modernes Autohaus / Showroom mit verglastem Ausstellungsraum & Neuwagen auf dem Vorplatz
    const acc = ['#2b62a6', '#c43e34', '#2e7d6c'][o.v];
    k.flat(-E, E, 4, E, PLAZA, 0.04, { snow: false });
    // Verglaster Showroom vorn, Werkstatt hinten
    k.box(-48, 46, -50, -16, 0, 14, '#d8dce0', '#8d9296', { mat: 'metal' });
    glassBox(k, -46, 44, -16, 12, 0, 15.5, '#4c7896', o.seed + 3, { fl: 7.5, mullion: trim, band: '#dfe4e8', step: 6 });
    k.box(-50, 48, -18, 18, 15.5, 18.2, '#eceef0', '#9ea3a8', { mat: 'metal' });
    k.facePanel('s', 18, -49, 47, 16.1, 17.6, acc, 0.08, { snow: false, ground: true });
    for (const u of [-44, 42]) k.rod([u, 16.5, 0], [u, 16.5, 15.5], 1.1, '#cfd4d8');
    // Werkstatttore an der Ostseite
    for (const v of [-40, -28]) k.facePanel('e', 46, v - 4.5, v + 4.5, 0, 9.2, '#5a6066', 0.1, { mat: 'metal', snow: false });
    // Neuwagen-Ausstellung auf dem Vorplatz + Fahnen + Pylon
    const showCars = ['#d4382c', '#f0eee8', '#2a5a96', '#333a42', '#e0a62e'];
    for (let i = 0; i < 5; i++) k.car(-36 + i * 18, 34, 'v', showCars[(o.v + i) % showCars.length]);
    for (const u of [-48, -36, -24]) k.flagpole(u, 52, 0, 17, '#888888', true);
    k.box(44, 51, 44, 50, 0, 22, acc, acc, { mat: 'metal' });
    k.facePanel('s', 50, 44.6, 50.4, 16, 20.5, '#f8f6ee', 0.1, { snow: false, ground: true });
    k.tree(52, -50, 0.85, o.v);
  }
}

/** Gewerbe 2 × 2, Stufe 2: Stil 0 = Bürokomplex mit Innenhof (U-Form), Stil 1 = Stadthotel / Kaufhaus. */
function com2x2Lv2(k, o) {
  const s = o.style & 1;
  const E = 58;
  const stone = ['#e2dacb', '#d9dde0', '#ded3be'][o.v];
  const glass = ['#3c607c', '#356066', '#4a5d70'][o.v];
  const trim = '#343a40';
  k.flat(-E, E, -E, E, PLAZA, 0.02, { snow: false });

  if (!s) {
    // U-förmiger Bürokomplex (4 Geschosse) um einen begrünten Innenhof mit Brunnen
    const H = 44;
    k.flat(-24, 24, -14, 52, LAWN, 0.04);
    k.flat(-8, 8, -10, 58, PAVE, 0.06, { snow: false });
    // Rückflügel + linker & rechter Flügel
    const wings = [[-50, 50, -50, -14], [-50, -20, -14, 42], [20, 50, -14, 42]];
    for (const [u0, u1, v0, v1] of wings) {
      k.box(u0, u1, v0, v1, 0, H, stone, stone, { top: false });
      k.plinth(u0, u1, v0, v1, '#686b6e', 1.2);
      for (let fl = 0; fl < 3; fl++) {
        const h0 = 12.5 + fl * 10;
        const h1 = h0 + 6.8;
        winBand(k, 's', v1, u0 + 2, u1 - 2, h0, h1, o.seed + fl * 7 + u0, { glass, mullion: stone, step: 5 });
        winBand(k, 'n', v0, u0 + 2, u1 - 2, h0, h1, o.seed + fl * 7 + u0 + 3, { glass, mullion: stone, step: 5 });
        winBand(k, 'e', u1, v0 + 2, v1 - 2, h0, h1, o.seed + fl * 7 + v0 + 5, { glass, mullion: stone, step: 5 });
        winBand(k, 'w', u0, v0 + 2, v1 - 2, h0, h1, o.seed + fl * 7 + v0 + 9, { glass, mullion: stone, step: 5 });
      }
      flatRoof(k, u0 - 0.5, u1 + 0.5, v0 - 0.5, v1 + 0.5, H, 1.5, trim, '#8b8f93');
    }
    k.storefront('s', -14, -18, 18, 0.6, 10, 4.4, 0, o.seed);
    k.storefront('s', 42, -46, -24, 0.6, 10, 4.2, null, o.seed + 2);
    k.storefront('s', 42, 24, 46, 0.6, 10, 4.2, null, o.seed + 4);
    if (!k.coarse) {
      k.solar(-36, 36, -40, 8, H + 0.6, H + 2.8);
      k.acUnit(-35, 16, H + 0.3, 3.2);
      k.acUnit(35, 16, H + 0.3, 3.2);
    }
    k.fountain(0, 18, 7.5);
    k.tree(-13, 34, 0.85, o.v);
    k.tree(13, 34, 0.85, o.v + 1);
    k.lamp(-14, 50);
    k.lamp(14, 50);
  } else {
    // Großes Stadthotel / Kaufhaus (4–5 Geschosse, Glasarkade, Vorfahrt, Dachterrasse & Leuchtschrift)
    const H = 50;
    const acc = ['#c98c2c', '#2f6ea8', '#b84238'][o.v];
    k.flat(-52, 52, 34, 54, ASPH, 0.04, { snow: false });
    k.box(-48, 48, -46, 26, 0, H, stone, stone, { top: false });
    k.wallBand(-48, 48, -46, 26, 0, 12, '#3a4046');
    k.storefront('s', 26, -44, 44, 0.6, 10.6, 4.8, 0, o.seed);
    k.storefront('e', 48, -40, 22, 0.6, 10.6, 4.8, null, o.seed + 2);
    k.storefront('w', -48, -40, 22, 0.6, 10.6, 4.8, null, o.seed + 4);
    k.storefront('n', -46, -42, 42, 0.6, 10.6, 4.8, null, o.seed + 6);
    // Großes Vordach über der Hotelvorfahrt
    k.box(-18, 18, 26, 40, 10, 11.8, trim, '#767b80', { mat: 'metal' });
    for (const u of [-16, 16]) k.rod([u, 38.5, 0], [u, 38.5, 10], 1.1, '#d8d4cb');
    const rows = [[15, 21.5], [24, 30.5], [33, 39.5], [42, 48]];
    k.wins('s', 26, -45, 45, 11, rows, 4.2, { seed: o.seed + 8, frame: trim, lit: 0.36 });
    k.wins('e', 48, -43, 23, 8, rows, 4.2, { seed: o.seed + 14, frame: trim, lit: 0.32 });
    k.wins('w', -48, -43, 23, 8, rows, 4.2, { seed: o.seed + 18, frame: trim, lit: 0.32 });
    k.wins('n', -46, -45, 45, 11, rows, 4.2, { seed: o.seed + 22, frame: trim, lit: 0.28 });
    flatRoof(k, -48.6, 48.6, -46.6, 26.6, H, 1.8, trim, '#8d9194');
    // Dachterrasse / Skybar-Aufbau + Hotelschild
    k.box(-26, 26, -30, 8, H, H + 9.5, '#3b4249', '#6e7378', { mat: 'metal' });
    winBand(k, 's', 8, -22, 22, H + 1.6, H + 8, o.seed + 30, { glass: '#4f7a98', mullion: '#cfd4d8', step: 5 });
    k.box(-18, 18, 22, 25, H + 1.8, H + 8.5, acc, acc, { mat: null, snow: false, ground: true });
    k.facePanel('s', 25, -13, 13, H + 3.6, H + 6.8, '#faf6ec', 0.08, { snow: false, ground: true });
    k.car(-24, 44, 'u', '#282d33');
    k.car(24, 44, 'u', '#e6e4dc');
    for (const u of [-50, -40, 40, 50]) k.tree(u, 52, 0.85, o.v);
  }
}

/** Gewerbe 2 × 2, Stufe 3: Stil 0 = Büro-Doppelturm mit Skybridge (Konzernzentrale), Stil 1 = Großer Business-Campus-Tower. */
function com2x2Lv3(k, o) {
  const s = o.style & 1;
  const E = 58;
  const gl = ['#46759c', '#3c7a7c', '#536880'][o.v];
  const trim = '#323840';
  k.flat(-E, E, -E, E, '#d3cdc0', 0.02, { snow: false });
  for (let p = -48; p <= 48; p += 16) {
    line(k, p, -E, p, E, shade('#d3cdc0', 0.07), 0.5, 0.04);
    line(k, -E, p, E, p, shade('#d3cdc0', 0.07), 0.5, 0.04);
  }
  // Gemeinsamer zweigeschossiger Atrium-Sockel
  k.box(-50, 50, -48, 34, 0, 14, '#cfd3d6', '#7b9c5c');
  k.storefront('s', 34, -46, 46, 0.6, 12, 5, 0, o.seed);
  k.storefront('e', 50, -44, 30, 0.6, 12, 5, null, o.seed + 3);
  k.storefront('w', -50, -44, 30, 0.6, 12, 5, null, o.seed + 5);
  k.storefront('n', -48, -46, 46, 0.6, 12, 5, null, o.seed + 7);
  k.box(-14, 14, 34, 44, 10.6, 12, '#dfe3e6', '#dfe3e6', { mat: 'metal' });

  if (!s) {
    // Stil 0: Büro-Doppelturm mit verglaster Skybridge (Warsaw / Frankfurt Skyline!)
    const H1 = 114;
    const H2 = 96;
    glassBox(k, -44, -8, -40, 18, 14, H1, gl, o.seed + 11, { fl: 7.4, mullion: '#c8d2da', band: '#dce4ea', step: 4 });
    glassBox(k, 8, 44, -22, 26, 14, H2, tint(gl, 0.06), o.seed + 23, { fl: 7.4, mullion: '#c8d2da', band: '#dce4ea', step: 4 });
    // Skybridge zwischen beiden Türmen auf Höhe 56..65
    glassBox(k, -8, 8, -14, 6, 56, 65, tint(gl, 0.14), o.seed + 31, { fl: 9, mullion: trim, band: '#e0e5ea', step: 4 });
    // Kronen in Teamfarbe + Antennen
    for (const [u0, u1, v0, v1, h] of [[-42, -10, -38, 16, H1], [10, 42, -20, 24, H2]]) {
      k.box(u0, u1, v0, v1, h, h + 6.5, '#c8cdd2', '#9ea4aa');
      k.team = true;
      k.wallBand(u0 - 0.2, u1 + 0.2, v0 - 0.2, v1 + 0.2, h + 3.2, h + 5.4, '#888888');
      k.team = false;
    }
    k.rod([-26, -11, H1 + 6.5], [-26, -11, H1 + 26], 1.2, '#5a6066');
    k.ball(-26, -11, H1 + 26, 1.5, '#ff4a3a', 1.5, 6, 3);
    k.rod([26, 2, H2 + 6.5], [26, 2, H2 + 18], 1.0, '#5a6066');
  } else {
    // Stil 1: Monumentaler Business-Tower (breiter gestufter Hauptturm mit Dach-Helipad & Teamkrone)
    const H1 = 76;
    const H2 = 118;
    glassBox(k, -38, 38, -36, 24, 14, H1, shade(gl, 0.12), o.seed + 13, { fl: 7.5, mullion: trim, band: '#9ba6b0', step: 4.5 });
    glassBox(k, -26, 26, -32, 12, H1, H2, gl, o.seed + 29, { fl: 7.4, mullion: '#cfd6dc', band: '#dce3e8', step: 4.2 });
    k.box(-24, 24, -30, 10, H2, H2 + 6, '#cfd4d8', '#9ea3a8');
    k.team = true;
    k.wallBand(-24.2, 24.2, -30.2, 10.2, H2 + 2.8, H2 + 5, '#888888');
    k.team = false;
    k.helipad(0, -10, 11, H2 + 6.1);
    for (const u of [-32, 0, 32]) k.bush(u, 19, 0.6, o.v, H1 + 0.2);
  }
  k.fountain(-36, 48, 6.5);
  for (const u of [26, 34, 42]) k.flagpole(u, 52, 0, 18, '#888888', true);
  for (const [u, v] of [[-52, 52], [52, 52], [52, -52], [-52, -52]]) k.tree(u, v, 0.95, o.v);
}

// =========================================================================
// GEWERBE 2 × 1 / 1 × 2 (Stufen 1 … 3, je 2 Stile)
// =========================================================================

/** Gewerbe 2 × 1 / 1 × 2, Stufe 1: Stil 0 = Ladenzeile (3 Geschäfte), Stil 1 = Moderne Tankstelle mit Shop & Waschstraße. */
function com2x1Lv1(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const s = o.style & 1;
  const HA = 58, HB = 26;
  const trim = '#363c42';

  if (!s) {
    // Stil 0: Moderne Ladenzeile (Bäckerei, Café, Drogerie)
    k.flat(...R(-HA, HA, -HB, HB), PLAZA, 0.02, { snow: false });
    const walls = ['#ece4d2', '#d7dde0', '#c8775a'];
    const awns = [['#c8423a', '#f5f0e6'], ['#2f7d4e', '#f5f0e6'], ['#2e65a6', '#f5f0e6']];
    const segs = [[-52, -18, 0], [-18, 18, 1], [18, 52, 2]];
    for (const [a0, a1, idx] of segs) {
      const wcol = walls[(o.v + idx) % 3];
      const aw = awns[(o.v + idx) % 3];
      const h = idx === 1 ? 16 : 14;
      k.box(...R(a0, a1, -20, 4), 0, h, wcol, wcol, { top: false });
      k.storefront(f.face.b1, 4, a0 + 2.5, a1 - 2.5, 0.8, 9.5, 4, (a0 + a1) / 2, o.seed + idx * 7);
      k.awning(f.face.b1, 4, a0 + 2, a1 - 2, 10.6, 4.4, 2, aw, 8);
      k.facePanel(f.face.b1, 4, a0 + 1, a1 - 1, 11.2, h - 0.6, aw[0], 0.08, { snow: false });
      flatRoof(k, ...R(a0 - 0.3, a1 + 0.3, -20.3, 4.3), h, 1.2, tint(wcol, 0.1), '#8e9092');
    }
    k.wins(f.face.b0, -20, -48, 48, 7, [[3.4, 8.8]], 3.6, { seed: o.seed + 19 });
    for (const a of [-36, 0, 36]) umbrella(k, ...f.at(a, 16), awns[(o.v + (a > 0 ? 1 : 0)) % 3][0]);
    k.tree(...f.at(-54, 18), 0.8, o.v);
    k.tree(...f.at(54, 18), 0.8, o.v + 1);
  } else {
    // Stil 1: Moderne Tankstelle mit beleuchtetem Dach, Zapfsäulen, Shop & Preismast (Aral/Orlen/Shell Vibe)
    const brand = [['#2964b0', '#f4f2ea'], ['#d4342c', '#f4f2ea'], ['#e6b422', '#d4342c']][o.v];
    k.flat(...R(-HA, HA, -HB, HB), ASPH, 0.02, { snow: false });
    // Shop-Gebäude hinten
    k.box(...R(-50, 20, -22, -4), 0, 12.5, '#ecebe6', '#ecebe6', { top: false });
    k.storefront(f.face.b1, -4, -46, 16, 0.6, 9, 4.4, -14, o.seed + 3);
    k.box(...R(-51, 21, -23, -2.5), 11, 13.2, trim, '#8d9092', { mat: 'metal' });
    k.facePanel(f.face.b1, -2.5, -50, 20, 11.5, 12.8, brand[0], 0.08, { snow: false, ground: true });
    // Waschstraße rechts
    k.box(...R(24, 52, -22, -2), 0, 12.5, '#d6dbe0', '#8d9194', { mat: 'metal' });
    k.facePanel(f.face.b1, -2, 30, 46, 0, 9.5, '#3b4a56', 0.1, { mat: 'metal', snow: false });
    // Großes Tankstellen-Dach über 3 Zapfsäulen-Inseln
    k.box(...R(-46, 26, 2, 22), 10.5, 13.4, brand[1], '#b4b8bc', { mat: 'metal' });
    k.facePanel(f.face.b1, 22, -46, 26, 10.9, 13, brand[0], 0.08, { snow: false, ground: true });
    k.facePanel(f.face.a1, 26, 2, 22, 10.9, 13, shade(brand[0], 0.1), 0.08, { snow: false, ground: true });
    k.facePanel(f.face.a0, -46, 2, 22, 10.9, 13, shade(brand[0], 0.1), 0.08, { snow: false, ground: true });
    for (const a of [-30, -10, 10]) {
      k.rod([...f.at(a, 12), 0], [...f.at(a, 12), 10.5], 1.2, '#cfd4d8');
      k.box(...R(a - 2.4, a + 2.4, 7, 17), 0, 4.2, brand[0], brand[1], { mat: 'metal' });
    }
    k.car(...f.at(-20, 12), f.axis, CAR_COLORS[(o.seed + 1) % CAR_COLORS.length]);
    k.car(...f.at(0, 16), f.axis, CAR_COLORS[(o.seed + 4) % CAR_COLORS.length]);
    // Hoher Preis-Pylon rechts vorn
    k.box(...R(44, 51, 14, 19), 0, 22, trim, trim, { mat: 'metal' });
    k.facePanel(f.face.b1, 19, 44.5, 50.5, 15, 21, brand[0], 0.1, { snow: false, ground: true });
    k.facePanel(f.face.b1, 19, 44.8, 50.2, 8, 14, '#242a30', 0.1, { snow: false });
  }
}

/** Gewerbe 2 × 1 / 1 × 2, Stufe 2: Stil 0 = Langes Geschäftshaus/Büro-Riegel, Stil 1 = Klinker-Gewerbehof. */
function com2x1Lv2(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const s = o.style & 1;
  const HA = 58, HB = 26;
  const H = 42;
  const trim = '#343a40';
  k.flat(...R(-HA, HA, -HB, HB), PLAZA, 0.02, { snow: false });

  const wall = s ? ['#984d3c', '#824436', '#72463a'][o.v] : ['#e2d9c8', '#d7dce0', '#ded3bc'][o.v];
  k.box(...R(-52, 52, -20, 12), 0, H, wall, wall, { top: false, mat: s ? 'brick' : undefined });
  k.plinth(...R(-52, 52, -20, 12), trim, 1.4);
  k.storefront(f.face.b1, 12, -48, -4, 0.8, 10.5, 4.4, -26, o.seed);
  k.storefront(f.face.b1, 12, 4, 48, 0.8, 10.5, 4.4, 26, o.seed + 5);
  k.storefront(f.face.a1, 52, -16, 8, 0.8, 10.5, 4.4, null, o.seed + 9);
  k.storefront(f.face.a0, -52, -16, 8, 0.8, 10.5, 4.4, null, o.seed + 11);
  if (!s) {
    for (let fl = 0; fl < 3; fl++) {
      const h0 = 13.4 + fl * 9.4;
      winBand(k, f.face.b1, 12, -49, 49, h0, h0 + 6.2, o.seed + fl * 11, { glass: '#3e6380', mullion: wall, step: 4.8 });
      winBand(k, f.face.b0, -20, -49, 49, h0, h0 + 6.2, o.seed + fl * 11 + 3, { glass: '#3e6380', mullion: wall, step: 5.2 });
      winBand(k, f.face.a1, 52, -17, 9, h0, h0 + 6.2, o.seed + fl * 11 + 5, { glass: '#3e6380', mullion: wall, step: 4.8 });
      winBand(k, f.face.a0, -52, -17, 9, h0, h0 + 6.2, o.seed + fl * 11 + 7, { glass: '#3e6380', mullion: wall, step: 4.8 });
    }
    k.box(...R(-10, 10, 12, 16), 9.6, 10.6, trim, '#6c7278', { mat: 'metal' });
  } else {
    const rows = [[14, 24.5], [27.5, 38]];
    k.wins(f.face.b1, 12, -50, 50, 11, rows, 5.2, { seed: o.seed + 13, frame: trim, cross: true, lit: 0.34 });
    k.wins(f.face.b0, -20, -50, 50, 11, [[2, 10], ...rows], 5.2, { seed: o.seed + 17, frame: trim, cross: true, lit: 0.28 });
    k.wins(f.face.a1, 52, -18, 10, 3, rows, 5, { seed: o.seed + 21, frame: trim, cross: true, lit: 0.3 });
    k.wins(f.face.a0, -52, -18, 10, 3, rows, 5, { seed: o.seed + 25, frame: trim, cross: true, lit: 0.3 });
    for (const h of [12.4, 26]) k.ledge(...R(-52, 52, -20, 12), h, trim, 0.35, 0.7);
  }
  flatRoof(k, ...R(-52.6, 52.6, -20.6, 12.6), H, 1.6, trim, s ? '#789b56' : '#8d9092');
  k.acUnit(...f.at(-24, -6), H + 0.3, 3.2);
  k.acUnit(...f.at(24, -6), H + 0.3, 3.2);
  k.lamp(...f.at(-46, 20));
  k.lamp(...f.at(46, 20));
  k.tree(...f.at(0, 20), 0.8, o.v);
}

/** Gewerbe 2 × 1 / 1 × 2, Stufe 3: Stil 0 = Breites Bürohochhaus/Bankzentrale, Stil 1 = Gestufter Terrassen-Büroblock. */
function com2x1Lv3(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const s = o.style & 1;
  const HA = 58, HB = 26;
  const gl = ['#436f94', '#39767a', '#51637a'][o.v];
  const trim = '#323840';
  k.flat(...R(-HA, HA, -HB, HB), '#d4cec1', 0.02, { snow: false });
  // Sockel
  k.box(...R(-52, 52, -20, 14), 0, 11, '#cfd4d8', '#8aa36d');
  k.storefront(f.face.b1, 14, -48, 48, 0.6, 9.6, 4.8, 0, o.seed);
  k.storefront(f.face.a1, 52, -16, 10, 0.6, 9.6, 4.8, null, o.seed + 3);
  k.storefront(f.face.a0, -52, -16, 10, 0.6, 9.6, 4.8, null, o.seed + 5);
  k.storefront(f.face.b0, -20, -48, 48, 0.6, 9.6, 4.8, null, o.seed + 7);
  k.box(...R(-14, 14, 14, 21), 8.8, 9.8, '#e0e3e6', '#e0e3e6', { mat: 'metal' });

  if (!s) {
    const H = 96;
    glassBox(k, ...R(-44, 44, -16, 10), 11, H, gl, o.seed + 11, { fl: 7.4, mullion: '#cbd4dc', band: '#dce3e8', step: 4.2 });
    k.box(...R(-40, 40, -14, 8), H, H + 5.5, '#cdd2d6', '#9ea3a8');
    k.team = true;
    k.wallBand(...R(-40.2, 40.2, -14.2, 8.2), H + 2.6, H + 4.6, '#888888');
    k.team = false;
    k.rod([...f.at(-22, -3), H + 5.5], [...f.at(-22, -3), H + 20], 1, '#5a6066');
    k.rod([...f.at(22, -3), H + 5.5], [...f.at(22, -3), H + 15], 0.9, '#5a6066');
  } else {
    const H1 = 56, H2 = 90;
    glassBox(k, ...R(-46, 46, -17, 10), 11, H1, shade(gl, 0.1), o.seed + 15, { fl: 7.5, mullion: '#dfd8ca', band: '#dfd8ca', step: 4.5 });
    glassBox(k, ...R(-42, 18, -16, 8), H1, H2, gl, o.seed + 25, { fl: 7.4, mullion: '#dfd8ca', band: '#dfd8ca', step: 4.2 });
    k.flat(...R(20, 44, -14, 8), '#739954', H1 + 0.12);
    k.bush(...f.at(32, -3), 0.65, o.v, H1 + 0.15);
    k.box(...R(-40, 16, -14, 6), H2, H2 + 5, trim, '#7d8287', { mat: 'metal' });
    k.team = true;
    k.wallBand(...R(-40.2, 16.2, -14.2, 6.2), H2 + 2.2, H2 + 4.2, '#888888');
    k.team = false;
  }
  for (const a of [-44, -36, 36, 44]) k.flagpole(...f.at(a, 22), 0, 15, '#888888', true);
}

// =========================================================================
// WOHNEN 2 × 2 (Stufen 1 … 3, je 2 Stile)
// =========================================================================

/** Wohnen 2 × 2, Stufe 1: Stil 0 = Schicke Park-Villa mit großem Pool & Garten, Stil 1 = Großes Landhaus-Anwesen. */
function res2x2Lv1(k, o) {
  const s = o.style & 1;
  const E = 58;
  k.flat(-E, E, -E, E, LAWN, 0.02);
  for (let u = -50; u < 50; u += 14) k.flat(u, u + 7, -E, E, LAWN2, 0.04);
  // Umfassende Hecke mit offener Einfahrt vorn rechts
  k.box(-E, E, -E, -E + 2.5, 0, 4.5, HEDGE, HEDGE, { mat: null });
  k.box(-E, -E + 2.5, -E, E, 0, 4.5, HEDGE, HEDGE, { mat: null });
  k.box(E - 2.5, E, -E, E, 0, 4.5, HEDGE, HEDGE, { mat: null });
  k.box(-E, 14, E - 2.5, E, 0, 4.5, HEDGE, HEDGE, { mat: null });

  if (!s) {
    // Stil 0: Schicke moderne Bauhaus-Park-Villa mit großem türkisem Pool, Holzdeck & Doppelgarage
    const wall = ['#f4f2ec', '#ede8dc', '#e8ebee'][o.v];
    const wood = ['#ba8854', '#9e6e42', '#7a6f64'][o.v];
    const trim = '#363c42';
    // Großzügige gepflasterte Einfahrt rechts
    k.flat(18, 50, -16, E, '#909394', 0.06, { snow: false });
    // Großes Holzdeck + langer Swimmingpool im Garten links vorn
    k.flat(-46, 12, 4, 44, '#b58b5c', 0.06, { mat: 'wood', snow: false });
    k.flat(-42, 4, 15, 38, '#dfd9ce', 0.08, { snow: false });
    k.flat(-40, 2, 17, 36, '#39b2cd', 0.12, { snow: false, gloss: 'glass', mat: null });
    k.flat(-38, 0, 19, 34, '#56c8e0', 0.14, { snow: false, gloss: 'glass', mat: null });
    // L-förmiges Erdgeschoss
    k.box(-46, 18, -46, 4, 0, 10.5, wall, wall, { top: false });
    k.plinth(-46, 18, -46, 4, '#5e6368', 1.2);
    winBand(k, 's', 4, -42, 14, 1.2, 9.4, o.seed, { glass: '#365872', mullion: trim, step: 5 });
    winBand(k, 'e', 18, -42, 0, 1.4, 9.2, o.seed + 3, { glass: '#365872', mullion: trim, step: 5 });
    winBand(k, 'n', -46, -40, 12, 2.2, 9, o.seed + 5, { glass: '#365872', mullion: trim, step: 6 });
    winBand(k, 'w', -46, -40, 0, 2.2, 9, o.seed + 7, { glass: '#365872', mullion: trim, step: 6 });
    // Auskragendes Obergeschoss mit Holzverkleidung & Dachterrasse
    k.box(-40, 12, -40, 10, 10.5, 20.5, wall, wall, { top: false });
    k.facePanel('s', 10, -4, 12, 11, 20, wood, 0.08, { mat: 'wood', snow: false });
    k.facePanel('e', 12, -40, 10, 11, 20, wood, 0.08, { mat: 'wood', snow: false });
    winBand(k, 's', 10, -37, -6, 12, 19, o.seed + 11, { glass: '#3c627e', mullion: trim, step: 4.8 });
    winBand(k, 'n', -40, -36, 8, 12, 19, o.seed + 13, { glass: '#3c627e', mullion: trim, step: 5.5 });
    winBand(k, 'w', -40, -36, 6, 12, 19, o.seed + 15, { glass: '#3c627e', mullion: trim, step: 5.5 });
    flatRoof(k, -40.8, 12.8, -40.8, 10.8, 20.5, 1.4, trim, '#9b9e9d');
    if (!k.coarse) k.solar(-32, 4, -32, -8, 21.2, 23.4);
    // Doppelgarage rechts & 2 schicke Autos
    k.box(18, 48, -44, -16, 0, 10, wall, '#84888c');
    k.facePanel('s', -16, 21, 33, 0, 7.8, '#464c52', 0.1, { mat: 'metal', snow: false });
    k.facePanel('s', -16, 35, 46, 0, 7.8, '#464c52', 0.1, { mat: 'metal', snow: false });
    k.car(27, 8, 'v', '#262b30');
    k.car(41, 16, 'v', '#f0eee8');
    // Pool-Pavillon & Bäume
    k.box(-46, -24, 40, 50, 0, 8, wood, trim, { mat: 'wood' });
    for (const [u, v, sc] of [[-50, -50, 1.1], [50, -50, 1.0], [-50, 48, 0.95], [10, 48, 0.9], [51, 36, 0.9]]) k.tree(u, v, sc, o.v + (u > 0 ? 1 : 0));
  } else {
    // Stil 1: Klassisch-modernes Landhaus-Anwesen mit großem Walmdach, Veranda, Gästehaus & Garten
    const wall = ['#f0e6d2', '#e8dfd0', '#e2d2b8'][o.v];
    const roof = ['#484f57', '#964735', '#3e544a'][o.v];
    k.flat(16, 48, -10, E, PAVE, 0.06, { snow: false });
    k.flat(-12, 16, 12, E, PATH, 0.06, { snow: false });
    k.box(-44, 18, -40, 12, 0, 19, wall, wall, { top: false });
    k.plinth(-44, 18, -40, 12, '#7b7468', 1.6);
    k.ledge(-44, 18, -40, 12, 9.8, '#f5f1e6', 0.4, 0.7);
    const rows = [[2.8, 8.4], [11.6, 17.2]];
    k.wins('s', 12, -40, 14, 5, rows, 4.2, { seed: o.seed, frame: '#f5f1e6', cross: true, lit: 0.3, skip: (i, r) => r === 0 && i === 2 });
    k.door('s', 12, -13, 4.6, 9, '#523424');
    // Säulen-Veranda vorn
    k.box(-25, -1, 12, 22, 0, 1.2, '#d9d2c4', '#cfc7b7');
    k.box(-25, -1, 12, 22, 9.6, 10.6, '#f2eee6', '#b8b1a2');
    if (!k.coarse) for (const u of [-23.5, -13, -2.5]) k.cyl(u, 20.8, 0.7, 1.2, 9.6, '#f2eee6', { n: 8 });
    k.wins('e', 18, -36, 8, 4, rows, 4, { seed: o.seed + 4, frame: '#f5f1e6', cross: true });
    k.wins('w', -44, -36, 8, 4, rows, 4, { seed: o.seed + 6, frame: '#f5f1e6', cross: true });
    k.wins('n', -40, -40, 14, 5, rows, 4, { seed: o.seed + 8, frame: '#f5f1e6', cross: true });
    k.hip(-44, 18, -40, 12, 19, 13, roof, 1.8);
    k.box(-28, -24.5, -24, -20.5, 22, 35, '#8a4c3a', '#633528', { mat: 'brick' });
    // Doppelgarage mit Walmdach rechts
    k.box(22, 48, -36, -10, 0, 10, wall, wall, { top: false });
    k.hip(22, 48, -36, -10, 10, 6.5, roof, 1.2);
    k.facePanel('s', -10, 26, 44, 0, 7.6, '#d6d4cc', 0.1, { mat: 'metal', snow: false });
    k.car(34, 12, 'v', CAR_COLORS[(o.seed + 2) % CAR_COLORS.length]);
    k.fountain(-36, 36, 6);
    for (const [u, v, sc] of [[-48, -48, 1.1], [48, -48, 1.0], [-48, 46, 0.95], [48, 44, 0.9]]) k.tree(u, v, sc, o.v + (u > 0 ? 2 : 0));
  }
}

/** Wohnen 2 × 2, Stufe 2: Stil 0 = Moderne Wohnanlage / Osiedle mit begrüntem Innenhof, Stil 1 = Sanierter Hofblock. */
function res2x2Lv2(k, o) {
  const s = o.style & 1;
  const E = 58;
  k.flat(-E, E, -E, E, LAWN, 0.02);
  // Begrünter Innenhof mit Gehwegen & kleinem Spielplatz
  k.flat(-18, 22, -12, 54, LAWN2, 0.04);
  k.flat(-5, 5, -14, 58, PAVE, 0.06, { snow: false });
  k.flat(-22, 22, 18, 26, PAVE, 0.06, { snow: false });

  if (!s) {
    // Stil 0: Moderne U-förmige Wohnanlage (Osiedle, 3 Geschosse + Staffelgeschoss)
    const wall = ['#f2eee6', '#e7e9ec', '#ece5d6'][o.v];
    const acc = ['#b68250', '#4d7c68', '#52789e'][o.v];
    const trim = '#3b4148';
    const H = 31;
    const wings = [[-52, 52, -52, -18], [-52, -20, -18, 42], [20, 52, -18, 42]];
    for (const [u0, u1, v0, v1] of wings) {
      k.box(u0, u1, v0, v1, 0, H, wall, wall, { top: false });
      k.wallBand(u0, u1, v0, v1, 0, 10, shade(wall, 0.1));
      k.plinth(u0, u1, v0, v1, '#686b6e', 1.2);
      const rows = [[2.6, 8.4], [12.2, 18.2], [22.2, 28.2]];
      k.wins('s', v1, u0 + 3, u1 - 3, Math.max(3, Math.round((u1 - u0) / 14)), rows, 4.4, { seed: o.seed + u0, frame: trim, lit: 0.3 });
      k.wins('n', v0, u0 + 3, u1 - 3, Math.max(3, Math.round((u1 - u0) / 14)), rows, 4.4, { seed: o.seed + u0 + 5, frame: trim, lit: 0.25 });
      k.wins('e', u1, v0 + 3, v1 - 3, Math.max(3, Math.round((v1 - v0) / 14)), rows, 4.4, { seed: o.seed + v0 + 9, frame: trim, lit: 0.28 });
      k.wins('w', u0, v0 + 3, v1 - 3, Math.max(3, Math.round((v1 - v0) / 14)), rows, 4.4, { seed: o.seed + v0 + 13, frame: trim, lit: 0.28 });
      flatRoof(k, u0 - 0.4, u1 + 0.4, v0 - 0.4, v1 + 0.4, H, 1.4, trim, '#89a366');
    }
    // Balkone zum Innenhof
    for (const h of [11, 21]) {
      k.balcony('s', -18, -14, 14, h, 3, acc);
      k.balcony('e', -20, -6, 32, h, 3, '#a0b8c8');
      k.balcony('w', 20, -6, 32, h, 3, '#a0b8c8');
    }
    // Sandkasten & Bäume im Innenhof
    k.box(-12, -2, 30, 40, 0, 1.4, '#8b6848', '#e4d098', { mat: 'wood' });
    k.tree(11, 36, 0.85, o.v);
    k.tree(-12, 4, 0.8, o.v + 1);
    k.car(-36, 51, 'u', CAR_COLORS[o.seed % CAR_COLORS.length]);
    k.car(36, 51, 'u', CAR_COLORS[(o.seed + 3) % CAR_COLORS.length]);
  } else {
    // Stil 1: Sanierter L-förmiger Hofblock mit Satteldach & Gauben (klassisch deutsch/polnisch)
    const wall = ['#e5cda2', '#d7a58e', '#c6d2bc'][o.v];
    const roof = ['#8f4835', '#4b525a', '#7c4e38'][o.v];
    const H = 30;
    k.box(-52, 52, -52, -16, 0, H, wall, wall, { top: false });
    k.box(-52, -16, -16, 46, 0, H, wall, wall, { top: false });
    k.wallBand(-52, 52, -52, -16, 0, 9, '#bdb3a0');
    k.wallBand(-52, -16, -16, 46, 0, 9, '#bdb3a0');
    const rows = [[2.8, 8], [11.6, 17.6], [21.2, 27.2]];
    k.wins('s', -16, -14, 48, 5, rows, 3.8, { seed: o.seed, frame: '#f5f1e6', cross: true, lit: 0.3 });
    k.wins('n', -52, -48, 48, 8, rows, 3.8, { seed: o.seed + 3, frame: '#f5f1e6', cross: true });
    k.wins('e', -16, -12, 42, 4, rows, 3.8, { seed: o.seed + 6, frame: '#f5f1e6', cross: true, lit: 0.3 });
    k.wins('w', -52, -48, 42, 7, rows, 3.8, { seed: o.seed + 9, frame: '#f5f1e6', cross: true });
    k.gable('u', -52, 52, -52, -16, H, 12, roof, wall);
    k.gable('v', -52, -16, -16, 46, H, 12, roof, wall);
    k.tree(22, 18, 1.05, o.v);
    k.tree(40, 38, 0.9, o.v + 2);
    k.tree(4, 38, 0.85, o.v + 1);
  }
}

/** Wohnen 2 × 2, Stufe 3: Stil 0 = Winkel-Plattenbau (7-geschossige Sozialbau-Wohnsiedlung), Stil 1 = Modernes Wohnturm-Ensemble. */
function res2x2Lv3(k, o) {
  const s = o.style & 1;
  const E = 58;
  k.flat(-E, E, -E, E, LAWN, 0.02);

  if (!s) {
    // Stil 0: L-förmiger 7-geschossiger Sozialbau-Plattenbau (Polen/Ostdeutschland) mit grünem Hof, Spielplatz & Wandbild
    const wall = ['#e6ded0', '#dae1db', '#dfe1e3'][o.v];
    const acc = ['#c96f42', '#4c8b72', '#4b7aa8'][o.v];
    const FL = 7, FH = 9, B0 = 4, H = B0 + FL * FH; // 67
    k.flat(-14, 52, -12, 52, LAWN2, 0.04);
    k.flat(22, 56, 38, 56, '#7f8285', 0.05, { snow: false }); // Parkbucht
    const wings = [[-52, 50, -52, -18], [-52, -18, -18, 48]];
    const rows = Array.from({ length: FL }, (_, f) => [B0 + f * FH + 2.2, B0 + f * FH + 6.8]);
    for (const [u0, u1, v0, v1] of wings) {
      k.box(u0, u1, v0, v1, 0, H, wall, wall, { top: false });
      k.wallBand(u0, u1, v0, v1, 0, B0, '#7c7b75');
      for (let f = 1; f < FL; f++) k.ledge(u0, u1, v0, v1, B0 + f * FH, '#a09d95', 0.1, 0.3);
      flatRoof(k, u0 - 0.5, u1 + 0.5, v0 - 0.5, v1 + 0.5, H, 1.5, '#a8a59c', '#82807a');
    }
    // Sanierungs-Farbflächen + Fenster + Treppenhauskerne + Loggien
    k.facePanel('s', -18, -16, 50, H - 9, H, acc, 0.05, { snow: false });
    k.facePanel('e', -18, -16, 48, H - 9, H, acc, 0.05, { snow: false });
    k.wins('s', -18, -14, 48, 6, rows, 4.4, { seed: o.seed, frame: false, lit: 0.3 });
    k.wins('n', -52, -48, 48, 9, rows, 4.4, { seed: o.seed + 5, frame: false, lit: 0.25 });
    k.wins('e', -18, -14, 46, 6, rows, 4.4, { seed: o.seed + 11, frame: false, lit: 0.3 });
    k.wins('w', -52, -48, 46, 9, rows, 4.4, { seed: o.seed + 17, frame: false, lit: 0.25 });
    // Treppenhäuser im Winkel & an beiden Flügeln
    for (const u of [4, 34]) {
      k.box(u - 4, u + 4, -18, -16.4, 0, H + 4, '#c7c3b8', '#a3a097', { mat: 'concrete' });
      for (let f = 0; f < FL; f++) k.facePanel('s', -16.4, u - 2.2, u + 2.2, B0 + f * FH + 3, B0 + f * FH + 7.6, '#5a7f99', 0.08, { win: 0.4, snow: false, gloss: 'glass' });
    }
    for (let f = 1; f < FL; f++) {
      const h = B0 + f * FH + 0.5;
      k.balcony('s', -18, 12, 26, h, 2.8, f % 2 ? acc : '#eae6dd');
      k.balcony('e', -18, 4, 24, h, 2.8, f % 2 ? '#eae6dd' : acc);
    }
    // Geometrisches Wandbild am Südgiebel (wie in Łódź)
    if (!k.coarse) {
      k.facePanel('s', 48, -48, -22, 16, 56, '#f0ebe0', 0.08, { snow: false });
      k.facePanel('s', 48, -46, -32, 18, 38, '#2f6a9a', 0.12, { snow: false });
      k.facePanel('s', 48, -38, -24, 32, 52, '#e0b23a', 0.14, { snow: false });
      k.facePanel('s', 48, -44, -30, 42, 54, '#c0442f', 0.16, { snow: false });
    }
    // Spielplatz, Bäume & Autos im Hof
    k.box(4, 18, 10, 24, 0, 1.4, '#8b6848', '#e4d098', { mat: 'wood' });
    k.tree(36, 6, 1.0, o.v);
    k.tree(0, 38, 0.95, o.v + 1);
    k.car(30, 46, 'u', CAR_COLORS[(o.seed + 1) % CAR_COLORS.length]);
    k.car(44, 46, 'u', CAR_COLORS[(o.seed + 4) % CAR_COLORS.length]);
  } else {
    // Stil 1: Zwei moderne Wohntürme auf begrüntem Sockel / Tiefgaragendeck
    const brick = ['#964d3c', '#7c4539', '#6e6a65'][o.v];
    const upper = ['#f2eee6', '#e6e9ec', '#ebe3d4'][o.v];
    const trim = '#353b42';
    k.flat(-E, E, -E, E, PAVE, 0.02, { snow: false });
    // Begrünter Sockel
    k.box(-52, 52, -52, 46, 0, 9.5, brick, '#7a9e56', { mat: 'brick' });
    k.storefront('s', 46, -42, 42, 0.6, 8, 5, 0, o.seed);
    // Zwei versetzte moderne Wohntürme (68h und 58h)
    const towers = [[-46, -4, -46, 4, 72], [4, 46, -12, 38, 60]];
    for (const [u0, u1, v0, v1, H] of towers) {
      k.box(u0, u1, v0, v1, 9.5, H, upper, upper, { top: false });
      const fls = Math.floor((H - 10) / 10);
      const rows = Array.from({ length: fls }, (_, f) => [12 + f * 10, 18.5 + f * 10]);
      k.wins('s', v1, u0 + 3, u1 - 3, 4, rows, 4.6, { seed: o.seed + u0, frame: trim, lit: 0.32 });
      k.wins('n', v0, u0 + 3, u1 - 3, 4, rows, 4.6, { seed: o.seed + u0 + 3, frame: trim, lit: 0.26 });
      k.wins('e', u1, v0 + 3, v1 - 3, 4, rows, 4.6, { seed: o.seed + v0 + 7, frame: trim, lit: 0.3 });
      k.wins('w', u0, v0 + 3, v1 - 3, 4, rows, 4.6, { seed: o.seed + v0 + 11, frame: trim, lit: 0.28 });
      for (let f = 1; f < fls; f++) k.balcony('s', v1, u0 + 4, u0 + 22, 11 + f * 10, 3.2, '#9eb7c7');
      flatRoof(k, u0 - 0.5, u1 + 0.5, v0 - 0.5, v1 + 0.5, H, 1.5, trim, '#7aa456');
    }
    for (const [u, v] of [[-26, 26], [26, -30], [-10, 36]]) k.bush(u, v, 0.75, o.v, 9.6);
    k.tree(-48, 52, 0.85, o.v);
    k.tree(48, 52, 0.85, o.v + 1);
  }
}

// =========================================================================
// WOHNEN 2 × 1 / 1 × 2 (Stufen 1 … 3, je 2 Stile)
// =========================================================================

/** Wohnen 2 × 1 / 1 × 2, Stufe 1: Stil 0 = Moderne Reihenhaus-Zeile (4 Einheiten), Stil 1 = Doppel-Stadtvillen. */
function res2x1Lv1(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const s = o.style & 1;
  const HA = 58, HB = 26;
  k.flat(...R(-HA, HA, -HB, HB), LAWN, 0.02);

  if (!s) {
    // 4 moderne Reihenhäuser nebeneinander
    const cols = ['#f0eadc', '#dde2e5', '#e4cfb8', '#d7e0d4'];
    const roof = ['#3e444b', '#9c4c38', '#4f555c'][o.v];
    const H = 16.5;
    for (let i = 0; i < 4; i++) {
      const a0 = -50 + i * 25;
      const a1 = a0 + 25;
      const am = (a0 + a1) / 2;
      const wall = cols[(o.v + i) % 4];
      k.box(...R(a0, a1, -15, 7), 0, H, wall, wall, { top: false });
      k.plinth(...R(a0, a1, -15, 7), '#6c6e70', 1.2);
      k.door(f.face.b1, 7, a0 + 6.5, 3.4, 8, ['#364c66', '#6b362e', '#345a46', '#464a4f'][i]);
      k.winsAt(f.face.b1, 7, [a0 + 16.5], [[2.8, 8.2]], 4.4, { seed: o.seed + i, frame: '#3d4248', lit: 0.28 });
      k.winsAt(f.face.b1, 7, [a0 + 7.5, a0 + 17.5], [[10.4, 15]], 3.6, { seed: o.seed + i + 7, frame: '#3d4248', lit: 0.28 });
      k.winsAt(f.face.b0, -15, [am - 5, am + 5], [[2.8, 8.2], [10.4, 15]], 3.8, { seed: o.seed + i + 15, frame: '#3d4248' });
      k.flat(...R(a0 + 4.5, a0 + 8.5, 7, HB), PAVE, 0.06, { snow: false });
      if (!k.coarse) k.box(...R(a0 + 11, a1 - 2, HB - 3, HB - 1), 0, 2.6, HEDGE, HEDGE, { mat: null });
    }
    k.gable(f.axis, ...R(-50, 50, -15, 7), H, 9.5, roof, '#e8e4da');
    k.tree(...f.at(-54, -20), 0.85, o.v);
    k.tree(...f.at(54, -20), 0.85, o.v + 1);
  } else {
    // Zwei schicke moderne Stadtvillen nebeneinander mit Carports
    const wall = ['#f2eee6', '#e7e8ea', '#ece3d2'][o.v];
    const roof = ['#3c4248', '#4e5258', '#8a4836'][o.v];
    for (const off of [-28, 28]) {
      k.flat(...R(off + 11, off + 22, -10, HB), '#888b8d', 0.06, { snow: false });
      k.box(...R(off - 20, off + 10, -16, 8), 0, 17, wall, wall, { top: false });
      k.plinth(...R(off - 20, off + 10, -16, 8), '#686b6e', 1.2);
      k.winsAt(f.face.b1, 8, [off - 12, off + 3], [[2.4, 8.2], [10.4, 15.6]], 4, { seed: o.seed + off, frame: '#3d4248', lit: 0.28 });
      k.door(f.face.b1, 8, off - 4.5, 3.6, 8.4, '#3a4650');
      k.winsAt(f.face.b0, -16, [off - 12, off - 4, off + 4], [[2.4, 8.2], [10.4, 15.6]], 3.6, { seed: o.seed + off + 5, frame: '#3d4248' });
      k.hip(...R(off - 20, off + 10, -16, 8), 17, 8, roof, 1.5);
      k.car(...f.at(off + 16.5, 13), f.cross, CAR_COLORS[(o.seed + (off > 0 ? 3 : 1)) % CAR_COLORS.length]);
    }
    k.tree(...f.at(-53, 19), 0.85, o.v);
    k.tree(...f.at(0, 19), 0.8, o.v + 2);
  }
}

/** Wohnen 2 × 1 / 1 × 2, Stufe 2: Stil 0 = Sozialbau-Wohnblock (4-geschossiger Riegel), Stil 1 = Klinker-Wohnzeile. */
function res2x1Lv2(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const s = o.style & 1;
  const HA = 58, HB = 26;
  k.flat(...R(-HA, HA, -HB, HB), LAWN, 0.02);

  if (!s) {
    // Langer 4-geschossiger Sozialbau-Plattenbau-Riegel mit 2 Treppenhäusern
    const wall = ['#e8dfd0', '#dce2da', '#e5ded6'][o.v];
    const acc = ['#d58448', '#568c72', '#527da8'][o.v];
    const H = 40;
    k.flat(...R(-HA, HA, 14, HB), '#848789', 0.04, { snow: false });
    k.box(...R(-52, 52, -18, 10), 0, H, wall, wall, { top: false });
    k.wallBand(...R(-52, 52, -18, 10), 0, 4, '#888680');
    k.facePanel(f.face.b1, 10, -52, 52, H - 4.2, H, acc, 0.05, { snow: false });
    for (const h of [12, 21, 30]) k.ledge(...R(-52, 52, -18, 10), h, '#b0aca3', 0.1, 0.32);
    const rows = [[5.2, 9.8], [14.2, 18.8], [23.2, 27.8], [32.2, 36.8]];
    // 2 Treppenhauskerne
    for (const st of [-24, 24]) {
      k.box(...R(st - 4.2, st + 4.2, 10, 11.4), 0, H + 3, '#c7c3b8', '#a3a097', { mat: 'concrete' });
      for (let fl = 0; fl < 3; fl++) k.facePanel(f.face.b1, 11.4, st - 2.2, st + 2.2, 10 + fl * 9, 16 + fl * 9, '#5e849e', 0.08, { win: 0.45, snow: false, gloss: 'glass' });
      k.door(f.face.b1, 11.4, st, 3.4, 7.6, '#434a50');
      k.box(...R(st - 4.8, st + 4.8, 11.4, 14.8), 7.8, 8.8, '#b9b6ae', '#a4a199', { mat: 'concrete' });
    }
    const cols = [-44, -36, -12, -4, 4, 12, 36, 44];
    k.winsAt(f.face.b1, 10, cols, rows, 4.2, { seed: o.seed, frame: false, lit: 0.28 });
    for (let fl = 1; fl < 4; fl++) {
      const h = 4 + fl * 9;
      k.balcony(f.face.b1, 10, -48, -33, h, 2.8, fl % 2 ? acc : '#e9e5dc');
      k.balcony(f.face.b1, 10, -14, 14, h, 2.8, fl % 2 ? '#e9e5dc' : acc);
      k.balcony(f.face.b1, 10, 33, 48, h, 2.8, fl % 2 ? acc : '#e9e5dc');
    }
    k.wins(f.face.b0, -18, -48, 48, 9, rows, 4.2, { seed: o.seed + 13, frame: false, lit: 0.24 });
    flatRoof(k, ...R(-52.5, 52.5, -18.5, 10.5), H, 1.4, '#a8a59d', '#84827c');
    for (const a of [-42, 0, 42]) k.car(...f.at(a, 20), f.axis, CAR_COLORS[(o.seed + Math.abs(a)) % CAR_COLORS.length]);
    k.tree(...f.at(-54, -21), 0.85, o.v);
    k.tree(...f.at(54, -21), 0.85, o.v + 1);
  } else {
    // Stil 1: Moderne Klinker- & Putz-Wohnzeile (3 Geschosse + Staffelgeschoss)
    const brick = ['#964d3c', '#7c4539', '#a66242'][o.v];
    const upper = ['#f2eee6', '#e6e8ea', '#ebe3d4'][o.v];
    const trim = '#383e45';
    const H = 31;
    k.flat(...R(-HA, HA, 12, HB), PAVE, 0.04, { snow: false });
    k.box(...R(-52, 52, -18, 12), 0, H, upper, upper, { top: false });
    k.wallBand(...R(-52, 52, -18, 12), 0, 11, brick);
    const rows = [[2.6, 8.6], [12.6, 18.6], [22.4, 28.4]];
    k.wins(f.face.b1, 12, -49, 49, 9, rows, 4.4, { seed: o.seed + 3, frame: trim, lit: 0.3 });
    k.wins(f.face.b0, -18, -49, 49, 9, rows, 4.4, { seed: o.seed + 9, frame: trim, lit: 0.26 });
    k.wins(f.face.a1, 52, -15, 9, 3, rows, 4, { seed: o.seed + 15, frame: trim, lit: 0.26 });
    k.wins(f.face.a0, -52, -15, 9, 3, rows, 4, { seed: o.seed + 19, frame: trim, lit: 0.26 });
    for (const h of [11.6, 21.4]) {
      k.balcony(f.face.b1, 12, -44, -22, h, 3, '#9bb5c4');
      k.balcony(f.face.b1, 12, 22, 44, h, 3, '#9bb5c4');
    }
    flatRoof(k, ...R(-52.5, 52.5, -18.5, 12.5), H, 1.4, trim, '#8ea466');
    k.box(...R(-38, 38, -14, 5), H, H + 9, upper, upper, { top: false });
    winBand(k, f.face.b1, 5, -34, 34, H + 1.5, H + 7.6, o.seed + 25, { glass: '#3c607c', mullion: trim, step: 5 });
    flatRoof(k, ...R(-38.6, 38.6, -14.6, 5.6), H + 9, 1.2, trim, '#8b8f93');
    k.tree(...f.at(-50, 20), 0.85, o.v);
    k.tree(...f.at(50, 20), 0.85, o.v + 2);
  }
}

/** Wohnen 2 × 1 / 1 × 2, Stufe 3: Stil 0 = Großer 7-geschossiger Plattenbau-Riegel (mit Wandbild), Stil 1 = Moderner Wohnriegel. */
function res2x1Lv3(k, o) {
  const f = frame(o.pw >= o.ph ? 'u' : 'v');
  const R = f.R;
  const s = o.style & 1;
  const HA = 58, HB = 26;
  k.flat(...R(-HA, HA, -HB, HB), LAWN, 0.02);

  if (!s) {
    // Großer 7-geschossiger Sozialbau-Plattenbau-Riegel (wie in Warschau / Łódź / Berlin-Marzahn)
    const wall = ['#e5ddd0', '#d8dfda', '#dfe0e2'][o.v];
    const acc = ['#c86f42', '#4d8a72', '#4c79a8'][o.v];
    const FL = 7, FH = 9.2, B0 = 4, H = B0 + FL * FH; // 68.4
    k.flat(...R(-HA, HA, 14, HB), '#7e8184', 0.04, { snow: false });
    k.box(...R(-52, 52, -18, 10), 0, H, wall, wall, { top: false });
    k.wallBand(...R(-52, 52, -18, 10), 0, B0, '#7c7b75');
    k.facePanel(f.face.b1, 10, -52, 52, H - 9.5, H, acc, 0.05, { snow: false });
    for (let fl = 1; fl < FL; fl++) k.ledge(...R(-52, 52, -18, 10), B0 + fl * FH, '#9e9b93', 0.1, 0.3);
    const rows = Array.from({ length: FL }, (_, fl) => [B0 + fl * FH + 2.2, B0 + fl * FH + 7]);
    for (const st of [-24, 24]) {
      k.box(...R(st - 4.4, st + 4.4, 10, 12), 0, H + 5, '#c7c3b8', '#a3a097', { mat: 'concrete' });
      for (let fl = 0; fl < FL; fl++) k.facePanel(f.face.b1, 12, st - 2.2, st + 2.2, B0 + fl * FH + 3, B0 + fl * FH + 7.8, '#5a7f99', 0.08, { win: 0.4, snow: false, gloss: 'glass' });
      k.door(f.face.b1, 12, st, 3.6, 7.6, '#3e4449');
      k.box(...R(st - 5, st + 5, 12, 15.6), 8, 9, '#b9b6ae', '#a3a098', { mat: 'concrete' });
    }
    const cols = [-44, -36, -12, -4, 4, 12, 36, 44];
    k.winsAt(f.face.b1, 10, cols, rows, 4.2, { seed: o.seed, frame: false, lit: 0.3 });
    for (let fl = 1; fl < FL; fl++) {
      const h = B0 + fl * FH + 0.5;
      k.balcony(f.face.b1, 10, -48, -33, h, 2.8, fl % 2 ? acc : '#eae6dd');
      k.balcony(f.face.b1, 10, -14, 14, h, 2.8, fl % 2 ? '#eae6dd' : acc);
      k.balcony(f.face.b1, 10, 33, 48, h, 2.8, fl % 2 ? acc : '#eae6dd');
    }
    k.wins(f.face.b0, -18, -48, 48, 9, rows, 4.2, { seed: o.seed + 19, frame: false, lit: 0.26 });
    // Wandbild am fensterlosen Giebel a1
    if (!k.coarse) {
      k.facePanel(f.face.a1, 52, -14, 6, 16, 58, '#f1ede0', 0.08, { snow: false });
      k.facePanel(f.face.a1, 52, -12, -1, 18, 38, '#2f6a9a', 0.12, { snow: false });
      k.facePanel(f.face.a1, 52, -5, 4, 34, 54, '#e0b23a', 0.14, { snow: false });
      k.facePanel(f.face.a1, 52, -10, 0, 44, 56, '#c0442f', 0.16, { snow: false });
    }
    flatRoof(k, ...R(-52.5, 52.5, -18.5, 10.5), H, 1.5, '#a8a59c', '#82807a');
    for (const a of [-42, 0, 42]) k.car(...f.at(a, 20), f.axis, CAR_COLORS[(o.seed + Math.abs(a) + 2) % CAR_COLORS.length]);
    k.tree(...f.at(-54, -21), 0.85, o.v);
  } else {
    // Stil 1: Moderner 6-geschossiger Neubau-Wohnriegel (Holz, Klinker, Glasbalkone, Solar-Gründach)
    const wall = ['#f2eee6', '#e6e9ec', '#ece4d6'][o.v];
    const wood = ['#ba8752', '#a06f42', '#706b65'][o.v];
    const trim = '#363c42';
    const H = 62;
    k.flat(...R(-HA, HA, 13, HB), PAVE, 0.04, { snow: false });
    k.box(...R(-52, 52, -18, 12), 0, H, wall, wall, { top: false });
    k.wallBand(...R(-52, 52, -18, 12), 0, 11, '#8c4c3b');
    k.storefront(f.face.b1, 12, -32, 32, 0.6, 9, 4.6, 0, o.seed + 5);
    const rows = [[13.5, 20], [23.5, 30], [33.5, 40], [43.5, 50], [53.5, 60]];
    k.wins(f.face.b1, 12, -49, 49, 9, rows, 4.6, { seed: o.seed + 7, frame: trim, lit: 0.32 });
    k.wins(f.face.b0, -18, -49, 49, 9, [[2.6, 9], ...rows], 4.6, { seed: o.seed + 13, frame: trim, lit: 0.28 });
    k.wins(f.face.a1, 52, -15, 9, 3, [[2.6, 9], ...rows], 4.2, { seed: o.seed + 19, frame: trim, lit: 0.28 });
    k.wins(f.face.a0, -52, -15, 9, 3, [[2.6, 9], ...rows], 4.2, { seed: o.seed + 23, frame: trim, lit: 0.28 });
    k.facePanel(f.face.b1, 12, -12, 12, 12, H - 1, wood, 0.05, { mat: 'wood', snow: false });
    for (const h of [22, 32, 42, 52]) {
      k.balcony(f.face.b1, 12, -46, -16, h, 3.2, '#9eb7c7');
      k.balcony(f.face.b1, 12, 16, 46, h, 3.2, '#9eb7c7');
    }
    flatRoof(k, ...R(-52.5, 52.5, -18.5, 12.5), H, 1.5, trim, '#7aa456');
    if (!k.coarse) {
      const [u0, u1, v0, v1] = R(-36, 36, -12, 4);
      k.solar(u0, u1, v0, Math.min(8, v1 - v0), H + 0.6, H + 2.8);
    }
    k.tree(...f.at(-50, 20), 0.85, o.v);
    k.tree(...f.at(50, 20), 0.85, o.v + 1);
  }
}

// ---------- Zuordnung & Zwischenspeicher ----------

const cache = new Map();

function pickBuilder(ck, lv, pw, ph) {
  const area = pw * ph;
  if (ck === 'com') {
    if (area >= 32) return comMallLarge;
    if (area >= 16) return comMallMedium;
    if (area >= 4) return [com2x2Lv1, com2x2Lv2, com2x2Lv3][lv - 1];
    return [com2x1Lv1, com2x1Lv2, com2x1Lv3][lv - 1];
  }
  if (ck === 'res') {
    if (area >= 4) return [res2x2Lv1, res2x2Lv2, res2x2Lv3][lv - 1];
    return [res2x1Lv1, res2x1Lv2, res2x1Lv3][lv - 1];
  }
  return null;
}

/** Höhe für Schild und Rauch über einem zusammengelegten Gebäude. */
export function townPlotTall(ck, level, pw, ph) {
  const lv = clampLv(level);
  const area = pw * ph;
  if (ck === 'com') {
    if (area >= 32) return [0, 38, 48, 58][lv];
    if (area >= 16) return [0, 32, 42, 52][lv];
    if (area >= 4) return [0, 24, 58, 134][lv];
    return [0, 24, 48, 110][lv];
  }
  if (ck === 'res') {
    if (area >= 4) return [0, 34, 44, 80][lv];
    return [0, 28, 46, 78][lv];
  }
  return 44;
}

export function townPlotKey(ck, level, pw, ph, style, variant) {
  return `${ck}|${clampLv(level)}|${pw}x${ph}|s${style & 1}|v${variant % 3}`;
}

export function townPlotGeometry(ck, level, pw, ph, style, variant, coarse = false) {
  const lv = clampLv(level);
  const fn = pickBuilder(ck, lv, pw, ph);
  if (!fn) return null;
  const base = townPlotKey(ck, lv, pw, ph, style, variant);
  const key = coarse ? `${base}|c` : base;
  let g = cache.get(key);
  if (!g) {
    const k = new Kit3D({ coarse });
    const v = variant % 3;
    const st = style & 1;
    fn(k, { lv, pw, ph, style: st, v, seed: v * 17 + st * 53 + pw * 7 + ph * 11 });
    g = k.geometry();
    cache.set(key, g);
  }
  return g;
}
