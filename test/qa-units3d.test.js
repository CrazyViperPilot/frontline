// Bildzeit (Befund QA): Units3D.geoOf läuft je Einheit und Bild. Nach dem ersten Aufruf je Schlüssel darf es nur noch den Zwischenspeicher
// lesen; seit dem Bodenschmutz (Paket MAT) rechnete es jedes Mal Körper und Schmutzhöhe neu (Szene stress in bench3d: rund 45 ms statt
// 4 ms je Bild). Geprüft ohne Uhr: Der zweite Aufruf mit unbekannter Art liefert dieselbe Geometrie, weil er die Art gar nicht mehr liest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clearModelCache } from '../js/render3d/solids3d.js';
import { Units3D } from '../js/render3d/units3d.js';

test('Einheiten 3D: geoOf rechnet je Schlüssel einmal, danach nur der Zwischenspeicher (Fahrzeug und Soldat)', () => {
  clearModelCache();
  const u3 = new Units3D();
  for (const type of ['tank', 'rifleman']) {
    const key = `h|qa-${type}`;
    const geo = u3.geoOf(key, type, { frame: 0 }, false);
    assert.ok(geo?.getAttribute('position').count > 0, type);
    assert.equal(u3.geoOf(key, 'gibt-es-nicht', { frame: 0 }, false), geo, `${type}: zweiter Aufruf liest nur den Zwischenspeicher`);
  }
  u3.dispose();
  clearModelCache();
});
