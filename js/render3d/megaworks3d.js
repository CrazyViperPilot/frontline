// Megawerke in 3D aus dem Baukasten (kit3d.js), Paket „Megawerk“: fünf eigene 4 × 4-Industriekombinate (BM, Stahl, Munition,
// Raffinerie, Kerosin), klar größer und detailreicher als die 2 × 2-Stufe-3-Werke (works3d.js), mit unverwechselbarer Silhouette
// aus der Ferne. Örtliche Koordinaten ab der Mitte des 4 × 4-Quadrats (±128, bemalt ±122), h = Höhe (Welt-px).
// Teamfarbe je Instanz (k.team = true → instanceColor), Materialfotos, Fenster und Arbeitslichter nachts hell (GLOW_NIGHT),
// rote Flugwarnlichter auf hohen Türmen/Kaminen, Glut und Fackeln selbstleuchtend (emit), Schnee über den Shader.
// Dampf, Rauch und Funken liefert megaWorksFx() für fx3d.js.
import { Kit3D, GLOW_NIGHT } from './kit3d.js';
import { WORKS_PAL } from '../render/works.js';
import { MEGA_TALL } from '../render/cityspec.js';
import { ASPH, DECK, GLASS, SILL, shade, tint } from '../render/isokit.js';
import { wallMat } from '../render/materials.js';
import { sawRoof, gate3d, lorry3d, tank3d, bund3d, pallet3d, forklift3d, walls3d, strip3d } from './works3d.js';

const { CONCRETE, GRAVEL, BRICK, BRICKS, RUST, TANK, PIPE, GRASS, BRASS, OLIVE, HOT, COAL, BLUE, KTANK } = WORKS_PAL;
const TEAM0 = '#3a6fb3'; // Platzhalter für Teamfarbe (Instanz färbt über instanceColor)
const BEACON_RED = '#ff4a3a';
const E = 122; // bemalte Fläche ±E innerhalb des 4 × 4-Quadrats (±128)
const TAU = Math.PI * 2;

export const MEGA_WORKS_KINDS = Object.keys(MEGA_TALL);

// ---------- Gemeinsame Bauteile ----------

/** Schneefreie Bodenfläche (Pflaster, Asphalt, Schotter), jede Schicht eine Spur höher. */
function fl(k, u0, u1, v0, v1, col) {
  k.fh += 0.012;
  k.flat(u0, u1, v0, v1, col, k.fh, { bare: true, mat: null });
}

/** Rasenfläche (nimmt im Winter Schnee an). */
function grass(k, u0, u1, v0, v1) {
  k.fh += 0.012;
  k.flat(u0, u1, v0, v1, GRASS, k.fh, { mat: null });
}

const ground = (k, col) => fl(k, -E, E, -E, E, col);

/** Rotes Flugwarnlicht (nachts hell, GLOW_NIGHT) auf Höhe h. */
function beacon(k, u, v, h, s = 1.15) {
  k.box(u - s, u + s, v - s, v + s, h, h + 2 * s, BEACON_RED, BEACON_RED, { mat: null, win: GLOW_NIGHT, snow: false, gloss: 'matte' });
}

/** Hoher Flutlichtmast für den Werkshof (nachts leuchtender Scheinwerferkopf). */
function floodMast(k, u, v, H = 22) {
  k.rod([u, v, 0], [u, v, H], 1.1, '#4e545b');
  k.box(u - 2.6, u + 2.6, v - 1.4, v + 1.4, H - 0.6, H + 0.9, '#3e444a', '#555c63', { mat: null, snow: false });
  k.box(u - 2.2, u + 2.2, v - 1.1, v + 1.1, H - 1.4, H - 0.5, '#f6e7a8', '#f6e7a8', { mat: null, win: GLOW_NIGHT, snow: false, gloss: 'matte' });
}

/** Gleisbett mit Schwellen und zwei Stahlschienen entlang u (bei v) oder v (bei u). */
function railTrack(k, axis, a0, a1, c) {
  if (axis === 'u') {
    fl(k, a0, a1, c - 4.2, c + 4.2, '#7b7369');
    if (!k.coarse) {
      for (let a = a0 + 2; a <= a1 - 2; a += 4.2) k.flat(a - 0.65, a + 0.65, c - 3.3, c + 3.3, '#524436', k.fh + 0.02, { bare: true, mat: null });
    }
    for (const d of [-1.8, 1.8]) k.box(a0, a1, c + d - 0.35, c + d + 0.35, 0.1, 0.75, '#474c52', '#707780', { mat: null, snow: false });
  } else {
    fl(k, c - 4.2, c + 4.2, a0, a1, '#7b7369');
    if (!k.coarse) {
      for (let a = a0 + 2; a <= a1 - 2; a += 4.2) k.flat(c - 3.3, c + 3.3, a - 0.65, a + 0.65, '#524436', k.fh + 0.02, { bare: true, mat: null });
    }
    for (const d of [-1.8, 1.8]) k.box(c + d - 0.35, c + d + 0.35, a0, a1, 0.1, 0.75, '#474c52', '#707780', { mat: null, snow: false });
  }
}

/** Güterwagen auf Schienen entlang u: Typ 'flat' (Ziegel/Stahl), 'hopper' (Erz/Kohle), 'box' (Munition). */
function railcar(k, u, v, type = 'flat', loadCol = BRICKS) {
  for (const a of [-7.5, 7.5]) k.box(u + a - 2.4, u + a + 2.4, v - 2, v + 2, 0.5, 2.2, '#35383c', '#35383c', { mat: null, snow: false });
  k.box(u - 11.2, u + 11.2, v - 3.1, v + 3.1, 2.1, 3.1, '#4c5157', '#5a6066', { mat: null });
  if (type === 'box') {
    k.box(u - 10.6, u + 10.6, v - 3, v + 3, 3.1, 9.6, '#566144', '#4a533c', { mat: 'metal' });
    k.team = true;
    k.wallBand(u - 10.6, u + 10.6, v - 3, v + 3, 7.2, 8.3, TEAM0);
    k.team = false;
  } else if (type === 'hopper') {
    k.box(u - 10.2, u + 10.2, v - 2.9, v + 2.9, 3.1, 7.8, '#584b42', '#68584d', { mat: 'metal' });
    k.box(u - 9.4, u + 9.4, v - 2.3, v + 2.3, 7.8, 8.9, loadCol, loadCol, { mat: 'gravel' });
  } else {
    for (const a of [-6.8, 0, 6.8]) k.box(u + a - 2.7, u + a + 2.7, v - 2.4, v + 2.4, 3.1, 6.8, loadCol, tint(loadCol, 0.12), { mat: null });
  }
}

/** Torpedowagen (Flüssigeisen) auf Schienen entlang u. */
function torpedoCar(k, u, v) {
  for (const a of [-8.5, 8.5]) k.box(u + a - 2.6, u + a + 2.6, v - 2.1, v + 2.1, 0.5, 2.3, '#33363a', '#33363a', { mat: null, snow: false });
  k.hcyl('u', u - 8.8, u + 8.8, v, 5.4, 3.4, '#6d5749', k.coarse ? 8 : 12);
  k.ring(u, v, 1.7, 8.85, HOT, 10, { emit: true, mat: null });
}

/** Schräges geschlossenes Förderband auf Stahlstützen von (u0,v0,h0) nach (u1,v1,h1). */
function conveyor(k, a, b, w = 3.2, col = '#7a838c') {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  const ht = 2.6;
  const P = (p, s, dz) => [p[0] + nx * s, p[1] + ny * s, p[2] + dz];
  k.poly([P(a, -1, ht), P(b, -1, ht), P(b, 1, ht), P(a, 1, ht)], tint(col, 0.15), { mat: 'metal', n: [0, 0, 1] });
  k.poly([P(a, 1, 0), P(b, 1, 0), P(b, 1, ht), P(a, 1, ht)], col, { mat: 'metal', snow: false, n: [nx, ny, 0] });
  k.poly([P(a, -1, 0), P(a, -1, ht), P(b, -1, ht), P(b, -1, 0)], shade(col, 0.12), { mat: 'metal', snow: false, n: [-nx, -ny, 0] });
  const steps = Math.max(2, Math.round(len / 24));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a[0] + dx * t;
    const y = a[1] + dy * t;
    const z = a[2] + (b[2] - a[2]) * t;
    if (z > 3) {
      k.rod([x + nx * 0.85, y + ny * 0.85, 0], [x + nx * 0.85, y + ny * 0.85, z], 0.9, '#4c5258');
      k.rod([x - nx * 0.85, y - ny * 0.85, 0], [x - nx * 0.85, y - ny * 0.85, z], 0.9, '#4c5258');
    }
  }
}

