// Tag und Nacht 3D (render3d/lights3d.js): Lichtquellen aus der Objektliste, Werte je Lichtstimmung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightSources, glowOf, nightOf, elevOf, Lights3D, flashSources, fireSources, selectCombatLights, flashOf } from '../js/render3d/lights3d.js';
import { BALANCE } from '../js/data/balance.js';
import { MAX_POINT_LIGHTS, POINT_LIGHT_UNIFORMS, SHADE_GLSL, setPointLights, shadePointsJs } from '../js/render3d/shade3d.js';
import { Units3D } from '../js/render3d/units3d.js';
import { Wrecks3D } from '../js/render3d/wrecks3d.js';
import { Props3D } from '../js/render3d/props3d.js';
import { Bridge3D } from '../js/render3d/bridge3d.js';
import { Trees3D } from '../js/render3d/trees3d.js';
import { Nature3D } from '../js/render3d/nature3d.js';
import { Ground3D, FS_GROUND3D, FS_WATER } from '../js/render3d/ground3d.js';
import { Ways3D, FS_TILE } from '../js/render3d/ways3d.js';
import { makeKitMaterial } from '../js/render3d/kit3d.js';
import { Game } from '../js/game/game.js';
import { Camera } from '../js/render/camera.js';
import { makeRenderer3D } from '../tools/node3d.mjs';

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

test('Gefechtslicht: Werte in BALANCE.lights3d.flash und Schalter je Detailstufe (low aus, mid/high an)', () => {
  const F = BALANCE.lights3d.flash;
  assert.ok(Number.isInteger(F.pointMax) && F.pointMax >= 1 && F.pointMax === MAX_POINT_LIGHTS);
  assert.ok(F.pointHeight > 0 && F.boomHeight >= F.pointHeight);
  assert.ok(F.pointDiffuse > 0 && F.pointSpec > 0 && F.pointHdr >= 1);
  assert.ok(F.fire && F.fire.r > 0 && F.fire.k > 0 && F.fire.houseR >= F.fire.r && F.fire.houseK >= F.fire.k);
  assert.equal(F.fire.color.length, 3);
  assert.ok(F.fire.flicker > 0 && F.fire.flicker < 0.5 && F.fire.speed > 0);
  const L = BALANCE.detail3d.levels;
  assert.equal(L.low.pointLights, 0, 'Stufe low unverändert (keine Punktlicht-Schleife)');
  assert.ok(L.mid.pointLights > 0 && L.mid.pointLights <= L.high.pointLights, 'Mittel höchstens so viele wie Hoch');
  assert.ok(L.high.pointLights <= F.pointMax, 'keine Stufe über der Länge der Uniform-Liste');
});

test('Gefechtslicht: selectCombatLights wählt stärkste N Quellen nahe der Bildmitte, Rest bleibt als Bodenfleck', () => {
  const mk = (id, x, y, r, k) => ({ id, x, y, r, k, color: [255, 180, 90] });
  const list = [
    mk('weakNear', 10, 0, 30, 0.3),
    mk('boomMid', 120, 0, 120, 1.1),
    mk('cannonNear', 40, 0, 72, 0.9),
    mk('cannonFar', 1800, 0, 72, 0.9),
    mk('zero', 0, 0, 50, 0),
  ];
  const { points, spots } = selectCombatLights(list, 0, 0, 2);
  assert.equal(points.length, 2);
  assert.equal(spots.length, 2, 'ungültige Quelle (k = 0) verworfen, Rest als Bodenflecken');
  assert.equal(points[0].id, 'boomMid', 'starke Explosion schlägt schwaches Gewehr');
  assert.equal(points[1].id, 'cannonNear', 'nähere Kanone schlägt ferne Kanone');
  assert.ok(spots.some((p) => p.id === 'cannonFar') && spots.some((p) => p.id === 'weakNear'));
  // Bei gleicher Stärke gewinnt immer die nähere Quelle
  const eq = Array.from({ length: 12 }, (_, i) => mk(`e${i}`, i * 100, 0, 70, 0.8));
  const sel = selectCombatLights(eq, 0, 0, 4);
  assert.deepEqual(sel.points.map((p) => p.id), ['e0', 'e1', 'e2', 'e3']);
  assert.equal(sel.spots.length, 8);
  // max = 0 (Stufe low): keine Punktlichter, alle gültigen Quellen als Bodenflecken
  const off = selectCombatLights(eq, 0, 0, 0);
  assert.equal(off.points.length, 0);
  assert.equal(off.spots.length, 12);
});

