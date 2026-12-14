// Verbände (Paket GRP, docs/superpowers/specs/frontline6-grp.md, UX-Vertrag frontline6-ux.md §2–§5, §9): geführte Steuergruppen im
// Spielzustand (game.squads), damit Spielstand, Replay und später Automatik (AUTO) und Lagekarte (ZOOM) sie kennen. Ein Verband hat
// Platz (Ziffer), Name, Mitglieder, Sollstärke je Einheitentyp, Formation, „manuell“-Markierung und einen Status, den jeder Schritt neu
// rechnet. Änderungen nur über game.issue (Befehle squadForm … squadDisband). Kein DOM.
// Exporte: squadName, squadAt, squadOfUnit, squadMembers, cmdSquadForm, cmdSquadMembers, cmdSquadRename, cmdSquadTarget,
// cmdSquadFormation, cmdSquadRecall, cmdSquadDisband, noteSquadOrder, updateSquads, squadsValue, SQUAD_STATUS.
import { BALANCE } from '../data/balance.js';
import { UNITS } from '../data/units.js';
import { FORMATIONS } from './formation.js';
import { setIdle } from './movement.js';
import { cmdMove } from './cmd/units.js';

const S = BALANCE.squad;
const fail = (reason) => ({ ok: false, reason });

/** Anzeigenamen der Status (Oberfläche und Hilfe). */
export const SQUAD_STATUS = { ready: 'bereit', combat: 'im Gefecht', weak: 'geschwächt', refill: 'füllt auf' };

/** Befehlstypen der Verbände: markieren keine Mitglieder als „manuell“ (noteSquadOrder). */
const SQUAD_CMDS = new Set(['squadForm', 'squadMembers', 'squadRename', 'squadTarget', 'squadFormation', 'squadRecall', 'squadDisband', 'squadAuto', 'armyAuto']);

/** Standardname eines Platzes („Verband 2“). */
export const squadName = (slot) => `Verband ${slot}`;

const validSlot = (slot) => Number.isInteger(slot) && slot >= 0 && slot < S.slots;

/** Verband eines Teams auf diesem Platz oder null. */
export function squadAt(game, team, slot) {
  for (const sq of game.squads) if (sq.team === team && sq.slot === slot) return sq;
  return null;
}

/** Verband, dem die Einheit (Id) angehört, oder null. */
export function squadOfUnit(game, id) {
  for (const sq of game.squads) if (sq.ids.includes(id)) return sq;
  return null;
}

/** Lebende Mitglieder auf der Karte (ohne Eingestiegene: die stehen nicht in game.units). */
export function squadMembers(game, sq) {
  const out = [];
  for (const id of sq.ids) {
    const u = game.getEntity(id);
    if (u) out.push(u);
  }
  return out;
}

/** Zusammensetzung { Typ: Zahl } von Einheiten. */
function composition(units) {
  const c = {};
  for (const u of units) c[u.type] = (c[u.type] || 0) + 1;
  return c;
}

/** Sollstärke (Summe der Typen). */
const targetSum = (sq) => Object.values(sq.target).reduce((a, n) => a + n, 0);

/**
 * Stärke des Verbands: Summe der Lebensanteile (hp/maxHp) der Mitglieder durch die Sollstärke (1 bei Soll 0); `units` sind alle
 * Mitglieder einschließlich Eingestiegener (squadUnits).
 */
function squadStrength(sq, units) {
  const n = targetSum(sq);
  if (!n) return 1;
  let s = 0;
  for (const u of units) s += Math.max(0, u.hp) / u.maxHp;
  return s / n;
}

/** Eigene lebende Einheiten aus cmd.ids (Reihenfolge der Ids, ohne Doppel). */
const ownIds = (game, team, ids) => game.ownUnits(team, ids).map((u) => u.id);

function stopAutoTrips(game, ids) {
  for (const id of ids) {
    const u = game.getEntity(id);
    if (u?.order.auto) setIdle(u);
  }
}

