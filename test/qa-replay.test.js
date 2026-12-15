// Abnahme Replay (Plan frontline6immersion, Paket QA, Vertrag docs/superpowers/specs/frontline6-replay.md §6): Eine Aufnahme über alle
// neuen Zustände (Strategieziel und Persönlichkeit der KI Normal, Verband mit Automatik-Schaltern und Massenschalter, eingestiegene
// Passagiere) läuft prüfsummengleich ab. Je Zustand ein gezielter Abweichungstest: den Zustand in der Datei oder beim Abspielen kurz vor
// einer Prüfsumme verfälschen, das Abspielen muss die Abweichung melden. Dazu der Fehlerhalt (ERR): ein Lauf, in dem ein Schritt mitten
// in der Simulation abbricht und danach weiterläuft, spielt nicht gleich ab (darum sperrt main.js den Replay-Export nach einem Fehler).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { STYLE_KEYS } from '../js/data/ai.js';
import { STRAT_GOAL_KEYS } from '../js/ai/strategy.js';
import { SAVE_FORMAT } from '../js/game/savegame.js';
import { startReplay, replayBody, stateValue } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { once } from './util.js';

const DT = 1 / BALANCE.tickRate;
const EVERY = Math.round(BALANCE.replay.sumEvery * BALANCE.tickRate); // Schritte zwischen zwei Prüfsummen
const SECONDS = 2 * BALANCE.replay.sumEvery + 5; // zwei Prüfsummen und das Ende

const mine = (g, type, skip = 0) => g.units.filter((u) => u.team === 0 && u.type === type)[skip];

/** Aufnahme wie main.js (Spieler Blau, KI Normal Rot). `fault(game)` wird je Schritt gefragt, ob dieser Schritt mitten abbricht. */
function record(fault = () => false) {
  const opts = { seed: 3 };
  const game = new Game(opts);
  const ais = [new AI(game, 1, 'normal')];
  startReplay(game, { version: 'qa', saveFormat: SAVE_FORMAT, opts, ais: ais.map((a) => ({ team: a.team, difficulty: a.difficulty, profile: a.profile })), human: [0] });
  const n = Math.round(SECONDS / DT);
  for (let i = 0; i < n; i++) {
    const s = game.steps;
    if (s === 10) {
      // Verband aus Panzer und LKW mit Automatik-Schaltern, Massenschalter Stadt
      const ids = [mine(game, 'tank').id, mine(game, 'truck').id];
      assert.ok(game.issue(0, { type: 'squadForm', slot: 1, ids }).ok);
      assert.ok(game.issue(0, { type: 'squadAuto', key: 'supply', on: true, slot: 1 }).ok);
      assert.ok(game.issue(0, { type: 'armyAuto', key: 'city', on: true }).ok);
    }
    if (s === 20) assert.ok(game.issue(0, { type: 'board', ids: [mine(game, 'rifleman').id, mine(game, 'rifleman', 1).id], heliId: mine(game, 'ifv').id }).ok);
    for (const a of ais) a.update(DT);
    if (fault(game)) {
      // Simulationsfehler mitten im Schritt: alles vor dem Modus läuft, der Rest des Schritts fehlt (Debug „Weiterlaufen“ danach)
      Object.defineProperty(game, 'mode', { configurable: true, get() { throw new Error('QA: Fehler im Schritt'); } });
      assert.throws(() => game.update(DT), /QA: Fehler im Schritt/);
      delete game.mode;
    } else game.update(DT);
  }
  return { game, ais, body: JSON.parse(JSON.stringify(replayBody(game))) };
}

const clean = once(() => record());

/** Abspielen; `tamper(pb)` einmal, wenn der Schritt `at` erreicht ist (vor dem Schritt, der die Prüfsumme rechnet). */
function playBack(body, at = -1, tamper = null) {
  const pb = createPlayback(body);
  while (!pb.done) {
    if (pb.game.steps === at) tamper(pb);
    pb.step();
  }
  return pb;
}

test('QA Replay: Aufnahme mit Strategie, Persönlichkeit, Verband, Automatik und Passagieren spielt prüfsummengleich ab [langsam]', () => {
  const { game, ais, body } = clean();
  const v = stateValue(game);
  assert.ok(ais[0].usesStrategy() && STYLE_KEYS.includes(ais[0].profile), 'KI Normal mit Strategie und Persönlichkeit');
  assert.equal(body.start.ais[0].profile, ais[0].profile, 'Persönlichkeit im Start der Datei');
  assert.ok(v.squads && v.auto, 'Verband und Automatik in der Prüfsumme');
  assert.ok(game.units.some((u) => u.team === 0 && u.passengers?.length === 2), 'Passagiere an Bord');
  assert.equal(body.sums.length, 2, 'zwei Prüfsummen');
  const pb = playBack(body);
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});

test('QA Replay Abweichung: andere Persönlichkeit im Start der Datei wird erkannt [langsam]', () => {
  const body = structuredClone(clean().body);
  body.start.ais[0].profile = STYLE_KEYS.find((k) => k !== body.start.ais[0].profile);
  const pb = playBack(body);
  assert.notEqual(pb.mismatch, null);
});

test('QA Replay Abweichung: verfälschter Automatik-Schalter in den Befehlen wird erkannt [langsam]', () => {
  for (const key of ['supply', 'city']) {
    const body = structuredClone(clean().body);
    const cmd = body.cmds.find(([, , c]) => c?.key === key)[2];
    cmd.on = false;
    const pb = playBack(body);
    assert.notEqual(pb.mismatch, null, key);
  }
});

test('QA Replay Abweichung: Strategieziel beim Abspielen kurz vor der Prüfsumme verfälscht wird erkannt [langsam]', () => {
  const pb = playBack(clean().body, EVERY - 1, (p) => {
    const st = p.ais[0].strat;
    st.goal = STRAT_GOAL_KEYS.find((k) => k !== st.goal);
  });
  assert.equal(Math.round(pb.mismatch), BALANCE.replay.sumEvery, 'Abweichung an der ersten Prüfsumme');
});

test('QA Replay Abweichung: Lebenspunkte eines Passagiers beim Abspielen verfälscht wird erkannt [langsam]', () => {
  const pb = playBack(clean().body, EVERY - 1, (p) => {
    const ride = p.game.units.find((u) => u.team === 0 && u.passengers?.length);
    ride.passengers[0].hp -= 1;
  });
  assert.equal(Math.round(pb.mismatch), BALANCE.replay.sumEvery);
});

test('QA Replay Abweichung: Lauf mit Fehlerhalt mitten im Schritt (ERR) spielt nicht gleich ab [langsam]', () => {
  const broken = record((g) => g.steps === EVERY / 2);
  const pb = playBack(broken.body);
  assert.notEqual(pb.mismatch, null, 'Abspielen rechnet den Schritt vollständig und weicht ab');
  assert.ok(Math.round(pb.mismatch) <= BALANCE.replay.sumEvery, 'an der ersten Prüfsumme nach dem Fehler');
});
