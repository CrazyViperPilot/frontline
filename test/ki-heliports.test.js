// KI-Heliports und Kampfhubschrauber: Skalierung der Heliports nach Schwierigkeit, Kerosintank & Munitionslager
// im Versorgungsradius (aiHeliDepots), Vorrang für Kampfhubschrauber vor Drohne/FPV, sauberes Landen von Späher/Drohne
// zum Tanken und Munitionsprüfung in gunshipOps().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { aiHeliDepots, cityAiMemory } from '../js/ai/cityai.js';
import { aiNeed, heliportTarget } from '../js/ai/city/need.js';
import { CITY } from '../js/data/city.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { UNITS } from '../js/data/units.js';
import { isPart } from '../js/game/city/cells.js';
import { supplier } from '../js/game/aircraft.js';
import { GUN_FROM, GUN_FUEL, GUN_AMMO, GUN_MIN, GUN_SAVE_FROM, GUN_SAVE_MAX, GUN_SAVE_PAUSE, SCOUT_FUEL, FPV_ARMY, FPV_MONEY } from '../js/data/ai.js';

const DT = 0.05;
const run = (g, s) => {
  for (let i = 0; i < s / DT; i++) g.update(DT);
};

test('heliportTarget() und aiNeed(): Heliport-Zielzahl skaliert nach Arbeitsstätten und Schwierigkeit', () => {
  const A = CITY.ai;
  assert.equal(heliportTarget(0, 'normal'), 0);
  assert.equal(heliportTarget(1, 'easy'), A.producers.heliport);
  assert.equal(heliportTarget(30, 'easy'), A.heliMax.easy, 'Leicht bleibt auf heliMax.easy');

  assert.equal(heliportTarget(A.heliMoreFrom - 1, 'normal'), A.producers.heliport);
  assert.equal(heliportTarget(A.heliMoreFrom, 'normal'), A.producers.heliport + 1);
  assert.equal(heliportTarget(A.heliMoreFrom + A.heliStep, 'normal'), A.producers.heliport + 2);
  assert.equal(heliportTarget(40, 'normal'), A.heliMax.normal, 'Normal erreicht heliMax.normal');
  assert.equal(heliportTarget(40, 'hard'), A.heliMax.hard, 'Schwer erreicht heliMax.hard');
  assert.ok(A.heliMax.hard > A.heliMax.normal, 'Schwer plant mehr Heliports als Normal');

  // aiNeed fordert fehlende Heliports nach Schwierigkeit an
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  c.stats.powerUse = 0;
  c.stats.fill = 1;
  const needHard = aiNeed(g, c, { res: 40, com: 24, barracks: 2, factory: 2, heliport: A.heliMax.normal }, null, 'hard');
  assert.equal(needHard, 'heliport', 'Schwer fordert über Normal-Obergrenze hinaus einen weiteren Heliport an');
  const needNormal = aiNeed(g, c, { res: 40, com: 24, barracks: 2, factory: 2, heliport: A.heliMax.normal }, null, 'normal');
  assert.notEqual(needNormal, 'heliport', 'Normal baut über heliMax.normal hinaus keinen weiteren Heliport');
});

