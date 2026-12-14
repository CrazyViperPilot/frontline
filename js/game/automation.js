// Routineautomatik (Paket AUTO): Schalter für Verbände und Armee, deterministische Aufträge ohne game.issue.
import { BALANCE } from '../data/balance.js';
import { CITY } from '../data/city.js';
import { UNITS } from '../data/units.js';
import { cmdMove } from './cmd/units.js';
import { cmdTrain } from './cmd/train.js';
import { cmdResearch, RESEARCH_KEYS, researchBlock, trainType, unitBlock } from './research.js';
import { RESEARCH } from '../data/research.js';
import { cargoSum, cmdLoad, presetOf } from './logistics.js';
import { atWorkshop, cmdWorkshop, freeBays, isWorkshop, workshopUnit } from './workshop.js';
import { squadAt, squadAllMembers } from './squads.js';
import { cityLevel } from './city/query.js';
import { setIdle } from './movement.js';

const A = BALANCE.auto;
const cadence = () => Math.max(1, Math.round(A.every * BALANCE.tickRate));
export const SQUAD_AUTO = { refill: 'Auffüllen', repair: 'Reparatur', supply: 'Nachschub' };
export const ARMY_AUTO = { airAlert: 'Luftbereitschaft neuer Jets', research: 'Forschung weiterführen', city: 'Stadtprioritäten' };

const fail = (reason) => ({ ok: false, reason });
const active = (sq, key) => sq.auto?.[key] === true;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const orderable = (u) => u.order.type === 'idle' && !u.house && !u.fireTarget;
const trucksOf = (units) => units.filter((u) => u.type === 'truck');
const factoriesOf = (g, team) => [...(g.city[team]?.ents.values() ?? [])].filter((e) => isWorkshop(g, e));
const recoveryOf = (g, team) => g.units.filter((u) => u.alive && u.team === team && !u.house && u.type === 'recovery');

export function armyAutoOn(game, team, key) {
  return game.teams[team]?.auto?.[key] ?? (key === 'airAlert');
}

export function armyAutoBlock(game, team, key) {
  if (key === 'research') {
    if (!game.research) return 'Forschung ist in dieser Partie ausgeschaltet';
    if (!cityLevel(game, team, 'uni')) return 'Benötigt eine Universität in der Stadt';
    if (game.teams[team].tech.done.length === RESEARCH_KEYS.length) return 'Alle Forschungen abgeschlossen';
  }
  if (key === 'city' && !game.depotOf(team)) return 'Benötigt ein Hauptlager';
  return '';
}

function eligibleUnits(game, sq) {
  return sq.ids.map((id) => game.getEntity(id)).filter((u) => u?.alive && !sq.manual.includes(u.id));
}

/** Alte und erforschte Nachfolgetypen zählen für dasselbe Soll. */
function refillCounts(game, sq) {
  const canonical = (type) => trainType(game, sq.team, type);
  const target = new Map();
  const have = new Map();
  for (const [type, want] of Object.entries(sq.target)) {
    const unit = canonical(type);
    target.set(unit, (target.get(unit) ?? 0) + want);
  }
  for (const member of squadAllMembers(game, sq)) {
    const unit = canonical(member.type);
    have.set(unit, (have.get(unit) ?? 0) + 1);
  }
  return { target, have, canonical };
}

function refillOptions(game, sq, trainers) {
  const { target, have, canonical } = refillCounts(game, sq);
  for (const b of trainers) {
    for (const e of b.queue) {
      if (e.autoSlot !== sq.slot) continue;
      const unit = canonical(e.unit);
      have.set(unit, (have.get(unit) ?? 0) + 1);
    }
  }
  const options = [];
  for (const [unit, want] of target) {
    if ((have.get(unit) ?? 0) >= want) continue;
    const places = trainers.filter((b) => b.produces?.includes(unit));
    options.push({ unit, places, block: unitBlock(game, sq.team, unit) });
  }
  return options;
}

