// Verbände (Paket GRP, docs/superpowers/specs/frontline6-grp.md): Bilden, Verlust, Auflösen, Einzelbefehl, Status, Spielstand und Replay;
// Pflicht-Negativtests des Replay-Vertrags §6 (Mitglied entfernt, Sollstärke eines Typs, Formation, Name).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { snapshotGame, restoreGame, SAVE_FORMAT } from '../js/game/savegame.js';
import { startReplay, replayBody, stateSum, stateValue } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { pack, unpack } from '../js/core/snapshot.js';
import { BALANCE } from '../js/data/balance.js';
import { squadAt, squadOfUnit, squadName } from '../js/game/squads.js';
import { trainer } from './util.js';

const DT = 1 / BALANCE.tickRate;
const step = (g, n, ais = []) => {
  for (let i = 0; i < n; i++) {
    for (const a of ais) a.update(DT);
    g.update(DT);
  }
};
const own = (g, team, type) => g.units.filter((u) => u.alive && u.team === team && (!type || u.type === type));

test('Verband führen: Sollstärke = Zusammensetzung, Standardname, eine Einheit gehört höchstens einem Verband', () => {
  const g = new Game({ seed: 3 });
  const tanks = own(g, 0, 'tank');
  const rifles = own(g, 0, 'rifleman').slice(0, 4);
  const r = g.issue(0, { type: 'squadForm', slot: 2, ids: [...tanks, ...rifles].map((u) => u.id) });
  assert.ok(r.ok, r.reason);
  const sq = squadAt(g, 0, 2);
  assert.equal(sq.name, squadName(2));
  assert.deepEqual(sq.target, { tank: tanks.length, rifleman: 4 });
  assert.equal(sq.formation, 'loose');
  assert.equal(sq.status, 'ready');
  assert.equal(g.issue(0, { type: 'squadForm', slot: 2, ids: [rifles[0].id] }).ok, false, 'Platz schon belegt');
  // Bilden auf einem anderen Platz nimmt die Einheit aus dem ersten Verband
  assert.ok(g.issue(0, { type: 'squadForm', slot: 3, ids: [rifles[0].id], name: '  Späher  ' }).ok);
  assert.equal(squadOfUnit(g, rifles[0].id).slot, 3);
  assert.equal(squadAt(g, 0, 3).name, 'Späher');
  assert.ok(!sq.ids.includes(rifles[0].id));
  assert.equal(sq.target.rifleman, 4, 'Soll bleibt');
  // fremde Einheiten, kaputte Plätze und Namen werden abgelehnt
  const foe = own(g, 1)[0];
  assert.equal(g.issue(0, { type: 'squadForm', slot: 4, ids: [foe.id] }).ok, false);
  assert.equal(g.issue(0, { type: 'squadForm', slot: 10, ids: [tanks[0].id] }).ok, false);
  assert.equal(g.issue(0, { type: 'squadForm', slot: 1.5, ids: [tanks[0].id] }).ok, false);
  assert.equal(g.issue(0, { type: 'squadForm', slot: 4, ids: [tanks[0].id], name: 7 }).ok, false);
  assert.equal(g.issue(0, { type: 'squadRename', slot: 3, name: 'x'.repeat(40) }).name.length, BALANCE.squad.nameMax);
  assert.equal(g.issue(0, { type: 'squadRename', slot: 3, name: '' }).name, squadName(3));
});

