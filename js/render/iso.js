// Isometrische Darstellung: Transformationen und Grundkörper mit Höhe (Quader, Bäume, Felsen). Gebäude mit Details: isobuild.js.
// Die Spiellogik bleibt 2D; hier wird nur gezeichnet. Alle Funktionen zeichnen in CSS-Pixeln (Transform = dpr).
import { BALANCE } from '../data/balance.js';
import { shade, tint, hexA, fitText } from './sprites.js';
import { snowy } from './season.js';
import { jetAlt, jetGrounded } from '../game/aircraft.js';
import { milHeight } from './milspec.js';

const OUTLINE = 'rgba(0,0,0,0.55)';

/** Höhe (Bildschirm-Pixel bei Zoom 1) der Stadtgebäude und der Spielgebäude je Typ. */
export const TOWN_H = { house: 46, hall: 60, tower: 118, factory: 92, station: 54, platform: 8, barracks: 26, vhall: 40, heliport: 18, clinic: 50 };
/** Flughöhe der Hubschrauber und Hebung normaler Einheiten über dem Boden (Bildschirm-Pixel bei Zoom 1). */
const AIR_LIFT = 46;
const GROUND_LIFT = 4;
const JET_LIFT = BALANCE.jets.lift; // Flughöhe der Jets (höher als Hubschrauber)
/** Wird die Einheit über allem gezeichnet (fliegt)? Jets am Boden (abgestellt, rollend, Startlauf, Ausrollen) nicht. */
export const flying = (u) => !!u.def.air && !u.parked && !jetGrounded(u) && !(u.heli && u.heli.phase !== 'air'); // seit v5.51: Hubschrauber auf dem Heliport stehen am Boden
export const unitLift = (u) => (u.parked ? GROUND_LIFT : u.def.jet ? GROUND_LIFT + (JET_LIFT - GROUND_LIFT) * jetAlt(u) : u.def.air ? GROUND_LIFT + (AIR_LIFT - GROUND_LIFT) * (u.heli ? u.heli.alt : 1) : GROUND_LIFT);
/** Hauptstadt (Regierungsgebäude, cityhall.js): Höhe der Ebene für Lebensbalken und Klick aufs Dach (knapp über dem Kuppelscheitel). */
export const CAPITAL_H = 84;
/** Höhe eines Gebäudes für Lebensbalken, Rauch und Antippen: Hauptstadt, Militärgebäude (milspec.js MIL_SPEC.height), sonst 40. */
export const buildingHeight = (b) => (b.main ? CAPITAL_H : milHeight(b.type) ?? 40);

/**
 * Transform: Weltpunkt (wx, wy) landet im Bildschirmpunkt (sx, sy), Boden isometrisch, `scale` um diesen Punkt. Mit Perspektive
 * (camera.fov) die örtliche Bodenebene an diesem Punkt (camera.groundMatrixAt), nah größer, fern kleiner.
 */
export function setIsoAt(ctx, cam, dpr, sx, sy, wx, wy, scale = 1) {
  const [a, b, c, d] = cam.fov ? cam.groundMatrixAt(wx, wy, cam.groundH(wx, wy), cam.zoom * scale) : cam.isoMatrix(cam.zoom * scale);
  ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * (sx - (a * wx + c * wy)), dpr * (sy - (b * wx + d * wy)));
}

/** Transform: aufrecht (nicht verzerrt), Weltpunkt (wx, wy) landet in (sx, sy); Maße in Welteinheiten × zoom. */
export function setUprightAt(ctx, cam, dpr, sx, sy, wx, wy) {
  const z = cam.zoom;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (sx - z * wx), dpr * (sy - z * wy));
}

/**
 * Bodenebene der ganzen Welt isometrisch (Gelände, Zone, Nebel …); mit Gelände auf der festen Höhe von cam.pin() (sonst 0).
 * Mit Perspektive (camera.fov) gibt es keine Bodenebene für die ganze Welt: dann die örtliche Ebene am Weltpunkt (ax, ay), Standard die
 * Bildmitte (genau dort, ringsum genähert; für Marken an einem Punkt wie groundAt). Große Bodenbilder malt die parallele
 * Bodenmarken-Kamera (render3d/renderer3d.js decalPass).
 */
