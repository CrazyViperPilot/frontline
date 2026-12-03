// Natur gemalt (seit v5.28, Daniels Wunsch „eine Gruppe nach der anderen“): Bäume in vier Arten (Laubbaum, Birke, Fichte,
// Kiefer), Büsche (Strauch, Beerenstrauch, Farn, junge Fichte), Felsen, Reh und Wildschwein. Jede Variante wird je Jahreszeit und Maßstab einmal gemalt (spritecache.js) und danach nur noch kopiert.
// Iso: Bäume und Büsche aufrecht (sehen in allen Drehungen gleich aus), Felsen und Tiere als kleine 3D-Modelle (Malwerkzeug aus
// unitpaint.js) mit dem Licht der Gebäude. 2D: dieselben Arten genau von oben, Schatten nach rechts unten.
// Herbst: Laub gelb, orange oder rot (je Baum fest) und Laub am Boden; Winter: Laubbäume kahl mit Schnee auf den Ästen,
// Nadelbäume, Büsche und Felsen verschneit. Nur Darstellung, keine Spielregel.
import { PAINT } from './unitpaint.js';
import { rgbOf, hashXY } from './color.js';

const TAU = Math.PI * 2;
const R = 16; // Bezugsradius der Bäume (Weltpixel); jedes Bild wird nach t.r skaliert
const RB = 10; // Bezugsradius der Büsche
const RR = 16; // Bezugsradius der Felsen
const ANIMAL_ISO = 1.0; // Iso: Tiere im Maßstab der Welt (Soldaten 1,35)

// ---------- Zufall und Farben ----------

/** Fester Zufall (mulberry32): gleicher Startwert → gleiches Bild in jedem Maßstab. */
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Farben der Natur ----------

// Laub je Art: [Licht, Mitte, Schatten, Tiefe]; Herbst je Baum eine der Färbungen
const LEAVES = {
  broad: {
    summer: [
      ['#a9cc70', '#5f9441', '#325d27', '#1c3818'],
      ['#8fb35e', '#46753a', '#244a22', '#132a12'], // Eiche: dunkel, satt (Paket „Baumtextur“)
      ['#a3c27a', '#5a8a4a', '#2f5a2e', '#19351a'], // Buche: kühler, bläulich
    ],
    autumn: [
      ['#f6d86c', '#dba734', '#9a6a1f', '#553912'],
      ['#f4aa54', '#d2722c', '#92431c', '#512711'],
      ['#e57e55', '#ba472c', '#7a2a1d', '#431810'],
      ['#d2c466', '#9e8e3b', '#615a27', '#383418'],
    ],
  },
  birch: {
    summer: [['#cfe292', '#8bb553', '#517b31', '#2e4c1f']],
    autumn: [['#f9e57a', '#e3bd3d', '#a37b24', '#5f4618']],
  },
};
const SPRUCE = ['#5f8f61', '#2f5c40', '#1d402d', '#10281c'];
const PINE = ['#78985a', '#43693a', '#274628', '#142c19'];
const BARK = {
  broad: ['#7a614b', '#54402f', '#33271d'],
  spruce: ['#6a5340', '#46372b', '#2a2019'],
  pine: ['#c07a4c', '#93532f', '#5c3523'],
  birch: ['#f3f1ea', '#d6d1c6', '#9a958a'],
};
const SNOW = ['#f7fafc', '#dfe7ee', '#b4c3d1'];
const TWIG = '#4a3c33';

/** Baumarten. */
export const SPECIES = ['broad', 'birch', 'spruce', 'pine'];
const SHAPES = { broad: 4, birch: 3, spruce: 3, pine: 3 }; // Formen je Art

/** Art eines verstreuten oder Stadtbaums (ohne Wald): meist Laubbäume, dazu Birken, Fichten und Kiefern. */
function speciesOf(h) {
  const k = (h >>> 2) % 20;
  return k < 12 ? 'broad' : k < 15 ? 'birch' : k < 18 ? 'spruce' : 'pine';
}

