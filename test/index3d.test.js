// Ecken indizieren 3D (js/render3d/index3d.js): feste Geometrien sind indiziert mit zusammengelegten gleichen Ecken. Gegen den Lauf
// ohne Index (NO_INDEX3D=1 in einem zweiten Prozess, test/index3dhelp.js) gleich: Dreieckszahl, Umriss und jede Dreiecksecke in allen
// Attributen in derselben Reihenfolge; nur weniger Ecken. Hüllen (wrapGeo, wrapFadeGeo, darkened, withTeam) tragen den Index mit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { indexGeometry, joinIndex } from '../js/render3d/index3d.js';
import { trisOf } from '../js/render3d/solids3d.js';
import { probes, digest } from './index3dhelp.js';

const HELP = fileURLToPath(new URL('./index3dhelp.js', import.meta.url));

test('Ecken indizieren 3D: jede Geometrieart gleich dem Lauf ohne Index, mit weniger Ecken', () => {
  const old = JSON.parse(execFileSync(process.execPath, [HELP], { env: { ...process.env, NO_INDEX3D: '1' }, encoding: 'utf8' }));
  const list = probes();
  assert.equal(list.length, Object.keys(old).length);
  for (const { name, geo } of list) {
    const o = old[name];
    assert.ok(o, `${name}: fehlt im Lauf ohne Index`);
    assert.equal(o.verts, o.tris * 3, `${name}: Lauf ohne Index ist indiziert`);
    assert.ok(geo.index, `${name}: ohne Index`);
    const d = digest(geo);
    assert.equal(d.tris, o.tris, `${name}: Dreiecke`);
    assert.equal(trisOf(geo), o.tris, `${name}: trisOf`);
    assert.deepEqual(d.box, o.box, `${name}: Umriss`);
    assert.equal(d.attrs, o.attrs, `${name}: Attribute`);
    assert.equal(d.hash, o.hash, `${name}: aufgelöste Dreiecke anders`);
    assert.ok(d.verts < o.verts, `${name}: ${d.verts} Ecken, vorher ${o.verts}`);
    const n = geo.getAttribute('position').count;
    for (const v of geo.index.array) assert.ok(v < n, `${name}: Index ${v} ≥ ${n}`);
    for (const a of Object.values(geo.attributes)) if (!a.isInstancedBufferAttribute) assert.equal(a.count, n, `${name}: Attribut mit anderer Länge`);
  }
});

test('Ecken indizieren 3D: Hüllen teilen Attribute und Index der Grundgeometrie', () => {
  const by = Object.fromEntries(probes().map(({ name, geo }) => [name, geo]));
  for (const [base, wrap] of [['Einheit mit Team', 'Einheit wrapGeo'], ['Wrack', 'Wrack wrapFadeGeo']]) {
    assert.notEqual(by[wrap], by[base], `${wrap}: keine eigene Hülle`);
    assert.equal(by[wrap].index, by[base].index, `${wrap}: Index nicht übernommen`);
    assert.equal(by[wrap].getAttribute('position'), by[base].getAttribute('position'));
  }
  const a = by['Militär'];
  const d = by['Militär beschädigt'];
  assert.equal(d.index, a.index, 'darkened: Index nicht übernommen');
  assert.equal(d.getAttribute('position'), a.getAttribute('position'));
  const ca = a.getAttribute('color').array;
  const cd = d.getAttribute('color').array;
  assert.equal(cd.length, ca.length);
  assert.ok(cd.every((v, i) => v <= ca[i] + 1e-6) && cd.some((v, i) => v < ca[i]), 'darkened: nicht dunkler');
  // withTeam: Index des Tuchs um die Ecken des Rests versetzt, Teamecken nur aus dem Tuch
  const f = by['Prop mit Fahnentuch'];
  const team = f.getAttribute('aTeam').array;
  const idx = f.index.array;
  assert.ok(team.includes(0) && team.includes(1));
  const first1 = team.indexOf(1);
  assert.ok(team.slice(first1).every((t) => t === 1), 'withTeam: Teamecken nicht am Ende');
  let seen1 = false;
  for (const v of idx) {
    if (team[v] === 1) seen1 = true;
    else assert.ok(!seen1, 'withTeam: Index von a und b gemischt');
  }
});

test('Ecken indizieren 3D: indexGeometry legt nur bitgleiche Ecken zusammen, deterministisch, joinIndex versetzt', () => {
  const g = new THREE.BufferGeometry();
  // zwei Dreiecke eines Vierecks (6 → 4 Ecken), dazu ein Dreieck mit gleicher Lage, aber anderer Normale (bleibt getrennt)
  const P = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0];
  const N = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  indexGeometry(g);
  assert.equal(g.getAttribute('position').count, 7);
  assert.deepEqual([...g.index.array], [0, 1, 2, 0, 2, 3, 4, 5, 6]);
  assert.ok(g.index.array instanceof Uint16Array);
  assert.equal(trisOf(g), 3);
  assert.equal(indexGeometry(g), g, 'zweiter Aufruf ändert nichts');
  assert.deepEqual([...g.index.array], [0, 1, 2, 0, 2, 3, 4, 5, 6]);
  // −0 und +0 sind bitweise verschieden: bleiben getrennt
  const z = new THREE.BufferGeometry();
  z.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0, 0, 0, 1, 0, 0], 3));
  indexGeometry(z);
  assert.equal(z.index, null, 'nichts zusammengefallen: ohne Index');
  const j = joinIndex([g, z]);
  assert.deepEqual([...j.array], [0, 1, 2, 0, 2, 3, 4, 5, 6, 7, 8, 9]);
});
