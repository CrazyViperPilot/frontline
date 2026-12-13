// Replays (Paket „Replays“, PRD §16a): Aufnahme und Abspielen ergeben dieselben Prüfsummen, auch nach Fortsetzen aus einem Spielstand
// mit und ohne Aufzeichnung; andere Version, anderes Format und kaputte Dateien werden abgelehnt; beim Abspielen gibt die Oberfläche
// keine Befehle aus; Befehle, die ein Befehl selbst auslöst, wirken beim Abspielen genau einmal; die Prüfsumme sieht Passagiere
// (Vertrag: docs/superpowers/specs/frontline6-replay.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { snapshotGame, restoreGame, SAVE_FORMAT } from '../js/game/savegame.js';
import { startReplay, replayBody, replayError, canContinue, checkBody, stateSum, REPLAY_FORMAT } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { pack, unpack } from '../js/core/snapshot.js';
import { Controller } from '../js/ui/controller.js';
import { Camera } from '../js/render/camera.js';
import { BALANCE } from '../js/data/balance.js';
import { trainer } from './util.js';
import { listFixedMaps, loadFixedMap } from '../js/game/mapdata.js';

const V = 'v-test';
const DT = 1 / BALANCE.tickRate;
const ALL = { conquest: true, players: 4, weather: 'random', research: true, river: true, buildRules: true }; // alle Menüschalter an

/** Neue Partie wie main.js: Spiel, KIs, dann die Aufzeichnung. */
function newGame(opts, diffs) {
  const game = new Game(opts);
  const ais = diffs.map((d, i) => new AI(game, 1 + i, d));
  startReplay(game, { version: V, saveFormat: SAVE_FORMAT, opts, ais, human: [0] });
  return { game, ais };
}

/** Feste Spielerbefehle (Ausbildung, Marsch, ein abgelehnter) zwischen zwei Schritten, wie die Eingabe im Browser. */
function play(game, ais, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    const s = game.steps;
    if (s % 400 === 10) {
      const tr = trainer(game, 'rifleman');
      if (tr) game.issue(0, { type: 'train', buildingId: tr.id, unit: 'rifleman' });
    }
    if (s % 600 === 300) {
      const ids = game.units.filter((u) => u.team === 0 && u.alive && !u.def.air).slice(0, 12).map((u) => u.id);
      game.issue(0, { type: 'move', ids, x: game.zone.x + (s % 300) - 150, y: game.zone.y });
    }
    if (s % 900 === 450) game.issue(0, { type: 'move', ids: [999999], x: Number.NaN, y: 3 }); // abgelehnt, wird trotzdem aufgenommen
    for (const a of ais) a.update(DT);
    game.update(DT);
  }
}

/** Datei wie im Browser: packen und wieder auspacken. */
async function roundTrip(game) {
  return unpack(await pack(replayBody(game)));
}

function playBack(body) {
  const pb = createPlayback(body);
  while (!pb.done) pb.step();
  return pb;
}

test('Replay klassisch: Abspielen ergibt dieselben Prüfsummen, abgelehnte Befehle sind aufgenommen, KI-Befehle nicht', async () => {
  const { game, ais } = newGame({ seed: 3 }, ['normal']);
  play(game, ais, 70);
  const body = await roundTrip(game);
  assert.equal(body.sums.length, 1, 'eine Prüfsumme je Minute');
  assert.ok(body.cmds.length >= 4, 'Spielerbefehle aufgenommen');
  assert.ok(body.cmds.every(([, team]) => team === 0), 'nur Befehle des Spielers');
  assert.ok(body.cmds.some(([, , c]) => c.ids?.[0] === 999999), 'abgelehnter Befehl aufgenommen');
  const pb = playBack(body);
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
  assert.equal(pb.game.time, game.time);
});

