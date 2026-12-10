// Zerstörung – Trümmer und Brand (render3d/fx3d.js, lights3d.js, camera3d.js, renderer3d.js; BALANCE.fx3d.ruin):
// Ausgelöst von renderer.damageEvents (Vertrag aus damage3d.js unverändert): Stufenwechsel wirft Staubwolke aus Öffnungen und Trümmer
// im Bogen (Brocken, Ziegel, glitzerndes Glas) nach Gebäudegröße; Einsturz erzeugt große Staubwalze am Boden und kurzes Kamerawackeln
// (vorhandenes shakeOffset); Stufe-3-Gebäude brennen mit Fensterflammen (HDR über post3d.emit.fire), dichtem Rauch mit Feuerschein und
// Gefechtslicht-Quellen (fireSources). Alles deterministisch ohne game.rng, mit Obergrenzen je Bild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { Camera } from '../js/render/camera.js';
import { makeWorldRoot, makeIsoCamera, syncIsoCamera, shakeOffset } from '../js/render3d/camera3d.js';
import { Renderer3D } from '../js/render3d/renderer3d.js';
import {
  Fx3D, ruinScale, ruinBurstsFromEvents, pruneRuinBursts, ruinBurstParticles, ruinBursts3d,
  collapseShakeEvents, stage3Buildings, stage3Fire3d,
  SOFT, FLAME, CHUNK, DISC, SMOKE, EMIT,
} from '../js/render3d/fx3d.js';
import { fireSources, selectCombatLights } from '../js/render3d/lights3d.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { RUINED, damageStage } from '../js/render3d/damage3d.js';
import { makeCanvas, ensureDom, makeGl } from '../tools/node3d.mjs';

const CAM = { x: 1000, y: 1000, zoom: 1, rot: 0, viewW: 1280, viewH: 800 };
const ground = () => 12;

function setupFx(time = 10, hdr = false) {
  const cam3 = makeIsoCamera();
  syncIsoCamera(cam3, CAM);
  const root = makeWorldRoot();
  root.updateMatrixWorld();
  const fx = new Fx3D();
  fx.hdr = hdr;
  fx.begin(cam3, root, 1, 2, [0.5, -0.6, 0.62], time);
  return { fx, cam3, root };
}

function assertValidFx(fx, label) {
  assert.ok(fx.count > 0, `${label}: erwartet Teilchen`);
  for (const a of fx.attrs) {
    for (let i = 0; i < fx.count * a.itemSize; i++) assert.ok(Number.isFinite(a.array[i]), `${label}: nicht endlich`);
  }
  const [, , , W, C, K] = fx.attrs;
  for (let i = 0; i < fx.count; i++) {
    const al = C.array[i * 4 + 3];
    assert.ok(al > 0 && al <= 1, `${label}: Deckkraft ${al}`);
    const kind = K.array[i * 2];
    assert.ok(kind >= SOFT && kind <= SMOKE && Number.isInteger(kind), `${label}: Form ${kind}`);
    assert.ok(W.array[i * 4] >= 0 && W.array[i * 4 + 1] >= 0 && W.array[i * 4 + 2] >= 0, `${label}: Breite`);
  }
}

test('Trümmer und Brand: Werte in BALANCE.fx3d.ruin und Gebäudeskalierung (ruinScale)', () => {
  const R = BALANCE.fx3d.ruin;
  assert.ok(R && R.refSize > 0 && R.minScale > 0 && R.maxScale > R.minScale);
  assert.ok(R.maxBursts > 0 && R.maxPerFrame > 0 && R.maxParticles > 0 && R.maxFires > 0);
  assert.ok(R.dust.life > 0 && R.debris.life > 0 && R.collapse.life > 0 && R.collapse.shakeLife > 0);
  assert.ok(R.fire.flames > 0 && R.fire.smokePuffs > 0 && R.fire.lightR > 0 && R.fire.lightK > 0);
  assert.equal(ruinScale(64, 64), 1);
  assert.equal(ruinScale(16, 16), R.minScale, 'kleine Gebäude auf minScale begrenzt');
  assert.equal(ruinScale(400, 400), R.maxScale, 'Großbauten auf maxScale begrenzt');
  assert.ok(ruinScale(128, 128) > ruinScale(64, 64));
});