/** Einheiten aus ihrem bisherigen Verband nehmen (eine Einheit gehört höchstens einem Verband an). */
function release(game, ids, keep = null) {
  const set = new Set(ids);
  for (const sq of game.squads) {
    if (sq === keep) continue;
    stopAutoTrips(game, sq.ids.filter((id) => set.has(id)));
    sq.ids = sq.ids.filter((id) => !set.has(id));
    sq.manual = sq.manual.filter((id) => !set.has(id));
  }
}

/** Platz aus dem Befehl prüfen, Verband holen. */
function slotSquad(game, team, cmd) {
  if (!validSlot(cmd.slot)) return { err: fail('Ungültiger Platz') };
  const sq = squadAt(game, team, cmd.slot);
  return sq ? { sq } : { err: fail(`Platz ${cmd.slot} führt keinen Verband`) };
}

/** Name prüfen: Text, gekürzt auf nameMax, leer = Standardname. */
function cleanName(name, slot) {
  if (name === undefined || name === null) return squadName(slot);
  if (typeof name !== 'string') return null;
  const t = name.replace(/\s+/g, ' ').trim().slice(0, S.nameMax);
  return t || squadName(slot);
}

/** { type: 'squadForm', slot, ids, name? }: Verband führen; Sollstärke = Zusammensetzung jetzt. */
export function cmdSquadForm(game, team, cmd) {
  if (!validSlot(cmd.slot)) return fail('Ungültiger Platz');
  if (squadAt(game, team, cmd.slot)) return fail(`Platz ${cmd.slot} führt schon einen Verband`);
  const name = cleanName(cmd.name, cmd.slot);
  if (name === null) return fail('Ungültiger Name');
  const units = game.ownUnits(team, cmd.ids);
  if (!units.length) return fail('Keine eigenen Einheiten gewählt');
  const ids = units.map((u) => u.id);
  release(game, ids);
  const sq = { team, slot: cmd.slot, name, ids, target: composition(units), formation: 'loose', manual: [], status: 'ready', auto: null };
  game.squads.push(sq);
  refreshStatus(game, sq);
  return { ok: true, squad: sq };
}

/** { type: 'squadMembers', slot, ids, op: 'set'|'add'|'remove' }: Mitglieder ersetzen, hinzufügen, entfernen; Soll bleibt. */
export function cmdSquadMembers(game, team, cmd) {
  const { sq, err } = slotSquad(game, team, cmd);
  if (err) return err;
  if (!['set', 'add', 'remove'].includes(cmd.op)) return fail('Unbekannte Änderung');
  const ids = ownIds(game, team, cmd.ids);
  if (!ids.length && cmd.op !== 'set') return fail('Keine eigenen Einheiten gewählt');
  if (cmd.op === 'remove') {
    const set = new Set(ids);
    if (!sq.ids.some((id) => set.has(id))) return fail('Keine Mitglieder gewählt');
    stopAutoTrips(game, sq.ids.filter((id) => set.has(id)));
    sq.ids = sq.ids.filter((id) => !set.has(id));
    sq.manual = sq.manual.filter((id) => !set.has(id));
  } else {
    if (!ids.length) return fail('Keine eigenen Einheiten gewählt');
    release(game, ids, sq);
    if (cmd.op === 'set') {
      stopAutoTrips(game, sq.ids.filter((id) => !ids.includes(id)));
      sq.ids = ids;
      sq.manual = [];
    } else {
      for (const id of ids) if (!sq.ids.includes(id)) sq.ids.push(id);
    }
  }
  refreshStatus(game, sq);
  return { ok: true, count: sq.ids.length };
}

/** { type: 'squadRename', slot, name }: umbenennen (leer = Standardname). */
export function cmdSquadRename(game, team, cmd) {
  const { sq, err } = slotSquad(game, team, cmd);
  if (err) return err;
  const name = cleanName(cmd.name ?? '', cmd.slot);
  if (name === null) return fail('Ungültiger Name');
  sq.name = name;
  return { ok: true, name };
}

