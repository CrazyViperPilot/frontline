// Effekte, Rauch, Feuer, Krater und Trümmer (seit v5.34, Daniels Wunsch „eine Gruppe nach der anderen“, letzte Gruppe):
// Explosionen mit Lichtblitz, Feuerball aus weichen Flammenwolken, Rauchwolke, Funkenflug und Druckring; Leuchtspuren als
// glühender Kopf mit Schweif; Mündungsfeuer als Stern; Abfangen (Phalanx) als Detonation in der Luft; Mörsergranate mit
// Rauchspur und Zielring; Rauchsäulen aus weichen, von links oben beleuchteten Schwaden; Feuer mit Flammenzungen, Lichtschein
// und Funken; Krater mit Mulde, Auswurf und Brocken, große Brandflecken mit Rußstrahlen; Gebäudetrümmer von oben mit
// Schutthügeln, Mauerecke und verkohlten Balken; Minen als Panzerminen.
// 2D: Weltkoordinaten (Kamera-Transformation gesetzt). Iso: Bodenteile in der Bodenebene (setIsoGround), Feuerball, Funken,
// Leuchtspuren und Mündungsfeuer aufrecht in Bildschirmkoordinaten (drawEffectUp, CSS-Pixel, Maße × Zoom). Weiche Flecken
// sind kleine, einmal gemalte Bilder (dot), damit viele gleichzeitige Effekte flüssig bleiben. Nur Darstellung.
// Ansicht 3D: render3d/fx3d.js baut die aufrechten Teile mit denselben Teilen, Größen und Farben nach (Exporte partsOf, SIZE, fireCol …).
import { shade, tint } from './sprites.js';
import { clamp, hashXY } from './color.js';

const TAU = Math.PI * 2;
export const ease = (k) => 1 - (1 - k) * (1 - k); // erst schnell, dann langsam

/** Kleiner Zufallsgenerator je Narbe bzw. Effekt (gleiche Form in jedem Bild). */
export function scarRng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
}