test('aiHeliDepots(): baut angeschlossenen Kerosintank und Munitionslager im Versorgungsradius der Heliports', () => {
  const g = new Game({ seed: 3, buildRules: true });
  const c = g.city[0];
  const m = g.mainFob(0);
  g.teams[0].res.money = 50000;
  m.store.bm = 10000;
  m.store.mun = 10000;
  c.kero = 2000;
  c.popF = 200;
  g.fog[0].revealAll?.();

  // Einen Heliport neben einer beliebigen Startstraße bauen
  const roads = c.list.filter((i) => c.kind[i] === KIND_ID.road);
  assert.ok(roads.length > 0, 'Startstraße vorhanden');
  let padCell = -1;
  for (const road of roads) {
    for (const [dq, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = (road % c.cols) + dq;
      const r = Math.floor(road / c.cols) + dr;
      if (q < 0 || r < 0 || q >= c.cols || r >= c.rows) continue;
      if (g.issue(0, { type: 'city', kind: 'heliport', c0: q, r0: r, c1: q, r1: r }).ok) {
        padCell = r * c.cols + q;
        break;
      }
    }
    if (padCell >= 0) break;
  }
  assert.ok(padCell >= 0, 'Heliport gebaut');

  const mem = cityAiMemory();
  assert.equal(aiHeliDepots(g, c, m, 0, mem), true, 'baut erstes Lager (ktank)');
  assert.equal(aiHeliDepots(g, c, m, 0, mem), true, 'baut zweites Lager (mdepot)');
  assert.equal(aiHeliDepots(g, c, m, 0, mem), false, 'beide Lager im Radius → kein drittes');

  // Fertig wachsen und über das Straßennetz füllen lassen
  run(g, CITY.growTime + 8);
  const pad = c.ents.get(padCell);
  assert.ok(pad?.alive, 'Heliport fertig');
  const kt = supplier(g, pad, KIND_ID.ktank);
  const md = supplier(g, pad, KIND_ID.mdepot);
  assert.ok(kt, 'Kerosintank im Versorgungsradius und befüllt');
  assert.ok(md, 'Munitionslager im Versorgungsradius und befüllt');

  // Distanz tatsächlich <= supplyRadius
  const R = CITY.air.supplyRadius * c.cell;
  assert.ok(Math.hypot(kt.x - pad.x, kt.y - pad.y) <= R);
  assert.ok(Math.hypot(md.x - pad.x, md.y - pad.y) <= R);
  const ktCount = c.list.filter((i) => !isPart(c, i) && c.kind[i] === KIND_ID.ktank).length;
  const mdCount = c.list.filter((i) => !isPart(c, i) && c.kind[i] === KIND_ID.mdepot).length;
  assert.equal(ktCount, 1, 'genau ein Kerosintank');
  assert.equal(mdCount, 1, 'genau ein Munitionslager');
});

test('kamikaze(): lässt freie Heliports für fehlende Kampfhubschrauber frei', () => {
  const g = new Game({ seed: 3 });
  const ai = new AI(g, 0, 'normal');
  g.teams[0].res.money = 10000;
  const issued = [];
  g.issue = (t, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  const z = g.zone;
  const pad1 = { id: 101, built: true, alive: true, team: 0, produces: CITY.produces.heliport, queue: [] };
  const pad2 = { id: 102, built: true, alive: true, team: 0, produces: CITY.produces.heliport, queue: [] };
  const combat = Array.from({ length: Math.max(GUN_FROM, FPV_ARMY) }, () => ({ x: 0, y: 0 }));
  const tank = { id: 201, type: 'tank', x: z.x, y: z.y, def: { armor: 'heavy', air: false } };

  // Nur 1 freier Heliport, 1 Kampfhubschrauber fehlt → FPV wartet
  const s1 = { home: true, ax: z.x - 500, ay: z.y, zone: z, combat, units: [], producers: [pad1], enemies: [tank] };
  ai.kamikaze(s1);
  assert.equal(issued.length, 0, 'letzter freier Heliport bleibt für Kampfhubschrauber frei');

  // 2 freie Heliports, 1 Kampfhubschrauber fehlt → FPV darf ausbilden
  const s2 = { ...s1, producers: [pad1, pad2] };
  g.teams[0].res.money = UNITS.fpv.cost.money + FPV_MONEY + 500;
  ai.kamikaze(s2);
  assert.ok(issued.some((c) => c.type === 'train' && c.unit === 'fpv'), 'FPV bildet mit freiem Überschuss-Heliport aus');
});

test('scout() und drone(): landen bei Treibstoffmangel auf versorgtem Heliport statt über der Hauptstadt zu schweben', () => {
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  const ai = new AI(g, 0, 'normal');
  const sent = [];
  g.issue = (t, cmd) => {
    sent.push(cmd);
    return { ok: true };
  };
  const padCell = 5 * c.cols + 5;
  const ktCell = 5 * c.cols + 6;
  c.kind[padCell] = KIND_ID.heliport;
  c.level[padCell] = 1;
  const pad = { id: 301, alive: true, team: 0, cityCell: padCell, x: c.x0 + 5.5 * c.cell, y: c.y0 + 5.5 * c.cell };
  c.ents.set(padCell, pad);
  const ktank = { id: 302, alive: true, team: 0, cityCell: ktCell, x: c.x0 + 6.5 * c.cell, y: c.y0 + 5.5 * c.cell, stock: 100 };
  c.kind[ktCell] = KIND_ID.ktank;
  c.level[ktCell] = 1;
  c.ents.set(ktCell, ktank);
  const get = g.getEntity.bind(g);
  g.getEntity = (id) => (id === pad.id ? pad : get(id));

  const bird = g.spawnUnit('littlebird', 0, pad.x + 500, pad.y);
  bird.heli = { home: pad.id, phase: 'air', t: 0, alt: 1 };
  bird.fuel = bird.def.fuelMax * (SCOUT_FUEL - 0.1);
  bird.order = { type: 'idle' };

  ai.scout({ ...ai.snapshot(), units: [bird] });
  assert.equal(sent.at(-1)?.type, 'land', 'Späher landet auf versorgtem Heliport');
  assert.equal(sent.at(-1)?.airportId, pad.id);

  // Ohne Kerosin im Tank: Rückfall auf Hauptstadt (move)
  sent.length = 0;
  ai.memo = {};
  ktank.stock = 0;
  ai.scout({ ...ai.snapshot(), units: [bird] });
  assert.equal(sent.at(-1)?.type, 'move', 'ohne Kerosintank Rückfall auf Hauptstadt');
});

test('gunshipOps(): wartet gelandet auf Munition (GUN_AMMO) und greift danach sofort an', () => {
  const g = new Game({ seed: 3 });
  const m = g.mainFob(0);
  const ai = new AI(g, 0, 'normal');
  const u = g.spawnUnit('gunship', 0, m.x + 80, m.y + 80);
  u.heli = { home: 'pad', phase: 'landed', t: 0, alt: 0 };
  const pad = { id: 'pad', alive: true, x: u.x, y: u.y };
  const get = g.getEntity.bind(g);
  g.getEntity = (id) => (id === 'pad' ? pad : get(id));
  const sent = [];
  const issue = g.issue.bind(g);
  g.issue = (t, cmd) => (sent.push(cmd), issue(t, cmd));
  const raider = g.spawnUnit('ifv', 1, m.x + 200, m.y + 150);
  assert.ok(UNITS.ifv.cost.money > GUN_MIN, 'einzelner Schützenpanzer liegt über GUN_MIN');

  // Voller Treibstoff, aber Munition unter GUN_AMMO → bleibt gelandet
  u.fuel = u.def.fuelMax * GUN_FUEL;
  u.ammo = u.def.ammoMax * (GUN_AMMO - 0.05);
  ai.memo = {};
  ai.gunshipOps({ ...ai.snapshot(), enemies: [raider] });
  assert.equal(sent.length, 0, 'ohne genug Munition kein Start');

  // Nachgeladen ab GUN_AMMO → greift sofort an
  u.ammo = u.def.ammoMax * GUN_AMMO;
  ai.memo = {};
  ai.gunshipOps({ ...ai.snapshot(), enemies: [raider] });
  assert.equal(sent.at(-1)?.type, 'attack', 'betankt und munitioniert: sofortiger Start');
  assert.equal(sent.at(-1)?.targetId, raider.id);
});

test('gunships(): begrenztes Sparen (saveForGunship) ab GUN_SAVE_FROM, bricht nach GUN_SAVE_MAX ab und pausiert GUN_SAVE_PAUSE s', () => {
  const g = new Game({ seed: 3 });
  const ai = new AI(g, 0, 'normal');
  g.teams[0].res.money = 500;
  const pad = { id: 401, built: true, alive: true, team: 0, produces: CITY.produces.heliport, queue: [] };
  const combat = Array.from({ length: GUN_FROM }, () => ({ x: 0, y: 0 }));
  const baseSnap = { own: [], units: [], helis: [], combat, producers: [pad], alarm: false };

  // Vor GUN_SAVE_FROM kein Sparen
  g.time = GUN_SAVE_FROM - 1;
  ai.gunships(baseSnap);
  assert.equal(ai.saveForGunship, false, 'vor GUN_SAVE_FROM kein Sparen');

  // Bei Alarm kein Sparen
  g.time = GUN_SAVE_FROM;
  ai.gunships({ ...baseSnap, alarm: true });
  assert.equal(ai.saveForGunship, false, 'bei Alarm kein Sparen');

  // Ab GUN_SAVE_FROM ohne Alarm: Sparen startet
  ai.gunships(baseSnap);
  assert.equal(ai.saveForGunship, true, 'Sparen auf Kampfhubschrauber aktiv');
  assert.equal(ai.gunSaveSince, GUN_SAVE_FROM);

  // Nach GUN_SAVE_MAX Abbruch und Pause
  g.time = GUN_SAVE_FROM + GUN_SAVE_MAX;
  ai.gunships(baseSnap);
  assert.equal(ai.saveForGunship, false, 'nach GUN_SAVE_MAX abgebrochen');
  assert.equal(ai.gunSaveSince, null);

  // Während GUN_SAVE_PAUSE kein neues Sparen
  g.time = GUN_SAVE_FROM + GUN_SAVE_MAX + GUN_SAVE_PAUSE - 1;
  ai.gunships(baseSnap);
  assert.equal(ai.saveForGunship, false, 'während GUN_SAVE_PAUSE kein Sparen');

  // Danach wieder erlaubt
  g.time = GUN_SAVE_FROM + GUN_SAVE_MAX + GUN_SAVE_PAUSE;
  ai.gunships(baseSnap);
  assert.equal(ai.saveForGunship, true, 'nach GUN_SAVE_PAUSE neuer Sparversuch erlaubt');
});