test('Replay Eroberung mit allen Schaltern und 3 KIs: Prüfsummen gleich [langsam]', async () => {
  const { game, ais } = newGame({ seed: 7, ...ALL }, ['easy', 'normal', 'hard']);
  play(game, ais, 125);
  const body = await roundTrip(game);
  assert.equal(body.sums.length, 2);
  assert.deepEqual(body.head.teams.map((t) => t.difficulty), [null, 'easy', 'normal', 'hard']);
  const pb = playBack(body);
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});

test('Replay auf einer festen Karte (wie Editor-Karte): die Karte steht als Text im Start, Abspielen gleich', async () => {
  const id = listFixedMaps()[0].id;
  const map = loadFixedMap(id);
  const mapJson = JSON.stringify(map); // wie main.js: vor new Game
  const opts = { seed: 4, conquest: true };
  const game = new Game({ ...opts, map });
  const ais = [new AI(game, 1, 'normal')];
  startReplay(game, { version: V, saveFormat: SAVE_FORMAT, opts, map: mapJson, ais, human: [0] });
  play(game, ais, 61);
  const body = await roundTrip(game);
  assert.equal(typeof body.start.map, 'string');
  const pb = playBack(body);
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});

test('Fortsetzen aus einem Stand mit Aufzeichnung: sie läuft weiter, Start bleibt der ursprüngliche', async () => {
  const first = newGame({ seed: 2 }, ['normal']);
  play(first.game, first.ais, 30);
  const { game, ai } = restoreGame(JSON.parse(JSON.stringify(snapshotGame(first.game, first.ais))));
  assert.ok(canContinue(game, V));
  assert.ok(!canContinue(game, 'v-andere'), 'andere Version: neu beginnen');
  assert.equal(game.replay.start.snap, null);
  play(game, [ai].flat(), 40);
  const body = await roundTrip(game);
  assert.equal(body.start.step, 0);
  const pb = playBack(body);
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});

test('Fortsetzen aus einem Stand ohne Aufzeichnung: neue Aufzeichnung ab dem Spielstand', async () => {
  const g0 = new Game({ seed: 2 });
  const ais0 = [new AI(g0, 1, 'hard')];
  play(g0, ais0, 30); // ohne Aufzeichnung (wie ein Stand aus älterem Format)
  const { game, ai } = restoreGame(JSON.parse(JSON.stringify(snapshotGame(g0, ais0))));
  assert.equal(game.replay, null);
  assert.equal(game.steps, Math.round(30 / DT));
  const ais = [ai].flat();
  startReplay(game, { version: V, saveFormat: SAVE_FORMAT, ais, human: [0], snap: JSON.stringify(snapshotGame(game, ais)) });
  play(game, ais, 70);
  const body = await roundTrip(game);
  assert.ok(body.head.fromSave);
  assert.equal(body.start.step, Math.round(30 / DT));
  assert.equal(body.sums.length, 1);
  assert.equal(body.head.teams[1].difficulty, 'hard');
  const pb = playBack(body);
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
});

test('Abspielen erkennt eine Abweichung und meldet die Minute', () => {
  const { game, ais } = newGame({ seed: 3 }, ['normal']);
  play(game, ais, 61);
  const body = JSON.parse(JSON.stringify(replayBody(game)));
  body.cmds = body.cmds.filter(([, , c]) => c?.type !== 'move'); // Befehle fehlen: die Partie verläuft anders
  const pb = playBack(body);
  assert.equal(Math.round(pb.mismatch), 60);
  assert.equal(pb.mismatchFrom, 0, "letzte gleiche Prüfsumme: Start");
  assert.equal(pb.endSum, false);
});

test('Andere Version, anderes Format und kaputte Dateien werden abgelehnt', async () => {
  const { game } = newGame({ seed: 3 }, ['normal']);
  const body = replayBody(game);
  assert.equal(replayError(body.head, V), null);
  assert.match(replayError(body.head, 'v9.999'), /v-test.*v9\.999/);
  assert.match(replayError({ ...body.head, format: REPLAY_FORMAT + 1 }, V), /Format/);
  assert.match(replayError(null, V), /keine Replay-Datei/);
  assert.match(replayError({ name: 'x' }, V), /keine Replay-Datei/);
  assert.throws(() => checkBody({ ...body, cmds: 'x' }), /beschädigt/);
  assert.throws(() => checkBody({ ...body, start: null }), /beschädigt/);
  assert.throws(() => checkBody({ ...body, cmds: [['a', 0, {}]] }), /beschädigt/);
  await assert.rejects(unpack(new Uint8Array([1, 2, 3, 4])));
});