/** { type: 'squadTarget', slot, target? | now: true }: Sollstärke je Einheitentyp setzen bzw. auf die Zusammensetzung jetzt. */
export function cmdSquadTarget(game, team, cmd) {
  const { sq, err } = slotSquad(game, team, cmd);
  if (err) return err;
  if (cmd.now === true) {
    sq.target = composition(squadUnits(game, sq, aboardMap(game)));
  } else {
    const t = cmd.target;
    if (!t || typeof t !== 'object' || Array.isArray(t)) return fail('Sollstärke fehlt');
    const out = {};
    for (const [type, n] of Object.entries(t)) {
      if (!Object.hasOwn(UNITS, type)) return fail('Unbekannter Einheitentyp');
      if (!Number.isInteger(n) || n < 0 || n > game.slotCap) return fail('Ungültige Zahl');
      if (n > 0) out[type] = n;
    }
    sq.target = out;
  }
  refreshStatus(game, sq);
  return { ok: true };
}

/** { type: 'squadFormation', slot, formation }: Formation des Verbands (gilt für Marschbefehle an den ganzen Verband). */
export function cmdSquadFormation(game, team, cmd) {
  const { sq, err } = slotSquad(game, team, cmd);
  if (err) return err;
  if (!FORMATIONS.includes(cmd.formation)) return fail('Unbekannte Formation');
  sq.formation = cmd.formation;
  return { ok: true };
}

/**
 * { type: 'squadRecall', slot }: „Zurückholen“ (UX §4): Mitglieder mit Einzelbefehl folgen wieder dem Verband; sie marschieren zum
 * Schwerpunkt der übrigen Mitglieder (Formation des Verbands). Ruft cmdMove direkt, nicht game.issue (Replay-Vertrag §4).
 */
export function cmdSquadRecall(game, team, cmd) {
  const { sq, err } = slotSquad(game, team, cmd);
  if (err) return err;
  if (!sq.manual.length) return fail('Keine Einheit mit Einzelbefehl');
  const manual = sq.manual;
  sq.manual = [];
  const rest = squadMembers(game, sq).filter((u) => !manual.includes(u.id));
  const back = manual.filter((id) => game.getEntity(id));
  if (rest.length && back.length) {
    const x = rest.reduce((a, u) => a + u.x, 0) / rest.length;
    const y = rest.reduce((a, u) => a + u.y, 0) / rest.length;
    cmdMove(game, team, { type: 'move', ids: back, x, y, formation: sq.formation });
  }
  return { ok: true, count: manual.length };
}

/** { type: 'squadDisband', slot }: Verband auflösen (die Oberfläche behält bei „Gruppe statt Verband“ die Gruppe). */
export function cmdSquadDisband(game, team, cmd) {
  const { sq, err } = slotSquad(game, team, cmd);
  if (err) return err;
  for (const b of game.trainers(team)) {
    for (const entry of b.queue) {
      if (entry.autoSlot !== sq.slot) continue;
      delete entry.autoSlot;
    }
  }
  stopAutoTrips(game, sq.ids);
  game.squads.splice(game.squads.indexOf(sq), 1);
  return { ok: true };
}

/**
 * Einzelbefehl (UX §5), von game.issue vor dem Ausführen eines Befehls mit `ids` gerufen (nicht für Verbandsbefehle): trifft er nur einen
 * Teil der lebenden Mitglieder eines Verbands, gelten diese als „manuell“; trifft er alle, ist es ein Befehl an den ganzen Verband und
 * die Markierung fällt weg. Vor dem Ausführen, damit verschachtelte Befehle beim Abspielen in derselben Reihenfolge markieren.
 */
