// Erzeugt die feste Karte „Office City“ (js/data/maps/office-city.js), Paket „Office City“.
// Aufruf: node tools/maps/office-city.mjs   (schreibt die Datei neu und prüft sie mit checkMap)
//
// Großstadt im Schachbrett: Die Konfliktzone ist ein Straßenraster (Blöcke 512 px, Straßen 64 px auf dem Stadtraster) innerhalb eines
// Rings. Im Kern stehen Wolkenkratzer (Glas-Wolkenkratzer, Art-déco-Hochhaus, Prisma-Turm, Nadelturm), nach außen Bürogebäude
// (Büroriegel, Kontorhaus, Büro-Campus, Bürowürfel, Parkhaus) und am Ring Wohnblocks. Zwei Bahnlinien laufen Nord–Süd durch die Stadt
// (Messebahnhof im Westen, Hauptbahnhof im Osten). 7 Flaggen A–G, 4 Startpunkte an den Kartenseiten (layout 'sides'), alles
// punktsymmetrisch um die Kartenmitte (Blau Süden ↔ Rot Norden, Grün Westen ↔ Gelb Osten).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Relief, COARSE_N, RELIEF, setRelief } from '../../js/game/relief.js';
import { makeRng } from '../../js/core/rng.js';
import { normalizeMap, checkMap, accessRoutes } from '../../js/game/mapdata.js';

const W = 11072;
const C = W / 2; // 5536: Mitte einer Straße des 64-px-Stadtrasters
const TILE = 32;
const rng = makeRng(20261210);
const rnd = (a, b) => a + (b - a) * rng.next();
const ri = (a, b) => Math.round(rnd(a, b));
const pick = (a) => a[Math.floor(rng.next() * a.length)];
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// ---------- Eckdaten ----------

const BLOCK = 512; // Abstand der Straßen (px)
const RING = 6; // Ringstraße bei C ± 6 · BLOCK
const G = (k) => C + k * BLOCK; // Straßenmitte Nummer k
const INNER = 224; // halbe Innenkante eines Blocks (Straße 64 breit)

const spawns = [
  { x: C, y: W - 760 }, // Blau: Süden
  { x: C, y: 760 }, // Rot: Norden
  { x: 760, y: C }, // Grün: Westen
  { x: W - 760, y: C }, // Gelb: Osten
];

// 7 Flaggen A–G auf Kreuzungen (alle im Quadrat [2236, 8836] der Zone, Abstand >= r1 + r2 + 120)
const FLAGS = [
  { x: C, y: C, r: 560, name: 'Zentralplatz' }, // A: Mitte, Platz zwischen den höchsten Türmen
  { x: C, y: G(-4), r: 520, name: 'Bankenviertel' }, // B: Norden, Art-déco-Türme und Banken
  { x: G(-4), y: C, r: 520, name: 'Messe' }, // C: Westen, Messebahnhof
  { x: G(4), y: C, r: 520, name: 'Hauptbahnhof' }, // D: Osten, Hauptbahnhof
  { x: G(3), y: G(-3), r: 520, name: 'Stadtpark' }, // E: Nordosten, Park mit Teich
  { x: G(-3), y: G(3), r: 520, name: 'Business-Park' }, // F: Südwesten, Büro-Campus mit Teich
  { x: C, y: G(4), r: 520, name: 'Altstadt' }, // G: Süden, Kontorhäuser und Altbauten
];
const [FA, FB, FC, FD, FE, FF, FG] = FLAGS;

// Teiche im Stadtpark und im Business-Park (punktsymmetrisch)
const PONDS = [
  { x: G(3) + 256, y: G(-3) - 256, r: 130 },
  { x: G(-3) - 256, y: G(3) + 256, r: 130 },
];
const isWet = (x, y, pad = 36) => PONDS.some((p) => dist(x, y, p.x, p.y) < p.r + pad);

