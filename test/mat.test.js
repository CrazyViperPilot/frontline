// Paket MAT (Einheiten und Materialien, docs/prd/art-direction.md §3–§7): rot-grün-sichere Teamfarben, Form-Codes, Dachzeichen,
// dunkler Rand der Markierungen, Uniform der Soldaten, Bodenschmutz. Läuft in Node ohne DOM (three-Kern genügt).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { unitModel, unitModelTypes, paintOf } from '../js/render/unitpaint.js';
import { drawUnitSymbol } from '../js/render/sprites.js';
import { rgbOf } from '../js/render/color.js';
import { modelTeamGeometry, UNIT_ROLES, clearModelCache } from '../js/render3d/solids3d.js';

const MARK = BALANCE.teamMark;
const TEAMS = [0, 1, 2, 3];

/** Machado et al. 2009 (Stärke 1,0): Farbe in sRGB 0 … 1 so, wie sie ein Mensch mit Deuteranopie bzw. Protanopie sieht. */
const SIM = {
  deut: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  prot: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
};
const sim = (hex, m) => {
  const c = rgbOf(hex).map((v) => v / 255);
  return m.map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])));
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const minPair = (cols, m) => {
  let d = Infinity;
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) d = Math.min(d, dist(m ? sim(cols[i], m) : rgbOf(cols[i]).map((v) => v / 255), m ? sim(cols[j], m) : rgbOf(cols[j]).map((v) => v / 255)));
  return d;
};

test('Teamfarben: vier verschieden, auch bei Rot-Grün-Schwäche weit genug auseinander (art-direction §4)', () => {
  const cols = BALANCE.teamColors;
  assert.deepEqual(cols, ['#3b82f6', '#c9362c', '#1ea886', '#f0c946']);
  assert.ok(minPair(cols) >= 0.45, `normal ${minPair(cols)}`);
  assert.ok(minPair(cols, SIM.deut) >= 0.38, `Deuteranopie ${minPair(cols, SIM.deut)}`);
  assert.ok(minPair(cols, SIM.prot) >= 0.4, `Protanopie ${minPair(cols, SIM.prot)}`);
  for (const t of TEAMS) assert.equal(paintOf(t).mark, cols[t], 'Markierung = Teamfarbe');
});

test('Fahrzeug-Lack: gedämpfte Tarnung statt Vollfarbe (art-direction §3)', () => {
  const want = ['#5b6a78', '#695c55', '#546458', '#867c64'];
  for (const t of TEAMS) {
    assert.equal(paintOf(t).body, want[t]);
    const [r, g, b] = rgbOf(paintOf(t).body);
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 40, `Lack Team ${t} zu bunt`);
  }
});

test('Dachzeichen: Bodenfahrzeuge und Hubschrauber tragen eins, Jets und Soldaten nicht', () => {
  const has = (t) => {
    const m = unitModel(t, 0, {});
    return [...m.S, ...(m.turret?.S ?? [])].filter((s) => s.emblem).length;
  };
  for (const t of ['tank', 'ifv', 'truck', 'pzh', 'littlebird', 'recovery']) assert.equal(has(t), 1, t);
  for (const t of MARK.emblemSkip) assert.equal(has(t), 0, `${t} ohne Dachzeichen`);
  assert.equal(has('rifleman'), 0);
  const tank = unitModel('tank', 0, {});
  const e = tank.turret.S.find((s) => s.emblem);
  assert.ok(e, 'Panzer: Zeichen auf dem Turm');
  const side = e.emblem.x1 - e.emblem.x0;
  assert.ok(side >= MARK.emblemMin - 1e-9 && side <= MARK.emblemMax + 1e-9, `Kantenlänge ${side}`);
  // alle vier Teams haben dieselbe Form (Instancing teilt die Geometrie)
  for (const tm of TEAMS) assert.equal(unitModel('tank', tm, {}).turret.S.length, tank.turret.S.length);
});

/** Geometrie eines Modellteils über alle Teams (wie units3d.js geoOf). */
const palettes = [0, 1, 2, 3].map((tm) => UNIT_ROLES.map((r) => rgbOf(paintOf(tm)[r])));
const geoOf = (type, opts = {}) => {
  clearModelCache();
  const S = TEAMS.map((tm) => unitModel(type, tm, {}).S);
  return modelTeamGeometry(`mat|${type}|${JSON.stringify(opts)}`, S, palettes, opts);
};