/** Portalkran über [u0,u1]×[v0,v1] auf Höhe H (gelb mit Team-Streifen am Träger). */
function gantryCrane(k, u0, u1, v0, v1, H = 26) {
  const cr = '#d9a426';
  for (const u of [u0 + 2, u1 - 2]) {
    for (const v of [v0 + 2, v1 - 2]) {
      k.rod([u, v, 0], [u, v, H], 1.5, cr);
    }
    k.rod([u, v0 + 2, H], [u, v1 - 2, H], 1.6, cr);
  }
  const um = (u0 + u1) / 2;
  k.box(um - 3, um + 3, v0, v1, H - 1.5, H + 2.4, cr, tint(cr, 0.15), { mat: 'metal' });
  k.team = true;
  k.wallBand(um - 3, um + 3, v0, v1, H + 0.4, H + 1.8, TEAM0);
  k.team = false;
  k.box(um - 4, um + 4, (v0 + v1) / 2 - 4, (v0 + v1) / 2 + 4, H - 4.5, H - 1.5, '#3b4046', '#4a5057', { mat: null, snow: false });
}

/** Zweigeschossiges Verwaltungs-/Leitstandgebäude mit beleuchteten Fenstern auf allen 4 Seiten und Teamband. */
function megaOffice(k, u0, u1, v0, v1, H, wall, seed = 11, { teamBand = true, glassTop = false } = {}) {
  walls3d(k, u0, u1, v0, v1, H, wall, teamBand ? { band: TEAM0, team: true } : {});
  const nu = Math.max(2, Math.round((u1 - u0) / 7.5));
  const nv = Math.max(2, Math.round((v1 - v0) / 7.5));
  const rows = H >= 19 ? [[3.2, 7.2], [10.8, 14.8]] : [[3.2, 7.4]];
  k.wins('s', v1, u0 + 1.5, u1 - 1.5, nu, rows, 3.6, { seed, lit: 0.45 });
  k.wins('n', v0, u0 + 1.5, u1 - 1.5, nu, rows, 3.6, { seed: seed + 3, lit: 0.45 });
  k.wins('e', u1, v0 + 1.5, v1 - 1.5, nv, rows, 3.6, { seed: seed + 7, lit: 0.45 });
  k.wins('w', u0, v0 + 1.5, v1 - 1.5, nv, rows, 3.6, { seed: seed + 11, lit: 0.45 });
  k.door('s', v1, (u0 + u1) / 2, 3.6, 5.2, '#3d4750');
  k.parapet(u0, u1, v0, v1, H, wall, DECK);
  if (glassTop) {
    // Verglaste Leitwarte auf dem Dach (nachts hell)
    const pad = 3.5;
    k.box(u0 + pad, u1 - pad, v0 + pad, v1 - pad, H, H + 6.5, '#5b829d', '#475059', { mat: null, win: GLOW_NIGHT, snow: false });
    k.box(u0 + pad - 1, u1 - pad + 1, v0 + pad - 1, v1 - pad + 1, H + 6.5, H + 7.8, '#cfd4d8', DECK, { mat: 'metal' });
  }
}

/** Fackelflamme (mehrstufige Pyramide, leuchtet selbst mit emit:true für HDR-Bloom). */
function flareFlame(k, u, v, H, s = 2.1) {
  const cone = (r, z0, z1, col) => {
    const top = [u, v, z1];
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      pts.push([u + Math.cos(a) * r, v + Math.sin(a) * r, z0]);
    }
    for (let i = 0; i < 6; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 6];
      k.poly([a, b, top], col, { emit: true, mat: null, snow: false, n: [(a[0] + b[0]) / 2 - u, (a[1] + b[1]) / 2 - v, 0.3] });
    }
  };
  cone(s * 1.5, H, H + s * 3.4, '#e85d1a');
  cone(s * 1.0, H + s * 0.3, H + s * 2.8, '#ffae34');
  cone(s * 0.55, H + s * 0.4, H + s * 2.1, '#fff3a8');
}

/** Offenes Verlade-Vordach auf Stützen mit Band in Teamfarbe. */
function loadCanopy(k, u0, u1, v0, v1, H, bandCol = TEAM0, useTeam = true) {
  const cols = Math.max(3, Math.round((u1 - u0) / 18) + 1);
  for (let i = 0; i < cols; i++) {
    const a = u0 + 1.8 + ((u1 - u0 - 3.6) * i) / (cols - 1);
    for (const b of [v0 + 1.5, v1 - 1.5]) k.rod([a, b, 0], [a, b, H], 1.15, '#5e656c');
  }
  k.box(u0, u1, v0, v1, H, H + 1.6, '#d6dade', '#c6cbd0', { mat: 'metal' });
  k.team = useTeam;
  k.wallBand(u0, u1, v0, v1, H + 0.25, H + 1.35, bandCol);
  k.team = false;
}

/** Große Destillations- oder Prozesskolonne mit gelben Bühnen, Leiter und wahlweisem Farbband. */
function megaColumn(k, u, v, r, H, { color = '#cfd5db', band = null, team = false, beaconTop = false } = {}) {
  const n = k.coarse ? 8 : 14;
  k.cyl(u, v, r, 0, H, color, { n, top: false, mat: 'metal' });
  const step = 16;
  for (let h = 16; h < H - 4; h += step) {
    k.cyl(u, v, r + 2.1, h - 0.7, h, '#636b72', { n });
    if (!k.coarse) k.band(u, v, r + 2.1, h + 1, h + 1.8, '#d4b22a', n);
  }
  if (band) {
    k.team = team;
    k.band(u, v, r + 0.1, H - 7.5, H - 4.2, band, n);
    k.team = false;
  }
  k.cap(u, v, r, H, color, 0.55, n, 3);
  k.rod([u - r * 0.75, v + r * 0.75, 0], [u - r * 0.75, v + r * 0.75, H], 0.7, '#464b55');
  if (beaconTop) beacon(k, u, v, H + r * 0.55 + 0.6, 1.05);
}

/** Schüttgut-Halde (Kegel oder langer Rücken, nimmt im Winter Schnee an). */
function pile(k, u, v, rx, ry, H, col) {
  const pts = [];
  const n = k.coarse ? 8 : 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push([u + Math.cos(a) * rx, v + Math.sin(a) * ry, 0.1]);
  }
  const top = [u, v, H];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    k.poly([a, b, top], col, { mat: 'gravel', n: [(a[0] + b[0]) / 2 - u, (a[1] + b[1]) / 2 - v, rx * 0.45] });
  }
}

/** Bagger (gelb) an der Tongrube oder Halde. */
function bigExcavator(k, u, v, h = 0) {
  k.box(u - 5, u + 5, v - 3.6, v + 3.6, h, h + 2.2, '#343638', '#343638', { mat: null });
  k.box(u - 4.2, u + 3.2, v - 3.1, v + 3.1, h + 2.2, h + 5.8, '#e3ad1e', '#edc142', { mat: 'paint' });
  k.box(u - 0.4, u + 3.2, v - 3.1, v - 0.3, h + 5.8, h + 9.4, '#e3ad1e', '#edc142', { mat: 'paint' });
  k.facePanel('e', u + 3.2, v - 2.8, v - 0.6, h + 6.4, h + 8.8, '#36506b', 0.08, { mat: null, win: GLOW_NIGHT, snow: false });
  k.rod([u + 2.4, v + 0.6, h + 5.6], [u + 9.6, v + 0.6, h + 12.8], 1.8, '#cf9512');
  k.rod([u + 9.6, v + 0.6, h + 12.8], [u + 13.6, v + 0.6, h + 4.2], 1.7, '#cf9512');
  k.box(u + 12, u + 15.8, v - 1.4, v + 2.2, h + 1.2, h + 4.8, '#53575c', '#53575c', { mat: 'metal' });
}