/** Waldart (fest nach Lage des Walds): Laubwald, Nadelwald oder Mischwald. */
export function forestKind(o) {
  return ['laub', 'nadel', 'misch'][hashXY(o.x, o.y + o.r) % 3];
}

/** Art eines Baums im Wald nach Waldart; u ∈ [0, 1) ist der Zufall des Baums. */
export function forestSpecies(kind, u) {
  if (kind === 'laub') return u < 0.8 ? 'broad' : 'birch';
  if (kind === 'nadel') return u < 0.68 ? 'spruce' : 'pine';
  return u < 0.4 ? 'broad' : u < 0.72 ? 'spruce' : u < 0.84 ? 'birch' : 'pine';
}

function treeLook(t) {
  const h = hashXY(t.x, t.y * 3 + 1);
  const sp = SHAPES[t.sp] ? t.sp : speciesOf(h);
  const shape = (h >>> 5) % SHAPES[sp];
  const size = (t.r / R) * (0.92 + ((h >>> 9) % 17) / 100) * (sp === 'spruce' ? 1.04 : 1);
  return { h, sp, shape, size };
}

/**
 * Aussehen eines Baums für die Ansicht 3D (render3d/trees3d.js), gleich gewürfelt wie das gemalte Bild: Art sp, Form shape, Größe size
 * (1 = Bezugsradius R), Zufall h, Laubpalette P [Licht, Mitte, Schatten, Tiefe] der Jahreszeit (Nadelbäume immer gleich).
 */
export function treeLook3d(t, season = 'summer', out = null) {
  const h = hashXY(t.x, t.y * 3 + 1);
  const sp = SHAPES[t.sp] ? t.sp : speciesOf(h);
  const shape = (h >>> 5) % SHAPES[sp];
  const size = (t.r / R) * (0.92 + ((h >>> 9) % 17) / 100) * (sp === 'spruce' ? 1.04 : 1);
  const P = leavesOf(sp, season, palIndex(sp, season, h));
  if (out) {
    out.h = h;
    out.sp = sp;
    out.shape = shape;
    out.size = size;
    out.P = P;
    return out;
  }
  return { h, sp, shape, size, P };
}

/** Farben der Bäume für die Ansicht 3D: alle Laubpaletten (Reihenfolge fest), Rinde je Art, Schnee, kahle Zweige. */
export const TREE_COLORS = {
  palettes: [...LEAVES.broad.summer, ...LEAVES.broad.autumn, ...LEAVES.birch.summer, ...LEAVES.birch.autumn, SPRUCE, PINE],
  bark: BARK,
  snow: SNOW,
  twig: TWIG,
};

/** Färbung des Laubs (Index in LEAVES); kahle Winterbäume und Nadelbäume haben nur eine. */
function palIndex(sp, season, h) {
  if (season === 'winter' || sp === 'spruce' || sp === 'pine') return 0;
  return (h >>> 13) % LEAVES[sp][season === 'autumn' ? 'autumn' : 'summer'].length;
}

function leavesOf(sp, season, pv) {
  if (sp === 'spruce') return SPRUCE;
  if (sp === 'pine') return PINE;
  const set = LEAVES[sp][season === 'autumn' ? 'autumn' : 'summer'];
  return set[pv % set.length];
}

// ---------- Bauteile der Bäume ----------

/**
 * Büschel Laub mit Licht lf (0 … 1): Grund mit Verlauf, darauf Blätter (seit Paket „Baumtextur“ in jedem Maßstab, so dicht, dass
 * jedes Blatt gut ein Gerätepixel groß ist), dunkle Lücken im Inneren und von der Sonne getroffene Blätter am Rand links oben.
 */

const LEAF_PAT_N = 64; // Kantenlänge des Blattmusters (Musterpixel)
let leafSrc; // Blattmuster als Canvas (einmal gemalt), null = kein Canvas