/** [r, g, b] aus '#rrggbb' oder 'rgb(r,g,b)' (Ergebnis von shade/tint). */
function rgb(col) {
  if (col.startsWith('rgb')) return col.match(/\d+/g).slice(0, 3).map(Number);
  const n = parseInt(col.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------- Weiche Flecken ----------

const dots = new Map();
const SOFT = 0; // weich, gleichmäßig (Licht, Blitz, Schein)
const LIT = 1; // weiche Schwade, von links oben beleuchtet (Rauchsäulen)
const PUFF = 2; // Wolke mit festerem Rand, beleuchtet (Feuerball, Explosionsrauch, Flakwolke)
/**
 * Fleck 64 × 64 in Farbe col (innen deckend, außen durchsichtig), je Farbe und Art einmal gemalt; LIT und PUFF hell oben links mit
 * dunklerem Rand. null ohne Canvas (Tests), dann zeichnet blob einen einfachen Kreis.
 */
function dot(col, style = SOFT) {
  const key = `${col}|${style}`;
  if (dots.has(key)) return dots.get(key);
  let c = null;
  if (typeof document !== 'undefined') {
    c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (g && g.createRadialGradient) {
      const [r, gr, b] = rgb(col);
      const [lr, lg, lb] = rgb(tint(col, style === PUFF ? 0.38 : 0.32));
      const [dr, dg, db] = [r, gr, b].map((v) => Math.round(v * (style === PUFF ? 0.66 : 0.72)));
      const grad = style ? g.createRadialGradient(24, 22, 1, 32, 32, 31) : g.createRadialGradient(32, 32, 0, 32, 32, 32);
      if (style === PUFF) {
        grad.addColorStop(0, `rgba(${lr},${lg},${lb},1)`);
        grad.addColorStop(0.5, `rgba(${r},${gr},${b},1)`);
        grad.addColorStop(0.84, `rgba(${dr},${dg},${db},0.95)`);
        grad.addColorStop(0.93, `rgba(${dr},${dg},${db},0.5)`);
        grad.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
      } else if (style === LIT) {
        grad.addColorStop(0, `rgba(${lr},${lg},${lb},1)`);
        grad.addColorStop(0.5, `rgba(${r},${gr},${b},0.92)`);
        grad.addColorStop(0.82, `rgba(${dr},${dg},${db},0.5)`);
        grad.addColorStop(1, `rgba(${dr},${dg},${db},0)`);
      } else {
        grad.addColorStop(0, `rgba(${r},${gr},${b},1)`);
        grad.addColorStop(0.45, `rgba(${r},${gr},${b},0.62)`);
        grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
      }
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    } else c = null;
  }
  dots.set(key, c);
  return c;
}

/** Fleck mit Mitte (x, y), Halbmesser r, Deckkraft a, Art style (SOFT, LIT, PUFF; aktuelle Transformation). */
function blob(ctx, col, x, y, r, a, style = SOFT) {
  if (a <= 0.004 || r <= 0) return;
  const img = dot(col, +style);
  ctx.globalAlpha = clamp(a, 0, 1);
  if (img) ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  else {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.7, 0, TAU);
    ctx.fill();
  }
}

// ---------- Explosion ----------

export const SIZE = { hit: 0.75, building: 1.7 };
const FIRE = ['#fff4c4', '#ffd25e', '#f79a32', '#e0601e', '#a83a1a', '#5a2a1a']; // heiß → abgekühlt
const parts = new WeakMap();
/** Feste Teile einer Explosion: Flammenwolken, Rauchwolken, Funken, Brocken (Richtung, Abstand, Größe). */
export function partsOf(e) {
  let p = parts.get(e);
  if (p) return p;
  const rnd = scarRng(hashXY(e.x * 3, e.y * 7));
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  p = {
    fire: list(8, (i) => ({ a: (i / 8) * TAU + rnd() * 0.8, d: 0.3 + rnd() * 0.7, s: 0.7 + rnd() * 0.5, up: rnd() })),
    smoke: list(5, (i) => ({ a: (i / 5) * TAU + rnd(), d: 0.5 + rnd() * 0.6, s: 0.8 + rnd() * 0.45, up: rnd() })),
    sparks: list(10, () => ({ a: rnd() * TAU, v: 0.6 + rnd() * 0.7, up: 0.5 + rnd() * 0.9 })),
    debris: list(6, () => ({ a: rnd() * TAU, v: 0.5 + rnd() * 0.6, up: 0.7 + rnd() * 0.6, s: 0.8 + rnd() * 0.8, r: rnd() * TAU })),
  };
  parts.set(e, p);
  return p;
}
export const fireCol = (k, i) => FIRE[clamp(Math.floor(k * 5 + (i % 3) * 0.5), 0, FIRE.length - 1)];
export const smokeIn = (k) => 0.72 * clamp((k - 0.1) * 5, 0, 1) * Math.pow(1 - k, 0.7); // Rauch kommt nach dem Blitz

/** Explosion von oben (2D, Weltkoordinaten): Druckring, Blitz, Rauch, Feuerball aus beleuchteten Flammenwolken, Brocken, Funken. */
function explosionTop(ctx, e, z, k) {
  const S = SIZE[e.snd] ?? 1;
  const P = partsOf(e);
  const q = ease(k);
  ring(ctx, e.x, e.y, S * (6 + 30 * q), S * 1.6 * (1 - k) + 0.3, 0.45 * (1 - k) * (1 - k));
  if (k < 0.25) blob(ctx, '#fff6d8', e.x, e.y, S * (16 + 20 * k), 1 - k / 0.25);
  for (const s of P.smoke) {
    const d = S * (5 + 15 * q) * s.d;
    blob(ctx, '#3b3733', e.x + Math.cos(s.a) * d + k * S * 8, e.y + Math.sin(s.a) * d, S * (7 + 15 * q) * s.s, smokeIn(k), PUFF);
  }
  P.fire.forEach((f, i) => {
    const d = S * (2 + 10 * q) * f.d;
    blob(ctx, fireCol(k, i), e.x + Math.cos(f.a) * d, e.y + Math.sin(f.a) * d, S * (4.5 + 7 * q) * f.s, 0.95 * Math.pow(1 - k, 1.2), PUFF);
  });
  if (k < 0.4) blob(ctx, '#fff3c0', e.x, e.y, S * (5 + 5 * k), 1 - k / 0.4); // heißer Kern
  ctx.globalAlpha = 1;
  if (S >= 1) debris(ctx, P, e.x, e.y, k, S, (d, t) => [Math.cos(d.a) * d.v * t * 70 * S, Math.sin(d.a) * d.v * t * 70 * S]);
  sparks(ctx, P, e.x, e.y, k, S, 1 / z, (sp, t) => [Math.cos(sp.a) * sp.v * t * 60 * S, Math.sin(sp.a) * sp.v * t * 60 * S]);
}

/** Funken: kurze, glühende Striche entlang ihrer Bahn (pos(sp, t) = Versatz zur Zeit t). w = Pixelbreite in Zeicheneinheiten. */
function sparks(ctx, P, x, y, k, S, w, pos) {
  if (k > 0.85) return;
  ctx.strokeStyle = `rgba(255,214,130,${(1 - k / 0.85) * 0.95})`;
  ctx.lineWidth = Math.max(0.6 * w, 1.1 * w * S);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const t0 = Math.max(0, k - 0.08);
  for (const sp of P.sparks) {
    const [ax, ay] = pos(sp, t0);
    const [bx, by] = pos(sp, k);
    ctx.moveTo(x + ax, y + ay);
    ctx.lineTo(x + bx, y + by);
  }
  ctx.stroke();
}

/** Brocken: dunkle, kantige Stücke fliegen nach außen (pos wie bei sparks), s = Größe in Zeicheneinheiten. */
function debris(ctx, P, x, y, k, s, pos) {
  ctx.fillStyle = '#2a2622';
  ctx.globalAlpha = Math.min(1, (1 - k) * 2.5) * clamp((k - 0.06) * 12, 0, 1); // erst nach dem Blitz sichtbar
  for (const d of P.debris) {
    const [dx, dy] = pos(d, k);
    const r = 1.4 * s * d.s;
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.rotate(d.r + k * 9 * d.v);
    ctx.fillRect(-r, -r * 0.6, r * 2, r * 1.2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function ring(ctx, x, y, r, w, a) {
  if (a <= 0.01) return;
  ctx.strokeStyle = `rgba(255,236,200,${a})`;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

/**
 * Rauchband entlang pts (ältester Punkt zuerst): hinten breit und durchsichtig, vorn schmal und dichter; ein zweites, breiteres
 * Band mit wenig Deckkraft macht den Rand weich. w0/w1 = Breite hinten/vorn, a = Deckkraft vorn.
 */
function ribbon(ctx, pts, w0, w1, a) {
  const n = pts.length;
  if (n < 2) return;
  for (const [k, al] of [[1.9, a * 0.3], [1, a]]) {
    const L = [];
    const R = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(n - 1, i + 1)];
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      const l = Math.hypot(dx, dy) || 1;
      const w = ((w0 + (w1 - w0) * (i / (n - 1))) * k) / 2;
      L.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w]);
      R.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w]);
    }
    const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[n - 1][0], pts[n - 1][1]);
    g.addColorStop(0, 'rgba(214,211,204,0)');
    g.addColorStop(0.6, `rgba(214,211,204,${al * 0.55})`);
    g.addColorStop(1, `rgba(236,233,226,${al})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    ctx.fill();
  }
}

// ---------- Leuchtspur, Mündungsfeuer, Abfangen ----------

/** Leuchtspur von (x1, y1) nach (x2, y2): glühender Kopf mit Schweif fliegt zum Ziel. px = ein Bildschirmpixel in Zeicheneinheiten. */
function tracer(ctx, x1, y1, x2, y2, k, px, flak) {
  const h = Math.min(1, k * 1.35);
  const t0 = Math.max(0, h - 0.45);
  const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  const [ax, ay] = at(t0);
  const [cx, cy] = at(t0 + (h - t0) * 0.45);
  const [bx, by] = at(h);
  ctx.lineCap = 'round';
  ctx.strokeStyle = flak ? 'rgba(255,96,40,0.38)' : 'rgba(255,176,64,0.38)';
  ctx.lineWidth = 3.4 * px;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = flak ? 'rgba(255,206,160,0.95)' : 'rgba(255,248,214,0.97)';
  ctx.lineWidth = 1.3 * px;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

export const MISSILE = /rpg|rocket|aim|sam/; // Lenkwaffen und Raketen ziehen eine Rauchspur
export const FLAK = /flak|twin|sam/; // Flugabwehr: rötliche Leuchtspur

/**
 * Geschoss im Direktschuss (Effekt shell, 0,3 s) von (x1, y1) nach (x2, y2): Kanone als heller, dicker Leuchtkopf; Panzerfaust,
 * Raketen und Lenkwaffen mit Feuerstrahl und grauer Rauchspur, die sich hinter dem Kopf ausbreitet und verblasst.
 */
function projectile(ctx, x1, y1, x2, y2, k, px, snd) {
  if (!MISSILE.test(snd ?? '')) {
    tracer(ctx, x1, y1, x2, y2, k, px * 1.35, false);
    return;
  }
  const h = Math.min(1, k * 1.15);
  const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  ribbon(ctx, [at(Math.max(0, h - 0.8)), at(Math.max(0, h - 0.35)), at(h)], 7 * px, 1.6 * px, 0.75 * (1 - k * 0.5)); // Rauchspur
  const [hx, hy] = at(h);
  const [bx, by] = at(Math.max(0, h - 0.06));
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,170,60,0.9)';
  ctx.lineWidth = 2.2 * px;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  blob(ctx, '#fff0c0', hx, hy, 3.4 * px, 1);
  ctx.globalAlpha = 1;
}

/** Mündungsfeuer: Stern aus Flammenspitzen mit hellem Kern; ang = Schussrichtung (null = rundum). s = Größe in Zeicheneinheiten. */
function muzzle(ctx, x, y, ang, k, s) {
  const a = 1 - k;
  blob(ctx, '#ffcf70', x, y, s * 2.2, 0.55 * a);
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgba(255,222,130,${a})`;
  const spikes = ang === null ? [0, 1, 2, 3, 4, 5].map((i) => [(i / 6) * TAU + 0.3, 1]) : [[ang, 1.8], [ang + 0.75, 0.8], [ang - 0.75, 0.8], [ang + 2, 0.45], [ang - 2, 0.45]];
  const L = s * (1.7 - 0.6 * k);
  ctx.beginPath();
  for (const [g, l] of spikes) {
    const c = Math.cos(g);
    const n = Math.sin(g);
    ctx.moveTo(x - n * s * 0.35, y + c * s * 0.35);
    ctx.lineTo(x + c * L * l, y + n * L * l);
    ctx.lineTo(x + n * s * 0.35, y - c * s * 0.35);
  }
  ctx.fill();
  blob(ctx, '#fffbe8', x, y, s * 0.7, a);
  ctx.globalAlpha = 1;
}

