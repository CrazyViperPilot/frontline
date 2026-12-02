// Erzeugt die feste Karte „Village“ (js/data/maps/village.js), Paket „Feste Karten“.
// Aufruf: node tools/maps/village.mjs   (schreibt die Datei neu und prüft sie mit checkMap)
//
// Vorbild: Horn im Hunsrück (Rhein-Hunsrück-Kreis, Rheinland-Pfalz; 50° 02' 40" N, 7° 32' 33" O, 440 m ü. NHN, ~390 Einwohner).
// Aufbau: Die Dorfmitte von Horn (Dorfplatz an der Kreuzung Hauptstraße K 39 / Wilhelm-Oertel-Straße / Simmerner Straße K 40)
// liegt exakt in der Mitte der Konfliktzone (5536, 5536). Rings um den historischen Ortskern mit Fachwerk-Quereinhäusern,
// Evangelischer Kirche (barocker Saalbau + Turm + Bruchstein-Friedhofsmauer), Gemeindehaus und Bauernhöfen liegen die typischen
// Hunsrück-Hänge mit Viehweiden („Hoorener Kii“), Äckern, der mittelalterlichen Turmhügelburg „Horner Burg“ im Westen, dem
// Feuerlöschteich im Osten und bewaldeten Höhenzügen (Laubacher Höhe NO, Klingelbach-Höhe SW, Kastellauner Rücken NW,
// Budenbacher Höhe SO). 7 Flaggen A bis G, 4 Startpunkte an den Kartenseiten (layout 'sides').
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Relief, COARSE_N, RELIEF, setRelief } from '../../js/game/relief.js';
import { makeRng } from '../../js/core/rng.js';
import { normalizeMap, checkMap, accessRoutes } from '../../js/game/mapdata.js';

const W = 11072;
const C = W / 2;
const TILE = 32;
const rng = makeRng(20261202);
const rnd = (a, b) => a + (b - a) * rng.next();
const ri = (a, b) => Math.round(rnd(a, b));
const mirror = (p) => ({ ...p, x: W - p.x, y: W - p.y });
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// ---------- Eckdaten ----------

const spawns = [
  { x: C, y: W - 760 }, // Blau: Süden (Simmerner Straße / K 40)
  { x: C, y: 760 }, // Rot: Norden (Richtung Kastellaun / L 218)
  { x: 760, y: C }, // Grün: Westen (Klingelbach / L 218)
  { x: W - 760, y: C }, // Gelb: Osten (Richtung Bubach / K 39)
];

// 7 Flaggen A–G (alle vollständig im Quadrat [2236, 8836], Abstand >= r1 + r2 + 120)
const FLAGS = [
  { x: C, y: C, r: 540, name: 'Dorfplatz' }, // A: Ortsmitte Horn = Mitte der Konfliktzone
  { x: C, y: 3600, r: 520, name: 'Kirche' }, // B: Ev. Kirche & Friedhof (Wilhelm-Oertel-Straße)
  { x: 3350, y: C, r: 520, name: 'Horner Burg' }, // C: Mittelalterliche Motte / Ringwall im Westen
  { x: W - 3350, y: C, r: 520, name: 'Feuerlöschteich' }, // D: Löschteich, Feuerwehr & Osthof (K 39)
  { x: 7500, y: 3400, r: 520, name: 'Laubacher Höhe' }, // E: Bewaldeter Höhenzug Richtung Laubach (NO)
  { x: W - 7500, y: W - 3400, r: 520, name: 'Klingelbach-Höhe' }, // F: Bewaldeter Höhenzug im SW
  { x: C, y: W - 3600, r: 520, name: 'Simmerner Straße' }, // G: Südeingang, Bauernhöfe & Viehweiden
];
const [FA, FB, FC, FD, FE, FF, FG] = FLAGS;

// Zwei kleine Teiche (Burggraben/Klingelbach-Quelle bei der Horner Burg, Feuerlöschteich im Osten)
const PONDS = [
  { x: 3000, y: C - 320, r: 140 }, // Klingelbach-Quellteich an der Horner Burg
  { x: W - 3000, y: C - 320, r: 140 }, // Feuerlöschteich Horn
];
const isWet = (x, y, pad = 36) => PONDS.some((p) => dist(x, y, p.x, p.y) < p.r + pad);

// ---------- Straßen ----------

const roads = [];
function segDist(x, y, s) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / l2));
  return Math.hypot(x - s.x1 - t * dx, y - s.y1 - t * dy);
}
const roadDist = (x, y) => (roads.length ? Math.min(...roads.map((s) => segDist(x, y, s) - s.w / 2)) : 1e9);
// Schräge Straßen werden Feldwege: befestigte Straßen rasten in der Zone auf das Stadtraster (64 px) und laufen gerade
const pushRoad = (x1, y1, x2, y2, w, dirt) => roads.push({ x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2), w, ...(dirt ? { dirt: true } : {}) });
const road = (x1, y1, x2, y2, w = 64, dirt = false) => {
  if (Math.abs(x2 - x1) > 1 && Math.abs(y2 - y1) > 1) [w, dirt] = [Math.min(w, 44), true];
  pushRoad(x1, y1, x2, y2, w, dirt);
};
const roadPath = (pts, w = 64, dirt = false) => {
  for (let i = 0; i < pts.length - 1; i++) road(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, w, dirt);
};

