// Testhilfen für test/ki-ablauf.test.js (Paket „Schutz“): zeichnen den Ablauf der KI auf, ohne Spiel oder KI zu verändern.
// Die Hüllen sitzen auf AI.prototype und Game.prototype.issue, nie auf Instanzen: Spielstände speichern alle eigenen Felder einer KI
// (core/snapshot.js), eine Funktion dort würde den Stand ändern. node --test startet je Testdatei einen eigenen Prozess; die Hüllen
// wirken nur dort. Ohne laufende Aufzeichnung (rec.log === null) rufen sie nur das Original.
import { createHash } from 'node:crypto';
import { AI } from '../js/ai/ai.js';
import { Game } from '../js/game/game.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { stateValue } from '../js/game/replay.js';

/**
 * Fachmethoden von AI.think in der heutigen Reihenfolge (nach Stadt-KI, Lagebild und Strategie). `army` steht für
 * `this[game.mode.aiArmy](s)`: Klassisch `army`, Eroberung `conquestArmy`. Diese Liste ist die Referenz: ändert ein Umbau (P5) die
 * Reihenfolge, ist das eine Verhaltensänderung und muss hier bewusst nachgezogen werden.
 */
export const PHASES = [
  'manageTransports', 'defend', 'retreat', 'fallBack', 'useAbilities', 'expand', 'updateSead', 'scout', 'replaceCommander', 'research',
  'gunships', 'gunshipOps', 'jets', 'recon', 'produce', 'paratroops', 'artillery', 'artilleryFire', 'shellEnemyRoads', 'buildDefense',
  'buildWall', 'fortify', 'crewTowers', 'buildDrill', 'manageDrills', 'drone', 'kamikaze', 'sappers', 'minesweep', 'minelay',
  'rebuildBridges', 'bridgeLayers', 'repairRoads', 'excavators', 'manageEngineers', 'manageTrucks', 'rally', 'ungarrisonSmart',
  'garrisonZone', 'stormHouses', 'fortifyHouses', 'army', 'heliAssault', 'focusFire', 'clearEnemyProps', 'sniperMicro', 'digIn',
  'takeCover', 'engineerFieldworks', 'guardCommander', 'collectCrates',
];

/** Kopf jedes Denkschritts vor den Fachmethoden: Stadt (Überfall/Abwehr, Stadt-Takt-Prüfung), Lagebild, Strategie. */
export const HEAD = ['stadtwehr', 'stadt', 'lagebild', 'strategie'];

// ---- Prüfsummen ---------------------------------------------------------------------------------------------------------

/** Wie digest in golden.test.js: SHA-1 über eine kanonische Form (Objektschlüssel sortiert), 12 Hex-Zeichen. */
export function digest(value) {
  const h = createHash('sha1');
  const walk = (v) => {
    if (v === null || v === undefined) return h.update('n;');
    if (typeof v === 'number') return h.update(`#${Object.is(v, -0) ? 0 : v};`);
    if (typeof v === 'string') return h.update(`s${v.length}:${v};`);
    if (typeof v === 'boolean') return h.update(v ? 't;' : 'f;');
    if (ArrayBuffer.isView(v)) return h.update(`b${v.byteLength}:`).update(Buffer.from(v.buffer, v.byteOffset, v.byteLength));
    if (Array.isArray(v)) {
      h.update(`[${v.length}`);
      for (const x of v) walk(x);
      return h.update(']');
    }
    h.update('{');
    for (const k of Object.keys(v).sort()) {
      h.update(`k${k.length}:${k}`);
      walk(v[k]);
    }
    h.update('}');
  };
  walk(value);
  return h.digest('hex').slice(0, 12);
}

const isEntity = (v) => typeof v.id === 'number' && ('alive' in v || 'def' in v);

/**
 * Darstellungsfreie Form eines Werts für Gedächtnis und Befehle: Objektschlüssel sortiert (digest), Map und Set als Liste in
 * Einfügereihenfolge (die Reihenfolge kann Verhalten tragen), Entitäten als Kennung, Funktionen, undefined und leere Behälter weg.
 * So scheitert ein Umbau (P4 Gedächtnis-Register) nicht an Map statt Tabelle, jede geänderte Zahl fällt aber auf.
 */
