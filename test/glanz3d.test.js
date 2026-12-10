// Glanz der Objekte (Paket „Glanz – Grundlage“, render3d/shade3d.js, Vertrag docs/architektur/render3d.md „Glanz“): Werte in
// BALANCE.gloss3d, matt (gloss 0) ergibt exakt das alte Licht, GLSL aus denselben Konstanten wie der JS-Spiegel, Nacht ohne
// nennenswerte Himmelsspiegelung, HDR-Überschuss im Alpha, aGloss aus solids3d.js, Teamlack der Einheiten als einzige Anwendung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { MOODS } from '../js/render/mood.js';
import {
  GLOSS_CLASSES, GLOSS_UNIFORMS, GLOSS_VS_GLSL, SHADE_GLSL, glossIndex, glossMood, setGlossFrame,
  shadeJs, shadeKJs, shadeRimJs, shadeSpecJs, shadeKdJs, glossOutJs, envColorJs,
} from '../js/render3d/shade3d.js';
import { solidsToGeometry, UNIT_ROLES } from '../js/render3d/solids3d.js';
import { Units3D } from '../js/render3d/units3d.js';
import { unitLook } from '../js/render/unitpaint.js';

const G = BALANCE.gloss3d;
const norm = (a) => {
  const l = Math.hypot(...a);
  return a.map((v) => v / l);
};
// Prüfrichtungen: Flächen, Licht und Blick über die Halbkugeln (fest, kein Zufall)
const DIRS = [];
for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) DIRS.push(norm([Math.cos(i * 0.9) * Math.cos(j * 0.6 - 1.2), Math.sin(i * 0.9) * Math.cos(j * 0.6 - 1.2), Math.sin(j * 0.6 - 1.2)]));
const EYE = norm([0.3, -0.8, 0.5]);
const LIGHT = norm([0.5, 0.4, 0.62]);
const COLS = [[0.34, 0.44, 0.56], [0.56, 0.35, 0.29], [1, 1, 1], [0.05, 0.05, 0.05]];

test('Glanz: Werte in BALANCE.gloss3d vollständig, Klasse 0 ist matt', () => {
  assert.equal(GLOSS_CLASSES[0], 'matte');
  assert.deepEqual(G.classes.matte, { gloss: 0, metal: 0 });
  for (const k of ['paint', 'metal', 'glass', 'sheet', 'brick', 'plaster', 'leaves', 'wet']) assert.ok(k in G.classes, k);
  for (const [k, c] of Object.entries(G.classes)) {
    for (const v of [c.gloss, c.metal]) assert.ok(v >= 0 && v <= 1, `${k}: ${v}`);
  }
  assert.ok(G.f0 > 0 && G.f0 < 0.2 && G.pMin >= 1 && G.pMax > G.pMin && G.env >= 0 && G.ground >= 0 && G.hdrMax >= 0 && G.sun.k > 0);
  for (const m of [...Object.keys(MOODS), 'none']) {
    assert.equal(G.sky[m]?.h?.length, 3, `Himmel ${m}`);
    assert.equal(G.sky[m]?.z?.length, 3, `Zenit ${m}`);
    assert.equal(G.sun[m]?.length, 3, `Sonne ${m}`);
  }
  const L = BALANCE.detail3d.levels;
  assert.equal(L.low.gloss, false, 'Niedrig ohne Glanz');
  assert.equal(L.mid.gloss, true);
  assert.equal(L.high.gloss, true);
});

test('Glanz: matt (gloss 0, auch mit metal) ergibt exakt den alten Lichtfaktor', () => {
  for (const gm of [[0, 0], [0, 1]]) {
    for (const n of DIRS) {
      assert.equal(shadeKdJs(n, EYE, gm), 1);
      for (const c of COLS) {
        assert.deepEqual(shadeSpecJs(c, n, LIGHT, EYE, gm, glossMood('day')), [0, 0, 0]);
        const old = shadeJs(c, n, LIGHT, EYE);
        const k = shadeKJs(n, LIGHT);
        const r = shadeRimJs(n, EYE);
        assert.deepEqual(old, c.map((v, i) => v * k[i] * r));
        // Ausgabe wie früher min(shade, 1), Alpha 1 (auch mit HDR)
        for (const hdr of [0, G.hdrMax]) assert.deepEqual(glossOutJs(old, [0, 0, 0], hdr), [...old.map((v) => Math.min(v, 1)), 1]);
      }
    }
  }
});