// 1. Hauptachsen durch das Dorf (auf 64-px-Raster: C = 5536 = 86.5 * 64, nahe 5504/5568)
// Hauptstraße (K 39): West → Horner Burg → Dorfplatz → Feuerlöschteich → Ost
road(1000, C, W - 1000, C, 64);
// Wilhelm-Oertel-Straße (N) & Simmerner Straße / K 40 (S): Nord → Kirche → Dorfplatz → Süd
road(C, 1000, C, W - 1000, 64);

// 2. Historischer Ortskern Horn: Seitenstraßen („An der Port“ im Norden, „Am Budenbacher Weg“ im Süden, West- & Ostgasse)
const VX0 = C - 768; // 4768
const VX1 = C + 768; // 6304
const VY0 = C - 640; // 4896 (An der Port)
const VY1 = C + 640; // 6176 (Am Budenbacher Weg)
road(VX0 - 384, VY0, VX1 + 384, VY0, 48); // An der Port (Nord-Querstraße)
road(VX0 - 384, VY1, VX1 + 384, VY1, 48); // Am Budenbacher Weg (Süd-Querstraße)
road(VX0, VY0 - 256, VX0, VY1 + 256, 48); // Westgasse
road(VX1, VY0 - 256, VX1, VY1 + 256, 48); // Ostgasse

// Kleine Querstiche im Ortskern (Kirchweg im Norden, Hofgasse im Süden)
road(C - 448, FB.y + 384, C + 448, FB.y + 384, 48); // Kirchstraße / Pfarrhausweg
road(C - 448, FG.y - 384, C + 448, FG.y - 384, 48); // Südring / Hofweg

// 3. Hunsrück-Wirtschaftswege & Feldwege rund ums Dorf (verbinden alle Flaggen und Flanken)
// Nordost: Kirche → Laubacher Höhe → Feuerlöschteich
roadPath([{ x: C + 160, y: FB.y - 180 }, { x: 6500, y: 3220 }, { x: FE.x - 160, y: FE.y - 20 }], 44, true);
roadPath([{ x: FE.x + 80, y: FE.y + 180 }, { x: 7820, y: 4520 }, { x: FD.x + 60, y: FD.y - 180 }], 44, true);
// Südwest (gespiegelt): Simmerner Straße → Klingelbach-Höhe → Horner Burg
roadPath([{ x: C - 160, y: FG.y + 180 }, { x: W - 6500, y: W - 3220 }, { x: FF.x + 160, y: FF.y + 20 }], 44, true);
roadPath([{ x: FF.x - 80, y: FF.y - 180 }, { x: W - 7820, y: W - 4520 }, { x: FC.x - 60, y: FC.y + 180 }], 44, true);
// Nordwest: Kirche → Kastellauner Rücken → Horner Burg (L 218-Flanke)
roadPath([{ x: C - 180, y: FB.y }, { x: 4250, y: 3500 }, { x: 3550, y: 4300 }, { x: FC.x + 80, y: FC.y - 180 }], 44, true);
// Südost (gespiegelt): Simmerner Straße → Budenbacher Höhe → Feuerlöschteich
roadPath([{ x: C + 180, y: FG.y }, { x: W - 4250, y: W - 3500 }, { x: W - 3550, y: W - 4300 }, { x: FD.x - 80, y: FD.y + 180 }], 44, true);
// Diagonale Feldwege vom Ortsrand zu den beiden Höhenflaggen
roadPath([{ x: VX1 + 260, y: VY0 - 60 }, { x: 6950, y: 4180 }, { x: FE.x - 140, y: FE.y + 140 }], 40, true);
roadPath([{ x: VX0 - 260, y: VY1 + 60 }, { x: W - 6950, y: W - 4180 }, { x: FF.x + 140, y: FF.y - 140 }], 40, true);

// ---------- Gelände (Hunsrück-Hochfläche, Hügel und kleine Teiche) ----------

const HILLS = [
  // Haupt-Höhenzüge (470–485 m ü. NHN in der Realität)
  { x: 7750, y: 2950, r: 1050, h: 92 }, // Laubacher Höhe (NO, bewaldet)
  { x: W - 7750, y: W - 2950, r: 1050, h: 92 }, // Klingelbach-Höhe (SW, bewaldet)
  { x: 3250, y: 3150, r: 920, h: 68 }, // Kastellauner Rücken (NW)
  { x: W - 3250, y: W - 3150, r: 920, h: 68 }, // Budenbacher Höhe (SO)
  // Sanfte Geländewellen um das Dorf (Viehweiden-Hänge)
  { x: C, y: C, r: 1650, h: 16 }, // leichte Hunsrück-Kuppe, auf der Horn liegt
  { x: C, y: 3920, r: 520, h: 16 }, // Kirchhügel (Wilhelm-Oertel-Straße)
  { x: 3350, y: C, r: 340, h: 20 }, // Burghügel (Motte Horner Burg)
  { x: 4300, y: 6900, r: 620, h: 34 }, // Südwest-Hang
  { x: W - 4300, y: W - 6900, r: 620, h: 34 }, // Nordost-Hang
];

