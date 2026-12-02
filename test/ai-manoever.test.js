// Paket „KI-Manöver und Flanken“: koordinierte Zangenmanöver (2-Wegpunkt-Flanke mit queue: true),
// kontextabhängige Formationen (column / wedge / line) und reparierte mobile Flanken-Überfälle (startRaid)
// in Klassisch und Eroberung. Deterministische Einzeltests ohne lange KI-gegen-KI-Läufe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import {
  FLANK_WAVE_MIN, FLANK_MOBILE_MIN, FLANK_DEF_R, FLANK_ARTY_R,
  FORM_COLUMN_DIST, FORM_LINE_FOES, FORM_LINE_SPREAD,
  RAID_MIN, RAID_MIN_NORMAL, RAID_MAX_GUARDS, RAID_FAR, CQ_HOLD,
} from '../js/data/ai.js';
import { dist, ZONE_FOB_R } from '../js/ai/army/util.js';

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

test('Zangenmanöver (launchWave): spaltet schnelle Flankengruppe mit 2-Wegpunkt-Pfad (queue: true) ab; auf Leicht kein Split', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const z = g.zone;
  const sx = z.x - 1200;
  const sy = z.y;
  const wave = [
    g.spawnUnit('rifleman', 0, sx, sy - 40),
    g.spawnUnit('rifleman', 0, sx, sy - 20),
    g.spawnUnit('at', 0, sx, sy),
    g.spawnUnit('at', 0, sx, sy + 20),
    g.spawnUnit('tank', 0, sx + 20, sy - 20),
    g.spawnUnit('ifv', 0, sx + 20, sy),
    g.spawnUnit('scout', 0, sx + 20, sy + 20),
  ];
  assert.ok(wave.length >= FLANK_WAVE_MIN);

  const cmds = spyIssue(g);
  const s = ai.snapshot();
  const split = ai.launchWave(s, wave, z.x, z.y, { defended: true, enemies: [] });
  assert.equal(split, true, 'Zangenmanöver auf Normal ausgelöst');

  const mainCmd = cmds.find((c) => c.cmd.type === 'attackMove' && !c.cmd.queue && c.cmd.formation !== 'column');
  const leg1 = cmds.find((c) => c.cmd.type === 'attackMove' && !c.cmd.queue && c.cmd.formation === 'column');
  const leg2 = cmds.find((c) => c.cmd.type === 'attackMove' && c.cmd.queue === true);
  assert.ok(mainCmd && leg1 && leg2, 'Hauptangriff + 2-Wegpunkt-Flanke (attackMove + queue:true attackMove)');
  assert.equal(leg1.cmd.formation, 'column', 'Flanken-Anmarsch in Kolonne');
  assert.equal(leg2.cmd.formation, 'line', 'Flanken-Einbruch in Linie');
  assert.deepEqual(leg1.cmd.ids, leg2.cmd.ids, 'beide Wegpunkte für dieselben Flankeneinheiten');
  assert.ok(leg1.cmd.ids.length >= FLANK_MOBILE_MIN, 'genug mobile Flankeneinheiten');

  // Schnellste Fahrzeuge bevorzugt (scout + ifv vor tank/rifleman)
  const flankTypes = leg1.cmd.ids.map((id) => g.getEntity(id).type);
  assert.ok(flankTypes.includes('scout') && flankTypes.includes('ifv'), `erwartet scout & ifv, bekam ${flankTypes.join(',')}`);
  // Echte orderQueue am Ziel-Unit prüfen
  for (const id of leg1.cmd.ids) {
    const u = g.getEntity(id);
    assert.equal(u.orderQueue.length, 1, 'Flankeneinheit hat zweiten Wegpunkt in orderQueue');
  }
  // Seitlicher Versatz quer zur Angriffsachse (y deutlich versetzt)
  assert.ok(Math.abs(leg1.cmd.y - sy) >= 150, `erwartet seitlichen Versatz, bekam dy=${Math.abs(leg1.cmd.y - sy)}`);

  // Auf Leicht: kein Zangensplit
  const gEasy = emptyGame();
  const aiEasy = new AI(gEasy, 0, 'easy');
  const easyWave = [
    gEasy.spawnUnit('rifleman', 0, sx, sy - 20),
    gEasy.spawnUnit('rifleman', 0, sx, sy),
    gEasy.spawnUnit('at', 0, sx, sy + 20),
    gEasy.spawnUnit('tank', 0, sx + 20, sy - 20),
    gEasy.spawnUnit('ifv', 0, sx + 20, sy),
    gEasy.spawnUnit('scout', 0, sx + 20, sy + 20),
  ];
  const easyCmds = spyIssue(gEasy);
  const easySplit = aiEasy.launchWave(aiEasy.snapshot(), easyWave, z.x, z.y, { defended: true, enemies: [] });
  assert.equal(easySplit, false, 'Leicht führt kein Zangenmanöver aus');
  assert.equal(easyCmds.filter((c) => c.cmd.queue).length, 0);
});

