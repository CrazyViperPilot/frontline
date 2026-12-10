// Glanz der Gebäude (Paket „Glanz – Gebäude“, render3d/kit3d.js, Vertrag docs/architektur/render3d.md „Glanz“): Glanzklasse je Fläche
// im Eckattribut aGloss (Fenster Glas, Blech glänzt, Ziegel, Putz, Beton fast matt, Boden und Teamfarbe matt), jede Gebäudegeometrie
// hat aGloss, das Material teilt die Glanz-Uniforms, Werte in BALANCE.build3d.gloss.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { Kit3D, makeKitMaterial, kitGloss, MAT_GLOSS, KIT_MATS } from '../js/render3d/kit3d.js';
import { GLOSS_CLASSES, GLOSS_UNIFORMS, glossIndex } from '../js/render3d/shade3d.js';
import { milGeometry, MIL3D_TYPES } from '../js/render3d/mil3d.js';
import { airbaseGeometry, airbaseGlass } from '../js/render3d/airbase3d.js';
import { worksGeometry } from '../js/render3d/works3d.js';
import { WORKS_KINDS } from '../js/render/cityspec.js';
import { hallGeometry } from '../js/render3d/gov3d.js';

/** Glanzklassen (Namen) einer Geometrie. */
function classesOf(g) {
  const a = g.getAttribute('aGloss');
  assert.ok(a, 'aGloss fehlt');
  assert.equal(a.count, g.getAttribute('position').count, 'aGloss: Eckenzahl');
  const out = new Set();
  for (const v of a.array) {
    assert.ok(Number.isInteger(v) && v >= 0 && v < GLOSS_CLASSES.length, `aGloss ${v}`);
    out.add(GLOSS_CLASSES[v]);
  }
  return out;
}

test('Glanz – Gebäude: Werte in BALANCE.build3d.gloss, Klassen der Fotos gibt es in gloss3d', () => {
  const G = BALANCE.build3d.gloss;
  for (const k of ['roof', 'wall', 'litNight']) assert.ok(G[k] >= 0 && G[k] <= 1, k);
  assert.ok(G.window >= 1 && G.window <= 6, 'window');
  for (const [m, c] of Object.entries(MAT_GLOSS)) {
    assert.ok(KIT_MATS.includes(m), m);
    assert.ok(GLOSS_CLASSES.includes(c), c);
  }
  // Ziegel, Putz, Beton bleiben fast matt; Blech und Glas glänzen
  const C = BALANCE.gloss3d.classes;
  assert.ok(C.brick.gloss <= 0.15 && C.plaster.gloss <= 0.15);
  assert.ok(C.sheet.gloss >= 0.4 && C.glass.gloss >= 0.8);
});

test('Glanz – Gebäude: Klasse je Fläche (Fenster Glas, Blech, Ziegel, Putz; Boden, Glut, Teamfarbe matt; Angabe geht vor)', () => {
  assert.equal(kitGloss({ mat: 'metal' }, 1, 99), 'sheet');
  assert.equal(kitGloss({ mat: 'tile' }, 1, 99), 'brick');
  assert.equal(kitGloss({ mat: 'concrete' }, 1, 99), 'plaster');
  assert.equal(kitGloss({ mat: 'wood' }, 1, 99), 'matte');
  assert.equal(kitGloss({ mat: null }, 1, 99), 'matte');
  assert.equal(kitGloss({ mat: null }, 0, 0.5), 'glass', 'Fenster');
  assert.equal(kitGloss({ mat: 'metal' }, 2, 99), 'matte', 'Bodenfläche');
  assert.equal(kitGloss({ mat: null }, 4, 0.5), 'matte', 'Glut');
  assert.equal(kitGloss({ mat: 'metal' }, 1, 97), 'matte', 'Teamfarbe');
  assert.equal(kitGloss({ mat: null, gloss: 'glass' }, 0, 99), 'glass');

  const k = new Kit3D();
  k.box(0, 10, 0, 10, 0, 8, '#8d9296', '#8d9296', { mat: 'metal' });
  k.wins('s', 10, 0, 10, 3, [[2, 5]], 1.6, { lit: 0.001 }); // nie beleuchtet: Leuchtwert bis 1000, trotzdem Glas
  k.flat(-5, 15, -5, 15, '#7a7f74');
  k.lamp(12, 12);
  k.team = true;
  k.wallBand(0, 10, 0, 10, 6, 7, '#888888');
  const cls = classesOf(k.geometry());
  assert.deepEqual([...cls].sort(), ['glass', 'matte', 'sheet']);
});

test('Glanz – Gebäude: jede Gebäudegeometrie trägt aGloss (Werke, Militär auch beschädigt, Fliegerhorst, Regierung)', () => {
  const seen = new Set();
  const add = (g) => g && classesOf(g).forEach((c) => seen.add(c));
  for (const kind of WORKS_KINDS) for (let lv = 1; lv <= 3; lv++) add(worksGeometry(kind, lv));
  let mil = 0;
  for (const type of MIL3D_TYPES) {
    if (milGeometry(type, '', 0)) mil++;
    add(milGeometry(type, '', 0));
    add(milGeometry(type, '', 1));
  }
  assert.ok(mil >= 5, `nur ${mil} Militärgebäude geprüft`);
  for (const kind of ['stand', 'atc', 'ktank', 'mdepot']) for (let lv = 1; lv <= 3; lv++) {
    add(airbaseGeometry(kind, lv));
    add(airbaseGlass(kind, lv));
  }
  add(hallGeometry());
  for (const c of ['matte', 'glass', 'sheet', 'brick', 'plaster']) assert.ok(seen.has(c), `${c} kommt nicht vor`);
});

test('Glanz – Gebäude: Material teilt die Glanz-Uniforms, Shader liest aGloss und nutzt shadeSpec/shadeKd/glossOut', () => {
  const m = makeKitMaterial();
  for (const [k, u] of Object.entries(GLOSS_UNIFORMS)) assert.equal(m.uniforms[k], u, k);
  assert.match(m.vertexShader, /attribute float aGloss/);
  assert.match(m.vertexShader, /vGloss = glossOf\(aGloss\)/);
  assert.match(m.vertexShader, new RegExp(`aGloss - ${glossIndex('glass')}\\.0`));
  for (const s of ['shadeSpec(alb', 'shadeKd(n, eye, gm)', 'glossOut(c, spec)', 'if (gm.x > 0.0)']) assert.ok(m.fragmentShader.includes(s), s);
  const t = makeKitMaterial({ opacity: 0.5 });
  assert.ok(t.fragmentShader.includes('vec4(min(c + spec, 1.0), uOpacity)'), 'durchsichtig: Glanz bei 1 begrenzt');
});
