// Paket „KI-Truppentransport“: mechanisierte Infanterie (IFV), Hubschrauber-Luftlandung (Transporter),
// C-130-Fallschirmjäger im Spätspiel auf Schwer sowie Sicherheits-Timeouts gegen hängende Einsteiger/Passagiere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { CITY } from '../js/data/city.js';
import { UNITS } from '../js/data/units.js';
import {
  MECH_MIN_DIST, MECH_DISMOUNT_DIST, MECH_EMERGENCY_HP,
  HELI_MIN_SQUAD, HELI_MAX_SQUAD, HELI_ASSAULT_ARMY, HELI_EMERGENCY_HP,
  PARA_MIN_ARMY, PARA_MIN_SQUAD,
  BOARD_TIMEOUT, TRANSPORT_MAX_HOLD,
} from '../js/data/ai.js';
import { dist } from '../js/ai/army/util.js';

BALANCE.slotCap = 1000;

function emptyGame(opts = {}) {
  const g = new Game({ seed: 3, ...opts });
  for (const u of g.units) u.alive = false;
  g.units.length = 0;
  if (g.conquest) {
    for (const f of g.conquest.flags) {
      f.owner = -1;
      f.capTeam = -1;
      f.p = 0;
      f.contested = false;
      f.counts.fill(0);
    }
  }
  return g;
}

function spyIssue(g) {
  const cmds = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    const res = orig(team, cmd);
    if (res?.ok) cmds.push({ team, cmd });
    return res;
  };
  return cmds;
}

function findPassable(g, x0, y0) {
  for (let r = 0; r < 500; r += 32) {
    for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
      const x = x0 + dx;
      const y = y0 + dy;
      if (g.grid.passable(g.grid.toCell(x), g.grid.toCell(y), 0)) return { x, y };
    }
  }
  return { x: x0, y: y0 };
}

function runSteps(g, secs, dt = 0.05) {
  for (let i = 0; i < Math.ceil(secs / dt); i++) g.update(dt);
}

test('Mechanisierte Infanterie (IFV): lange Welle sitzt auf, fährt vor Ziel und setzt in sicherem Abstand ab', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const home = g.mainFob(0);
  const start = findPassable(g, home.x + 200, home.y);
  const target = findPassable(g, g.zone.x, g.zone.y);
  assert.ok(dist(start.x, start.y, target.x, target.y) >= MECH_MIN_DIST, 'Abstand zum Ziel >= MECH_MIN_DIST');

  const ifv = g.spawnUnit('ifv', 0, start.x, start.y);
  const flamer = g.spawnUnit('flamer', 0, start.x + 25, start.y);
  const at = g.spawnUnit('at', 0, start.x - 25, start.y);
  const rifles = [];
  for (let i = 0; i < 5; i++) rifles.push(g.spawnUnit('rifleman', 0, start.x + 15 * (i - 2), start.y + 25));
  const tank = g.spawnUnit('tank', 0, start.x, start.y - 30);

  const cmds = spyIssue(g);
  const wave = [ifv, flamer, at, ...rifles, tank];
  ai.launchWave(ai.snapshot(), wave, target.x, target.y);

  const boardCmd = cmds.find((c) => c.cmd.type === 'board' && c.cmd.heliId === ifv.id);
  assert.ok(boardCmd, 'Infanterie bekommt board-Befehl in den IFV');
  assert.equal(boardCmd.cmd.ids.length, UNITS.ifv.seats, 'maximal ifv.def.seats (6) Soldaten sitzen auf');
  assert.ok(boardCmd.cmd.ids.includes(flamer.id), 'Flammenwerfer wird bevorzugt aufgesessen');
  assert.ok(boardCmd.cmd.ids.includes(at.id), 'PAK-Soldat wird bevorzugt aufgesessen');
  assert.ok(ai.transports.has(ifv.id), 'IFV-Mission in ai.transports registriert');

  const m = ai.transports.get(ifv.id);
  const dropDist = dist(m.dropX, m.dropY, target.x, target.y);
  assert.ok(dropDist >= MECH_DISMOUNT_DIST - 100 && dropDist <= MECH_DISMOUNT_DIST + 120, `Absitzpunkt in sicherem Abstand (${Math.round(dropDist)} px)`);

  // Einsteigen simulieren und manageTransports aufrufen -> dropoff
  runSteps(g, 5);
  assert.equal(ifv.passengers.length, UNITS.ifv.seats, 'alle 6 Passagiere sind eingestiegen');
  cmds.length = 0;
  ai.manageTransports(ai.snapshot());
  const dropCmd = cmds.find((c) => c.cmd.type === 'dropoff' && c.cmd.ids.includes(ifv.id));
  assert.ok(dropCmd, 'voll beladener IFV erhält dropoff-Befehl zum sicheren Absitzpunkt');
  assert.equal(ifv.order.type, 'dropoff');

  // Kurze Distanz (< MECH_MIN_DIST) und Leicht: kein Mechanisieren
  const gShort = emptyGame();
  const aiShort = new AI(gShort, 0, 'normal');
  const pShort = findPassable(gShort, gShort.zone.x - 400, gShort.zone.y);
  const ifvS = gShort.spawnUnit('ifv', 0, pShort.x, pShort.y);
  const r1 = gShort.spawnUnit('rifleman', 0, pShort.x + 20, pShort.y);
  const r2 = gShort.spawnUnit('rifleman', 0, pShort.x - 20, pShort.y);
  const cmdsShort = spyIssue(gShort);
  aiShort.launchWave(aiShort.snapshot(), [ifvS, r1, r2], gShort.zone.x, gShort.zone.y);
  assert.equal(cmdsShort.some((c) => c.cmd.type === 'board'), false, 'bei kurzer Distanz kein Aufsitzen');

  const gEasy = emptyGame();
  const aiEasy = new AI(gEasy, 0, 'easy');
  const homeE = gEasy.mainFob(0);
  const pE = findPassable(gEasy, homeE.x + 200, homeE.y);
  const ifvE = gEasy.spawnUnit('ifv', 0, pE.x, pE.y);
  const re1 = gEasy.spawnUnit('rifleman', 0, pE.x + 20, pE.y);
  const re2 = gEasy.spawnUnit('rifleman', 0, pE.x - 20, pE.y);
  const cmdsEasy = spyIssue(gEasy);
  aiEasy.launchWave(aiEasy.snapshot(), [ifvE, re1, re2], gEasy.zone.x, gEasy.zone.y);
  assert.equal(cmdsEasy.some((c) => c.cmd.type === 'board'), false, 'auf Leicht kein Mechanisieren');
});