/** Wachturm mit erleuchteter Kanzel und Warnlicht. */
function bigWatchtower(k, u, v, H = 30) {
  for (const [a, b] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) {
    k.rod([u + a, v + b, 0], [u + a * 0.78, v + b * 0.78, H], 1.05, '#58554d');
  }
  if (!k.coarse) {
    for (const zh of [H * 0.38, H * 0.7]) {
      const f = 3.4 * (1 - 0.22 * (zh / H));
      k.rod([u - f, v + f, zh], [u + f, v + f, zh], 0.55, '#68645b');
      k.rod([u + f, v + f, zh], [u + f, v - f, zh], 0.55, '#68645b');
      k.rod([u + f, v - f, zh], [u - f, v - f, zh], 0.55, '#68645b');
      k.rod([u - f, v - f, zh], [u - f, v + f, zh], 0.55, '#68645b');
    }
  }
  k.box(u - 4, u + 4, v - 4, v + 4, H, H + 5.6, '#847d6d', '#968f7d', { mat: 'concrete' });
  const rows = [[H + 1.8, H + 4.6]];
  for (const [f, pl, a0, a1] of [['s', v + 4, u - 3.6, u + 3.6], ['n', v - 4, u - 3.6, u + 3.6], ['e', u + 4, v - 3.6, v + 3.6], ['w', u - 4, v - 3.6, v + 3.6]]) {
    k.facePanel(f, pl, a0, a1, rows[0][0], rows[0][1], '#4d6f85', 0.12, { mat: null, win: GLOW_NIGHT, snow: false });
  }
  k.hip(u - 4.2, u + 4.2, v - 4.2, v + 4.2, H + 5.6, 3.2, '#4a4f44');
  beacon(k, u, v, H + 8.8, 0.75);
}

// =========================================================================
// 1. BM – Baustoffkombinat (Peak 132)
// Zwei Tunnelöfen mit hohen Stahlkaminen, Hochregallager, Förderbandnetz,
// Tongrube mit Bagger, Kalk-/Zementsilos, Portalkran, Bahnverladung.
// =========================================================================
function megaBm(k) {
  ground(k, '#a59275');
  fl(k, -118, -50, -116, 48, '#8d795b'); // Rohstoff- & Grubenbereich West
  fl(k, -118, 118, 66, 84, ASPH); // Haupt-Werkstraße Süd
  fl(k, 46, 62, -116, 84, ASPH); // Querverbindung Ost
  fl(k, -48, 116, -116, 66, '#969289'); // Beton-Produktionshof
  railTrack(k, 'u', -118, 118, 106); // Bahnanschluss Süd

  // Tongrube Nordwest (terrassiert, dunkler Lehm/Ocker) mit großem Bagger und Halden
  fl(k, -114, -56, -112, -48, '#775a3e');
  fl(k, -108, -62, -106, -54, '#62462d');
  fl(k, -102, -68, -100, -60, '#503721');
  k.box(-114, -56, -112, -109, 0, 2.2, CONCRETE, CONCRETE, { mat: 'concrete' }); // Stützmauer Nord
  k.box(-114, -111, -112, -48, 0, 2.2, CONCRETE, CONCRETE, { mat: 'concrete' }); // Stützmauer West
  pile(k, -94, -30, 18, 14, 15, '#9d6a3e'); // Lehmhalde
  pile(k, -68, -28, 14, 13, 13, GRAVEL); // Kieshalde
  bigExcavator(k, -88, -74, 0.2);

  // Brecher- & Mischturm + drei Rohstoffsilos
  walls3d(k, -70, -48, -12, 10, 32, '#8b8a84', { ribs: 3 });
  k.parapet(-70, -48, -12, 10, 32, '#8b8a84', DECK);
  k.box(-66, -52, -8, 6, 32, 42, '#73767a', '#8c9094', { mat: 'metal' });
  for (const [su, sv] of [[-42, -6], [-28, -6], [-14, -6]]) {
    k.cyl(su, sv, 6.2, 0, 56, '#cbc5b9', { n: k.coarse ? 10 : 16, mat: 'concrete' });
    k.team = true;
    k.band(su, sv, 6.25, 46, 50, TEAM0, k.coarse ? 10 : 16);
    k.team = false;
  }
  k.box(-46, -10, -11, -1, 56, 61, '#7c8186', '#959ba0', { mat: 'metal' }); // Silokopf-Brücke
  beacon(k, -28, -6, 61.2, 0.95);

  // Förderbandnetz: Grube → Brecher → Silos → Tunnelöfen → Hochregallager
  conveyor(k, [-76, -54, 4], [-59, -6, 26], 3.4);
  conveyor(k, [-52, -6, 36], [-32, -6, 56], 3.2);
  conveyor(k, [-28, -12, 46], [-24, -42, 26], 3.2);
  conveyor(k, [18, -56, 26], [64, -56, 34], 3.2);

  // Zwei parallele Tunnelöfen (Ziegel-Unterbau + Stahl-Oberlichter + glühende Ofenbögen)
  walls3d(k, -46, 40, -104, -34, 22, BRICK, { band: TEAM0, team: true });
  k.gable('u', -46, 40, -104, -69, 22, 9, '#6a655e', BRICK);
  k.gable('u', -46, 40, -69, -34, 22, 9, '#6a655e', BRICK);
  // Durchgehende Oberlicht-Reiter (nachts warm erleuchtet)
  for (const vc of [-86.5, -51.5]) {
    k.box(-38, 32, vc - 3.6, vc + 3.6, 28, 34, '#5a6066', '#72787e', { mat: 'metal' });
    strip3d(k, 's', vc + 3.6, -36, 30, 29.4, 33, 5, true);
    strip3d(k, 'n', vc - 3.6, -36, 30, 29.4, 33, 5, true);
  }
  // Glühende Ofentore an Süd- und Nordseite + Arbeitsfenster
  for (const au of [-30, -10, 10, 28]) {
    k.facePanel('s', -34, au - 3.4, au + 3.4, 0.5, 6.2, '#f59a32', 0.14, { mat: null, emit: true, snow: false });
    k.facePanel('n', -104, au - 3.4, au + 3.4, 0.5, 6.2, '#e68422', 0.14, { mat: null, emit: true, snow: false });
  }
  strip3d(k, 'e', 40, -98, -40, 11, 16, 6);
  strip3d(k, 'w', -46, -98, -40, 11, 16, 6);

  // Zwei mächtige Stahlkamine (Silhouette, Peak 132)
  for (const ku of [-24, 22]) {
    k.stack(ku, -110, 5.2, 2.9, 129.6, { color: '#9ea3a8', bands: 3, n: k.coarse ? 10 : 16 });
    beacon(k, ku, -110, 129.8, 1.15);
  }

  // Hochregallager Ost (markanter Großkubus mit Rippen, Teamband, 5 Laderampen, Dach-Oberlichtern)
  walls3d(k, 64, 116, -112, 34, 46, '#c7ccd0', { ribs: 4, band: TEAM0, team: true });
  k.parapet(64, 116, -112, 34, 46, '#c7ccd0', '#7e8388');
  // Lichtbänder oben rundum (nachts hell)
  for (const [f, pl, a0, a1] of [['w', 64, -104, 26], ['e', 116, -104, 26], ['s', 34, 70, 110], ['n', -112, 70, 110]]) {
    k.facePanel(f, pl, a0, a1, 35, 39.5, '#5b7f98', 0.12, { mat: null, win: GLOW_NIGHT, snow: false });
  }
  // Dach-Oberlichtbänder (3 Lichtraupen) + Fördertechnik-Aufbau für reiche Dach-Silhouette
  for (const lv of [-90, -44, 2]) {
    k.box(74, 106, lv - 6, lv + 6, 44.7, 49.5, '#68737c', '#9aa6b0', { mat: 'metal' });
    k.facePanel('s', lv + 6, 76, 104, 45.6, 48.8, '#628aa6', 0.1, { mat: null, win: GLOW_NIGHT, snow: false });
    k.facePanel('n', lv - 6, 76, 104, 45.6, 48.8, '#628aa6', 0.1, { mat: null, win: GLOW_NIGHT, snow: false });
  }
  k.box(67, 82, -66, -46, 44.7, 54, '#8d949a', DECK, { mat: 'metal' }); // Fördertechnik-Dachaufbau
  for (const gv of [-88, -60, -32, -4, 20]) gate3d(k, 'w', 64, gv, 8.5, 9.2, '#7d8790');
  gate3d(k, 's', 34, 90, 12, 10, '#7d8790');

  // Südwest: Palettenlager, Holzlager, Gabelstapler
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      if (k.coarse && (row + col) % 2) continue;
      pallet3d(k, -110 + col * 10.5, 22 + row * 12, 3.4, 5.2, row === 2 ? '#b89462' : BRICKS);
    }
  }
  forklift3d(k, -56, 36, BRICKS);
  forklift3d(k, 52, 48, BRICKS);

  // Süd-Mitte: Verwaltung + Portalkran über Betonfertigteile-Hof
  megaOffice(k, -44, -8, 22, 58, 21, '#dcd5c7', 17, { glassTop: true });
  k.flagpole(-4, 58, 0, 24, TEAM0, true);
  gantryCrane(k, 2, 42, 6, 58, 26);
  for (let i = 0; i < 4; i++) k.box(10 + i * 8, 16 + i * 8, 18, 46, 0.2, 4.4, '#c4bfb4', '#d1ccc0', { mat: 'concrete' });

  // Bahnverladung Süd mit Vordach, 3 beladenen Güterwagen und 2 LKW
  loadCanopy(k, -44, 58, 88, 114, 14);
  railcar(k, -82, 106, 'hopper', '#9d6a3e');
  railcar(k, -16, 106, 'flat', BRICKS);
  railcar(k, 20, 106, 'flat', '#c4bfb4');
  lorry3d(k, -76, 75, 'u', '#cc5a2b', 'bricks');
  lorry3d(k, 84, 75, 'u', '#3a6fb3', 'bricks');

  // Flutlichtmasten (Arbeitslichter nachts)
  for (const [lu, lv] of [[-114, 62], [-48, 62], [44, 62], [114, 62], [46, -42], [-48, -112]]) floodMast(k, lu, lv, 24);
}