test('Gefechtslicht: fireSources liefert ruhig flackernde Brände aus Wracks, Häusern, Gebäuden und Fahrzeugen', () => {
  const game = {
    time: 100,
    wrecks: [
      { id: 1, x: 100, y: 100, t0: 95, kind: 'unit' }, // brennt (Alter 5 s < 20 s)
      { id: 2, x: 200, y: 100, t0: 70, kind: 'unit' }, // zu alt (30 s)
      { id: 3, x: 300, y: 100, t0: 98, kind: 'unit', small: true }, // klein, kein Brand
      { id: 4, x: 400, y: 100, t0: 95, kind: 'building' }, // Gebäudewrack (größer)
    ],
    houses: [
      { id: 10, x: 500, y: 100, alive: true, ruined: false, hp: 20, maxHp: 100, team: 1, pw: 60, ph: 50 }, // brennt
      { id: 11, x: 600, y: 100, alive: true, ruined: false, hp: 90, maxHp: 100, team: 0 }, // gesund
      { id: 12, x: 700, y: 100, alive: true, ruined: true, hp: 0, maxHp: 100, team: 0 }, // Ruine
    ],
    buildings: [
      { id: 20, x: 800, y: 100, alive: true, built: true, hp: 10, maxHp: 100, team: 0, def: {} }, // brennt
    ],
    units: [
      { id: 30, x: 900, y: 100, alive: true, hp: 10, maxHp: 100, team: 0, def: { armor: 'heavy' } }, // brennt (< 15 %)
      { id: 31, x: 950, y: 100, alive: true, hp: 5, maxHp: 100, team: 0, def: { armor: 'inf' } }, // Infanterie brennt nicht
    ],
  };
  const allSeen = () => true;
  const f1 = fireSources(game, 0, allSeen, 10.0);
  const f2 = fireSources(game, 0, allSeen, 10.5);
  assert.equal(f1.length, 5, 'Wrack, Gebäudewrack, Haus, Militärgebäude, Fahrzeug');
  assert.deepEqual(f1.map((p) => p.x), [100, 400, 500, 800, 900]);
  assert.ok(f1[1].r > f1[0].r, 'Gebäudewrack größer als Fahrzeugwrack');
  assert.ok(f1.every((p) => p.fire && p.k > 0 && p.r > 0));
  // Deterministisches ruhiges Flackern: gleicher Zeitpunkt = gleicher Wert, leichter Unterschied über 0,5 s
  assert.deepEqual(fireSources(game, 0, allSeen, 10.0), f1);
  assert.ok(f1.some((p, i) => Math.abs(p.k - f2[i].k) > 1e-4 && Math.abs(p.k - f2[i].k) < p.k * 0.25));
  // Sichtprüfung: verdecktes gegnerisches Wrack und Haus leuchten nicht
  const noneSeen = () => false;
  const ownOnly = fireSources(game, 0, noneSeen, 10.0);
  assert.deepEqual(ownOnly.map((p) => p.x), [800, 900], 'nur eigene brennende Gebäude/Fahrzeuge ohne Sicht');
});

test('Gefechtslicht: shadePoints (GLSL und JS-Spiegel) mit Abfall, Ausrichtung, Glanz und ohne Texturzugriff', () => {
  assert.ok(SHADE_GLSL.includes('vec3 shadePoints(') && SHADE_GLSL.includes('vec3 specLobe('));
  assert.ok(SHADE_GLSL.includes(`uniform vec4 uPtPos[${MAX_POINT_LIGHTS}]`) && SHADE_GLSL.includes('uniform int uPtN;'));
  assert.ok(!/texture/.test(SHADE_GLSL), 'SHADE_GLSL ohne Texturzugriff');
  assert.ok(FS_GROUND3D.includes('shadePoints(') && FS_WATER.includes('shadePoints(') && FS_TILE.includes('shadePoints('));

  const light = { pos: [0, 0, 20], r: 100, col: [1, 0.6, 0.25] };
  const eye = [0, -0.8, 0.6];
  const nUp = [0, 0, 1];
  const nDown = [0, 0, -1];
  const near = shadePointsJs([0.5, 0.5, 0.5], nUp, [10, 0, 0], eye, [0, 0], [light]);
  const mid = shadePointsJs([0.5, 0.5, 0.5], nUp, [50, 0, 0], eye, [0, 0], [light]);
  const out = shadePointsJs([0.5, 0.5, 0.5], nUp, [120, 0, 0], eye, [0, 0], [light]);
  const back = shadePointsJs([0.5, 0.5, 0.5], nDown, [10, 0, 0], eye, [0, 0], [light]);
  assert.ok(near[0] > mid[0] && mid[0] > 0, 'Abfall mit Entfernung');
  assert.deepEqual(out, [0, 0, 0], 'außerhalb des Radius 0');
  assert.deepEqual(back, [0, 0, 0], 'abgewandte Fläche 0');
  // Glanzfläche bekommt zusätzlichen Glanz (specLobe): Punkt auf der Spiegelachse gegenüber eye
  const eyeSpec = [0, -0.6, 0.8];
  const matte = shadePointsJs([0.4, 0.4, 0.4], nUp, [0, -15, 0], eyeSpec, [0, 0], [light]);
  const glossy = shadePointsJs([0.4, 0.4, 0.4], nUp, [0, -15, 0], eyeSpec, [0.8, 0.9], [light]);
  assert.ok(glossy[0] > matte[0], 'Metallglanz hebt die Glanzspitze an');
});

