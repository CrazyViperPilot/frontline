// Strategieebene der KI (Paket AISTR, js/ai/strategy.js; Entwurf docs/superpowers/specs/frontline6-aistr.md): Ziele, Hysterese,
// Wellenziel FOB, Leicht unverändert, KI-Zustand in der Prüfsumme (Replay-Vertrag §5, §6) und im Spielstand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { stateSum, stateValue, boundAis } from '../js/game/replay.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { digest } from '../js/core/digest.js';
import { STRAT_HOLD, STRAT_START, STRAT_FOB_RANGE, STRAT_FOB_ZONE_ODDS } from '../js/data/ai.js';
import { STRAT_GOAL_KEYS } from '../js/ai/strategy.js';

const DT = 0.05;
const FULL = { weather: 'random', research: true, river: true }; // wie golden.test.js

function run(game, ais, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const a of ais) a.update(DT);
    game.update(DT);
  }
}

function kiPartie(seed = 3, seconds = 60, diff = 'normal') {
  const game = new Game({ seed, ...FULL });
  const ais = [new AI(game, 0, diff), new AI(game, 1, diff)];
  run(game, ais, seconds);
  return { game, ais };
}

test('KI bindet sich selbst an ihr Spiel; stateSum nimmt ihren Zustand (Replay-Vertrag §5)', () => {
  const game = new Game({ seed: 2 });
  assert.deepEqual(boundAis(game), []);
  const ais = [new AI(game, 1, 'normal'), new AI(game, 0, 'easy')];
  assert.deepEqual(boundAis(game), [ais[1], ais[0]], 'nach Team sortiert');
  assert.equal(digest(stateValue(game)), digest(stateValue(game, [ais[1], ais[0]])));
  const again = new AI(game, 1, 'hard');
  assert.deepEqual(boundAis(game), [ais[1], again], 'je Team höchstens eine KI');
});

test('Negativtest: Strategieziel einer KI ändern ändert stateSum, zurücksetzen stellt sie wieder her (§6)', () => {
  const { game, ais } = kiPartie(3, 30);
  const a = stateSum(game);
  const old = ais[1].strat.goal;
  ais[1].strat.goal = STRAT_GOAL_KEYS.find((k) => k !== old);
  assert.notEqual(stateSum(game), a);
  ais[1].strat.goal = old;
  assert.equal(stateSum(game), a);
  ais[0].strat.target = { kind: 'fob', id: 12345 };
  assert.notEqual(stateSum(game), a, 'auch das Angriffsziel zählt');
});

test('Leicht und Schwer nutzen keine Strategie: Prüfsummen wie vor AISTR (Daniel 2026-12-13) [langsam]', () => {
  // Werte vom Stand vor AISTR (main 8e1da1a), gleiche Stufe auf beiden Seiten, alle 30 s über 240 s; ändern sich nur mit dem Spiel selbst.
  // Neu gesetzt in v5.448 (Paket QA): KI-Pendler ab dem Rathaus behalten ihre Route (vorher alle 2 s neu geplant), betrifft alle Stufen.
  const OLD = {
    easy: {
      2: ['67d87730340f', 'bb76988597fe', '7aeac015d686', 'fe438bdf96d7', 'aefb8cd849c6', '68266d037b87', '91f0b6459684', 'de8d42ae518a'],
      3: ['7371de064f30', '90745d74d41a', '4005efb64b99', '4307344a1049', '239879fc3f13', '64a2433a6bd9', '7353c1b54b51', 'e2c922078d85'],
    },
    hard: {
      2: ['ea526ba97a65', '7b0128b16b8b', 'cf5e2106132d', '1e308da38605', '228b02eb3ec1', '439d9ad78716', '5bcbbb730700', '329203b3f247'],
      3: ['9c9ff23fc500', 'a257528fd80f', '2433d614c7bb', '6d77bcb9fa2f', 'ce679b20abc6', 'e542f972d934', '121d012dc0a1', 'ba2b0bebec0b'],
    },
  };
  for (const diff of ['easy', 'hard']) {
    for (const [seed, opts] of [[2, {}], [3, FULL]]) {
      const game = new Game({ seed, ...opts });
      const ais = [new AI(game, 0, diff), new AI(game, 1, diff)];
      const out = [];
      for (let i = 1; i <= 240 / DT; i++) {
        ais[0].update(DT);
        ais[1].update(DT);
        game.update(DT);
        if (i % 600 === 0) out.push(digest(stateValue(game, ais)));
      }
      assert.deepEqual(out, OLD[diff][seed], `${diff} Seed ${seed}`);
      assert.ok(ais.every((a) => a.stateValue() === null && a.prio('attack') === 1));
    }
  }
});

