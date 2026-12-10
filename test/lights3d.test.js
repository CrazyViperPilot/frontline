// Tag und Nacht 3D (render3d/lights3d.js): Lichtquellen aus der Objektliste, Werte je Lichtstimmung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightSources, glowOf, nightOf, elevOf, Lights3D, flashSources, flashOf } from '../js/render3d/lights3d.js';
import { BALANCE } from '../js/data/balance.js';

test('Lichtquellen: Laternen (nicht zerstört) und Häuser mit Fenstern, sonst nichts', () => {
  const items = [
    { t: 16, o: { kind: 'street_lamp', x: 100, y: 100, a: 0 } },
    { t: 16, o: { kind: 'street_lamp', x: 200, y: 100, a: 0, rubble: true } },
    { t: 16, o: { kind: 'fence', x: 300, y: 100 } },
    { t: 0, o: { kind: 'town', ck: 'home', x: 400, y: 400, w: 56, h: 56 } },
    { t: 0, o: { kind: 'house', x: 500, y: 500, w: 80, h: 60 } },
    { t: 0, o: { kind: 'hall', x: 600, y: 600, w: 200, h: 100 } },
    { t: 5, o: { x: 1, y: 1 } },
  ];
  const l = lightSources(items, 0, 0);
  assert.equal(l.length, 3);
  assert.ok(l[0].head && Math.abs(l[0].x - 107.25) < 1e-9, 'Lichtfleck unter dem Leuchtkopf');
  assert.ok(l[2].r > BALANCE.lights3d.house.r, 'Schein reicht über die Grundfläche');
  assert.equal(lightSources(items, 0, 0, (o) => o.kind !== 'house').length, 2, 'Haus ohne 3D-Körper: kein Schein');
});

test('Lichtquellen: höchstens max, die der Mitte nächsten', () => {
  const items = Array.from({ length: 50 }, (_, i) => ({ t: 0, o: { kind: 'town', x: i * 100, y: 0, w: 56, h: 56 } }));
  const l = lightSources(items, 4900, 0, () => true, 10);
  assert.equal(l.length, 10);
  assert.ok(l.every((p) => p.x >= 4000));
});

test('Werte je Stimmung: Lichter nur abends und nachts, Sonne morgens und abends flacher', () => {
  assert.equal(glowOf('day'), 0);
  assert.equal(glowOf(null), 0);
  assert.ok(glowOf('night') > glowOf('evening') && glowOf('evening') > 0);
  assert.equal(nightOf('night'), 1);
  assert.ok(nightOf('evening') >= 0.4, 'abends brennen Laternen (GLOW_NIGHT braucht uNight ≥ 0,4)');
  assert.equal(elevOf(null), null);
  assert.ok(elevOf('morning') < elevOf('day') && elevOf('evening') < elevOf('day'));
});

test('Lights3D: Scheiben je Quelle (Laterne mit Leuchtkopf), ohne NaN', async () => {
  const THREE = await import('../js/vendor/three/three.module.min.js');
  const fog = { uniforms: {}, material: { vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }, mesh: { geometry: new THREE.BufferGeometry() } };
  const L = new Lights3D(fog);
  const n = L.update(lightSources([{ t: 16, o: { kind: 'street_lamp', x: 10, y: 10, a: 1 } }, { t: 0, o: { kind: 'town', x: 50, y: 50 } }], 0, 0), 1, () => 7, false);
  assert.equal(n, 3);
  assert.ok([...L.aLight.array.subarray(0, 12), ...L.aCol.array.subarray(0, 12)].every(Number.isFinite));
  assert.equal(L.mask.visible, false);
  L.dispose();
});

test('Mündungsfeuer als Licht: frische Schüsse je Waffenart, Alter, Sichtprüfung, Höchstzahl', () => {
  const F = BALANCE.lights3d.flash;
  const shot = (type, x, team = 0, t = 0, snd = null) => ({ type, x, y: 100, x2: x + 200, y2: 100, team, t, snd, life: 0.3 });
  const all = () => true;
  const fx = [shot('shell', 0), shot('tracer', 100, 0, 0, 'base'), shot('tracer', 200, 0, 0, 'flak'), shot('muzzle', 300, 0, 0, 'mortar'), shot('explosion', 400), shot('death', 500)];
  const L = flashSources(fx, all, 0, 0);
  assert.deepEqual(L.map((p) => p.color), [F.cannon.color, F.gun.color, F.flak.color, F.mortar.color, F.boom.color], 'Tod gibt kein Licht, Explosion den eigenen Schein');
  assert.equal(L[0].x, 0, 'Licht am Schützen, nicht am Ziel');
  assert.ok(L[0].r > L[1].r, 'Kanone heller und weiter als Gewehr');
  // Alter: nach flash.time aus, dazwischen schwächer
  assert.equal(flashSources([shot('shell', 0, 0, F.time)], all, 0, 0).length, 0);
  const young = flashSources([shot('shell', 0, 0, 0)], all, 0, 0)[0].k;
  const old = flashSources([shot('shell', 0, 0, F.time * 0.7)], all, 0, 0)[0].k;
  assert.ok(old < young * 0.5, `${old} gegen ${young}`);
  // Sicht: verdeckter Schütze wirft keinen Schein, eigene immer
  const shown = (x, y, team) => team === 0;
  assert.equal(flashSources([shot('shell', 0, 1), shot('shell', 50, 0)], shown, 0, 0).length, 1);
  // Höchstzahl: die nächsten an der Bildmitte bleiben
  const many = Array.from({ length: F.max + 20 }, (_, i) => shot('tracer', i * 10));
  const near = flashSources(many, all, 0, 0);
  assert.equal(near.length, F.max);
  assert.ok(near.every((p) => p.x < F.max * 10));
  // Stimmung: nachts voll, tags schwächer, ohne Stimmung wie none
  assert.equal(flashOf('night'), 1);
  assert.ok(flashOf('day') > 0 && flashOf('day') < flashOf('evening'));
  assert.equal(flashOf(undefined), F.mood.none);
});

