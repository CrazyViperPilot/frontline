// Weihnachtsmodus (nur Darstellung, keine Spielregel): 3D-Modelle (Schneemann, Geschenkpaket, großer Park-Weihnachtsbaum) als
// Körperlisten für render3d/props3d.js sowie deterministische Platzierung aus der Karte (Parks, Wohnhäuser) und warme Baumlichter
// für render3d/lights3d.js. Berührt Simulation, Wegfindung und Seed-Zufall nicht.
import { PAINT } from './unitpaint.js';
import { makeRng } from '../core/rng.js';
import { hashXY } from './color.js';

const { box, cyl, ball } = PAINT;
const TAU = Math.PI * 2;

const SNOW = '#eef4fa';
const SNOW_RIM = '#dfe8f2';
const HAT = '#25272b';
const COAL = '#1a1c1f';
const CARROT = '#e66c24';
const TWIG = '#5a3e28';
const TRUNK = '#4a3525';
const PLANTER = '#6b4730';
const COLLAR = '#b82828';
const STAR = '#ffd54f';

const SCARVES = ['#c92a2a', '#236b3a', '#2b5fa8'];
const GIFT_STYLES = [
  ['#c92a2a', '#f5c542'], // Rot + Gold
  ['#236b3a', '#d93829'], // Tannengrün + Rot
  ['#2b5fa8', '#e8eef5'], // Blau + Silber
  ['#efe5cf', '#c92a2a'], // Creme + Rot
];
const BAUBLES = ['#e53935', '#f7c948', '#52b2ff', '#fff4c4'];

// ---------- Modelle (Körperlisten für Props3D) ----------

const snowmanCache = new Map();
const giftCache = new Map();
let xmasTreeSolids = null;

/** Schneemann: drei Schneekugeln, Schal, Zylinderhut, Karottennase, Kohlenaugen/-knöpfe und Zweigarme. */
function snowmanModel(variant) {
  const v = variant % SCARVES.length;
  let S = snowmanCache.get(v);
  if (S) return S;
  const scarf = SCARVES[v];
  S = [
    // Körper aus drei Kugeln
    ball([0, 0, 4.5], 5.1, 5.1, 4.7, SNOW, { n: 8, m: 5 }),
    ball([0, 0, 10.4], 3.8, 3.8, 3.5, SNOW, { n: 8, m: 5 }),
    ball([0, 0, 15.2], 2.6, 2.6, 2.5, SNOW, { n: 8, m: 5 }),
    // Schal mit hängendem Ende
    cyl([0, 0, 12.7], [0, 0, 13.8], 3.05, 2.85, 8, scarf),
    box(1.9, 3.3, 0.7, 2.1, 9.2, 13.3, scarf),
    // Zylinderhut mit farbigem Band
    cyl([0, 0, 17.2], [0, 0, 17.8], 3.5, 3.5, 8, HAT),
    cyl([0, 0, 17.8], [0, 0, 18.5], 2.3, 2.3, 8, scarf),
    cyl([0, 0, 18.5], [0, 0, 21.4], 2.2, 2.4, 8, HAT),
    // Karottennase nach vorn (+x)
    cyl([2.2, 0, 15.2], [5.0, 0, 14.9], 0.62, 0.14, 6, CARROT),
    // Augen und drei Knöpfe
    box(2.15, 2.75, -1.15, -0.55, 15.7, 16.3, COAL),
    box(2.15, 2.75, 0.55, 1.15, 15.7, 16.3, COAL),
    box(3.4, 4.0, -0.35, 0.35, 11.4, 12.0, COAL),
    box(3.6, 4.2, -0.35, 0.35, 9.9, 10.5, COAL),
    box(3.4, 4.0, -0.35, 0.35, 8.4, 9.0, COAL),
    // Zweigarme links und rechts
    cyl([0, -3.3, 10.8], [1.0, -7.8, 12.8], 0.42, 0.24, 5, TWIG),
    cyl([0, 3.3, 10.8], [1.0, 7.8, 12.6], 0.42, 0.24, 5, TWIG),
  ];
  snowmanCache.set(v, S);
  return S;
}

/** Geschenkpaket: farbiges Paket mit Deckel, Kreuzband und Schleife oben. */
function giftModel(variant) {
  const v = variant % GIFT_STYLES.length;
  let S = giftCache.get(v);
  if (S) return S;
  const [wrap, rib] = GIFT_STYLES[v];
  const w = 4.2;
  const d = 3.6;
  const h = 5.8;
  const rw = 0.85;
  S = [
    box(-w, w, -d, d, 0, h, wrap),
    box(-w - 0.3, w + 0.3, -d - 0.3, d + 0.3, h - 1.1, h + 0.35, wrap),
    // Kreuzband an Seiten und Deckel
    box(-rw, rw, -d - 0.38, d + 0.38, 0, h + 0.48, rib),
    box(-w - 0.38, w + 0.38, -rw, rw, 0, h + 0.48, rib),
    // Schleife oben
    box(-2.2, -0.3, -0.8, 0.8, h + 0.45, h + 1.65, rib),
    box(0.3, 2.2, -0.8, 0.8, h + 0.45, h + 1.65, rib),
    box(-0.65, 0.65, -0.65, 0.65, h + 0.45, h + 1.35, rib),
  ];
  giftCache.set(v, S);
  return S;
}