function baseHeight(x, y) {
  let h = 16;
  // Natürliche Hunsrück-Wellen
  h += 6 * Math.sin(x / 920 + 0.9) * Math.sin(y / 1050 + 0.5) + 4 * Math.sin((x - y) / 1600 + 1.4);
  for (const k of HILLS) {
    const d = dist(x, y, k.x, k.y);
    if (d < k.r) h += k.h * 0.5 * (1 + Math.cos((Math.PI * d) / k.r));
  }
  // Startgelände eben (Hauptstadt und Stadtbau)
  let flat = 1;
  for (const s of spawns) flat = Math.min(flat, smooth(1500, 2550, dist(x, y, s.x, s.y)));
  // Flaggenmasten und Dorfplatz befahrbar sanft
  for (const f of FLAGS) flat = Math.min(flat, 0.35 + 0.65 * smooth(140, 420, dist(x, y, f.x, f.y)));
  // Straßen-Trassen glätten (damit Fahrzeuge nie an steilen Böschungen hängen)
  const rd = roadDist(x, y);
  flat = Math.min(flat, 0.4 + 0.6 * smooth(30, 220, rd));
  return 16 + (h - 16) * flat;
}

const coarse = new Float32Array(COARSE_N * COARSE_N);
for (let j = 0; j < COARSE_N; j++) {
  for (let i = 0; i < COARSE_N; i++) {
    const x = i * RELIEF.res;
    const y = j * RELIEF.res;
    let h = baseHeight(x, y);
    for (const p of PONDS) {
      const d = dist(x, y, p.x, p.y);
      if (d < p.r) h = Math.min(h, RELIEF.water - 3 - 18 * (1 - (d / p.r) ** 2));
      else if (d < p.r + 180) h = Math.min(h, RELIEF.water + 3 + (h - RELIEF.water - 3) * smooth(p.r, p.r + 180, d));
    }
    coarse[j * COARSE_N + i] = h;
  }
}

// ---------- Belegung (damit nichts übereinander steht) ----------

const taken = []; // { x0, y0, x1, y1 } oder { x, y, r }
const hitRect = (x0, y0, x1, y1, pad = 0) =>
  taken.some((o) =>
    o.r !== undefined
      ? o.x + o.r + pad > x0 && o.x - o.r - pad < x1 && o.y + o.r + pad > y0 && o.y - o.r - pad < y1
      : o.x0 - pad < x1 && o.x1 + pad > x0 && o.y0 - pad < y1 && o.y1 + pad > y0,
  );
const rectFree = (x, y, w, h, pad = 10) => {
  if (hitRect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, pad)) return false;
  for (const [cx, cy] of [
    [x - w / 2, y - h / 2],
    [x + w / 2, y - h / 2],
    [x - w / 2, y + h / 2],
    [x + w / 2, y + h / 2],
    [x, y],
  ]) {
    if (isWet(cx, cy, 48) || roadDist(cx, cy) < 12) return false;
  }
  if (FLAGS.some((f) => Math.abs(f.x - x) < w / 2 + 100 && Math.abs(f.y - y) < h / 2 + 100)) return false;
  if (spawns.some((s) => Math.abs(s.x - x) < w / 2 + 450 && Math.abs(s.y - y) < h / 2 + 450)) return false;
  return true;
};

const buildings = [];
function addBuilding(b, force = false) {
  if (!force && !rectFree(b.x, b.y, b.w, b.h)) return false;
  buildings.push(b);
  taken.push({ x0: b.x - b.w / 2, y0: b.y - b.h / 2, x1: b.x + b.w / 2, y1: b.y + b.h / 2 });
  return true;
}

// ---------- Plätze & Bürgersteige (Dorfplatz Horn & Hauptstraße) ----------

const plazas = [
  // Dorfplatz rund um die zentrale Kreuzung (5536, 5536)
  { x: C - 128, y: C - 128, w: 192, h: 192 },
  { x: C + 128, y: C - 128, w: 192, h: 192 },
  { x: C - 128, y: C + 128, w: 192, h: 192 },
  { x: C + 128, y: C + 128, w: 192, h: 192 },
  // Kirchvorplatz an der Evangelischen Kirche (Wilhelm-Oertel-Straße)
  { x: FB.x + 145, y: FB.y + 140, w: 128, h: 128 },
  // Vorplatz Gemeindehaus
  { x: C - 280, y: C + 190, w: 160, h: 96 },
];