test('Zangenmanöver: wechselt deterministisch links/rechts, meidet Verteidigungscluster und zielt auf sichtbare Artillerie', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'hard');
  const z = g.zone;
  const sx = z.x - 1400;
  const sy = z.y;
  const makeWave = () => [
    g.spawnUnit('rifleman', 0, sx, sy - 40),
    g.spawnUnit('rifleman', 0, sx, sy - 20),
    g.spawnUnit('at', 0, sx, sy),
    g.spawnUnit('at', 0, sx, sy + 20),
    g.spawnUnit('ifv', 0, sx + 20, sy - 10),
    g.spawnUnit('scout', 0, sx + 20, sy + 10),
  ];

  const cmds = spyIssue(g);
  const s = ai.snapshot();
  ai.launchWave(s, makeWave(), z.x, z.y, { defended: true, enemies: [] });
  const firstLeg1 = cmds.find((c) => c.cmd.type === 'attackMove' && !c.cmd.queue && c.cmd.formation === 'column');
  assert.ok(firstLeg1);
  const firstSide = Math.sign(firstLeg1.cmd.y - sy);
  assert.notEqual(firstSide, 0);

  // Zweite Welle ohne Verteidigungsbauten wechselt auf die gegenüberliegende Flanke
  cmds.length = 0;
  ai.launchWave(ai.snapshot(), makeWave(), z.x, z.y, { defended: true, enemies: [] });
  const secondLeg1 = cmds.find((c) => c.cmd.type === 'attackMove' && !c.cmd.queue && c.cmd.formation === 'column');
  assert.ok(secondLeg1);
  assert.equal(Math.sign(secondLeg1.cmd.y - sy), -firstSide, 'nächste Welle wechselt deterministisch auf die andere Flanke');

  // Bekannter Verteidigungscluster auf der bevorzugten Seite → KI weicht auf die freie Gegenseite aus
  const prefSign = ai.flankSign;
  const blockY = sy + prefSign * 500;
  const blockX = sx + 1400 * 0.65;
  g.buildings.push(
    { id: 9001, alive: true, built: true, team: 1, type: 'mortar', x: blockX, y: blockY, kind: 'building' },
    { id: 9002, alive: true, built: true, team: 1, type: 'tower', x: blockX + 30, y: blockY, kind: 'building' },
  );
  g.sees = () => true;

  // Sichtbare gegnerische Artillerie hinter dem Ziel → 2. Wegpunkt zielt auf die Artillerie
  const arty = g.spawnUnit('pzh', 1, z.x + 300, z.y - 120);
  assert.ok(dist(arty.x, arty.y, z.x, z.y) <= FLANK_ARTY_R);
  cmds.length = 0;
  ai.launchWave(ai.snapshot(), makeWave(), z.x, z.y, { defended: true, enemies: [] });
  const avoidLeg1 = cmds.find((c) => c.cmd.type === 'attackMove' && !c.cmd.queue && c.cmd.formation === 'column');
  const artyLeg2 = cmds.find((c) => c.cmd.type === 'attackMove' && c.cmd.queue);
  assert.ok(avoidLeg1 && artyLeg2);
  assert.equal(Math.sign(avoidLeg1.cmd.y - sy), -prefSign, 'Flanke meidet bekannte Verteidigungsbauten');
  assert.ok(dist(artyLeg2.cmd.x, artyLeg2.cmd.y, arty.x, arty.y) < 100, '2. Wegpunkt zielt auf sichtbare gegnerische Artillerie');
  assert.ok(FLANK_DEF_R > 0);
});

