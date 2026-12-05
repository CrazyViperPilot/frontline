// KI-Lücken (seit v5.71, P6): Luftabwehr nach Art der Luftgegner (Gepard, Flak, SAM), Scharfschützen gegen viele Soldaten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { UNITS } from '../js/data/units.js';
import { AIR_PER, AIR_MAX, AIR_MEMORY, SNIPER_FROM, SNIPER_ARMY, SNIPER_SHARE } from '../js/data/ai.js';

const DT = 0.1;
function run(g, ai, s) {
  for (let i = 0; i < Math.round(s / DT); i++) {
    ai.update(DT);
    g.update(DT);
  }
}
const queued = (g, team, unit) => g.buildings.filter((b) => b.alive && b.team === team).reduce((n, b) => n + (b.queue ?? []).filter((e) => (e.unit ?? e) === unit).length, 0);
const has = (g, team, unit) => g.units.some((u) => u.alive && u.team === team && u.type === unit) || queued(g, team, unit) > 0;

/** Zustand für counterMix: gesehene Gegner (def aus UNITS) und eigene Kampfeinheiten. */
const situation = (foes, own = 0) => ({ enemies: foes.map((type) => ({ def: UNITS[type] })), combat: Array.from({ length: own }, () => ({})) });
const sumOf = (mix) => Object.values(mix).reduce((a, v) => a + v, 0);

test('Luftabwehr: gesehene Hubschrauber → Gepard und Flak, kein SAM', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const mix = ai.counterMix(situation(['gunship', 'gunship', 'gunship', 'gunship', 'gunship']));
  assert.ok(mix.gepard > 0, 'Gepard');
  assert.ok(mix.flak > 0, 'Flak');
  assert.equal(mix.sam, undefined, 'kein SAM gegen Hubschrauber');
  assert.ok(Math.abs(sumOf(mix) - 1) < 1e-9, 'Mischung ergibt 1');
  const total = 5 * AIR_PER;
  assert.ok(Math.abs(mix.gepard - total * 0.6) < 1e-9, 'Gepard 60 % der Hubschrauber-Luftabwehr');
  assert.ok(Math.abs(mix.flak - total * 0.4) < 1e-9, 'Flak 40 % der Hubschrauber-Luftabwehr');
});

test('Luftabwehr: gesehene Flugzeuge → SAM und Gepard, keine Flak', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const mix = ai.counterMix(situation(['f16', 'f16']));
  assert.ok(mix.sam > 0, 'SAM');
  assert.ok(mix.gepard > 0, 'Gepard');
  assert.equal(mix.flak, undefined, 'keine Flak gegen Flugzeuge');
  assert.ok(Math.abs(mix.sam - 2 * AIR_PER * 0.7) < 1e-9, 'SAM 70 % des Luftanteils');
});

test('Luftabwehr: höchstens AIR_MAX der Kampfeinheiten', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const many = Array(30).fill('gunship').concat(Array(30).fill('f16'));
  const mix = ai.counterMix(situation(many));
  const air = (mix.gepard ?? 0) + (mix.flak ?? 0) + (mix.sam ?? 0);
  assert.ok(Math.abs(air - AIR_MAX) < 1e-9, `Luftabwehr ${air} = AIR_MAX ${AIR_MAX}`);
});

test('Luftabwehr: ohne Sicht nach AIR_MEMORY keine mehr', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  assert.ok(ai.counterMix(situation(['gunship'])).flak > 0);
  g.time += AIR_MEMORY * 0.5;
  assert.ok(ai.counterMix(situation([])).flak > 0, 'innerhalb des Gedächtnisses gemerkt');
  g.time += AIR_MEMORY;
  assert.equal(ai.counterMix(situation([])).flak, undefined, 'nach dem Gedächtnis vergessen');
  assert.equal(ai.counterMix(situation([])).gepard, undefined);
});

test('Leicht: keine Luftabwehr und keine Scharfschützen', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'easy');
  const mix = ai.counterMix(situation(['gunship', 'f16', ...Array(SNIPER_FROM).fill('rifleman')], SNIPER_ARMY));
  for (const u of ['gepard', 'flak', 'sam', 'sniper']) assert.equal(mix[u], undefined, u);
});

test('Scharfschützen erst ab den Schwellen', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const foes = Array(SNIPER_FROM).fill('rifleman');
  assert.equal(ai.counterMix(situation(foes.slice(1), SNIPER_ARMY)).sniper, undefined, 'zu wenig gesehene Soldaten');
  assert.equal(ai.counterMix(situation(foes, SNIPER_ARMY - 1)).sniper, undefined, 'zu kleine eigene Armee');
  const mix = ai.counterMix(situation(foes, SNIPER_ARMY));
  assert.ok(Math.abs(mix.sniper - SNIPER_SHARE) < 1e-9, 'Anteil wie konfiguriert');
  assert.ok(Math.abs(sumOf(mix) - 1) < 1e-9);
});

