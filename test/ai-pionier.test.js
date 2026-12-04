// KI nutzt den Pionier (Paket K4, repariert in „KI-Pioniere reparieren“): Pioniere in der Kaserne ausbilden, Minen im Bauradius der
// vordersten versorgten FOB legen (echter Befehl layMine / cmdLayMine), Pioniere aus Frontalwellen/Häusern heraushalten und sichtbare
// gegnerische Minen räumen. Gezielte Lagen ohne langen KI-gegen-KI-Lauf.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { SAPPER_ARMY, SAPPER_MAX, SAPPER_MONEY, MINE_BLDG, MINE_SWEEP_SAFE } from '../js/data/ai.js';

BALANCE.slotCap = 1000; // diese Tests prüfen nicht das Einheitenlimit

/** Szene für Ausbildungstests (Kaserne gestubbt). */
function trainScene(army, difficulty = 'normal') {
  const g = new Game({ seed: 7 });
  for (const u of g.units) u.alive = false;
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, difficulty);
  const issued = [];
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  ai.pickProducer = () => ({ id: 9, queue: [] });
  const z = g.zone;
  const fob = { id: 8, type: 'fob', x: z.x - 800, y: z.y, built: true, alive: true, team: 1, store: { bm: 300, mun: 300, fuel: 200 } };
  const s = {
    home: fob,
    ax: fob.x,
    ay: fob.y,
    zone: z,
    combat: Array.from({ length: army }, () => ({ x: 0, y: 0 })),
    units: [],
    own: [],
    builtFobs: [fob],
    producers: [],
    enemies: [],
  };
  return { g, ai, s, z, fob, issued };
}

/** Echte Spielszene (ohne Stub auf g.issue): Team 1 mit echter vorderer FOB und echtem Pionier in g.units. */
function realScene(difficulty = 'normal') {
  const g = new Game({ seed: 7 });
  for (const u of g.units) u.alive = false;
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, difficulty);
  const z = g.zone;
  const fob = g.buildings.find((b) => b.alive && b.built && b.team === 1 && b.type === 'fob');
  fob.store.mun = 300;
  // Einheiten-Befehle protokollieren, aber echt über cmdLayMine / game.issue ausführen
  const log = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    const res = orig(team, cmd);
    log.push({ team, cmd, res });
    return res;
  };
  const u = g.spawnUnit('sapper', 1, fob.x + 60, fob.y);
  g.time = 50;
  return { g, ai, z, fob, u, log };
}

/** Dummy-Pionier für reine Ausbildungs-Zähltests. */
const dummySapper = (id, x = 0, y = 0, order = { type: 'idle' }) => ({ id, type: 'sapper', x, y, order, alive: true, def: UNITS.sapper });

test('Pionier: erst ab SAPPER_ARMY Kampfeinheiten, höchstens SAPPER_MAX und mit SAPPER_MONEY Reserve', () => {
  const { g, ai, s, issued } = trainScene(SAPPER_ARMY - 1);
  ai.sappers(s);
  assert.equal(issued.length, 0, 'unter SAPPER_ARMY kein Pionier');
  s.combat.push({ x: 0, y: 0 });
  g.teams[1].res.money = UNITS.sapper.cost.money + SAPPER_MONEY - 1;
  ai.sappers(s);
  assert.equal(issued.length, 0, 'ohne Geldreserve kein Pionier');
  g.teams[1].res.money = UNITS.sapper.cost.money + SAPPER_MONEY;
  ai.sappers(s);
  assert.deepEqual(issued, [{ type: 'train', buildingId: 9, unit: 'sapper', now: true }], 'dann ein Pionier in der Kaserne');
  issued.length = 0;
  for (let k = 0; k < SAPPER_MAX; k++) s.units.push(dummySapper(100 + k));
  ai.sappers(s);
  assert.equal(issued.length, 0, 'höchstens SAPPER_MAX Pioniere');
});

test('Pionier: auf Leicht keine Ausbildung', () => {
  const { ai, s, issued } = trainScene(SAPPER_ARMY, 'easy');
  ai.sappers(s);
  assert.equal(issued.length, 0);
});

test('Minen (echter cmdLayMine): Punkt liegt im Bauradius der FOB, payerFor erfolgreich und Befehl klappt', () => {
  const { g, ai, fob, u, log } = realScene();
  const s = ai.snapshot();
  ai.minelay(s);
  const lay = log.filter((e) => e.cmd.type === 'layMine');
  assert.equal(lay.length, 1, 'genau ein layMine-Befehl');
  assert.equal(lay[0].res.ok, true, `cmdLayMine muss gelingen (Grund: ${lay[0].res.reason})`);
  assert.deepEqual(lay[0].cmd.ids, [u.id]);
  assert.equal(u.order.type, 'layMine', 'Pionier hat echten layMine-Auftrag');
  assert.ok(Math.hypot(lay[0].cmd.x - fob.x, lay[0].cmd.y - fob.y) <= BALANCE.fob.buildRadius, 'Punkt im Bauradius der FOB');
  assert.ok(g.payerFor(1, lay[0].cmd.x, lay[0].cmd.y, BALANCE.sapper.mineCost), 'FOB-Lager deckt Minenkosten');
  // Sperre innerhalb MINE_EVERY s
  u.order = { type: 'idle' };
  log.length = 0;
  ai.minelay(ai.snapshot());
  assert.equal(log.length, 0, 'innerhalb MINE_EVERY s kein neuer Befehl');
});

test('Minen (echter cmdLayMine): einquartierter Pionier (u.house) bekommt keinen layMine-Befehl', () => {
  const { g, ai, u, log } = realScene();
  u.house = { id: 999, alive: true };
  ai.minelay(ai.snapshot());
  assert.equal(log.length, 0, 'einquartierter Pionier wird ignoriert (kein „Kein Pionier gewählt“)');
  assert.equal(u.order.type, 'idle');
});

