// Replays (Paket „Replays“, PRD §16a): Aufzeichnung einer Partie als Start (Seed und Optionen von new Game, Karte, KIs oder ein
// Spielstand) plus Liste der Befehle der Spieler-Teams mit ganzzahligem Spielschritt (game.steps). Beim Abspielen rechnen Simulation
// und KI alles neu (replayplay.js); Prüfsummen (stateSum) alle BALANCE.replay.sumEvery Spielsekunden und am Ende zeigen Abweichungen.
// Die Aufzeichnung liegt im Spielzustand (game.replay), damit sie mit dem Spielstand (§16) gespeichert wird und nach „Fortsetzen“
// weiterläuft. Kein DOM. Exporte: REPLAY_FORMAT, stateValue, stateSum, startReplay, noteCommand, noteStep, canContinue, replayBody,
// replayError, checkBody.
import { BALANCE } from '../data/balance.js';
import { digest } from '../core/digest.js';
import { automationValue } from './automation.js';
import { squadsValue } from './squads.js';

/** Format der Replay-Datei; bei inkompatibler Änderung des Dateiaufbaus erhöhen (ältere Dateien werden dann abgelehnt). */
export const REPLAY_FORMAT = 1;

const RES = ['money', 'bm', 'mun', 'fuel'];

/** Zeile einer Einheit in stateValue. */
const unitRow = (u) => [u.id, u.type, u.team, u.x, u.y, u.hp, u.alive, u.fuel, u.ammo, u.order?.type, u.cargo, u.house, u.crate];

/**
 * Sichtbare Spielgrößen eines Zustands (dieselbe Auswahl wie die Prüfsummen in test/golden.test.js): Einheiten samt Passagieren,
 * Gebäude, Kassen, Lager, Punkte, Zone, Stadtzellen, Verbände (falls vorhanden), Zufallszustände; `ais` optional (Zufallszustand der KI).
 * Neue Zustände nach dem Replay-Vertrag (docs/superpowers/specs/frontline6-replay.md): nur aufnehmen, wenn sie vom Standard abweichen,
 * damit Partien ohne das neue Merkmal dieselbe Prüfsumme behalten.
 */
export function stateValue(game, ais = boundAis(game)) {
  // Passagiere (Hubschrauber, Schützenpanzer, LKW, C-130) stehen nicht in game.units (alive = false bis zum Absetzen): als Liste am
  // Ende der Zeile ihres Trägers, nur wenn er welche hat
  const units = game.units.map((u) => (u.passengers?.length ? [...unitRow(u), u.passengers.map(unitRow)] : unitRow(u)));
  const blds = game.buildings.map((b) => [b.id, b.type, b.team, b.x, b.y, b.hp, b.alive, b.built, b.store ?? null]);
  const teams = game.teams.map((t) => [RES.map((r) => t.res[r]), t.points, t.pointProgress]);
  const city = (game.city ?? []).map((c) => [c.kind, c.level, c.part, c.timer, c.flee, c.claim, c.popF, c.drafted, c.metal, c.kero]);
  const v = {
    time: game.time,
    nextId: game.nextId,
    rng: game.rng.getState(),
    // je KI der Zufallszustand; mit eigenem Zustand (ai.stateValue(), Paket AISTR) [team, Zufall, Zustand]. Leicht ohne Strategie
    // liefert null und bleibt beim bisherigen Eintrag (R3)
    ai: ais.map((a) => {
      const sv = a.stateValue?.() ?? null;
      return sv === null ? a.rng.getState() : [a.team, a.rng.getState(), sv];
    }),
    winner: game.winner,
    zone: [game.zone.owner, game.zone.contested, game.zone.counts],
    units,
    blds,
    teams,
    city,
  };
  const squads = squadsValue(game); // Verbände (Paket GRP): nur wenn es welche gibt, sonst bleibt die Prüfsumme gleich (R3)
  if (squads) v.squads = squads;
  const auto = automationValue(game);
  if (auto) v.auto = auto;
  return v;
}

// Bindung Spiel → KIs (Replay-Vertrag §5): außerhalb des Spielzustands, nicht im Spielstand. Jede KI bindet sich selbst
// (Konstruktor und restoreMemory nach dem Laden), so nehmen Aufnahme und Wiedergabe dieselben KIs in die Prüfsumme.
const BOUND = new WeakMap();

/** KI an ihr Spiel binden (nach Team sortiert, je Team höchstens eine). */
export function bindAi(game, ai) {
  const list = (BOUND.get(game) ?? []).filter((a) => a.team !== ai.team);
  list.push(ai);
  list.sort((a, b) => a.team - b.team);
  BOUND.set(game, list);
}

/** Die an `game` gebundenen KIs (leer ohne KI). */
export function boundAis(game) {
  return BOUND.get(game) ?? [];
}

/** Prüfsumme des Spielzustands samt gebundener KIs (Zufall und Strategie, Replay-Vertrag §5). */
export function stateSum(game) {
  return digest(stateValue(game));
}

/**
 * Aufzeichnung beginnen (main.js nach new Game und den KIs bzw. nach dem Laden eines Stands ohne passende Aufzeichnung).
 * version: Spielversion (js/version.js); saveFormat: SAVE_FORMAT; opts: Optionen von new Game ohne Karte (nur ohne snap);
 * map: Karte als JSON-Text, wenn sie nicht aus dem Seed entsteht (Editor-Karte), sonst null; ais: [{ team, difficulty, profile? }] (Persönlichkeit, STYLE);
 * human: Teams, deren Befehle aufgenommen werden (ohne KI); reveal: Debug-Sicht der Spieler-Teams (main.js deckt sie je Schritt auf);
 * snap: Spielstand als JSON-Text, wenn die Aufzeichnung an einem geladenen Stand beginnt (dann ohne opts und map);
 * date: Beginn der Aufnahme (ms seit 1970, von main.js; die Simulation liest keine Uhr).
 */
