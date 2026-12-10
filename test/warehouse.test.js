// Außenlager (Paket „Lagerhalle“, seit Paket „Ein Lagertyp“ jedes Lager außer dem Hauptlager): füllt sich über die Straße aus dem
// Hauptlager, LKW laden dort, Einheiten im Umkreis füllen nach; je eines im Radius jeder vorderen FOB.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { Controller } from '../js/ui/controller.js';
import { Camera } from '../js/render/camera.js';
import { CITY } from '../js/data/city.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { isHall } from '../js/game/city/cells.js';
import { fobRadius } from '../js/game/entities.js';
import { BALANCE } from '../js/data/balance.js';
import { connectRoad } from '../js/game/city/roadnet.js';
import { transportOf } from '../js/game/transport.js';
import { feedFactor } from '../js/game/city/economy.js';
import { spot, run } from './cityhelp.js';
import { fobAt } from './gamehelp.js';
import { withValue } from './util.js';

/** Spiel mit einer vorderen FOB (Team 0) und einem fertigen, angeschlossenen Außenlager an ihr. */
function scene() {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const m = g.mainFob(0);
  const f = fobAt(g, 0, m.x, m.y);
  const c = g.city[0];
  const p = spot(g, 2, 2, 0, f);
  const r = g.issue(0, { type: 'city', kind: 'depot', c0: p.c, r0: p.r, c1: p.c + 1, r1: p.r + 1 });
  assert.equal(r.ok, true, r.reason);
  const a = r.anchor ?? p.r * c.cols + p.c;
  withValue(CITY.transport, 'connectMax', 400, () => assert.ok(connectRoad(g, c, a, false) >= 0, 'Weg zum Lager'));
  run(g, CITY.growTime + 1);
  const hall = c.ents.get(a);
  assert.ok(hall && c.level[a] >= 1 && isHall(c, a), 'Außenlager steht');
  return { g, c, a, hall, m };
}

test('Lager: eines im Radius des Rathauses (das Hauptlager) und je eines im Radius jeder vorderen FOB; die Lagerhalle ist stillgelegt', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = g.city[0];
  const m = g.mainFob(0);
  const p = spot(g, 2, 2);
  const home = g.issue(0, { type: 'city', kind: 'depot', c0: p.c, r0: p.r, c1: p.c + 1, r1: p.r + 1 });
  assert.equal(home.ok, false);
  assert.match(home.reason, /schon ein Lager/, 'am Rathaus steht das Hauptlager');
  assert.match(g.issue(0, { type: 'city', kind: 'warehouse', c0: p.c, r0: p.r, c1: p.c + 1, r1: p.r + 1 }).reason, /nicht mehr baubar/);
  const f = fobAt(g, 0, m.x, m.y);
  const q = spot(g, 2, 2, 0, f);
  assert.equal(g.issue(0, { type: 'city', kind: 'depot', c0: q.c, r0: q.r, c1: q.c + 1, r1: q.r + 1 }).ok, true);
  const q2 = spot(g, 2, 2, 0, f);
  const second = g.issue(0, { type: 'city', kind: 'depot', c0: q2.c, r0: q2.r, c1: q2.c + 1, r1: q2.r + 1 });
  assert.equal(second.ok, false);
  assert.match(second.reason, /schon ein Lager/);
  assert.ok(c.list.length > 0);
});

test('Außenlager füllt sich über die Straße aus dem Hauptlager (je Sorte, bis capitalCap), das Hauptlager behält keep', () => {
  const { g, hall, m } = scene();
  for (const b of g.buildings) if (b.type === 'fob' && !b.main) b.store.bm = b.store.mun = b.store.fuel = BALANCE.logistics.storeCap; // FOBs voll: die Halle behält
  const before = { ...m.store };
  run(g, 20);
  const st = hall.store;
  for (const k of ['bm', 'mun', 'fuel']) {
    assert.ok(st[k] > 0, `${k} angekommen: ${st[k]}`);
    assert.ok(st[k] <= BALANCE.logistics.capitalCap + 1e-6, `${k} bis capitalCap`);
  }
  assert.ok(m.store.mun < before.mun + 1, 'die Hauptstadt gibt Munition ab');
  // so schnell, wie die Straße frei hat (Paket „Zulauf nach Straße“), aber ohne Stau: der Stau-Faktor auf ihrem Weg bleibt 1
  const tr = transportOf(g, g.city[0]);
  const path = tr.store.get(hall.cityCell);
  assert.ok(path && [...path].every((i) => tr.factor[i] > 0.999), 'kein Stau durch die Lagerhalle');
  assert.ok(hall.inRate.bm + hall.inRate.mun + hall.inRate.fuel <= CITY.warehouse.fillMax[1] + 1e-6, 'höchstens fillMax');
  // Mindestbestand: die Lagerhalle zieht die Hauptstadt nie unter keep (die Werke liefern laufend nach)
  for (const k of ['bm', 'mun', 'fuel']) m.store[k] = CITY.warehouse.keep;
  for (let n = 0; n < 100; n++) {
    g.update(0.05);
    for (const k of ['bm', 'mun', 'fuel']) assert.ok(m.store[k] >= CITY.warehouse.keep - 1e-6, `${k}: keep bleibt (${m.store[k]})`);
  }
});