test('Mitglieder ersetzen, hinzufügen, entfernen; Soll setzen und „Soll = jetzt“; Formation', () => {
  const g = new Game({ seed: 3 });
  const r = own(g, 0, 'rifleman');
  assert.ok(g.issue(0, { type: 'squadForm', slot: 1, ids: r.slice(0, 3).map((u) => u.id) }).ok);
  const sq = squadAt(g, 0, 1);
  assert.ok(g.issue(0, { type: 'squadMembers', slot: 1, op: 'add', ids: [r[3].id, r[0].id] }).ok);
  assert.deepEqual(sq.ids, r.slice(0, 4).map((u) => u.id), 'Reihenfolge des Eintritts, ohne Doppel');
  assert.ok(g.issue(0, { type: 'squadMembers', slot: 1, op: 'remove', ids: [r[1].id] }).ok);
  assert.deepEqual(sq.ids, [r[0].id, r[2].id, r[3].id]);
  assert.ok(g.issue(0, { type: 'squadMembers', slot: 1, op: 'set', ids: [r[5].id, r[6].id] }).ok);
  assert.deepEqual(sq.ids, [r[5].id, r[6].id]);
  assert.deepEqual(sq.target, { rifleman: 3 }, 'Ersetzen lässt das Soll');
  assert.equal(g.issue(0, { type: 'squadMembers', slot: 1, op: 'swap', ids: [r[5].id] }).ok, false);
  assert.ok(g.issue(0, { type: 'squadTarget', slot: 1, target: { rifleman: 5, tank: 2, at: 0 } }).ok);
  assert.deepEqual(sq.target, { rifleman: 5, tank: 2 });
  assert.equal(g.issue(0, { type: 'squadTarget', slot: 1, target: { panzer: 1 } }).ok, false);
  assert.equal(g.issue(0, { type: 'squadTarget', slot: 1, target: { tank: -1 } }).ok, false);
  assert.equal(g.issue(0, { type: 'squadTarget', slot: 1, target: { tank: 1.5 } }).ok, false);
  assert.ok(g.issue(0, { type: 'squadTarget', slot: 1, now: true }).ok);
  assert.deepEqual(sq.target, { rifleman: 2 });
  assert.ok(g.issue(0, { type: 'squadFormation', slot: 1, formation: 'wedge' }).ok);
  assert.equal(sq.formation, 'wedge');
  assert.equal(g.issue(0, { type: 'squadFormation', slot: 1, formation: 'kreis' }).ok, false);
  assert.equal(g.issue(0, { type: 'squadFormation', slot: 7, formation: 'line' }).ok, false, 'leerer Platz');
});

test('Verlust: Tote fallen heraus, Eingestiegene bleiben, leerer Verband bleibt mit Soll bis zum Auflösen', () => {
  const g = new Game({ seed: 3 });
  const ifv = own(g, 0, 'ifv')[0];
  const r = own(g, 0, 'rifleman').slice(0, 3);
  assert.ok(g.issue(0, { type: 'squadForm', slot: 5, ids: r.map((u) => u.id) }).ok);
  const sq = squadAt(g, 0, 5);
  r[0].hp = 0;
  step(g, 1);
  assert.deepEqual(sq.ids, [r[1].id, r[2].id], 'Toter fällt heraus');
  assert.ok(g.issue(0, { type: 'board', ids: [r[1].id], heliId: ifv.id }).ok);
  for (let i = 0; i < 200 && !ifv.passengers.length; i++) step(g, 1);
  assert.ok(ifv.passengers.includes(r[1]), 'eingestiegen');
  step(g, 3);
  assert.ok(sq.ids.includes(r[1].id), 'Eingestiegener bleibt Mitglied');
  r[2].hp = 0;
  ifv.hp = 0; // Passagiere sterben mit dem Fahrzeug
  step(g, 2);
  assert.deepEqual(sq.ids, []);
  assert.equal(squadAt(g, 0, 5), sq, 'leerer Verband bleibt');
  assert.deepEqual(sq.target, { rifleman: 3 });
  assert.equal(sq.status, 'weak');
  step(g, 30);
  assert.equal(squadAt(g, 0, 5), sq);
  assert.ok(g.issue(0, { type: 'squadDisband', slot: 5 }).ok);
  assert.equal(squadAt(g, 0, 5), null);
  assert.equal(g.squads.length, 0);
  assert.equal(g.issue(0, { type: 'squadDisband', slot: 5 }).ok, false);
});

