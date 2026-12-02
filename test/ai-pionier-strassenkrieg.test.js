// KI-Pioniertechnik und Straßenkrieg (Paket „KI-Pioniertechnik und Straßenkrieg“):
// 1. Brückenleger (Flusskarten, Normal & Schwer): Ausbildung und layBridge bei zerstörter umkämpfter/ferner Schlüsselbrücke
// 2. Straßenkrieg (Schwer): shellRoad durch Artillerie (pzh/mlrs) ohne Kampfziele und durch aiRaid
// 3. Feldstellungen räumen (Normal & Schwer): attackProp durch Panzer/Artillerie auf gesichtete gegnerische sandbag_nest/hesco/jersey
// 4. Bagger (Normal & Schwer, situativ): dig auf räumbare Hindernisse nahe HQ nach wiederholt blockiertem Stadtwachstum
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { breakBridge } from '../js/game/river.js';
import { addProp } from '../js/game/props.js';
import { aiCity, aiRaid } from '../js/ai/cityai.js';
import { CITY } from '../js/data/city.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { placeBuilt, rebuildList } from '../js/game/city/state.js';
import { cellAt, idx } from '../js/game/city/cells.js';
import {
  BRIDGELAYER_EVERY,
  ROAD_SHELL_EVERY,
  PROP_FIRE_EVERY,
  EXCAV_EVERY,
} from '../js/data/ai.js';

/** Spielszene mit Befehlsprotokoll (echtes game.issue) und optionalem Fluss. */
function scene(difficulty = 'normal', opts = {}) {
  const g = new Game({ seed: 7, ...opts });
  for (const u of g.units) u.alive = false;
  g.cleanup();
  g.teams[1].res.money = 1e6;
  if (g.city?.[1]) {
    g.city[1].metal = 1e5;
    g.city[1].popF = 200;
  }
  const ai = new AI(g, 1, difficulty);
  const log = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    const res = orig(team, cmd);
    log.push({ team, cmd, res });
    return res;
  };
  g.time = 200;
  const home = g.buildings.find((b) => b.alive && b.built && b.team === 1 && b.main);
  return { g, ai, home, log };
}

test('Brückenleger (Flusskarte): Normal bildet 1 Brückenleger aus und legt Behelfsbrücke bei zerstörter umkämpfter Brücke; Leicht nicht', () => {
  const { g, ai, log } = scene('normal', { river: true });
  assert.ok(g.bridges.length > 0, 'Flusskarte hat Brücken');

  // Alle Brücken intakt: kein Brückenleger
  ai.bridgeLayers(ai.snapshot());
  assert.equal(log.length, 0, 'bei intakten Brücken kein Brückenleger');

  // Schlüsselbrücke nahe der Zone zerstören und durch sichtbaren Gegner umkämpft machen
  const z = g.zone;
  const br = g.bridges.slice().sort((a, b) => Math.hypot(a.x - z.x, a.y - z.y) - Math.hypot(b.x - z.x, b.y - z.y))[0];
  breakBridge(g, br);
  // Gegner direkt an der zerstörten Brücke + eigener Späher zur Sicht
  g.spawnUnit('tank', 0, br.x + 20, br.y + 20);
  g.spawnUnit('littlebird', 1, br.x, br.y);
  g.updateFog();

  // Fabrikhalle im Startviertel vorhanden? Falls nicht, sicherstellen
  g.time += BRIDGELAYER_EVERY + 1;
  ai.bridgeLayers(ai.snapshot());
  const trains = log.filter((e) => e.cmd.type === 'train' && e.cmd.unit === 'bridgelayer');
  assert.equal(trains.length, 1, 'Normal bildet 1 Brückenleger aus');
  assert.equal(trains[0].res.ok, true, 'Ausbildungsbefehl für Brückenleger gelingt');

  // Zweiter Aufruf bildet keinen zweiten Brückenleger aus (BRIDGELAYER_MAX = 1)
  log.length = 0;
  g.time += BRIDGELAYER_EVERY + 1;
  ai.bridgeLayers(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'train' && e.cmd.unit === 'bridgelayer').length, 0, 'höchstens 1 Brückenleger');

  // Vorhandener untätiger Brückenleger erhält layBridge auf gültige Flusszelle am Ufer
  const bl = g.spawnUnit('bridgelayer', 1, br.x - 160, br.y);
  log.length = 0;
  g.time += BRIDGELAYER_EVERY + 1;
  ai.bridgeLayers(ai.snapshot());
  const lays = log.filter((e) => e.cmd.type === 'layBridge');
  assert.equal(lays.length, 1, 'Brückenleger erhält Befehl layBridge');
  assert.equal(lays[0].res.ok, true, 'layBridge gelingt auf gültiger Flusszelle');
  assert.deepEqual(lays[0].cmd.ids, [bl.id]);

  // Auf Leicht passiert nichts
  const easy = scene('easy', { river: true });
  const eBr = easy.g.bridges[0];
  breakBridge(easy.g, eBr);
  easy.g.spawnUnit('tank', 0, eBr.x + 20, eBr.y + 20);
  easy.g.spawnUnit('bridgelayer', 1, eBr.x - 160, eBr.y);
  easy.g.updateFog();
  easy.ai.bridgeLayers(easy.ai.snapshot());
  assert.equal(easy.log.length, 0, 'auf Leicht weder Brückenleger-Ausbildung noch layBridge');
});

