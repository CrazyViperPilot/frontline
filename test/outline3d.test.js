// Objektlicht (Paket „Objektlicht“): gemeinsames Licht der Objekte (render3d/shade3d.js) und Umrisslinien (render3d/outline3d.js).
// Prüft die Lichtformel in JS nachgerechnet (Helligkeit wie vorher: Oberseite in der Sonne ≈ 1, Seite im Eigenschatten ≈ 0,5, Unterseite
// dunkler), dass alle Objekt-Shader den Baustein nutzen statt der alten Formel, und die Schalter der Detailstufen. Läuft in Node ohne DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SHADE, SHADE_GLSL } from '../js/render3d/shade3d.js';
import { Outline3D, OUTLINE } from '../js/render3d/outline3d.js';
import { BALANCE } from '../js/data/balance.js';

/** Helligkeit wie shadeK (ohne Farbton, ohne Kantenlicht). */
const k = (n, L) => {
  const d = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
  return SHADE.ambLow + (SHADE.ambHigh - SHADE.ambLow) * (0.5 + 0.5 * n[2]) + SHADE.sun * d;
};

test('Licht: Oberseite in der Sonne ≈ 1, Seite im Schatten ≈ 0,5, Unterseite am dunkelsten', () => {
  const L = [0.5, -0.3, 0.81]; // Sonne schräg von oben
  const l = Math.hypot(...L);
  const sun = L.map((v) => v / l);
  const top = k([0, 0, 1], sun);
  const sideShade = k([-0.53, 0.85, 0], sun);
  const bottom = k([0, 0, -1], sun);
  assert.ok(top > 0.95 && top < 1.15, `Oberseite ${top.toFixed(2)}`);
  assert.ok(sideShade > 0.4 && sideShade < 0.6, `Seite im Schatten ${sideShade.toFixed(2)}`);
  assert.ok(bottom < sideShade, 'Unterseite dunkler als Seite');
  assert.match(SHADE_GLSL, /vec3 shade\(vec3 c, vec3 n, vec3 L\)/);
});

test('Licht: alle Objekt-Shader nutzen shade3d.js, keine alte Formel 0,56 + 0,44 mehr', () => {
  const dir = new URL('../js/render3d/', import.meta.url);
  const old = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.js')) continue;
    if (/0\.56 \+ 0\.44 \*/.test(readFileSync(new URL(f, dir), 'utf8'))) old.push(f);
  }
  assert.deepEqual(old, [], 'alte Lichtformel: Baustein SHADE_GLSL aus shade3d.js verwenden');
  for (const f of ['units3d.js', 'wrecks3d.js', 'props3d.js', 'nature3d.js', 'trees3d.js', 'kit3d.js']) {
    assert.match(readFileSync(new URL(f, dir), 'utf8'), /\$\{SHADE_GLSL\}/, `${f} bindet SHADE_GLSL nicht ein`);
  }
});

test('Umriss: an bei Detail Hoch und Mittel, aus bei Niedrig; Linie beginnt vor ihrer vollen Stärke', () => {
  const L = BALANCE.detail3d.levels;
  assert.equal(L.high.outline, true);
  assert.equal(L.mid.outline, true);
  assert.equal(L.low.outline, false);
  assert.ok(OUTLINE.lo > 0 && OUTLINE.lo < OUTLINE.hi);
  assert.ok(OUTLINE.alpha > 0 && OUTLINE.alpha <= 0.35, 'dezente Kontaktsäume statt Comic-Konturen');
  const o = new Outline3D();
  assert.ok(o.mat.transparent && !o.mat.depthTest && !o.mat.depthWrite, 'Linien liegen über dem Bild, ohne Tiefe zu ändern');
  o.dispose();
});