// =========================================================================
// 2. STEEL – Integriertes Hüttenwerk (Peak 148)
// Zwei Hochöfen mit Verbindungsbrücke, 6 Winderhitzer, Konverterhalle mit
// Glut, lange Walzstraße, Koksbatterie mit Löschturm, großer Gasometer.
// =========================================================================
function megaBlastFurnace(k, u, v, H) {
  const f = 15;
  const n = k.coarse ? 10 : 18;
  // Schweres Stahlgerüst um den Hochofen
  for (const [a, b] of [[-f, -f], [f, -f], [-f, f], [f, f]]) {
    k.rod([u + a, v + b, 0], [u + a * 0.6, v + b * 0.6, H * 0.84], 1.9, '#43474d');
  }
  for (const frac of [0.28, 0.54, 0.78]) {
    const q = f * (1 - 0.4 * frac);
    const zh = H * frac;
    for (const [a, b, c, d] of [[-q, q, q, q], [q, q, q, -q], [q, -q, -q, -q], [-q, -q, -q, q]]) {
      k.rod([u + a, v + b, zh], [u + c, v + d, zh], 0.9, '#4c5158');
    }
  }
  // Gestell, Rast, Schacht
  k.cyl(u, v, 11.5, 0, 14, '#484340', { n, top: false, mat: 'metal' });
  k.frustum(u, v, 12.2, 14.2, 14, 22, RUST, { n, top: false, mat: 'metal' });
  k.frustum(u, v, 14.2, 9.2, 22, H * 0.74, RUST, { n, top: false, mat: 'metal' });
  k.band(u, v, 15.2, 17, 20.5, '#59514c', n); // Heißwind-Ringleitung
  k.cyl(u, v, 11.5, H * 0.74, H * 0.78, '#5a5f64', { n, mat: 'metal' }); // Gichtbühne
  // Vier Gasabzugsrohre zum Gichtkopf
  for (const [a, b] of [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]]) {
    k.pipe([[u + a, v + b, H * 0.78], [u + a * 0.9, v + b * 0.9, H * 0.94], [u, v, H]], 2.5, '#6a655f');
  }
  k.cyl(u, v, 2.5, H - 1, H + 5, '#6a655f', { n: 10 });
  // Glühende Abstichrinne am Fuß (leuchtet selbst)
  k.box(u - 3, u + 3, v + 11.2, v + 22, 0.2, 1.4, '#e05b1c', '#ffae3c', { mat: null, emit: true, snow: false });
  k.ring(u, v + 11.8, 4.5, 2.6, '#fff0a0', 10, { emit: true, mat: null });
}

