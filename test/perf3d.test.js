// Leistungs-Wache 3D (Plan docs/archiv/plan-3d.md, Grenzwerte docs/testen.md): prüft deterministisch in Node ohne Browser, dass Draw-Calls
// und Dreiecke fester Szenen (Seed 3 Kartenstadt, 200 Einheiten, Stadthäuser/Werke, Wracks, grobe Fernform) unter ihren Grenzwerten
// bleiben. Schlägt an, wenn künftige Änderungen Instancing brechen oder die Dreieckszahl unerwartet in die Höhe treiben.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMap } from '../js/game/map.js';
import { setMapTown } from '../js/render/maptown.js';
import { Town3D } from '../js/render3d/town3d.js';
import { Units3D } from '../js/render3d/units3d.js';
import { Wrecks3D, wreckModelTypes } from '../js/render3d/wrecks3d.js';
import { BALANCE } from '../js/data/balance.js';

const FRAME = { light: [0.5, -0.5, 0.7], snow: 0, night: 0, shade: 0.4 };

test('Leistungs-Wache 3D: Kartenstadt (Seed 3) Draw-Calls, Dreiecke und grobe Fernform', () => {
  const map = generateMap(3);
  setMapTown(map);
  const t3 = new Town3D();
  t3.lodZoom = BALANCE.detail3d.levels.high.buildLod;

  // Fein (Zoom 1)
  t3.begin(FRAME, 1);
  for (const b of map.town.buildings) t3.add(b, 0);
  t3.end();
  const fine = t3.stats('maptown');
  assert.ok(fine.houses >= 500, `erwartet ≥ 500 Kartenstadt-Gebäude, bekam ${fine.houses}`);
  // Grenzen seit Paket „Main grün“: zeitgenössische Stadt-Stile auf Zufallskarten (je Stil und Variante eine Geometrie), Daniel hat
  // die volle Vielfalt gewählt; Seed 3 hat 127 Draw-Calls (vorher ≤ 70) und Schattenwerfer mit 318 000 Dreiecken (58 %)
  assert.ok(fine.calls <= 135, `Kartenstadt Draw-Calls ${fine.calls} über Grenze 135`);
  assert.ok(fine.tris <= 620000, `Kartenstadt Dreiecke ${fine.tris} über Grenze 620 000`);
  // Schattenkarte (Paket „Schattenwerfer und Fernform 3D“): grobe Werfer, gleich viele Draw-Calls, gut die Hälfte weniger Dreiecke
  assert.ok(fine.casters >= 40, `nur ${fine.casters} grobe Werfer`);
  assert.ok(fine.shadowCalls <= fine.calls, `Schatten-Draw-Calls ${fine.shadowCalls} > ${fine.calls}`);
  assert.ok(fine.shadowTris <= 340000, `Kartenstadt Schatten-Dreiecke ${fine.shadowTris} über Grenze 340 000`);
  assert.ok(fine.shadowTris < fine.tris * 0.62, `grobe Werfer sparen zu wenig: ${fine.shadowTris} gegen ${fine.tris}`);

  // Grob (Zoom 0,4 < buildLod)
  t3.begin(FRAME, 0.4);
  for (const b of map.town.buildings) t3.add(b, 0);
  t3.end();
  const coarse = t3.stats('maptown');
  assert.equal(coarse.houses, fine.houses);
  assert.ok(coarse.calls <= fine.calls, `grob mehr Draw-Calls (${coarse.calls} > ${fine.calls})`);
  assert.ok(coarse.tris < fine.tris * 0.65, `grobe Fernform spart zu wenig: ${coarse.tris} gegen ${fine.tris}`);
  t3.dispose();
});

test('Leistungs-Wache 3D: 200 Einheiten und 40 Wracks bleiben bei wenigen Draw-Calls', () => {
  const u3 = new Units3D();
  u3.begin([0.5, -0.5, 0.7]);
  const mix = ['tank', 'ifv', 'rifleman', 'rifleman', 'truck', 'tank', 'at', 'gunship'];
  for (let i = 0; i < 200; i++) {
    u3.show({ id: i + 1, type: mix[i % mix.length], team: i % 4, x: (i % 20) * 34, y: Math.floor(i / 20) * 34, angle: i * 0.1 }, 0, 0, i * 0.2, 0);
  }
  u3.end();
  const us = u3.stats();
  assert.equal(us.total, 200);
  assert.ok(us.calls <= 12, `Einheiten Draw-Calls ${us.calls} über Grenze 12`);
  assert.ok(us.tris <= 160000, `Einheiten Dreiecke ${us.tris} über Grenze 160 000`);
  u3.dispose();

  const w3 = new Wrecks3D();
  w3.begin([0.5, -0.5, 0.7]);
  const wTypes = wreckModelTypes().slice(0, 5);
  for (let i = 0; i < 40; i++) {
    w3.show({ id: i + 1, type: wTypes[i % wTypes.length], x: i * 30, y: 50, angle: i * 0.3 }, 0, i < 32 ? 1 : 0.4);
  }
  w3.end();
  const ws = w3.stats();
  assert.equal(ws.total, 40);
  assert.ok(ws.calls <= 20, `Wracks Draw-Calls ${ws.calls} über Grenze 20`);
  w3.dispose();
});

test('Leistungs-Wache 3D: Stadthäuser und Werke sparen in grober Fernform Dreiecke', () => {
  const t3 = new Town3D();
  t3.lodZoom = BALANCE.detail3d.levels.high.buildLod;
  const items = [];
  for (let i = 0; i < 30; i++) items.push({ kind: 'town', ck: 'res', level: 3, variant: i % 3, color: '#4488cc', x: i * 60, y: 0 });
  for (let i = 0; i < 10; i++) items.push({ kind: 'town', ck: 'dc', level: 3, variant: i % 3, color: '#4488cc', x: i * 60, y: 80 });
  for (const k of ['power', 'fuel', 'steel', 'kero']) {
    for (let i = 0; i < 3; i++) items.push({ kind: k, level: 3, color: '#4488cc', x: i * 140, y: 200 });
  }

  t3.begin(FRAME, 1);
  for (const b of items) t3.add(b, 0);
  t3.end();
  const fine = t3.stats();

  t3.begin(FRAME, 0.4);
  for (const b of items) t3.add(b, 0);
  t3.end();
  const coarse = t3.stats();

  assert.equal(coarse.houses, fine.houses);
  assert.ok(fine.calls <= 12, `Stadt/Werke Draw-Calls ${fine.calls} über Grenze 12`);
  assert.ok(coarse.tris < fine.tris * 0.78, `Stadt/Werke grob spart zu wenig: ${coarse.tris} gegen ${fine.tris}`);
  t3.dispose();
});