test('IFV Not-Absitzen: bei schwerem Schaden oder Erreichen des Zielgebiets werden Passagiere sofort abgesetzt', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'hard');
  const p = findPassable(g, g.zone.x - 1000, g.zone.y);
  const ifv = g.spawnUnit('ifv', 0, p.x, p.y);
  const pax = [];
  for (let i = 0; i < 3; i++) {
    const r = g.spawnUnit('rifleman', 0, p.x, p.y);
    r.alive = false;
    ifv.passengers.push(r);
    pax.push(r);
  }
  g.units = g.units.filter((u) => u.alive);
  ai.transports.set(ifv.id, {
    kind: 'ifv',
    tx: g.zone.x,
    ty: g.zone.y,
    dropX: g.zone.x - MECH_DISMOUNT_DIST,
    dropY: g.zone.y,
    riders: new Set(),
    phase: 'transit',
    t0: 0,
    transitT0: 0,
  });
  g.issue(0, { type: 'dropoff', ids: [ifv.id], x: g.zone.x - MECH_DISMOUNT_DIST, y: g.zone.y });

  // Schwerer Schaden (< MECH_EMERGENCY_HP) -> sofortiges dropoff an aktueller Position
  ifv.hp = Math.floor(ifv.maxHp * (MECH_EMERGENCY_HP - 0.1));
  const cmds = spyIssue(g);
  ai.manageTransports(ai.snapshot());
  const emg = cmds.find((c) => c.cmd.type === 'dropoff' && c.cmd.ids.includes(ifv.id));
  assert.ok(emg, 'schwer beschädigter IFV löst Not-Absitzen aus');
  assert.ok(dist(emg.cmd.x, emg.cmd.y, ifv.x, ifv.y) < 5, 'Not-Absitzen an aktueller IFV-Position');

  // Nach kurzem Update sind alle Passagiere lebendig am Boden
  runSteps(g, 1);
  assert.equal(ifv.passengers.length, 0, 'keine Passagiere mehr im IFV');
  assert.ok(pax.every((r) => r.alive), 'alle 3 Infanteristen abgesessen und lebendig');
});