export function noteSquadOrder(game, team, cmd) {
  if (!Array.isArray(cmd.ids) || SQUAD_CMDS.has(cmd.type)) return;
  let ids = null;
  for (const sq of game.squads) {
    if (sq.team !== team) continue;
    ids ??= new Set(cmd.ids);
    const alive = sq.ids.filter((id) => game.getEntity(id));
    const hit = alive.filter((id) => ids.has(id));
    if (!hit.length) continue;
    if (hit.length === alive.length) sq.manual = [];
    else sq.manual = sq.ids.filter((id) => sq.manual.includes(id) || hit.includes(id)); // Reihenfolge des Verbands
  }
}

/** Mitglieder einschließlich Eingestiegener (alive = false an Bord eines Trägers). */
function squadUnits(game, sq, aboard = null) {
  const out = [];
  for (const id of sq.ids) {
    const u = game.getEntity(id) ?? aboard?.get(id);
    if (u) out.push(u);
  }
  return out;
}

/** Eingestiegene Einheiten aller Träger nach Id (nur gebaut, wenn ein Mitglied nicht auf der Karte steht). */
export function squadAllMembers(game, sq) {
  return squadUnits(game, sq, sq.ids.every((id) => game.getEntity(id)) ? null : aboardMap(game));
}

/** Eingestiegene Einheiten nach Id. */
function aboardMap(game) {
  const m = new Map();
  for (const u of game.units) for (const p of u.passengers ?? []) m.set(p.id, p);
  return m;
}

/** Status neu rechnen (Vorrang: im Gefecht, füllt auf, geschwächt, bereit). */
function refreshStatus(game, sq, aboard = null) {
  const units = squadUnits(game, sq, aboard ?? (sq.ids.every((id) => game.getEntity(id)) ? null : aboardMap(game)));
  const now = game.time;
  if (units.some((u) => (u.alive && u.targetId && game.getEntity(u.targetId)) || now - u.lastHitTime < S.combatHold)) {
    sq.status = 'combat';
    return;
  }
  const have = composition(units);
  const missing = Object.keys(sq.target).filter((t) => (have[t] || 0) < sq.target[t]);
  if (missing.length && game.trainers(sq.team).some((b) => b.queue?.some((e) => missing.includes(e.unit)))) {
    sq.status = 'refill';
    return;
  }
  sq.status = squadStrength(sq, units) < S.weakFrac ? 'weak' : 'ready';
}

/**
 * Am Ende jedes Schritts (nach cleanup): Tote fallen aus Mitgliedern und „manuell“ (Eingestiegene bleiben), Status neu. Ein leerer
 * Verband bleibt mit Sollstärke bestehen. Ändert nur Verbände, gibt keine Befehle (Replay-Vertrag §4).
 */
export function updateSquads(game) {
  if (!game.squads.length) return;
  let aboard = null;
  for (const sq of game.squads) {
    if (!sq.ids.every((id) => game.getEntity(id))) {
      aboard ??= aboardMap(game);
      sq.ids = sq.ids.filter((id) => game.getEntity(id) || aboard.has(id));
      sq.manual = sq.manual.filter((id) => sq.ids.includes(id));
    }
    refreshStatus(game, sq, aboard);
  }
}

/**
 * Verbände für stateValue (Replay-Vertrag §3, R1–R4): nur wenn es welche gibt (sonst undefined); je Verband nach Team und Platz
 * [team, slot, name, ids, Sollstärke als sortierte [Typ, Zahl], formation, manual]. Der Status hat kein Gedächtnis und fehlt (R2).
 */
export function squadsValue(game) {
  if (!game.squads?.length) return undefined;
  return [...game.squads]
    .sort((a, b) => a.team - b.team || a.slot - b.slot)
    .map((sq) => {
      const row = [sq.team, sq.slot, sq.name, [...sq.ids], Object.entries(sq.target).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), sq.formation, [...sq.manual]];
      if (sq.auto) row.push([!!sq.auto.refill, !!sq.auto.repair, !!sq.auto.supply]);
      return row;
    });
}
