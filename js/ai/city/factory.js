// Ausbau der Fabrikhalle durch die Stadt-KI (Paket „Ausbildung: Warteschlange“): mehr Fertigungslinien (CITY.factoryLines) per Befehl
// cityUpgrade, sobald danach CITY.ai.factoryReserve Geld und CITY.ai.upgradeBuffer.bm Baumaterial im Lager der Hauptstadt bleiben.
// Je Takt höchstens ein Ausbau. Exporte: aiFactoryUpgrade. Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { KINDS } from '../../data/citykinds.js';

/** Eine eigene Fabrikhalle der niedrigsten Stufe ausbauen, wenn genug übrig bleibt; true, wenn ausgebaut. */
export function aiFactoryUpgrade(game, c, main, reserve) {
  if (!main) return false;
  const money = game.teams[c.team].res.money;
  let best = null;
  for (const e of c.ents.values()) {
    if (!e.alive || KINDS[c.kind[e.cityCell] - 1] !== 'factory') continue;
    const lv = c.level[e.cityCell];
    if (CITY.factoryUpgrade[lv + 1] && (!best || lv < best.lv)) best = { e, lv };
  }
  const cost = best && CITY.factoryUpgrade[best.lv + 1];
  if (!cost) return false;
  if (money < cost.money + Math.max(reserve, CITY.ai.factoryReserve)) return false;
  if (main.store.bm < cost.bm + CITY.ai.upgradeBuffer.bm) return false;
  return game.issue(c.team, { type: 'cityUpgrade', buildingId: best.e.id }).ok;
}