test('Glanz: GLSL aus denselben Konstanten wie der JS-Spiegel', () => {
  const f = (v) => v.toFixed(4);
  for (const s of [f(G.f0), f(1 - G.f0), f(Math.log2(G.pMin)), f(Math.log2(G.pMax)), f(G.env), f(G.ground), f(1 / (8 * Math.PI))]) {
    assert.ok(SHADE_GLSL.includes(s), `Konstante ${s} fehlt im GLSL`);
  }
  for (const fn of ['vec3 envColor(vec3 d)', 'vec3 shadeSpec(vec3 c, vec3 n, vec3 L, vec3 eye, vec2 gm)', 'float shadeKd(', 'vec3 shadeGloss(', 'vec4 glossOut(vec3 d, vec3 s)']) {
    assert.ok(SHADE_GLSL.includes(fn), fn);
  }
  assert.ok(GLOSS_VS_GLSL.includes(`uniform vec2 uGlossTab[${GLOSS_CLASSES.length}]`));
  assert.ok(!/texture/.test(SHADE_GLSL), 'envColor ohne Texturzugriff');
});

test('Glanz: Spiegelung zeigt Himmel, nachts kaum; Metall glänzt in eigener Farbe; Anteile in Grenzen', () => {
  const up = [0, 0, 1];
  const day = glossMood('day');
  const night = glossMood('night');
  const c = COLS[1];
  // Blick von oben auf eine Fläche, Sonne seitlich weg (kein Sonnenglanz): nur Spiegelung
  const side = norm([0.9, 0, 0.1]);
  const sum = (a) => a[0] + a[1] + a[2];
  const envDay = sum(shadeSpecJs(c, up, side, EYE, [0.95, 0], day));
  const envNight = sum(shadeSpecJs(c, up, side, EYE, [0.95, 0], night));
  assert.ok(envDay > 0.02, `Spiegelung am Tag zu schwach: ${envDay}`);
  assert.ok(envNight < envDay * 0.2, `Nacht spiegelt zu stark: ${envNight} gegen ${envDay}`);
  assert.ok(sum(envColorJs([0, 0, 1], day)) > sum(envColorJs([0, 0, -1], day)), 'Boden dunkler als Zenit');
  // Metall: Glanz gefärbt (rot vor blau), eigene Farbe schwächer
  const H = norm([LIGHT[0] + EYE[0], LIGHT[1] + EYE[1], LIGHT[2] + EYE[2]]);
  const m = shadeSpecJs([0.8, 0.3, 0.1], H, LIGHT, EYE, [0.7, 1], day);
  assert.ok(m[0] > m[2] * 2, `Metallglanz ungefärbt: ${m}`);
  assert.ok(shadeKdJs(H, EYE, [0.7, 1]) < shadeKdJs(H, EYE, [0.7, 0]));
  for (const [k, cl] of Object.entries(G.classes)) {
    for (const n of DIRS) {
      const kd = shadeKdJs(n, EYE, [cl.gloss, cl.metal]);
      assert.ok(kd >= 0 && kd <= 1, `${k}: kd ${kd}`);
      for (const v of shadeSpecJs(c, n, LIGHT, EYE, [cl.gloss, cl.metal], day)) assert.ok(v >= 0 && Number.isFinite(v), `${k}: ${v}`);
    }
  }
  // Breite: glatter = schmaler (abseits des Glanzpunkts weniger)
  const off = norm([H[0] + 0.25, H[1], H[2]]);
  const rough = sum(shadeSpecJs([0, 0, 0], off, LIGHT, EYE, [0.3, 0], { ...day, h: [0, 0, 0], z: [0, 0, 0] }));
  const sharp = sum(shadeSpecJs([0, 0, 0], off, LIGHT, EYE, [0.95, 0], { ...day, h: [0, 0, 0], z: [0, 0, 0] }));
  assert.ok(sharp < rough, `Glanz nicht schmaler: ${sharp} gegen ${rough}`);
});

test('Glanz: HDR legt den Überschuss über 1 im Alpha ab, ohne HDR begrenzt', () => {
  const d = [0.9, 0.5, 0.4];
  const s = [0.6, 0.6, 0.6];
  const hdr = G.hdrMax;
  assert.ok(hdr > 0);
  const o = glossOutJs(d, s, hdr);
  assert.deepEqual(o.slice(0, 3), [1, 1, 1]);
  const e = 0.9 + 0.6 - 1;
  assert.ok(Math.abs(hdr * (1 - o[3]) - e) < 1e-12, 'Rückgabe (glossLift) = Überschuss');
  assert.equal(glossOutJs(d, s, 0)[3], 1, 'ohne HDR kein Überschuss');
  assert.equal(glossOutJs([1.3, 0.2, 0.2], [0, 0, 0], hdr)[3], 1, 'helle matte Farbe zählt nicht als Glanz');
  assert.equal(glossOutJs(d, [9, 9, 9], hdr)[3], 0, 'Überschuss höchstens hdrMax');
});