test('LKW laden am Außenlager, Einheiten im Umkreis füllen aus ihm nach', () => {
  const { g, hall } = scene();
  // vordere FOBs voll: sonst gibt die Halle alles an sie weiter (Paket „Lagerhalle 2“)
  for (const b of g.buildings) if (b.type === 'fob' && !b.main) b.store.bm = b.store.mun = b.store.fuel = BALANCE.logistics.storeCap;
  run(g, 30);
  for (const u of g.units) if (u.team === 0 && u.type !== 'truck') u.alive = false; // nur der Test handelt
  const truck = g.units.find((u) => u.alive && u.team === 0 && u.type === 'truck');
  const mun0 = hall.store.mun;
  assert.ok(g.issue(0, { type: 'setPreset', ids: [truck.id], preset: 'mun' }).ok);
  const camera = new Camera(BALANCE.map.width * BALANCE.map.tile, BALANCE.map.height * BALANCE.map.tile);
  const controller = new Controller(g, 0, camera);
  controller.view.selection.add(truck.id);
  controller.commandCard().find((entry) => entry.label === 'Laden').action();
  controller.leftClickWorld(hall.x, hall.y, false);
  assert.equal(truck.order.targetId, hall.id, 'das angeklickte Außenlager ist das Ziel');
  for (let k = 0; k < 120 && truck.cargo.mun <= 0; k++) run(g, 1);
  assert.ok(truck.cargo.mun > 0, 'LKW hat Munition geladen');
  assert.ok(hall.store.mun < mun0 + CITY.warehouse.fillMax[1] * 130, 'aus der Lagerhalle');
  truck.alive = false; // der LKW hätte die Halle weiter geleert
  g.mainFob(0).store.mun = 2000; // Lager über CITY.warehouse.keep: es gibt wieder ab (sonst bleibt die Halle leer)
  run(g, 10);
  assert.ok(hall.store.mun > 1, `Lagerhalle hat wieder Munition (${hall.store.mun})`);
  // Nachfüllen: Schütze ohne Munition auf der von der Hauptstadt abgewandten Seite der Lagerhalle, außer Reichweite jeder FOB
  const m = g.mainFob(0);
  const d = Math.hypot(hall.x - m.x, hall.y - m.y) || 1;
  let rifle = null;
  for (const off of [300, 360, 420]) {
    const x = hall.x + ((hall.x - m.x) / d) * off;
    const y = hall.y + ((hall.y - m.y) / d) * off;
    const fobNear = g.buildings.some((b) => b.alive && b.team === 0 && b.type === 'fob' && Math.hypot(b.x - x, b.y - y) <= 450);
    if (!fobNear) {
      rifle = g.spawnUnit('rifleman', 0, x, y);
      break;
    }
  }
  assert.ok(rifle, 'Platz außer Reichweite der FOBs, im Umkreis der Lagerhalle');
  rifle.ammo = 0;
  const hallMun = hall.store.mun;
  run(g, 3);
  assert.ok(rifle.ammo > 0, 'Schütze füllt aus der Lagerhalle nach');
  assert.ok(hall.store.mun < hallMun + CITY.warehouse.fillMax[1] * 3, 'Munition aus der Lagerhalle');
});