test('KI gibt tatsächlich Befehl für Luftabwehr, wenn Hubschrauber gesehen werden', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const m = g.mainFob(1);
  g.teams[1].res.money = 20000;
  for (let k = 0; k < 4; k++) {
    const h = g.spawnUnit('gunship', 0, m.x + 250 + k * 30, m.y + 250);
    h.hp = 1e6;
    h.weapons.forEach((w) => (w.rounds = 0));
  }
  for (let s = 0; s < 120 && !(has(g, 1, 'flak') || has(g, 1, 'gepard')); s += 5) {
    g.teams[1].res.money = 20000;
    g.city[1].metal = Math.max(g.city[1].metal, 1000); // Stahl wie Geld: der Test prüft die Wahl, nicht die Wirtschaft
    run(g, ai, 5);
  }
  assert.ok(has(g, 1, 'flak') || has(g, 1, 'gepard'), 'Flak oder Gepard in Ausbildung oder fertig');
});

test('KI bildet Scharfschützen aus, wenn viele Soldaten sichtbar sind', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const m = g.mainFob(1);
  for (let k = 0; k < SNIPER_ARMY; k++) g.spawnUnit('rifleman', 1, m.x + 300 + (k % 4) * 25, m.y + 300 + Math.floor(k / 4) * 25);
  for (let k = 0; k < SNIPER_FROM; k++) {
    const e = g.spawnUnit('rifleman', 0, m.x + 150 + (k % 5) * 20, m.y + 150 + Math.floor(k / 5) * 20); // nah genug, um sichtbar zu sein
    e.hp = 1e6; // unverwundbar und ohne Munition, damit die eigene Armee nicht vorher stirbt
    e.weapons.forEach((w) => (w.rounds = 0));
  }
  for (let s = 0; s < 240 && !has(g, 1, 'sniper'); s += 5) {
    g.teams[1].res.money = 20000;
    run(g, ai, 5);
  }
  assert.ok(has(g, 1, 'sniper'), 'Scharfschütze in Ausbildung oder fertig');
});

// Paket „Jets und Späher“: Späher und Drohne halten Abstand zu gesehener Flugabwehr und landen angeschlagen
test('Späher: Reichweite gegen Luftziele, Ausweichen aus der Reichweite, angeschlagen zum Heliport', async () => {
  const { airReach } = await import('../js/ai/army/combat.js');
  const { SCOUT_MARGIN, SCOUT_HP } = await import('../js/data/ai.js');
  assert.equal(airReach(UNITS.flak), UNITS.flak.weapons.find((w) => w.id === 'flak').range);
  assert.equal(airReach(UNITS.tank), 220, 'MG des Panzers trifft Hubschrauber, die Kanone nicht');
  assert.equal(airReach(UNITS.littlebird), 0);
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const s0 = ai.snapshot();
  const mx = (s0.ax + s0.zone.x) / 2;
  const my = (s0.ay + s0.zone.y) / 2;
  const bird = g.spawnUnit('littlebird', 1, mx, my);
  const flak = { x: mx + 100, y: my, def: UNITS.flak, alive: true };
  const s = { ...ai.snapshot(), enemies: [flak] };
  assert.equal(ai.threatAt(s, bird.x, bird.y), true);
  assert.equal(ai.airSafety(s, bird, 'scout'), true);
  assert.equal(bird.order.type, 'move');
  const d = Math.hypot(bird.order.x - flak.x, bird.order.y - flak.y);
  assert.ok(d > airReach(UNITS.flak) + SCOUT_MARGIN, `Ausweichpunkt ${Math.round(d)} px von der Flak`);
  // ohne Gefahr kein Befehl
  assert.equal(ai.airSafety({ ...s, enemies: [] }, bird, 'scout'), false);
  // angeschlagen mit Heliport: Landebefehl
  const pad = { id: -1, alive: true };
  bird.heli = { home: 'pad', phase: 'air' };
  const get = g.getEntity.bind(g);
  g.getEntity = (id) => (id === 'pad' ? pad : get(id));
  bird.hp = bird.maxHp * (SCOUT_HP - 0.1);
  const sent = [];
  const issue = g.issue.bind(g);
  g.issue = (t, cmd) => (sent.push(cmd.type), issue(t, cmd));
  assert.equal(ai.airSafety({ ...s, enemies: [] }, bird, 'scout'), true);
  assert.deepEqual(sent, ['land']);
});