/** Abfangen (Phalanx trifft eine Granate): Blitz, kleine Rauchwolke, Ring und Splitter. s = Größe. */
function intercept(ctx, x, y, k, s, px) {
  const a = 1 - k;
  const g = ease(Math.min(1, k * 2));
  blob(ctx, '#34312e', x + k * s * 0.5, y - k * s * 0.4, s * (0.7 + 1.1 * g), 0.85 * clamp(k * 6, 0, 1) * Math.pow(a, 0.6), PUFF); // Flakwolke
  if (k < 0.35) blob(ctx, '#fff6d8', x, y, s * (1.1 + k * 1.4), 1 - k / 0.35);
  if (k < 0.2) blob(ctx, '#ffc65a', x, y, s * 0.55, 1 - k / 0.2);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = `rgba(255,214,150,${a})`;
  ctx.lineWidth = 1 * px;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const g = (i / 7) * TAU + 0.4;
    const d0 = s * (0.4 + 1.6 * k);
    const d1 = d0 + s * 0.35;
    ctx.moveTo(x + Math.cos(g) * d0, y + Math.sin(g) * d0 + k * k * s);
    ctx.lineTo(x + Math.cos(g) * d1, y + Math.sin(g) * d1 + k * k * s);
  }
  ctx.stroke();
}

