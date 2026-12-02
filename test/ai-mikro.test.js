// Paket „KI-Einheiten-Mikro“: Scharfschützen-Mikro (prone / Deckung / Ausweichen), Bergepanzer-Begleitung,
// HP-Rückzug für teure Fahrzeuge und verwundete Infanterie, intelligentes Räumen (ungarrison) und
// Fokusfeuer auf Hochwertziele sowie besetzte Häuser. Deterministische Einzeltests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import {
  ESCORT_TYPES, ESCORT_DIST,
  SNIPER_DANGER,
  RETREAT_HP, RETREAT_INF_HP, RETREAT_HP_BACK,
  UNGARRISON_HP,
  FOCUS_MAX, FOCUS_HOUSE_MAX,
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
  for (let r = 0; r < 400; r += 32) {
    for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
      const x = x0 + dx;
      const y = y0 + dy;
      if (g.grid.passable(g.grid.toCell(x), g.grid.toCell(y), 0)) return { x, y };
    }
  }
  return { x: x0, y: y0 };
}

test('Scharfschützen-Mikro: legt sich bei guter Schussweite hin, bleibt aus Frontalwellen heraus und weicht nahen Gegnern aus', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const z = g.zone;
  const p = findPassable(g, z.x - 100, z.y);
  const sniper = g.spawnUnit('sniper', 0, p.x, p.y);
  const foe = g.spawnUnit('rifleman', 1, p.x + 360, p.y); // innerhalb 480 px Reichweite, außerhalb SNIPER_DANGER (220 px)
  g.fog[0].mark(foe.x, foe.y, 400);

  const cmds = spyIssue(g);
  ai.sniperMicro(ai.snapshot());

  assert.equal(sniper.prone, true, 'Scharfschütze legt sich bei guter Schussweite hin');
  assert.ok(cmds.some((c) => c.cmd.type === 'sniper' && c.cmd.prone === true && c.cmd.ids.includes(sniper.id)), 'Befehl sniper mit prone:true gesendet');

  // Frontalwelle (army) zieht den Scharfschützen nicht mit in den Keil
  const base = g.mainFob(0);
  for (let i = 0; i < 6; i++) g.spawnUnit('tank', 0, base.x + 150 + i * 20, base.y);
  const sniperBase = g.spawnUnit('sniper', 0, base.x + 160, base.y + 40);
  ai.army(ai.snapshot());
  assert.equal(sniperBase.order.type, 'idle', 'Scharfschütze wird nicht mit der Frontalwelle vorgeschickt');

  // Gegner kommt zu nah (< SNIPER_DANGER): Scharfschütze weicht zurück
  foe.x = sniper.x + SNIPER_DANGER - 60;
  foe.y = sniper.y;
  g.fog[0].mark(foe.x, foe.y, 400);
  cmds.length = 0;
  ai.sniperMicro(ai.snapshot());
  const flee = cmds.find((c) => c.cmd.type === 'move' && c.cmd.ids.includes(sniper.id));
  assert.ok(flee, 'bedrängter Scharfschütze bekommt Ausweichbefehl');
  assert.ok(dist(flee.cmd.x, flee.cmd.y, foe.x, foe.y) > dist(sniper.x, sniper.y, foe.x, foe.y), 'Ausweichpunkt liegt weiter weg vom Gegner');
});