test('Beim Abspielen gibt der Controller keine Befehle aus, game.issue der Oberfläche ist gesperrt', () => {
  const { game, ais } = newGame({ seed: 3 }, ['normal']);
  play(game, ais, 5);
  const pb = createPlayback(replayBody(game));
  const ctl = new Controller(pb.game, 0, new Camera(BALANCE.map.width, BALANCE.map.height));
  ctl.watchOnly = true;
  const msgs = [];
  ctl.onMessage = (t) => msgs.push(t);
  const u = pb.game.units.find((e) => e.team === 0 && e.alive && !e.def.air);
  const before = stateSum(pb.game);
  assert.equal(ctl.issue({ type: 'move', ids: [u.id], x: u.x + 200, y: u.y }).ok, false);
  assert.equal(pb.game.issue(0, { type: 'move', ids: [u.id], x: u.x + 200, y: u.y }).ok, false);
  assert.deepEqual(msgs, [], 'keine Meldung');
  assert.equal(stateSum(pb.game), before);
  while (!pb.done) pb.step();
  assert.equal(pb.endSum, true, 'Abspielen selbst gibt die Befehle');
});

test('Verschachtelte Befehle (Festung gibt Bauaufträge): aufgenommen, beim Abspielen genau einmal wirksam', async () => {
  const { game, ais } = newGame({ seed: 3 }, ['normal']);
  play(game, ais, 1);
  const fob = game.mainFob(0);
  const ids = game.units.filter((u) => u.team === 0 && u.alive && u.def.builder).map((u) => u.id);
  const r = game.issue(0, { type: 'fortify', buildingId: fob.id, ids });
  assert.ok(r.ok && r.count > 1, 'Festung gibt mehrere Bauaufträge');
  const inner = game.replay.cmds.filter(([, , c]) => c.type === 'build' || c.type === 'buildWall').length;
  assert.ok(inner > 1, 'die inneren Befehle stehen einzeln in der Aufzeichnung');
  play(game, ais, 64);
  const forts = (g) => g.buildings.filter((b) => b.team === 0 && ['tower', 'wall', 'gate'].includes(b.type)).map((b) => b.id);
  const pb = playBack(await roundTrip(game));
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
  assert.deepEqual(forts(pb.game), forts(game), 'jeder Bauauftrag genau einmal (nicht doppelt aus äußerem und innerem Befehl)');
});

test('Prüfsumme sieht Passagiere: eingestiegene Einheit (nicht in game.units) ändert stateSum', () => {
  const game = new Game({ seed: 3 });
  const ifv = game.spawnUnit('ifv', 0, 1000, 1000);
  const rider = game.spawnUnit('rifleman', 0, 1010, 1000);
  assert.ok(game.issue(0, { type: 'board', ids: [rider.id], heliId: ifv.id }).ok);
  for (let i = 0; i < 60 && !ifv.passengers.length; i++) game.update(DT);
  assert.deepEqual(ifv.passengers, [rider], 'eingestiegen');
  assert.ok(!game.units.includes(rider) && !rider.alive, 'Passagier fehlt in game.units');
  const before = stateSum(game);
  rider.hp -= 1;
  assert.notEqual(stateSum(game), before, 'andere Lebenspunkte des Passagiers, andere Prüfsumme');
  rider.hp += 1;
  assert.equal(stateSum(game), before);
  rider.ammo = 0;
  assert.notEqual(stateSum(game), before, 'andere Munition des Passagiers, andere Prüfsumme');
});
