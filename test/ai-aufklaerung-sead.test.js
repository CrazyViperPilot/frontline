// Paket „KI-Aufklärung und SEAD“: aktive Patrouillenrouten für Späher und Aufklärungsdrohne (Klassisch & Eroberung),
// SEAD-Priorisierung in Artillerie, Kamikazedrohne und Störsender sowie erweiterte FPV-Zielauswahl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { BUILDINGS } from '../js/data/buildings.js';
import {
  SCOUT_EVERY, SCOUT_MARGIN, PATROL_ARRIVE, PATROL_HOLD,
  ARTY_FIRE_EVERY, FPV_ARMY, FPV_MONEY, SEAD_MEMORY, JAM_PUSH_AHEAD,
} from '../js/data/ai.js';

BALANCE.slotCap = 1000;

function makeScene(opts = {}) {
  const g = new Game({ seed: 7, ...opts });
  for (const u of g.units) u.alive = false;
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, 'normal');
  const issued = [];
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  ai.pickProducer = () => ({ id: 9, queue: [] });
  const z = g.zone;
  const home = g.mainFob(1) ?? g.map.spawns[1];
  const s = {
    home: true,
    ax: home.x,
    ay: home.y,
    zone: z,
    combat: Array.from({ length: FPV_ARMY }, () => ({ x: home.x, y: home.y, def: UNITS.rifleman })),
    units: [],
    producers: [],
    enemies: [],
  };
  return { g, ai, s, z, issued };
}

test('Patrouille (Klassisch): Little Bird und Drohne haben getrennte Routen und schalten bei Ankunft/Timeout weiter', () => {
  const { g, ai, s, z, issued } = makeScene();
  const rScout = ai.patrolRoute(s, 'scout');
  const rDrone = ai.patrolRoute(s, 'drone');
  assert.equal(rScout.length, 4, 'Späher hat 4 Wegpunkte (Mitte, Flanken, Korridor)');
  assert.equal(rDrone.length, 4, 'Drohne hat 4 Wegpunkte');
  assert.ok(Math.hypot(rScout[0].x - rDrone[0].x, rScout[0].y - rDrone[0].y) > 200, 'Startpunkte liegen getrennt');
  assert.ok(Math.hypot(rScout[2].x - rDrone[1].x, rScout[2].y - rDrone[1].y) > 100, 'Korridor-Blickpunkte sind seitlich versetzt');

  // Wegpunkt-Weiterschaltung bei Ankunft
  const bird = { id: 10, type: 'littlebird', x: s.ax, y: s.ay, fuel: UNITS.littlebird.fuelMax, hp: UNITS.littlebird.hp, maxHp: UNITS.littlebird.hp, def: UNITS.littlebird, order: { type: 'idle' } };
  s.units.push(bird);
  g.time = 200;
  ai.scout(s);
  assert.equal(issued.length, 1);
  assert.ok(Math.hypot(issued[0].x - rScout[0].x, issued[0].y - rScout[0].y) < 1, 'erster Wegpunkt');

  // Am ersten Wegpunkt angekommen → schaltet sofort auf Wegpunkt 1 weiter
  bird.x = rScout[0].x;
  bird.y = rScout[0].y;
  g.time += SCOUT_EVERY + 1;
  ai.scout(s);
  assert.equal(issued.length, 2);
  assert.equal(ai.scoutPatrolIdx, 1, 'Index weitergeschaltet');
  assert.ok(Math.hypot(issued[1].x - rScout[1].x, issued[1].y - rScout[1].y) < 1, 'zweiter Wegpunkt (linke Flanke)');

  // Timeout ohne Ankunft → schaltet auf Wegpunkt 2 weiter
  g.time += PATROL_HOLD + 1;
  ai.scout(s);
  assert.equal(ai.scoutPatrolIdx, 2, 'Index nach PATROL_HOLD weitergeschaltet');
  assert.ok(Math.hypot(issued.at(-1).x - rScout[2].x, issued.at(-1).y - rScout[2].y) < 1, 'dritter Wegpunkt (Korridor-Blick)');

  // safeSpot respektiert gegnerische Flugabwehr am nächsten Wegpunkt
  const flak = { id: 99, type: 'flak', x: rScout[3].x, y: rScout[3].y, def: UNITS.flak, alive: true };
  s.enemies.push(flak);
  g.time += PATROL_HOLD + 1;
  ai.scout(s);
  assert.equal(ai.scoutPatrolIdx, 3);
  const dFlak = Math.hypot(issued.at(-1).x - flak.x, issued.at(-1).y - flak.y);
  assert.ok(dFlak > UNITS.flak.weapons[0].range + SCOUT_MARGIN, `safeSpot hält Abstand zur Flak (${Math.round(dFlak)} px)`);
  assert.ok(z.r > 0 && PATROL_ARRIVE > 0);
});