test('Bergepanzer-Begleitung: recovery steht in ESCORT_TYPES, folgt Panzern und bricht laufende Reparaturen nicht ab', () => {
  assert.ok(ESCORT_TYPES.includes('recovery'), 'recovery in ESCORT_TYPES enthalten');

  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const z = g.zone;
  const home = g.mainFob(0);
  const rec = g.spawnUnit('recovery', 0, home.x + 80, home.y);
  const t1 = g.spawnUnit('tank', 0, z.x, z.y);
  const t2 = g.spawnUnit('ifv', 0, z.x + 40, z.y);
  assert.ok(dist(rec.x, rec.y, t1.x, t1.y) > ESCORT_DIST);

  const cmds = spyIssue(g);
  ai.escort(ai.snapshot());
  const mv = cmds.find((c) => c.cmd.type === 'move' && c.cmd.ids.includes(rec.id));
  assert.ok(mv, 'untätiger Bergepanzer rückt den gepanzerten Einheiten nach');
  assert.ok(dist(mv.cmd.x, mv.cmd.y, (t1.x + t2.x) / 2, (t1.y + t2.y) / 2) < 10, 'Ziel ist der Fahrzeug-Schwerpunkt');

  // Steht ein beschädigtes Fahrzeug in pickupRange, wird der Bergepanzer nicht abgezogen
  const g2 = emptyGame();
  const ai2 = new AI(g2, 0, 'normal');
  const home2 = g2.mainFob(0);
  const rec2 = g2.spawnUnit('recovery', 0, home2.x + 80, home2.y);
  const hurt = g2.spawnUnit('tank', 0, rec2.x + UNITS.recovery.pickupRange - 20, rec2.y);
  hurt.hp = hurt.maxHp * 0.5;
  g2.spawnUnit('tank', 0, g2.zone.x, g2.zone.y);
  g2.spawnUnit('tank', 0, g2.zone.x + 40, g2.zone.y);
  const cmds2 = spyIssue(g2);
  ai2.escort(ai2.snapshot());
  assert.equal(cmds2.filter((c) => c.cmd.ids?.includes(rec2.id)).length, 0, 'Bergepanzer mit beschädigtem Fahrzeug in pickupRange bleibt zur Reparatur');
});

test('HP-Rückzug: schwer beschädigte teure Fahrzeuge ziehen zu Bergepanzer/Fabrikhalle ab und kehren ab 75 % HP zurück', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const z = g.zone;
  const recPos = findPassable(g, z.x - 600, z.y);
  const rec = g.spawnUnit('recovery', 0, recPos.x, recPos.y);
  const tank = g.spawnUnit('tank', 0, z.x, z.y);
  const pzh = g.spawnUnit('pzh', 0, z.x - 100, z.y + 80);
  tank.hp = tank.maxHp * (RETREAT_HP - 0.1);
  pzh.hp = pzh.maxHp * (RETREAT_HP - 0.1);
  g.issue(0, { type: 'attackMove', ids: [tank.id], x: z.x + 300, y: z.y });

  const cmds = spyIssue(g);
  ai.retreat(ai.snapshot());

  assert.ok(ai.hpRetreat.has(tank.id), 'beschädigter Panzer im HP-Rückzug vorgemerkt');
  assert.ok(ai.hpRetreat.has(pzh.id), 'beschädigte PzH im HP-Rückzug vorgemerkt');
  const tankMv = cmds.find((c) => c.cmd.type === 'move' && c.cmd.ids.includes(tank.id));
  const pzhMv = cmds.find((c) => c.cmd.type === 'move' && c.cmd.ids.includes(pzh.id));
  assert.ok(tankMv && dist(tankMv.cmd.x, tankMv.cmd.y, rec.x, rec.y) < 120, 'Panzer zieht Richtung Bergepanzer ab');
  assert.ok(pzhMv && dist(pzhMv.cmd.x, pzhMv.cmd.y, rec.x, rec.y) < 120, 'PzH zieht Richtung Bergepanzer ab');

  // Bei 60 % HP (< RETREAT_HP_BACK 75 %) bleibt der Panzer noch im HP-Rückzug
  tank.hp = tank.maxHp * 0.6;
  ai.retreat(ai.snapshot());
  assert.ok(ai.hpRetreat.has(tank.id), 'unter RETREAT_HP_BACK bleibt der Panzer im Rückzug');

  // Ab RETREAT_HP_BACK (75 %) wird der Panzer wieder freigegeben
  tank.hp = tank.maxHp * RETREAT_HP_BACK;
  ai.retreat(ai.snapshot());
  assert.equal(ai.hpRetreat.has(tank.id), false, 'ab RETREAT_HP_BACK kehrt der Panzer ins Gefecht zurück');

  // Verwundete Infanterie zieht zu einem Sanitäter ab
  const med = g.spawnUnit('medic', 0, recPos.x, recPos.y + 60);
  const inf = g.spawnUnit('rifleman', 0, z.x, z.y + 40);
  inf.hp = inf.maxHp * (RETREAT_INF_HP - 0.1);
  cmds.length = 0;
  ai.retreat(ai.snapshot());
  assert.ok(ai.hpRetreat.has(inf.id), 'verwundete Infanterie im HP-Rückzug');
  const infMv = cmds.find((c) => c.cmd.type === 'move' && c.cmd.ids.includes(inf.id));
  assert.ok(infMv && dist(infMv.cmd.x, infMv.cmd.y, med.x, med.y) < 120, 'verwundete Infanterie zieht zum Sanitäter ab');

  // Bei Basis-Alarm kein neuer HP-Rückzug
  const home = g.mainFob(0);
  const alarmTank = g.spawnUnit('tank', 0, z.x + 100, z.y);
  alarmTank.hp = alarmTank.maxHp * 0.2;
  const invader = g.spawnUnit('rifleman', 1, home.x + 80, home.y);
  g.fog[0].mark(invader.x, invader.y, 400);
  ai.retreat(ai.snapshot());
  assert.equal(ai.hpRetreat.has(alarmTank.id), false, 'bei Basis-Alarm kein HP-Rückzug');
});

