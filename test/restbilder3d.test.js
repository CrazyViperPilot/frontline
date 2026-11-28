// Paket „Restliche Billboards“ (Ansicht 3D): prüft alle neu als Körper bzw. Teilchen gebauten Elemente auf gültige Geometrie
// (keine NaN, Umriss, Eckenzahl, Teamfarbe) und Instanzierung: Ausstellungsstücke (showUnit → Units3D), Fahne besetzter Häuser
// mit zwei Knicken (houseFlagGeometry → Town3D), Rotoren und Nachbrenner (rotorGeometry, tailRotorGeometry, flameGeometry → Units3D),
// Kühlturm-Dampf und Rauch beschädigter Stadtgebäude (steam3d, citySmoke3d → Fx3D). Läuft in Node ohne DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bigPlan, showUnit } from '../js/render/bigbuild.js';
import { FORT_DIM } from '../js/render/stronghold.js';
import { FLAME } from '../js/render/unitpaint.js';
import { U2_GLOW } from '../js/render/units/u2.js';
import { worksSteam } from '../js/render/works.js';
import { houseFlagGeometry, houseFlagPole, fortGeometry } from '../js/render3d/mil3d.js';
import { Town3D } from '../js/render3d/town3d.js';
import { Units3D, rotorGeometry, tailRotorGeometry, flameGeometry, teamSlotOf } from '../js/render3d/units3d.js';
import { Fx3D, steam3d, citySmoke3d } from '../js/render3d/fx3d.js';
import { makeIsoCamera, makeWorldRoot, syncIsoCamera } from '../js/render3d/camera3d.js';
import { Camera } from '../js/render/camera.js';

function checkKitGeo(name, g) {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const col = g.getAttribute('color');
  const info = g.getAttribute('aInfo');
  assert.ok(pos && pos.count > 0 && pos.count % 3 === 0, `${name}: keine Dreiecke`);
  for (const attr of [pos, nor, col, info]) {
    assert.ok(attr && attr.count === pos.count, `${name}: Attribut fehlt oder falsche Länge`);
    for (const v of attr.array) assert.ok(Number.isFinite(v), `${name}: NaN/Inf`);
  }
  for (let i = 0; i < nor.count; i++) {
    const l = Math.hypot(nor.getX(i), nor.getY(i), nor.getZ(i));
    assert.ok(Math.abs(l - 1) < 1e-3, `${name}: Normale Länge ${l}`);
  }
  g.computeBoundingBox();
  return { tris: pos.count / 3, box: g.boundingBox };
}

function checkFxGeo(name, g) {
  const pos = g.getAttribute('position');
  const col = g.getAttribute('color');
  const alp = g.getAttribute('aAlpha');
  assert.ok(pos && pos.count > 0 && pos.count % 3 === 0, `${name}: keine Dreiecke`);
  for (const attr of [pos, col, alp]) {
    assert.ok(attr && attr.count === pos.count, `${name}: Attribut fehlt oder falsche Länge`);
    for (const v of attr.array) assert.ok(Number.isFinite(v), `${name}: NaN/Inf`);
  }
  for (const a of alp.array) assert.ok(a > 0 && a <= 1, `${name}: Alpha außerhalb (0, 1]: ${a}`);
  g.computeBoundingBox();
  return { tris: pos.count / 3, box: g.boundingBox };
}

test('Ausstellungsstücke der Großbauten: alle Einheitenmodelle aus bigPlan über Units3D (Slot SHOWROOM)', () => {
  const units = new Units3D();
  units.begin([0.5, -0.5, 0.7]);
  let n = 0;
  for (const kind of ['barracks', 'factory', 'warehouse']) {
    const plan = bigPlan(kind, 3, 500, 500, 320);
    for (const p of plan.bodies) {
      if (p.t !== 'unit') continue;
      const u = showUnit(p);
      assert.equal(teamSlotOf(u.team), 5, `${kind}/${p.unit}: falscher Team-Slot`);
      const res = units.show(u, 10, 0, null, 0, true);
      assert.ok(res, `${kind}/${p.unit}: Units3D.show() muss wahr liefern`);
      n++;
    }
  }
  units.end();
  assert.ok(n >= 15, `erwartet ≥ 15 Ausstellungsstücke, bekam ${n}`);
  assert.equal(units.count, n);
  const st = units.stats();
  assert.ok(st.calls > 0 && st.tris > 0);
  units.dispose();
});