test('Minen (echter cmdLayMine): nur ohne Auftrag, unter maxMines und mit Munition im FOB-Lager', () => {
  const { g, ai, fob, u, log } = realScene();
  // 1. FOB ohne Munition → kein Befehl (kein Fehlversuch „Kein FOB-Lager in Reichweite“)
  fob.store.mun = BALANCE.sapper.mineCost.mun - 1;
  ai.minelay(ai.snapshot());
  assert.equal(log.length, 0, 'ohne genug Munition im FOB-Lager kein layMine');
  fob.store.mun = 300;
  // 2. Pionier im Gefecht → kein Befehl
  u.order = { type: 'attack', targetId: 1 };
  ai.minelay(ai.snapshot());
  assert.equal(log.length, 0, 'Pionier im Gefecht legt keine Mine');
  // 3. Bereits maxMines gelegt → kein Befehl
  u.order = { type: 'idle' };
  for (let k = 0; k < BALANCE.sapper.maxMines; k++) g.sapperMines.push({ x: 0, y: 0, team: 1, owner: u.id, clear: 0 });
  ai.minelay(ai.snapshot());
  assert.equal(log.length, 0, 'voll belegt: keine Mine mehr');
});

test('Minen: nicht auf eigene Gebäude und ohne FOB keine Befehle', () => {
  const { g, ai, fob, log } = realScene();
  const s = ai.snapshot();
  // Eigenes Gebäude in Richtung Zone im Bauradius der FOB
  const dir = Math.atan2(g.zone.y - fob.y, g.zone.x - fob.x);
  const bx = fob.x + Math.cos(dir) * 250;
  const by = fob.y + Math.sin(dir) * 250;
  s.own.push({ id: 30, type: 'house', x: bx, y: by, alive: true, team: 1 });
  for (let k = 0; k < 20; k++) {
    const p = ai.minePoint(s, fob);
    if (p) {
      assert.ok(Math.hypot(p.x - bx, p.y - by) > MINE_BLDG, 'Abstand zum eigenen Gebäude');
      assert.ok(g.payerFor(1, p.x, p.y, BALANCE.sapper.mineCost), 'Punkt zahlbar');
    }
  }
  s.builtFobs = [];
  s.home = null;
  ai.minelay(s);
  assert.equal(log.length, 0, 'ohne FOB und Hauptstadt kein Befehl');
});

test('Pionier-Reserve: Pioniere mit offenen Minen und 1 Reserve-Pionier bleiben aus Frontalwellen heraus', () => {
  const { g, ai, fob, u } = realScene();
  const u2 = g.spawnUnit('sapper', 1, fob.x + 80, fob.y);
  let s = ai.snapshot();
  let hold = ai.sapperHold(s);
  assert.ok(hold.has(u.id) && hold.has(u2.id), 'beide Pioniere mit offenen Minen zurückgehalten');
  // Beide haben alle maxMines gelegt: der erste bleibt in Reserve, der zweite darf mit der Armee ziehen
  for (let k = 0; k < BALANCE.sapper.maxMines; k++) {
    g.sapperMines.push({ x: 0, y: 0, team: 1, owner: u.id, clear: 0 });
    g.sapperMines.push({ x: 0, y: 0, team: 1, owner: u2.id, clear: 0 });
  }
  s = ai.snapshot();
  hold = ai.sapperHold(s);
  assert.ok(hold.has(u.id), 'erster Pionier bleibt für Pionieraufgaben in Reserve');
  assert.ok(!hold.has(u2.id), 'zweiter Pionier nach allen Minen frei für die Armee');
});

test('Minenräumen: sichtbare gegnerische Mine wird im sicheren Umfeld geräumt, bei nahem Gegner nicht', () => {
  const { g, ai, fob, u, log } = realScene();
  // Gegnerische Mine in Sichtweite eines eigenen Soldaten (spotAny = 25 px), Pionier steht 120 px entfernt
  const mx = fob.x + 200;
  const my = fob.y;
  g.spawnUnit('rifleman', 1, mx + 10, my);
  g.sapperMines.push({ x: mx, y: my, team: 0, owner: 999, clear: 0 });
  // 1. Mit sichtbarem bewaffnetem Gegner in MINE_SWEEP_SAFE: kein Räumbefehl
  const foe = g.spawnUnit('rifleman', 0, mx + Math.min(120, MINE_SWEEP_SAFE - 20), my);
  g.updateFog();
  ai.minesweep(ai.snapshot());
  assert.equal(log.length, 0, 'Gegner zu nah: nicht zum Minenräumen schicken');
  // 2. Gegner weg → Pionier bekommt Marschbefehl zur Mine
  foe.alive = false;
  ai.minesweep(ai.snapshot());
  const moves = log.filter((e) => e.cmd.type === 'move');
  assert.equal(moves.length, 1, 'ein Marschbefehl zur Mine');
  assert.equal(moves[0].res.ok, true);
  assert.deepEqual(moves[0].cmd.ids, [u.id]);
  assert.ok(Math.hypot(moves[0].cmd.x - mx, moves[0].cmd.y - my) <= BALANCE.sapper.clearRange, 'Ziel liegt in clearRange');
  // 3. Steht der Pionier bereits in clearRange, unterbricht weder minesweep noch minelay das Räumen
  u.x = mx;
  u.y = my;
  u.order = { type: 'idle' };
  log.length = 0;
  g.time += 30;
  ai.minesweep(ai.snapshot());
  ai.minelay(ai.snapshot());
  assert.equal(log.length, 0, 'räumender Pionier bleibt stehen und wird nicht zum Minenlegen weggeschickt');
});