/** Großer geschmückter Weihnachtsbaum für Stadtparks: Sockel, sechs Tannenkegel mit Schneerand, Kugeln und goldener Stern. */
function xmasTreeModel() {
  if (xmasTreeSolids) return xmasTreeSolids;
  const S = [
    // Sockel und Stamm
    cyl([0, 0, 0], [0, 0, 5.5], 7.5, 6.8, 8, PLANTER),
    cyl([0, 0, 5.2], [0, 0, 7.2], 7.1, 6.6, 8, COLLAR),
    cyl([0, 0, 5.5], [0, 0, 16], 3.2, 2.4, 6, TRUNK),
  ];
  const tiers = [
    { z0: 11, z1: 31, r0: 25, r1: 6.5, col: '#1c442d' },
    { z0: 23, z1: 43, r0: 21.5, r1: 5.5, col: '#225035' },
    { z0: 35, z1: 54, r0: 17.5, r1: 4.5, col: '#1f4931' },
    { z0: 47, z1: 64, r0: 13.5, r1: 3.5, col: '#26583b' },
    { z0: 58, z1: 73, r0: 9.5, r1: 2.3, col: '#204d33' },
    { z0: 68, z1: 82, r0: 5.8, r1: 0.7, col: '#2a6040' },
  ];
  let ci = 0;
  tiers.forEach((t, ti) => {
    S.push(cyl([0, 0, t.z0], [0, 0, t.z1], t.r0, t.r1, 10, t.col));
    // dünner Schneesaum auf dem unteren Bereich der Etage
    S.push(cyl([0, 0, t.z0 + 1.4], [0, 0, t.z0 + 4.2], t.r0 * 0.94, t.r0 * 0.76, 10, SNOW_RIM));
    // Bunte Kugeln rund um die Zweigkante
    const n = Math.max(3, 6 - ti);
    const a0 = ti * 0.72;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * TAU;
      const rad = t.r0 * 0.92;
      const col = BAUBLES[ci++ % BAUBLES.length];
      S.push(ball([Math.cos(a) * rad, Math.sin(a) * rad, t.z0 + 2.2], 1.75, 1.75, 1.85, col, { n: 6, m: 4 }));
    }
  });
  // Goldener Stern auf der Spitze (z ≈ 83 … 90)
  S.push(
    ball([0, 0, 85.2], 2.5, 2.5, 4.0, STAR, { n: 6, m: 4 }),
    box(-4.2, 4.2, -0.9, 0.9, 84.3, 86.1, STAR),
    box(-0.9, 0.9, -4.2, 4.2, 84.3, 86.1, STAR),
  );
  xmasTreeSolids = S;
  return S;
}

// ---------- Ansicht 3D (Props3D-Objekte) ----------

/** Schneemann für Props3D. */
export function snowmanLook3d(o, out = null) {
  const v = (o.v ?? 0) % SCARVES.length;
  const key = `xmas-snowman|${v}`;
  const S = snowmanModel(v);
  if (out) {
    out.key = key;
    out.S = S;
    out.yaw = o.a ?? 0;
    out.k = o.k ?? 1;
    out.charred = false;
    out.tint = null;
    return out;
  }
  return { key, S, yaw: o.a ?? 0, k: o.k ?? 1, charred: false, tint: null };
}

/** Geschenkpaket für Props3D. */
export function giftLook3d(o, out = null) {
  const v = (o.v ?? 0) % GIFT_STYLES.length;
  const key = `xmas-gift|${v}`;
  const S = giftModel(v);
  if (out) {
    out.key = key;
    out.S = S;
    out.yaw = o.a ?? 0;
    out.k = o.k ?? 1;
    out.charred = false;
    out.tint = null;
    return out;
  }
  return { key, S, yaw: o.a ?? 0, k: o.k ?? 1, charred: false, tint: null };
}

/** Großer Park-Weihnachtsbaum für Props3D. */
export function xmasTreeLook3d(o, out = null) {
  const key = 'xmas-tree';
  const S = xmasTreeModel();
  if (out) {
    out.key = key;
    out.S = S;
    out.yaw = o.a ?? 0;
    out.k = o.k ?? 1;
    out.charred = false;
    out.tint = null;
    return out;
  }
  return { key, S, yaw: o.a ?? 0, k: o.k ?? 1, charred: false, tint: null };
}