function megaSteel(k) {
  ground(k, '#6f6a64');
  fl(k, -118, 118, 42, 58, '#5b5752'); // Roheisen-Bahnkorridor Mitte
  fl(k, -118, 118, 102, 118, ASPH); // Süd-Werkstraße
  railTrack(k, 'u', -118, 118, 49); // Torpedowagen-Gleis
  railTrack(k, 'u', -118, 118, 110); // Versandgleis Süd

  // Zwei monumentale Hochöfen (Nordwest) + Verbindungsbrücke + Bleeder-Turm (Peak 148)
  megaBlastFurnace(k, -82, -56, 124);
  megaBlastFurnace(k, -32, -56, 134);
  // Verbindungsbrücke zwischen beiden Gichtbühnen
  k.box(-82, -32, -60, -52, 86, 92, '#5a6066', '#6e757c', { mat: 'metal' });
  k.team = true;
  k.wallBand(-82, -32, -60, -52, 88, 90.5, TEAM0);
  k.team = false;
  // Gichtgas-Fackel-/Abzugskopf am höheren Hochofen (Peak 148)
  k.cyl(-32, -56, 2.2, 138, 145.6, '#595d62', { n: 10 });
  beacon(k, -32, -56, 145.8, 1.15);
  beacon(k, -82, -56, 129.2, 1.0);

  // 6 Winderhitzer (Cowper) in zwei Dreiergruppen hinter den Hochöfen
  for (const cu of [-96, -82, -68, -46, -32, -18]) {
    k.cyl(cu, -98, 5.8, 0, 68, '#8d9398', { n: k.coarse ? 8 : 14, top: false, mat: 'metal' });
    k.cap(cu, -98, 5.8, 68, '#8d9398', 0.85, k.coarse ? 8 : 14, 3);
  }
  k.pipe([[-96, -92, 24], [-18, -92, 24]], 3.2, '#7d6250'); // Heißwind-Sammelleitung
  // Schrägaufzüge zu den Hochöfen
  conveyor(k, [-106, -12, 4], [-82, -46, 92], 3.8, '#5f646a');
  conveyor(k, [-8, -12, 4], [-32, -46, 98], 3.8, '#5f646a');

  // Koksbatterie (Nord-Mitte-Ost) mit Löschturm und hohem Kokereikamin
  walls3d(k, 6, 58, -104, -68, 20, '#5a4339', { ribs: 3.5 });
  k.parapet(6, 58, -104, -68, 20, '#5a4339', '#3a3430');
  for (let u = 12; u <= 52; u += 8) {
    k.facePanel('s', -68, u - 1.6, u + 1.6, 1.5, 11, '#e87822', 0.14, { mat: null, emit: true, snow: false });
  }
  // Löschturm (Dampfquelle)
  k.box(58, 72, -102, -74, 0, 32, '#69625b', '#504b46', { mat: 'wood' });
  k.frustum(65, -88, 7, 4.4, 32, 52, '#5c5752', { n: 8, mat: 'wood' });
  k.stack(10, -110, 4.6, 2.4, 122, { color: '#8f8880', bands: 2, n: k.coarse ? 8 : 14 });
  beacon(k, 10, -110, 122.2, 1.05);

  // Riesiger Gasometer (Nordost, r = 22, H = 68, mit Führungsgerüst und Team-Krone)
  const gu = 94, gv = -64, gr = 21, gH = 66;
  const gn = k.coarse ? 12 : 20;
  k.cyl(gu, gv, gr, 0, gH, '#88949c', { n: gn, top: false, mat: 'metal' });
  for (const h of [18, 36, 52]) k.seam(gu, gv, gr + 0.3, h, '#4f585f', gn);
  k.team = true;
  k.band(gu, gv, gr + 0.15, gH - 7, gH - 2.5, TEAM0, gn);
  k.team = false;
  k.cap(gu, gv, gr, gH, '#9aa5ad', 0.28, gn, 3);
  if (!k.coarse) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const x = gu + Math.cos(a) * (gr + 1.4);
      const y = gv + Math.sin(a) * (gr + 1.4);
      k.rod([x, y, 0], [x, y, gH + 4], 1.1, '#4b5258');
    }
  }
  beacon(k, gu, gv, gH + gr * 0.28 + 0.6, 1.05);

  // Erz- und Kokshalden + Schlackengrube mit Glut
  pile(k, 28, -40, 20, 13, 15, '#7e3f28'); // Eisenerz
  pile(k, 68, -22, 18, 12, 13, COAL); // Koks
  k.ring(-104, -18, 11, 0.25, '#c84b18', 14, { emit: true, mat: null });
  k.ring(-104, -18, 7.2, 0.32, '#ff9d36', 12, { emit: true, mat: null });
  k.ring(-104, -18, 3.6, 0.38, '#fff2a8', 10, { emit: true, mat: null });

  // Konverterhalle (Mitte-West, hoch, dramatische orange Glut aus Toren und Oberlichtern)
  walls3d(k, -112, 18, -4, 38, 42, '#5a6066', { ribs: 4, band: TEAM0, team: true });
  k.parapet(-112, 18, -4, 38, 42, '#5a6066', '#464b50');
  // Hochbau-Konverterdach + Abgashauben
  k.box(-98, 4, 4, 30, 42, 60, '#4f555b', '#62686e', { mat: 'metal' });
  strip3d(k, 's', 30, -92, -2, 46, 55, 7, true);
  strip3d(k, 'n', 4, -92, -2, 46, 55, 7, true);
  strip3d(k, 's', 38, -102, 10, 22, 29, 8, true);
  strip3d(k, 'n', -4, -102, 10, 22, 29, 8, true);
  for (const gu2 of [-88, -56, -24]) {
    k.facePanel('s', 38, gu2 - 5.5, gu2 + 5.5, 0.4, 12, '#f59830', 0.14, { mat: null, emit: true, snow: false });
  }
  for (const hu of [-78, -46, -14]) k.cyl(hu, 17, 4.4, 60, 74, '#4a4e53', { n: 10 });

  // Lange Walzstraße (Süd, zieht sich fast über das ganze 4 × 4!)
  walls3d(k, -112, 74, 60, 98, 25, '#6b7279', { ribs: 4.2, band: TEAM0, team: true });
  sawRoof(k, -112, 74, 60, 98, 25, 8, 7.5, '#7c848c', '#6b7279');
  strip3d(k, 's', 98, -104, 66, 13, 19, 8);
  strip3d(k, 'n', 60, -104, 66, 13, 19, 8);
  for (const gu3 of [-94, -42, 12, 54]) gate3d(k, 's', 98, gu3, 9, 9.5, '#596168');
  gate3d(k, 'e', 74, 79, 14, 11, '#596168');

  // Stahl-Coil-Lager Ost + Portalkran + Verwaltung Ost
  megaOffice(k, 32, 108, -2, 34, 19, '#8b9196', 29);
  k.flagpole(112, 36, 0, 24, TEAM0, true);
  gantryCrane(k, 80, 114, 58, 98, 24);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (k.coarse && (r + c) % 2) continue;
      k.hcyl('u', 84 + c * 9.5, 91 + c * 9.5, 66 + r * 11, 3.4, 3.2, '#adb5bd', 10);
    }
  }

  // Torpedowagen & Erzwagen auf den Werksgleisen
  torpedoCar(k, -76, 49);
  torpedoCar(k, -28, 49);
  railcar(k, 48, 49, 'hopper', '#7e3f28');
  railcar(k, -56, 110, 'flat', '#9aa3ac');
  railcar(k, 16, 110, 'flat', '#9aa3ac');
  for (const [lu, lv] of [[-114, 56], [-30, 56], [42, 56], [114, 56], [114, 100], [-114, 100]]) floodMast(k, lu, lv, 25);
}

// =========================================================================
// 3. MUN – Rüstungskombinat (Peak 96)
// Reihe begrünter Erdbunker, zwei Sheddach-Montagehallen, gepanzerter
// Prüfstand, Bahnanschluss, Hochsicherheitszaun, vier Wachtürme, Wasserturm.
// =========================================================================
function megaBunker(k, u0, u1, v0, v1, H = 13) {
  const vm = (v0 + v1) / 2;
  k.box(u1 - 0.8, u1 + 3.2, v0 - 1.8, v0 + 0.6, 0, H * 0.72, CONCRETE, CONCRETE, { mat: 'concrete' });
  k.box(u1 - 0.8, u1 + 3.2, v1 - 0.6, v1 + 1.8, 0, H * 0.72, CONCRETE, CONCRETE, { mat: 'concrete' });
  k.vault('u', u0, u1, v0, v1, 1.0, H, GRASS, CONCRETE, k.coarse ? 6 : 12, null);
  k.cyl(u0 + (u1 - u0) * 0.35, vm, 1.2, H + 0.8, H + 4.4, '#7d8389', { n: 8 });
  gate3d(k, 'e', u1, vm, (v1 - v0) * 0.44, H * 0.62, '#5e666c');
  k.facePanel('e', u1, vm - 2.2, vm + 2.2, H * 0.68, H * 0.68 + 1.8, '#e3c43a', 0.16, { mat: null, snow: false });
  gate3d(k, 'w', u0, vm, (v1 - v0) * 0.32, H * 0.48, '#5e666c');
}