test('Trümmer und Brand: ruinBurstsFromEvents filtert Reparaturen/Nebel, deterministisch, bevorzugt Einstürze bei maxPerFrame', () => {
  const R = BALANCE.fx3d.ruin;
  const events = [
    { kind: 'city', id: 1, x: 1000, y: 1000, w: 64, h: 64, from: 0, to: 1, ref: { team: 0 } },
    { kind: 'house', id: 2, x: 1100, y: 1000, w: 80, h: 60, from: 2, to: 1, ref: { team: 0 } }, // Reparatur: kein Ausbruch
    { kind: 'mil', id: 3, x: 1200, y: 1000, w: 96, h: 96, from: 2, to: RUINED, ref: { team: 1 } },
    { kind: 'city', id: 4, x: 1300, y: 1000, w: 64, h: 64, from: 1, to: 2, ref: { team: 1 } }, // unsichtbar
  ];
  const shown = (ev) => ev.id !== 4;
  const b1 = ruinBurstsFromEvents(events, 12.5, shown, ground);
  const b2 = ruinBurstsFromEvents(events, 12.5, shown, ground);
  assert.deepEqual(b1, b2, 'deterministisch ohne game.rng');
  assert.equal(b1.length, 2, 'Reparatur und unsichtbares Ereignis ausgefiltert');
  assert.equal(b1[0].collapse, false);
  assert.equal(b1[1].collapse, true);
  assert.equal(b1[0].h, 12);

  // Obergrenze je Bild: 25 Ereignisse (davon 3 Einstürze) → höchstens maxPerFrame, alle Einstürze dabei
  const flood = Array.from({ length: 25 }, (_, i) => ({
    kind: 'city', id: 100 + i, x: 500 + i * 20, y: 500, w: 64, h: 64,
    from: 1, to: i >= 22 ? RUINED : 2, ref: { team: 0 },
  }));
  const capped = ruinBurstsFromEvents(flood, 20, null, ground);
  assert.equal(capped.length, R.maxPerFrame, 'Obergrenze maxPerFrame eingehalten');
  assert.equal(capped.filter((b) => b.collapse).length, 3, 'Einstürze werden bevorzugt übernommen');
});

test('Trümmer und Brand: Stufenwechsel erzeugt Staub + Brocken/Ziegel/glitzerndes Glas (keine Walze), Einsturz zusätzlich große Staubwalze', () => {
  const [stageEv] = ruinBurstsFromEvents([
    { kind: 'house', id: 10, x: 1000, y: 1000, w: 64, h: 64, from: 1, to: 2, ref: { team: 0 } },
  ], 10, null, ground);
  const [colEv] = ruinBurstsFromEvents([
    { kind: 'house', id: 10, x: 1000, y: 1000, w: 64, h: 64, from: 3, to: RUINED, ref: { team: 0 } },
  ], 10, null, ground);
  const [bigEv] = ruinBurstsFromEvents([
    { kind: 'city', id: 11, x: 1000, y: 1000, w: 192, h: 192, from: 1, to: 2, ref: { team: 0 } },
  ], 10, null, ground);

  const pStage = ruinBurstParticles(stageEv, 0.25, 1, true);
  const rolesStage = new Set(pStage.map((p) => p.role));
  assert.ok(rolesStage.has('dust'), 'Staubwolke aus Öffnungen');
  assert.ok(rolesStage.has('chunk'), 'Brocken im Bogen');
  assert.ok(rolesStage.has('brick'), 'Ziegel im Bogen');
  assert.ok(rolesStage.has('glass'), 'glitzerndes Glas im Bogen');
  assert.ok(!rolesStage.has('roll'), 'Stufenwechsel ohne Einsturz-Staubwalze');
  assert.ok(pStage.every((p) => p.emit === EMIT.none), 'Staub und Trümmer leuchten nicht');
  assert.ok(pStage.every((p) => p.h >= stageEv.h), 'Trümmer fallen nicht unter den Boden');

  // Glas glitzert über die Zeit (Farbe/Deckkraft ändert sich)
  const glassA = ruinBurstParticles(stageEv, 0.15, 1, true).filter((p) => p.role === 'glass');
  const glassB = ruinBurstParticles(stageEv, 0.27, 1, true).filter((p) => p.role === 'glass');
  assert.ok(glassA.some((g, i) => g.a !== glassB[i].a || g.col !== glassB[i].col), 'Glas glitzert über die Zeit');

  // Einsturz: große Staubwalze am Boden + mehr Trümmer
  const pCol = ruinBurstParticles(colEv, 0.35, 1, true);
  const rollParts = pCol.filter((p) => p.role === 'roll');
  assert.ok(rollParts.length >= 4, 'Einsturz erzeugt große Staubwalze am Boden');
  assert.ok(rollParts.every((p) => p.ground && p.emit === EMIT.none));
  const debrisStage = pStage.filter((p) => p.role !== 'dust').length;
  const debrisCol = pCol.filter((p) => p.role !== 'dust' && p.role !== 'roll').length;
  assert.ok(debrisCol > debrisStage, 'Einsturz wirft mehr Trümmer als Stufenwechsel');

  // Größe nach Gebäude: Großbau (192 px) erzeugt größere Wolken und mehr Teilchen als Normalhaus (64 px)
  const pBig = ruinBurstParticles(bigEv, 0.25, 1, true);
  const avgR = (list) => list.reduce((s, p) => s + p.r, 0) / list.length;
  assert.ok(avgR(pBig.filter((p) => p.role === 'dust')) > avgR(pStage.filter((p) => p.role === 'dust')), 'größeres Gebäude → größere Staubwolke');
  assert.ok(pBig.length > pStage.length, 'größeres Gebäude → mehr Teilchen');

  // Nach Ablauf oder after = 0: leer
  assert.deepEqual(ruinBurstParticles(stageEv, 10, 1, true), []);
  assert.deepEqual(ruinBurstParticles(colEv, 10, 1, true), []);
  assert.deepEqual(ruinBurstParticles(colEv, 0.2, 0, true), []);
});