test('Teamgeometrie: Zeichen (aMat 3), dunkle Randplatten und Schmutz (aDirt)', () => {
  const g = geoOf('truck', { dirtTop: 6 });
  const mat = g.getAttribute('aMat').array;
  const dirt = g.getAttribute('aDirt').array;
  const col = g.getAttribute('color').array;
  assert.ok(mat.includes(3), 'Zeichen-Fläche');
  assert.ok(dirt.some((v) => v > 0.5) && dirt.every((v) => v >= 0 && v <= 1), 'Schmutz am Boden, sonst 0 … 1');
  const rim = rgbOf(MARK.rim).map((v) => v / 255);
  let rimVerts = 0;
  for (let i = 0; i < col.length; i += 3) if (Math.abs(col[i] - rim[0]) < 1e-3 && Math.abs(col[i + 1] - rim[1]) < 1e-3 && Math.abs(col[i + 2] - rim[2]) < 1e-3) rimVerts++;
  assert.ok(rimVerts >= 4, `Randplatten ${rimVerts}`);
  // Zeichen und Randplatten sind schmutzfrei, ohne dirtTop ist alles sauber
  assert.ok(geoOf('truck').getAttribute('aDirt').array.every((v) => v === 0), 'ohne dirtTop kein Schmutz');
});

test('Teamgeometrie bleibt für alle Teams gleich (Instancing): Ecken gleich, Rollen gleich', () => {
  for (const t of ['tank', 'truck', 'rifleman', 'f16']) {
    const g = geoOf(t);
    const n = g.getAttribute('position').count;
    assert.equal(g.getAttribute('aPaint').count, n);
    assert.equal(g.getAttribute('aDirt').count, n);
  }
});

test('Soldaten: gedeckte Uniform, Winter hell, Teamfarbe nur an Helmband und Schulterstücken', () => {
  const colors = (m) => m.S.map((s) => s.col);
  const summer = unitModel('rifleman', 1, { frame: 0 });
  const winter = unitModel('rifleman', 1, { frame: 0, camo: 'winter' });
  assert.ok(colors(summer).includes('#5a6148'), 'Uniform');
  assert.ok(colors(winter).includes('#cfd5da'), 'Winteruniform');
  const marks = summer.S.filter((s) => s.col === paintOf(1).mark);
  assert.ok(marks.length >= 3, `Helmband und zwei Schulterstücke (${marks.length})`);
  // Weste nur mit leichtem Teamstich, nie Vollfarbe
  const [r, g, b] = rgbOf(paintOf(1).vest);
  assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 35, 'Weste gedeckt');
});

test('Symbol bei Zoom 0,5: je Team ein eigener Form-Code mit dunklem Rand', () => {
  const shapes = [];
  for (const team of TEAMS) {
    const ops = [];
    const ctx = new Proxy({}, {
      get: (_, name) => (name === 'save' || name === 'restore' ? () => {} : (...a) => ops.push([name, ...a])),
      set: (_, name, v) => (ops.push(['set:' + name, v]), true),
    });
    drawUnitSymbol(ctx, 0, 0, 0, BALANCE.teamColors[team], 1, false, team);
    shapes.push(ops.map((o) => o[0]).filter((n) => ['moveTo', 'lineTo', 'arc', 'rect'].includes(n)).join(','));
    assert.ok(ops.some((o) => o[0] === 'set:strokeStyle' && o[1] === MARK.rim), 'dunkler Rand');
    assert.ok(ops.some((o) => o[0] === 'set:fillStyle' && o[1] === BALANCE.teamColors[team]), 'Teamfarbe');
  }
  assert.equal(new Set(shapes).size, 4, `vier verschiedene Formen: ${shapes}`);
});

test('Alle Bodenmodelle bauen mit Zeichen, Rand und Schmutz gültige Geometrie', () => {
  for (const t of unitModelTypes()) {
    const m = unitModel(t, 0, {});
    if (!m || m.inf) continue;
    const g = geoOf(t, { dirtTop: UNITS[t]?.air ? 0 : 5 });
    for (const a of ['position', 'normal', 'color', 'aDirt']) for (const v of g.getAttribute(a).array) assert.ok(Number.isFinite(v), `${t}: ${a}`);
  }
});
