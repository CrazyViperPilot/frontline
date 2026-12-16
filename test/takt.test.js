import test from 'node:test';
import assert from 'node:assert/strict';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { stateSum } from '../js/game/replay.js';
import { browserReport } from '../tools/f6-takt.mjs';

test('Browser-Messfenster stimmt mit der Replay-Reihenfolge überein', () => {
  const report = browserReport(['--seeds', '7', '--from', '0.01', '--to', '0.02', '--verify']);
  assert.deepEqual(report.window, { fromMinute: 0.01, toMinute: 0.02, fromTickExclusive: 12, toTickInclusive: 24 });
  assert.equal(report.limitMs, 16.7);
  const [sample] = report.runs;
  assert.equal(sample.measuredTicks, 12);
  assert.equal(sample.firstLiveTick, null);
  assert.equal(sample.complete, true);
  assert.deepEqual(sample.verification, { reference: 'createPlayback', passed: true });
  assert.deepEqual(sample.checkpoints.map((c) => c.tick), [0, 12, 24]);
  assert.deepEqual(sample.ai.map((a) => a.team), [0, 1, 2, 3]);
  for (const stats of [sample.simulation, sample.total, ...sample.ai.map((a) => a.stats)]) {
    assert.ok(0 <= stats.mean && stats.mean <= stats.max);
    assert.ok(0 <= stats.p95 && stats.p95 <= stats.p99 && stats.p99 <= stats.max);
    assert.ok(Number.isInteger(stats.overLimit) && stats.overLimit >= 0 && stats.overLimit <= sample.measuredTicks);
  }

  // Kontrolllauf mit denselben Stress-Optionen und absichtlich historischer Reihenfolge.
  const game = new Game({ seed: 7, conquest: true, players: 4, research: true, river: true });
  const ais = [0, 1, 2, 3].map((team) => new AI(game, team, 'normal'));
  assert.equal(stateSum(game), sample.checkpoints[0].stateSum);
  const dt = 1 / BALANCE.tickRate;
  while (game.steps < sample.endTick) {
    game.update(dt);
    for (const ai of ais) ai.update(dt);
  }
  assert.notEqual(stateSum(game), sample.checkpoints.at(-1).stateSum);
});

test('Browser-Messung weist leere Fenster und ungültige Seed-Listen zurück', () => {
  assert.throws(() => browserReport(['--from', '30', '--to', '30']), /--from und --to/);
  assert.throws(() => browserReport(['--seeds', '3,,11']), /--seeds erwartet/);
});