test('Kontextabhängige Formationen: column bei langem Marsch/Rückzug, wedge beim Durchbruch, line bei Perimeter & offener Linie', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const z = g.zone;
  const farUnits = [
    g.spawnUnit('rifleman', 0, z.x - FORM_COLUMN_DIST - 300, z.y),
    g.spawnUnit('ifv', 0, z.x - FORM_COLUMN_DIST - 260, z.y),
    g.spawnUnit('tank', 0, z.x - FORM_COLUMN_DIST - 220, z.y),
  ];
  const s = ai.snapshot();

  // Langer unbedrängter Anmarsch → column
  assert.equal(ai.pickFormation(s, farUnits, z.x, z.y, { context: 'wave', defended: false, enemies: [] }), 'column');
  // Transit-Kontext → column
  assert.equal(ai.pickFormation(s, farUnits, z.x, z.y, { context: 'transit' }), 'column');
  // Perimeter-Kontext → line
  assert.equal(ai.pickFormation(s, farUnits, z.x, z.y, { context: 'perimeter' }), 'line');
  // Durchbruch in verteidigte Stellung → wedge
  assert.equal(ai.pickFormation(s, farUnits, z.x, z.y, { context: 'wave', defended: true, enemies: [] }), 'wedge');

  // Offene feindliche Linie (≥ FORM_LINE_FOES gestreut, keine statische Verteidigung) → line
  const foes = [];
  for (let i = 0; i < FORM_LINE_FOES; i++) {
    const off = (i - (FORM_LINE_FOES - 1) / 2) * FORM_LINE_SPREAD;
    foes.push(g.spawnUnit('rifleman', 1, z.x, z.y + off));
  }
  assert.equal(ai.pickFormation(ai.snapshot(), farUnits, z.x, z.y, { context: 'wave', defended: true, enemies: foes }), 'line');

  // Verteidigung an FOB (defend) nutzt line
  const home = g.mainFob(0);
  const def1 = g.spawnUnit('rifleman', 0, home.x + 80, home.y);
  const def2 = g.spawnUnit('ifv', 0, home.x + 100, home.y + 30);
  const intr = g.spawnUnit('rifleman', 1, home.x + 180, home.y);
  g.sees = () => true;
  const cmds = spyIssue(g);
  ai.defend(ai.snapshot());
  const defCmd = cmds.find((c) => c.cmd.type === 'attackMove' && c.cmd.ids.includes(def1.id) && c.cmd.ids.includes(def2.id));
  assert.ok(defCmd && intr.alive, 'defend löst aus');
  assert.equal(defCmd.cmd.formation, 'line', 'FOB-Verteidigung nutzt Linie');
});

