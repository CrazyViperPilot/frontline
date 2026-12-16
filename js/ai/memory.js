// KI-Gedächtnis: Register aller Felder der KI-Instanz, Fabriken für die Vorgaben und Migrationen beim Laden (Paket P4).
// Konstruktor und restoreMemory in ai.js nutzen nur dieses Register; jeder Team-Aufruf erzeugt eigene Behälter.
// Kein DOM, kein Zugriff auf die Klasse AI (Importregel: memory.js und die Fachmodule bilden keinen Zyklus).
import { BALANCE } from '../data/balance.js';
import { CITY } from '../data/city.js';
import { STRAT_DIFFS, STRAT_EVERY, STRAT_START } from '../data/ai.js';
import { makeRng } from '../core/rng.js';
import { cityAiMemory } from './cityai.js';
import { pickStyle, stratMemory } from './strategy.js';

/** Felder der Stadt-Buchhaltung cityMem (Fabrik cityAiMemory in city/common.js), für Prüfung und Doku. */
export const CITY_MEMORY = [
  { name: 'turn', make: () => 0 },
  { name: 'raidTimer', make: () => 0 },
  { name: 'importBad', make: () => 0 },
  { name: 'importAt', make: () => null },
  { name: 'steelWant', make: () => null },
  { name: 'laneHot', make: () => ({}) },
  { name: 'parkKeep', make: () => ({}) },
  { name: 'wait', make: () => ({}) },
  { name: 'parkWait', make: () => ({}) },
  { name: 'linkWait', make: () => ({}) },
  { name: 'laneWait', make: () => ({}) },
  { name: 'exploreAt', make: () => null },
  { name: 'airportSave', make: () => false },
  { name: 'airportSaveSince', make: () => null },
  { name: 'jetSave', make: () => false },
  { name: 'gunSave', make: () => false },
  { name: 'growFail', make: () => 0 },
  { name: 'digCells', make: () => [] },
  { name: 'raidRoadCount', make: () => 0 },
  // nur bei Strategie in think() gesetzt; fehlt in cityAiMemory() und restoreMemory() (heute effektiv undefined, gelesen mit ?? 1)
  { name: 'fleet', make: () => undefined, lazy: true },
];

/** Felder der Strategie (Fabrik stratMemory in strategy.js), für Prüfung und Doku. */
export const STRAT_MEMORY = [
  { name: 'goal', make: () => STRAT_START },
  { name: 'target', make: () => null },
  { name: 'since', make: () => 0 },
  { name: 'next', make: () => 0 },
  { name: 'prio', make: () => null },
  { name: 'alarm', make: () => false },
  { name: 'fobWaveAt', make: () => null },
];

/** Schwierigkeitsstufe wie im Konstruktor: unbekannte Namen werden zu 'normal'. */
const normDiff = (d) => (BALANCE.difficulty[d] ? d : 'normal');

/** Kontext der Fabriken: Spiel, Team, Anzahl Teams, Stufe, Stufenwerte, Strategie ja/nein, vorgegebene Persönlichkeit. */
function context(game, team, difficulty, profile) {
  const diff = normDiff(difficulty);
  return {
    game,
    team,
    n: game?.teams?.length ?? 1,
    difficulty: diff,
    cfg: BALANCE.difficulty[diff],
    strategy: STRAT_DIFFS.includes(diff),
    profile,
  };
}

/** Vorgabe nur für fehlende Werte (undefined) setzen; vorhandene Werte bleiben unangetastet. */
function setDefault(ai, ctx, e) {
  if (ai[e.name] === undefined) ai[e.name] = e.make(ctx);
}

/** Vorgabe null nur setzen, wenn das Feld fehlt (undefined); vorhandenes null bleibt null. */
function setNullIfUndefined(ai, ctx, e) {
  if (ai[e.name] === undefined) ai[e.name] = null;
}

/** Vorgabe 0 nur setzen, wenn das Feld fehlt (undefined). */
function setZeroIfUndefined(ai, ctx, e) {
  if (ai[e.name] === undefined) ai[e.name] = 0;
}

/**
 * Register aller Felder einer KI in der Reihenfolge des Konstruktors. Je Eintrag:
 * name: Feldname (flach, unverändert im Spielstand), make(ctx): Vorgabe-Fabrik (neue Objekte/Arrays je Team),
 * restore: Funktion für restoreMemory (fehlt bei Bindungs- und Bedarfsfeldern), lazy: entsteht heute erst bei Bedarf.
 * Die drei Bindungsfelder game/team/difficulty/cfg/rng werden nie beim Laden überschrieben.
 */