export function norm(v, depth = 0, seen = new Set()) {
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
  if (ArrayBuffer.isView(v)) return Array.from(v);
  if (depth > 0 && isEntity(v)) return `#${v.id}`;
  if (seen.has(v)) return '@zyklus';
  seen.add(v);
  let out;
  if (v instanceof Map) out = [...v].map(([k, x]) => [norm(k, depth + 1, seen), norm(x, depth + 1, seen)]);
  else if (v instanceof Set) out = [...v].map((x) => norm(x, depth + 1, seen));
  else if (Array.isArray(v)) out = v.map((x) => norm(x, depth + 1, seen) ?? null);
  else {
    out = {};
    for (const k of Object.keys(v)) {
      const x = norm(v[k], depth + 1, seen);
      if (x === undefined || (typeof x === 'object' && x !== null && Object.keys(x).length === 0)) continue;
      out[k] = x;
    }
  }
  seen.delete(v);
  return out;
}

/** Felder einer KI, die kein Gedächtnis sind: Spiel, Stufenwerte (aus js/data), Zufallsgenerator (eigene Spalte). */
const NOT_MEMORY = new Set(['game', 'cfg', 'rng']);

/** Gedächtnis einer KI (alle eigenen Felder außer NOT_MEMORY) in darstellungsfreier Form. */
export function memoryOf(ai) {
  const m = {};
  for (const k of Object.keys(ai)) if (!NOT_MEMORY.has(k)) m[k] = ai[k];
  return norm(m);
}

export const memoryDigest = (ai) => digest(memoryOf(ai));

/** Prüfsumme wie stateSum (replay.js), aber mit dem schnellen digest dieser Datei; nimmt die gebundenen KIs des Spiels. */
export const stateDigest = (game, ais) => digest(stateValue(game, ais));

// ---- Zufallsverbrauch ---------------------------------------------------------------------------------------------------

// mulberry32 (core/rng.js) addiert je Zug 0x6d2b79f5; die Zahl der Züge ist der Zustandsunterschied mal dem Inversen mod 2^32.
const M = 2n ** 32n;
const INV = (() => {
  let [a, b, x0, x1] = [0x6d2b79f5n, M, 1n, 0n];
  while (b) {
    const q = a / b;
    [a, b] = [b, a - q * b];
    [x0, x1] = [x1, x0 - q * x1];
  }
  return ((x0 % M) + M) % M;
})();

/** Züge eines Generators von Zustand `from` nach `to`. */
export const draws = (from, to) => Number(((BigInt(to >>> 0) - BigInt(from >>> 0) + M) % M * INV) % M);

// ---- Aufzeichner --------------------------------------------------------------------------------------------------------

/**
 * Laufende Aufzeichnung. `log.cmds`: [schritt, team, phase, tiefe, befehl, ergebnis] je game.issue (tiefe > 0: verschachtelt);
 * `log.thinks`: je Denkschritt [schritt, team, stadtLief, cityTimerVorher, cityTimerNachher, kiZüge, spielZüge, ziel, prio,
 * Züge je Phase, Zustand KI-Zufall, Zustand Spiel-Zufall, Gedächtnis-Digest nach dem Schritt];
 * `log.orders`: Phasenfolge je Denkschritt (Text), `log.step`: Schrittzähler der Schleife (run setzt ihn).
 */
export const rec = { log: null };

export function newLog(step = 0) {
  return { step, cmds: [], thinks: [], orders: [], frame: null, depth: 0, mem: true };
}

let installed = false;

