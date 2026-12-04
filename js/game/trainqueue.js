// Warteschlange der Ausbildung (Paket „Ausbildung: Warteschlange“): Ein Eintrag wartet (wait: true, noch nicht bezahlt) oder läuft
// (bezahlt). Bezahlt werden Geld, Stahl, Einwohner und Einheitenlimit erst beim Start; fehlt etwas, bleibt der Eintrag stehen, und
// startBlock nennt die Gründe fürs Infofeld. Einträge ohne wait (ältere Spielstände) gelten als laufend. Kein DOM.
import { UNITS } from '../data/units.js';
import { CITY } from '../data/city.js';
import { payMetal } from './city/state.js';
import { freePop, crewOf } from './city/query.js';

/** Läuft der Eintrag (bezahlt)? Wartende zählen weder Einwohner noch Einheitenlimit. */
export const isRunning = (entry) => !entry.wait;

/** Was fehlt, damit `unit` im Gebäude b starten kann: Liste aus 'Geld', 'Stahl', 'Einwohner', 'Einheitenlimit'; leer = startbar. */
export function startBlock(game, b, unit) {
  const ut = UNITS[unit];
  const out = [];
  if (!game.canAfford(b.team, ut.cost)) out.push('Geld');
  const c = game.city?.[b.team];
  if (c && c.metal < (CITY.metalCost[unit] ?? 0)) out.push('Stahl');
  if (freePop(game, b.team) < crewOf(unit)) out.push('Einwohner');
  if (game.slotsUsed(b.team) + (ut.slots ?? 1) > game.slotCap) out.push('Einheitenlimit');
  return out;
}

/** Wartenden Eintrag b.queue[i] starten: bezahlen und wait löschen. false, wenn etwas fehlt (dann bleibt er stehen). */
export function tryStart(game, b, i) {
  const entry = b.queue[i];
  if (isRunning(entry)) return true;
  if (startBlock(game, b, entry.unit).length) return false;
  payMetal(game, b.team, entry.unit);
  game.pay(b.team, UNITS[entry.unit].cost, 'train');
  delete entry.wait;
  return true;
}

/**
 * Freie Ausbildungsplätze von vorn belegen: die ersten `slots` Einträge der Reihe nach starten; ein wartender Eintrag, der nicht
 * starten kann, hält alle dahinter auf (kein Überholen).
 */
export function startQueue(game, b, slots) {
  const n = Math.min(slots, b.queue.length);
  for (let i = 0; i < n; i++) if (!tryStart(game, b, i)) return;
}
