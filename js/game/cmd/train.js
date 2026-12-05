// Befehle der Ausbildung (aus game.js ausgelagert): Einheit in die Warteschlange stellen (bezahlt wird beim Start, trainqueue.js)
// und den letzten Auftrag zurücknehmen (war er schon bezahlt: Geld, Lager und Stahl zurück). Handler: cmdX(game, team, cmd). Kein DOM.
import { BALANCE } from '../../data/balance.js';
import { UNITS } from '../../data/units.js';
import { KIND_NAME } from '../../data/citykinds.js';
import { payMetal } from '../city/state.js';
import { trainerKind } from '../city/query.js';
import { isRunning, startQueue, startBlock } from '../trainqueue.js';
import { hasCommander } from '../commander.js';
import { trainCheck } from '../aircraft.js';
import { heliTrainCheck } from '../helipad.js';
import { unitBlock } from '../research.js';

const ONE_COMMANDER = 'Nur ein Kommandeur je Team';
const fail = (reason) => ({ ok: false, reason });
/** Ablehnungstexte für { now: true } je fehlendem Grund aus startBlock. */
const WHY_TEXT = {
  Geld: (game) => game.missingMoney(),
  Stahl: () => 'Zu wenig Stahl (Stadt: Stahlwerk mit Eiseneinfuhr oder Markt)',
  Einwohner: () => 'Zu wenig freie Einwohner (Stadt: Wohnen ausbauen)',
  Einheitenlimit: () => 'Einheitenlimit erreicht',
};

/** { type: 'train', buildingId, unit, now? }: Kaserne, Fabrikhalle, Heliport und Stellplatz der Stadt; Einheiten kosten Geld, Fahrzeuge Stahl, alle Einwohner. */
export function cmdTrain(game, team, cmd) {
  const b = game.getEntity(cmd.buildingId);
  if (!b || b.kind !== 'building' || b.team !== team) return fail('Kein eigenes Gebäude gewählt');
  if (!b.built) return fail('Gebäude ist noch im Bau');
  if (!UNITS[cmd.unit] || !b.produces?.includes(cmd.unit)) { // Stadtgebäude ohne Ausbildung haben kein produces
    const k = trainerKind(cmd.unit);
    return fail(k ? `${UNITS[cmd.unit]?.name ?? 'Einheit'}: nur in der ${KIND_NAME[k]} der Stadt` : 'Dieses Gebäude bildet das nicht aus');
  }
  const locked = unitBlock(game, team, cmd.unit); // Forschung schaltet die Einheit erst frei (RESEARCH.unitReq)
  if (locked) return fail(locked);
  const jetNo = trainCheck(game, b, cmd.unit) ?? (UNITS[cmd.unit].air && !UNITS[cmd.unit].jet ? heliTrainCheck(game, b) : null); // Stellplatz bzw. Heliport: ein Luftfahrzeug je Platz
  if (jetNo) return fail(jetNo);
  if (b.queue.length >= BALANCE.queueMax) return fail('Warteschlange ist voll');
  if (UNITS[cmd.unit].hero && hasCommander(game, team)) return fail(ONE_COMMANDER);
  // now: true (KI): nur einreihen, was jetzt startet (freier Platz, Geld, Stahl, Einwohner, Limit), sonst ablehnen wie früher.
  // Ein wartender KI-Auftrag würde später jedes eingehende Geld abziehen und die Sparlogik der KI (Stadt, Forschung) umgehen.
  if (cmd.now) {
    if (b.queue.length >= (b.trainSlots ?? BALANCE.trainSlots)) return fail('Alle Ausbildungsplätze belegt');
    const why = startBlock(game, b, cmd.unit)[0];
    if (why) return fail(WHY_TEXT[why](game));
  }
  // Geld, Stahl, Einwohner und Einheitenlimit zahlt erst der Start (trainqueue.js); ist ein Platz frei, startet der Eintrag sofort
  b.queue.push({ unit: cmd.unit, payerId: b.id, wait: true });
  b.queueTimes.push(0);
  startQueue(game, b, b.trainSlots ?? BALANCE.trainSlots);
  return { ok: true };
}

export function cmdCancelTrain(game, team, cmd) {
  const b = game.getEntity(cmd.buildingId);
  if (!b || b.kind !== 'building' || b.team !== team) return fail('Kein eigenes Gebäude gewählt');
  if (b.queue.length === 0) return fail('Nichts in der Warteschlange');
  const entry = b.queue.pop();
  b.queueTimes.pop();
  if (!isRunning(entry)) return { ok: true }; // wartender Eintrag: noch nichts bezahlt
  const cost = UNITS[entry.unit].cost;
  game.refund(team, cost, 1, 'train');
  game.refundStock(team, entry.payerId, cost, 1, b.x, b.y);
  payMetal(game, team, entry.unit, -1); // Stahl zurück ins Stadtlager
  return { ok: true };
}