test('Trümmer und Brand: Obergrenzen je Bild (maxBursts, maxParticles) und Detailstufe low (after = 0)', () => {
  const R = BALANCE.fx3d.ruin;
  // pruneRuinBursts begrenzt auf maxBursts und räumt Abgelaufenes weg
  const many = Array.from({ length: 40 }, (_, i) => ({
    id: i, kind: 'city', x: 1000, y: 1000, h: 12, w: 128, d: 128, tall: 40, scale: 2,
    from: 3, to: RUINED, collapse: true, t0: 10 + i * 0.01, seed: i + 1, team: 0,
  }));
  const pruned = pruneRuinBursts(many, 10.5);
  assert.equal(pruned.length, R.maxBursts, 'maxBursts begrenzt aktive Ereignisse');
  assert.equal(pruneRuinBursts(many, 25).length, 0, 'abgelaufene Ereignisse entfernt');

  // ruinBursts3d hält maxParticles streng ein
  const { fx } = setupFx(10.6);
  const budget = { left: R.maxParticles };
  const drawn = ruinBursts3d(fx, pruned, null, budget);
  fx.end();
  assert.ok(drawn > 0 && drawn <= R.maxParticles, `gezählte Teilchen ${drawn} <= ${R.maxParticles}`);
  assert.ok(fx.count <= R.maxParticles, `Instanzen ${fx.count} <= ${R.maxParticles}`);
  assertValidFx(fx, 'ruinBursts3d');
  for (let i = 0; i < fx.count; i++) assert.equal(fx.attrs[6].array[i * 2], EMIT.none, 'Trümmer/Staub leuchten nie');

  // Stufe low (after = 0): keine Ausbruchsteilchen
  const { fx: fxLow } = setupFx(10.6);
  fxLow.after = 0;
  assert.equal(ruinBursts3d(fxLow, pruned, null, { left: R.maxParticles }), 0);
  fxLow.end();
  assert.equal(fxLow.count, 0);
});

