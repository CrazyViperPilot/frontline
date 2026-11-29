// Zeichenbaukasten für gemalte Gebäude (seit v5.18, PRD §15): Grundformen (Zylinder, Kegelstumpf, Hauben, Flamme) und Bauteile
// (Fenster, Türen, Dächer, Zäune, Bäume, Autos, Förderbänder, Schienen …) in örtlichen Iso-Koordinaten.
// Genutzt von townhouses.js (1 × 1-Stadtgebäude) und works.js (Werke und Kraftwerk); die weiteren Gebäudegruppen bauen darauf auf.
// Iso: u = Welt-x, v = Welt-y ab dem Ankerpunkt, h = Höhe; sichtbar sind die Wand nach +v (Fläche 's', links), die Wand nach +u
// (Fläche 'e', rechts) und das Dach, Licht von links oben. G(ctx, s) liefert den Zeichenkontext (s Gerätepixel je Einheit).
// Nur Zeichnen. Unten: die Füllhilfen rectF und polyF für Bodenbilder.
import { poly, box, lit, FACE, OUTLINE, DETAIL, pyramid } from './university.js';
import { shade, tint } from './sprites.js';
import { snowy, roofSnowOn } from './season.js';

export { poly, box, lit, FACE, OUTLINE, DETAIL, pyramid, shade, tint, snowy, roofSnowOn };

// ---------- Grundformen (isometrisch) ----------

/** Kegelstumpf (r0 unten, r1 oben) mit Mitte (u, v) von h0 bis h1; r0 = r1 ergibt einen Zylinder. Licht von links. */
export function frustum(g, u, v, r0, r1, h0, h1, color, top = true) {
  const { P, ctx, z } = g;
  const [cx, y0] = P(u, v, h0);
  const [, y1] = P(u, v, h1);
  const R0 = r0 * z;
  const R1 = r1 * z;
  const grad = ctx.createLinearGradient(cx - R0, 0, cx + R0, 0);
  grad.addColorStop(0, tint(color, 0.12));
  grad.addColorStop(0.45, shade(color, 0.1));
  grad.addColorStop(1, shade(color, 0.48));
  ctx.beginPath();
  ctx.moveTo(cx - R1, y1);
  ctx.lineTo(cx - R0, y0);
  ctx.ellipse(cx, y0, R0, R0 / 2, 0, Math.PI, 0, true);
  ctx.lineTo(cx + R1, y1);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(0.6, 0.9 * z);
  ctx.stroke();
  if (!top) return;
  ctx.beginPath();
  ctx.ellipse(cx, y1, R1, R1 / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = tint(color, 0.2);
  ctx.fill();
  ctx.stroke();
}

/** Farbiges Band rund um einen Zylinder (nur die vordere Hälfte), von h0 bis h1. */
export function band(g, u, v, r, h0, h1, color) {
  const { P, ctx, z } = g;
  const [cx, y0] = P(u, v, h0);
  const [, y1] = P(u, v, h1);
  const R = r * z + 0.3;
  const grad = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
  grad.addColorStop(0, tint(color, 0.1));
  grad.addColorStop(1, shade(color, 0.45));
  ctx.beginPath();
  ctx.moveTo(cx - R, y1);
  ctx.lineTo(cx - R, y0);
  ctx.ellipse(cx, y0, R, R / 2, 0, Math.PI, 0, true);
  ctx.lineTo(cx + R, y1);
  ctx.ellipse(cx, y1, R, R / 2, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
}

/** Flaches Kegeldach über einem Zylinder (Öltank): Spitze rh über dem Rand. */
export function coneRoof(g, u, v, r, h, rh, color) {
  const { P, ctx, z } = g;
  const [cx, y] = P(u, v, h);
  const [, ty] = P(u, v, h + rh);
  const R = r * z;
  const grad = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
  grad.addColorStop(0, tint(color, 0.25));
  grad.addColorStop(1, shade(color, 0.25));
  ctx.beginPath();
  ctx.moveTo(cx - R, y);
  ctx.lineTo(cx, ty);
  ctx.lineTo(cx + R, y);
  ctx.ellipse(cx, y, R, R / 2, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(0.6, 0.9 * z);
  ctx.stroke();
}

/** Flamme (Fackel) über dem Punkt (u, v, h). */

export function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Kreis mit Licht von links oben (Tank, Turm von oben). */
export function ball(ctx, x, y, r, color) {
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, tint(color, 0.25));
  grad.addColorStop(1, shade(color, 0.22));
  circle(ctx, x, y, r, grad);
  ctx.strokeStyle = 'rgba(40,40,40,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ---------- Farben, Zufall, Zeichenkontext und Bauteile (isometrisch) ----------
export const GLASS = '#34506d';
export const SILL = '#ece7dc';
export const LAWN = '#86b35c';
export const LAWN2 = '#92bd67';
export const HEDGE = '#4f7e3a';
export const PATH = '#dccfb2';
export const PAVE = '#c4bdae';
export const PLAZA = '#d3cab8';
export const ASPH = '#676b66';
export const DECK = '#8f8d86'; // Flachdach (Dachpappe, Kies)
export const WHITE = '#eeece6';

export const CAR_COLORS = ['#c0392b', '#2e5c8a', '#e8e4da', '#3d3d3d', '#d9a441', '#5b8a4e', '#8e9aa3'];

// Winter (wie die Bäume der Karte): Krone gedämpft dunkelgrün, oben Schnee

export const LEAF = [
  ['#a3d273', '#5f9c41', '#2f5f25'],
  ['#b6d067', '#71993a', '#3f5f21'],
  ['#8fc77e', '#4c8b50', '#265a34'],
];

export const rnd = (n) => ((Math.imul(n | 0, 2654435761) >>> 0) % 1000) / 1000;

export const clampLv = (lv) => Math.max(1, Math.min(3, lv | 0));

/** Lüftungs- oder Klimakasten auf dem Dach. */

export const k3 = (n) => ((n % 3) + 3) % 3;

// ---------- Bauteile von oben (2D) ----------

export function rectF(c, x0, y0, x1, y1, fill) {
  c.fillStyle = fill;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
}

export function polyF(c, pts, fill) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