const walks = [
  // Bürgersteige entlang der Hauptstraße im Ortskern
  { x1: VX0 - 300, y1: C - 44, x2: C - 220, y2: C - 44, w: 18 },
  { x1: C + 220, y1: C - 44, x2: VX1 + 300, y2: C - 44, w: 18 },
  { x1: VX0 - 300, y1: C + 44, x2: C - 220, y2: C + 44, w: 18 },
  { x1: C + 220, y1: C + 44, x2: VX1 + 300, y2: C + 44, w: 18 },
  // Bürgersteige entlang Wilhelm-Oertel-Straße & Simmerner Straße im Ortskern
  { x1: C - 44, y1: VY0 + 30, x2: C - 44, y2: C - 220, w: 18 },
  { x1: C + 44, y1: VY0 + 30, x2: C + 44, y2: C - 220, w: 18 },
  { x1: C - 44, y1: C + 220, x2: C - 44, y2: VY1 - 30, w: 18 },
  { x1: C + 44, y1: C + 220, x2: C + 44, y2: VY1 - 30, w: 18 },
];

// ---------- Gebäude (Horn im Hunsrück) ----------

// 1. Dorfplatz & Ortskern (Flagge A: Mitte der Konfliktzone)
// Gemeindehaus Horn (Südwest am Dorfplatz) & W. O. von Horn-Museum (Nordost an der Hauptstraße)
addBuilding({ x: C - 320, y: C + 210, w: 170, h: 96, kind: 'hall' }); // Gemeindehaus
addBuilding({ x: C + 290, y: C - 170, w: 108, h: 86, kind: 'house' }); // W. O. von Horn-Museum (Hauptstr. 11)
addBuilding({ x: C - 270, y: C - 180, w: 100, h: 84, kind: 'house' }); // Fachwerk-Quereinhaus am Dorfplatz
addBuilding({ x: C + 270, y: C + 185, w: 104, h: 82, kind: 'house' }); // Gasthof / Dorfladen

// Häuserzeilen entlang Hauptstraße (K 39), Wilhelm-Oertel-Straße, Simmerner Straße, An der Port & Am Budenbacher Weg
const coreHouses = [
  // Hauptstraße West (Nord- und Südseite)
  [C - 480, C - 140], [C - 630, C - 145], [C - 940, C - 140], [C - 1100, C - 148],
  [C - 510, C + 150], [C - 650, C + 145], [C - 940, C + 148], [C - 1100, C + 140],
  // Hauptstraße Ost (Nord- und Südseite)
  [C + 470, C - 145], [C + 620, C - 140], [C + 940, C - 145], [C + 1100, C - 140],
  [C + 470, C + 145], [C + 620, C + 150], [C + 940, C + 140], [C + 1100, C + 148],
  // Wilhelm-Oertel-Straße (Nord vom Dorfplatz)
  [C - 150, C - 360], [C - 145, C - 500], [C - 150, C - 820], [C - 145, C - 980],
  [C + 150, C - 360], [C + 145, C - 500], [C + 150, C - 820], [C + 145, C - 980],
  // Simmerner Straße (Süd vom Dorfplatz)
  [C - 150, C + 370], [C - 145, C + 510], [C - 150, C + 820], [C - 145, C + 980],
  [C + 150, C + 370], [C + 145, C + 510], [C + 150, C + 820], [C + 145, C + 980],
  // An der Port (Nord-Querstraße)
  [C - 350, VY0 - 135], [C - 560, VY0 - 140], [C - 960, VY0 - 135],
  [C + 350, VY0 - 135], [C + 560, VY0 - 140], [C + 960, VY0 - 135],
  [C - 390, VY0 + 135], [C + 390, VY0 + 135],
  // Am Budenbacher Weg (Süd-Querstraße)
  [C - 350, VY1 + 135], [C - 560, VY1 + 140], [C - 960, VY1 + 135],
  [C + 350, VY1 + 135], [C + 560, VY1 + 140], [C + 960, VY1 + 135],
  [C - 390, VY1 - 135], [C + 390, VY1 - 135],
  // Westgasse & Ostgasse
  [VX0 - 140, C - 360], [VX0 - 140, C + 360],
  [VX1 + 140, C - 360], [VX1 + 140, C + 360],
];
for (const [x, y] of coreHouses) {
  addBuilding({ x: x + ri(-10, 10), y: y + ri(-10, 10), w: ri(82, 98), h: ri(68, 84), kind: 'house' });
}

// Scheunen (Hunsrücker Hakenhöfe / Quereinhäuser) am Ortsrand
addBuilding({ x: VX0 - 210, y: VY0 - 250, w: 180, h: 90, kind: 'hall' });
addBuilding({ x: VX1 + 210, y: VY1 + 250, w: 180, h: 90, kind: 'hall' });
addBuilding({ x: VX1 + 210, y: VY0 - 250, w: 160, h: 86, kind: 'hall' });
addBuilding({ x: VX0 - 210, y: VY1 + 250, w: 160, h: 86, kind: 'hall' });