export function squadAutoBlock(game, sq, key) {
  const units = eligibleUnits(game, sq);
  if (key === 'refill') {
    const trainers = game.trainers(sq.team).filter((b) => b.built && b.produces?.length);
    if (!trainers.length) return 'Kein eigenes Ausbildungsgebäude';
    const options = refillOptions(game, sq, trainers);
    if (options.length && !options.some((o) => !o.block && o.places.length)) {
      return options.find((o) => o.block)?.block ?? 'Kein Ausbildungsplatz für die fehlenden Typen';
    }
  }
  if (key === 'repair') {
    if (!units.some(workshopUnit) && !Object.keys(sq.target).some((type) => !UNITS[type].air && UNITS[type].armor !== 'inf')) return 'Keine Bodenfahrzeuge im Verband';
    if (!factoriesOf(game, sq.team).length && !recoveryOf(game, sq.team).length) return 'Keine Werkstatt und kein Bergepanzer';
  }
  if (key === 'supply' && !trucksOf(units).length) return 'Kein LKW unter Verbandsführung';
  return '';
}

function stopTrips(game, team, squads, key = null) {
  for (const sq of squads) {
    for (const id of sq.ids) {
      const u = game.getEntity(id);
      if (u?.team === team && u.order.auto && (!key || key === u.order.auto)) setIdle(u);
    }
  }
}

/** { type: 'squadAuto', key, on, slot? }: ohne slot als Massenschalter für alle geführten Verbände. */
export function cmdSquadAuto(game, team, { key, on, slot }) {
  if (typeof key !== 'string' || !Object.hasOwn(SQUAD_AUTO, key) || typeof on !== 'boolean') return fail('Unbekannter Verbandsschalter');
  const squads = slot === undefined ? game.squads.filter((sq) => sq.team === team) : [squadAt(game, team, slot)].filter(Boolean);
  if (!squads.length) return fail('Kein geführter Verband');
  if (slot !== undefined && on) {
    const why = squadAutoBlock(game, squads[0], key);
    if (why) return fail(why);
  }
  for (const sq of squads) {
    if (on) (sq.auto ??= {})[key] = true;
    else if (sq.auto) {
      delete sq.auto[key];
      if (!Object.keys(sq.auto).length) sq.auto = null;
    }
  }
  if (!on) stopTrips(game, team, squads, key);
  return { ok: true };
}

/** { type: 'armyAuto', key, on }: Pausenschalter oder armeeweite Routine. */
export function cmdArmyAuto(game, team, { key, on }) {
  if (typeof key !== 'string' || typeof on !== 'boolean' || (key !== 'paused' && !Object.hasOwn(ARMY_AUTO, key))) return fail('Unbekannter Armeeschalter');
  if (on) {
    const why = armyAutoBlock(game, team, key);
    if (why) return fail(why);
  }
  const t = game.teams[team];
  if (on !== (key === 'airAlert')) (t.auto ??= {})[key] = on;
  else if (t.auto) {
    delete t.auto[key];
    if (!Object.keys(t.auto).length) delete t.auto;
  }
  if (key === 'paused' && on) stopTrips(game, team, game.squads.filter((sq) => sq.team === team));
  return { ok: true };
}

function refill(game, sq) {
  for (const o of refillOptions(game, sq, game.trainers(sq.team))) {
    if (o.block) continue;
    for (const b of o.places) {
      if (!cmdTrain(game, sq.team, { buildingId: b.id, unit: o.unit, now: true }).ok) continue;
      b.queue.at(-1).autoSlot = sq.slot;
      return;
    }
  }
}

/** Zuteilung nach der Ausbildung. Der Nachwuchs ohne Bedarf bleibt eine reguläre Einheit. */
export function autoGraduate(game, unit, entry) {
  const sq = squadAt(game, unit.team, entry.autoSlot);
  if (!sq) return;
  const { target, have, canonical } = refillCounts(game, sq);
  const type = canonical(unit.type);
  if ((have.get(type) ?? 0) < (target.get(type) ?? 0)) sq.ids.push(unit.id);
}