test('Gefechtslicht: gemeinsame POINT_LIGHT_UNIFORMS in allen Materialien und setPointLights (Nacht, HDR, low)', () => {
  const gl = { capabilities: { getMaxAnisotropy: () => 4 }, initTexture() {} };
  const u3 = new Units3D();
  const w3 = new Wrecks3D();
  const p3 = new Props3D();
  const b3 = new Bridge3D();
  const t3 = new Trees3D();
  const n3 = new Nature3D();
  const g3 = new Ground3D(gl);
  const wy3 = new Ways3D(gl, g3);
  const kitMat = makeKitMaterial();
  const tile = wy3.makeTile(0, 0);
  try {
    const mats = [u3.material, w3.material, w3.fadeMaterial, p3.mats.get('o'), b3.mat, t3.material, n3.bushMat, n3.solidMat, g3.groundMat, g3.water.material, tile.mesh.material, kitMat];
    for (const m of mats) {
      for (const k of Object.keys(POINT_LIGHT_UNIFORMS)) assert.equal(m.uniforms[k], POINT_LIGHT_UNIFORMS[k], `Uniform ${k} geteilt`);
    }
    const src = [{ x: 100, y: 200, z: 20, r: 100, k: 1, color: [255, 160, 72] }];
    // low / aus
    assert.equal(setPointLights(src, () => 5, 'night', true, false), 0);
    assert.equal(POINT_LIGHT_UNIFORMS.uPtN.value, 0);
    // Nacht ohne HDR vs mit HDR (Stimmungsausgleich hebt Rot gegenüber Blau an, HDR verstärkt um pointHdr)
    assert.equal(setPointLights(src, () => 5, 'night', false, true), 1);
    assert.equal(POINT_LIGHT_UNIFORMS.uPtN.value, 1);
    assert.deepEqual(POINT_LIGHT_UNIFORMS.uPtPos.value[0].toArray(), [100, 200, 25, 0.01]);
    const ldrR = POINT_LIGHT_UNIFORMS.uPtCol.value[0].x;
    const ldrB = POINT_LIGHT_UNIFORMS.uPtCol.value[0].z;
    assert.ok(ldrR > ldrB * 4, 'Nacht-Stimmungsausgleich hält Gefechtslicht warm-orange');
    assert.equal(setPointLights(src, () => 5, 'night', true, true), 1);
    assert.ok(Math.abs(POINT_LIGHT_UNIFORMS.uPtCol.value[0].x - ldrR * BALANCE.lights3d.flash.pointHdr) < 1e-6, 'HDR verstärkt um pointHdr');
  } finally {
    setPointLights(null, null, null, false, false);
    u3.dispose();
    w3.dispose();
    p3.dispose();
    b3.dispose();
    t3.dispose();
    n3.dispose();
    g3.dispose();
    wy3.dispose();
    kitMat.dispose();
  }
});

test('Gefechtslicht im Renderer3D: Stufe low unverändert (uPtN = 0, alle Flecken), mid/high N je Stufe Punktlichter + Restflecken', () => {
  const g = new Game({ seed: 3 });
  const cam = new Camera(BALANCE.map.width, BALANCE.map.height);
  cam.resize(800, 600);
  cam.centerOn(1000, 1000);
  // 12 Explosionen + 2 brennende Wracks um die Bildmitte
  for (let i = 0; i < 12; i++) {
    g.effects.push({ type: 'explosion', x: 950 + i * 20, y: 1000, x2: 950 + i * 20, y2: 1000, team: 0, t: 0.05, snd: null, life: 0.5 });
  }
  g.wrecks.push({ id: 901, x: 1000, y: 1020, t0: g.time - 2, kind: 'unit', type: 'tank', angle: 0 });
  g.wrecks.push({ id: 902, x: 1040, y: 1020, t0: g.time - 3, kind: 'building', as: 'house', w: 60, h: 60, hgt: 24 });
  const r = makeRenderer3D(g, cam, { detail: 'low' });
  try {
    r.revealAll = true;
    r.mood = 'night';
    r.render();
    assert.equal(r.pointLightCount, 0, 'Stufe low: keine 3D-Punktlichter');
    assert.equal(POINT_LIGHT_UNIFORMS.uPtN.value, 0, 'Stufe low: uPtN = 0');
    assert.equal(r.flashCount, 12, 'Stufe low: alle 12 Explosionen als Bodenflecken, keine Brände dazu');

    r.setDetail('high');
    r.render();
    const N = BALANCE.detail3d.levels.high.pointLights;
    assert.equal(r.pointLightCount, N, 'Stufe high: stärkste N als Punktlichter');
    assert.equal(POINT_LIGHT_UNIFORMS.uPtN.value, N);
    assert.equal(r.flashCount, 14 - N, 'Stufe high: nur Quellen jenseits von N als additive Bodenflecken');

    r.setDetail('mid');
    r.render();
    const M = BALANCE.detail3d.levels.mid.pointLights;
    assert.ok(M < N, 'Stufe mid: weniger Punktlichter als high (Kosten der Schleife auf Telefonen)');
    assert.equal(r.pointLightCount, M, 'Stufe mid: stärkste M als Punktlichter');
    assert.equal(r.flashCount, 14 - M, 'Stufe mid: Rest als Bodenflecken');
  } finally {
    setPointLights(null, null, null, false, false);
    r.dispose();
  }
});
