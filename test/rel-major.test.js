// Release Frontline 6.0 (Plan frontline6immersion, Paket REL): Nichts im Spiel hängt an der Hauptversion 5. Ein Spielstand aus v5.448
// lädt in v6.0 und läuft weiter (die Aufzeichnung beginnt neu, wie resumeGame in js/main.js), ein Replay aus v5.448 lehnt v6.0 mit der
// bestehenden Versionsmeldung ab (gleiche Version nötig). Die Versionsnummer passt in die Grenzen von Spielstand-Meta und API.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { GAME_VERSION } from '../js/version.js';
import { restoreGame, snapshotGame, SAVE_FORMAT } from '../js/game/savegame.js';
import { startReplay, replayBody, replayError, canContinue, stateSum } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { pack, unpack } from '../js/core/snapshot.js';
import { describe } from '../js/ui/saves.js';

const OLD = 'v5.448';
const NEW = 'v6.0';
const DT = 1 / BALANCE.tickRate;

function play(game, ais, seconds) {
  for (let i = 0, n = Math.round(seconds / DT); i < n; i++) {
    for (const a of ais) a.update(DT);
    game.update(DT);
  }
}

/** Eine Partie, aufgenommen und gespeichert, als hätte sie v5.448 geschrieben. */
async function savedByOld() {
  const opts = { seed: 3 };
  const game = new Game(opts);
  const ais = [new AI(game, 1, 'normal')];
  startReplay(game, { version: OLD, saveFormat: SAVE_FORMAT, opts, ais, human: [0] });
  play(game, ais, 30);
  const bytes = await pack(snapshotGame(game, ais));
  return { game, ais, bytes };
}

test('Spielstand aus v5.448: lädt in v6.0, gleiche Prüfsumme, läuft weiter, Aufzeichnung beginnt neu und spielt ab', async () => {
  const { game: orig, ais: origAis, bytes } = await savedByOld();
  const { game, ai } = restoreGame(await unpack(bytes));
  const ais = [ai].flat();
  assert.equal(stateSum(game), stateSum(orig), 'geladen: gleiche Prüfsumme');
  assert.ok(canContinue(game, OLD), 'in v5.448 liefe die Aufzeichnung weiter');
  assert.ok(!canContinue(game, NEW), 'in v6.0 nicht: neu beginnen, wie resumeGame');

  // wie resumeGame (js/main.js): Aufzeichnung verwerfen, mit dem geladenen Stand als Start neu beginnen
  game.replay = null;
  startReplay(game, { version: NEW, saveFormat: SAVE_FORMAT, ais, human: [0], snap: JSON.stringify(snapshotGame(game, ais)) });
  play(game, ais, 25);
  play(orig, origAis, 25);
  assert.equal(stateSum(game), stateSum(orig), 'nach dem Weiterspielen wie ohne Speichern und Laden');

  const body = JSON.parse(JSON.stringify(replayBody(game)));
  assert.equal(body.head.version, NEW);
  assert.equal(replayError(body.head, NEW), null);
  const pb = createPlayback(body);
  while (!pb.done) pb.step();
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});

test('Replay aus v5.448 wird in v6.0 mit der Versionsmeldung abgelehnt, in v5.448 angenommen', async () => {
  const { game } = await savedByOld();
  const head = JSON.parse(JSON.stringify(replayBody(game))).head;
  assert.equal(head.version, OLD);
  assert.equal(replayError(head, OLD), null);
  const msg = replayError(head, NEW);
  assert.match(msg, /mit Version v5\.448 aufgenommen/);
  assert.match(msg, /nur in genau dieser Version\. Diese Version ist v6\.0\./);
});

test('Versionsnummer v6.0: gültige Form, passt in Meta und Anzeige (API erlaubt 1 bis 16 Zeichen)', () => {
  assert.match(NEW, /^v\d+\.\d+$/);
  assert.match(GAME_VERSION, /^v\d+\.\d+$/);
  assert.ok(GAME_VERSION.length >= 1 && GAME_VERSION.length <= 16);
  const meta = { id: 'a', name: 'Stand', version: NEW, format: SAVE_FORMAT, createdAt: 1, updatedAt: 2, gameTime: 65, points: [1, 2], winPoints: 100, difficulty: 'normal' };
  assert.match(describe(meta, 'lokal'), /· normal · v6\.0 · gespeichert /);
});
