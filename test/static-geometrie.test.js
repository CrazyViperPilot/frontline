// Vorbau der Stadt-Geometrien (Paket „Static“, Town3D.warmStep): Baustellen, Werke und Häuser legen die Geometrien, die sie in Kürze
// brauchen, in freien Bildern in den Zwischenspeicher. Der Vorbau darf nichts ändern: dieselbe Geometrie wie ohne Vorbau, kein
// doppelter Plan, Zeitbudget wird eingehalten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit3D } from '../js/render3d/kit3d.js';
import { FAMILIES, Town3D, townGeometry } from '../js/render3d/town3d.js';
import { siteGeometry, siteWarm } from '../js/render3d/site3d.js';
import { worksGeometry, worksWarm } from '../js/render3d/works3d.js';
import { SITE_DIM, siteWall } from '../js/render/citysite.js';
import { KIND_COLOR as CITY_COLORS } from '../js/data/citykinds.js';
import { BALANCE } from '../js/data/balance.js';

const site = (n, step, variant, ck = 'res') => ({ kind: 'site', ck, n, step, variant, zone: CITY_COLORS[ck] ?? '#8a8f86', wall: siteWall(ck, variant), x: 100, y: 100 });
const LIGHT = { light: [0.3, 0.2, 0.9], snow: 0, night: 0, shade: 0.4 };
const ATTRS = ['position', 'normal', 'color', 'aUv', 'aInfo'];

/** Alle Puffer zweier Geometrien gleich (Werte, nicht Identität). */
function gleich(a, b, was) {
  assert.notEqual(a, b, `${was}: frisch gebaut, nicht dieselbe Geometrie`);
  for (const n of ATTRS) {
    const x = a.getAttribute(n).array;
    const y = b.getAttribute(n).array;
    assert.equal(x.length, y.length, `${was}: ${n} Länge`);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) assert.fail(`${was}: ${n}[${i}] ${x[i]} ≠ ${y[i]}`);
  }
  const ia = a.index?.array;
  const ib = b.index?.array;
  assert.equal(!!ia, !!ib, `${was}: Index`);
  if (ia) assert.deepEqual([...ia], [...ib], `${was}: Index`);
}

test('Vorbau: Baustelle plant genau die späteren Bauabschnitte, Werksbaustelle zusätzlich alle Werksstufen', () => {
  const steps = SITE_DIM.STEPS;
  for (let s = 0; s < steps; s++) assert.equal(siteWarm(site(2, s, 1)).length, steps - 1 - s, `Abschnitt ${s}`);
  const fam = FAMILIES.find((f) => f.name === 'site');
  assert.equal(fam.warm(site(1, 0, 0, 'res')).length, steps - 1, 'Wohnbaustelle: keine Werksstufen');
  assert.equal(fam.warm(site(2, steps - 1, 0, 'mun')).length, 6, 'Werksbaustelle im letzten Abschnitt: 3 Stufen × fein/grob');
  assert.deepEqual(worksWarm('gibtesnicht'), []);
});

test('Vorbau: nach dem Abarbeiten sind die Geometrien gleich denen ohne Vorbau (frisch gebaut mit eigenem Zwischenspeicher)', async () => {
  const frischSite = await import('../js/render3d/site3d.js?frisch-static');
  const frischWorks = await import('../js/render3d/works3d.js?frisch-static');
  const t = new Town3D();
  t.begin(LIGHT);
  const b = site(2, 0, 2, 'mun');
  assert.equal(t.add(b, 0), true);
  t.end();
  assert.ok(t.warmQ.length > 0, 'Vorbau geplant');
  const geplant = t.warmQ.length;
  assert.equal(t.warmStep(1e9), geplant, 'alles abgearbeitet');
  assert.equal(t.warmQ.length, 0);
  // nach dem Vorbau baut kein Zugriff mehr eine Geometrie (Zähler am Kit)
  const orig = Kit3D.prototype.geometry;
  let gebaut = 0;
  Kit3D.prototype.geometry = function (...a) {
    gebaut++;
    return orig.apply(this, a);
  };
  try {
    for (let s = 1; s < SITE_DIM.STEPS; s++) siteGeometry({ ...b, step: s });
    for (let lv = 1; lv <= 3; lv++) {
      worksGeometry('mun', lv);
      worksGeometry('mun', lv, true);
    }
  } finally {
    Kit3D.prototype.geometry = orig;
  }
  assert.equal(gebaut, 0, 'alles schon im Zwischenspeicher');
  for (let s = 1; s < SITE_DIM.STEPS; s++) {
    const b2 = { ...b, step: s };
    gleich(siteGeometry(b2), frischSite.siteGeometry(b2), `Baustelle Abschnitt ${s}`);
  }
  for (let lv = 1; lv <= 3; lv++) {
    gleich(worksGeometry('mun', lv), frischWorks.worksGeometry('mun', lv), `Werk Stufe ${lv}`);
    gleich(worksGeometry('mun', lv, true), frischWorks.worksGeometry('mun', lv, true), `Werk Stufe ${lv} grob`);
  }
  t.dispose();
});

test('Vorbau: Haus der Stufe 1 plant die Stufe 2 (fein und grob), Stufe 3 und Großbauten nichts; Geometrie gleich', async () => {
  const fam = FAMILIES.find((f) => f.name === 'town');
  const haus = (level, extra = {}) => ({ kind: 'town', ck: 'res', level, variant: 1, style: 2, pw: 1, ph: 1, x: 50, y: 50, color: '#3a7bd5', ...extra });
  assert.equal(fam.warm(haus(1)).length, 2);
  assert.equal(fam.warm(haus(3)).length, 0);
  assert.equal(fam.warm(haus(1, { pw: 2, ph: 2 })).length, 0);
  const frisch = await import('../js/render3d/town3d.js?frisch-static');
  for (const w of fam.warm(haus(1))) w();
  gleich(townGeometry('res', 2, 1, undefined, false, 2), frisch.townGeometry('res', 2, 1, undefined, false, 2), 'Haus Stufe 2');
  gleich(townGeometry('res', 2, 1, undefined, true, 2), frisch.townGeometry('res', 2, 1, undefined, true, 2), 'Haus Stufe 2 grob');
});

test('Vorbau: gleicher Satz plant nur einmal, Zeitbudget 0 baut nichts, Budget aus BALANCE vorhanden', () => {
  const t = new Town3D();
  t.begin(LIGHT);
  for (let i = 0; i < 5; i++) t.add({ ...site(2, 1, 0, 'steel'), x: 100 + i * 60 }, 0);
  t.end();
  assert.equal(t.warmQ.length, siteWarm(site(2, 1, 0, 'steel')).length + worksWarm('steel').length, 'fünf gleiche Baustellen, ein Plan');
  const n = t.warmQ.length;
  assert.equal(t.warmStep(0), 0, 'Budget 0: nichts');
  assert.equal(t.warmQ.length, n);
  assert.ok(t.warmStep(0.0001) >= 1, 'mindestens ein Stück');
  assert.ok(BALANCE.townWarm3d.budgetMs > 0 && BALANCE.townWarm3d.startBelowMs > BALANCE.townWarm3d.budgetMs);
  t.dispose();
});