// 2. Flagge B: Evangelische Kirche Horn & Friedhof (Wilhelm-Oertel-Straße 11)
addBuilding({ x: FB.x + 255, y: FB.y + 140, w: 80, h: 80, kind: 'tower' }); // Kirchturm
addBuilding({ x: FB.x + 395, y: FB.y + 140, w: 170, h: 92, kind: 'hall' }); // Barocker Saalbau (1781/82)
// Historische Hofanlage Pfarrhaus (Wilhelm-Oertel-Str. 4) & Nachbarhäuser
addBuilding({ x: FB.x - 240, y: FB.y + 180, w: 100, h: 84, kind: 'house' });
addBuilding({ x: FB.x - 260, y: FB.y + 300, w: 160, h: 82, kind: 'hall' });
addBuilding({ x: FB.x - 230, y: FB.y - 180, w: 92, h: 78, kind: 'house' });
addBuilding({ x: FB.x + 230, y: FB.y - 260, w: 92, h: 78, kind: 'house' });

// 3. Flagge G: Simmerner Straße (Südeingang, Bauernhöfe)
addBuilding({ x: FG.x - 260, y: FG.y - 170, w: 180, h: 92, kind: 'hall' }); // Großer Bauernhof / Scheune
addBuilding({ x: FG.x - 240, y: FG.y + 160, w: 94, h: 80, kind: 'house' });
addBuilding({ x: FG.x + 240, y: FG.y - 170, w: 96, h: 80, kind: 'house' });
addBuilding({ x: FG.x + 260, y: FG.y + 180, w: 160, h: 88, kind: 'hall' });
addBuilding({ x: FG.x - 360, y: FG.y - 310, w: 88, h: 76, kind: 'house' });
addBuilding({ x: FG.x + 360, y: FG.y - 310, w: 88, h: 76, kind: 'house' });

// 4. Flagge C: Horner Burg (mittelalterlicher Ringwall / Motte im Westen)
addBuilding({ x: FC.x - 250, y: FC.y + 230, w: 92, h: 76, kind: 'house' }); // Forsthaus / Mühle am Klingelbach
addBuilding({ x: FC.x + 340, y: FC.y - 190, w: 92, h: 76, kind: 'house' }); // Aussiedlerhof West
addBuilding({ x: FC.x + 360, y: FC.y + 210, w: 160, h: 86, kind: 'hall' }); // Scheune West

// 5. Flagge D: Feuerlöschteich & Freiwillige Feuerwehr Horn (Osten an der K 39)
addBuilding({ x: FD.x - 290, y: FD.y - 170, w: 170, h: 92, kind: 'hall' }); // Freiwillige Feuerwehr Horn
addBuilding({ x: FD.x - 280, y: FD.y + 185, w: 94, h: 78, kind: 'house' });
addBuilding({ x: FD.x + 280, y: FD.y + 195, w: 94, h: 78, kind: 'house' });
addBuilding({ x: FD.x + 310, y: FD.y + 320, w: 160, h: 86, kind: 'hall' }); // Osthof-Scheune

// 6. Flagge E: Laubacher Höhe (NO) – Grillhütte & Berghof
addBuilding({ x: FE.x - 250, y: FE.y - 180, w: 94, h: 76, kind: 'house' }); // Grillhütte / Berghof
addBuilding({ x: FE.x + 270, y: FE.y - 160, w: 160, h: 86, kind: 'hall' }); // Feldscheune

// 7. Flagge F: Klingelbach-Höhe (SW) – Aussiedlerhof
addBuilding({ x: FF.x + 250, y: FF.y + 180, w: 94, h: 76, kind: 'house' });
addBuilding({ x: FF.x - 270, y: FF.y + 160, w: 160, h: 86, kind: 'hall' });

// ---------- Felder & Viehweiden („Hoorener Kii“ auf den Hängen rings um Horn) ----------

const fields = [];
const CROPS = ['wheat', 'rape', 'green', 'soil'];
const addField = (x, y, w, h, crop, kind = 'field') => {
  if (!rectFree(x, y, w, h, -30)) return;
  fields.push({ x, y, w, h, kind, ...(kind === 'field' ? { crop } : {}) });
};
// Felder & Weiden in den vier Sektoren rund ums Dorf
const FIELD_SPECS = [
  // Nordost-Hänge (zwischen Kirche, Dorf und Laubacher Höhe)
  [6500, 4150, 340, 260, 'wheat', 'field'],
  [6880, 4450, 320, 260, null, 'pasture'],
  [6480, 3680, 320, 260, 'rape', 'field'],
  [6880, 3680, 320, 260, 'green', 'field'],
  [6250, 2650, 340, 260, 'soil', 'field'],
  [6650, 2650, 340, 260, 'wheat', 'field'],
  // Nordwest-Hänge (zwischen Kirche, Dorf und Horner Burg)
  [4550, 4150, 340, 260, null, 'pasture'],
  [4160, 4480, 320, 260, 'wheat', 'field'],
  [4550, 3680, 320, 260, 'green', 'field'],
  [4820, 2650, 340, 260, 'rape', 'field'],
  [4420, 2650, 340, 260, null, 'pasture'],
  // Südwest-Hänge (gespiegelt, zwischen Dorf, Horner Burg und Klingelbach-Höhe)
  [W - 6500, W - 4150, 340, 260, 'rape', 'field'],
  [W - 6880, W - 4450, 320, 260, null, 'pasture'],
  [W - 6480, W - 3680, 320, 260, 'wheat', 'field'],
  [W - 6880, W - 3680, 320, 260, 'soil', 'field'],
  [W - 6250, W - 2650, 340, 260, 'green', 'field'],
  [W - 6650, W - 2650, 340, 260, 'wheat', 'field'],
  // Südost-Hänge (Am Budenbacher Weg, Richtung Budenbach)
  [W - 4550, W - 4150, 340, 260, null, 'pasture'],
  [W - 4160, W - 4480, 320, 260, 'soil', 'field'],
  [W - 4550, W - 3680, 320, 260, 'rape', 'field'],
  [W - 4820, W - 2650, 340, 260, 'wheat', 'field'],
  [W - 4420, W - 2650, 340, 260, null, 'pasture'],
  // Zusätzliche Weiden an den äußeren Zufahrten
  [2550, 4750, 320, 260, null, 'pasture'],
  [W - 2550, W - 4750, 320, 260, null, 'pasture'],
  [2550, 6350, 320, 260, 'green', 'field'],
  [W - 2550, W - 6350, 320, 260, 'green', 'field'],
];
for (const [x, y, w, h, crop, kind] of FIELD_SPECS) addField(x, y, w, h, crop, kind);