test('Fahne besetzter Häuser: Geometrie mit zwei Knicken, Umriss, Teamfarbe und Instancing in Town3D', () => {
  for (const [type, H] of Object.entries(FORT_DIM.POLE)) {
    const g = houseFlagGeometry(H);
    const { tris, box } = checkKitGeo(`flag-${type}`, g);
    assert.ok(tris >= 24 && tris <= 200, `flag-${type}: Dreiecke ${tris} außerhalb [24, 200]`);
    assert.ok(box.min.x <= -12.5 && box.max.x >= 0.5, `flag-${type}: Tuchlänge x [${box.min.x}, ${box.max.x}]`);
    assert.ok(box.min.y < -1 && box.max.y > 1, `flag-${type}: zwei Knicke in y [${box.min.y}, ${box.max.y}]`);
    assert.ok(box.min.z >= -0.1 && box.max.z >= H + 2 && box.max.z <= H + 4, `flag-${type}: Höhe z [${box.min.z}, ${box.max.z}]`);
    const info = g.getAttribute('aInfo');
    let teamVerts = 0;
    for (let i = 0; i < info.count; i++) if (Math.abs(info.getY(i) - 97) < 0.5) teamVerts++;
    assert.equal(teamVerts, 36, `flag-${type}: 3 Segmente × 2 Seiten × 2 Dreiecke × 3 Ecken = 36 Team-Ecken`);
  }
  // Mastlage und Altbau-Hof-Ausbauten
  const pole = houseFlagPole({ x: 200, y: 300, pw: 88, ph: 72, type: 'house' });
  assert.equal(pole.x, 200 - 44 - 4);
  assert.equal(pole.y, 300 + 36 + 4);
  assert.equal(pole.poleH, 40);
  const fg = fortGeometry(88, 72, 7);
  checkKitGeo('fort-altbau', fg);

  // Town3D: alle 5 Fahnen derselben Höhe in 1 Draw-Call
  const town = new Town3D();
  town.begin({ light: [0.5, -0.5, 0.7], snow: 0, night: 0, shade: 0.3 });
  for (let i = 0; i < 5; i++) {
    assert.equal(town.add({ kind: 'flag', x: 100 + i * 50, y: 200, poleH: 40, yaw: 0.1 * i, color: '#3a6fb3' }, 10), true);
  }
  town.end();
  assert.equal(town.sets.size, 1, 'alle Fahnen gleicher Höhe teilen sich 1 InstancedMesh');
  assert.equal(town.sets.values().next().value.n, 5);
  town.dispose();
});