function megaMun(k) {
  ground(k, '#818770');
  grass(k, -116, 26, -116, -24); // Begrünter Bunker-Bereich Nordwest
  fl(k, -116, 116, 66, 86, ASPH); // Interne Werkstraße Süd
  fl(k, 22, 36, -116, 86, ASPH); // Querverbindung
  fl(k, -114, 24, -18, 66, '#8f938a'); // Hallenhof
  fl(k, 36, 114, -16, 66, '#8a8e84'); // Verlade- & Kistenhof
  railTrack(k, 'u', -116, 116, 102); // Munitions-Bahngleis Süd

  // 6 begrünte Erdbunker in zwei Dreierreihen mit Explosionsschutzwällen
  for (let row = 0; row < 2; row++) {
    const u0 = row === 0 ? -108 : -44;
    const u1 = u0 + 42;
    for (let j = 0; j < 3; j++) {
      const v0 = -108 + j * 28;
      megaBunker(k, u0, u1, v0, v0 + 20, 13.5);
    }
    // Beton-Splitterschutzmauer vor der Bunkereihe
    k.box(u1 + 10, u1 + 13, -108, -32, 0, 8.5, CONCRETE, shade(CONCRETE, 0.1), { mat: 'concrete' });
  }

  // Gepanzerter ballistischer Prüfstand (Nordost)
  fl(k, 38, 114, -112, -24, '#7d8177');
  walls3d(k, 44, 98, -104, -64, 20, '#8d9088', { ribs: 4 });
  k.parapet(44, 98, -104, -64, 20, '#8d9088', '#6e726a');
  // Rippen-Schalldämpfer / Blast-Baffles
  for (let u = 52; u <= 90; u += 12) k.box(u - 2, u + 2, -106, -62, 0, 22.5, '#7a7e77', '#8b8f88', { mat: 'concrete' });
  // Kugelfang-Erdwall hinter dem Prüfstand
  pile(k, 106, -84, 8, 22, 22, GRASS);
  // Beobachtungsbunker mit leuchtendem Panzerglas-Schlitz
  k.box(48, 84, -56, -34, 0, 11, '#96988f', '#82857d', { mat: 'concrete' });
  k.facePanel('n', -56, 54, 78, 5.5, 8.8, '#58829a', 0.14, { mat: null, win: GLOW_NIGHT, snow: false });
  k.facePanel('s', -34, 54, 78, 5.5, 8.8, '#58829a', 0.14, { mat: null, win: GLOW_NIGHT, snow: false });

  // Markanter hoher Wasserturm + Funkturm (Silhouette, Peak 96)
  const wu = 96, wv = -36, wL = 62, wH = 76;
  const wp = (a, b, h) => [wu + a * (1 - 0.22 * (h / wL)), wv + b * (1 - 0.22 * (h / wL)), h];
  for (const [a, b] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) k.rod(wp(a, b, 0), wp(a, b, wL), 1.5, '#666b70');
  if (!k.coarse) {
    const sides = [[[-7.5, 7.5], [7.5, 7.5]], [[7.5, 7.5], [7.5, -7.5]], [[7.5, -7.5], [-7.5, -7.5]], [[-7.5, -7.5], [-7.5, 7.5]]];
    for (const [h0, h1] of [[0, wL * 0.5], [wL * 0.5, wL]]) {
      for (const [p, q] of sides) {
        k.rod(wp(p[0], p[1], h0), wp(q[0], q[1], h1), 0.7, '#757a80');
        k.rod(wp(q[0], q[1], h0), wp(p[0], p[1], h1), 0.7, '#757a80');
      }
    }
  }
  const wn = k.coarse ? 10 : 18;
  k.cyl(wu, wv, 11, wL, wH, '#b8bec3', { n: wn, top: false, mat: 'metal' });
  k.team = true;
  k.band(wu, wv, 11.1, wH - 6.5, wH - 2.8, TEAM0, wn);
  k.team = false;
  k.coneRoof(wu, wv, 11.6, wH, 6.5, '#6f757a', wn);
  k.rod([wu, wv, wH + 6], [wu, wv, 93.8], 1.1, '#a0a6ac');
  beacon(k, wu, wv, 93.8, 1.1);

  // Zwei große Sheddach-Montagehallen (Mitte-Südwest) mit Teamband & Oberlichtern
  for (const [u0, u1] of [[-110, -48], [-40, 18]]) {
    walls3d(k, u0, u1, -12, 56, 23, '#a4a69b', { ribs: 4, band: TEAM0, team: true });
    sawRoof(k, u0, u1, -12, 56, 23, 5, 7.2, '#7b8276', '#a4a69b');
    strip3d(k, 's', 56, u0 + 6, u1 - 6, 12, 17.5, 6);
    strip3d(k, 'n', -12, u0 + 6, u1 - 6, 12, 17.5, 6);
    for (const gu of [u0 + 16, u1 - 16]) gate3d(k, 's', 56, gu, 9.5, 9.5, '#646c5c');
    gate3d(k, 'e', u1, 22, 11, 9.5, '#646c5c');
  }
  // Kesselhaus-Kamin zwischen den Hallen (Dampfquelle)
  k.stack(-44, -14, 2.4, 1.5, 52, { color: '#9ca098', bands: 1, n: 10 });

  // Verwaltung Ost + Geschoss-Denkmal + Munitionskisten-Lager + LKW
  megaOffice(k, 40, 82, -10, 22, 19, '#c7c5b8', 41);
  // Großes Geschoss-Denkmal auf Rasen-Sockel
  grass(k, 86, 110, -10, 18);
  k.box(92, 104, -2, 10, 0, 3.8, CONCRETE, '#d5d1c6', { mat: 'concrete' });
  k.cyl(98, 4, 3.6, 3.8, 15, BRASS, { n: 12, top: false, mat: 'metal' });
  k.cyl(98, 4, 3.5, 15, 22, OLIVE, { n: 12, top: false, mat: 'paint' });
  k.band(98, 4, 3.55, 19, 20.4, '#e3c43a', 12);
  k.cap(98, 4, 3.5, 22, OLIVE, 2.2, 12, 4);
  k.flagpole(88, 16, 0, 24, TEAM0, true);

  // Kistenstapel & Militär-LKW im Osthof
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      if (k.coarse && (r + c) % 2) continue;
      pallet3d(k, 46 + c * 11, 32 + r * 11, 3.2, 4.8, OLIVE);
    }
  }
  forklift3d(k, 96, 44, OLIVE);
  lorry3d(k, 96, 75, 'u', OLIVE, 'tarp');
  lorry3d(k, -76, 75, 'u', OLIVE, 'tarp');

  // Bahnverladung Süd mit gepanzertem Vordach & 3 Munitionswagen
  loadCanopy(k, -92, 44, 88, 110, 13.5);
  railcar(k, -66, 102, 'box');
  railcar(k, -24, 102, 'box');
  railcar(k, 18, 102, 'box');

  // Hochsicherheitszaun rundum + 4 Eck-Wachtürme + Südtor-Wache
  k.fence(-119, 119, -119, 119, 5.2);
  for (const [tu, tv] of [[-112, -112], [112, -112], [-112, 112], [112, 112]]) bigWatchtower(k, tu, tv, 30);
  // Torwache Südost
  k.box(74, 88, 110, 118, 0, 8, '#a6a498', DECK, { mat: 'concrete' });
  k.facePanel('s', 118, 76, 86, 3, 6.2, '#4f738a', 0.12, { mat: null, win: GLOW_NIGHT, snow: false });
  k.rod([88, 116, 3.2], [104, 116, 3.2], 0.9, '#d63e30'); // Schranke
  for (const [lu, lv] of [[-46, 62], [28, 62], [86, 62], [28, -28], [-46, -24]]) floodMast(k, lu, lv, 22);
}