// Bahnlinien Nord–Süd in der Mitte einer Blockspalte (Messe West, Hauptbahnhof Ost)
const RAIL_X = [G(-4) + BLOCK / 2, G(3) + BLOCK / 2];
const rails = RAIL_X.map((x) => ({ x1: x, y1: 0, x2: x, y2: W }));
const railDist = (x, y) => Math.min(...RAIL_X.map((rx) => Math.abs(x - rx)));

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
const road = (x1, y1, x2, y2, w = 64, dirt = false) =>
  roads.push({ x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2), w, ...(dirt ? { dirt: true } : {}) });

// Raster in der Stadt (Ring inklusive) und die beiden Hauptachsen bis zu den Startpunkten
for (let k = -RING; k <= RING; k++) {
  road(G(-RING), G(k), G(RING), G(k));
  road(G(k), G(-RING), G(k), G(RING));
}
road(1000, C, G(-RING), C);
road(G(RING), C, W - 1000, C);
road(C, 1000, C, G(-RING));
road(C, G(RING), C, W - 1000);
// Ausfallstraßen schräg aus den Ecken des Rings zu den Startpunkten (Feldwege durchs Vorland)
for (const [a, b] of [
  [{ x: G(-RING), y: G(-RING) }, { x: C - 900, y: 1300 }],
  [{ x: G(RING), y: G(-RING) }, { x: W - 1300, y: C - 900 }],
  [{ x: G(RING), y: G(RING) }, { x: C + 900, y: W - 1300 }],
  [{ x: G(-RING), y: G(RING) }, { x: 1300, y: C + 900 }],
]) {
  road(a.x, a.y, b.x, b.y, 44, true);
}

// ---------- Gelände (flache Stadt, sanfte Wellen im Vorland) ----------

const HILLS = [
  { x: 1500, y: 1500, r: 1100, h: 70 },
  { x: W - 1500, y: W - 1500, r: 1100, h: 70 },
  { x: W - 1500, y: 1500, r: 1000, h: 55 },
  { x: 1500, y: W - 1500, r: 1000, h: 55 },
];
function baseHeight(x, y) {
  let h = 12 + 5 * Math.sin(x / 1100 + 0.4) * Math.sin(y / 1300 + 1.1);
  for (const k of HILLS) {
    const d = dist(x, y, k.x, k.y);
    if (d < k.r) h += k.h * 0.5 * (1 + Math.cos((Math.PI * d) / k.r));
  }
  let flat = 1;
  // die Stadt im Ring ist eben
  const cheb = Math.max(Math.abs(x - C), Math.abs(y - C));
  flat = Math.min(flat, smooth(G(RING) - C + 60, G(RING) - C + 700, cheb));
  for (const s of spawns) flat = Math.min(flat, smooth(1500, 2500, dist(x, y, s.x, s.y)));
  flat = Math.min(flat, 0.4 + 0.6 * smooth(30, 220, roadDist(x, y)));
  return 12 + (h - 12) * flat;
}
const coarse = new Float32Array(COARSE_N * COARSE_N);
for (let j = 0; j < COARSE_N; j++) {
  for (let i = 0; i < COARSE_N; i++) {
    const x = i * RELIEF.res;
    const y = j * RELIEF.res;
    let h = baseHeight(x, y);
    for (const p of PONDS) {
      const d = dist(x, y, p.x, p.y);
      if (d < p.r) h = Math.min(h, RELIEF.water - 3 - 16 * (1 - (d / p.r) ** 2));
      else if (d < p.r + 160) h = Math.min(h, RELIEF.water + 3 + (h - RELIEF.water - 3) * smooth(p.r, p.r + 160, d));
    }
    coarse[j * COARSE_N + i] = h;
  }
}

// ---------- Belegung ----------

const taken = [];
const hitRect = (x0, y0, x1, y1, pad = 0) =>
  taken.some((o) =>
    o.r !== undefined
      ? o.x + o.r + pad > x0 && o.x - o.r - pad < x1 && o.y + o.r + pad > y0 && o.y - o.r - pad < y1
      : o.x0 - pad < x1 && o.x1 + pad > x0 && o.y0 - pad < y1 && o.y1 + pad > y0,
  );