test('Rotoren und Nachbrenner: gültige Geometrie (keine NaN, Umriss, Eckenzahl) und Instancing in Units3D', () => {
  for (const n of [2, 3, 4, 5]) {
    const g = rotorGeometry(n);
    const { tris, box } = checkFxGeo(`rotor-${n}`, g);
    assert.equal(tris, 18 + n * 2, `rotor-${n}: erwartete Dreiecke`);
    assert.ok(box.min.x >= -1.1 && box.max.x <= 1.1 && box.min.y >= -1.1 && box.max.y <= 1.1, `rotor-${n}: Einheitsradius`);
  }
  {
    const g = tailRotorGeometry();
    const { tris, box } = checkFxGeo('tail-rotor', g);
    assert.equal(tris, 14 + 8, 'tail-rotor: erwartete Dreiecke');
    assert.ok(box.min.x >= -1.1 && box.max.x <= 1.1 && box.min.z >= -1.1 && box.max.z <= 1.1, 'tail-rotor: Einheitsradius xz');
  }
  for (const [name, spec] of [['afterburner', FLAME], ['u2-glow', U2_GLOW]]) {
    const g = flameGeometry(spec);
    const { tris, box } = checkFxGeo(name, g);
    assert.equal(tris, spec.length * 2, `${name}: 2 gekreuzte Dreiecke je Lage`);
    assert.ok(box.min.x < 0 && box.max.x <= 1e-6, `${name}: zeigt nach −x`);
  }

  // Units3D: Hubschrauber und fliegende Jets erzeugen fxSets bei fxOn = true, 0 bei fxOn = false
  const units = new Units3D();
  const sample = [
    { id: 1, type: 'littlebird', team: 0, x: 100, y: 100, angle: 0.4 },
    { id: 2, type: 'gunship', team: 1, x: 140, y: 100, angle: 1.2 },
    { id: 3, type: 'transporter', team: 0, x: 180, y: 100, angle: 2.0 },
    { id: 4, type: 'fpv', team: 0, x: 220, y: 100, angle: 0.0 },
    { id: 5, type: 'f16', team: 0, x: 260, y: 100, angle: 0.5, jet: { phase: 'fly', alt: 1 } },
    { id: 6, type: 'f22', team: 1, x: 300, y: 100, angle: -0.5, jet: { phase: 'roll', alt: 0 } },
    { id: 7, type: 'u2', team: 0, x: 340, y: 100, angle: 0.2, jet: { phase: 'fly', alt: 1 } },
    { id: 8, type: 'a10', team: 1, x: 380, y: 100, angle: 0.8, jet: { phase: 'fly', alt: 1 } },
  ];
  units.begin([0.5, -0.5, 0.7]);
  for (const u of sample) assert.ok(units.show(u, 0, 40, null, 1234, true));
  units.end();
  let fxInst = 0;
  for (const s of units.fxSets.values()) fxInst += s.n;
  // littlebird(1+1) + gunship(1+1) + transporter(2) + fpv(4) + f16(1) + f22(2) + u2(1) + a10(2) = 16
  assert.equal(fxInst, 16, `erwartet 16 Rotor-/Nachbrenner-Instanzen, bekam ${fxInst}`);

  units.begin([0.5, -0.5, 0.7]);
  for (const u of sample) assert.ok(units.show(u, 0, 40, null, 1234, false));
  units.end();
  let fxOff = 0;
  for (const s of units.fxSets.values()) fxOff += s.n;
  assert.equal(fxOff, 0, 'fxOn = false darf keine Rotor-/Nachbrenner-Instanzen schreiben');
  units.dispose();
});

test('Dampf der Kühltürme und Rauch beschädigter Stadtgebäude als Teilchen in Fx3D', () => {
  const cam = new Camera(1000, 1000);
  cam.iso = true;
  cam.three = true;
  cam.viewW = 800;
  cam.viewH = 600;
  cam.x = 500;
  cam.y = 500;
  cam.zoom = 1;
  const cam3 = makeIsoCamera();
  const root = makeWorldRoot();
  syncIsoCamera(cam3, cam);
  root.updateMatrixWorld();

  const fx = new Fx3D();
  fx.begin(cam3, root, 1, 1, [0.5, -0.5, 0.7]);
  for (const [u, v, h, s] of worksSteam('power', 3)) {
    steam3d(fx, { x: 500 + u, y: 500 + v, h: 10 + h, s, seed: 7 }, 12.5);
  }
  citySmoke3d(fx, { x: 520, y: 520, h: 55, damage: 0.7, seed: 13 }, 12.5);
  fx.end();

  assert.ok(fx.count >= 20, `erwartet ≥ 20 Dampf-/Rauch-Teilchen, bekam ${fx.count}`);
  for (const attr of fx.attrs) {
    for (let i = 0; i < fx.count * attr.itemSize; i++) {
      assert.ok(Number.isFinite(attr.array[i]), `Fx3D ${attr.name}[${i}] NaN/Inf`);
    }
  }
  const rect = fx.rect(800, 600, 1);
  assert.ok(rect && rect.w > 10 && rect.h > 10, 'Teilchen-Rechteck im Bild');
  fx.dispose();
});