test('Straßenkrieg (shellRoad): Schwer-Artillerie beschießt hochwertige gegnerische Stadtstraße ohne Kampfziele und wechselt bei Kampfziel zurück; Normal nicht', () => {
  const { g, ai, log } = scene('hard');
  const foeCity = g.city[0];
  const foeHq = g.mainFob(0);
  assert.ok(foeCity && foeHq, 'gegnerische Stadt und Hauptstadt vorhanden');

  // Gegnerische Straßenzelle nahe der gegnerischen Hauptstadt finden und erkunden
  const roadIdx = foeCity.list.find((i) => foeCity.kind[i] === KIND_ID.road);
  assert.ok(roadIdx != null, 'gegnerische Startstadt hat Straßen');
  const S = foeCity.cell;
  const rx = ((roadIdx % foeCity.cols) + 0.5) * S;
  const ry = (Math.floor(roadIdx / foeCity.cols) + 0.5) * S;

  // Panzerhaubitze in Reichweite (600 px) platzieren und Straße erkunden
  const pzh = g.spawnUnit('pzh', 1, rx + 600, ry);
  g.spawnUnit('littlebird', 1, rx, ry);
  g.updateFog();

  ai.shellEnemyRoads(ai.snapshot());
  const shells = log.filter((e) => e.cmd.type === 'shellRoad');
  assert.equal(shells.length, 1, 'Schwer-Artillerie erteilt shellRoad auf erkundete gegnerische Stadtstraße');
  assert.equal(shells[0].res.ok, true, 'shellRoad gelingt');
  assert.deepEqual(shells[0].cmd.ids, [pzh.id]);
  assert.equal(pzh.order.type, 'shellRoad');

  // Taucht eine dringende gegnerische Kampfgruppe in Reichweite auf, bricht artilleryFire shellRoad ab und wechselt auf mortarTarget
  log.length = 0;
  g.spawnUnit('tank', 0, rx + 200, ry);
  g.spawnUnit('tank', 0, rx + 230, ry);
  g.spawnUnit('littlebird', 1, rx + 215, ry);
  g.updateFog();
  g.time += ROAD_SHELL_EVERY + 1;
  ai.artilleryFire(ai.snapshot());
  assert.ok(log.some((e) => e.cmd.type === 'stop' && e.cmd.ids.includes(pzh.id)), 'shellRoad wird bei dringendem Kampfziel abgebrochen');
  assert.ok(log.some((e) => e.cmd.type === 'mortarTarget' && e.cmd.ids.includes(pzh.id)), 'Artillerie wechselt auf mortarTarget');

  // Auf Normal kein shellRoad durch Artillerie
  const norm = scene('normal');
  const nRoad = norm.g.city[0].list.find((i) => norm.g.city[0].kind[i] === KIND_ID.road);
  const nrx = ((nRoad % norm.g.city[0].cols) + 0.5) * norm.g.city[0].cell;
  const nry = (Math.floor(nRoad / norm.g.city[0].cols) + 0.5) * norm.g.city[0].cell;
  norm.g.spawnUnit('pzh', 1, nrx + 600, nry);
  norm.g.spawnUnit('littlebird', 1, nrx, nry);
  norm.g.updateFog();
  norm.ai.shellEnemyRoads(norm.ai.snapshot());
  assert.equal(norm.log.filter((e) => e.cmd.type === 'shellRoad').length, 0, 'auf Normal kein shellRoad');
});