test('Glanz: setGlossFrame schaltet Klassen, HDR und Lichtstimmung', () => {
  const U = GLOSS_UNIFORMS;
  try {
    setGlossFrame('evening', true, true);
    assert.equal(U.uGlossHdr.value, G.hdrMax);
    assert.equal(U.uGlossTab.value[glossIndex('glass')].x, G.classes.glass.gloss);
    assert.ok(Math.abs(U.uSkyH.value.x - G.sky.evening.h[0] / 255) < 1e-9);
    setGlossFrame('night', false, true);
    assert.equal(U.uGlossHdr.value, 0, 'ohne HDR');
    setGlossFrame(null, true, false);
    assert.equal(U.uGlossHdr.value, 0, 'Detail ohne Glanz');
    for (const v of U.uGlossTab.value) assert.deepEqual([v.x, v.y], [0, 0], 'Detail ohne Glanz: alle Klassen matt');
    assert.ok(Math.abs(U.uSkyZ.value.z - G.sky.none.z[2] / 255) < 1e-9, 'ohne Stimmung: none');
  } finally {
    setGlossFrame('day', false, true);
  }
});

test('Glanz: aGloss aus solids3d.js (Klassennummer, ohne Angabe kein Attribut oder 0)', () => {
  const box = (gloss) => ({
    col: '#808080', c: [0, 0, 0.5], gloss,
    faces: [[[1, -1, 0], [1, 1, 0], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, 0], [-1, -1, 0]]],
  });
  assert.equal(solidsToGeometry([box()]).getAttribute('aGloss'), undefined, 'ohne gloss bleibt die Geometrie wie bisher');
  const z = solidsToGeometry([box()], { gloss: true }).getAttribute('aGloss');
  assert.ok(z && [...z.array].every((v) => v === 0), 'opts.gloss: Attribut, alles matt');
  const g = solidsToGeometry([box('glass'), box()]).getAttribute('aGloss');
  const vals = new Set(g.array);
  assert.deepEqual([...vals].sort(), [0, glossIndex('glass')].sort());
  assert.throws(() => solidsToGeometry([box('glanzlack')]), /Glanzklasse/);
  assert.equal(glossIndex(undefined), 0);
});

test('Glanz: Fahrzeuge (Lack seidenmatt, Metall, Glas, Reifen/Planen matt), Soldaten bleiben matt', () => {
  const u3 = new Units3D();
  try {
    const paint = glossIndex('paint');
    const metal = glossIndex('metal');
    const glass = glossIndex('glass');
    const geoOf = (type, turret = false) => u3.geoOf(`glanz|${turret ? 't' : 'h'}|${type}`, type, unitLook({ type, team: 0, angle: 0 }, 0), turret);
    const counts = (geo) => {
      const m = new Map();
      for (const v of geo.getAttribute('aGloss').array) m.set(v, (m.get(v) ?? 0) + 1);
      return m;
    };
    const tank = geoOf('tank');
    const tc = counts(tank);
    assert.ok((tc.get(paint) ?? 0) > 0, 'Panzerwanne braucht Teamlack (paint)');
    assert.ok((tc.get(metal) ?? 0) > 0, 'Panzerwanne braucht Ketten/Felgen/Metall (metal)');
    assert.ok((tc.get(glass) ?? 0) > 0, 'Panzerwanne braucht Scheinwerfer (glass)');
    const turret = counts(geoOf('tank', true));
    assert.ok((turret.get(paint) ?? 0) > 0 && (turret.get(metal) ?? 0) > 0 && (turret.get(glass) ?? 0) > 0, 'Panzerturm: Lack, Rohr, Optik');
    // LKW: Plane (Team-Mischfarbe) und Reifen bleiben matt, Kabine Lack, Scheiben Glas, Rahmen Metall
    const truck = geoOf('truck');
    const trc = counts(truck);
    assert.ok((trc.get(0) ?? 0) > 0, 'LKW braucht matte Reifen und Plane');
    assert.ok((trc.get(paint) ?? 0) > 0, 'LKW braucht Teamlack');
    assert.ok((trc.get(glass) ?? 0) > 0, 'LKW braucht Scheiben (glass)');
    assert.ok((trc.get(metal) ?? 0) > 0, 'LKW braucht Metallteile (metal)');
    // F-22: goldene Kanzel = glass, Düsen = metal
    const f22 = counts(geoOf('f22'));
    assert.ok((f22.get(glass) ?? 0) > 0 && (f22.get(metal) ?? 0) > 0 && (f22.get(paint) ?? 0) > 0, 'F-22: Kanzel, Düsen, Lack');
    assert.ok([...geoOf('rifleman').getAttribute('aGloss').array].every((v) => v === 0), 'Soldat matt');
    assert.equal(u3.material.uniforms.uGlossTab, GLOSS_UNIFORMS.uGlossTab, 'Uniforms geteilt');
  } finally {
    u3.dispose();
  }
});
