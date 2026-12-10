// Zerstörung – Grundlage (render3d/damage3d.js, town3d.js, kit3d.js, renderer3d.js): Schadensstufen aus BALANCE.ruin3d.stages, Stufe je
// Instanz im Attribut aDmg ohne neue Geometrie-Varianten oder Draw-Calls, Löcher auch in der Schattenkarte (Tiefenmaterial), statische Sätze
// laden nur beim Stufenwechsel neu, Ereignisse „Stufenwechsel“ (renderer.damageEvents) für das Folgepaket „Trümmer und Brand“.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { Camera } from '../js/render/camera.js';
import { Renderer3D } from '../js/render3d/renderer3d.js';
import { Town3D } from '../js/render3d/town3d.js';
import { makeKitMaterial } from '../js/render3d/kit3d.js';
import {
  damageStage, stageValue, hpDamage, dmgThreshold, dmgFbm, DamageWatch, scanDamage, RUINED, damageDepthShader, makeDamageDepthMaterial, DMG_GLSL,
} from '../js/render3d/damage3d.js';
import { makeCanvas, ensureDom, makeGl, renderObjectsFrame, snapshotStaticVersions, staticUploadsSince } from '../tools/node3d.mjs';

const FRAME = { light: [0.5, -0.5, 0.7], snow: 0, night: 0, shade: 0.4 };
const ST = BALANCE.ruin3d.stages;

test('Zerstörung 3D: damageStage zählt die erreichten Schwellen, aDmg ändert sich nur mit der Stufe', () => {
  assert.equal(ST.length, 3);
  assert.equal(damageStage(0), 0);
  assert.equal(damageStage(ST[0] - 0.01), 0);
  assert.equal(damageStage(ST[0]), 1);
  assert.equal(damageStage(ST[1] + 0.01), 2);
  assert.equal(damageStage(ST[2]), 3);
  assert.equal(damageStage(1), 3);
  assert.equal(damageStage(0.6, [0.5, 0.7]), 1, 'eigene Schwellen');
  assert.deepEqual([0, 1, 2, 3].map(stageValue), [0, 1 / 3, 2 / 3, 1]);
  assert.equal(hpDamage(25, 100), 0.75);
  assert.equal(hpDamage(150, 100), 0, 'mehr HP als maxHp (Sandsäcke): heil');
  assert.equal(hpDamage(5, 0), 0);
  // Listen je Stufe: 0 … 3, Stufe 0 ohne Schaden, Löcher erst ab Stufe 2 und wachsend
  for (const k of ['wall', 'roof', 'soot', 'shots', 'lit']) assert.equal(BALANCE.ruin3d[k].length, ST.length + 1, k);
  const R = BALANCE.ruin3d;
  assert.ok(R.wall[1] === 0 && R.roof[1] === 0 && R.wall[2] > 0 && R.wall[3] > R.wall[2] && R.roof[3] > R.roof[2]);
});

test('Zerstörung 3D: Schwellen des Lochfelds treffen den Flächenanteil, GLSL trägt sie', () => {
  assert.equal(dmgThreshold(0), 2, 'Anteil 0: nie offen');
  let last = 3;
  for (const p of [0.1, 0.3, 0.5, 0.7]) {
    const t = dmgThreshold(p);
    assert.ok(t < last, 'größerer Anteil, kleinere Schwelle');
    last = t;
    // andere Stichprobe als die Messung: Anteil über der Schwelle ≈ p
    let over = 0;
    const n = 4000;
    for (let i = 0; i < n; i++) if (dmgFbm(i * 0.731 + 0.2, i * 0.377 + 9.1, i * 0.219 + 4.4) > t) over++;
    assert.ok(Math.abs(over / n - p) < 0.06, `Anteil ${p}: gemessen ${(over / n).toFixed(3)}`);
  }
  assert.match(DMG_GLSL, /const float D_WALL\[4\]/);
  assert.match(DMG_GLSL, /float dmgCut\(/);
  assert.ok(!/NaN|Infinity/.test(DMG_GLSL));
});

test('Zerstörung 3D: DamageWatch meldet Stufenwechsel, Einsturz und zerstörte Militärgebäude', () => {
  const w = new DamageWatch();
  const city = { id: 'c' };
  const mil = { id: 5 };
  const sold = { id: 6, demolished: true };
  const frame = (list) => {
    w.begin();
    for (const [key, stage, kind, ref] of list) w.see(key, stage, kind, ref, 10, 20, 30, 40);
    return w.end();
  };
  assert.deepEqual(frame([[1, 2, 'city', city], [2, 0, 'mil', mil], [3, 0, 'mil', sold]]), [], 'erstes Sehen: kein Ereignis');
  const s0 = w.stamp;
  assert.deepEqual(frame([[1, 2, 'city', city], [2, 0, 'mil', mil], [3, 0, 'mil', sold]]), []);
  assert.equal(w.stamp, s0, 'gleiche Stufen, gleicher Prüfwert');
  const ev = frame([[1, 3, 'city', city], [2, 1, 'mil', mil], [3, 0, 'mil', sold]]);
  assert.deepEqual(ev.map((e) => [e.id, e.kind, e.from, e.to]), [[1, 'city', 2, 3], [2, 'mil', 0, 1]]);
  assert.deepEqual([ev[0].x, ev[0].y, ev[0].w, ev[0].h], [10, 20, 30, 40]);
  assert.notEqual(w.stamp, s0);
  // Stadtzelle wird Ruine, Militärgebäude zerstört (fehlt), abgerissenes fehlt ohne Ereignis
  const ev2 = frame([[1, RUINED, 'city', city]]);
  assert.deepEqual(ev2.map((e) => [e.id, e.from, e.to]), [[1, 3, RUINED], [2, 1, RUINED]]);
  assert.equal(ev2[1].ref, mil);
  // verschwundene Stadtzelle (geräumt) meldet nichts
  assert.deepEqual(frame([]), []);
  assert.equal(w.prev.size, 0);
});

test('Zerstörung 3D: scanDamage liest Stadtzellen und Militärgebäude des Spiels', () => {
  const g = new Game({ seed: 7 });
  const w = new DamageWatch();
  assert.deepEqual(scanDamage(g, w), []);
  const c = g.city[0];
  const [i, e] = [...c.ents.entries()].find(([j]) => c.level[j] && !c.part?.[j]);
  e.hp = e.def.hp * (1 - ST[1] - 0.01);
  const ev = scanDamage(g, w);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].kind, 'city');
  assert.deepEqual([ev[0].from, ev[0].to], [0, 2]);
  assert.ok(Math.abs(ev[0].x - (c.x0 + (i % c.cols) * c.cell + c.cell / 2)) < 1e-6, 'Lage der Zelle');
  assert.equal(ev[0].w, c.cell);
  e.hp -= 1; // Treffer in derselben Stufe
  assert.deepEqual(scanDamage(g, w), []);
  const b = g.buildings.find((x) => x.built && x.alive);
  b.hp = b.maxHp * 0.2;
  const ev2 = scanDamage(g, w);
  assert.deepEqual(ev2.map((x) => [x.kind, x.from, x.to]), [['mil', 0, 3]]);
  assert.equal(ev2[0].ref, b);
});

