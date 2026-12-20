// Vorbau der Stadt-Geometrien (Paket „Static“, Town3D.warmStep): Baustellen, Werke und Häuser legen die Geometrien, die sie in Kürze
// brauchen, in freien Bildern in den Zwischenspeicher. Der Vorbau darf nichts ändern: dieselbe Geometrie wie ohne Vorbau, kein
// doppelter Plan, Zeitbudget wird eingehalten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit3D } from '../js/render3d/kit3d.js';
import { FAMILIES, Town3D, townGeometry } from '../js/render3d/town3d.js';
import { siteGeometry, siteWarm, siteWarmAll } from '../js/render3d/site3d.js';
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
  assert.equal(fam.warm(site(1, 0, 0, 'res')).length, 3 * steps - 1, 'Wohnbaustelle: 3 Varianten × alle Abschnitte außer dem gezeigten, keine Werksstufen');
  assert.equal(siteWarmAll(site(2, 3, 1)).length, 3 * steps - 1, 'unabhängig vom eigenen Abschnitt: alle außer dem gezeigten');
  assert.equal(fam.warm(site(2, steps - 1, 0, 'mun')).length, 3 * steps - 1 + 6, 'Werksbaustelle: dazu 3 Stufen × fein/grob');
  assert.equal(fam.warmGroup(site(2, 0, 0, 'mun')), 'site|mun|2');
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
    for (let v = 0; v < 3; v++) for (let s = 0; s < SITE_DIM.STEPS; s++) siteGeometry({ ...b, step: s, variant: v, wall: siteWall('mun', v) });
    for (let lv = 1; lv <= 3; lv++) {
      worksGeometry('mun', lv);
      worksGeometry('mun', lv, true);
    }
  } finally {
    Kit3D.prototype.geometry = orig;
  }
  assert.equal(gebaut, 0, 'alles schon im Zwischenspeicher');
  for (let v = 0; v < 3; v++) {
    for (let s = 0; s < SITE_DIM.STEPS; s++) {
      const b2 = { ...b, step: s, variant: v, wall: siteWall('mun', v) };
      gleich(siteGeometry(b2), frischSite.siteGeometry(b2), `Baustelle Variante ${v} Abschnitt ${s}`);
    }
  }
  for (let lv = 1; lv <= 3; lv++) {
    gleich(worksGeometry('mun', lv), frischWorks.worksGeometry('mun', lv), `Werk Stufe ${lv}`);
    gleich(worksGeometry('mun', lv, true), frischWorks.worksGeometry('mun', lv, true), `Werk Stufe ${lv} grob`);
  }
  t.dispose();
});

test('Vorbau: Haus plant alle Varianten, Stile und Stufen seiner Zellenart (fein und grob), Großbauten nichts; Geometrie gleich', async () => {
  const fam = FAMILIES.find((f) => f.name === 'town');
  const haus = (level, extra = {}) => ({ kind: 'town', ck: 'res', level, variant: 1, style: 2, pw: 1, ph: 1, x: 50, y: 50, color: '#3a7bd5', ...extra });
  assert.equal(fam.warm(haus(1)).length, 72, 'Wohnen: 3 Stufen × 3 Varianten × 4 Stile × fein/grob');
  assert.equal(fam.warm(haus(3)).length, 72, 'auch Stufe 3 plant die übrigen Stile');
  assert.equal(fam.warm(haus(1, { ck: 'com' })).length, 72);
  assert.equal(fam.warm(haus(1, { ck: 'mun', style: 0 })).length, 18, 'Zellenart ohne Stile: 3 × 3 × fein/grob');
  assert.equal(fam.warm(haus(1, { pw: 2, ph: 2 })).length, 0);
  assert.equal(fam.warmGroup(haus(1)), 'town|res');
  assert.equal(fam.warmGroup(haus(1, { pw: 2, ph: 2 })), null);
  const frisch = await import('../js/render3d/town3d.js?frisch-static');
  for (const w of fam.warm(haus(1))) w();
  for (const [lv, v, st, grob] of [[2, 1, 2, false], [2, 1, 2, true], [3, 2, 3, false], [1, 0, 1, true]]) {
    gleich(townGeometry('res', lv, v, undefined, grob, st), frisch.townGeometry('res', lv, v, undefined, grob, st), `Haus Stufe ${lv} Variante ${v} Stil ${st}${grob ? ' grob' : ''}`);
  }
});

test('Vorbau: Häuser einer Zellenart planen nur einmal (Gruppe), Fliegerhorst und Großbau planen die anderen Stufen', () => {
  const t = new Town3D();
  t.begin(LIGHT);
  const haus = (variant, style, x) => ({ kind: 'town', ck: 'com', level: 1, variant, style, pw: 1, ph: 1, x, y: 50, color: '#d53a3a' });
  t.add(haus(0, 0, 50), 0);
  t.add(haus(1, 3, 110), 0);
  t.add(haus(2, 1, 170), 0);
  t.end();
  assert.equal(t.warmQ.length, 72, 'drei verschiedene Häuser, ein Plan');
  const ab = FAMILIES.find((f) => f.name === 'airbase');
  const bg = FAMILIES.find((f) => f.name === 'big' && f.at);
  const plan = (k, lv) => ({ kind: 'bigpart', part: { t: 'ab' }, plan: { k, lv } });
  assert.equal(ab.warm(plan('stand', 1)).length, 2);
  assert.equal(ab.warmGroup(plan('stand', 1)), 'airbase|stand');
  assert.equal(bg.warm({ kind: 'bigpart', plan: { k: 'barracks', lv: 3 } }).length, 2);
  for (const w of ab.warm(plan('stand', 2))) w();
  t.dispose();
});

test('Vorbau: gleicher Satz plant nur einmal, Zeitbudget 0 baut nichts, Budget aus BALANCE vorhanden', () => {
  const t = new Town3D();
  t.begin(LIGHT);
  for (let i = 0; i < 5; i++) t.add({ ...site(2, 1, 0, 'steel'), x: 100 + i * 60 }, 0);
  t.end();
  assert.equal(t.warmQ.length, siteWarmAll(site(2, 1, 0, 'steel')).length + worksWarm('steel').length, 'fünf gleiche Baustellen, ein Plan');
  const n = t.warmQ.length;
  assert.equal(t.warmStep(0), 0, 'Budget 0: nichts');
  assert.equal(t.warmQ.length, n);
  assert.ok(t.warmStep(0.0001) >= 1, 'mindestens ein Stück');
  assert.ok(BALANCE.townWarm3d.budgetMs > 0 && BALANCE.townWarm3d.startBelowMs > BALANCE.townWarm3d.budgetMs);
  t.dispose();
});