test('Trümmer und Brand: Einsturz löst kurzes Kamerawackeln über shakeOffset aus, Stufenwechsel nicht', () => {
  const [stageB] = ruinBurstsFromEvents([
    { kind: 'house', id: 1, x: CAM.x, y: CAM.y, w: 64, h: 64, from: 1, to: 2, ref: { team: 0 } },
  ], 10);
  const [colB] = ruinBurstsFromEvents([
    { kind: 'house', id: 2, x: CAM.x, y: CAM.y, w: 128, h: 128, from: 3, to: RUINED, ref: { team: 0 } },
  ], 10);

  assert.deepEqual(collapseShakeEvents([stageB], 10.05), [], 'Stufenwechsel wackelt nicht');
  const sh0 = collapseShakeEvents([colB], 10.02);
  const shLate = collapseShakeEvents([colB], 10 + BALANCE.fx3d.ruin.collapse.shakeLife + 0.05);
  assert.equal(sh0.length, 1);
  assert.equal(shLate.length, 0, 'Einsturz-Wackeln endet nach shakeLife');

  const vOn = shakeOffset([], CAM, true, BALANCE.fx3d.shake, null, sh0);
  const vOff = shakeOffset([], CAM, false, BALANCE.fx3d.shake, null, sh0);
  const vFog = shakeOffset([], CAM, true, BALANCE.fx3d.shake, () => false, sh0);
  assert.ok(Math.hypot(vOn[0], vOn[1]) > 0.5, 'Einsturz wackelt die Kamera');
  assert.deepEqual(vOff, [0, 0], 'Pausenmenü-Schalter aus → kein Wackeln');
  assert.deepEqual(vFog, [0, 0], 'verdeckter Einsturz im Kriegsnebel → kein Wackeln');
});

test('Trümmer und Brand: Stufe 3 (Fensterflammen mit HDR EMIT.fire, dichter Rauch mit Feuerschein, Obergrenze maxFires, Gefechtslicht)', () => {
  const R = BALANCE.fx3d.ruin;
  const mockGame = {
    time: 50,
    city: [{
      team: 0, cols: 10, cell: 64,
      level: { 1: 2, 2: 2, 3: 0 },
      kind: { 1: KIND_ID.res, 2: KIND_ID.res, 3: KIND_ID.res },
      ents: new Map([
        [1, { id: 101, alive: true, x: 1000, y: 1000, w: 2, h: 2, hp: 10, def: { hp: 100 } }], // Stufe 3
        [2, { id: 102, alive: true, x: 1080, y: 1000, w: 2, h: 2, hp: 60, def: { hp: 100 } }], // Stufe 1: kein Brand
        [3, { id: 103, alive: true, x: 1160, y: 1000, w: 2, h: 2, hp: 10, def: { hp: 100 } }], // Ruine (level 0)
      ]),
    }],
    houses: [
      { id: -5, alive: true, ruined: false, x: 1050, y: 1050, pw: 64, ph: 56, hp: 20, maxHp: 100, team: 1 }, // Stufe 3 (sichtbar)
      { id: -6, alive: true, ruined: false, x: 1120, y: 1050, pw: 64, ph: 56, hp: 20, maxHp: 100, team: 1 }, // unsichtbar
    ],
    buildings: [
      { id: 201, alive: true, built: true, x: 960, y: 1020, w: 2, h: 2, hp: 15, maxHp: 100, team: 0, def: {} }, // Stufe 3
      { id: 202, alive: true, built: true, x: 920, y: 1020, w: 1, h: 1, hp: 10, maxHp: 100, team: 0, def: { blocksAll: true } }, // Mauer: kein Brand
    ],
  };
  const seen = (x) => x < 1100;
  const list = stage3Buildings(mockGame, 0, seen, () => true, 1000, 1000);
  assert.deepEqual(list.map((b) => b.kind).sort(), ['city', 'house', 'mil'], 'Stadt, Haus und Militärgebäude auf Stufe 3 erkannt');

  // Obergrenze maxFires: 35 brennende Häuser → höchstens maxFires (nächste zuerst)
  const manyHouses = Array.from({ length: 35 }, (_, i) => ({
    id: -(100 + i), alive: true, ruined: false, x: 1000 + i * 30, y: 1000, pw: 64, ph: 64, hp: 10, maxHp: 100, team: 0,
  }));
  const cappedFires = stage3Buildings({ houses: manyHouses }, 0, () => true, () => true, 1000, 1000);
  assert.equal(cappedFires.length, R.maxFires, 'Obergrenze maxFires eingehalten');
  assert.equal(cappedFires[0].x, 1000, 'nächstes Gebäude zuerst');

  // Fensterflammen (EMIT.fire) + dichter Rauch mit Feuerschein (SMOKE, aA.w > 0, EMIT.none)
  const { fx } = setupFx(50, true);
  const budget = { left: R.maxParticles };
  stage3Fire3d(fx, list[0], 5.5, ground, budget);
  fx.end();
  assertValidFx(fx, 'stage3Fire3d');
  let flames = 0;
  let embers = 0;
  let fireLitSmoke = 0;
  for (let i = 0; i < fx.count; i++) {
    const kind = fx.attrs[5].array[i * 2];
    const emit = fx.attrs[6].array[i * 2];
    const fireLit = fx.attrs[0].array[i * 4 + 3];
    if (kind === FLAME) {
      assert.equal(emit, EMIT.fire, 'Fensterflamme leuchtet über BALANCE.post3d.emit.fire');
      flames++;
    } else if (kind === DISC) {
      assert.equal(emit, EMIT.fire);
      embers++;
    } else if (kind === SMOKE) {
      assert.equal(emit, EMIT.none, 'Rauch leuchtet nicht direkt über EMIT');
      if (fireLit > 0) fireLitSmoke++;
    }
  }
  assert.ok(flames >= 4, `erwartet Fensterflammen (${flames})`);
  assert.ok(embers >= 2, `erwartet aufsteigende Glut (${embers})`);
  assert.ok(fireLitSmoke > 0, `erwartet dichten Rauch mit Feuerschein (${fireLitSmoke})`);

  // Gefechtslicht: fireSources meldet auch Stufe-3-Stadtgebäude
  const lights = fireSources(mockGame, 0, seen, 5.5);
  assert.equal(lights.length, 3, 'Stadtgebäude, Haus und Militärgebäude auf Stufe 3 liefern Gefechtslicht');
  assert.ok(lights.every((p) => p.fire && p.stage3 && p.k > 0 && p.r > 0));
  const sel = selectCombatLights(lights, 1000, 1000, 8);
  assert.equal(sel.points.length, 3, 'Stufe-3-Brände werden als 3D-Punktlichter ausgewählt');
});