test('startRaid(): greift ab gesenkter Schwelle (Hard & Normal) mit schnellsten Fahrzeugen über Flanke an, in Klassisch und Eroberung', () => {
  // 1. Klassisch Hard: ab RAID_MIN (6) gegen gemerkte FOB, schnelle Einheiten zuerst, 2-Wegpunkt-Route
  const g = emptyGame();
  const ai = new AI(g, 0, 'hard');
  const z = g.zone;
  const garrison = [];
  for (let i = 0; i < RAID_MIN - 2; i++) garrison.push(g.spawnUnit('rifleman', 0, z.x + i * 20, z.y));
  const fastIfv = g.spawnUnit('ifv', 0, z.x - 40, z.y);
  const fastScout = g.spawnUnit('scout', 0, z.x - 60, z.y);
  garrison.push(fastIfv, fastScout);
  assert.equal(garrison.length, RAID_MIN);

  const off = ZONE_FOB_R + RAID_FAR + 200;
  const enemyFob = { id: 8801, alive: true, built: true, team: 1, type: 'fob', main: false, x: z.x + off, y: z.y, kind: 'building' };
  g.buildings.push(enemyFob);
  g.entities.set(enemyFob.id, enemyFob);
  ai.seenFobs.set(enemyFob.id, enemyFob);

  const cmds = spyIssue(g);
  g.time = 100;
  const left = ai.startRaid(ai.snapshot(), garrison);
  assert.ok(ai.raid && ai.raid.targetId === enemyFob.id, 'Überfall auf gemerkte FOB ausgelöst');
  assert.ok(left.length < garrison.length, 'Räuber aus Besatzung abgezweigt');
  assert.ok(ai.raid.ids.has(fastScout.id) && ai.raid.ids.has(fastIfv.id), 'schnelle Fahrzeuge zuerst gewählt');
  assert.ok(cmds.some((c) => c.cmd.queue === true), 'Überfall nutzt 2-Wegpunkt-Flankenroute');

  // 2. Stark gedecktes Ziel (≥ RAID_MAX_GUARDS) wird übersprungen
  const g2 = emptyGame();
  const ai2 = new AI(g2, 0, 'hard');
  const z2 = g2.zone;
  const gar2 = [];
  for (let i = 0; i < RAID_MIN; i++) gar2.push(g2.spawnUnit('ifv', 0, z2.x + i * 20, z2.y));
  const guarded = { id: 8802, alive: true, built: true, team: 1, type: 'fob', main: false, x: z2.x + off, y: z2.y, kind: 'building' };
  g2.buildings.push(guarded);
  g2.entities.set(guarded.id, guarded);
  ai2.seenFobs.set(guarded.id, guarded);
  for (let i = 0; i < RAID_MAX_GUARDS; i++) g2.spawnUnit('tank', 1, guarded.x + i * 20, guarded.y);
  g2.sees = () => true;
  g2.time = 100;
  ai2.startRaid(ai2.snapshot(), gar2);
  assert.equal(ai2.raid, null, 'stark gedeckte FOB wird nicht überfallen');

  // 3. Normal: verkleinerter Überfall ab RAID_MIN_NORMAL; Leicht: nie
  const g3 = emptyGame();
  const aiNorm = new AI(g3, 0, 'normal');
  const z3 = g3.zone;
  const gar3 = [];
  for (let i = 0; i < RAID_MIN_NORMAL; i++) gar3.push(g3.spawnUnit('ifv', 0, z3.x + i * 20, z3.y));
  const fob3 = { id: 8803, alive: true, built: true, team: 1, type: 'fob', main: false, x: z3.x + off, y: z3.y, kind: 'building' };
  g3.buildings.push(fob3);
  g3.entities.set(fob3.id, fob3);
  aiNorm.seenFobs.set(fob3.id, fob3);
  g3.time = 100;
  aiNorm.startRaid(aiNorm.snapshot(), gar3);
  assert.ok(aiNorm.raid && aiNorm.raid.targetId === fob3.id, 'Normal startet verkleinerten Überfall ab RAID_MIN_NORMAL');

  const aiEasy = new AI(g3, 0, 'easy');
  aiEasy.seenFobs.set(fob3.id, fob3);
  aiEasy.startRaid(aiEasy.snapshot(), gar3);
  assert.equal(aiEasy.raid, null, 'Leicht startet keine Überfälle');

  // 4. Eroberung (conquestArmy): startet Überfall aus dem Reservepool gegen offene feindliche FOB
  const gc = emptyGame({ conquest: true, players: 2 });
  const aic = new AI(gc, 0, 'hard');
  const fOwn = gc.conquest.flags[5];
  fOwn.owner = 0;
  fOwn.capTeam = 0;
  fOwn.p = 1;
  for (let i = 0; i < CQ_HOLD + RAID_MIN; i++) {
    gc.spawnUnit(i < CQ_HOLD ? 'rifleman' : 'ifv', 0, fOwn.x + i * 18, fOwn.y);
  }
  const cqFob = { id: 8804, alive: true, built: true, team: 1, type: 'fob', main: false, x: gc.conquest.flags[10].x, y: gc.conquest.flags[10].y, kind: 'building' };
  gc.buildings.push(cqFob);
  gc.entities.set(cqFob.id, cqFob);
  aic.seenFobs.set(cqFob.id, cqFob);
  gc.time = 100;
  aic.conquestArmy(aic.snapshot());
  assert.ok(aic.raid && aic.raid.targetId === cqFob.id, 'Eroberung startet Flanken-Überfall gegen feindliche FOB');
});