// Paket „Aufklären und Luftschlag“: Zielwahl des Luftschlags
test('Luftschlag-Ziel: wertvollste gesehene Gruppe, nicht unter Flugabwehr, Feindkontakt zählt mehr', async () => {
  const { STRIKE_MIN, STRIKE_AA_MARGIN } = await import('../js/data/ai.js');
  const { airReach } = await import('../js/ai/army/combat.js');
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const base = ai.snapshot();
  let id = 9000;
  const foe = (type, x, y) => ({ id: id++, kind: 'unit', type, def: UNITS[type], x, y, alive: true });
  const at = (dx, dy) => [base.zone.x + dx, base.zone.y + dy];
  const tankA = foe('tank', ...at(0, 0));
  const tankB = foe('tank', ...at(60, 0));
  const lone = foe('rifleman', ...at(1500, 0));
  const s = { ...base, enemies: [tankA, tankB, lone], units: [] };
  const t = ai.strikeTarget(s);
  assert.ok(t === tankA || t === tankB, 'Panzergruppe ist das Ziel');
  assert.ok(2 * UNITS.tank.cost.money >= STRIKE_MIN);
  // Flak daneben: kein Luftschlag dorthin
  const flak = foe('flak', ...at(30, airReach(UNITS.flak, 'jet', 20) + STRIKE_AA_MARGIN - 50));
  assert.equal(ai.strikeTarget({ ...s, enemies: [tankA, tankB, lone, flak] }), null);
  // ein Schütze allein lohnt nicht, mit eigenen Truppen daneben auch nicht (zu billig)
  assert.equal(ai.strikeTarget({ ...s, enemies: [lone] }), null);
});

// Paket „KI-Luftschläge und Kerosin“: F-22 kein Leer-Kreisen, Flächen-Luftschlag ohne targetId, Drohne lenkt nicht ab
test('jets(): F-22 kreist nicht leer ohne Luftziel, fängt aber U-2 ab; Luftschlag gegen Bodengruppe ohne targetId und nicht durch Drohne abgelenkt', async () => {
  const { CITY } = await import('../js/data/city.js');
  const { KIND_ID } = await import('../js/data/citykinds.js');
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const c = g.city[1];
  // Einen fertigen Stellplatz für standsOf() bereitstellen
  const m = g.mainFob(1);
  const stand = { id: 777, alive: true, built: true, team: 1, type: 'stand', x: m.x, y: m.y, queue: [], cityCell: 0 };
  c.kind[0] = KIND_ID.stand;
  c.level[0] = 1;
  c.ents.set(0, stand);
  const issued = [];
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  const jet = (id, type) => ({
    id, kind: 'unit', type, team: 1, def: UNITS[type], x: m.x, y: m.y, alive: true,
    parked: true, jet: { ready: true, qra: null, alert: true, home: stand.id }, order: { type: 'idle' },
  });
  const foe = (id, type, x, y, extra = {}) => ({ id, kind: 'unit', type, team: 0, def: UNITS[type], x, y, alive: true, ...extra });
  const base = ai.snapshot();

  // 1. F-22 ohne Luftziele: bleibt am Boden (kein attackMove auf die Zone)
  g.time = 100;
  ai.jets({ ...base, units: [jet(1, 'f22')], enemies: [] });
  assert.equal(issued.filter((x) => x.type === 'attackMove').length, 0, 'F-22 startet nicht auf Leer-Patrouille');
  assert.equal(issued.filter((x) => x.type === 'attack').length, 0, 'F-22 greift ohne Luftziel nicht an');

  // 2. F-22 mit gesehener U-2: startet Abfangangriff
  issued.length = 0;
  g.time = 120;
  const u2 = foe(50, 'u2', base.zone.x, base.zone.y, { parked: false });
  ai.jets({ ...base, units: [jet(1, 'f22')], enemies: [u2] });
  assert.deepEqual(issued.filter((x) => x.type === 'attack'), [{ type: 'attack', ids: [1], targetId: 50 }], 'F-22 fängt hochfliegende U-2 ab');

  // 3. F-16 mit Bodengruppe UND einer einzelnen günstigen Drohne: fliegt Boden-Luftschlag ohne targetId (Flächenschlag)
  issued.length = 0;
  g.time = 150;
  const tank = foe(60, 'tank', base.zone.x, base.zone.y);
  const drone = foe(61, 'drone', base.zone.x + 200, base.zone.y, { parked: false });
  ai.jets({ ...base, units: [jet(2, 'f16')], enemies: [tank, drone] });
  const strikes = issued.filter((x) => x.type === 'airstrike');
  assert.equal(strikes.length, 1, 'Luftschlag trotz einzelner Drohne ausgelöst');
  assert.equal(strikes[0].targetId, undefined, 'Bodengruppen-Luftschlag ohne targetId (Flächenschlag)');
  assert.equal(issued.filter((x) => x.type === 'attack').length, 0, 'Drohne lenkt Mehrzweckjet nicht vom Luftschlag ab');

  // 4. Gebäudeziel (FOB) behält targetId
  issued.length = 0;
  g.time = 200;
  const enemyFob = { id: 88, kind: 'building', type: 'fob', team: 0, main: false, x: base.zone.x, y: base.zone.y, alive: true, built: true };
  ai.seenFobs.set(enemyFob.id, enemyFob);
  ai.jets({ ...base, units: [jet(2, 'f16')], enemies: [] });
  const fobStrikes = issued.filter((x) => x.type === 'airstrike');
  assert.equal(fobStrikes.length, 1, 'Luftschlag auf gemerkte FOB');
  assert.equal(fobStrikes[0].targetId, 88, 'Gebäudeziel behält targetId');
  assert.ok(CITY.ai.keroMax >= 1 && KIND_ID.runway > 0);
});