const rectFree = (x, y, w, h, pad = 8) => {
  if (hitRect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, pad)) return false;
  for (const [cx, cy] of [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x - w / 2, y + h / 2], [x + w / 2, y + h / 2], [x, y]]) {
    if (isWet(cx, cy, 40) || roadDist(cx, cy) < 8 || railDist(cx, cy) < 30) return false;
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
const house = (x, y, w, h, style) => addBuilding({ x: Math.round(x), y: Math.round(y), w, h, kind: 'house', ...(style ? { style } : {}) });

// ---------- Pflaster, Parks, Bäume, Props (Sammellisten) ----------

const plazas = [];
const walks = [];
const parks = [];
const trees = [];
const cars = [];
const props = [];
const CAR_COLORS = ['#2f4f7a', '#8a2f2f', '#d8d4c8', '#3f5f3f', '#5a5a60', '#1f1f22', '#c9c9c4'];
const propFree = (x, y, pad = 10) =>
  !isWet(x, y, 20) && roadDist(x, y) > pad && railDist(x, y) > 24 && !hitRect(x - pad, y - pad, x + pad, y + pad, 4) && !FLAGS.some((f) => dist(x, y, f.x, f.y) < 84);
function addProp(kind, x, y, extra = {}) {
  if (!propFree(x, y, 8)) return false;
  props.push({ kind, x: Math.round(x), y: Math.round(y), ...extra });
  taken.push({ x, y, r: 8 });
  return true;
}
const treeOk = (x, y, r) =>
  !isWet(x, y, 16) &&
  roadDist(x, y) > 14 &&
  railDist(x, y) > 30 &&
  !FLAGS.some((f) => dist(x, y, f.x, f.y) < 120) &&
  !spawns.some((s) => dist(x, y, s.x, s.y) < 1300) &&
  !hitRect(x - r, y - r, x + r, y + r, 6);
function addTree(x, y, r = 14) {
  x = Math.round(x);
  y = Math.round(y);
  if (!treeOk(x, y, r)) return false;
  trees.push({ x, y, r });
  taken.push({ x, y, r });
  return true;
}

// ---------- Blöcke ----------

const WK = ['wk_glas', 'wk_deco', 'wk_prisma']; // Wolkenkratzer 2×2
const BU21 = ['bu_riegel', 'bu_kontor']; // Bürogebäude 2×1
const RES22 = ['wohnanlage', 'hofblock', 'wohntuerme', 'winkelplatte'];
const RES21 = ['sozialriegel', 'klinkerzeile', 'wohnriegel', 'platteriegel'];
const OLD = ['alt', 'kamienica', 'klinker'];

/** Viertel eines Blocks (qx, qy = ±1) füllen: Art 'tower' | 'office' | 'pair' | 'small' | 'res' | 'old' | 'park' | 'garage' | 'campus'. */
function quarter(bx, by, qx, qy, kind, style) {
  const cx = bx + qx * 144;
  const cy = by + qy * 144;
  switch (kind) {
    case 'tower':
      return house(cx, cy, 128, 128, style ?? pick(WK));
    case 'campus':
      return house(cx, cy, 128, 128, 'bu_campus');
    case 'res':
      return house(cx, cy, 128, 128, style ?? pick(RES22));
    case 'pair': {
      // zwei 2×1-Bürobauten übereinander (lange Seite zur Straße)
      const st = style ?? pick(BU21);
      house(cx, by + qy * 100, 128, 64, st);
      return house(cx, by + qy * 178, 128, 64, rng.next() < 0.3 ? 'bu_parkhaus' : st);
    }
    case 'resPair':
      house(cx, by + qy * 100, 128, 64, style ?? pick(RES21));
      return house(cx, by + qy * 178, 128, 64, style ?? pick(RES21));
    case 'garage':
      house(bx + qx * 100, cy, 64, 128, 'bu_parkhaus');
      return house(bx + qx * 178, cy, 64, 128, pick(BU21));
    case 'small': {
      // vier 1×1 (Nadeltürme und Bürowürfel)
      for (const [dx, dy] of [[100, 100], [178, 100], [100, 178], [178, 178]]) {
        house(bx + qx * dx, by + qy * dy, 72, 72, style ?? (rng.next() < 0.45 ? 'wk_nadel' : 'bu_wuerfel'));
      }
      return true;
    }
    case 'old':
      for (const [dx, dy] of [[100, 100], [178, 100], [100, 178], [178, 178]]) house(bx + qx * dx, by + qy * dy, 72, 72, pick(OLD));
      return true;
    case 'park': {
      if (!isWet(cx, cy, 70)) parks.push({ x: Math.round(cx), y: Math.round(cy), r: 90 });
      for (const [dx, dy] of [[-48, -40], [44, -52], [-40, 50], [52, 40], [0, 0]]) addTree(cx + dx + ri(-8, 8), cy + dy + ri(-8, 8), ri(13, 17));
      return true;
    }
    default:
      return false;
  }
}

/** Platz in der Blockmitte (Kreuz zwischen den Vierteln) mit Bank, Laterne, Baum. */
function blockPlaza(bx, by, big = false) {
  const s = big ? 160 : 128;
  plazas.push({ x: Math.round(bx), y: Math.round(by), w: s, h: s });
  addProp('street_lamp', bx - 40, by - 40);
  addProp('street_lamp', bx + 40, by + 40);
  addProp('bench', bx + 30, by - 50, { rot: 0 });
  addProp('bench', bx - 30, by + 50, { rot: 4 });
}

/** Bürgersteige rings um die Innenkante eines Blocks. */
function blockWalks(bx, by) {
  const e = INNER - 9;
  walks.push({ x1: bx - INNER, y1: by - e, x2: bx + INNER, y2: by - e, w: 18 });
  walks.push({ x1: bx - INNER, y1: by + e, x2: bx + INNER, y2: by + e, w: 18 });
  walks.push({ x1: bx - e, y1: by - INNER, x2: bx - e, y2: by + INNER, w: 18 });
  walks.push({ x1: bx + e, y1: by - INNER, x2: bx + e, y2: by + INNER, w: 18 });
}

/** Parkende Autos in den Gassen eines Blocks. */
function alleyCars(bx, by, n) {
  for (let i = 0; i < n; i++) {
    const vertical = rng.next() < 0.5;
    const off = ri(-180, 180);
    const side = rng.next() < 0.5 ? -1 : 1;
    const x = vertical ? bx + side * 24 : bx + off;
    const y = vertical ? by + off : by + side * 24;
    if (hitRect(x - 20, y - 12, x + 20, y + 12, 4) || FLAGS.some((f) => dist(x, y, f.x, f.y) < 100)) continue;
    cars.push({ x, y, vertical, color: CAR_COLORS[cars.length % CAR_COLORS.length] });
    taken.push({ x0: x - 10, y0: y - 10, x1: x + 10, y1: y + 10 });
  }
}

/** Was in einen Block gehört, nach Lage (Chebyshev-Abstand zur Mitte) und Flaggen; hälftig gewürfelt, die andere Hälfte gespiegelt. */
function planBlock(i, j) {
  const bx = G(i) + BLOCK / 2;
  const by = G(j) + BLOCK / 2;
  const d = Math.max(Math.abs(bx - C), Math.abs(by - C));
  const near = (f, r = 400) => dist(bx, by, f.x, f.y) < r;
  const Q = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  // Bahnspalten: nur Randbebauung quer zur Bahn
  if (RAIL_X.includes(bx)) return { bx, by, rail: true };
  if (near(FA, 400)) {
    // Zentralplatz: je Block ein Turm in der äußeren Ecke und zwei Viertel mit Nadeltürmen, das Viertel zur Mitte bleibt Platz
    const qx = Math.sign(bx - C);
    const qy = Math.sign(by - C);
    return { bx, by, q: [[qx, qy, 'tower', pick(WK)], [-qx, qy, 'small', 'wk_nadel'], [qx, -qy, 'small', 'bu_wuerfel']], plaza: 'big', walk: true, paved: true };
  }
  if (near(FE, 520) || near(FF, 520)) {
    const campus = near(FF, 520);
    return { bx, by, q: Q.map(([qx, qy]) => [qx, qy, campus && rng.next() < 0.6 ? 'campus' : 'park']), walk: true, cars: campus ? 3 : 0 };
  }
  if (near(FB, 420)) return { bx, by, q: Q.map(([qx, qy]) => [qx, qy, 'tower', rng.next() < 0.6 ? 'wk_deco' : 'wk_glas']), plaza: 'small', walk: true, paved: true };
  if (near(FG, 420)) return { bx, by, q: Q.map(([qx, qy]) => [qx, qy, rng.next() < 0.5 ? 'old' : 'pair', rng.next() < 0.7 ? 'bu_kontor' : undefined]), plaza: 'small', walk: true, cars: 3, paved: true };
  if (d < 1300) return { bx, by, q: Q.map(([qx, qy]) => [qx, qy, rng.next() < 0.78 ? 'tower' : 'small']), plaza: 'small', walk: true, cars: 2, paved: true };
  if (d < 2100) return { bx, by, q: Q.map(([qx, qy]) => [qx, qy, pick(['pair', 'pair', 'tower', 'small', 'garage', 'campus'])]), walk: true, cars: 4, paved: true };
  return { bx, by, q: Q.map(([qx, qy]) => [qx, qy, pick(['res', 'resPair', 'resPair', 'pair', 'park', 'garage'])]), cars: 4 };
}

/** Spiegelblock umdeuten: gleiche Belegung, anderes Viertel (Altstadt statt Bankenviertel, Büro-Campus statt Stadtpark). */
function theme(bx, by, kind, style) {
  if (dist(bx, by, FG.x, FG.y) < 420) return rng.next() < 0.5 ? ['old'] : ['pair', 'bu_kontor'];
  if (dist(bx, by, FF.x, FF.y) < 520 && kind === 'park') return rng.next() < 0.6 ? ['campus'] : ['park'];
  return [kind, style];
}

// Erst die nördliche Hälfte (und die Mittelreihe westlich) würfeln, dann jeden Plan auf den Spiegelblock übertragen
const plans = new Map();
for (let j = -RING; j < RING; j++) {
  for (let i = -RING; i < RING; i++) {
    const mi = -1 - i;
    const mj = -1 - j;
    if (plans.has(`${mi},${mj}`)) continue;
    const p = planBlock(i, j);
    plans.set(`${i},${j}`, p);
    const bx = G(mi) + BLOCK / 2;
    const by = G(mj) + BLOCK / 2;
    plans.set(`${mi},${mj}`, { ...p, bx, by, q: p.q?.map(([qx, qy, k, s]) => [-qx, -qy, ...theme(bx, by, k, s)]) });
  }
}

// ---------- Bahnhöfe (Messe West, Hauptbahnhof Ost) ----------

for (const [rx, f, s] of [[RAIL_X[1], FD, 1], [RAIL_X[0], FC, -1]]) {
  // Empfangsgebäude zwischen Bahn und Flagge, nördlich (Ost) bzw. südlich (West) der Hauptachse; Bahnsteig an der Bahn
  const sy = C - s * 300;
  addBuilding({ x: rx + s * 120, y: sy, w: 110, h: 280, kind: 'station' }, true);
  buildings.push({ x: rx + s * 40, y: sy, w: 30, h: 300, kind: 'platform' });
  taken.push({ x0: rx + s * 40 - 15, y0: sy - 150, x1: rx + s * 40 + 15, y1: sy + 150 });
  // Zug am Bahnsteig, ganz im Block (nicht auf den Querstraßen)
  const bcy = G(Math.floor((sy - C) / BLOCK)) + BLOCK / 2;
  for (const [i, part] of (s > 0 ? ['loco', 'container', 'tank', 'container'] : ['container', 'tank', 'container', 'loco']).entries()) {
    buildings.push({ x: rx, y: bcy - 147 + i * 98, w: 96, h: 46, kind: 'train', part, angle: Math.PI / 2 });
  }
  plazas.push({ x: rx + s * 210, y: sy, w: 64, h: 320 });
}

// Bahnspalten: Bürobauten quer zur Bahn (lange Seite Nord–Süd) an den Blockrändern
for (const p of plans.values()) {
  if (!p.rail) continue;
  for (const qy of [-1, 1]) {
    for (const qx of [-1, 1]) house(p.bx + qx * 176, p.by + qy * 140, 64, 128, rng.next() < 0.5 ? 'bu_riegel' : 'bu_parkhaus');
  }
}

// ---------- Blöcke bebauen ----------

for (const p of plans.values()) {
  if (p.rail) continue;
  // Innenstadt: ganzer Block gepflastert (Gehwegplatten statt Wiese)
  if (p.paved) plazas.push({ x: p.bx, y: p.by, w: 2 * INNER, h: 2 * INNER });
  if (p.plaza) blockPlaza(p.bx, p.by, p.plaza === 'big');
  for (const [qx, qy, kind, style] of p.q) quarter(p.bx, p.by, qx, qy, kind, style);
  if (p.walk) blockWalks(p.bx, p.by);
}
// Zentralplatz: Pflaster über die ganze Kreuzung, Brunnen, Bänke
for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) plazas.push({ x: C + dx * 176, y: C + dy * 176, w: 224, h: 224 });
for (const [dx, dy, rot] of [[-120, -150, 0], [120, 150, 4], [-150, 120, 2], [150, -120, 6]]) addProp('bench', C + dx, C + dy, { rot });
addProp('well', C - 150, C - 150);
addProp('well', C + 150, C + 150);
for (const [dx, dy] of [[-200, -60], [200, 60], [-60, 200], [60, -200]]) addTree(C + dx, C + dy, 15);
for (const p of plans.values()) if (p.cars) alleyCars(p.bx, p.by, p.cars);