/** Legt die Hüllen einmal an (idempotent). */
export function install() {
  if (installed) return;
  installed = true;
  const P = AI.prototype;

  const think = P.think;
  P.think = function () {
    const log = rec.log;
    if (!log) return think.call(this);
    const outer = log.frame;
    const f = { ai: this, phase: 'stadtwehr', method: null, order: ['stadtwehr'], rng: [] };
    log.frame = f;
    const r0 = this.rng.getState();
    const g0 = this.game.rng.getState();
    const t0 = this.cityTimer;
    const turn0 = this.cityMem.turn;
    try {
      think.call(this);
    } finally {
      log.frame = outer;
    }
    const st = this.strat;
    log.orders.push(f.order.join(' '));
    log.thinks.push([
      log.step, this.team, this.cityMem.turn - turn0, t0, this.cityTimer, draws(r0, this.rng.getState()), draws(g0, this.game.rng.getState()),
      st?.goal ?? null, st?.prio ? norm(st.prio) : null, f.rng.join(' '), this.rng.getState(), this.game.rng.getState(),
      log.mem ? memoryDigest(this) : null,
    ]);
  };

  // Erster prio()-Aufruf direkt in think: die Prüfung des Stadt-Takts; davor liefen aiRaid und aiDefend, danach ggf. aiCity.
  const prio = P.prio;
  P.prio = function (k) {
    const f = rec.log?.frame;
    if (f && f.ai === this && f.phase === 'stadtwehr' && !f.method) {
      f.phase = 'stadt';
      f.order.push('stadt');
    }
    return prio.call(this, k);
  };

  // Zufallszüge einer Phase: KI-Generator als Zahl, Spiel-Generator mit „g“ (z. B. „strategie:6 minelay:g1“)
  const counted = (f, label, self, fn) => {
    const r0 = self.rng.getState();
    const g0 = self.game.rng.getState();
    try {
      return fn();
    } finally {
      const r = draws(r0, self.rng.getState());
      const g = draws(g0, self.game.rng.getState());
      if (r) f.rng.push(`${label}:${r}`);
      if (g) f.rng.push(`${label}:g${g}`);
    }
  };
  const mark = (name, label) => {
    const orig = P[name];
    P[name] = function (...a) {
      const f = rec.log?.frame;
      if (!(f && f.ai === this && !f.method && (f.phase === 'stadt' || f.phase === 'lagebild'))) return orig.apply(this, a);
      f.phase = label;
      f.order.push(label);
      return counted(f, label, this, () => orig.apply(this, a));
    };
  };
  mark('snapshot', 'lagebild');
  mark('strategize', 'strategie');

  for (const name of [...PHASES.filter((n) => n !== 'army'), 'army', 'conquestArmy']) {
    const orig = P[name];
    if (typeof orig !== 'function') throw new Error(`AI.prototype.${name} fehlt: Liste PHASES nachziehen`);
    const label = name === 'conquestArmy' ? 'army' : name;
    P[name] = function (...a) {
      const f = rec.log?.frame;
      if (!f || f.ai !== this || f.method) return orig.apply(this, a);
      f.method = label;
      f.phase = label;
      f.order.push(label);
      try {
        return counted(f, label, this, () => orig.apply(this, a));
      } finally {
        f.method = null;
      }
    };
  }

  const issue = Game.prototype.issue;
  Game.prototype.issue = function (team, cmd) {
    const log = rec.log;
    if (!log) return issue.call(this, team, cmd);
    const f = log.frame;
    const phase = f ? (f.ai.team === team ? f.phase : `${f.phase}@${f.ai.team}`) : 'aussen';
    const c = digest(norm(cmd));
    const depth = log.depth++;
    let r;
    try {
      r = issue.call(this, team, cmd);
    } finally {
      log.depth--;
    }
    log.cmds.push([log.step, team, phase, depth, cmd?.type ?? null, c, r?.ok ?? null, r?.ok ? digest(norm(r)) : (r?.reason ?? r?.error ?? null)]);
    return r;
  };
}

// ---- Partien ------------------------------------------------------------------------------------------------------------

export const DT = 0.05;

/** Browser-Reihenfolge (main.js, replayplay.js): jede KI, dann game.update. `log.step` zählt die Schritte. */
export function run(game, ais, steps, log = rec.log) {
  for (let i = 0; i < steps; i++) {
    if (log) log.step++;
    for (const a of ais) a.update(DT);
    game.update(DT);
  }
}

/** Spielstand über JSON (wie die Datei im Browser) und zurück; liefert { game, ai } (ai immer als Liste). */
export function roundtrip(game, ais) {
  const back = restoreGame(JSON.parse(JSON.stringify(snapshotGame(game, ais))));
  return { game: back.game, ais: Array.isArray(back.ai) ? back.ai : [back.ai] };
}