// ---------- Props (Dorfdetails: Brunnen, Friedhofsmauer, Zäune, Hecken, Bänke, Heuballen) ----------

const props = [];
const propCellsUsed = new Set();
const propFree = (x, y, pad = 16) =>
  !isWet(x, y, 20) &&
  roadDist(x, y) > pad &&
  !hitRect(x - pad, y - pad, x + pad, y + pad, 4) &&
  !FLAGS.some((f) => dist(x, y, f.x, f.y) < 84) &&
  !spawns.some((s) => dist(x, y, s.x, s.y) < 420);

function addProp(kind, x, y, extra = {}) {
  if (!propFree(x, y, 10)) return false;
  props.push({ kind, x: Math.round(x), y: Math.round(y), ...extra });
  return true;
}
function addLineProp(kind, x0, y0, x1, y1, gateAt = -1) {
  const steps = Math.max(Math.abs(Math.round((x1 - x0) / TILE)), Math.abs(Math.round((y1 - y0) / TILE)));
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    const cx = Math.floor((x0 + (x1 - x0) * t) / TILE) * TILE + TILE / 2;
    const cy = Math.floor((y0 + (y1 - y0) * t) / TILE) * TILE + TILE / 2;
    const key = `${cx},${cy}`;
    if (propCellsUsed.has(key)) continue;
    if (!propFree(cx, cy, 14)) continue;
    propCellsUsed.add(key);
    props.push({ kind, x: cx, y: cy, ...(i === gateAt ? { gate: 1 } : {}) });
  }
}

// Dorfplatz-Ausstattung: Dorfbrunnen, Bushaltestelle, Bänke, Verkehrsschilder
addProp('well', C - 110, C - 110);
addProp('bus_stop', C + 125, C - 66, { rot: 0 });
addProp('bench', C - 140, C - 78, { rot: 0 });
addProp('bench', C + 110, C + 105, { rot: 4 });
addProp('road_sign', C - 55, C + 55);
addProp('road_sign', C + 55, C - 55);

// Evangelische Kirche: barocke Bruchstein-Friedhofsmauer (mit Toren) + gusseiserner Brunnen
const KX0 = FB.x + 176;
const KX1 = FB.x + 528;
const KY0 = FB.y + 16;
const KY1 = FB.y + 272;
addLineProp('wall_stone', KX0, KY0, KX1, KY0, 5);
addLineProp('wall_stone', KX0, KY1, KX1, KY1, 5);
addLineProp('wall_stone', KX0, KY0, KX0, KY1, 4);
addLineProp('wall_stone', KX1, KY0, KX1, KY1, 4);
addProp('well', FB.x + 130, FB.y + 110); // Historischer Gusseisen-Brunnen (Wilhelm-Oertel-Str. 11)
addProp('bench', FB.x + 130, FB.y + 150, { rot: 2 });

// Horner Burg: historische Bruchstein-Wallreste & Wanderbänke am Burghügel
addProp('bench', FC.x - 105, FC.y - 95, { rot: 1 });
addProp('bench', FC.x + 105, FC.y + 95, { rot: 5 });
addProp('log_pile', FC.x - 180, FC.y + 150, { rot: 2 });

// Feuerlöschteich: Holzzaun-Abschnitt & Sitzbank
addProp('bench', FD.x + 120, FD.y - 125, { rot: 4 });
addProp('log_pile', FD.x + 185, FD.y + 140, { rot: 0 });

// Holzzäune & Hecken entlang ausgewählter Dorf-Grundstücke
addLineProp('hedge', C - 704, VY0 - 64, C - 448, VY0 - 64);
addLineProp('hedge', C + 448, VY0 - 64, C + 704, VY0 - 64);
addLineProp('hedge', C - 704, VY1 + 64, C - 448, VY1 + 64);
addLineProp('hedge', C + 448, VY1 + 64, C + 704, VY1 + 64);
addLineProp('fence_wood', VX0 - 256, VY0 - 160, VX0 - 96, VY0 - 160);
addLineProp('fence_wood', VX1 + 96, VY1 + 160, VX1 + 256, VY1 + 160);