test('Außenlager füllt vordere FOBs bis feed.reach auf, nahe zuerst; weiter weg langsamer, außerhalb nichts (Paket „Lagerhalle 2“)', () => {
  const { g, hall } = scene();
  const F = CITY.warehouse.feed;
  assert.equal(feedFactor(F.near), 1);
  assert.ok(Math.abs(feedFactor(F.reach) - F.min) < 1e-9);
  assert.equal(feedFactor(F.reach + 1), 0);
  // drei vordere FOBs in festen Abständen zur Halle (leer), Halle voll
  const at = (d) => {
    const f = g.spawnBuilding('fob', 0, Math.round((hall.x + d) / 32), Math.round(hall.y / 32), { built: true });
    f.store.bm = f.store.mun = f.store.fuel = 0;
    return f;
  };
  for (const b of g.buildings) if (b.type === 'fob' && !b.main) b.store.bm = b.store.mun = b.store.fuel = BALANCE.logistics.storeCap; // alte FOB voll
  const near = at(300);
  const mid = at(1200);
  const far = at(F.reach + 300);
  hall.store.bm = hall.store.mun = hall.store.fuel = 1000;
  run(g, 10);
  assert.ok(near.store.mun > 0, `nahe FOB bekommt Munition (${near.store.mun})`);
  assert.equal(far.store.mun, 0, 'außerhalb von reach nichts');
  // je Sorte zusammen höchstens max(rate, Zulauf) je s (Paket „Zulauf nach Straße“: mindestens so viel, wie ankommt); der Zulauf aller Sorten
  // zusammen ist höchstens fillMax: in 10 s also höchstens 10 × max(rate, fillMax) (Stufe 1) an alle FOBs
  const lv = 1;
  const bound = 10 * Math.max(F.rate[lv], CITY.warehouse.fillMax[lv]);
  assert.ok(near.store.mun + mid.store.mun <= bound + 1e-6, `zusammen höchstens max(rate, Zulauf) je s (${near.store.mun + mid.store.mun})`);
  // weiter weg langsamer: die mittlere bekommt erst, was die nahe übrig lässt, höchstens rate × Faktor
  assert.ok(mid.store.mun <= near.store.mun + 1e-6, 'nahe FOB zuerst');
});

test('KI baut ein Außenlager im Radius ihrer knappen vorderen FOB, mit Straße zum Lager; nicht vor hallFrom, nicht auf Leicht (Paket „Lagerhalle 3“)', async () => {
  const { aiWarehouse } = await import('../js/ai/city/warehouse.js');
  const { cityAiMemory } = await import('../js/ai/city/common.js');
  const { cellsOf } = await import('../js/game/city/cells.js');
  const { mainRoadPlan } = await import('../js/game/city/commands.js');
  const g = new Game({ seed: 3, startMoney: 5000 });
  const m = g.mainFob(0);
  const f = fobAt(g, 0, m.x, m.y); // Lager 0: knapp
  const c = g.city[0];
  const mem = cityAiMemory();
  const call = (diff) => aiWarehouse(g, c, m, g.teams[0].res.money, CITY.ai.reserve[diff], diff, mem);
  assert.equal(call('normal'), false, 'vor hallFrom nicht');
  g.time = CITY.ai.hallFrom.normal + 1;
  assert.equal(call('easy'), false, 'Leicht baut keine');
  assert.equal(call('normal'), true, 'Normal baut eine');
  const a = c.list.find((i) => isHall(c, i));
  assert.ok(a != null, 'Außenlager ausgewiesen');
  const [x, y] = [(a % c.cols + 1) * c.cell, (Math.floor(a / c.cols) + 1) * c.cell];
  assert.ok(Math.hypot(x - f.x, y - f.y) <= fobRadius(f), 'im Radius der FOB');
  assert.deepEqual(mainRoadPlan(g, c, a), [], 'Straße zum Lager liegt');
  assert.equal(call('normal'), false, 'höchstens eine je vordere FOB');
  assert.ok(cellsOf(c, a).length === 4);
});

test('KI-Außenlager: liegt der Weg zur vorderen FOB im Dunkeln, schickt sie den Späher dorthin; erkundet baut sie (Paket „KI-Lagerhalle“)', async () => {
  const { aiWarehouse } = await import('../js/ai/city/warehouse.js');
  const { cityAiMemory } = await import('../js/ai/city/common.js');
  const g = new Game({ seed: 3, startMoney: 5000, buildRules: true });
  const m = g.mainFob(0);
  const f = fobAt(g, 0, m.x, m.y);
  const c = g.city[0];
  g.time = CITY.ai.hallFrom.normal + 1;
  m.store.bm = 5000;
  const fog = g.fog[0];
  fog.explored.fill(0);
  fog.mark(f.x, f.y, 400); // nur die Umgebung der FOB erkundet, der Weg zur Stadt dunkel
  const mem = cityAiMemory();
  const call = () => aiWarehouse(g, c, m, g.teams[0].res.money, CITY.ai.reserve.normal, 'normal', mem);
  assert.equal(call(), false, 'kein Weg im Baugebiet');
  assert.ok(mem.exploreAt && !fog.isExplored(mem.exploreAt.x, mem.exploreAt.y), 'Ziel für den Späher im Dunkeln');
  fog.revealAll();
  mem.wait = {};
  assert.equal(call(), true, 'erkundet: Halle mit Straße');
  assert.ok(c.list.some((i) => isHall(c, i)));
});