test('Intelligentes Räumen (ungarrison): beschossenes Haus unter 25 % HP wird geräumt; in der Eroberung auch sichere Hinterland-Häuser', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const house = g.houses.find((h) => h.alive);
  assert.ok(house, 'Stadthaus auf der Karte vorhanden');
  const r1 = g.spawnUnit('rifleman', 0, house.x, house.y);
  const r2 = g.spawnUnit('rifleman', 0, house.x + 10, house.y);
  r1.house = house.id;
  r2.house = house.id;
  house.team = 0;
  house.occupants = [r1, r2];

  // Intaktes Haus (50 % HP) unter Beschuss bleibt besetzt
  house.hp = house.maxHp * 0.5;
  house.lastHitTime = g.time;
  ai.ungarrisonSmart(ai.snapshot());
  assert.equal(house.occupants.length, 2, 'Haus über UNGARRISON_HP wird nicht geräumt');

  // Einsturzgefährdetes Haus (< 25 % HP) unter Beschuss wird sofort geräumt
  house.hp = house.maxHp * (UNGARRISON_HP - 0.05);
  house.lastHitTime = g.time;
  const cmds = spyIssue(g);
  ai.ungarrisonSmart(ai.snapshot());
  assert.ok(cmds.some((c) => c.cmd.type === 'ungarrison'), 'ungarrison-Befehl für einsturzgefährdetes Haus gesendet');
  assert.equal(house.occupants.length, 0, 'Besatzung hat das brennende Haus verlassen');
  assert.ok(!r1.house && !r2.house, 'Soldaten sind nicht mehr im Haus');

  // Einsturzgefährdeter eigener Turm unter Beschuss wird ebenfalls geräumt
  const home = g.mainFob(0);
  const tower = g.spawnBuilding('tower', 0, home.cx + 6, home.cy, { built: true });
  const tr = g.spawnUnit('rifleman', 0, tower.x, tower.y);
  tr.house = tower.id;
  tower.occupants = [tr];
  tower.hp = tower.maxHp * (UNGARRISON_HP - 0.05);
  tower.lastHitTime = g.time;
  ai.ungarrisonSmart(ai.snapshot());
  assert.equal(tower.occupants.length, 0, 'einsturzgefährdeter Turm unter Beschuss wird geräumt');
  assert.ok(!tr.house, 'Turmbesatzung hat den Turm verlassen');

  // Eroberung: Haus auf gesicherter Hinterland-Flagge (alle Nachbarflaggen eigen, kein Gegner in Nähe) wird geräumt
  const gc = emptyGame({ conquest: true, players: 2 });
  const aic = new AI(gc, 0, 'normal');
  const cq = gc.conquest;
  // Ecke (0,0) = Flagge 0 und alle angrenzenden Flaggen gehören Team 0; ferne Flagge 15 gehört Team 1
  for (const f of cq.flags) {
    f.owner = 0;
    f.p = 1;
    f.contested = false;
  }
  cq.flags[cq.flags.length - 1].owner = 1;
  const rearFlag = cq.flags[0];
  let rearHouse = gc.houses.find((h) => h.alive && dist(h.x, h.y, rearFlag.x, rearFlag.y) < cq.size * 0.45);
  if (!rearHouse) {
    rearHouse = gc.houses.find((h) => h.alive);
    rearHouse.x = rearFlag.x;
    rearHouse.y = rearFlag.y;
  }
  const guard = gc.spawnUnit('rifleman', 0, rearHouse.x, rearHouse.y);
  guard.house = rearHouse.id;
  rearHouse.team = 0;
  rearHouse.occupants = [guard];
  rearHouse.hp = rearHouse.maxHp;

  const cqCmds = spyIssue(gc);
  aic.ungarrisonSmart(aic.snapshot());
  assert.ok(cqCmds.some((c) => c.cmd.type === 'ungarrison'), 'Hinterland-Haus in der Eroberung wird geräumt');
  assert.equal(rearHouse.occupants.length, 0, 'Soldat verlässt das Hinterland-Haus und schließt sich wieder der Armee an');
  assert.ok(!guard.house);
});

