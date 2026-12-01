// Paket „KI-Eroberung bündeln“: gebündelte Einsatzgruppen in conquestArmy(), Dringlichkeit bedrohter
// eigener Flaggen in flagTarget(), Schwerpunkt der größten Kampfgruppe (mainCluster) für Kommandeur,
// Begleiter und Versorger sowie lokale Gegnerprüfung beim Zonen-FOB-Bau in der Eroberung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { mainCluster, dist } from '../js/ai/army/util.js';
import {
  CLUSTER_R, CQ_HOLD, CQ_GROUP_MIN, CQ_TIMEOUT_MIN, CQ_PATIENCE, CQ_SNATCH_MIN, CQ_SNATCH_MAX,
  ZONE_HELD_MIN, CMD_BEHIND, GATHER_DIST, FIELD_MUL, ESCORT_DIST,
} from '../js/data/ai.js';
import { flagAt } from '../js/game/conquest.js';

const put = (g, team, type, x, y) => g.spawnUnit(type, team, x, y);

/** Leere Eroberungs-Partie ohne Startarmeen für gezielte KI-Tests. */
function emptyConquest(difficulty = 'normal') {
  const g = new Game({ seed: 3, conquest: true, players: 2 });
  for (const u of g.units) u.alive = false;
  g.units.length = 0;
  for (const f of g.conquest.flags) {
    f.owner = -1;
    f.capTeam = -1;
    f.p = 0;
    f.contested = false;
    f.counts.fill(0);
  }
  const ai = new AI(g, 0, difficulty);
  return { g, ai };
}

test('mainCluster(): liefert Schwerpunkt der größten Kampfgruppe statt globalem Mittel', () => {
  assert.equal(mainCluster([], CLUSTER_R), null);
  const groupA = [
    { id: 1, x: 1000, y: 1000 },
    { id: 2, x: 1100, y: 1000 },
    { id: 3, x: 1050, y: 1080 },
    { id: 4, x: 1050, y: 920 },
  ];
  const groupB = [
    { id: 5, x: 5000, y: 5000 },
    { id: 6, x: 5100, y: 5000 },
  ];
  const cl = mainCluster([...groupA, ...groupB], CLUSTER_R);
  assert.equal(cl.count, 4);
  assert.ok(dist(cl.x, cl.y, 1050, 1000) < 10, `erwartet nahe Gruppe A, bekam (${cl.x}, ${cl.y})`);

  // Gleichstand: bevorzugt die Gruppe näher an `near`
  const tieA = [{ id: 10, x: 1000, y: 1000 }, { id: 11, x: 1050, y: 1000 }];
  const tieB = [{ id: 20, x: 4000, y: 4000 }, { id: 21, x: 4050, y: 4000 }];
  const nearB = mainCluster([...tieA, ...tieB], CLUSTER_R, { x: 3900, y: 3900 });
  assert.ok(dist(nearB.x, nearB.y, 4025, 4000) < 10, 'Gleichstand wählt nähere Gruppe');
});

test('flagTarget(): bedrohte eigene Flagge (contested / p < 1) hat Vorrang vor näherer neutraler Flagge', () => {
  const { g, ai } = emptyConquest();
  const fOwn = g.conquest.flags[5];
  const fNeutral = g.conquest.flags[6];
  fOwn.owner = 0;
  fOwn.capTeam = 0;
  fOwn.p = 0.65;
  fOwn.contested = true;
  fOwn.counts[1] = 2;

  // Von direkt neben der neutralen Flagge aus bleibt die bedrohte eigene Flagge dennoch Ziel Nr. 1
  const target = ai.flagTarget(fNeutral.x + 100, fNeutral.y);
  assert.equal(target.id, fOwn.id, 'bedrohte eigene Flagge schlägt nähere neutrale Flagge');

  // Ohne Bedrohung (p = 1, !contested) wird die eigene Flagge übersprungen
  fOwn.contested = false;
  fOwn.p = 1;
  fOwn.counts[1] = 0;
  const target2 = ai.flagTarget(fNeutral.x + 100, fNeutral.y);
  assert.equal(target2.id, fNeutral.id);
});