test('Hubschrauber-Luftlandung (Transporter): lädt Trupp für ungedeckte Eroberungsflagge und meidet Flugabwehr', () => {
  const g = emptyGame({ conquest: true, players: 2 });
  const ai = new AI(g, 0, 'hard');
  const home = g.mainFob(0);
  const hp = findPassable(g, home.x + 150, home.y);
  const heli = g.spawnUnit('transporter', 0, hp.x, hp.y);

  // Genug Kampfeinheiten (HELI_ASSAULT_ARMY) inkl. freier Infanterie nahe HQ
  for (let i = 0; i < HELI_ASSAULT_ARMY; i++) {
    g.spawnUnit(i < 5 ? 'rifleman' : 'tank', 0, hp.x + (i % 4) * 20, hp.y + Math.floor(i / 4) * 20);
  }

  // Flagge 0 in Reichweite des Transporters als unverteidigtes neutrales Ziel (alle anderen dem Team 0 geben)
  const targetFlag = g.conquest.flags.slice().sort((a, b) => dist(a.x, a.y, hp.x, hp.y) - dist(b.x, b.y, hp.x, hp.y))[0];
  for (const f of g.conquest.flags) if (f !== targetFlag) f.owner = 0;

  // Zuerst: feindliche SAM deckt targetFlag -> keine Luftlandung
  const sam = g.spawnUnit('sam', 1, targetFlag.x + 50, targetFlag.y);
  g.fog[0].mark(sam.x, sam.y, 400);
  const cmds = spyIssue(g);
  ai.heliAssault(ai.snapshot());
  assert.equal(cmds.some((c) => c.cmd.type === 'board'), false, 'bei feindlicher Flugabwehr an der Landezone keine Luftlandung');

  // SAM entfernen -> Luftlandung startet
  sam.alive = false;
  ai.heliAssault(ai.snapshot());
  const boardCmd = cmds.find((c) => c.cmd.type === 'board' && c.cmd.heliId === heli.id);
  assert.ok(boardCmd, 'Transporthubschrauber lädt Luftlandegruppe');
  assert.ok(boardCmd.cmd.ids.length >= HELI_MIN_SQUAD && boardCmd.cmd.ids.length <= HELI_MAX_SQUAD, 'Truppgröße im erlaubten Bereich');
  assert.ok(ai.transports.has(heli.id), 'Hubschrauber-Mission registriert');

  // Einsteigen simulieren -> dropoff zur Flagge
  runSteps(g, 5);
  assert.ok(heli.passengers.length >= HELI_MIN_SQUAD, 'Luftlandegruppe ist eingestiegen');
  cmds.length = 0;
  ai.manageTransports(ai.snapshot());
  const dropCmd = cmds.find((c) => c.cmd.type === 'dropoff' && c.cmd.ids.includes(heli.id));
  assert.ok(dropCmd, 'beladener Hubschrauber startet dropoff zur ungedeckten Flagge');
  assert.ok(dist(dropCmd.cmd.x, dropCmd.cmd.y, targetFlag.x, targetFlag.y) < 120, 'Absetzpunkt liegt an der Zielflagge');

  // Not-Absitzen bei schwerem Schaden am Hubschrauber
  heli.hp = Math.floor(heli.maxHp * (HELI_EMERGENCY_HP - 0.1));
  cmds.length = 0;
  ai.manageTransports(ai.snapshot());
  const emg = cmds.find((c) => c.cmd.type === 'dropoff' && c.cmd.ids.includes(heli.id));
  assert.ok(emg && dist(emg.cmd.x, emg.cmd.y, heli.x, heli.y) < 5, 'beschädigter Transporthubschrauber setzt sofort ab');
});

