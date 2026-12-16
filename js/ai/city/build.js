// Ausbau der Stadt-KI (PRD §15): KI-Schritt aiCity (alle ai.interval s von ai.js). Ruft Markt, Einfuhr, Güterbahnhof, Fliegerhorst,
// Straßenanschluss und Spuren auf und weist danach über growCells (grow.js) die nächsten Zellen aus, solange Geld über der Reserve bleibt.
// Exporte: aiCity. Kein DOM, deterministisch.
import { CITY } from '../../data/city.js';
import { prune } from '../cooldown.js';
import { cityAiMemory } from './common.js';
import { importWatch, aiStation } from './station.js';
import { aiWarehouse, aiHallTrainer, aiDepot } from './warehouse.js';
import { aiEdge, linkNeeded, linkSpare, extendNet, aiConnect, aiLanes } from './roads.js';
import { aiAirport, aiHeliDepots } from './airbase.js';
import { unitSoon } from '../../game/research.js';
import { aiMarket } from './market.js';
import { growCells } from './grow.js';
import { aiFactoryUpgrade } from './factory.js';

/** KI-Schritt (alle ai.interval s von ai.js): weist die nächsten Zellen aus, solange Geld über der Reserve bleibt. mem: cityAiMemory() der KI. */
export function aiCity(game, team, difficulty, mem = cityAiMemory()) {
  const city = game.city?.[team];
  if (!city) return;
  prune(mem.wait, game.time);
  prune(mem.parkWait, game.time);
  const reserve = CITY.ai.reserve[difficulty] ?? CITY.ai.reserve.normal;
  const money = () => game.teams[team].res.money;
  importWatch(game, city, mem);
  aiMarket(game, team, reserve, mem);
  mem.turn++;
  let n = 0;
  // Einfuhr (Paket „Import“): ohne Einfuhrpunkt (Straße am Kartenrand zerstört oder überbaut) zuerst eine Straße zum Kartenrand
  if (money() >= CITY.cost.road + reserve && aiEdge(game, city)) n++;
  const main = game.mainFob(team);
  // Lager fehlt (Paket „Rathaus und Lager“): ohne Lager kommt keine Ware an und nichts lässt sich mit Baumaterial bauen; es geht vor
  if (aiDepot(game, city, main)) return;
  const fobs = game.buildings.filter((b) => b.alive && b.built && b.team === team && b.type === 'fob' && !b.main);
  let anchor = main;
  let rad = CITY.territory.main + CITY.territory.building * CITY.ai.growRing;
  if (fobs.length && (mem.turn % CITY.ai.quarterEvery === 0 || !main)) {
    anchor = fobs[Math.floor(mem.turn / CITY.ai.quarterEvery) % fobs.length];
    rad = CITY.ai.quarter;
  }
  if (!anchor) return;
  // Anschlusspflicht (Paket „Straßen“): Netz verlängern, wenn um den Anker zu wenige freie Zellen an einer Straße zum Lager liegen
  // (auch ein FOB-Viertel ohne Anschluss bekommt so seine Straße); hat ein FOB-Viertel danach noch keinen Anschluss, baut dieser Takt
  // an der Hauptstadt weiter
  const needLink = linkNeeded(game);
  let spare = null;
  if (needLink && money() >= CITY.cost.road + reserve) {
    const mf = game.mainFob(city.team);
    const canLink = !!(mf && mf.store.bm >= CITY.ai.linkBm); // sonst steigt extendNet vor linkSpare aus
    if (canLink) spare = linkSpare(game, city, anchor, rad);
    if (extendNet(game, city, anchor, rad, mem, spare)) {
      n++;
      spare = null; // Straße gebaut: Zustand geändert, linkSpare unten neu rechnen
    }
  }
  if (anchor !== main && needLink && !(spare ?? linkSpare(game, city, anchor, rad))) {
    anchor = main;
    rad = CITY.territory.main + CITY.territory.building * CITY.ai.growRing;
    if (!anchor) return;
  }
  // Fabrikhalle ausbauen (mehr Fertigungslinien), wenn danach genug Geld und Baumaterial bleiben
  if (aiFactoryUpgrade(game, city, main, reserve)) n++;
  // Fliegerhorst erst, wenn ein Mehrzweckjet erforscht ist oder gerade erforscht wird (Forschung schaltet Jets frei, RESEARCH.unitReq)
  const jetsSoon = unitSoon(game, city.team, 'f16') || unitSoon(game, city.team, 'su27');
  if (!jetsSoon) mem.airportSave = false;
  else if (aiAirport(game, city, main, reserve, Math.round((CITY.ai.jets[difficulty] ?? CITY.ai.jets.normal) * (mem.fleet ?? 1)), difficulty, mem)) n++;
  const saving = !!(mem.jetSave || mem.airportSave || mem.gunSave); // Paket „KI-Sparlogik“ / „KI-Heliports“: beim Sparen pausiert der nicht-kritische Ausbau
  if (!saving && n < CITY.ai.perStep && aiHeliDepots(game, city, main, reserve, mem)) n++;
  if (!saving && n < CITY.ai.perStep && aiStation(game, city, main, money(), reserve, difficulty, mem)) n++;
  if (!saving && n < CITY.ai.perStep && aiWarehouse(game, city, main, money(), reserve, difficulty, mem)) n++;
  if (!saving && n < CITY.ai.perStep && aiHallTrainer(game, city, main, money(), reserve, difficulty, mem)) n++;
  if (n < CITY.ai.perStep && aiConnect(game, city, mem.turn)) n++;
  // Spuren (Paket „Straßennetz der KI“): dauerhaft überlastete Straßen verbreitern; kostet nur Baumaterial, zählt nicht zu perStep
  const hot = aiLanes(game, city, main, mem);
  growCells(game, team, city, main, anchor, rad, n, reserve, mem, hot, saving, difficulty);
}