test('Fokusfeuer: gezielte attack-Befehle auf Kommandeur/FOB-LKW/Artillerie und Flammenwerfer/Panzer gegen besetzte Häuser', () => {
  const g = emptyGame();
  const ai = new AI(g, 0, 'normal');
  const z = g.zone;
  const p = findPassable(g, z.x, z.y);

  // 6 eigene Einheiten nahe einem gegnerischen Kommandeur: höchstens FOCUS_MAX (4) erhalten Fokus-Befehl
  const squad = [];
  for (let i = 0; i < 6; i++) squad.push(g.spawnUnit('rifleman', 0, p.x + i * 18, p.y));
  const foeCmd = g.spawnUnit('commander', 1, p.x + 220, p.y);
  const foeFob = g.spawnUnit('fobTruck', 1, p.x + 240, p.y + 40);
  g.fog[0].mark(foeCmd.x, foeCmd.y, 500);

  const cmds = spyIssue(g);
  ai.focusFire(ai.snapshot());

  const cmdAtk = cmds.find((c) => c.cmd.type === 'attack' && c.cmd.targetId === foeCmd.id);
  const fobAtk = cmds.find((c) => c.cmd.type === 'attack' && c.cmd.targetId === foeFob.id);
  assert.ok(cmdAtk, 'Kommandeur erhält Fokusfeuer');
  assert.equal(cmdAtk.cmd.ids.length, FOCUS_MAX, `höchstens FOCUS_MAX (${FOCUS_MAX}) Einheiten auf dasselbe Hochwertziel`);
  assert.ok(fobAtk, 'übrige Einheiten fokussieren das nächste Hochwertziel (fobTruck)');

  // Gegnerisches besetztes Haus: Flammenwerfer und Panzer werden bevorzugt, Schützen nicht
  const g2 = emptyGame();
  const ai2 = new AI(g2, 0, 'normal');
  const house = g2.houses.find((h) => h.alive);
  const occ = g2.spawnUnit('rifleman', 1, house.x, house.y);
  occ.house = house.id;
  house.team = 1;
  house.occupants = [occ];
  g2.fog[0].mark(house.x, house.y, 600);

  const flamer = g2.spawnUnit('flamer', 0, house.x - 180, house.y);
  const tank = g2.spawnUnit('tank', 0, house.x - 200, house.y + 20);
  const rifle = g2.spawnUnit('rifleman', 0, house.x - 120, house.y); // näher, aber kein Anti-Haus-Spezialist

  const cmds2 = spyIssue(g2);
  ai2.focusFire(ai2.snapshot());
  const houseAtk = cmds2.find((c) => c.cmd.type === 'attack' && c.cmd.targetId === house.id);
  assert.ok(houseAtk, 'besetztes gegnerisches Haus erhält gezielten Angriff');
  assert.equal(houseAtk.cmd.ids[0], flamer.id, 'Flammenwerfer hat Vorrang vor anderen Einheiten');
  assert.ok(houseAtk.cmd.ids.includes(tank.id), 'Panzer (hoher damage.struct) wird ebenfalls angesetzt');
  assert.ok(!houseAtk.cmd.ids.includes(rifle.id), 'normaler Schütze wird nicht für Haus-Fokusfeuer abgezogen');
  assert.ok(houseAtk.cmd.ids.length <= FOCUS_HOUSE_MAX);

  // Auf Leicht kein Fokusfeuer
  const gEasy = emptyGame();
  const aiEasy = new AI(gEasy, 0, 'easy');
  gEasy.spawnUnit('rifleman', 0, p.x, p.y);
  const easyCmd = gEasy.spawnUnit('commander', 1, p.x + 150, p.y);
  gEasy.fog[0].mark(easyCmd.x, easyCmd.y, 400);
  const cmdsEasy = spyIssue(gEasy);
  aiEasy.focusFire(aiEasy.snapshot());
  assert.equal(cmdsEasy.length, 0, 'Leicht führt kein Fokusfeuer aus');
});