export function setIsoGround(ctx, cam, dpr, ax = cam.x, ay = cam.y) {
  if (cam.fov) {
    const h = cam.relief && cam.pinned !== null ? cam.pinned : 0;
    const [a, b, c, d] = cam.groundMatrixAt(ax, ay, h);
    const p = cam.project(ax, ay, h);
    ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * (p.x - (a * ax + c * ay)), dpr * (p.y - (b * ax + d * ay)));
    return;
  }
  const o = cam.worldToScreenFlat(0, 0);
  if (cam.relief && cam.pinned !== null) o.y -= cam.heightPx(cam.pinned);
  const [a, b, c, d] = cam.isoMatrix();
  ctx.setTransform(dpr * a, dpr * b, dpr * c, dpr * d, dpr * o.x, dpr * o.y);
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

/**
 * Quader um (cx, cy) mit Länge `len` (entlang `ang`) und Breite `wid`, beliebig gedreht (Züge, Bahnsteige entlang schräger Gleise).
 * Zeichnet Schatten, die dem Betrachter zugewandten Wände und das Dach. opts.base hebt an, opts.roof/wallS/wallE färben.
 */
export function drawRotBox(ctx, cam, cx, cy, len, wid, ang, h, color, opts = {}) {
  const z = cam.zoom;
  const H = h * z;
  const BASE = (opts.base ?? 0) * z;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const L = len / 2;
  const Wd = wid / 2;
  const world = [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]].map(([lx, ly]) => ({ x: cx + lx * c - ly * s, y: cy + lx * s + ly * c }));
  const wp = world.map((q) => {
    const p = cam.worldToScreen(q.x, q.y);
    return { x: p.x, y: p.y - BASE };
  });
  const up = (p) => ({ x: p.x, y: p.y - H });
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = opts.line ?? 1; // dünnere Kante für kleine Teile (Parkbank)
  ctx.strokeStyle = OUTLINE;
  if (!opts.noShadow && H > 2 && !BASE) {
    const sh = H * 0.35;
    poly(ctx, wp.map((p) => ({ x: p.x - sh, y: p.y + sh * 0.5 })));
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const A = world[i];
    const B = world[(i + 1) % 4];
    const mx = (A.x + B.x) / 2;
    const my = (A.y + B.y) / 2;
    let nx = B.y - A.y;
    let ny = -(B.x - A.x);
    const nl = Math.hypot(nx, ny) || 1;
    nx = (nx / nl) * 10;
    ny = (ny / nl) * 10;
    if (((mx - cx) * nx + (my - cy) * ny) < 0) { nx = -nx; ny = -ny; }
    if (cam.depth(mx + nx, my + ny) - cam.depth(mx, my) <= 0) continue; // Rückseite
    const P = wp[i];
    const Q = wp[(i + 1) % 4];
    poly(ctx, [P, Q, up(Q), up(P)]);
    const left = cam.worldToScreen(mx + nx, my + ny).x < cam.worldToScreen(mx, my).x;
    ctx.fillStyle = left ? (opts.wallS ?? shade(color, 0.62)) : (opts.wallE ?? shade(color, 0.45));
    ctx.fill();
    ctx.stroke();
  }
  const top = wp.map(up);
  poly(ctx, top);
  ctx.fillStyle = snowy(opts.roof ?? tint(color, 0.18));
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  return top;
}

/** Viereck auf einer Wand (t0–t1 entlang, h0–h1 Höhe in Pixeln, off nach außen). */

// Kronenfarben je Jahreszeit (Ersatz, solange das Baum-Bild lädt): [unten, oben]; Herbst je Baum eine der Farben

/** Fels: Schatten und flacher Brocken (aufrecht). */

export { fitText, hexA };