// Stadtbahn-Haltestellen, Laternen und Schilder an den Hauptachsen
for (let k = -5; k <= 5; k += 2) {
  addProp('bus_stop', G(k) + 160, C - 46, { rot: 0 });
  addProp('bus_stop', G(-k) - 160, C + 46, { rot: 4 });
  addProp('bus_stop', C + 46, G(k) + 160, { rot: 2 });
  addProp('bus_stop', C - 46, G(-k) - 160, { rot: 6 });
}
for (let k = -RING + 1; k < RING; k++) {
  for (const s of [-1, 1]) {
    addProp('street_lamp', G(k) + 120 * s, C - 44 * s);
    addProp('street_lamp', C - 44 * s, G(k) + 120 * s);
  }
}

// ---------- Vorland: Wälder, Bäume, Kisten ----------

const obstacles = [];
const forest = (x, y, r) => {
  r = 2 * Math.round(r / 2);
  const cheb = Math.max(Math.abs(x - C), Math.abs(y - C));
  const ok =
    cheb > G(RING) - C + r + 120 &&
    !isWet(x, y, r + 30) &&
    roadDist(x, y) > r + 24 &&
    railDist(x, y) > r + 40 &&
    !spawns.some((s) => dist(x, y, s.x, s.y) < r + 1500) &&
    !hitRect(x - r, y - r, x + r, y + r, 24);
  if (!ok) return false;
  obstacles.push({ x: Math.round(x), y: Math.round(y), r });
  taken.push({ x, y, r });
  return true;
};
for (const [cx, cy] of [[1500, 1500], [W - 1500, 1500]]) {
  for (const [x, y] of [[cx, cy], [W - cx, W - cy]]) {
    for (let i = 0, made = 0; i < 70 && made < 10; i++) {
      const a = rnd(0, Math.PI * 2);
      const d = Math.sqrt(rng.next()) * 800;
      if (forest(x + Math.cos(a) * d, y + Math.sin(a) * d, rnd(110, 190))) made++;
    }
  }
}
// Alleen an den Hauptachsen im Vorland und lose Bäume
for (const r of roads.filter((r) => !r.dirt && (r.x1 < G(-RING) || r.x2 > G(RING) || r.y1 < G(-RING) || r.y2 > G(RING)))) {
  const L = dist(r.x1, r.y1, r.x2, r.y2);
  const nx = -(r.y2 - r.y1) / L;
  const ny = (r.x2 - r.x1) / L;
  for (let s = 120; s < L - 120; s += 140) {
    const px = r.x1 + ((r.x2 - r.x1) * s) / L;
    const py = r.y1 + ((r.y2 - r.y1) * s) / L;
    for (const side of [-1, 1]) addTree(px + nx * 62 * side, py + ny * 62 * side, 14);
  }
}
for (let i = 0; i < 3000 && trees.length < 700; i++) {
  const x = ri(350, W - 350);
  const y = ri(350, W - 350);
  if (Math.max(Math.abs(x - C), Math.abs(y - C)) < G(RING) - C + 200) continue;
  addTree(x, y, ri(12, 20));
}
// Uferbäume an den Teichen
for (const p of PONDS) {
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    addTree(p.x + Math.cos(a) * (p.r + 60), p.y + Math.sin(a) * (p.r + 60), ri(12, 16));
  }
}