test('C-130 Fallschirmjäger (Schwer Spätspiel): Ausbildung nur bei Überschuss, Laden und paradrop hinter Linien abseits AA', () => {
  const g = emptyGame({ conquest: true, players: 2 });
  const ai = new AI(g, 0, 'hard');
  const home = g.mainFob(0);
  const p = findPassable(g, home.x + 200, home.y);

  // Vor c130From passiert nichts
  g.time = CITY.ai.c130From.hard - 60;
  const c130 = g.spawnUnit('c130', 0, p.x, p.y);
  c130.parked = true;
  c130.jet = { home: home.id, phase: 'parked', ready: true, slot: 0 };
  for (let i = 0; i < PARA_MIN_ARMY; i++) {
    g.spawnUnit(i < 6 ? 'rifleman' : 'tank', 0, p.x + (i % 5) * 20, p.y + Math.floor(i / 5) * 20);
  }
  const enemyFlag = g.conquest.flags[g.conquest.flags.length - 1];
  enemyFlag.owner = 1;
  for (const f of g.conquest.flags) if (f !== enemyFlag) f.owner = 0;

  const cmds = spyIssue(g);
  ai.paratroops(ai.snapshot());
  assert.equal(cmds.length, 0, 'vor c130From kein Fallschirm-Einsatz');

  // Im Spätspiel (>= c130From): AA auf enemyFlag blockiert
  g.time = CITY.ai.c130From.hard + 10;
  const sam = g.spawnUnit('sam', 1, enemyFlag.x, enemyFlag.y);
  g.fog[0].mark(sam.x, sam.y, 400);
  ai.paratroops(ai.snapshot());
  assert.equal(cmds.some((c) => c.cmd.type === 'board'), false, 'keine Beladung wenn einzige Zielflagge unter AA liegt');

  // AA weg -> Infanterie steigt ein
  sam.alive = false;
  ai.paratroops(ai.snapshot());
  const boardCmd = cmds.find((c) => c.cmd.type === 'board' && c.cmd.heliId === c130.id);
  assert.ok(boardCmd, 'C-130 lädt Fallschirmjäger ein');
  assert.ok(boardCmd.cmd.ids.length >= PARA_MIN_SQUAD, 'mindestens PARA_MIN_SQUAD Fallschirmjäger');

  // Einsteigen abschließen -> manageTransports schickt paradrop
  for (const id of boardCmd.cmd.ids) {
    const u = g.getEntity(id);
    u.alive = false;
    c130.passengers.push(u);
  }
  cmds.length = 0;
  ai.manageTransports(ai.snapshot());
  const dropCmd = cmds.find((c) => c.cmd.type === 'paradrop' && c.cmd.ids.includes(c130.id));
  assert.ok(dropCmd, 'beladene C-130 erhält paradrop-Befehl');
  assert.ok(dist(dropCmd.cmd.x, dropCmd.cmd.y, enemyFlag.x, enemyFlag.y) < 120, 'paradrop zielt auf unverteidigte feindliche Flagge');

  // Normal-KI führt keine C-130-Fallschirmjäger aus
  const aiNorm = new AI(g, 0, 'normal');
  assert.equal(CITY.ai.c130From.normal, null, 'c130From auf Normal deaktiviert');
  cmds.length = 0;
  aiNorm.paratroops(aiNorm.snapshot());
  assert.equal(cmds.length, 0, 'Normal-KI startet keine C-130-Operation');
});

test('Sicherheits-Timeouts: hängende board-Befehle und gefangene Passagiere werden zuverlässig aufgelöst', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'hard');
  const p = findPassable(g, g.zone.x - 500, g.zone.y);
  const ifv = g.spawnUnit('ifv', 0, p.x, p.y);
  const stuck = g.spawnUnit('rifleman', 0, p.x + 200, p.y);

  // 1. Einheit hängt im Befehl board über BOARD_TIMEOUT hinaus
  g.issue(0, { type: 'board', ids: [stuck.id], heliId: ifv.id });
  assert.equal(stuck.order.type, 'board');
  g.time = 100;
  ai.manageTransports(ai.snapshot());
  assert.equal(stuck.order.type, 'board', 'innerhalb BOARD_TIMEOUT bleibt board aktiv');
  g.time = 100 + BOARD_TIMEOUT + 1;
  ai.manageTransports(ai.snapshot());
  assert.equal(stuck.order.type, 'idle', 'nach BOARD_TIMEOUT wird hängender board-Befehl abgebrochen');

  // 2. Passagiere sitzen über TRANSPORT_MAX_HOLD im Fahrzeug fest -> zwangsweises Absetzen
  const pax = g.spawnUnit('rifleman', 0, p.x, p.y);
  pax.alive = false;
  ifv.passengers.push(pax);
  g.issue(0, { type: 'dropoff', ids: [ifv.id], x: g.zone.x + 2000, y: g.zone.y });
  g.time = 200;
  ai.manageTransports(ai.snapshot());
  g.time = 200 + TRANSPORT_MAX_HOLD + 1;
  const cmds = spyIssue(g);
  ai.manageTransports(ai.snapshot());
  const forced = cmds.find((c) => c.cmd.type === 'dropoff' && c.cmd.ids.includes(ifv.id));
  assert.ok(forced && dist(forced.cmd.x, forced.cmd.y, ifv.x, ifv.y) < 5, 'nach TRANSPORT_MAX_HOLD werden Passagiere zwangsweise abgesetzt');

  // 3. restoreMemory ergänzt fehlende Transport-Maps aus älteren Spielständen
  ai.transports = undefined;
  ai.boardSince = undefined;
  ai.cargoSince = undefined;
  ai.restoreMemory();
  assert.ok(ai.transports instanceof Map && ai.boardSince instanceof Map && ai.cargoSince instanceof Map, 'restoreMemory stellt Transport-Maps wieder her');
});
