// Weiche Schatten (Paket „Weiche Schatten“, js/render3d/sun3d.js, BALANCE.shadows3d.soft):
// Zentrales Ersetzen von THREE.ShaderChunk.shadowmap_pars_fragment (Fänger und Baukasten nutzen denselben Baustein),
// Werte in BALANCE.shadows3d.soft, flimmerfreie feste Vogel-Poisson-Proben, Stufe high PCSS / mid Poisson / off unverändert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../js/vendor/three/three.module.min.js';
import { BALANCE } from '../js/data/balance.js';
import { Sun3D, SOFT_SHADOW_MARKER, patchShadowChunk, vogelDisk } from '../js/render3d/sun3d.js';
import { makeGl } from '../tools/node3d.mjs';

test('Weiche Schatten: THREE.ShaderChunk.shadowmap_pars_fragment ist ersetzt (Kennzeichen, mid Poisson, high PCSS, kein Bildpixel-Rauschen)', () => {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  assert.ok(chunk.includes(SOFT_SHADOW_MARKER), 'Kennzeichen im Chunk vorhanden');
  // Idempotent: erneuter Aufruf verdoppelt das Kennzeichen nicht
  const again = patchShadowChunk();
  assert.equal(again, chunk);
  assert.equal(chunk.split(SOFT_SHADOW_MARKER).length - 1, 1);

  const soft = BALANCE.shadows3d.soft;
  // Stufe mid (SHADOWMAP_TYPE_PCF): feste Vogel-Poisson-Proben ohne gl_FragCoord-Rauschen
  const pcfMatch = chunk.match(/#if defined\( SHADOWMAP_TYPE_PCF \)\s*\n\s*float getShadow\([\s\S]*?#elif defined\( SHADOWMAP_TYPE_VSM \)/);
  assert.ok(pcfMatch, 'PCF-Zweig (mid) vorhanden');
  assert.ok(!pcfMatch[0].includes('gl_FragCoord'), 'mid ohne Bildpixel-Rauschen');
  assert.equal((pcfMatch[0].match(/texture\( shadowMap,/g) ?? []).length, soft.filterSamples.mid, 'mid Probenanzahl aus BALANCE');

  // Stufe high (#else / SHADOWMAP_TYPE_BASIC): PCSS mit Blockersuche und Poisson-Filter ohne gl_FragCoord-Rauschen
  const pcssMatch = chunk.match(/#else\s*\n\s*float getShadow\([\s\S]*?#endif\s*\n\t#if NUM_SUN_LIGHT_SHADOWS/);
  assert.ok(pcssMatch, 'PCSS-Zweig (high) vorhanden');
  assert.ok(!pcssMatch[0].includes('gl_FragCoord'), 'high ohne Bildpixel-Rauschen');
  assert.ok(pcssMatch[0].includes('avgBlocker') && pcssMatch[0].includes('penumbra'), 'PCSS rechnet Blockersuche und Halbschatten');
  // 1 Mittelpunkt + blockerSamples Blockersuche + filterSamples.high Filterproben
  const taps = (pcssMatch[0].match(/texture2D\( shadowMap,/g) ?? []).length;
  assert.equal(taps, 1 + soft.blockerSamples + soft.filterSamples.high, 'high Probenanzahl aus BALANCE');

  // Fänger (ShadowMaterial) und Baukasten (kit3d.js) binden denselben Baustein ein
  assert.ok(THREE.ShaderLib.shadow.fragmentShader.includes('#include <shadowmap_pars_fragment>'));
  const kitSrc = readFileSync(new URL('../js/render3d/kit3d.js', import.meta.url), 'utf8');
  assert.ok(kitSrc.includes('#include <shadowmap_pars_fragment>'));
});

test('Weiche Schatten: Werte in BALANCE.shadows3d.soft vorhanden und sinnvoll', () => {
  const s = BALANCE.shadows3d.soft;
  assert.ok(s && typeof s === 'object');
  assert.ok(s.sunSize > 0 && Number.isFinite(s.sunSize));
  assert.ok(Number.isInteger(s.blockerSamples) && s.blockerSamples >= 4);
  assert.ok(Number.isInteger(s.filterSamples.mid) && s.filterSamples.mid >= 4);
  assert.ok(Number.isInteger(s.filterSamples.high) && s.filterSamples.high >= 8);
  assert.ok(s.minPenumbra > 0 && s.maxPenumbra > s.minPenumbra);

  const pts = vogelDisk(s.filterSamples.high);
  assert.equal(pts.length, s.filterSamples.high);
  for (const [x, y] of pts) assert.ok(x * x + y * y <= 1.000001, 'Punkt im Einheitskreis');
});

test('Weiche Schatten: Stufe off unverändert, mid nutzt PCFShadowMap, high nutzt BasicShadowMap (PCSS)', () => {
  const gl = makeGl();
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const geo = new THREE.PlaneGeometry(10, 10);
  const sun = new Sun3D(gl, scene, root, geo);

  // Ausgangszustand: Stufe off
  assert.equal(sun.level, 'off');
  assert.equal(sun.on, false);
  assert.equal(gl.shadowMap.enabled, false);
  assert.equal(sun.light.castShadow, false);
  assert.equal(sun.catcher.visible, false);

  // Stufe mid: feste Poisson-Filterung über PCFShadowMap
  sun.setLevel('mid');
  assert.equal(sun.on, true);
  assert.equal(gl.shadowMap.enabled, true);
  assert.equal(gl.shadowMap.type, THREE.PCFShadowMap);
  assert.equal(sun.light.shadow.mapSize.x, BALANCE.shadows3d.levels.mid.size);
  assert.equal(sun.light.shadow.radius, BALANCE.shadows3d.levels.mid.radius);

  // Stufe high: PCSS über BasicShadowMap (rohe Tiefenkarte)
  sun.setLevel('high');
  assert.equal(sun.on, true);
  assert.equal(gl.shadowMap.type, THREE.BasicShadowMap);
  assert.equal(sun.light.shadow.mapSize.x, BALANCE.shadows3d.levels.high.size);

  // Zurück auf off: alles aus wie vorher
  sun.setLevel('off');
  assert.equal(sun.on, false);
  assert.equal(gl.shadowMap.enabled, false);
  assert.equal(sun.light.castShadow, false);
  assert.equal(sun.catcher.visible, false);

  sun.dispose();
  geo.dispose();
});