// Heuballen & Holzstapel an den Bauernhöfen und Höhen
for (const [x, y] of [
  [FE.x - 160, FE.y - 240], [FE.x - 130, FE.y - 240], [FE.x + 160, FE.y - 210],
  [FF.x + 160, FF.y + 240], [FF.x + 130, FF.y + 240], [FF.x - 160, FF.y + 210],
  [FG.x - 160, FG.y - 240], [FG.x + 160, FG.y + 240],
  [FB.x - 360, FB.y + 240], [FD.x + 190, FD.y + 340],
]) {
  addProp('hay_bale', x, y, { rot: ri(0, 7) });
}
for (const [x, y] of [
  [C - 350, C - 240], [C + 350, C + 240], [C - 680, C + 220], [C + 680, C - 220],
]) {
  addProp('bush', x, y);
}

// ---------- Wälder, Bäume, Felsen ----------

const obstacles = [];
const forest = (x, y, r) => {
  r = 2 * Math.round(r / 2); // gerader Radius = Wald (terrain.js)
  const ok =
    !isWet(x, y, r + 30) &&
    roadDist(x, y) > r + 24 &&
    !FLAGS.some((f) => dist(x, y, f.x, f.y) < r + 210) &&
    !spawns.some((s) => dist(x, y, s.x, s.y) < r + 1500) &&
    !hitRect(x - r, y - r, x + r, y + r, 24) &&
    !fields.some((f) => Math.abs(f.x - x) < f.w / 2 + r + 16 && Math.abs(f.y - y) < f.h / 2 + r + 16);
  if (!ok) return false;
  obstacles.push({ x: Math.round(x), y: Math.round(y), r });
  taken.push({ x, y, r });
  return true;
};
const woods = (cx, cy, R, n, rMin = 110, rMax = 190) => {
  for (let i = 0, made = 0; i < n * 7 && made < n; i++) {
    const a = rnd(0, Math.PI * 2);
    const d = Math.sqrt(rng.next()) * R;
    if (forest(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rnd(rMin, rMax))) made++;
  }
};

// Hunsrück-Mischwälder auf den Höhenzügen und in den vier äußeren Ecken (punktsymmetrisch gespiegelt)
const WOODS = [
  [8050, 2650, 720, 9], // Laubacher Höhe (NO)
  [8900, 3900, 620, 6], // Ostwald Richtung Bubach
  [3050, 2850, 700, 8], // Kastellauner Rücken (NW)
  [2150, 3950, 560, 6], // Klingelbach-Wald (W/NW)
  [2450, 5100, 420, 4], // Gehölz westlich der Horner Burg
  [3950, 1750, 660, 7], // Nordwald zwischen Rot und Grün
  [7122, 1750, 660, 7], // Nordostwald zwischen Rot und Gelb
];
for (const [x, y, R, n] of WOODS) {
  woods(x, y, R, n);
  const m = mirror({ x, y });
  woods(m.x, m.y, R, n);
}

// Einzelne Felsen (ungerader Radius) an der Horner Burg und den Höhen
for (const [x, y, r] of [
  [3180, C + 260, 55],
  [7850, 2850, 65],
  [W - 7850, W - 2850, 65],
]) {
  if (!isWet(x, y, r + 20) && roadDist(x, y) > r + 24 && !hitRect(x - r, y - r, x + r, y + r, 20)) {
    obstacles.push({ x, y, r });
    taken.push({ x, y, r });
  }
}

// Einzelbäume: Obstgärten am Dorfrand, Uferbäume an den Teichen, Alleen an den Landstraßen
const trees = [];
const treeOk = (x, y, r) =>
  !isWet(x, y, 20) &&
  roadDist(x, y) > 18 &&
  !FLAGS.some((f) => dist(x, y, f.x, f.y) < 160) &&
  !spawns.some((s) => dist(x, y, s.x, s.y) < 1350) &&
  !hitRect(x - r, y - r, x + r, y + r, 8) &&
  !obstacles.some((o) => dist(x, y, o.x, o.y) < o.r + r + 4) &&
  !fields.some((f) => f.kind === 'field' && Math.abs(f.x - x) < f.w / 2 + r && Math.abs(f.y - y) < f.h / 2 + r);

