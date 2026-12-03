// Modelle aus Dateien (Paket „Modelle aus Dateien“, js/render/units/meshunit.js): Das Datenmodul des Kampfpanzers ergibt eine
// Körperliste mit Turm in der Größe des gebauten Modells, mit Teamfarbe und als Dreiecke, die schon richtig herum laufen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unitModel, unitModelVariants, setUnitStyle } from '../js/render/unitpaint.js';

const extent = (m) => {
  const xs = [...m.S, ...m.turret.S].flatMap((so) => so.faces.flat().map((p) => p[0]));
  return Math.max(...xs) - Math.min(...xs);
};

test('tank@glb: Körperliste mit Turm, Größe wie das gebaute Modell, Teamfarbe je Team', () => {
  assert.ok(unitModelVariants().includes('tank@glb'));
  const built = unitModel('tank', 0);
  const blue = unitModel('tank@glb', 0);
  const red = unitModel('tank@glb', 1);
  assert.ok(blue.turret && blue.turret.S.length > 0, 'Turm');
  assert.ok(blue.S.every((so) => so.wound && so.faces.every((f) => f.length === 3)), 'Dreiecke mit wound');
  const r = extent(blue) / extent(built);
  assert.ok(r > 0.8 && r < 1.25, `Länge ${extent(blue).toFixed(1)} statt ≈ ${extent(built).toFixed(1)}`);
  assert.notEqual(blue.S[0].col, red.S[0].col, 'Lack je Team');
});

test('setUnitStyle: ohne Stil das gebaute Modell, mit glb das aus der Datei', () => {
  try {
    setUnitStyle('glb');
    assert.ok(unitModel('tank', 2).S.every((so) => so.wound));
    assert.ok(!unitModel('ifv', 2).S.some((so) => so.wound), 'ohne Variante bleibt das gebaute Modell');
  } finally {
    setUnitStyle('');
  }
  assert.ok(!unitModel('tank', 2).S.some((so) => so.wound));
});