/** Kurzfassung einer Aufzeichnung für Vergleiche und Referenzen. */
export function summary(log) {
  return {
    cmds: log.cmds.length,
    ok: log.cmds.filter((c) => c[6]).length,
    thinks: log.thinks.length,
    city: log.thinks.filter((t) => t[2]).length,
    rng: log.thinks.reduce((n, t) => n + t[5], 0),
    cmdSum: digest(log.cmds),
    thinkSum: digest(log.thinks),
  };
}

/** Erste Abweichung zweier Listen (für lesbare Fehlermeldungen), sonst null. */
export function firstDiff(a, b) {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if (digest(a[i] ?? null) !== digest(b[i] ?? null)) return { i, a: a[i], b: b[i] };
  return null;
}

// ---- Gemeinsame Fälle der beiden Testdateien (ki-ablauf, ki-ablauf-spur) ------------------------------------------------

/** Schritte für `s` Sekunden. */
export const STEPS = (s) => Math.round(s / DT);
/** Alle Startmenü-Schalter wie im Menü (BALANCE.menuDefaults), außer Eroberung und Gegnerzahl (je Fall). */
export const ALL = { weather: 'random', research: true, river: true, buildRules: true };

/** Neue Partie mit Aufzeichnung: Klassisch (2 Teams) oder Eroberung (so viele Teams wie Stufen), jede Stufe eine KI. */
export function start({ seed, cq = false, diffs }) {
  const game = new Game({ seed, ...ALL, ...(cq ? { conquest: true, players: diffs.length } : {}) });
  rec.log = newLog();
  const ais = diffs.map((d, team) => new AI(game, team, d));
  return { game, ais, log: rec.log };
}

/**
 * Macht aus dem Gedächtnis einer laufenden KI das eines älteren Stands, wie restoreMemory (ai.js) ihn kennt: Sperren als Map, ohne
 * airMemo, Sparuhren, Flanke, Patrouillen, SEAD, Transporte, Strategie und Profil; Rückzugsliste als Array; cityMem in alter Form.
 */
export function ageMemory(ai) {
  ai.memo = new Map(Object.entries(ai.memo));
  ai.hpRetreat = [...ai.hpRetreat];
  for (const k of ['airMemo', 'jetSaveSince', 'gunSaveSince', 'lastCqWave', 'flankSign', 'scoutPatrolIdx', 'scoutPatrolSince', 'dronePatrolIdx',
    'dronePatrolSince', 'seadTargets', 'transports', 'boardSince', 'cargoSince', 'strat', 'profile']) delete ai[k];
  const m = ai.cityMem;
  for (const k of ['wait', 'parkWait', 'linkWait', 'laneWait', 'laneHot', 'steelWant', 'digCells']) delete m[k];
  Object.assign(m, { importNext: 100, defendAt: 7, parkFail: { 3: 5 }, linkFail: {}, laneFail: {}, importAt: undefined });
}

/** Form des Gedächtnisses: Feldnamen mit Art (Map, Set, Array, Tabelle oder einfacher Wert), auch in cityMem und strat. */
export function shape(ai) {
  const kind = (v) => (v instanceof Map ? 'Map' : v instanceof Set ? 'Set' : Array.isArray(v) ? 'Array' : v && typeof v === 'object' ? 'Tabelle' : 'Wert');
  const of = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, kind(o[k])]));
  const own = of(ai);
  for (const k of ['game', 'cfg', 'rng']) delete own[k];
  return { own: Object.keys(own), cityMem: of(ai.cityMem), strat: Object.keys(ai.strat ?? {}).sort() };
}

/** Partie bis `warm` s, Gedächtnis gealtert, gespeichert (JSON); `shapes`: Form des Gedächtnisses vor dem Altern. */
export function oldSave(sc, warm) {
  const { game, ais } = start(sc);
  run(game, ais, STEPS(warm));
  rec.log = null;
  const shapes = ais.map(shape);
  for (const ai of ais) ageMemory(ai);
  return { json: JSON.stringify(snapshotGame(game, ais)), shapes };
}

/** Spielstand aus JSON-Text laden; liefert { game, ais }. */
export const roundtripJson = (json) => {
  const back = restoreGame(JSON.parse(json));
  return { game: back.game, ais: back.ai };
};
