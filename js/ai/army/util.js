// KI-Gegner: gemeinsame Konstanten und Hilfsfunktionen der Armee-Module (js/ai/army/). Kein DOM.

import { BALANCE } from '../../data/balance.js';
import { ZONE_FOB_SHARE } from '../../data/ai.js';

export const DEF_RANGE = BALANCE.fob.buildRadius; // Bauradius = Verteidigungsradius einer FOB
export const ZONE_FOB_R = BALANCE.zone.r * ZONE_FOB_SHARE; // Zonen-FOB: Mittelpunkt höchstens so weit von der Zonenmitte

export const TWO_PI = Math.PI * 2;

export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function unitVec(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: 1, y: 0 };
  return { x: dx / len, y: dy / len };
}

/**
 * Schwerpunkt der größten Kampfgruppe (Paket „KI-Eroberung bündeln“): sucht die Einheit mit den meisten
 * Nachbarn im Umkreis `r` (bei Gleichstand näher an `near`, sonst kleinere ID) und liefert { x, y, count }
 * als Mittelpunkt dieser Gruppe (oder null bei leerer Liste).
 */
export function mainCluster(units, r, near = null) {
  if (!units?.length) return null;
  let best = null;
  let bestCount = -1;
  let bestNear = Infinity;
  for (const u of units) {
    let n = 0;
    for (const v of units) if (dist(u.x, u.y, v.x, v.y) <= r) n++;
    const dn = near ? dist(u.x, u.y, near.x, near.y) : 0;
    if (n > bestCount || (n === bestCount && (dn < bestNear || (dn === bestNear && best && u.id < best.id)))) {
      bestCount = n;
      bestNear = dn;
      best = u;
    }
  }
  let x = 0;
  let y = 0;
  let count = 0;
  for (const v of units) {
    if (dist(best.x, best.y, v.x, v.y) <= r) {
      x += v.x;
      y += v.y;
      count++;
    }
  }
  return { x: x / count, y: y / count, count };
}