// ---------- Deterministische Platzierung je Karte ----------

const decoCache = new WeakMap();

/**
 * Weihnachtsdeko einer Karte (einmal je Karte berechnet, rein visuell): große Park-Weihnachtsbäume mit Geschenken und Lichtern,
 * dazu Schneemänner und vereinzelte Geschenke in Parks und an Wohnhäusern.
 */
export function christmasDeco(map) {
  let d = decoCache.get(map);
  if (d) return d;
  const trees = [];
  const snowmen = [];
  const gifts = [];
  const lights = [];
  const town = map?.town;

  // 1. Stadtparks: großer Weihnachtsbaum im Zentrum, Geschenke am Fuß, Schneemänner und warmer Lichtschein
  for (const p of town?.parks ?? []) {
    const seed = ((Math.round(p.x) * 73856093) ^ (Math.round(p.y) * 19349663) ^ 0x1225c1a5) >>> 0;
    const rng = makeRng(seed);
    const scale = Math.max(0.85, Math.min(1.15, (p.r ?? 70) / 72));
    trees.push({ x: p.x, y: p.y, a: rng.next() * TAU, k: scale });

    // Geschenkpakete rund um den Baumfuß
    const gn = 5 + Math.floor(rng.next() * 3);
    const g0 = rng.next() * TAU;
    for (let i = 0; i < gn; i++) {
      const a = g0 + (i / gn) * TAU + (rng.next() - 0.5) * 0.35;
      const dist = (13 + rng.next() * 7) * scale;
      gifts.push({
        x: p.x + Math.cos(a) * dist,
        y: p.y + Math.sin(a) * dist,
        a: a + (rng.next() - 0.5) * 0.6,
        k: 0.8 + rng.next() * 0.4,
        v: i % GIFT_STYLES.length,
      });
    }

    // 1–2 Schneemänner im Park (abseits der Bänke auf Zwischenwinkeln)
    const sn = (p.r ?? 70) >= 65 ? 2 : 1;
    const s0 = rng.next() * TAU;
    for (let i = 0; i < sn; i++) {
      const a = s0 + i * Math.PI + 0.45;
      const dist = (p.r ?? 70) * 0.44;
      snowmen.push({
        x: p.x + Math.cos(a) * dist,
        y: p.y + Math.sin(a) * dist,
        a: a + Math.PI, // schaut Richtung Platzmitte
        k: 0.95 + rng.next() * 0.2,
        v: Math.floor(rng.next() * SCARVES.length),
      });
    }

    // Warmgoldener Lichtschein am Boden + farbige Lichtpunkte am Baum und goldener Stern oben
    lights.push({ x: p.x, y: p.y, r: 95 * scale, k: 0.78, color: [255, 206, 120] });
    lights.push({ x: p.x, y: p.y, z: 85 * scale, r: 15 * scale, k: 1.0, color: [255, 224, 130], headOnly: true });
    const sparkCols = [
      [255, 110, 96],
      [255, 214, 112],
      [110, 210, 255],
      [255, 238, 178],
    ];
    for (let i = 0; i < 4; i++) {
      const a = g0 + i * (TAU / 4) + 0.35;
      const rad = (17 - i * 3.2) * scale;
      lights.push({
        x: p.x + Math.cos(a) * rad,
        y: p.y + Math.sin(a) * rad,
        z: (22 + i * 14) * scale,
        r: 9 * scale,
        k: 0.85,
        color: sparkCols[i],
        headOnly: true,
      });
    }
  }

  // 2. Wohnhäuser: Schneemänner bei rund 30 % der Häuser und kleine Geschenke an jedem fünften Haus
  const buildings = town?.buildings ?? [];
  for (const b of buildings) {
    if (b.kind !== 'house') continue;
    const h = hashXY(b.x, b.y);
    const hw = (b.w ?? 48) / 2;
    const hh = (b.h ?? 48) / 2;
    if (h % 10 < 3) {
      const sx = h & 16 ? 1 : -1;
      const sy = h & 32 ? 1 : -1;
      snowmen.push({
        x: b.x + sx * (hw + 6),
        y: b.y + sy * (hh * 0.45),
        a: sx > 0 ? 0 : Math.PI,
        k: 0.85 + ((h >>> 6) % 25) / 100,
        v: (h >>> 3) % SCARVES.length,
      });
    }
    if ((h >>> 4) % 5 === 0) {
      const sy = h & 64 ? 1 : -1;
      gifts.push({
        x: b.x + ((h & 8) ? 5 : -5),
        y: b.y + sy * (hh + 4),
        a: ((h >>> 8) % 628) / 100,
        k: 0.72 + ((h >>> 10) % 20) / 100,
        v: (h >>> 2) % GIFT_STYLES.length,
      });
    }
  }

  d = { trees, snowmen, gifts, lights };
  decoCache.set(map, d);
  return d;
}