test('Straßenkrieg (aiRaid): Schwer schickt jeden raidRoadEvery-ten Stadt-Überfall auf gegnerische Versorgungsstraße', () => {
  const { g, ai, log } = scene('hard');
  const foeCity = g.city[0];
  const roadIdx = foeCity.list.find((i) => foeCity.kind[i] === KIND_ID.road);
  const S = foeCity.cell;
  const rx = ((roadIdx % foeCity.cols) + 0.5) * S;
  const ry = (Math.floor(roadIdx / foeCity.cols) + 0.5) * S;
  g.spawnUnit('littlebird', 1, rx, ry);
  g.updateFog();

  const tank = g.spawnUnit('tank', 1, g.zone.x, g.zone.y);
  ai.cityMem.raidRoadCount = CITY.ai.raidRoadEvery - 1;
  aiRaid(g, 1, 'hard', CITY.ai.raidEvery.hard + 1, ai.cityMem);
  const shells = log.filter((e) => e.cmd.type === 'shellRoad');
  assert.equal(shells.length, 1, 'aiRaid auf Schwer erteilt gelegentlich shellRoad');
  assert.equal(shells[0].res.ok, true);
  assert.deepEqual(shells[0].cmd.ids, [tank.id]);
});

test('Feldstellungen räumen (attackProp): Panzer und Artillerie beschießen gesichtete gegnerische sandbag_nest/hesco, nicht eigene und nicht auf Leicht', () => {
  const { g, ai, log } = scene('normal');
  const z = g.zone;

  // Gegnerische Sandsack-Stellung mit gedeckter feindlicher Infanterie + gegnerische Hesco-Barriere vor eigenem Panzer
  const nestPos = ai.freeNear(z.x, z.y);
  addProp(g, { kind: 'sandbag_nest', x: nestPos.x, y: nestPos.y, rot: 0, team: 0, built: true });
  g.spawnUnit('rifleman', 0, nestPos.x + 8, nestPos.y);

  // Eigene Sandsack-Stellung in der Nähe: darf NICHT beschossen werden
  const ownPos = ai.freeNear(z.x + 120, z.y + 120);
  addProp(g, { kind: 'sandbag_nest', x: ownPos.x, y: ownPos.y, rot: 0, team: 1, built: true });

  const tank = g.spawnUnit('tank', 1, nestPos.x - 160, nestPos.y);
  g.updateFog();

  ai.clearEnemyProps(ai.snapshot());
  const fires = log.filter((e) => e.cmd.type === 'attackProp');
  assert.equal(fires.length, 1, 'Panzer erhält attackProp auf gegnerische Feldstellung');
  assert.equal(fires[0].res.ok, true, 'attackProp gelingt');
  assert.deepEqual(fires[0].cmd.ids, [tank.id]);
  assert.equal(fires[0].cmd.x, nestPos.x);
  assert.equal(fires[0].cmd.y, nestPos.y);

  // Auch Artillerie in Reichweite räumt gegnerische Hesco-Barriere vor eigenem Fahrzeug
  log.length = 0;
  const hescoPos = ai.freeNear(z.x + 260, z.y);
  addProp(g, { kind: 'hesco', x: hescoPos.x, y: hescoPos.y, rot: 0, team: 0, built: true });
  g.spawnUnit('ifv', 1, hescoPos.x - 120, hescoPos.y);
  const pzh = g.spawnUnit('pzh', 1, hescoPos.x - 700, hescoPos.y);
  g.updateFog();
  g.time += PROP_FIRE_EVERY + 1;
  ai.clearEnemyProps(ai.snapshot());
  const artyFire = log.filter((e) => e.cmd.type === 'attackProp' && e.cmd.ids.includes(pzh.id));
  assert.equal(artyFire.length, 1, 'Artillerie in Reichweite erhält attackProp auf gegnerische Hesco-Barriere');
  assert.equal(artyFire[0].res.ok, true);

  // Auf Leicht kein attackProp
  const easy = scene('easy');
  const ep = easy.ai.freeNear(easy.g.zone.x, easy.g.zone.y);
  addProp(easy.g, { kind: 'sandbag_nest', x: ep.x, y: ep.y, rot: 0, team: 0, built: true });
  easy.g.spawnUnit('rifleman', 0, ep.x + 8, ep.y);
  easy.g.spawnUnit('tank', 1, ep.x - 150, ep.y);
  easy.g.updateFog();
  easy.ai.clearEnemyProps(easy.ai.snapshot());
  assert.equal(easy.log.length, 0, 'auf Leicht kein attackProp');
});

