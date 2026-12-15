import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit3D } from '../js/render3d/kit3d.js';
import { glossIndex } from '../js/render3d/shade3d.js';
import { trisOf } from './geohelp.js';

test('Grundstücksrasen ist eine durchgehende, schneefähige Bodenfläche', () => {
  const kit = new Kit3D();
  kit.flat(-25, 25, -25, 25, null, 0.02, { lawn: true });
  const geo = kit.geometry();
  const info = geo.getAttribute('aInfo');
  const green = geo.getAttribute('color');
  assert.equal(trisOf(geo), 2);
  for (let i = 0; i < info.count; i++) {
    assert.equal(info.getX(i), 0);
    assert.equal(info.getZ(i), 2);
  }
  assert.ok(new Set(Array.from({ length: green.count }, (_, i) => green.getY(i))).size > 1, 'Rasen hat einen Farbverlauf');
});

test('Gartenbaum trägt Winterlaub an den Kronen und hat eine günstigere Fernform', () => {
  const leaves = glossIndex('leaves');
  const build = (coarse) => {
    const kit = new Kit3D({ coarse });
    kit.tree(20, -18, 1, 2);
    const geo = kit.geometry();
    const gloss = geo.getAttribute('aGloss');
    const info = geo.getAttribute('aInfo');
    let crownVertices = 0;
    for (let i = 0; i < gloss.count; i++) {
      if (gloss.getX(i) === leaves) {
        assert.equal(info.getZ(i), 1, 'Die Kronenoberseite darf Schnee tragen');
        crownVertices++;
      }
    }
    assert.ok(crownVertices > 0 && crownVertices < gloss.count, 'Stamm und Krone haben eigene Werkstoffe');
    return geo;
  };
  const near = build(false);
  const far = build(true);
  assert.ok(trisOf(far) < trisOf(near));
  assert.equal(far.boundingBox.max.z, near.boundingBox.max.z, 'Die Fernform wahrt die Höhe der Baumkrone');
});