// =========================================================================
// 4. FUEL – Großraffinerie (Peak 144)
// Hoher FCC-Crackturm, 6er-Kolonnenbatterie, große Tankfarm in Wannen,
// zwei hohe Fackeln, verzweigte doppelstöckige Rohrbrücken, 4er-Verladung.
// =========================================================================
function megaFuel(k) {
  ground(k, '#878c92');
  fl(k, -118, 118, 14, 30, ASPH); // Haupt-Feuerwehrstraße Ost-West
  fl(k, 38, 52, -118, 118, ASPH); // Haupt-Feuerwehrstraße Nord-Süd
  fl(k, 56, 116, -114, 8, '#7b8085'); // Auffangwanne Nordost
  fl(k, 56, 116, 34, 114, '#7b8085'); // Auffangwanne Südost

  // Hoher FCC-Crackturm (Fluid Catalytic Cracker, Nordwest, Peak 144)
  const fu = -64, fv = -64;
  // Stahlskelett-Turm mit 5 Wartungsbühnen
  for (const [a, b] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
    k.rod([fu + a, fv + b, 0], [fu + a, fv + b, 108], 1.8, '#545b63');
  }
  for (const zh of [22, 44, 66, 88, 108]) {
    k.box(fu - 19, fu + 19, fv - 19, fv + 19, zh - 1.2, zh, '#687078', '#788088', { mat: 'metal' });
    if (!k.coarse) {
      k.wallBand(fu - 19, fu + 19, fv - 19, fv + 19, zh + 0.8, zh + 1.8, '#d4b22a');
    }
  }
  // Regenerator (dick) + Reaktor (hoch) + Zyklon-Kopf (Peak 144)
  const fn = k.coarse ? 10 : 18;
  k.cyl(fu - 3, fv - 2, 12.5, 22, 74, '#b8c0c8', { n: fn, top: false, mat: 'metal' });
  k.cap(fu - 3, fv - 2, 12.5, 74, '#b8c0c8', 0.45, fn, 3);
  k.team = true;
  k.band(fu - 3, fv - 2, 12.6, 56, 63, TEAM0, fn);
  k.team = false;
  k.cyl(fu + 8, fv + 6, 7.6, 62, 116, '#cfd6dc', { n: fn, top: false, mat: 'metal' });
  k.cap(fu + 8, fv + 6, 7.6, 116, '#cfd6dc', 0.55, fn, 3);
  k.cyl(fu - 3, fv - 2, 3.8, 78, 141.6, '#adb5bd', { n: 10 }); // Regenerator-Abgasturm
  beacon(k, fu - 3, fv - 2, 141.8, 1.15);
  beacon(k, fu + 8, fv + 6, 120.8, 0.95);
  // Riser-Steigleitung & Prozessofen mit Glut neben dem Cracker
  k.pipe([[fu - 14, fv + 14, 14], [fu - 14, fv + 14, 78], [fu + 8, fv + 6, 86]], 3.0, '#969fa8');
  walls3d(k, -108, -86, -42, -16, 22, '#737980', { ribs: 3 });
  k.parapet(-108, -86, -42, -16, 22, '#737980', DECK);
  strip3d(k, 's', -16, -104, -90, 6, 12, 4, true); // Glühende Brenner-Schaugläser
  k.stack(-97, -29, 3.2, 2.0, 74, { color: '#adb3b8', bands: 1, n: 10 });

  // Kolonnenbatterie (6 gestaffelte Destillationskolonnen Mitte-Nord)
  megaColumn(k, -20, -86, 6.2, 98, { color: '#d4dade', band: TEAM0, team: true, beaconTop: true });
  megaColumn(k, -4, -68, 5.2, 86, { color: '#c8cfd5' });
  megaColumn(k, 14, -84, 5.6, 76, { color: '#d4dade' });
  megaColumn(k, 26, -64, 4.5, 66, { color: '#c4cbd1' });
  megaColumn(k, -18, -46, 4.6, 62, { color: '#cfd5db' });
  megaColumn(k, 8, -42, 4.2, 54, { color: '#c4cbd1' });
  // Überkopf-Brückenleitungen zwischen den Kolonnen
  k.pipe([[-20, -86, 86], [-4, -68, 78], [14, -84, 70]], 2.0, PIPE);
  k.pipe([[-64, -64, 48], [-20, -86, 48], [14, -84, 48]], 2.2, '#c8a048');

  // Große Tankfarm Ost in zwei Beton-Auffangwannen
  bund3d(k, 56, 116, -114, 8, 3.2);
  tank3d(k, 86, -84, 21, 24, { band: TEAM0, float: true });
  tank3d(k, 74, -40, 15, 21, { band: TEAM0, float: true });
  tank3d(k, 102, -32, 12, 19, { band: TEAM0 });
  tank3d(k, 86, -8, 13, 18, { band: TEAM0, float: true });

  bund3d(k, 56, 116, 34, 114, 3.2);
  tank3d(k, 86, 62, 20, 23, { band: TEAM0, float: true });
  tank3d(k, 72, 98, 11, 16, { band: TEAM0 });
  k.sphere(101, 98, 10.5, 3.5, '#e8ecf0');

  // Zwei hohe Fackeln (Südwest & Nordwest) mit kräftigen leuchtenden Flammen
  k.stack(-110, 42, 3.2, 1.6, 126, { color: '#b9bfc5', bands: 3, n: 10 });
  flareFlame(k, -110, 42, 126, 3.2);
  k.stack(-110, -98, 2.8, 1.4, 112, { color: '#b9bfc5', bands: 2, n: 10 });
  flareFlame(k, -110, -98, 112, 2.7);

  // Verzweigte zweistöckige Rohrbrücken
  k.rack('u', -108, 108, 4, 10, ['#a8b0b8', '#d4a846', '#7d6c5d', '#a8b0b8']);
  k.rack('u', -108, 56, 4, 15.5, ['#c2c8ce', '#5685b8', '#d4a846']);
  k.rack('v', -96, 62, 32, 10.5, ['#a8b0b8', '#d4a846', '#8a6f5a']);
  k.rack('v', -96, 42, -36, 10.5, ['#a8b0b8', '#c8a048']);

  // Südwest: Luftkühler-Batterie, Leitwarte & doppelte Tankwagen-Verladebrücken (Tankwagen sichtbar)
  k.box(-98, -46, 36, 56, 0, 8, '#8a9198', '#747b82', { mat: 'metal' });
  for (const fu2 of [-88, -72, -56]) k.fan(fu2, 46, 8, 5.2);
  megaOffice(k, -98, -48, 66, 104, 18, '#d4d8dc', 53, { glassTop: true });
  k.flagpole(-42, 104, 0, 24, TEAM0, true);

  loadCanopy(k, -30, 30, 46, 68, 12.5);
  loadCanopy(k, -30, 30, 80, 102, 12.5);
  k.pipe([[-30, 57, 13.8], [30, 57, 13.8]], 1.4, '#d4a846');
  k.pipe([[-30, 91, 13.8], [30, 91, 13.8]], 1.4, '#d4a846');
  for (const lv of [52, 64, 86, 98]) lorry3d(k, 8, lv, 'u', '#3a6fb3', 'tank');
  lorry3d(k, -14, 74, 'u', '#cc5a2b', 'tank');
  for (const [lu, lv] of [[-112, 16], [-38, 16], [36, 16], [54, -56], [54, 72], [-38, 110]]) floodMast(k, lu, lv, 24);
}

// =========================================================================
// 5. KERO – Flugkraftstoff-Terminal (Peak 136)
// Kugeltankfeld mit blauen Gürteln, Hydrotreater-Kolonnen, Pipeline-Station,
// moderne Tankwagenhalle, blaue Bänder, Kontrollturm, Fackel.
// =========================================================================
function megaKeroSphere(k, u, v, r, h0 = 5) {
  const n = k.coarse ? 10 : 16;
  k.sphere(u, v, r, h0, KTANK);
  // Breiter luftfahrtblauer Äquatorgürtel
  k.band(u, v, r + 0.14, h0 + r - 2.4, h0 + r + 2.4, BLUE, n);
  k.team = true;
  k.band(u, v, r + 0.18, h0 + r + 2.5, h0 + r + 4.0, TEAM0, n);
  k.team = false;
  // Druckentlastungsdom oben
  k.cyl(u, v, r * 0.18, h0 + 2 * r - 0.5, h0 + 2 * r + 2.4, BLUE, { n: 8 });
}

function megaKeroTank(k, u, v, r, H) {
  const n = k.coarse ? 10 : 18;
  k.cyl(u, v, r, 0, H, KTANK, { n, top: false, mat: 'metal' });
  k.band(u, v, r + 0.1, H * 0.38, H * 0.38 + 2.2, BLUE, n);
  k.band(u, v, r + 0.1, H - 5.2, H - 3.0, BLUE, n);
  k.team = true;
  k.band(u, v, r + 0.12, H - 2.6, H - 1.1, TEAM0, n);
  k.team = false;
  k.cap(u, v, r, H, '#f4f7fa', 0.22, n, 3);
  k.rod([u - r * 0.18, v + r * 0.98, 0], [u - r * 0.85, v + r * 0.52, H], 0.9, '#48525c');
}