test('Zerstörung 3D: Stufe je Instanz im selben Satz, keine zusätzlichen Draw-Calls, Löcher schalten Innenseiten und Schattenkarte', () => {
  const t3 = new Town3D();
  const house = (x, dmg) => [{ kind: 'town', ck: 'res', level: 2, variant: 1, x, y: 100, color: '#3a6fb3' }, dmg];
  const run = (list) => {
    t3.begin(FRAME, 1);
    for (const [b, d] of list) t3.add(b, 0, d);
    t3.end();
    return t3.stats();
  };
  const heil = run([house(0, 0), house(100, 0), house(200, 0)]);
  assert.equal(t3.material.side, THREE.FrontSide, 'ohne Löcher wie bisher einseitig');
  const kaputt = run([house(0, 0), house(100, 0.3), house(200, 0.8)]);
  assert.equal(kaputt.calls, heil.calls, 'gleich viele Draw-Calls');
  assert.equal(kaputt.shadowCalls, heil.shadowCalls);
  assert.equal(kaputt.tris, heil.tris);
  const sets = [...t3.sets.values()].filter((s) => s.n);
  assert.equal(sets.length, 1);
  const s = sets[0];
  assert.deepEqual([...s.dmg.array.subarray(0, 3)], [0, stageValue(1), stageValue(3)].map(Math.fround));
  assert.equal(s.mesh.geometry.getAttribute('aDmg'), s.dmg);
  assert.equal(t3.material.side, THREE.DoubleSide, 'Löcher: Innenseiten sichtbar');
  // Hülle teilt Ecken und Index der zwischengespeicherten Geometrie
  const base = s.mesh.geometry.userData.base;
  assert.equal(s.mesh.geometry.index, base.index);
  assert.equal(s.mesh.geometry.getAttribute('position'), base.getAttribute('position'));
  assert.equal(s.mesh.customDepthMaterial, t3.depthMat, 'Schattenkarte mit Löchern');
  run([house(0, 0.3)]);
  assert.equal(t3.material.side, THREE.FrontSide, 'nur Einschüsse: einseitig');
  // Satz wächst über CAP0 hinaus: Werte bleiben erhalten
  run(Array.from({ length: 40 }, (_, k) => house(k * 60, k % 2 ? 0.6 : 0)));
  const big = [...t3.sets.values()].find((x) => x.n === 40);
  assert.equal(big.dmg.array[1], Math.fround(stageValue(2)));
  assert.equal(big.dmg.array[2], 0);
  assert.equal(big.mesh.geometry.getAttribute('aDmg'), big.dmg);
  // Militärgebäude: heil und beschädigt teilen den Satz
  const mb = (hp) => ({ kind: 'mil', x: 0, y: 0, color: '#c8423a', b: { type: 'aa', cx: 1, cy: 1, w: 1, h: 1, built: true, hp, maxHp: 100 } });
  t3.begin(FRAME, 1);
  t3.add(mb(100), 0, 0);
  t3.add(mb(30), 0, 0.7);
  t3.end();
  assert.equal(t3.stats('mil').calls, 1);
  t3.dispose();
});

