// KI-Gedächtnis (Paket P4): Register in js/ai/memory.js deckt alle Felder der KI, Fabriken trennen die Teams und
// restoreMemory ergänzt fehlende Felder mit denselben Vorgaben wie der Konstruktor bzw. den bisherigen Migrationen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { AI_MEMORY, CITY_MEMORY, STRAT_MEMORY, freshMemory, migrateMemory } from '../js/ai/memory.js';
import { cityAiMemory } from '../js/ai/cityai.js';
import { stratMemory } from '../js/ai/strategy.js';
import { STRAT_START } from '../js/data/ai.js';

const DT = 0.05;

test('Register: alle Felder der KI nach einigen Denkschritten stehen im Register, auch cityMem und strat', () => {
  const names = AI_MEMORY.map((e) => e.name);
  assert.equal(new Set(names).size, names.length, 'keine doppelten Feldnamen');
  // Register und vorhandene Fabriken der Stadt-/Strategie-Buchhaltung stimmen überein (inkl. Bedarfsfeld fleet)
  assert.deepEqual(Object.keys(cityAiMemory()), CITY_MEMORY.filter((e) => !e.lazy).map((e) => e.name));
  assert.deepEqual(Object.keys(stratMemory()), STRAT_MEMORY.map((e) => e.name));
  const known = new Set(names);
  const cityKnown = new Set(CITY_MEMORY.map((e) => e.name));
  const stratKnown = new Set(STRAT_MEMORY.map((e) => e.name));

  const game = new Game({ seed: 3 });
  const ais = [new AI(game, 0, 'normal'), new AI(game, 1, 'hard')];
  // Ein paar Denkschritte: normale Stufe denkt alle 2 s, harte alle 1 s
  for (let i = 0; i < Math.round(12 / DT); i++) {
    for (const ai of ais) ai.update(DT);
    game.update(DT);
  }
  for (const ai of ais) {
    for (const k of Object.keys(ai)) assert.ok(known.has(k), `KI-Feld ${k} fehlt im Register`);
    for (const k of Object.keys(ai.cityMem)) assert.ok(cityKnown.has(k), `cityMem-Feld ${k} fehlt im Register`);
    for (const k of Object.keys(ai.strat)) assert.ok(stratKnown.has(k), `strat-Feld ${k} fehlt im Register`);
  }
});

test('Register: Vorgaben sind Fabriken, zwei Teams teilen kein Objekt und keine Map/Set/Array', () => {
  const game = new Game({ seed: 5 });
  const ais = [new AI(game, 0, 'normal', 'default'), new AI(game, 1, 'normal', 'default')];
  // Absichtlich gemeinsam sind nur das Spiel und die festen Stufenwerte aus js/data (BALANCE.difficulty)
  const shared = new Set(['game', 'cfg']);
  for (const e of AI_MEMORY) {
    if (shared.has(e.name)) continue;
    const [a, b] = [ais[0][e.name], ais[1][e.name]];
    if (a && typeof a === 'object') assert.notEqual(a, b, `${e.name}: von beiden Teams geteilt`);
  }
  // Innen in cityMem und strat ebenfalls eigene Behälter je Team
  for (const e of CITY_MEMORY) {
    const [a, b] = [ais[0].cityMem[e.name], ais[1].cityMem[e.name]];
    if (a && typeof a === 'object') assert.notEqual(a, b, `cityMem.${e.name}: geteilt`);
  }
  const f0 = freshMemory(game, 0, 'normal', 'default');
  const f1 = freshMemory(game, 1, 'normal', 'default');
  assert.deepEqual(Object.keys(f0), AI_MEMORY.filter((e) => !e.lazy).map((e) => e.name), 'Reihenfolge wie im Register');
  for (const e of AI_MEMORY) {
    if (e.lazy || e.name === 'game' || e.name === 'cfg') continue;
    const [a, b] = [f0[e.name], f1[e.name]];
    if (a && typeof a === 'object') assert.notEqual(a, b, `freshMemory ${e.name}: geteilt`);
  }
});

test('restoreMemory: fehlende Felder bekommen die Vorgabe des Registers, Bindungs- und Bedarfsfelder bleiben unangetastet', () => {
  const game = new Game({ seed: 1 });
  const ai = new AI(game, 0, 'normal', 'default');
  const ctx = () => ({
    game, team: ai.team, n: game.teams.length, difficulty: ai.difficulty, cfg: ai.cfg,
    strategy: true, profile: ai.profile,
  });
  for (const e of AI_MEMORY) {
    if (!e.restore) continue;
    delete ai[e.name];
    ai.restoreMemory();
    assert.notEqual(ai[e.name], undefined, `${e.name}: Vorgabe ergänzt`);
    if (e.name === 'profile') assert.equal(ai.profile, 'default');
    else if (e.name === 'strat') assert.deepEqual(ai.strat, stratMemory(STRAT_START, game.time));
    else if (e.name === 'cityMem') assert.deepEqual(ai.cityMem, cityAiMemory());
    else assert.deepEqual(ai[e.name], e.make(ctx()), `${e.name}: Vorgabe wie Fabrik`);
  }
  // Bindungsfelder werden nicht überschrieben, Bedarfsfelder bleiben wie heute unangelegt
  const fresh = new AI(game, 0, 'normal', 'default');
  delete fresh.team;
  delete fresh.crewSent;
  fresh.restoreMemory();
  assert.equal(fresh.team, undefined, 'Bindungsfeld team nicht überschrieben');
  assert.equal(fresh.crewSent, undefined, 'Bedarfsfeld crewSent nicht angelegt');
});

test('restoreMemory: alte Formen werden migriert (memo Map, hpRetreat Array, altes cityMem, fehlende Strategie)', () => {
  const game = new Game({ seed: 1 });
  const ai = new AI(game, 1, 'normal');
  ai.memo = new Map([['wall', 30]]);
  ai.hpRetreat = [7, 9];
  ai.seadTargets = {};
  delete ai.strat;
  delete ai.profile;
  ai.cityMem = { turn: 3, importAt: undefined, digCells: 'alt', importNext: 99, parkFail: { 1: 2 } };
  migrateMemory(ai);
  assert.deepEqual(ai.memo, {}, 'memo: Map wird Tabelle');
  assert.deepEqual([...ai.hpRetreat], [7, 9], 'hpRetreat: Array wird Set');
  assert.ok(ai.seadTargets instanceof Map && ai.seadTargets.size === 0);
  assert.equal(ai.strat.goal, STRAT_START);
  assert.equal(ai.strat.next, game.time, 'Strategie bewertet sofort neu');
  assert.equal(ai.strat.alarm, false);
  assert.equal(ai.strat.fobWaveAt, null);
  assert.equal(ai.profile, 'default');
  assert.equal(ai.cityMem.turn, 3);
  assert.equal(ai.cityMem.importAt, null);
  assert.deepEqual(ai.cityMem.digCells, []);
  assert.equal('importNext' in ai.cityMem, false);
  assert.equal('parkFail' in ai.cityMem, false);
  for (const k of ['wait', 'parkWait', 'linkWait', 'laneWait', 'laneHot', 'steelWant']) assert.ok(k in ai.cityMem, `${k} ergänzt`);
});