function megaKero(k) {
  ground(k, '#a6aeb4');
  fl(k, -118, 118, 16, 32, ASPH); // Haupt-Tankwagenstraße
  fl(k, -28, -14, -118, 118, ASPH); // Nord-Süd-Zufahrt
  fl(k, -114, 12, -114, 12, '#969ea5'); // Betonfeld der Kugeltanks
  fl(k, 22, 114, -56, 12, '#949ca3'); // Auffangwanne Jet-A1-Rundtanks

  // Kugeltankfeld Nordwest: 5 große weiße Kugeltanks mit blauen Gürteln & Laufstegen
  bund3d(k, -114, 12, -114, 12, 2.8);
  megaKeroSphere(k, -52, -52, 17, 5);
  megaKeroSphere(k, -88, -86, 12.5, 4.5);
  megaKeroSphere(k, -16, -86, 12.5, 4.5);
  megaKeroSphere(k, -88, -16, 12.5, 4.5);
  megaKeroSphere(k, -16, -16, 12.5, 4.5);
  // Blaue Laufstege & Sammelleitungen zwischen den Kugeltanks
  k.pipe([[-88, -86, 22], [-52, -52, 26], [-16, -86, 22]], 1.8, BLUE);
  k.pipe([[-88, -16, 22], [-52, -52, 26], [-16, -16, 22]], 1.8, BLUE);
  beacon(k, -52, -52, 41.5, 0.95);

  // Hydrotreater & Entschwefelung Nordost (silber-weiß mit blauen Ringen)
  megaColumn(k, 38, -92, 6.2, 114, { color: '#e4eaf0', band: BLUE, beaconTop: true });
  megaColumn(k, 60, -84, 5.2, 92, { color: '#dde4ea', band: TEAM0, team: true });
  megaColumn(k, 80, -96, 4.6, 76, { color: '#e4eaf0', band: BLUE });
  // Hydrotreater-Reaktoren & Wärmetauscher
  k.box(28, 74, -74, -60, 0, 14, '#d3dae0', '#c0c8cf', { mat: 'metal' });
  k.wallBand(28, 74, -74, -60, 10.5, 12.8, BLUE);
  k.pipe([[38, -92, 64], [60, -84, 64], [80, -96, 56]], 2.0, BLUE);
  // Hohe Fackel / Abblasekamin Nordost (Peak 140)
  k.stack(106, -98, 3.0, 1.5, 131.5, { color: '#dfe5ea', bands: 2, n: 10 });
  flareFlame(k, 106, -98, 131.5, 2.5);
  beacon(k, 106, -98, 131.7, 1.1);

  // Zwei große Jet-A1-Rundtanks mit blauen Ringen
  bund3d(k, 22, 114, -56, 12, 2.8);
  megaKeroTank(k, 50, -22, 18, 25);
  megaKeroTank(k, 90, -22, 16, 23);

  // Blaue Rohrbrücken durch das gesamte Terminal
  k.rack('u', -108, 108, 10, 11, [BLUE, '#e2e8ee', BLUE, '#8aa4bf']);
  k.rack('v', -100, 74, 18, 11, [BLUE, '#e2e8ee', BLUE]);

  // Südwest: Pipeline-Pumpstation & 6 liegende weiße Drucktanks mit blauem Band
  walls3d(k, -110, -40, 42, 74, 17, '#dce2e7', { ribs: 3.5, band: BLUE });
  k.team = true;
  k.wallBand(-110, -40, 42, 74, 12.2, 13.8, TEAM0);
  k.team = false;
  k.parapet(-110, -40, 42, 74, 17, '#dce2e7', DECK);
  strip3d(k, 's', 74, -104, -46, 6, 10.5, 6);
  strip3d(k, 'n', 42, -104, -46, 6, 10.5, 6);
  for (const fu of [-96, -75, -54]) k.fan(fu, 58, 15.7, 4.4);
  // Drucktanks (Bullets) in zwei Reihen
  for (const bv of [86, 100]) {
    for (const [a0, a1] of [[-110, -78], [-72, -40]]) {
      k.hcyl('u', a0, a1, bv, 5.2, 4.2, KTANK, k.coarse ? 8 : 12);
      k.hcyl('u', (a0 + a1) / 2 - 2.4, (a0 + a1) / 2 + 2.4, bv, 5.2, 4.32, BLUE, k.coarse ? 8 : 12);
    }
  }
  // Pipeline-Ausgangsmanifold West
  k.pipe([[-110, 56, 6], [-120, 56, 6]], 2.2, BLUE);
  k.pipe([[-110, 62, 6], [-120, 62, 6]], 2.2, BLUE);

  // Süd-Mitte: Moderner Terminal-Leitstand (verglaste Kanzel)
  megaOffice(k, -28, 2, 42, 74, 24, '#e4e9ee', 67, { glassTop: true });
  k.wallBand(-28, 2, 42, 74, 18.5, 20.5, BLUE);
  k.flagpole(-28, 80, 0, 24, TEAM0, true);

  // Südost: Große moderne Flugfeld-Tankwagenhalle mit Tonnendach, blauen Bändern & 4 Tankwagen
  walls3d(k, 14, 112, 40, 86, 20, '#e3e8ec', { ribs: 4, band: BLUE });
  k.team = true;
  k.wallBand(14, 112, 40, 86, 15.2, 16.8, TEAM0);
  k.team = false;
  k.vault('u', 14, 112, 40, 86, 20, 9.5, '#cbd4dc', '#e3e8ec', k.coarse ? 6 : 10, 'metal');
  // Durchgehende blaue Dach-Lichtraupe auf dem Tonnendach (nachts hell)
  k.box(22, 104, 60.5, 65.5, 29.2, 31.8, BLUE, '#5a8ab5', { mat: 'metal' });
  k.facePanel('s', 65.5, 24, 102, 29.6, 31.3, '#6899bd', 0.1, { mat: null, win: GLOW_NIGHT, snow: false });
  k.facePanel('n', 60.5, 24, 102, 29.6, 31.3, '#6899bd', 0.1, { mat: null, win: GLOW_NIGHT, snow: false });
  // Durchgehende leuchtende Oberlichter & 5 Hallentore
  k.facePanel('s', 86, 20, 106, 11.5, 14.8, '#5584a8', 0.14, { mat: null, win: GLOW_NIGHT, snow: false });
  k.facePanel('n', 40, 20, 106, 11.5, 14.8, '#5584a8', 0.14, { mat: null, win: GLOW_NIGHT, snow: false });
  for (const gu of [26, 44, 62, 80, 98]) {
    gate3d(k, 's', 86, gu, 10, 9.8, '#89a3bd');
    gate3d(k, 'n', 40, gu, 10, 9.8, '#89a3bd');
  }
  // Flugfeld-Tankwagen auf dem Vorfeld
  fl(k, 10, 114, 88, 114, '#8d949a');
  for (const lu of [28, 54, 80, 102]) lorry3d(k, lu, 100, 'v', BLUE, 'tank', { tank: KTANK, band: BLUE });
  for (const [lu, lv] of [[-114, 24], [-34, 24], [10, 24], [114, 24], [10, 110], [114, 110]]) floodMast(k, lu, lv, 24);
}

// ---------- Schnittstelle ----------

const BUILD = { bm: megaBm, steel: megaSteel, mun: megaMun, fuel: megaFuel, kero: megaKero };
const cache = new Map();

/** Gibt es ein 3D-Megawerk für diese Werkart? */
export const hasMegaWorks3d = (kind) => !!BUILD[kind];

/** Cache-Schlüssel der Geometrie (Teamfarbe kommt je Instanz über instanceColor). */
export const megaWorksKey = (kind) => `mega|${kind}`;

/**
 * 3D-Geometrie eines 4 × 4-Megawerks (Art aus WORKS), einmal je Art und Detailstufe (coarse) gebaut.
 * Ankerpunkt = Mitte des 4 × 4-Quadrats am Boden.
 */
export function megaWorksGeometry(kind, coarse = false) {
  const f = BUILD[kind];
  if (!f) return null;
  const key = coarse ? `${megaWorksKey(kind)}|c` : megaWorksKey(kind);
  let g = cache.get(key);
  if (!g) {
    const k = new Kit3D({ coarse });
    k.fh = 0.01;
    f(k);
    g = k.geometry();
    cache.set(key, g);
  }
  return g;
}

/**
 * Dampf-, Rauch- und Funkenquellen eines Megawerks: [{ u, v, h, s, kind }] ab der Mitte des 4 × 4-Quadrats.
 * kind: 'steam' (weißer Dampf), 'smoke' (dunkler Industriequalm), 'spark' (glühende Funken im Hüttenwerk).
 */
const MEGA_FX = {
  bm: [
    { u: -24, v: -110, h: 130, s: 7.5, kind: 'steam' },
    { u: 22, v: -110, h: 130, s: 7.5, kind: 'steam' },
  ],
  steel: [
    { u: 65, v: -88, h: 53, s: 11, kind: 'steam' },
    { u: 10, v: -110, h: 123, s: 8, kind: 'smoke' },
    { u: -32, v: -56, h: 146, s: 7.5, kind: 'smoke' },
    { u: -46, v: 17, h: 74, s: 9, kind: 'smoke' },
    { u: -78, v: 17, h: 74, s: 8, kind: 'spark' },
    { u: -32, v: -44, h: 12, s: 6.5, kind: 'spark' },
  ],
  mun: [
    { u: -44, v: -14, h: 52, s: 5.5, kind: 'steam' },
  ],
  fuel: [
    { u: -67, v: -66, h: 142, s: 8.5, kind: 'steam' },
    { u: -97, v: -29, h: 74, s: 6.5, kind: 'steam' },
    { u: -110, v: 42, h: 132, s: 7.5, kind: 'smoke' },
    { u: -110, v: -98, h: 117, s: 6.5, kind: 'smoke' },
  ],
  kero: [
    { u: 106, v: -98, h: 138, s: 6.5, kind: 'steam' },
    { u: 38, v: -92, h: 118, s: 6, kind: 'steam' },
  ],
};

export function megaWorksFx(kind) {
  return MEGA_FX[kind] ?? [];
}
