// KI-Persönlichkeiten (Paket STYLE, js/ai/strategy.js, Werte STYLE_* in js/data/ai.js): Ziehung je Seed über game.rng, Leicht ohne Zug,
// Gewichtssätze über dem Profil default, Persönlichkeit in Prüfsumme, Spielstand und Replay-Start (Replay-Vertrag §5.4, §6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { stateSum, startReplay, replayBody } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { snapshotGame, restoreGame, SAVE_FORMAT } from '../js/game/savegame.js';
import { pack, unpack } from '../js/core/snapshot.js';
import { STYLE_KEYS, STYLE_AIRFORCE, STRAT_PRIO_MAX, STRAT_DIFFS, UNLOCK_ORDER } from '../js/data/ai.js';
import { styleProfile, pickStyle, STRAT_GOAL_KEYS } from '../js/ai/strategy.js';
import { makeRng } from '../js/core/rng.js';
import { run } from './util.js';

const profiles = (seed, diff = 'normal') => {
  const game = new Game({ seed });
  return [new AI(game, 0, diff).profile, new AI(game, 1, diff).profile];
};

test('Persönlichkeit je Seed gleich, über viele Zufallszustände kommen alle vor', () => {
  assert.deepEqual(profiles(5), profiles(5));
  const seen = new Set();
  for (let s = 1; s <= 40; s++) seen.add(pickStyle({ rng: makeRng(s) }, true)); // wie im Konstruktor, ohne Karte (schnell)
  assert.deepEqual([...seen].sort(), [...STYLE_KEYS].sort());
});

test('Leicht zieht keine Persönlichkeit und lässt game.rng unberührt', () => {
  const game = new Game({ seed: 4 });
  const before = game.rng.getState();
  const ai = new AI(game, 1, 'easy');
  assert.equal(ai.profile, 'default');
  assert.equal(game.rng.getState(), before);
  assert.ok(!STRAT_DIFFS.includes('easy'));
});

test('Vorgegebene Persönlichkeit zieht trotzdem (Abspielen bleibt gleich), unbekannte fällt auf die gezogene zurück', () => {
  const a = new Game({ seed: 9 });
  const b = new Game({ seed: 9 });
  const drawn = new AI(a, 1, 'normal').profile;
  assert.equal(new AI(b, 1, 'normal', 'airforce').profile, 'airforce');
  assert.equal(a.rng.getState(), b.rng.getState());
  assert.equal(new AI(new Game({ seed: 9 }), 1, 'normal', 'quatsch').profile, drawn);
});

test('Gewichtssatz: ersetzt einzelne Gewichte und Faktoren von default, `all` gilt in jedem Ziel, begrenzt', () => {
  const p = styleProfile(STYLE_AIRFORCE);
  for (const k of STRAT_GOAL_KEYS) assert.equal(p[k].p.fleet, STYLE_AIRFORCE.all.fleet);
  assert.equal(p.air.w.base, STYLE_AIRFORCE.air.w.base);
  const ai = new AI(new Game({ seed: 1 }), 0, 'normal', 'airforce');
  assert.ok(STRAT_GOAL_KEYS.every((k) => ai.stratPrio(k).air <= STRAT_PRIO_MAX));
  assert.deepEqual(ai.unlockOrder().slice(0, STYLE_AIRFORCE.first.length), STYLE_AIRFORCE.first);
  assert.equal(ai.unlockOrder().length, UNLOCK_ORDER.length);
  const plain = new AI(new Game({ seed: 1 }), 0, 'easy');
  assert.equal(plain.unlockOrder(), UNLOCK_ORDER, 'ohne Persönlichkeit wie vorher');
});

test('Negativtest: Persönlichkeit einer KI ändern ändert stateSum, zurücksetzen stellt sie wieder her (§6)', () => {
  const game = new Game({ seed: 3 });
  const ais = [new AI(game, 0, 'normal'), new AI(game, 1, 'normal')];
  run(game, 10, 0.05, ais);
  const a = stateSum(game);
  const old = ais[1].profile;
  ais[1].profile = STYLE_KEYS.find((k) => k !== old);
  assert.notEqual(stateSum(game), a);
  ais[1].profile = old;
  assert.equal(stateSum(game), a);
});

test('Spielstand: Persönlichkeit übersteht Speichern und Laden', () => {
  const game = new Game({ seed: 6 });
  const ais = [new AI(game, 0, 'normal', 'economist'), new AI(game, 1, 'normal', 'aggressor')];
  run(game, 10, 0.05, ais);
  const back = restoreGame(JSON.parse(JSON.stringify(snapshotGame(game, ais))));
  assert.deepEqual(back.ai.map((a) => a.profile), ['economist', 'aggressor']);
  assert.equal(stateSum(back.game), stateSum(game));
});

test('Replay: Start nennt die Persönlichkeit, Abspielen mit ihr ergibt dieselben Prüfsummen [langsam]', async () => {
  const opts = { seed: 8, weather: 'random', research: true, river: true };
  const game = new Game(opts);
  const ais = [new AI(game, 1, 'normal', 'defender')];
  startReplay(game, { version: 'v-test', saveFormat: SAVE_FORMAT, opts, ais, human: [0] });
  assert.deepEqual(game.replay.start.ais, [{ team: 1, difficulty: 'normal', profile: 'defender' }]);
  run(game, 40, 0.05, ais);
  const body = await unpack(await pack(replayBody(game)));
  const pb = createPlayback(body);
  assert.equal(pb.ais[0].profile, 'defender');
  while (!pb.done) pb.step();
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});