test('Normal bewertet im Takt neu, hält ein Ziel mindestens STRAT_HOLD s und setzt Prioritäten [langsam]', () => {
  const { game, ais } = kiPartie(7, 10);
  const ai = ais[0];
  assert.ok(STRAT_GOAL_KEYS.includes(ai.strat.goal));
  assert.ok(ai.strat.prio, 'Prioritäten gesetzt');
  assert.ok(ai.strat.next > game.time, 'nächste Bewertung geplant');
  let last = ai.strat.goal;
  let since = ai.strat.since;
  for (let k = 0; k < 600 / 2; k++) {
    run(game, ais, 2);
    if (ai.strat.goal !== last) {
      assert.ok(ai.strat.goal === 'defend' || ai.strat.since - since >= STRAT_HOLD, `Wechsel ${last} → ${ai.strat.goal} nach ${ai.strat.since - since} s`);
      last = ai.strat.goal;
      since = ai.strat.since;
    }
  }
});

test('Wellenziel: gesehene gegnerische FOB nahe der gehaltenen ruhigen Zone, nie die Hauptstadt; sonst die Zone', () => {
  const game = new Game({ seed: 1 });
  const ai = new AI(game, 0, 'normal');
  const z = game.zone;
  const s = { zone: z, enemies: [] };
  const fob = { id: 900, type: 'fob', team: 1, x: z.x + 600, y: z.y, alive: true, built: true, main: false };
  const main = { id: 901, type: 'fob', team: 1, x: z.x + 300, y: z.y, alive: true, built: true, main: true };
  const far = { id: 902, type: 'fob', team: 1, x: z.x + STRAT_FOB_RANGE + 100, y: z.y, alive: true, built: true, main: false };
  ai.seenFobs = new Map([[main.id, main], [far.id, far]]);
  z.owner = 0;
  z.counts = [2 * STRAT_FOB_ZONE_ODDS, 2];
  assert.deepEqual(ai.stratTarget(s), { kind: 'zone', id: null }, 'Hauptstadt und ferne FOB sind kein Ziel');
  ai.seenFobs.set(fob.id, fob);
  assert.deepEqual(ai.stratTarget(s), { kind: 'fob', id: 900 });
  z.counts = [2 * STRAT_FOB_ZONE_ODDS - 1, 2];
  assert.deepEqual(ai.stratTarget(s), { kind: 'zone', id: null }, 'keine klare Überzahl in der Zone');
  z.counts = [2 * STRAT_FOB_ZONE_ODDS, 2];
  z.owner = 1;
  assert.deepEqual(ai.stratTarget(s), { kind: 'zone', id: null }, 'Zone nicht gehalten');
  // Welle auf die FOB nur im Ziel Angriff, mit gehaltener Zone
  z.owner = 0;
  ai.strat.goal = 'attack';
  ai.strat.target = { kind: 'fob', id: 900 };
  const fw = ai.fobWave(s);
  assert.equal(fw.fob, fob);
  assert.ok(fw.need > 0);
  ai.strat.goal = 'economy';
  assert.equal(ai.fobWave(s), null);
  fob.alive = false;
  ai.strat.goal = 'attack';
  assert.equal(ai.fobWave(s), null, 'zerstörte FOB');
  assert.equal(ai.stratTargetValid(), false, 'löst eine Neubewertung aus');
});

test('Strategie sieht nur, was das Team sieht: ungesehene Gegner ändern die Merkmale nicht', () => {
  const { game, ais } = kiPartie(3, 20);
  const ai = ais[0];
  const s = ai.snapshot();
  const f = ai.stratFeatures(s);
  const hidden = game.units.filter((u) => u.alive && u.team === 1 && !game.sees(0, u));
  assert.ok(hidden.length > 0);
  const keep = hidden.map((u) => u.type);
  for (const u of hidden) u.type = 'tank';
  assert.deepEqual(ai.stratFeatures(ai.snapshot()), f);
  hidden.forEach((u, i) => (u.type = keep[i]));
});

test('Spielstand: Strategie übersteht Speichern und Laden bitgleich; alte Stände bekommen das Startziel', () => {
  const { game, ais } = kiPartie(2, 40);
  ais[0].strat.goal = 'attack';
  ais[0].strat.target = { kind: 'zone', id: null };
  const sum = stateSum(game);
  const data = JSON.parse(JSON.stringify(snapshotGame(game, ais)));
  const back = restoreGame(data);
  assert.deepEqual(back.ai[0].strat, ais[0].strat);
  assert.equal(stateSum(back.game), sum, 'geladene KIs sind gebunden');
  run(game, ais, 20);
  run(back.game, back.ai, 20);
  assert.equal(stateSum(back.game), stateSum(game), 'bitgleich weiter');
  // Stand vor AISTR: ohne strat und profile (restoreGame ruft restoreMemory; hier auf dem geladenen Objekt nachgestellt)
  const old = back.ai[0];
  delete old.strat;
  delete old.profile;
  old.restoreMemory();
  assert.equal(old.strat.goal, STRAT_START);
  assert.equal(old.strat.next, back.game.time, 'sofort neu bewerten');
  assert.equal(old.profile, 'default');
});
