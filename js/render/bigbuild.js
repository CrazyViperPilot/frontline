// Großbauten gemalt, nur noch für den isometrischen Rückfall ohne WebGL (seit v5.03, PRD §15; die Ansicht 3D baut sie in
// render3d/bigbuild3d.js und airbase3d.js). Den Plan je Art und Stufe (Boden und Körper in Weltkoordinaten: Kaserne, Fabrikhalle,
// Güterbahnhof, Lagerhalle, Bausteine des Fliegerhorsts) liefert bigplan.js; hier werden Körper einzeln in der Tiefenordnung gemalt
// (Quader, Zylinder, Fahnen; Teile des Fliegerhorsts über airbase.js) und der Boden über die Zeichenhilfen von citylayer.js.
// Teilarten ohne Maler zeigen einen Platzhalter. Nur Zeichnen, keine Spielregeln.
import { drawAirbaseIso } from './airbase.js';
import { showUnit, partFoot } from './bigplan.js';
import { drawBox } from './iso.js';
import { roofMat } from './materials.js';
import { shade, tint } from './sprites.js';
import { drawUnitIso } from './unitpaint.js';

/** Ausstellungsstück isometrisch (Bildschirmpunkt aus der Kamera). */
export function drawShowIso(ctx, cam, p) {
  drawUnitIso(ctx, cam, showUnit(p), cam.worldToScreen(p.x, p.y));
}

// ---- Boden (citylayer.js stellt die Zeichenhilfen: Fläche, Linie, Kreis auf dem Gelände) ----

/**
 * Boden einer gebauten Anlage über die Hilfen `g` = { begin(), rect(x0, y0, x1, y1), line(x0, y0, x1, y1), poly(pts), fill(color),
 * stroke(color, width) }: aufeinanderfolgende Teile gleicher Art, Farbe und Breite in einem Pfad (seit v5.22). detail = false lässt
 * feine Teile (fine) weg, winter = Schneefarbe für Rasen (grass).
 */
export function drawBigGround(g, plan, detail = true, winter = false) {
  const L = plan.ground;
  const kind = (p) => (p.t === 'line' ? 'l' : 'f');
  const col = (p) => (winter && (p.snow ?? p.grass) ? (p.snow ?? p.grass) : p.c); // Winter: Schnee für Rasen (grass) und Gleisbett (snow)
  for (let i = 0; i < L.length; ) {
    const p = L[i];
    let j = i;
    g.begin();
    let any = false;
    while (j < L.length && kind(L[j]) === kind(p) && col(L[j]) === col(p) && (L[j].w ?? 0) === (p.w ?? 0)) {
      const q = L[j++];
      if (q.fine && !detail) continue;
      any = true;
      if (q.t === 'rect') g.rect(q.x0, q.y0, q.x1, q.y1);
      else if (q.t === 'line') g.line(q.x0, q.y0, q.x1, q.y1);
      else if (q.t === 'poly') g.poly(q.pts);
    }
    if (any) {
      if (kind(p) === 'l') g.stroke(col(p), p.w);
      else g.fill(col(p));
    }
    i = j;
  }
}

// ---- Isometrisch ----

/** Ein Körper einer Anlage isometrisch (Transformation: Bildschirm, dpr gesetzt; Höhe: cam.pin vom Renderer). */
export function drawBigPart(ctx, cam, p, color) {
  if (p.t === 'ab') {
    drawAirbaseIso(ctx, cam, p, color); // gemalter Teil des Fliegerhorsts (seit v5.42)
    return;
  }
  if (p.t === 'box') {
    drawBox(ctx, cam, p.x0, p.y0, p.x1, p.y1, p.h, p.c, { base: p.base, roof: p.roof, noShadow: p.base > 0, mat: p.mat ?? (p.ribs ? 'metal' : undefined), roofMat: p.roofMat });
    return;
  }
  const z = cam.zoom;
  const q = cam.worldToScreen(p.x, p.y);
  if (p.t === 'flag') {
    ctx.strokeStyle = '#e4e4dc';
    ctx.lineWidth = Math.max(1, 1.6 * z);
    ctx.beginPath();
    ctx.moveTo(q.x, q.y);
    ctx.lineTo(q.x, q.y - p.h * z);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillRect(q.x, q.y - p.h * z, 16 * z, 10 * z);
    return;
  }
  if (p.t !== 'cyl') {
    // Platzhalter für Teilarten ohne Maler (neue Teilarten werden nur in 3D gebaut, render3d/bigbuild3d.js)
    const f = partFoot(p);
    drawBox(ctx, cam, f.x - f.w / 2, f.y - f.h / 2, f.x + f.w / 2, f.y + f.h / 2, p.h ?? 12, p.c ?? '#b9bab2', { base: p.base ?? 0, noShadow: (p.base ?? 0) > 0 });
    return;
  }
  // Zylinder (Schornstein, Kühlturm, Tower): unten Radius r, oben r1; Kreis in der Iso-Ansicht = Ellipse r × r/2
  const y0 = q.y - p.base * z;
  const y1 = y0 - p.h * z;
  const R0 = p.r * z;
  const R1 = p.r1 * z;
  ctx.save();
  const grad = ctx.createLinearGradient(q.x - R0, 0, q.x + R0, 0);
  grad.addColorStop(0, tint(p.c, 0.12));
  grad.addColorStop(0.45, shade(p.c, 0.1));
  grad.addColorStop(1, shade(p.c, 0.45));
  if (!p.base) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; // Schatten nach links unten
    ctx.beginPath();
    ctx.ellipse(q.x - p.h * z * 0.3, q.y + p.h * z * 0.15, R0 * 1.1, R0 * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(q.x - R1, y1);
  ctx.lineTo(q.x - R0, y0);
  ctx.ellipse(q.x, y0, R0, R0 / 2, 0, Math.PI, 0, true);
  ctx.lineTo(q.x + R1, y1);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,0.45)';
  ctx.lineWidth = Math.max(0.6, 0.9 * z);
  ctx.stroke();
  if (p.band) {
    // rot-weiße Ringe unter der Mündung (Schornstein)
    for (const f of [0.86, 0.94]) {
      const yy = y0 + (y1 - y0) * f;
      const rr = R0 + (R1 - R0) * f;
      ctx.beginPath();
      ctx.ellipse(q.x, yy, rr, rr / 2, 0, 0, Math.PI);
      ctx.lineWidth = Math.max(1.5, p.h * z * 0.04);
      ctx.strokeStyle = p.band;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.ellipse(q.x, y1, R1, R1 / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = p.r1 < p.r * 0.8 ? '#3a3734' : tint(p.c, 0.18); // Kühlturm und Schornstein: offene Mündung
  ctx.fill();
  ctx.lineWidth = Math.max(0.6, 0.9 * z);
  ctx.strokeStyle = 'rgba(40,30,20,0.45)';
  ctx.stroke();
  ctx.restore();
}