/** Nachwuchs sammelt sich bei den geführten Mitgliedern; Flugzeuge und Hubschrauber bleiben auf ihren Plätzen. */
export function autoRally(game, unit, entry) {
  const sq = squadAt(game, unit.team, entry.autoSlot);
  if (!sq?.ids.includes(unit.id) || !active(sq, 'refill') || armyAutoOn(game, unit.team, 'paused')) return;
  const rest = eligibleUnits(game, sq).filter((u) => u !== unit && !u.def.air && !u.house);
  if (!rest.length) return;
  const x = rest.reduce((sum, u) => sum + u.x, 0) / rest.length;
  const y = rest.reduce((sum, u) => sum + u.y, 0) / rest.length;
  if (!game.mode.locked(game, unit.team, x, y)) {
    cmdMove(game, unit.team, { type: 'move', ids: [unit.id], x, y });
    if (unit.order.type === 'move') unit.order.auto = 'refill';
  }
}

function autoMove(game, unit, target, key) {
  if (game.mode.locked(game, unit.team, target.x, target.y)) return false;
  const r = cmdMove(game, unit.team, { type: 'move', ids: [unit.id], x: target.x, y: target.y });
  if (!r.ok || unit.order.type !== 'move') return false;
  unit.order.auto = key;
  return true;
}

function repair(game, sq, units) {
  if (sq.status === 'combat') return;
  const shops = factoriesOf(game, sq.team);
  const recovery = recoveryOf(game, sq.team);
  for (const u of units) {
    if (!workshopUnit(u) || !orderable(u) || u.hp >= u.maxHp * A.repairBelow || u.fuel <= 0) continue;
    if (shops.some((e) => atWorkshop(game, e, u))) continue;
    const near = recovery.filter((r) => r !== u && orderable(r)).sort((a, b) => distance(u, a) - distance(u, b) || a.id - b.id)[0];
    if (near && distance(u, near) <= UNITS.recovery.repairRange) continue;
    if (near && distance(u, near) <= UNITS.recovery.pickupRange && game.payerFor(sq.team, near.x, near.y, { bm: Number.EPSILON })) {
      if (autoMove(game, u, near, 'repair')) continue;
    }
    if ((CITY.metalCost[u.type] ?? 0) > 0 && game.city[sq.team].metal <= 0) continue;
    const shop = shops.find((e) => freeBays(game, e) > 0 && !game.mode.locked(game, sq.team, e.x, e.y));
    if (shop && cmdWorkshop(game, sq.team, { buildingId: shop.id, ids: [u.id] }).ok && u.order.bay) u.order.auto = 'repair';
  }
}

function supplyNeeds(u) {
  if (u.def.air || u.type === 'truck' || u.house) return [];
  const need = [];
  if (u.ammo < u.def.ammoMax * A.supplyBelow) need.push('mun');
  if (u.fuel < u.def.fuelMax * A.supplyBelow) need.push('fuel');
  return need;
}

function supply(game, sq, units) {
  const trucks = trucksOf(units);
  if (trucks.some((u) => u.order.auto === 'supply')) return;
  const idleTrucks = trucks.filter((u) => orderable(u) && u.fuel > 0);
  if (!idleTrucks.length) return;
  const targets = units.map((u) => ({ u, needs: supplyNeeds(u) })).filter(({ needs }) => needs.length);
  const kinds = [...new Set(targets.flatMap(({ needs }) => needs))];
  if (!kinds.length) return;
  for (const { u, needs } of targets) {
    const loaded = idleTrucks.filter((truck) => needs.some((key) => truck.cargo[key] > 0));
    if (loaded.some((truck) => distance(truck, u) <= BALANCE.logistics.truckSupplyRange)) continue;
    if (loaded.some((truck) => autoMove(game, truck, u, 'supply'))) return;
  }
  const unserved = kinds.filter((key) => !idleTrucks.some((truck) => truck.cargo[key] > 0));
  const truck = idleTrucks.find((u) => cargoSum(u.cargo) < u.def.cargoCap);
  if (!truck || !unserved.length) return;
  const sources = [...game.buildings, game.depotOf(sq.team)].filter((b) =>
    b?.alive && b.built && b.team === sq.team && (b.type === 'fob' || b.depot) &&
    unserved.some((key) => b.store?.[key] > 0) && !game.mode.locked(game, sq.team, b.x, b.y));
  sources.sort((a, b) => distance(truck, a) - distance(truck, b) || a.id - b.id);
  if (!sources.length) return;
  const preset = presetOf(unserved.filter((key) => sources[0].store[key] > 0));
  if (cmdLoad(game, sq.team, { ids: [truck.id], fobId: sources[0].id, preset }).ok) truck.order.auto = 'supply';
}

