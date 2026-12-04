// Werkstatt der Fabrikhalle (Paket „Werkstatt“, PRD §15): Bodenfahrzeuge fahren auf die Reparaturplätze in der südlichen Zellenreihe
// der eigenen Fabrikhalle (CITY.care.workshop) und werden dort schneller repariert (care.js). Die Reihe ist für das eigene Team
// befahrbar wie ein Tor (city/state.js occupyCell). Befehl `workshop`: freie Plätze verteilen, dann ein genauer Marschbefehl je
// Fahrzeug; wer keinen Platz bekommt, wartet vor der Werkstatt. Kein DOM, deterministisch.
import { CITY } from '../data/city.js';
import { KINDS } from '../data/citykinds.js';
import { sizeOf, baySpot, bayAt } from './city/cells.js';
import { cmdMove } from './cmd/units.js';

const fail = (reason) => ({ ok: false, reason });

/** Fahrzeug, das in die Werkstatt darf: Boden, keine Infanterie. */
export const workshopUnit = (u) => u.alive && !u.def.air && u.def.armor !== 'inf' && !u.house;

/** Fertige Fabrikhalle der Stadt (Ziel-Entity, Stufe ≥ 1): hat eine Werkstatt. */
export function isWorkshop(game, e) {
  if (!e?.alive || e.type !== 'city' || e.cityCell == null) return false;
  const c = game.city?.[e.team];
  return !!c && KINDS[c.kind[e.cityCell] - 1] === CITY.care.workshop.kind && c.level[e.cityCell] > 0;
}

/** Belegte Plätze der Werkstatt e: Fahrzeug steht darauf oder ist mit Auftrag dorthin unterwegs. skip = Einheiten, die nicht zählen. */
function takenBays(game, e, skip) {
  const c = game.city[e.team];
  const taken = new Set();
  for (const u of game.units) {
    if (!workshopUnit(u) || u.team !== e.team || skip.has(u.id)) continue;
    if (u.order?.type === 'move' && u.order.bay?.id === e.id) taken.add(u.order.bay.k);
    else {
      const k = bayAt(c, e, u.x, u.y);
      if (k >= 0) taken.add(k);
    }
  }
  return taken;
}

/**
 * { type: 'workshop', ids, buildingId }: eigene Bodenfahrzeuge fahren auf freie Reparaturplätze der eigenen Fabrikhalle
 * (nächstes Fahrzeug zuerst, je Fahrzeug der nächste freie Platz). Ohne freien Platz halten sie vor der Werkstatt.
 * Liefert { ok, bays } (Anzahl der vergebenen Plätze).
 */
export function cmdWorkshop(game, team, cmd) {
  const e = game.getEntity(cmd.buildingId);
  if (!isWorkshop(game, e) || e.team !== team) return fail('Keine eigene Fabrikhalle');
  const units = game.ownUnits(team, cmd.ids).filter(workshopUnit);
  if (!units.length) return fail('Nur Bodenfahrzeuge fahren in die Werkstatt');
  const WS = CITY.care.workshop;
  const skip = new Set(units.map((u) => u.id));
  const taken = takenBays(game, e, skip);
  const c = game.city[team];
  const d2 = (u, p) => (u.x - p.x) ** 2 + (u.y - p.y) ** 2;
  const front = { x: e.x, y: e.y + (sizeOf(WS.kind) * c.cell) / 2 + c.cell / 2 }; // vor der Werkstatt
  const order = units.slice().sort((a, b) => d2(a, front) - d2(b, front) || a.id - b.id);
  const wait = [];
  let bays = 0;
  for (const u of order) {
    const here = bayAt(c, e, u.x, u.y);
    let k = here >= 0 && !taken.has(here) ? here : -1; // steht schon auf einem freien Platz: bleibt
    if (k < 0) {
      let best = Infinity;
      for (let j = 0; j < WS.n; j++) {
        if (taken.has(j)) continue;
        const d = d2(u, baySpot(e, j));
        if (d < best) {
          best = d;
          k = j;
        }
      }
    }
    if (k < 0) {
      wait.push(u);
      continue;
    }
    taken.add(k);
    const p = baySpot(e, k);
    if (cmdMove(game, team, { type: 'move', ids: [u.id], x: p.x, y: p.y }).ok && u.order.type === 'move') u.order.bay = { id: e.id, k };
    bays++;
  }
  if (wait.length) cmdMove(game, team, { type: 'move', ids: wait.map((u) => u.id), x: front.x, y: front.y });
  return { ok: true, bays };
}

/** Anzahl freier Reparaturplätze der Werkstatt e (für die KI: nur hinschicken, wenn ein Platz frei ist). */
export function freeBays(game, e) {
  return isWorkshop(game, e) ? CITY.care.workshop.n - takenBays(game, e, new Set()).size : 0;
}

/** Steht u auf einem Reparaturplatz der Werkstatt e oder ist dorthin unterwegs? */
export function atWorkshop(game, e, u) {
  return (u.order?.type === 'move' && u.order.bay?.id === e.id) || (isWorkshop(game, e) && bayAt(game.city[e.team], e, u.x, u.y) >= 0);
}