// 8 Versorgungskisten in den Gassen am Ring (punktsymmetrisch)
const crates = [];
for (const p of [{ x: G(-5) + 256, y: G(-2) + 256 }, { x: G(2) + 256, y: G(-5) + 256 }, { x: G(-2) + 256, y: G(-3) + 256 }, { x: G(1) + 256, y: G(-1) + 256 }]) {
  for (const q of [p, { x: W - p.x, y: W - p.y }]) {
    if (!hitRect(q.x - 20, q.y - 20, q.x + 20, q.y + 20, 6) && !isWet(q.x, q.y)) crates.push(q);
  }
}

// ---------- Ausgabe ----------

const raw = {
  name: 'Office City',
  width: W,
  height: W,
  obstacles,
  town: { roads, buildings, parks, cars, trees: [], rails, fields: [], plazas, walks },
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
const houses = buildings.filter((b) => b.kind === 'house');
const by = (pre) => houses.filter((b) => b.style?.startsWith(pre)).length;
console.log({
  häuser: houses.length,
  wolkenkratzer: by('wk_'),
  bürogebäude: by('bu_'),
  straßen: roads.length,
  wälder: obstacles.length,
  bäume: trees.length,
  plätze: plazas.length,
  bürgersteige: walks.length,
  props: props.length,
  autos: cars.length,
  kisten: crates.length,
  zugänge: routes,
});
if (problems.length) {
  console.error('Karte nicht spielbar:\n- ' + problems.join('\n- '));
  process.exitCode = 1;
}
const out = fileURLToPath(new URL('../../js/data/maps/office-city.js', import.meta.url));
const head = `// Feste Karte „Office City“ (Großstadt mit Wolkenkratzern und Bürogebäuden), erzeugt von tools/maps/office-city.mjs – nicht von Hand
// ändern, sondern das Skript anpassen und neu ausführen (oder im Editor öffnen und als feste Karte exportieren). Format: js/game/mapdata.js.
`;
writeFileSync(out, `${head}export default ${JSON.stringify(map)};\n`);
console.log(`geschrieben: ${out} (${Math.round(JSON.stringify(map).length / 1024)} KB)`);