test('Patrouille (Eroberung): teilt umkämpfte/fremde/neutrale Flaggen überschneidungsfrei auf Späher und Drohne auf', () => {
  const { g, ai, s } = makeScene({ conquest: true, players: 2 });
  // Flagge 0 umkämpft, Flagge 1 gegnerisch, Rest neutral
  g.conquest.flags[0].contested = true;
  g.conquest.flags[1].owner = 0;
  const rScout = ai.patrolRoute(s, 'scout');
  const rDrone = ai.patrolRoute(s, 'drone');
  assert.ok(rScout.length >= 2, 'Späher bekommt mehrere Flaggen');
  assert.ok(rDrone.length >= 2, 'Drohne bekommt mehrere Flaggen');
  const scoutKeys = new Set(rScout.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`));
  for (const p of rDrone) {
    assert.ok(!scoutKeys.has(`${Math.round(p.x)},${Math.round(p.y)}`), 'Späher und Drohne teilen sich keine Flagge');
  }
  for (const p of [...rScout, ...rDrone]) {
    assert.equal(g.mode.locked(g, 1, p.x, p.y), false, 'keine gesperrten Viertel in der Route');
  }
});

test('SEAD-Schleife: erfasst AA-Einheiten und -Gebäude, Artillerie priorisiert blockierende AA vor Bodengruppen', () => {
  const g = new Game({ seed: 7 });
  for (const u of g.units) u.alive = false;
  g.buildings = [];
  g.houses = [];
  const z = g.zone;
  const ai = new AI(g, 1, 'normal');
  const pzh = g.spawnUnit('pzh', 1, z.x - 900, z.y);
  // 3 Schützen näher als eine blockierende SAM in der Zone
  const inf = [0, 1, 2].map((k) => g.spawnUnit('rifleman', 0, z.x - 200 + k * 20, z.y));
  const sam = g.spawnUnit('sam', 0, z.x + 50, z.y);
  g.sees = () => true;
  const s = { artillery: [pzh], enemies: [...inf, sam], zone: z, units: [pzh] };

  ai.artilleryFire(s);
  assert.ok(ai.seadTargets.has(sam.id), 'SAM im SEAD-Lagebild erfasst');
  assert.equal(ai.seadTargets.get(sam.id).blocking, true, 'SAM in der Zone gilt als luftblockierend');
  assert.equal(ai.seadTargets.get(sam.id).guided, true, 'SAM als Lenk-Flugabwehr markiert');
  assert.ok(pzh.fireTarget, 'Panzerhaubitze feuert');
  assert.equal(pzh.fireTarget.x, sam.x, 'SEAD: blockierende SAM hat Vorrang vor Infanteriegruppe');

  // Auch AA-Gebäude und Gefechtsturm mit SAM-Dach werden erfasst (Mörserturm nicht)
  const aaBld = { id: 801, alive: true, built: true, team: 0, type: 'aa', x: z.x + 80, y: z.y + 40, def: BUILDINGS.aa, kind: 'building' };
  const samTower = { id: 802, alive: true, built: true, team: 0, type: 'tower', roof: 'sam', x: z.x + 120, y: z.y - 40, def: BUILDINGS.tower, kind: 'building' };
  const mortarTower = { id: 803, alive: true, built: true, team: 0, type: 'tower', roof: 'mortar', x: z.x + 140, y: z.y, def: BUILDINGS.tower, kind: 'building' };
  g.buildings = [aaBld, samTower, mortarTower];
  sam.alive = false;
  g.time += ARTY_FIRE_EVERY + 1;
  ai.artilleryFire({ artillery: [pzh], enemies: inf, zone: z, units: [pzh] });
  assert.ok(ai.seadTargets.has(aaBld.id), 'AA-Gebäude im SEAD-Lagebild');
  assert.ok(ai.seadTargets.has(samTower.id), 'Turm mit SAM-Dach im SEAD-Lagebild');
  assert.equal(ai.seadTargets.has(mortarTower.id), false, 'Turm mit Mörser-Dach zählt nicht als AA');
  assert.equal(pzh.fireTarget.x, samTower.x, 'SAM-Turm vor AA-Gebäude und Bodengruppe priorisiert');

  // Nach SEAD_MEMORY ohne Sicht verfällt der Eintrag
  g.sees = () => false;
  g.time += SEAD_MEMORY + 1;
  ai.updateSead({ enemies: [], zone: z });
  assert.equal(ai.seadTargets.size, 0, 'veraltete SEAD-Einträge werden entfernt');
});

test('SEAD-Begleitschutz: Störsender rückt bei Lenk-Flugabwehr zum vorderen Frontstoß, Sanitäter bleibt beim Schwerpunkt', () => {
  const { g, ai, s, z, issued } = makeScene();
  // Basisreserve an der Hauptstadt + Frontstoß an der Zone
  const baseUnits = Array.from({ length: 6 }, () => ({ x: s.ax, y: s.ay, def: UNITS.rifleman }));
  const frontUnits = Array.from({ length: 4 }, () => ({ x: z.x, y: z.y, def: UNITS.tank }));
  const medic = { id: 31, type: 'medic', x: s.ax - 500, y: s.ay, def: UNITS.medic, order: { type: 'idle' } };
  const jammer = { id: 32, type: 'jammer', x: s.ax - 500, y: s.ay, def: UNITS.jammer, order: { type: 'idle' } };
  const enemySam = { id: 41, type: 'sam', x: z.x + 500, y: z.y, def: UNITS.sam, alive: true };
  s.combat = [...baseUnits, ...frontUnits];
  s.units = [medic, jammer];
  s.enemies = [enemySam];
  ai.updateSead(s);
  ai.escort(s);

  const medCmd = issued.find((c) => c.ids?.[0] === 31);
  const jamCmd = issued.find((c) => c.ids?.[0] === 32);
  assert.ok(medCmd && jamCmd, 'beide Begleiter bekommen Marschbefehle');
  const dMedToSam = Math.hypot(medCmd.x - enemySam.x, medCmd.y - enemySam.y);
  const dJamToSam = Math.hypot(jamCmd.x - enemySam.x, jamCmd.y - enemySam.y);
  assert.ok(dJamToSam + JAM_PUSH_AHEAD < dMedToSam, 'Störsender steht deutlich weiter vorn Richtung Frontstoß & SAM als der Sanitäter');
});

test('Kamikazedrohnen: breite Zielauswahl in Prioritätsfolge (blockierende SAM > PzH/MLRS > SAM/Gepard > Tank > Kommandeur > IFV), achtet saveForJet', () => {
  const { g, ai, s, z, issued } = makeScene();
  g.teams[1].res.money = UNITS.fpv.cost.money + FPV_MONEY;

  // 1. saveForJet verhindert Kauf, aber bestehende bereite Drohne greift trotzdem an
  const ifv = { id: 101, type: 'ifv', x: z.x, y: z.y, def: UNITS.ifv };
  const cmd = { id: 102, type: 'commander', x: z.x + 20, y: z.y, def: UNITS.commander };
  const tank = { id: 103, type: 'tank', x: z.x + 40, y: z.y, def: UNITS.tank };
  const pzh = { id: 104, type: 'pzh', x: z.x + 60, y: z.y, def: UNITS.pzh };
  const samFree = { id: 105, type: 'sam', x: z.x + z.r + 800, y: z.y, def: UNITS.sam }; // weit außerhalb der Zone, nicht blockierend
  s.enemies = [ifv, cmd, tank, pzh, samFree];
  ai.saveForJet = true;
  ai.kamikaze(s);
  assert.equal(issued.length, 0, 'saveForJet blockiert FPV-Kauf');
  ai.saveForJet = false;

  // Kauf erlaubt bei vorhandenem Ziel (auch ohne Panzer, z. B. nur IFV)
  s.enemies = [ifv];
  ai.kamikaze(s);
  assert.deepEqual(issued, [{ type: 'train', buildingId: 9, unit: 'fpv', now: true }], 'kauft FPV auch gegen exponierten IFV');

  // Zielpriorität: PzH (1) > nicht-blockierende SAM (2) > Tank (3) > Kommandeur (4) > IFV (5)
  issued.length = 0;
  g.teams[1].res.money = 0;
  s.enemies = [ifv, cmd, tank, samFree, pzh];
  s.units = [1, 2, 3, 4, 5].map((id) => ({ id, type: 'fpv', x: s.ax, y: s.ay, fuel: UNITS.fpv.fuelMax, def: UNITS.fpv, order: { type: 'idle' } }));
  g.time = 100;
  ai.kamikaze(s);
  assert.deepEqual(
    issued.map((c) => c.targetId),
    [pzh.id, samFree.id, tank.id, cmd.id, ifv.id],
    'exakte Prioritätsreihenfolge pzh > sam > tank > commander > ifv',
  );

  // Blockierende SAM in der Zone erhält SEAD-Vorrang (0) sogar vor PzH
  issued.length = 0;
  const samBlock = { id: 106, type: 'sam', x: z.x + 30, y: z.y, def: UNITS.sam };
  s.enemies = [pzh, samBlock];
  s.units = [{ id: 11, type: 'fpv', x: s.ax, y: s.ay, fuel: UNITS.fpv.fuelMax, def: UNITS.fpv, order: { type: 'idle' } }];
  g.time = 120;
  ai.kamikaze(s);
  assert.deepEqual(issued, [{ type: 'attack', ids: [11], targetId: samBlock.id }], 'blockierende SAM erhält SEAD-Vorrang vor PzH');

  // Gegner im Haus oder außerhalb Einsatzreichweite werden ignoriert
  issued.length = 0;
  const housed = { id: 107, type: 'commander', x: z.x, y: z.y, house: 5, def: UNITS.commander };
  const tooFar = { id: 108, type: 'pzh', x: s.ax + 25000, y: s.ay, def: UNITS.pzh };
  s.enemies = [housed, tooFar];
  g.time = 140;
  ai.kamikaze(s);
  assert.equal(issued.length, 0, 'Gegner im Haus oder außer Einsatzreichweite werden nicht angegriffen');
});