/** Kachelbares Blattmuster in Grau (128 = neutral) für den Mischmodus „overlay“. Fester Zufall, einmal gemalt (auch Textur der 3D-Bäume). */
export function leafCanvas() {
  if (leafSrc !== undefined) return leafSrc;
  leafSrc = null;
  if (typeof document === 'undefined' || !document.createElement) return null;
  const N = LEAF_PAT_N;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.fillStyle = 'rgb(118,118,118)';
  g.fillRect(0, 0, N, N);
  const rd = rng(0x1eaf);
  const leaf = (x, y, rx, ry, a, col) => {
    g.fillStyle = col;
    for (const ox of [-N, 0, N]) {
      for (const oy of [-N, 0, N]) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, rx, ry, a, 0, TAU);
        g.fill();
      }
    }
  };
  for (let i = 0; i < 30; i++) leaf(rd() * N, rd() * N, 1.3 + rd(), 1 + rd() * 0.6, rd() * TAU, 'rgb(28,28,28)'); // Lücken
  for (let i = 0; i < 300; i++) {
    const x = rd() * N;
    const y = rd() * N;
    const rx = 1.5 + rd() * 1.1;
    const a = rd() * TAU;
    const v = Math.round(140 + rd() * 80);
    leaf(x + 0.7, y + 0.8, rx, rx * 0.62, a, 'rgba(40,40,40,0.55)'); // Schattenkante unten rechts
    leaf(x, y, rx, rx * 0.62, a, `rgb(${v},${v},${v})`);
  }
  leafSrc = cv;
  return cv;
}

// ---------- Bäume, Iso (aufrecht, Stammfuß im Ursprung) ----------

/** Kiefer: hoher, oben rötlicher Stamm, flache Schirmkrone aus wenigen Nadelbüscheln. */

// Bildgrenzen je Art (Einheiten um den Stammfuß), großzügig für alle Formen

// ---------- Bäume, 2D von oben (Mitte im Ursprung) ----------

// ---------- Büsche ----------

const BUSH_KINDS = ['shrub', 'shrub', 'berry', 'fern'];
const FERN = { summer: ['#a6cf6a', '#619c40', '#356628', '#1f3f18'], autumn: ['#d9ab58', '#ad7530', '#6e4620', '#3f2814'], winter: ['#a8916f', '#7e6648', '#4f3e2c', '#30251b'] };
const BERRY = { summer: '#c63a2c', autumn: '#d4452a', winter: '#c0302a' };

function bushLook(b) {
  const h = hashXY(b.x, b.y * 3 + 2);
  const kind = b.k ?? BUSH_KINDS[h % BUSH_KINDS.length];
  return { h, kind, shape: (h >>> 6) % 3, pv: (h >>> 11) % 3, size: b.r / RB };
}

/**
 * Aussehen eines Buschs für die Ansicht 3D (render3d/nature3d.js), gleich gewürfelt wie das gemalte Bild: Art kind, Form shape,
 * Größe size (1 = Bezugsradius RB), Zufall h, Unterholz under, Laubpalette P der Jahreszeit (Strauch, Beeren: wie paintBush).
 */
export function bushLook3d(b, season = 'summer', out = null) {
  const h = hashXY(b.x, b.y * 3 + 2);
  const kind = b.k ?? BUSH_KINDS[h % BUSH_KINDS.length];
  const shape = (h >>> 6) % 3;
  const pv = (h >>> 11) % 3;
  const size = b.r / RB;
  const under = !!b.under;
  const P = kind === 'fern' ? FERN[season] ?? FERN.summer : kind === 'sapling' ? SPRUCE : LEAVES.broad[season === 'autumn' ? 'autumn' : 'summer'][pv % (season === 'autumn' ? 4 : 3)];
  if (out) {
    out.h = h;
    out.kind = kind;
    out.shape = shape;
    out.pv = pv;
    out.size = size;
    out.under = under;
    out.P = P;
    return out;
  }
  return { h, kind, shape, pv, size, under, P };
}

