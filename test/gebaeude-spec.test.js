// Gebäude ohne Maler (Paket „Gebäude ohne Maler“): Typen, Arten und Höhen stehen in js/render/milspec.js und js/render/cityspec.js,
// die Geometrie nur in js/render3d/. Prüft, dass jede Art mit Höhen auch 3D-Geometrie hat und umgekehrt, damit ein neues Gebäude
// nach den Rezepten (docs/rezepte/neues-gebaeude.md, neue-stadtzellenart.md) nicht still als Platzhalter erscheint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKS_KINDS, WORKS_TALL, TOWN_TALL } from '../js/render/cityspec.js';
import { hasWorks3d, worksGeometry } from '../js/render3d/works3d.js';
import { hasTown3d } from '../js/render3d/town3d.js';
import { CITY_KINDS } from '../js/data/citykinds.js';

test('Werke: jede Art aus cityspec.js hat 3D-Geometrie je Stufe und Höhen für Stufe 1 bis 3', () => {
  for (const k of WORKS_KINDS) {
    assert.ok(hasWorks3d(k), `${k}: keine 3D-Geometrie (render3d/works3d.js BUILD)`);
    assert.equal(WORKS_TALL[k].length, 4, `${k}: Höhen je Stufe`);
    for (let lv = 1; lv <= 3; lv++) assert.ok(worksGeometry(k, lv).getAttribute('position').count > 0, `${k} Stufe ${lv}`);
  }
  // Werke des Registers (works: true) laufen als Werk
  for (const e of CITY_KINDS.filter((e) => e.works)) assert.ok(WORKS_KINDS.includes(e.key), `${e.key}: Werk fehlt in WORKS_KINDS`);
});

test('1 × 1-Gebäude: jede Art mit Höhen in cityspec.js hat 3D-Geometrie je Stufe', () => {
  for (const [k, tall] of Object.entries(TOWN_TALL)) {
    assert.equal(tall.length, 4, `${k}: Höhen je Stufe`);
    for (let lv = 1; lv <= 3; lv++) assert.ok(hasTown3d(k, lv), `${k} Stufe ${lv}: keine 3D-Geometrie (render3d/town3d.js BUILD)`);
  }
});