test('Zerstörung 3D: Tiefen-Shader verwirft Löcher, Material hat aDmg = 0 als Vorgabe', () => {
  const sh = damageDepthShader({ vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: THREE.ShaderLib.depth.fragmentShader });
  assert.match(sh.vertexShader, /attribute float aDmg;/);
  assert.match(sh.vertexShader, /vDmgO = vec4\(position, aDmg\);/);
  assert.match(sh.fragmentShader, /dmgCut\(vDmgO\.xyz, vDmgN, vDmgO\.w, vDmgS\) > 0\.5\) discard;/);
  const dm = makeDamageDepthMaterial();
  assert.ok(dm.isMeshDepthMaterial && typeof dm.onBeforeCompile === 'function');
  const km = makeKitMaterial();
  assert.deepEqual(km.defaultAttributeValues.aDmg, [0]);
  assert.match(km.vertexShader, /attribute float aDmg;/);
  assert.match(km.fragmentShader, /if \(dV >= dT\) \{/); // Wandloch: discard, Dachloch: dunkles Inneres
  assert.match(km.fragmentShader, /gl_FrontFacing/);
  km.dispose();
});

test('Zerstörung 3D: statische Gebäude laden nur beim Stufenwechsel neu, renderer.damageEvents meldet ihn', () => {
  ensureDom();
  const g = new Game({ seed: 7, weather: 'summer' });
  const cam = new Camera(1280, 800);
  cam.zoom = 1;
  const r = new Renderer3D(makeCanvas(1280, 800), g, cam, 0, makeGl(), { shadows: 'off' });
  r.revealAll = true;
  r.deco = r.buildDeco();
  r.syncRelief();
  renderObjectsFrame(r, 1000);
  assert.deepEqual(r.damageEvents, []);
  const { x0, y0, x1, y1 } = r._sc.rect;
  const hs = g.houses.find((h) => h.x > x0 + 400 && h.x < x1 - 400 && h.y > y0 + 400 && h.y < y1 - 400);
  assert.ok(hs, 'Haus der Kartenstadt im Ausschnitt erwartet');
  const town0 = r._sc.rebuilds.town;
  const snap = snapshotStaticVersions(r);
  hs.hp = hs.maxHp * (1 - ST[0] / 2); // Treffer ohne Stufenwechsel
  renderObjectsFrame(r, 1016);
  assert.equal(staticUploadsSince(r, snap), 0, 'Treffer ohne Stufenwechsel: nichts hochladen');
  assert.equal(r._sc.rebuilds.town, town0);
  assert.deepEqual(r.damageEvents, []);
  hs.hp = hs.maxHp * (1 - ST[1]); // Stufe 2
  renderObjectsFrame(r, 1032);
  assert.equal(r._sc.rebuilds.town, town0 + 1, 'Stufenwechsel: Gebäude neu');
  assert.deepEqual(r.damageEvents.map((e) => [e.kind, e.from, e.to]), [['house', 0, 2]]);
  assert.equal(r.damageEvents[0].ref, hs);
  const set = [...r.towns3d.sets.values()].find((s) => s.fam.name === 'maptown' && [...s.dmg.array.subarray(0, s.n)].some((v) => v > 0));
  assert.ok(set, 'Instanz des Hauses trägt die Stufe');
  assert.equal(r.towns3d.material.side, THREE.DoubleSide);
  renderObjectsFrame(r, 1048);
  assert.deepEqual(r.damageEvents, [], 'Ereignis nur in einem Bild');
  r.dispose();
});

test('Zerstörung 3D: Gebäudekörper haben einen Innenboden (aInfo.z = 5) auf Schutthöhe, kleine Quader nicht', async () => {
  const { Kit3D } = await import('../js/render3d/kit3d.js');
  const inner = (fn) => {
    const k = new Kit3D();
    fn(k);
    const g = k.geometry();
    const info = g.getAttribute('aInfo');
    const pos = g.getAttribute('position');
    const zs = [];
    for (let i = 0; i < info.count; i++) if (info.getZ(i) === 5) zs.push(pos.getZ(i));
    return zs;
  };
  const body = inner((k) => k.box(-10, 10, -6, 6, 0, 12, '#f1e7d3'));
  assert.ok(body.length >= 3 && body.every((z) => z === BALANCE.ruin3d.floor), 'Innenboden auf floor');
  assert.equal(inner((k) => k.box(-10, 10, -6, 6, 0, 4, '#f1e7d3')).length, 0, 'Hecke, Sockel: ohne');
  assert.equal(inner((k) => k.box(-10, 10, -6, 6, 10, 20, '#f1e7d3')).length, 0, 'nicht am Boden: ohne');
  assert.equal(inner((k) => k.box(-10, 10, -6, 6, 0, 12, '#f1e7d3', '#f1e7d3', { floor: false })).length, 0);
  assert.ok(BALANCE.ruin3d.floor < BALANCE.ruin3d.minH, 'Wandlöcher erst über dem Innenboden');
});