test('conquestArmy(): kein Einzeltropfen gegen feindliche Flagge; gebündelter Keil-Angriff ab Gruppenstärke und nach Geduld', () => {
  const { g, ai } = emptyConquest('normal');
  // Alle Flaggen außer einer dem Gegner geben, damit genau eine feindliche Ziel-Flagge existiert
  for (const f of g.conquest.flags) {
    f.owner = 1;
    f.capTeam = 1;
    f.p = 1;
    f.counts[1] = 3;
  }
  const fHome = g.conquest.flags[5];
  fHome.owner = 0;
  fHome.capTeam = 0;
  fHome.p = 1;
  fHome.counts[1] = 0;

  // CQ_HOLD Wachen + 2 überzählige Einheiten → zu schwach, darf nicht loslaufen
  for (let i = 0; i < CQ_HOLD; i++) put(g, 0, 'rifleman', fHome.x + i * 20, fHome.y);
  put(g, 0, 'rifleman', fHome.x + 60, fHome.y);
  put(g, 0, 'at', fHome.x + 80, fHome.y);

  const issued = [];
  const origIssue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    if (cmd.type === 'attackMove') issued.push(cmd);
    return origIssue(team, cmd);
  };

  g.time = 10;
  ai.lastCqWave = 10;
  ai.conquestArmy(ai.snapshot());
  assert.equal(issued.length, 0, '2 überzählige Einheiten tropfen nicht einzeln gegen feindliche Flagge los');

  // Weitere Einheiten (inkl. Panzer und IFV) dazustellen → gebündelte verbundene Einsatzgruppe rückt geschlossen im Keil aus
  put(g, 0, 'tank', fHome.x - 40, fHome.y);
  put(g, 0, 'tank', fHome.x - 80, fHome.y);
  put(g, 0, 'ifv', fHome.x - 120, fHome.y);
  g.time = 20;
  ai.conquestArmy(ai.snapshot());
  assert.equal(issued.length, 1, 'genau ein gebündelter Angriffsbefehl');
  assert.equal(issued[0].formation, 'wedge');
  assert.ok(issued[0].ids.length >= CQ_GROUP_MIN, `erwartet ≥ ${CQ_GROUP_MIN} Einheiten, bekam ${issued[0].ids.length}`);
  // Die schweren Einheiten (Panzer, IFV) gehen mit, die günstigsten Schützen bleiben als Wache
  const types = issued[0].ids.map((id) => g.getEntity(id).type);
  assert.ok(types.includes('tank') && types.includes('ifv'), 'Panzer und IFV sind in der Einsatzgruppe statt auf Wache');

  // Geduld-Timeout: nach CQ_PATIENCE s darf auch eine kleinere Gruppe (≥ CQ_TIMEOUT_MIN) losziehen
  const { g: g2, ai: ai2 } = emptyConquest('normal');
  for (const f of g2.conquest.flags) {
    f.owner = 1;
    f.capTeam = 1;
    f.p = 1;
    f.counts[1] = 2;
  }
  const f2 = g2.conquest.flags[5];
  f2.owner = 0;
  f2.capTeam = 0;
  f2.p = 1;
  f2.counts[1] = 0;
  for (let i = 0; i < CQ_HOLD + CQ_TIMEOUT_MIN; i++) put(g2, 0, 'rifleman', f2.x + i * 20, f2.y);
  const issued2 = [];
  const orig2 = g2.issue.bind(g2);
  g2.issue = (team, cmd) => {
    if (cmd.type === 'attackMove') issued2.push(cmd);
    return orig2(team, cmd);
  };
  ai2.lastCqWave = 0;
  g2.time = CQ_PATIENCE + 5;
  ai2.conquestArmy(ai2.snapshot());
  assert.equal(issued2.length, 1, 'nach CQ_PATIENCE s rückt auch eine Gruppe ab CQ_TIMEOUT_MIN aus');
  assert.equal(issued2[0].ids.length, CQ_TIMEOUT_MIN);
});

test('conquestArmy(): kleine schnelle Abteilung nimmt unverteidigte neutrale Flagge ein', () => {
  const { g, ai } = emptyConquest('normal');
  const fOwn = g.conquest.flags[5];
  fOwn.owner = 0;
  fOwn.capTeam = 0;
  fOwn.p = 1;
  // CQ_HOLD Wachen + CQ_SNATCH_MIN überzählige Einheiten; Nachbarflaggen sind neutral und unverteidigt
  for (let i = 0; i < CQ_HOLD + CQ_SNATCH_MIN; i++) put(g, 0, 'rifleman', fOwn.x + i * 20, fOwn.y);
  const issued = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    if (cmd.type === 'attackMove') issued.push(cmd);
    return orig(team, cmd);
  };
  g.time = 15;
  ai.lastCqWave = 15;
  ai.conquestArmy(ai.snapshot());
  assert.equal(issued.length, 1, 'Abteilung zieht sofort zur unverteidigten neutralen Flagge');
  assert.ok(issued[0].ids.length >= CQ_SNATCH_MIN && issued[0].ids.length <= CQ_SNATCH_MAX);
});

test('conquestArmy(): nahe Reserven rücken sofort zum Entsatz einer umkämpften eigenen Flagge aus', () => {
  const { g, ai } = emptyConquest('normal');
  const fSafe = g.conquest.flags[5];
  const fThreat = g.conquest.flags[6];
  fSafe.owner = 0;
  fSafe.capTeam = 0;
  fSafe.p = 1;
  fThreat.owner = 0;
  fThreat.capTeam = 0;
  fThreat.p = 0.75;
  fThreat.contested = true;
  fThreat.counts[1] = 2;

  for (let i = 0; i < CQ_HOLD + 2; i++) put(g, 0, 'rifleman', fSafe.x + i * 20, fSafe.y);
  const issued = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    if (cmd.type === 'attackMove') issued.push(cmd);
    return orig(team, cmd);
  };
  g.time = 15;
  ai.lastCqWave = 15;
  ai.conquestArmy(ai.snapshot());
  assert.equal(issued.length, 1, 'Entsatzbefehl für bedrohte eigene Flagge');
  assert.ok(dist(issued[0].x, issued[0].y, fThreat.x, fThreat.y) < 10, 'Ziel ist die bedrohte eigene Flagge');
});