test('Bagger (excavator): nur nach wiederholtem Platzmangel um HQ durch Bäume werden 1 Bagger ausgebildet und dig-Befehle erteilt', () => {
  const { g, ai, home, log } = scene('normal');
  const city = g.city[1];
  assert.ok(city && home);

  // Normaler Zustand (genug freie Zellen): kein Bagger
  ai.excavators(ai.snapshot());
  assert.equal(log.length, 0, 'ohne Platzmangel wird kein Bagger gebaut');

  // Umgebung um HQ künstlich verengen: alle freien Zellen im Ausbauradius belegen, eine freie Nachbarzelle mit Baum blockieren
  const rad = CITY.territory.main + CITY.territory.building * CITY.ai.growRing;
  const [ac, ar] = cellAt(city, home.x, home.y);
  let treeCell = null;
  for (let row = Math.max(0, ar - rad); row <= Math.min(city.rows - 1, ar + rad); row++) {
    for (let col = Math.max(0, ac - rad); col <= Math.min(city.cols - 1, ac + rad); col++) {
      const i = idx(city, col, row);
      if (city.kind[i] || city.blocked[i]) continue;
      if (!treeCell && Math.abs(col - ac) + Math.abs(row - ar) >= 3) {
        const tx = (col + 0.5) * city.cell;
        const ty = (row + 0.5) * city.cell;
        const gc = g.grid.toCell(tx);
        const gr = g.grid.toCell(ty);
        if (g.grid.free(gc, gr)) {
          g.map.trees.push({ x: tx, y: ty, r: 8 });
          g.grid.terrain[g.grid.idx(gc, gr)] = 1;
          city.blocked[i] = 1;
          treeCell = { i, col, row, x: tx, y: ty };
          continue;
        }
      }
      placeBuilt(g, city, i, 'res');
    }
  }
  rebuildList(city);
  assert.ok(treeCell, 'Test-Baumzelle nahe HQ angelegt');

  // CITY.ai.excavFails Ausbautakte lang kein Platz -> digCells enthält räumbare blockierende Zellen nahe HQ
  for (let k = 0; k < CITY.ai.excavFails; k++) {
    aiCity(g, 1, 'normal', ai.cityMem);
  }
  assert.ok(ai.cityMem.digCells.length > 0, 'wiederholter Platzmangel merkt räumbare Hindernisse für Bagger vor');
  const firstDig = ai.cityMem.digCells[0];

  // KI bildet 1 Bagger aus
  g.time += EXCAV_EVERY + 1;
  ai.excavators(ai.snapshot());
  const trains = log.filter((e) => e.cmd.type === 'train' && e.cmd.unit === 'excavator');
  assert.equal(trains.length, 1, 'KI bildet 1 Bagger bei blockiertem Stadtwachstum aus');
  assert.equal(trains[0].res.ok, true);

  // Vorhandener Bagger zählt nicht zur Kampfarmee (snapshot().combat) und erhält Befehl dig
  const digger = g.spawnUnit('excavator', 1, home.x, home.y);
  const snap = ai.snapshot();
  assert.ok(!snap.combat.some((u) => u.id === digger.id), 'Bagger wird nicht in Kampfwelle eingezogen');
  log.length = 0;
  g.time += EXCAV_EVERY + 1;
  ai.excavators(snap);
  const digs = log.filter((e) => e.cmd.type === 'dig');
  assert.equal(digs.length, 1, 'untätiger Bagger erhält dig-Befehl auf blockierende Zelle nahe HQ');
  assert.equal(digs[0].res.ok, true);
  assert.deepEqual(digs[0].cmd.ids, [digger.id]);
  assert.equal(digs[0].cmd.c0, firstDig % city.cols);
  assert.equal(digs[0].cmd.r0, Math.floor(firstDig / city.cols));
});