// Streuobstwiesen rund um den Ortsrand von Horn (r = 1100..1900 vom Dorfplatz)
for (let i = 0; i < 1400 && trees.length < 220; i++) {
  const a = rnd(0, Math.PI * 2);
  const d = rnd(1150, 1950);
  const x = Math.round(C + Math.cos(a) * d);
  const y = Math.round(C + Math.sin(a) * d);
  const r = ri(12, 18);
  if (treeOk(x, y, r)) trees.push({ x, y, r });
}
// Uferbäume rund um Burgteich und Feuerlöschteich
for (const p of PONDS) {
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + rnd(-0.1, 0.1);
    const d = p.r + rnd(36, 95);
    const x = Math.round(p.x + Math.cos(a) * d);
    const y = Math.round(p.y + Math.sin(a) * d);
    const r = ri(12, 18);
    if (treeOk(x, y, r)) trees.push({ x, y, r });
  }
}
// Verstreute Bäume in der Hunsrück-Landschaft
for (let i = 0; i < 2400 && trees.length < 620; i++) {
  const x = ri(350, W - 350);
  const y = ri(350, W - 350);
  const r = ri(12, 20);
  if (treeOk(x, y, r)) trees.push({ x, y, r });
}
// Baumreihen (Alleen) an den vier Zufahrtsstraßen außerhalb des Ortskerns
for (const r of roads.filter((r) => !r.dirt && r.w >= 64)) {
  const L = dist(r.x1, r.y1, r.x2, r.y2);
  const nx = -(r.y2 - r.y1) / L;
  const ny = (r.x2 - r.x1) / L;
  for (let s = 140; s < L - 140; s += 160) {
    const px = r.x1 + ((r.x2 - r.x1) * s) / L;
    const py = r.y1 + ((r.y2 - r.y1) * s) / L;
    if (dist(px, py, C, C) < 1350) continue; // im Dorf selbst keine dichte Allee
    for (const side of [-1, 1]) {
      const x = Math.round(px + nx * 62 * side);
      const y = Math.round(py + ny * 62 * side);
      if (rng.next() < 0.55 && treeOk(x, y, 14)) trees.push({ x, y, r: 14 });
    }
  }
}

// ---------- Parks, Autos & Versorgungskisten ----------

const parks = [
  { x: FB.x + 360, y: FB.y + 20, r: 90 }, // Kirchhof / alter Friedhof Horn
  { x: C - 320, y: C - 320, r: 85 }, // Dorfpark / Backeswiese
];

const cars = [];
const CAR_COLORS = ['#2f4f7a', '#8a2f2f', '#d8d4c8', '#3f5f3f', '#5a5a60'];
for (const b of buildings.filter((b) => b.kind === 'house' && dist(b.x, b.y, C, C) < 1200).slice(0, 14)) {
  const cx = b.x + (b.x < C ? -56 : 56);
  const cy = b.y + (b.y < C ? -48 : 48);
  if (roadDist(cx, cy) > 8 && !hitRect(cx - 20, cy - 12, cx + 20, cy + 12, 4)) {
    cars.push({ x: cx, y: cy, vertical: Math.abs(b.x - C) < 250, color: CAR_COLORS[cars.length % CAR_COLORS.length] });
  }
}

// 8 Versorgungskisten (punktsymmetrisch im Vorfeld des Dorfes und auf den Höhen)
const crates = [];
for (const p of [
  { x: 4300, y: 4750 },
  { x: 6450, y: 2950 },
  { x: 3750, y: 4650 },
  { x: 6750, y: 4750 },
]) {
  for (const q of [p, mirror(p)]) {
    if (!isWet(q.x, q.y) && roadDist(q.x, q.y) > 30 && !hitRect(q.x - 24, q.y - 24, q.x + 24, q.y + 24, 10)) {
      crates.push(q);
    }
  }
}

// ---------- Ausgabe ----------

const raw = {
  name: 'Village',
  width: W,
  height: W,
  obstacles,
  town: { roads, buildings, parks, cars, trees: [], rails: [], fields, plazas, walks },
  trees,
  spawns,
  zone: { x: C, y: C, r: 3300 },
  crates,
  props,
  flags: FLAGS,
  layout: 'sides',
};
setRelief(raw, new Relief(coarse));
const map = normalizeMap(raw);
const problems = checkMap(map);
const routes = accessRoutes(map);
const counts = {
  häuser: buildings.filter((b) => b.kind === 'house').length,
  hallen: buildings.filter((b) => b.kind === 'hall').length,
  türme: buildings.filter((b) => b.kind === 'tower').length,
  straßen: roads.length,
  wälder: obstacles.filter((o) => o.r % 2 === 0).length,
  bäume: trees.length,
  felder: fields.length,
  props: props.length,
  kisten: crates.length,
  zugänge: routes,
};
console.log(counts);
if (problems.length) {
  console.error('Karte nicht spielbar:\n- ' + problems.join('\n- '));
  process.exitCode = 1;
}
const out = fileURLToPath(new URL('../../js/data/maps/village.js', import.meta.url));
const head = `// Feste Karte „Village“ (Vorbild: Horn im Hunsrück, Rheinland-Pfalz), erzeugt von tools/maps/village.mjs – nicht von Hand ändern,
// sondern das Skript anpassen und neu ausführen (oder im Editor öffnen und als feste Karte exportieren). Format: js/game/mapdata.js.
`;
writeFileSync(out, `${head}export default ${JSON.stringify(map)};\n`);
console.log(`geschrieben: ${out} (${Math.round(JSON.stringify(map).length / 1024)} KB)`);