test('Ausbildung am Außenlager: ein Ausbildungsgebäude (hier Heliport) nimmt den kürzeren Weg, zum Außenlager statt zum Hauptlager (Paket „Ausbildung an der Lagerhalle“)', async () => {
  const { placeBuilt, rebuildList } = await import('../js/game/city/state.js');
  const { cellAt, canZone } = await import('../js/game/city/cells.js');
  const { supplyOf } = await import('../js/game/transport.js');
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = g.city[0];
  const m = g.mainFob(0);
  const [mq, mr] = cellAt(c, m.x, m.y);
  const sq = Math.sign(g.zone.x - m.x);
  const sr = Math.sign(g.zone.y - m.y);
  const add = (i, kind) => {
    placeBuilt(g, c, i, kind);
    if (c.kind[i] !== KIND_ID[kind] || !c.level[i]) return null;
    rebuildList(c);
    c.ver++;
    return c.part[i] ? c.part[i] - 1 : i; // Anker (Großbau: in c.part)
  };
  // Heliport (Ausbildungsgebäude, 1 × 1) möglichst weit von der Hauptstadt Richtung Zone (im ausweisbaren Gebiet), mit Straße zum Lager
  let a = null;
  for (let k = 40; k >= 12 && a == null; k--) {
    for (let o = -6; o <= 6 && a == null; o++) {
      const i = (mr + sr * k) * c.cols + mq + sq * k + o;
      if (canZone(g, c, i) && !c.kind[i]) a = add(i, 'heliport');
    }
  }
  assert.ok(a != null, 'Heliport steht');
  withValue(CITY.transport, 'connectMax', 400, () => assert.ok(connectRoad(g, c, a, false) >= 0, 'Heliport: Weg zum Lager'));
  const far = supplyOf(g, c, a);
  assert.ok(far.path && !far.hall, 'ohne Halle: Weg zum Lager');
  // Lagerhalle direkt daneben, ebenfalls angeschlossen
  let h = null;
  const [aq, ar] = [a % c.cols, Math.floor(a / c.cols)];
  for (const [dq, dr] of [[2, 0], [-3, 0], [0, 2], [0, -3], [2, 2], [-3, -3], [3, 0], [-4, 0]]) {
    if (h != null) break;
    const i = (ar + dr) * c.cols + aq + dq;
    if (canZone(g, c, i) && !c.kind[i]) h = add(i, 'depot');
  }
  assert.ok(h != null, 'Lagerhalle steht');
  withValue(CITY.transport, 'connectMax', 400, () => assert.ok(connectRoad(g, c, h, false) >= 0, 'Halle: Weg zum Lager'));
  const near = supplyOf(g, c, a);
  assert.ok(near.hall, 'jetzt über die Lagerhalle');
  assert.ok(near.dist < far.dist, `kürzerer Weg (${near.dist} statt ${far.dist})`);
  assert.ok(near.v >= far.v, 'Versorgung mindestens so gut');
});

test('KI baut eine Kaserne neben ihr angeschlossenes Außenlager, nicht vor hallTrainFrom, nicht auf Leicht (Paket „Ausbildung an der Lagerhalle“)', async () => {
  const { aiHallTrainer } = await import('../js/ai/city/warehouse.js');
  const { cityAiMemory } = await import('../js/ai/city/common.js');
  const { g, c, a, m } = scene();
  const mem = cityAiMemory();
  m.store.bm = 5000;
  g.teams[0].res.money = 5000;
  const call = (diff) => aiHallTrainer(g, c, m, g.teams[0].res.money, CITY.ai.reserve[diff], diff, mem);
  // die Halle der Szene steht nahe der Hauptstadt mit ihrer Startkaserne: Umkreis 0, damit sie hier baut
  withValue(CITY.ai, 'hallTrainNear', 0, () => {
    assert.equal(call('normal'), false, 'vor hallTrainFrom nicht');
    g.time = CITY.ai.hallTrainFrom.normal + 1;
    assert.equal(call('easy'), false, 'Leicht baut keine');
    const before = c.list.filter((i) => c.kind[i] === KIND_ID.barracks).length;
    assert.equal(call('normal'), true, 'Normal baut eine');
    assert.ok(c.list.filter((i) => c.kind[i] === KIND_ID.barracks).length > before, 'Kaserne ausgewiesen');
    const R = CITY.ai.hallTrainReach + CITY.size.barracks;
    const [aq, ar] = [a % c.cols, Math.floor(a / c.cols)];
    assert.ok(c.list.some((i) => c.kind[i] === KIND_ID.barracks && Math.max(Math.abs((i % c.cols) - aq), Math.abs(Math.floor(i / c.cols) - ar)) <= R), 'nahe der Halle');
  });
});