function research(game, team) {
  const tech = team.tech;
  const main = game.mainFob(team.id);
  if (!tech || tech.cur || tech.queue.length || !main?.built || !cityLevel(game, team.id, 'uni')) return;
  const lane = RESEARCH.items[tech.done.at(-1)]?.lane;
  const keys = lane ? [...RESEARCH_KEYS.filter((key) => RESEARCH.items[key].lane === lane), ...RESEARCH_KEYS.filter((key) => RESEARCH.items[key].lane !== lane)] : RESEARCH_KEYS;
  for (const key of keys) {
    if (researchBlock(game, team.id, key)) continue;
    if (cmdResearch(game, team.id, { buildingId: main.id, key }).ok) return;
  }
}

export function updateAutomation(game) {
  // Der vorhandene Schrittzähler bestimmt den Takt, ohne zusätzliche Timer im Spielstand.
  if (game.steps % cadence()) return;
  for (const sq of game.squads) {
    if (!sq.auto || game.teams[sq.team].out || armyAutoOn(game, sq.team, 'paused')) continue;
    if (active(sq, 'refill')) refill(game, sq);
    if (!active(sq, 'repair') && !active(sq, 'supply')) continue;
    const units = eligibleUnits(game, sq);
    if (active(sq, 'repair')) repair(game, sq, units);
    if (active(sq, 'supply')) supply(game, sq, units);
  }
  for (const team of game.teams) {
    if (!team.out && team.auto?.research && !team.auto.paused) research(game, team);
  }
}

/** Nur Abweichungen für die Prüfsumme, in Team-, Einheiten- und Ausbildungsreihenfolge. */
export function automationValue(game) {
  const teams = game.teams.flatMap((team) => team.auto
    ? [[team.id, !!team.auto.paused, team.auto.airAlert !== false, !!team.auto.research, !!team.auto.city]] : []);
  const orders = game.units.flatMap((u) => u.order?.auto ? [[u.id, u.order.auto, u.order.x, u.order.y, u.order.targetId, u.preset]] : []);
  const training = game.squads?.length ? game.teams.flatMap((team) => game.trainers(team.id).flatMap((b) =>
    b.queue.flatMap((e, i) => e.autoSlot === undefined ? [] : [[b.id, i, e.autoSlot, e.unit, !!e.wait, b.queueTimes[i]]]))) : [];
  const jets = game.units.flatMap((u) => u.jet && (u.jet.autoDefault || game.teams[u.team]?.auto?.paused)
    ? [[u.id, u.jet.alert !== false, u.jet.qra?.phase ?? null, u.jet.qra?.target ?? null, u.jet.qra?.at ?? null, u.jet.qraNext ?? null]] : []);
  const researchState = game.teams.flatMap((team) => team.auto?.research && team.tech
    ? [[team.id, [...team.tech.done], team.tech.cur?.key ?? null, team.tech.cur?.t ?? null, [...team.tech.queue]]] : []);
  if (!teams.length && !orders.length && !training.length && !jets.length && !game.squads?.some((sq) => sq.auto)) return undefined;
  return [game.steps % cadence(), teams, orders, training, jets, researchState];
}