/** Farben der Büsche für die Ansicht 3D: Farn je Jahreszeit, Beeren, Ruten, Schnee. */
export const BUSH_COLORS = { fern: FERN, berry: BERRY, twig: '#5a4636', snow: SNOW[0] };

// ---------- Schatten in Iso (ein Pfad für alle, danach einmal gefüllt) ----------

const SHADOW_W = { broad: 1.18, birch: 0.88, spruce: 0.82, pine: 1.0 };

/**
 * Hängt den Schatten eines Baums (t 1), Felsens (2) oder Buschs (13) als Ellipse an den laufenden Pfad (Bildschirmkoordinaten).
 * Schatten fallen bei Drehung 0 nach links unten, mit fester Sonne (camera.sunShift) dreht der Versatz mit dem Boden; der Renderer füllt
 * alle zusammen vor den Objekten.
 */
export function natureShadowIso(ctx, cam, o, t) {
  const p = cam.worldToScreen(o.x, o.y);
  const z = cam.zoom;
  let w;
  let dx = -0.5;
  if (t === 1) {
    const L = treeLook(o);
    w = R * L.size * z * SHADOW_W[L.sp];
  } else if (t === 2) {
    w = o.r * z * 0.95;
    dx = -0.3;
  } else {
    w = o.r * z;
    dx = -0.3;
  }
  const d = cam.sunShift(dx * w, 0.12 * w);
  const cx = p.x + d.x;
  const cy = p.y + d.y;
  const rx = 1.2 * w;
  const rot = -0.1;
  ctx.moveTo(cx + rx * Math.cos(rot), cy + rx * Math.sin(rot));
  ctx.ellipse(cx, cy, rx, 0.5 * w, rot, 0, TAU);
}

// ---------- Felsen (3D-Modelle) ----------
// Natürliche Felsen (Paket „Felsen“): fein unterteilter Ikosaeder ohne Polspitze, mit weichem Rauschen verbeult, flach gedrückt und an
// einigen Ebenen „abgeschlagen“ (flache Bruchflächen mit scharfen Kanten: ROCK_CREASE), unten im Boden. Farbe je Fläche: Ton wechselt, Mulden dunkler, Moos und
// Flechten fleckig auf Oberseiten, im Winter Schnee auf den flachen Oberseiten; darüber das Gesteinsfoto (materials.js, „rock“).

const ROCK_COLS = ['#7f7d75', '#81786b', '#706f6c', '#898273']; // dunkler, wie der Fels der Berge (ground.js)
const ROCK_MOSS = { summer: ['#5d6e36', '#71833f'], autumn: ['#6f6a3a', '#827544'], winter: ['#5d6e36', '#71833f'] };
const LICHEN = ['#b8b28c', '#a8ad8a', '#c6bc8f', '#9aa08c'];
const ROCK_SNOW = '#eef2f5';
const ROCK_CREASE = 0.8; // Kosinus: stärker abknickende Flächen (Bruchkanten) bleiben scharf, nur Beulen werden glatt

/** Ikosaeder, levels-mal unterteilt (1: 80, 2: 320 Dreiecke, gleichmäßig, ohne Polspitze): Ecken als Einheitsvektoren, Flächen als Indizes. */
const icosphere = (levels) => {
  const t = (1 + Math.sqrt(5)) / 2;
  let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const unit = (p) => {
    const l = Math.hypot(...p);
    return p.map((x) => x / l);
  };
  V = V.map(unit);
  for (let k = 0; k < levels; k++) {
    const mid = new Map();
    const at = (a, b) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!mid.has(key)) {
        V.push(unit([(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2]));
        mid.set(key, V.length - 1);
      }
      return mid.get(key);
    };
    const G = [];
    for (const [a, b, c] of F) {
      const ab = at(a, b);
      const bc = at(b, c);
      const ca = at(c, a);
      G.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    F = G;
  }
  return { V, F };
};
const GEO = [null, icosphere(1), icosphere(2)]; // fein für den Hauptstein, gröber für Begleiter (Malzeit)