export function startReplay(game, { version, saveFormat, opts = null, map = null, ais = [], human = [], reveal = false, snap = null, date = 0 }) {
  game.replay = {
    format: REPLAY_FORMAT,
    version,
    saveFormat,
    date,
    dt: 1 / BALANCE.tickRate,
    every: Math.round(BALANCE.replay.sumEvery * BALANCE.tickRate), // Schritte zwischen zwei Prüfsummen
    start: { step: game.steps, time: game.time, opts: snap ? null : opts, map: snap ? null : map, ais: ais.map(({ team, difficulty, profile }) => (profile && profile !== 'default' ? { team, difficulty, profile } : { team, difficulty })), reveal: !!reveal, snap },
    human: [...human],
    cmds: [], // [Schritt, Team, Befehl]
    sums: [], // [Schritt, Prüfsumme]
  };
}

/** Befehl eines Spieler-Teams aufnehmen (game.issue, vor der Prüfung: auch abgelehnte), als tiefe Kopie. */
export function noteCommand(game, team, cmd) {
  const rep = game.replay;
  if (!rep.human.includes(team)) return;
  let copy = null;
  try {
    copy = cmd === undefined ? null : JSON.parse(JSON.stringify(cmd));
  } catch {
    copy = null; // nicht als JSON darstellbar: game.issue lehnt ihn ohnehin ab
  }
  rep.cmds.push([game.steps, team, copy]);
}

/** Nach einem Spielschritt: Prüfsumme in festem Abstand. */
export function noteStep(game) {
  const rep = game.replay;
  if ((game.steps - rep.start.step) % rep.every === 0) rep.sums.push([game.steps, stateSum(game)]);
}

/** Läuft eine geladene Aufzeichnung in dieser Version weiter? (gleiche Spielversion und gleiches Format) */
export function canContinue(game, version) {
  const rep = game.replay;
  return !!rep && rep.format === REPLAY_FORMAT && rep.version === version;
}

/**
 * Inhalt der Replay-Datei aus der laufenden Aufzeichnung: Kopf (für die Meldung beim Öffnen, auch bei anderer Version), Start,
 * Befehle, Prüfsummen und Endpunkt (Schritt, Spielzeit, Prüfsumme).
 */
export function replayBody(game) {
  const rep = game.replay;
  const ais = rep.start.ais;
  const ended = game.winner !== null;
  return {
    head: {
      format: rep.format,
      version: rep.version,
      saveFormat: rep.saveFormat,
      date: rep.date,
      duration: game.time - rep.start.time,
      startTime: rep.start.time,
      fromSave: !!rep.start.snap,
      result: ended ? { winner: game.winner, reason: game.winReason } : null,
      teams: game.teams.map((t) => ({ team: t.id, difficulty: ais.find((a) => a.team === t.id)?.difficulty ?? null, human: rep.human.includes(t.id) })),
      conquest: !!game.conquest,
      commands: rep.cmds.length,
    },
    dt: rep.dt,
    every: rep.every,
    start: rep.start,
    human: rep.human,
    cmds: rep.cmds,
    sums: rep.sums,
    end: { step: game.steps, time: game.time, sum: stateSum(game) },
  };
}

/** Kopf einer Datei prüfen: null, wenn sie in dieser Version abspielbar ist, sonst eine Meldung mit beiden Versionsnummern. */
export function replayError(head, version) {
  if (!head || typeof head !== 'object' || !Number.isInteger(head.format)) return 'Das ist keine Replay-Datei von Frontline.';
  if (head.format !== REPLAY_FORMAT) return `Replay-Format ${head.format} kennt diese Version nicht (sie liest Format ${REPLAY_FORMAT}). Aufgenommen mit Version ${head.version ?? '?'}, diese Version ist ${version}.`;
  if (head.version !== version) return `Dieses Replay wurde mit Version ${head.version} aufgenommen und spielt nur in genau dieser Version. Diese Version ist ${version}.`;
  return null;
}

/** Aufbau einer Datei prüfen (nach replayError): wirft eine Meldung bei kaputtem Inhalt. */
export function checkBody(body) {
  const bad = () => {
    throw new Error('Die Replay-Datei ist beschädigt.');
  };
  const { start, cmds, sums, end } = body ?? {};
  if (!start || typeof start !== 'object' || !Array.isArray(cmds) || !Array.isArray(sums) || !end || !Number.isInteger(end.step)) bad();
  if (!(body.dt > 0) || !Number.isInteger(start.step) || !Array.isArray(start.ais) || !Array.isArray(body.human)) bad();
  if (start.snap ? typeof start.snap !== 'string' : !start.opts || typeof start.opts !== 'object') bad();
  if (start.map !== null && start.map !== undefined && typeof start.map !== 'string') bad();
  for (const c of cmds) if (!Array.isArray(c) || !Number.isInteger(c[0]) || !Number.isInteger(c[1])) bad();
  for (const s of sums) if (!Array.isArray(s) || !Number.isInteger(s[0]) || typeof s[1] !== 'string') bad();
  return body;
}