test('Trümmer und Brand: Zusammenspiel im Renderer3D über renderer.damageEvents (ohne Änderung der Schnittstelle)', () => {
  ensureDom();
  const g = new Game({ seed: 7, weather: 'summer' });
  const cam = new Camera(BALANCE.map.width, BALANCE.map.height);
  cam.resize(640, 400);
  cam.zoom = 1;
  const hs = g.houses.find((h) => !h.ruined);
  assert.ok(hs, 'Haus auf der Karte erwartet');
  cam.centerOn(hs.x, hs.y);
  const r = new Renderer3D(makeCanvas(640, 400), g, cam, 0, makeGl(), { shadows: 'off' });
  r.revealAll = true;
  r.deco = { trees: [], bushes: [], rocks: [], animals: [] };
  r.syncRelief();
  const stepFrame = (now) => {
    r.frame3d = false;
    const f = r.frameOf({}, now);
    f.relief = r.camera.relief;
    const { items, air } = r.isoItems(f);
    f.items = items;
    f.air = air;
    r.objects3d(f);
    return f;
  };
  // Erstes Bild: noch keine Ereignisse
  stepFrame(1000);
  assert.deepEqual(r.damageEvents, []);

  // Haus auf Stufe 3 beschädigen → renderer.damageEvents + fx3dPass erzeugt Trümmer und Stufe-3-Feuer
  hs.hp = hs.maxHp * 0.2;
  assert.equal(damageStage(1 - hs.hp / hs.maxHp), 3);
  const f1 = stepFrame(1016);
  assert.equal(r.damageEvents.length, 1);
  assert.equal(r.damageEvents[0].to, 3);
  r.fx3dPass(f1);
  assert.equal(r.fx3d.ruinBursts.length, 1, 'Stufenwechsel-Ereignis übernommen');
  assert.ok(r.fx3d.count > 10, 'Staub, Trümmer und Stufe-3-Fensterbrand gezeichnet');

  // Haus einstürzen lassen → Einsturz-Ereignis (RUINED) → Staubwalze + kurzes Kamerawackeln
  g.time += 0.1;
  hs.ruined = true;
  hs.hp = 0;
  const f2 = stepFrame(1116);
  assert.equal(r.damageEvents[0].to, RUINED);
  r.fx3dPass(f2);
  const shakes = collapseShakeEvents(r.fx3d.ruinBursts, g.time + 0.02);
  assert.equal(shakes.length, 1, 'Einsturz erzeugt Kamerawackeln');
  r.dispose();
});