test('guardCommander(), escort() und manageVersorger(): folgen dem Hauptcluster statt leerem Mittelpunkt', () => {
  const { g, ai } = emptyConquest('normal');
  const home = g.mainFob(0);
  // Große Kampfgruppe an Flagge 5, kleine Gruppe weit entfernt an Flagge 15
  const fMain = g.conquest.flags[5];
  const fFar = g.conquest.flags[15];
  for (let i = 0; i < 6; i++) put(g, 0, 'tank', fMain.x + (i - 2.5) * 30, fMain.y);
  for (let i = 0; i < 2; i++) put(g, 0, 'rifleman', fFar.x + i * 30, fFar.y);
  // Sicherstellen, dass beide Gruppen „draußen“ sind (> GATHER_DIST * FIELD_MUL)
  assert.ok(dist(fMain.x, fMain.y, home.x, home.y) > GATHER_DIST * FIELD_MUL);

  const cmd = put(g, 0, 'commander', home.x + 200, home.y);
  const medic = put(g, 0, 'medic', home.x + 250, home.y);
  const truck = put(g, 0, 'truck', home.x + 300, home.y);
  truck.cargo.mun = 100;
  truck.cargo.fuel = 100;
  ai.roles.set(truck.id, 'vers');

  const moves = [];
  const orig = g.issue.bind(g);
  g.issue = (team, c) => {
    if (c.type === 'move') moves.push(c);
    return orig(team, c);
  };

  g.time = 30;
  const s = ai.snapshot();
  ai.guardCommander(s);
  ai.escort(s);
  ai.manageVersorger(s, truck);

  const cmdMove = moves.find((m) => m.ids.includes(cmd.id));
  const medMove = moves.find((m) => m.ids.includes(medic.id));
  const trkMove = moves.find((m) => m.ids.includes(truck.id));
  assert.ok(cmdMove, 'Kommandeur erhält Marschbefehl');
  assert.ok(medMove, 'Sanitäter erhält Marschbefehl');
  assert.ok(trkMove, 'Versorger erhält Marschbefehl');
  assert.ok(dist(cmdMove.x, cmdMove.y, fMain.x, fMain.y) <= CMD_BEHIND + 120, 'Kommandeur zieht zum Hauptcluster');
  assert.ok(dist(medMove.x, medMove.y, fMain.x, fMain.y) <= ESCORT_DIST, 'Sanitäter zieht zum Hauptcluster');
  assert.ok(dist(trkMove.x, trkMove.y, fMain.x, fMain.y) <= 300, 'Versorger zieht zum Hauptcluster');
});

test('driveFobTruck() in der Eroberung: ferne Gegner im 4×4-Quadrat blockieren keine lokale Zonen-FOB', () => {
  const { g, ai } = emptyConquest('normal');
  const home = g.mainFob(0);
  const truck = put(g, 0, 'fobTruck', home.x + 150, home.y);
  // Gegner hält viele Einheiten in einer fernen Ecke des 4×4-Quadrats (Flagge 3, weit weg von Team 0)
  const fFar = g.conquest.flags[3];
  fFar.counts[1] = ZONE_HELD_MIN + 4;
  g.zone.counts[1] = ZONE_HELD_MIN + 4; // Gesamtbesatzung im 4×4-Quadrat über ZONE_HELD_MIN!

  ai.budget = 100;
  g.time = 300;
  const s = ai.snapshot();
  ai.driveFobTruck(s, truck);
  const goal = ai.fobGoal.get(truck.id);
  assert.ok(goal, 'FOB-Fahrzeug wählt in der Eroberung trotz ferner Gegner im 4×4-Quadrat einen sicheren lokalen Bauplatz');
  const gf = flagAt(g, goal.x, goal.y);
  assert.ok(!gf || gf.counts[1] < ZONE_HELD_MIN, 'gewählter Bauplatz liegt nicht in einer feindlich gehaltenen Flagge');

  // Gegentest: sind ALLE Flaggen im Zonen-FOB-Kreis lokal von ≥ ZONE_HELD_MIN Gegnern gehalten, wartet das Fahrzeug
  const { g: g2, ai: ai2 } = emptyConquest('normal');
  const home2 = g2.mainFob(0);
  const truck2 = put(g2, 0, 'fobTruck', home2.x + 150, home2.y);
  for (const f of g2.conquest.flags) f.counts[1] = ZONE_HELD_MIN;
  g2.zone.counts[1] = ZONE_HELD_MIN * 16;
  ai2.budget = 100;
  g2.time = 300;
  ai2.driveFobTruck(ai2.snapshot(), truck2);
  assert.equal(ai2.fobGoal.get(truck2.id), undefined, 'lokal überall stark besetzt → kein Zonen-FOB-Ziel');
});
