// Dachzeichen der Fahrzeuge (Paket MAT, docs/prd/art-direction.md §4): ein flaches Quadrat auf dem größten freien Dach, in das der 3D-Shader
// (render3d/units3d.js) je Team einen Form-Code malt: Blau ▲ Dreieck, Rot ◆ Raute, Grün ■ Quadrat, Gelb ● Kreis, in Teamfarbe mit dunklem
// Rand. Alle Teams teilen die Geometrie (Instancing); nur der Shader unterscheidet sie. Einstieg und Verzeichnis: ../unitpaint.js.
import { BALANCE } from '../../data/balance.js';

const MARK = BALANCE.teamMark;

/** Liegt der Punkt (x, y) im Vieleck pts (Punkte [x, y, z], nur x und y zählen)? */
function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Höhe der obersten Fläche über (x, y): Strahl von oben durch alle Körper (ohne durchscheinende), -Infinity ohne Treffer. */
function topAt(list, x, y) {
  let top = -Infinity;
  for (const so of list) {
    if (so.alpha !== undefined || so.only === 'top') continue;
    for (const f of so.faces) {
      if (f.length < 3 || !inside(f, x, y)) continue;
      // Ebene durch die ersten drei Punkte: n · (p - a) = 0 nach z aufgelöst
      const [a, b, c] = f;
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      const nz = ux * vy - uy * vx;
      if (Math.abs(nz) < 1e-6) continue; // senkrechte Fläche
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const z = a[2] - (nx * (x - a[0]) + ny * (y - a[1])) / nz;
      if (z > top) top = z;
    }
  }
  return top;
}

/**
 * Hängt ein Dachzeichen (Körper mit emblem = { x0, x1, y0, y1 }, Farbe mark) an das Modell m: an den Turm, sonst an die Wanne. Gewählt wird
 * die höchste, möglichst ebene Stelle des Dachs, auf der das Quadrat (Kanten nach BALANCE.teamMark) ganz auf dem Modell liegt; Strahlen von
 * oben an Ecken und Mitte messen die Dachhöhe. Ohne passende Stelle bleibt m unverändert. Gibt das Zeichen zurück (oder null).
 */
export function addEmblem(m, P) {
  const list = m.turret ? m.turret.S : m.S;
  const pts = list.flatMap((so) => (so.alpha === undefined ? so.faces.flat() : []));
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const bx0 = Math.min(...xs);
  const bx1 = Math.max(...xs);
  const by0 = Math.min(...ys);
  const by1 = Math.max(...ys);
  const mx = (bx0 + bx1) / 2;
  const my = (by0 + by1) / 2;
  const span = Math.min(bx1 - bx0, by1 - by0);
  let best = null;
  for (const k of [1, 0.8, 0.65]) {
    const side = Math.min(MARK.emblemMax, MARK.emblemFill * span * k);
    if (side < MARK.emblemMin) break;
    const h = side / 2;
    for (let i = 0; i <= 8; i++) {
      for (let j = 0; j <= 8; j++) {
        const cx = bx0 + h + ((bx1 - bx0 - side) * i) / 8;
        const cy = by0 + h + ((by1 - by0 - side) * j) / 8;
        const zs = [[0, 0], [-h, -h], [h, -h], [h, h], [-h, h]].map(([dx, dy]) => topAt(list, cx + dx, cy + dy));
        if (zs.some((z) => z === -Infinity)) continue;
        const zTop = Math.max(...zs);
        const spread = zTop - Math.min(...zs);
        if (spread > MARK.emblemFlat) continue;
        const score = zTop - spread * 3 - Math.hypot(cx - mx, cy - my) * 0.15 + side * 0.5;
        if (!best || score > best.score) best = { score, cx, cy, h, z: zTop };
      }
    }
    if (best) break;
  }
  if (!best) return null;
  const { cx, cy, h } = best;
  const z = best.z + MARK.emblemLift;
  const x0 = cx - h;
  const x1 = cx + h;
  const y0 = cy - h;
  const y1 = cy + h;
  const quad = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
  const so = { faces: [quad], col: P.mark, c: [cx, cy, z - 0.05], noLine: true, emblem: { x0, x1, y0, y1 } };
  list.push(so);
  return so;
}