test('Einzelbefehl markiert Mitglieder als „manuell“, Befehl an alle und Zurückholen heben es auf', () => {
  const g = new Game({ seed: 3 });
  const r = own(g, 0, 'rifleman').slice(0, 4);
  const ids = r.map((u) => u.id);
  assert.ok(g.issue(0, { type: 'squadForm', slot: 1, ids }).ok);
  const sq = squadAt(g, 0, 1);
  const { x, y } = r[0];
  g.issue(0, { type: 'move', ids: [ids[2], ids[0]], x: x + 200, y });
  assert.deepEqual(sq.manual, [ids[0], ids[2]], 'Reihenfolge des Verbands');
  g.issue(0, { type: 'move', ids: [...ids, own(g, 0, 'tank')[0].id], x: x + 100, y });
  assert.deepEqual(sq.manual, [], 'Befehl an den ganzen Verband');
  g.issue(0, { type: 'stop', ids: [ids[3]] });
  assert.deepEqual(sq.manual, [ids[3]]);
  g.issue(0, { type: 'squadFormation', slot: 1, formation: 'line' });
  assert.deepEqual(sq.manual, [ids[3]], 'Verbandsbefehle markieren nicht');
  assert.ok(g.issue(0, { type: 'squadRecall', slot: 1 }).ok);
  assert.deepEqual(sq.manual, []);
  assert.equal(r[3].order.type, 'move', 'marschiert zum Verband zurück');
  assert.equal(g.issue(0, { type: 'squadRecall', slot: 1 }).ok, false, 'niemand manuell');
});

test('Status: im Gefecht nach Treffer, füllt auf bei Ausbildung eines fehlenden Typs, geschwächt, bereit', () => {
  const g = new Game({ seed: 3 });
  const r = own(g, 0, 'rifleman').slice(0, 5);
  assert.ok(g.issue(0, { type: 'squadForm', slot: 1, ids: r.map((u) => u.id) }).ok);
  const sq = squadAt(g, 0, 1);
  step(g, 1);
  assert.equal(sq.status, 'ready');
  r[0].lastHitTime = g.time;
  step(g, 1);
  assert.equal(sq.status, 'combat');
  step(g, Math.ceil(BALANCE.squad.combatHold / DT) + 1);
  assert.equal(sq.status, 'ready', 'Gefecht klingt ab');
  for (const u of r.slice(0, 3)) u.hp = 0;
  step(g, 1);
  assert.equal(sq.status, 'weak', '2 von 5: unter weakFrac');
  const tr = trainer(g, 'rifleman');
  assert.ok(g.issue(0, { type: 'train', buildingId: tr.id, unit: 'rifleman' }).ok);
  step(g, 1);
  assert.equal(sq.status, 'refill');
  g.issue(0, { type: 'squadTarget', slot: 1, target: { rifleman: 2 } });
  step(g, 1);
  assert.equal(sq.status, 'ready', 'Soll erreicht');
});

test('Prüfsumme: ohne Verbände kein neuer Schlüssel; Negativtests Mitglied, Sollstärke, Formation, Name (Replay-Vertrag §6)', () => {
  const g = new Game({ seed: 3 });
  assert.ok(!('squads' in stateValue(g)), 'R3: ohne Verbände unverändert');
  const r = own(g, 0, 'rifleman').slice(0, 3);
  g.issue(0, { type: 'squadForm', slot: 1, ids: r.map((u) => u.id) });
  const sq = squadAt(g, 0, 1);
  const a = stateSum(g);
  const check = (what, change, undo) => {
    change();
    assert.notEqual(stateSum(g), a, what);
    undo();
    assert.equal(stateSum(g), a, `${what}: zurück`);
  };
  const ids = [...sq.ids];
  check('Mitglied entfernt', () => sq.ids.pop(), () => (sq.ids = [...ids]));
  check('Sollstärke eines Typs', () => (sq.target.rifleman = 4), () => (sq.target.rifleman = 3));
  check('Formation', () => (sq.formation = 'column'), () => (sq.formation = 'loose'));
  check('Name', () => (sq.name = 'Panzerspitze'), () => (sq.name = squadName(1)));
  check('manuell', () => sq.manual.push(ids[0]), () => sq.manual.pop());
  check('Platz', () => (sq.slot = 2), () => (sq.slot = 1));
  sq.status = 'combat';
  assert.equal(stateSum(g), a, 'Status ohne Gedächtnis zählt nicht (R2)');
});