test('Explosionen als Licht: größer nach Art, glühen länger nach, Baggerstaub und Verdecktes leuchten nicht', () => {
  const F = BALANCE.lights3d.flash;
  const boom = (snd, t = 0.05, team = 0) => ({ type: 'explosion', x: 0, y: 0, x2: 0, y2: 0, team, t, snd, life: 0.5 });
  const all = () => true;
  const one = (e) => flashSources([e], all, 0, 0)[0];
  assert.ok(one(boom('building')).r > one(boom(null)).r && one(boom(null)).r > one(boom('hit')).r, 'Gebäude > Granate > Treffer');
  assert.ok(one(boom(null, F.boomTime * 0.8)).r > one(boom(null, 0.01)).r, 'Schein breitet sich aus');
  assert.equal(flashSources([boom('dig')], all, 0, 0).length, 0, 'Baggerstaub');
  assert.ok(F.boomTime > F.time, 'Explosion glüht länger nach als ein Schuss');
  assert.ok(one(boom(null, F.time + 0.05)), 'nach dem Mündungsfeuer noch sichtbar');
  assert.equal(flashSources([boom(null, F.boomTime)], all, 0, 0).length, 0, 'danach aus');
  assert.ok(one(boom(null, F.boomTime * 0.8)).k < one(boom(null, 0.05)).k * 0.2, 'fällt ab');
  assert.equal(flashSources([boom('hit', 0.05, 1)], (x, y, t) => t === 0, 0, 0).length, 0, 'verdeckter Einschlag');
});

test('Leuchtende Quellen: ohne hdr Faktor 1, mit hdr Fenster × windows und Leuchtköpfe × lamps; Lichtflecken am Boden unverändert', async () => {
  const THREE = await import('../js/vendor/three/three.module.min.js');
  const fog = { uniforms: {}, material: { vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }, mesh: { geometry: new THREE.BufferGeometry() } };
  const E = BALANCE.post3d.emit;
  const src = lightSources([{ t: 16, o: { kind: 'street_lamp', x: 10, y: 10, a: 1 } }], 0, 0);
  const strength = (hdr, list = src) => {
    const L = new Lights3D(fog);
    L.hdr = hdr;
    const n = L.update(list, 1, () => 0, false);
    const out = { n, spot: Array.from(L.aCol.array.subarray(0, 4)), head: Array.from(L.aCol.array.subarray(4, 8)), glow: L.windowGlow(0.5) };
    L.dispose();
    return out;
  };
  const off = strength(false);
  const on = strength(true);
  assert.equal(off.n, 2);
  assert.equal(off.glow, BALANCE.lights3d.windows * 0.5, 'ohne hdr wie vor dem Paket');
  assert.ok(Math.abs(on.glow - BALANCE.lights3d.windows * 0.5 * E.windows) < 1e-12, 'Fenster und Lampen der Gebäude: × windows');
  assert.deepEqual(on.spot, off.spot, 'Lichtfleck am Boden bleibt (Beleuchtung, keine Quelle)');
  assert.equal(off.head[3], 1);
  for (let c = 0; c < 3; c++) assert.ok(Math.abs(on.head[c] - off.head[c] * E.lamps) < 1e-6, 'Leuchtkopf × lamps');
  assert.ok(Math.max(...off.head.slice(0, 3)) <= 1 && Math.max(...on.head.slice(0, 3)) > 1, 'Leuchtkopf geht nur bei hdr über 1');
  // Lichterkette (headOnly) wie ein Leuchtkopf
  const xmas = [{ x: 5, y: 5, r: 4, k: 0.5, color: [255, 0, 0], headOnly: true }];
  assert.ok(Math.abs(strength(true, xmas).spot[0] - strength(false, xmas).spot[0] * E.lamps) < 1e-6);
  assert.equal(strength(false, xmas).spot[0], 0.5);
  // Mündungsfeuer als Licht: Fleck, kein Kopf, unverändert
  const flash = [{ x: 5, y: 5, r: 30, k: 0.9, color: [255, 200, 100], mul: 0.5 }];
  assert.deepEqual(strength(true, flash).spot, strength(false, flash).spot);
});

test('Leuchtende Quellen: Kriegsnebel dämpft Fenster und Köpfe weiter im Shader (Unerkundetes leuchtet nicht)', async () => {
  const src = await import('node:fs').then((m) => m.promises.readFile(new URL('../js/render3d/lights3d.js', import.meta.url), 'utf8'));
  const fs = src.slice(src.indexOf('const FS = `'), src.indexOf('/** Stärke des Lichter'));
  assert.ok(fs.indexOf('vec3 c = vCol.rgb * f;') < fs.indexOf('c *= 1.0 - (1.0 - vis)'), 'Stärke (mit Faktor) vor der Nebelmaske');
  assert.ok(fs.indexOf('c *= 1.0 - (1.0 - vis)') < fs.indexOf('gl_FragColor'), 'Maske multipliziert zuletzt');
});