/** Weiches Rauschen: Summe von Sinuswellen in festen Zufallsrichtungen (Wellenzahl freq, Ausschlag amp), Werte etwa −amp … amp. */
function waves(r, n, freq, amp) {
  const W = [];
  for (let i = 0; i < n; i++) {
    const z = r() * 2 - 1;
    const a = r() * TAU;
    const q = Math.sqrt(1 - z * z);
    W.push([q * Math.cos(a), q * Math.sin(a), z, freq * (0.6 + r() * 0.9) * (1 + i * 0.35), r() * TAU, amp / (1 + i * 0.45)]);
  }
  const norm = W.reduce((s, w) => s + w[5], 0) / amp;
  return (p) => {
    let v = 0;
    for (const [x, y, z, k, ph, a] of W) v += a * Math.sin(k * (x * p[0] + y * p[1] + z * p[2]) + ph);
    return v / norm;
  };
}

/** Farbe als Hex aus [r, g, b]. */
const hex3 = (c) => `#${c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;

/**
 * Fels um (cx, cy) mit Halbachsen rx, ry, rz: cuts Bruchflächen, bury Anteil im Boden, moss (0 … 1) Moosmenge, season Jahreszeit.
 */
function boulder(r, cx, cy, rx, ry, rz, col, o) {
  const { cuts = 2, bury = 0.3, moss = 0, season = 'summer', fine = 2 } = o;
  const geo = GEO[fine];
  const bump = waves(r, 5, 1.7, 0.17); // große Beulen
  const grain = waves(r, 4, 6, 0.035); // kleine Höcker
  const P = geo.V.map((v) => {
    const f = 1 + bump(v) + grain(v);
    return [v[0] * rx * f, v[1] * ry * f, v[2] * rz * f];
  });
  const dent = geo.V.map((v) => bump(v)); // Mulden (negativ) später dunkler
  // Bruchflächen: alles jenseits einer Ebene wird auf die Ebene gelegt
  for (let i = 0; i < cuts; i++) {
    const z = -0.15 + r() * 0.95;
    const a = r() * TAU;
    const q = Math.sqrt(1 - z * z);
    const n = [q * Math.cos(a), q * Math.sin(a), z];
    const reach = Math.abs(n[0]) * rx + Math.abs(n[1]) * ry + Math.abs(n[2]) * rz;
    const d = (0.5 + r() * 0.3) * (reach / (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2])));
    for (const p of P) {
      const e = p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - d;
      if (e > 0) for (let k = 0; k < 3; k++) p[k] -= e * n[k];
    }
  }
  const lift = rz * (1 - 2 * bury);
  for (const p of P) {
    p[0] += cx;
    p[1] += cy;
    p[2] = Math.max(0, p[2] + lift);
  }
  const base = rgbOf(col);
  const mossCols = (ROCK_MOSS[season] ?? ROCK_MOSS.summer).map(rgbOf);
  const tone = waves(r, 3, 2.2, 1);
  const patch = waves(r, 6, 6.5, 1); // Flecken (Moos, Schnee)
  const faces = [];
  const fcol = [];
  for (const [a, b, c] of geo.F) {
    const A = P[a];
    const B = P[b];
    const C = P[c];
    if (A[2] === 0 && B[2] === 0 && C[2] === 0) continue; // Boden: unsichtbar
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const w = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n);
    if (l < 1e-6) continue;
    const m = [(A[0] + B[0] + C[0]) / 3 - cx, (A[1] + B[1] + C[1]) / 3 - cy, (A[2] + B[2] + C[2]) / 3];
    const nz = (n[2] / l) * Math.sign(n[0] * m[0] + n[1] * m[1] + n[2] * (m[2] - Math.max(0, lift)) || 1); // nach außen
    const dir = geo.V[a];
    // Ton: großflächig wechselnd, Mulden dunkler, ganz unten etwas Erde
    let k = (1 + tone(dir) * 0.09 + Math.min(0, (dent[a] + dent[b] + dent[c]) / 3) * 0.9) * (0.84 + 0.2 * Math.max(0, nz)); // Seiten dunkler
    let rgb = base.map((x) => x * k);
    if (m[2] < rz * 0.12) rgb = rgb.map((x, i) => x * 0.86 + [70, 60, 45][i] * 0.14);
    const pv = patch(dir);
    if (season === 'winter') {
      const sv = pv * 0.6 + (nz - 0.55) * 2.2; // flach und Flecken: Schnee bleibt liegen
      if (sv > 0) rgb = rgbOf(ROCK_SNOW).map((x) => x * (0.95 + 0.05 * pv));
      else if (sv > -0.35) rgb = rgb.map((x, i) => x * 0.45 + rgbOf(ROCK_SNOW)[i] * 0.55);
    } else if (moss > 0 && pv * 0.7 + nz * 0.9 > 1.25 - moss) {
      const mc = mossCols[pv > 0.3 ? 1 : 0];
      const t = Math.min(0.85, 0.5 + (pv * 0.7 + nz * 0.9 - (1.25 - moss)) * 0.8);
      rgb = rgb.map((x, i) => x * (1 - t) + mc[i] * t);
    } else if (nz > -0.1 && r() < 0.05) {
      const lc = rgbOf(LICHEN[Math.floor(r() * LICHEN.length)]);
      rgb = rgb.map((x, i) => x * 0.55 + lc[i] * 0.45); // Flechten
    }
    faces.push([A, B, C]);
    fcol.push(hex3(rgb));
  }
  return PAINT.solid(faces, col, [cx, cy, rz * 0.4], { fcol, smooth: true, crease: ROCK_CREASE, mat: 'rock', matWhole: true });
}

// Varianten: [Halbachsen x, y, z (× RR), Bruchflächen, Begleiter, Moos]
const ROCK_SHAPES = [
  [[1.02, 0.84, 0.5], 8, 3, 0.3], // breite Platte mit Steinen, etwas Moos
  [[0.78, 0.66, 0.84], 9, 2, 0], // hoher kantiger Block
  [[0.94, 0.78, 0.6], 6, 2, 0.2], // runder Granit, wenig Moos
  [[1.08, 0.7, 0.4], 8, 1, 0.1], // flacher Rücken
];

const rockModels = new Map();
/** Fels (Variante v 0 … 3): Hauptblock mit 0 … 2 Begleitern; Moos, Flechten oder Schnee auf den Oberseiten. */
function rockModel(v, season = 'summer') {
  const key = `${v}|${season}`;
  let m = rockModels.get(key);
  if (m) return m;
  const r = rng(5150 + v * 211);
  const col = ROCK_COLS[v % ROCK_COLS.length];
  const [ax, cuts, extra, moss] = ROCK_SHAPES[v % ROCK_SHAPES.length];
  const S = [boulder(r, 0, 0, RR * ax[0] * (0.92 + r() * 0.12), RR * ax[1] * (0.92 + r() * 0.12), RR * ax[2] * (0.92 + r() * 0.14), col, { cuts, moss, season, bury: 0.28 })];
  for (let i = 0; i < extra; i++) {
    const a = (i ? 2.3 : 0.4) + r() * 1.2;
    const d = RR * (0.9 + r() * 0.2);
    const sz = 0.28 + r() * 0.16;
    S.push(boulder(r, Math.cos(a) * d, Math.sin(a) * d, RR * sz * 1.15, RR * sz, RR * sz * 0.72, col, { cuts: 4, moss: moss * 0.7, season, bury: 0.35, fine: 1 }));
  }
  m = { S };
  rockModels.set(key, m);
  return m;
}

function rockLook(o, rot) {
  const h = hashXY(o.x, o.y);
  const sec = ((h >>> 3) + rot * 2) % 8;
  return { v: h % 4, sec, yaw: (sec / 8) * TAU, size: o.r / RR };
}

/** Fels für die Ansicht 3D: Variante v, Blickwinkel yaw in der Welt (Drehung 0 wie früher im Iso-Bild), Größe, Körper S der Jahreszeit. */
export function rockLook3d(o, season = 'summer', out = null) {
  const h = hashXY(o.x, o.y);
  const sec = (h >>> 3) % 8;
  const v = h % 4;
  const yaw = (sec / 8) * TAU;
  const size = o.r / RR;
  const S = rockModel(v, season).S;
  if (out) {
    out.v = v;
    out.sec = sec;
    out.yaw = yaw;
    out.size = size;
    out.S = S;
    return out;
  }
  return { v, sec, yaw, size, S };
}

// ---------- Tiere (3D-Modelle wie die Soldaten) ----------

const DEER = { body: '#8e6038', dark: '#5f4027', rump: '#efe6d4', antler: '#d9cbb0' };
const BOAR = { body: '#4e3e31', dark: '#30261e', snout: '#8c6e5c', tusk: '#ede7d6' };

/** Haltung eines Tiers: Gehbild nach zurückgelegtem Weg, Flucht im Galopp, beim Äsen meist mit gesenktem Kopf. */
function animalLook(a, now) {
  const moving = a.speed > 0;
  const run = a.speed > 60;
  const graze = !moving && a.state === 'graze' && Math.floor(now / 2600 + a.id * 0.7) % 3 !== 0;
  const frame = moving ? 1 + (Math.floor((a.step ?? 0) / (run ? 9 : 5)) % 4) : 0;
  const buck = a.kind === 'deer' && a.id % 3 === 0;
  return { frame, run, graze, buck, key: `${frame}${run ? 'r' : ''}${graze ? 'g' : ''}${buck ? 'b' : ''}` };
}

function deerModel(o) {
  const { cyl, ball } = PAINT;
  const C = DEER;
  const S = [];
  const ph = o.frame ? ((o.frame - 1) * Math.PI) / 2 : 0;
  const sw = o.frame ? Math.sin(ph) * (o.run ? 3.4 : 1.9) : 0;
  const up = o.run && o.frame ? Math.abs(Math.cos(ph)) * 0.8 : 0;
  for (const [lx, side, k] of [[4.4, -1, 1], [4.4, 1, -1], [-4.6, -1, -1], [-4.6, 1, 1]]) {
    const s = sw * k;
    const y = side * 1.25;
    const knee = [lx + s * 0.45, y, 4.6 + up * 0.5];
    S.push(cyl([lx, y, 9 + up], knee, 0.8, 0.5, 4, C.body));
    S.push(cyl(knee, [lx + s, y, 0.4], 0.45, 0.32, 4, C.dark));
  }
  S.push(ball([0, 0, 10.2 + up], 6.4, 2.6, 3.0, C.body, { n: 10, m: 6 }));
  S.push(ball([-6.1, 0, 10.8 + up], 1.1, 1.45, 1.5, C.rump, { n: 6, m: 4 })); // heller Spiegel
  const hx = o.graze ? 9.4 : 8.6;
  const hz = o.graze ? 4.2 : 16.2;
  S.push(cyl([4.6, 0, 11.4 + up], [hx - 1.2, 0, hz + (o.graze ? 1.6 : -1.0)], 1.45, 1.05, 6, C.body)); // Hals
  S.push(ball([hx, 0, hz], 1.9, 1.2, 1.3, C.body, { n: 8, m: 5 }));
  S.push(cyl([hx + 1.1, 0, hz - 0.2], [hx + 2.6, 0, hz - (o.graze ? 1.4 : 0.6)], 0.85, 0.5, 6, C.dark)); // Äser
  for (const sd of [-1, 1]) {
    S.push(cyl([hx - 0.7, sd * 0.7, hz + 0.9], [hx - 1.4, sd * 2.1, hz + 2.4], 0.55, 0.25, 4, C.dark)); // Lauscher
    if (o.buck) {
      const b = [hx - 0.4, sd * 0.5, hz + 1.1];
      const t = [hx - 0.9, sd * 1.3, hz + 4.8];
      S.push(cyl(b, t, 0.28, 0.15, 4, C.antler));
      S.push(cyl([hx - 0.65, sd * 0.9, hz + 3.0], [hx + 0.5, sd * 1.1, hz + 4.0], 0.17, 0.12, 4, C.antler));
    }
  }
  return { S };
}

function boarModel(o) {
  const { cyl, ball, on, fine } = PAINT;
  const C = BOAR;
  const S = [];
  const ph = o.frame ? ((o.frame - 1) * Math.PI) / 2 : 0;
  const sw = o.frame ? Math.sin(ph) * (o.run ? 2.4 : 1.4) : 0;
  for (const [lx, side, k] of [[3.4, -1, 1], [3.4, 1, -1], [-3.6, -1, -1], [-3.6, 1, 1]]) {
    const y = side * 1.6;
    S.push(cyl([lx, y, 5], [lx + sw * k, y, 0.3], 0.9, 0.55, 4, C.dark));
  }
  const body = ball([-0.4, 0, 6.4], 5.9, 3.0, 3.5, C.body, { n: 10, m: 6 });
  S.push(body);
  S.push(on(body, ball([1.2, 0, 8.7], 3.8, 1.1, 1.6, C.dark, { n: 8, m: 4 }))); // Borstenkamm
  const hz = o.graze ? 2.8 : 5.4;
  S.push(cyl([4.0, 0, 6.8], [8.6, 0, hz], 2.7, 1.05, 8, C.body)); // Kopf (Keil)
  S.push(cyl([8.6, 0, hz], [9.3, 0, hz - 0.15], 1.05, 0.95, 8, C.snout)); // Rüsselscheibe
  for (const sd of [-1, 1]) {
    S.push(cyl([4.9, sd * 1.3, 8.0], [4.3, sd * 1.9, 9.8], 0.7, 0.2, 4, C.dark)); // Ohren
    S.push(fine(cyl([7.8, sd * 0.95, hz - 0.2], [8.4, sd * 1.35, hz + 0.9], 0.22, 0.1, 4, C.tusk))); // Hauer
  }
  S.push(cyl([-6.0, 0, 7.4], [-7.0, 0, 5.4], 0.3, 0.2, 4, C.dark)); // Schwanz
  return { S };
}

const animalModels = new Map();
/** Modell eines Tiers (deer, boar) in einer Haltung; klein, bleibt im Speicher. */
function animalModel(kind, look) {
  const key = `${kind}|${look.key}`;
  let m = animalModels.get(key);
  if (!m) animalModels.set(key, (m = kind === 'boar' ? boarModel(look) : deerModel(look)));
  return m;
}

/** Tier für die Ansicht 3D: Haltung wie drawAnimalIso (Gehbild, Galopp, Äsen), Schlüssel key der Haltung, Körper S, Maßstab. */
export function animalLook3d(a, now = 0) {
  const look = animalLook(a, now);
  return { key: `${a.kind}|${look.key}`, S: animalModel(a.kind, look).S, scale: ANIMAL_ISO };
}

/** Für Tests: alle Felsen- und Tiermodelle (Körper) bauen, ohne zu malen. */
export function natureModels() {
  const out = [];
  for (let v = 0; v < 4; v++) for (const season of ['summer', 'autumn', 'winter']) out.push({ name: `rock${v}${season}`, m: rockModel(v, season) });
  for (const kind of ['deer', 'boar']) {
    for (const frame of [0, 1, 2, 3, 4]) {
      for (const run of [false, true]) {
        for (const graze of [false, true]) {
          const look = { frame, run, graze, buck: kind === 'deer', key: `${frame}${run ? 'r' : ''}${graze ? 'g' : ''}${kind === 'deer' ? 'b' : ''}` };
          out.push({ name: `${kind}${look.key}`, m: animalModel(kind, look) });
        }
      }
    }
  }
  return out;
}