/** Spieler (Team 0) mit Verbandsbefehlen zwischen den Schritten, KI auf Team 1. */
function playSquads(g, ais, seconds) {
  const n = Math.round(seconds / DT);
  const failed = [];
  const sqd = (c) => {
    const r = g.issue(0, c);
    if (!r.ok) failed.push(`${c.type}: ${r.reason}`);
  };
  for (let i = 0; i < n; i++) {
    const s = g.steps;
    const mine = own(g, 0).filter((u) => !u.def.air);
    if (s === 5) sqd({ type: 'squadForm', slot: 1, ids: mine.slice(0, 8).map((u) => u.id) });
    if (s === 6) sqd({ type: 'squadForm', slot: 2, ids: mine.slice(8, 14).map((u) => u.id), name: 'Zwei' });
    if (s === 30) sqd({ type: 'squadFormation', slot: 1, formation: 'wedge' });
    if (s === 40) {
      const sq = squadAt(g, 0, 1);
      g.issue(0, { type: 'move', ids: sq.ids, x: g.zone.x - 200, y: g.zone.y, formation: sq.formation });
    }
    if (s === 200) g.issue(0, { type: 'move', ids: squadAt(g, 0, 2).ids.slice(0, 2), x: g.zone.x, y: g.zone.y + 150 });
    if (s === 350) sqd({ type: 'squadRename', slot: 2, name: 'Panzerspitze' });
    if (s === 500) sqd({ type: 'squadMembers', slot: 1, op: 'remove', ids: squadAt(g, 0, 1).ids.slice(0, 1) });
    if (s === 650) sqd({ type: 'squadTarget', slot: 1, target: { rifleman: 9, tank: 2 } });
    if (s === 800) sqd({ type: 'squadRecall', slot: 2 });
    if (s === 1000) sqd({ type: 'squadDisband', slot: 2 });
    if (s === 1010) {
      const tr = trainer(g, 'rifleman');
      if (tr) g.issue(0, { type: 'train', buildingId: tr.id, unit: 'rifleman' });
    }
    for (const a of ais) a.update(DT);
    g.update(DT);
  }
  return failed;
}

test('Replay mit Verbandsbefehlen: packen, abspielen ohne Abweichung, Verbände gleich', async () => {
  const opts = { seed: 5 };
  const g = new Game(opts);
  const ais = [new AI(g, 1, 'normal')];
  startReplay(g, { version: 'v-test', saveFormat: SAVE_FORMAT, opts, ais, human: [0] });
  assert.deepEqual(playSquads(g, ais, 65), [], 'alle Verbandsbefehle angenommen');
  assert.equal(g.squads.length, 1);
  const body = await unpack(await pack(replayBody(g)));
  assert.ok(body.cmds.some(([, , c]) => c.type === 'squadForm'));
  const pb = createPlayback(body);
  while (!pb.done) pb.step();
  assert.equal(pb.mismatch, null);
  assert.equal(pb.endSum, true);
  assert.deepEqual(pb.game.squads, g.squads);
});

test('Spielstand mit Verbänden: Laden und Weiterspielen bitgleich; alter Stand ohne Verbände lädt leer', async () => {
  const g1 = new Game({ seed: 5 });
  const a1 = new AI(g1, 1, 'normal');
  playSquads(g1, [a1], 20);
  assert.equal(g1.squads.length, 2);
  const { game: g2, ai: a2 } = restoreGame(await unpack(await pack(snapshotGame(g1, a1))));
  assert.deepEqual(g2.squads, g1.squads);
  assert.equal(stateSum(g2), stateSum(g1));
  playSquads(g1, [a1], 30);
  playSquads(g2, [a2], 30);
  assert.equal(stateSum(g2), stateSum(g1));
  assert.deepEqual(snapshotGame(g2, a2), snapshotGame(g1, a1));
  // Stand vor GRP: ohne Feld squads
  const g0 = new Game({ seed: 2 });
  const old = JSON.parse(JSON.stringify(snapshotGame(g0, null)));
  const at = (v) => (v && v.$r !== undefined ? old.table[v.$r] : v);
  const gp = at(at(old.root).game).p;
  assert.ok('squads' in gp);
  delete gp.squads;
  const { game: g3 } = restoreGame(old);
  assert.deepEqual(g3.squads, []);
  assert.equal(stateSum(g3), stateSum(g0));
});

test('KI-Partie ohne Verbände: Prüfsumme wie ohne das Paket (kein Schlüssel squads, kein manuell)', () => {
  const g = new Game({ seed: 7 });
  const ais = [new AI(g, 1, 'normal')];
  step(g, 200, ais);
  assert.equal(g.squads.length, 0);
  assert.ok(!('squads' in stateValue(g)));
});