export const AI_MEMORY = [
  { name: 'game', make: (c) => c.game },
  { name: 'team', make: (c) => c.team },
  { name: 'difficulty', make: (c) => c.difficulty },
  { name: 'cfg', make: (c) => c.cfg },
  { name: 'rng', make: (c) => makeRng(c.game.seed + c.team) },
  { name: 'timer', make: (c) => c.cfg.think * (1 + c.team / c.n), restore: setDefault },
  { name: 'cityTimer', make: (c) => (CITY.ai.interval[c.difficulty] * c.team) / c.n, restore: setDefault },
  { name: 'budget', make: () => 0, restore: setDefault },
  { name: 'corridor', make: () => null, restore: setDefault },
  { name: 'badSites', make: () => [], restore: setDefault },
  { name: 'fobGoal', make: () => new Map(), restore: setDefault },
  { name: 'rallyAt', make: () => new Map(), restore: setDefault },
  { name: 'roles', make: () => new Map(), restore: setDefault },
  { name: 'routes', make: () => new Map(), restore: setDefault },
  { name: 'engTarget', make: () => new Map(), restore: setDefault },
  { name: 'supplyAt', make: () => new Map(), restore: setDefault },
  { name: 'memo', make: () => ({}), restore: (ai) => { if (ai.memo instanceof Map || !ai.memo) ai.memo = {}; } },
  { name: 'airMemo', make: () => ({}), restore: (ai) => { if (!ai.airMemo) ai.airMemo = {}; } },
  { name: 'hadZoneFob', make: () => false, restore: setDefault },
  { name: 'saveForScout', make: () => false, restore: setDefault },
  { name: 'saveForFob', make: () => false, restore: setDefault },
  { name: 'saveForResearch', make: () => false, restore: setDefault },
  { name: 'saveForJet', make: () => false, restore: setDefault },
  { name: 'jetSaveSince', make: () => null, restore: setNullIfUndefined },
  { name: 'saveForGunship', make: () => false, restore: setDefault },
  { name: 'gunSaveSince', make: () => null, restore: setNullIfUndefined },
  { name: 'scoutHome', make: () => false, restore: setDefault },
  { name: 'scoutHurt', make: () => false, restore: setDefault },
  { name: 'droneHurt', make: () => false, restore: setDefault },
  { name: 'scoutPatrolIdx', make: () => 0, restore: setZeroIfUndefined },
  { name: 'scoutPatrolSince', make: () => 0, restore: setZeroIfUndefined },
  { name: 'dronePatrolIdx', make: () => 0, restore: setZeroIfUndefined },
  { name: 'dronePatrolSince', make: () => 0, restore: setZeroIfUndefined },
  { name: 'seenFobs', make: () => new Map(), restore: setDefault },
  {
    name: 'seadTargets',
    make: () => new Map(),
    restore: (ai) => { if (!(ai.seadTargets instanceof Map)) ai.seadTargets = new Map(); },
  },
  { name: 'fallbackUntil', make: () => 0, restore: setDefault },
  { name: 'raid', make: () => null, restore: setDefault },
  { name: 'flankSign', make: () => 0, restore: setZeroIfUndefined },
  {
    name: 'hpRetreat',
    make: () => new Set(),
    restore: (ai) => { if (!(ai.hpRetreat instanceof Set)) ai.hpRetreat = new Set(Array.isArray(ai.hpRetreat) ? ai.hpRetreat : []); },
  },
  {
    name: 'transports',
    make: () => new Map(),
    restore: (ai) => { if (!(ai.transports instanceof Map)) ai.transports = new Map(); },
  },
  {
    name: 'boardSince',
    make: () => new Map(),
    restore: (ai) => { if (!(ai.boardSince instanceof Map)) ai.boardSince = new Map(); },
  },
  {
    name: 'cargoSince',
    make: () => new Map(),
    restore: (ai) => { if (!(ai.cargoSince instanceof Map)) ai.cargoSince = new Map(); },
  },
  { name: 'lastWave', make: () => 0, restore: setDefault },
  { name: 'lastCqWave', make: () => 0, restore: setZeroIfUndefined },
  { name: 'zoneBan', make: () => 0, restore: setDefault },
  {
    name: 'cityMem',
    make: () => cityAiMemory(),
    restore: (ai) => {
      ai.cityMem = { ...cityAiMemory(), ...ai.cityMem };
      for (const k of ['importNext', 'defendAt', 'parkFail', 'linkFail', 'laneFail']) delete ai.cityMem[k];
      if (ai.cityMem.importAt === undefined) ai.cityMem.importAt = null;
      if (!Array.isArray(ai.cityMem.digCells)) ai.cityMem.digCells = [];
    },
  },
  { name: 'profile', make: (c) => pickStyle(c.game, c.strategy, c.profile), restore: (ai) => { if (!ai.profile) ai.profile = 'default'; } },
  {
    name: 'strat',
    make: (c) => stratMemory(STRAT_START, (STRAT_EVERY * c.team) / c.n),
    restore: (ai) => {
      if (!ai.strat) ai.strat = stratMemory(STRAT_START, ai.game?.time ?? 0);
      if (ai.strat.alarm === undefined) ai.strat.alarm = false;
      if (ai.strat.fobWaveAt === undefined) ai.strat.fobWaveAt = null;
    },
  },
  // Nur bei Bedarf entstehende Felder (stehen heute in keinem von beiden: Konstruktor und restoreMemory; Code liest mit ??):
  { name: 'crewSent', make: () => new Map(), lazy: true },
  { name: 'reconIdx', make: () => 0, lazy: true },
  { name: 'droneHome', make: () => false, lazy: true },
];

/**
 * Frisches Gedächtnis einer neuen KI in Registerreihenfolge. Vorgaben sind Fabrikfunktionen, damit jedes Team eigene
 * Objekte, Arrays, Maps und Sets erhält. Bedarfsfelder (lazy) werden wie bisher nicht angelegt.
 */
export function freshMemory(game, team, difficulty = 'normal', profile = null) {
  const ctx = context(game, team, difficulty, profile);
  const out = {};
  for (const e of AI_MEMORY) if (!e.lazy) out[e.name] = e.make(ctx);
  return out;
}

/**
 * Ergänzt nach dem Laden eines älteren Standes fehlende Felder und führt die bisherigen Migrationen aus (cityMem-Defaults
 * und alte Sperrfelder, memo Map → Objekt, hpRetreat Array → Set, strat/profile). Bindungsfelder und Bedarfsfelder
 * bleiben unangetastet. Die Reihenfolge der Felder ist die des Konstruktors.
 */
export function migrateMemory(ai) {
  const ctx = context(ai.game, ai.team, ai.difficulty, ai.profile);
  for (const e of AI_MEMORY) if (e.restore) e.restore(ai, ctx, e);
}