/**
 * Effekt (game.effects): tracer (Leuchtspur), shell (Geschoss), explosion, intercept (Abfangen), muzzle (Mündungsfeuer).
 * 2D: alles von oben (Weltkoordinaten). groundOnly (Iso, Bodenebene): nur der Druckring und der Lichtschein am Boden, den Rest
 * zeichnet drawEffectUp aufrecht.
 */
export function drawEffect(ctx, e, zoom = 1, groundOnly = false) {
  const z = zoom || 1;
  const k = clamp(e.t / e.life, 0, 1);
  ctx.save();
  if (groundOnly) {
    if (e.type === 'explosion') {
      const S = SIZE[e.snd] ?? 1;
      blob(ctx, '#ffb45a', e.x, e.y, S * (18 + 14 * k), 0.5 * (1 - k)); // Feuerschein am Boden
      ctx.globalAlpha = 1;
      ring(ctx, e.x, e.y, S * (6 + 30 * ease(k)), S * 1.6 * (1 - k) + 0.3, 0.45 * (1 - k) * (1 - k));
    } else if (e.type === 'muzzle') blob(ctx, '#ffcf70', e.x, e.y, 9, 0.35 * (1 - k));
    ctx.restore();
    return;
  }
  switch (e.type) {
    case 'tracer':
      tracer(ctx, e.x, e.y, e.x2, e.y2, k, 1 / z, FLAK.test(e.snd ?? ''));
      break;
    case 'shell':
      projectile(ctx, e.x, e.y, e.x2 ?? e.x, e.y2 ?? e.y, k, 1 / z, e.snd);
      break;
    case 'explosion':
      explosionTop(ctx, e, z, k);
      break;
    case 'intercept':
      intercept(ctx, e.x, e.y, k, 10, 1 / z);
      break;
    case 'muzzle': {
      const far = Math.hypot((e.x2 ?? e.x) - e.x, (e.y2 ?? e.y) - e.y) > 1;
      muzzle(ctx, e.x, e.y, far && e.snd !== 'mortar' ? Math.atan2(e.y2 - e.y, e.x2 - e.x) : null, k, 4.2);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/** Höhe (Einheiten) von Mündung und Ziel einer Leuchtspur bzw. der Detonation beim Abfangen über dem Boden (Iso). */
export const GUN_H = 9;
export const HIT_H = 6;
export const AIRBURST_H = 72;

// ---------- Mörsergranate ----------

export const ARC = (f) => 14 + 90 * Math.sin(Math.PI * f); // Flughöhe über dem Boden (wie der Iso-Renderer seit v4.x)

/** Zielring einer Mörsergranate am Boden (gestrichelt, mit Kreuz); Iso in der Bodenebene, 2D in drawShell. */
export function drawShellTarget(ctx, s, zoom = 1) {
  const z = zoom || 1;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,170,70,0.6)';
  ctx.lineWidth = 1.1 / z;
  ctx.setLineDash([3 / z, 3 / z]);
  ctx.beginPath();
  ctx.arc(s.tx, s.ty, 8, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.moveTo(s.tx + dx * 4, s.ty + dy * 4);
    ctx.lineTo(s.tx + dx * 11, s.ty + dy * 11);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------- Rauch und Feuer ----------

// ---------- Krater und Brandflecken ----------

/** Unregelmäßiger Ring von Punkten um (x, y) mit Halbmesser r (Abweichung j), n Punkte, als Pfad. */
function lobes(ctx, rnd, x, y, r, j, n, sy = 1) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const g = (i / n) * TAU;
    const rr = r * (1 - j / 2 + rnd() * j);
    if (i) ctx.lineTo(x + Math.cos(g) * rr, y + Math.sin(g) * rr * sy);
    else ctx.moveTo(x + Math.cos(g) * rr, y + Math.sin(g) * rr * sy);
  }
  ctx.closePath();
}

/**
 * Krater bzw. Brandfleck am Boden (Weltkoordinaten, auch Iso-Bodenebene). Bis Halbmesser 30 ein Krater: Rußhof, heller Auswurf
 * mit Lappen, dunkle Mulde mit beleuchteter Innenwand rechts unten, verstreute Erdbrocken. Größer (unter Gebäudetrümmern) ein
 * Brandfleck mit Rußstrahlen und Asche. a = Deckkraft.
 */
export function drawCrater(ctx, c, a = 1) {
  const rnd = scarRng(c.id);
  const r = c.r;
  const x = c.x;
  const y = c.y;
  ctx.save();
  blob(ctx, '#17130f', x, y, r * 1.45, 0.55 * a); // Rußhof
  ctx.globalAlpha = a;
  if (r > 30) {
    ctx.fillStyle = 'rgba(16,13,10,0.2)';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const g = (i / 16) * TAU + rnd() * 0.3;
      const len = r * (0.75 + rnd() * 0.45);
      const w = 0.05 + rnd() * 0.06;
      ctx.moveTo(x + Math.cos(g - w) * r * 0.3, y + Math.sin(g - w) * r * 0.3);
      ctx.lineTo(x + Math.cos(g) * len, y + Math.sin(g) * len);
      ctx.lineTo(x + Math.cos(g + w) * r * 0.3, y + Math.sin(g + w) * r * 0.3);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(14,12,10,0.5)';
    lobes(ctx, rnd, x, y, r * 0.6, 0.3, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(150,146,138,0.4)'; // Asche
    for (let i = 0; i < 16; i++) {
      const g = rnd() * TAU;
      const d = r * rnd() * 0.7;
      const s = 1 + rnd() * 2.2;
      ctx.fillRect(x + Math.cos(g) * d, y + Math.sin(g) * d, s, s * 0.7);
    }
    ctx.restore();
    return;
  }
  // Auswurf: heller Erdwall mit Lappen, die Seite zum Licht (links oben) heller
  ctx.fillStyle = 'rgba(112,94,68,0.62)';
  lobes(ctx, rnd, x, y, r * 1.05, 0.34, 18);
  ctx.fill();
  ctx.fillStyle = 'rgba(150,128,96,0.42)';
  lobes(ctx, rnd, x - r * 0.12, y - r * 0.12, r * 0.86, 0.3, 14);
  ctx.fill();
  // Mulde: dunkel, Innenwand rechts unten beleuchtet
  ctx.fillStyle = '#2a231c';
  lobes(ctx, rnd, x, y, r * 0.66, 0.22, 14);
  ctx.fill();
  ctx.fillStyle = 'rgba(126,104,78,0.55)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.13, y + r * 0.13, r * 0.46, r * 0.42, 0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1c1814';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.05, y - r * 0.05, r * 0.4, r * 0.36, 0.6, 0, TAU);
  ctx.fill();
  // Erdbrocken
  for (let i = 0; i < 9; i++) {
    const g = rnd() * TAU;
    const d = r * (1 + rnd() * 0.75);
    const s = 1 + rnd() * r * 0.08;
    ctx.fillStyle = i % 3 ? '#4a3d2e' : '#7b6a52';
    ctx.save();
    ctx.translate(x + Math.cos(g) * d, y + Math.sin(g) * d);
    ctx.rotate(rnd() * TAU);
    ctx.fillRect(-s / 2, -s / 3, s, s * 0.7);
    ctx.restore();
  }
  ctx.restore();
}

// ---------- Mine ----------

/** Eigene Mine: Panzermine (olivgrüne Scheibe mit Rand, Druckplatte, Zünderkappe mit rotem Punkt); der Gegner sieht sie nicht. */
export function drawMine(ctx, x, y, z) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 1.2 * z, y + 1.4 * z, 9 * z, 6 * z, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3c402e';
  ctx.beginPath();
  ctx.ellipse(x, y, 9 * z, 6 * z, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = Math.max(0.6, 0.8 * z);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y, 7.6 * z, 5 * z, 0, Math.PI * 0.95, Math.PI * 1.7);
  ctx.stroke();
  ctx.fillStyle = shade('#5a5f45', 0.05);
  ctx.beginPath();
  ctx.ellipse(x, y, 5.4 * z, 3.6 * z, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#26281f';
  ctx.beginPath();
  ctx.ellipse(x, y, 2.2 * z, 1.5 * z, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e04030';
  ctx.beginPath();
  ctx.arc(x, y - 0.2 * z, 1.1 * z, 0, TAU);
  ctx.fill();
  ctx.restore();
}
