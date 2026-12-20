// Vorbau der Einheiten-Geometrien (Paket „Rest-Spitzen“, Units3D.warmStep): jede Einheitenart ist in ihren üblichen Ansichten im
// Zwischenspeicher, bevor sie im Bild erscheint; Stücke kurz, Budget wird eingehalten, zweiter Durchlauf baut nichts mehr.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Units3D } from '../js/render3d/units3d.js';
import { cachedTeamGeometry } from '../js/render3d/solids3d.js';
import { unitModel, unitModelTypes } from '../js/render/unitpaint.js';
import { UNITS } from '../js/data/units.js';

const key = (type, look, part) => `${part}|${type}|${look.frame ?? ''}|${look.missiles ?? ''}|${look.gear ? 1 : 0}|${look.camo ?? ''}${look.prone ? 'p' : ''}`;

test('Vorbau Einheiten: Budget 0 baut nichts, mindestens ein Stück bei kleinem Budget', () => {
  const u = new Units3D();
  assert.equal(u.warmStep(0), 0);
  assert.ok(u.warmStep(0.0001) >= 1);
});

test('Vorbau Einheiten: nach dem Abarbeiten steht jede Art in der Ruheansicht im Zwischenspeicher (Wanne, ggf. Turm), Ausbaustufen eingeschlossen', () => {
  const u = new Units3D();
  let n = 0;
  while (u.warmStep(1e9)) n++;
  assert.ok(n > 0);
  assert.equal(u.warmQ.length, 0);
  const basis = unitModelTypes();
  const arten = [...basis, ...Object.keys(UNITS).filter((t) => !basis.includes(t) && basis.includes(UNITS[t].model))];
  assert.ok(arten.length >= 30, 'viele Arten');
  for (const type of arten) {
    const look = u.warmLooks(type)[0];
    const m = unitModel(type, 0, look);
    assert.ok(m, `Modell ${type}`);
    const wanne = cachedTeamGeometry(key(type, look, 'h'));
    assert.ok(wanne, `Wanne ${type} im Zwischenspeicher`);
    // geoOf liefert danach genau diese Geometrie (kein Neubau)
    assert.equal(u.geoOf(key(type, look, 'h'), type, look, false), wanne, `${type}: dieselbe Geometrie`);
    if (m.turret) assert.ok(cachedTeamGeometry(key(type, look, 't')), `Turm ${type}`);
  }
});

test('Vorbau Einheiten: Soldaten bekommen die Gehbilder, Fahrzeuge nur die Ruheansicht', () => {
  const u = new Units3D();
  assert.ok(u.warmLooks('rifleman').length >= 5, 'Ruhe + 4 Gehbilder');
  assert.equal(u.warmLooks('tank').length, 1);
});

test('Vorbau Einheiten: ein Stück dauert nicht lang (Budget wird auf Stückgrenzen eingehalten)', () => {
  const u = new Units3D();
  let max = 0;
  let n = 0;
  let k;
  while ((k = (() => { const t0 = performance.now(); const r = u.warmStep(0.0001); max = Math.max(max, performance.now() - t0); return r; })())) n += k;
  assert.ok(n > 100, 'viele Stücke');
  assert.ok(max < 60, `längstes Stück ${max.toFixed(1)} ms`);
});
