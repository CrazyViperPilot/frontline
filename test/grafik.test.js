// Grafik-Einstellungen (Plan docs/archiv/plan-3d.md, Paket „Grafik-Einstellungen“): Geräteklasse, Standardstufen je Gerät, gemerkte Wahl
// und URL-Vorrang (js/ui/menu/prefs.js), Detail-Faktoren der Ansicht 3D (Wetterteilchen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { deviceClass, readDetail, writeDetail, readShadows, readLowRes, readFrameCap, readDof, readShake, DOF_KEY, SHAKE_KEY, DETAIL_KEY, FPS_KEY } from '../js/ui/menu/prefs.js';
import { createLoop } from '../js/core/loop.js';
import { particleCount, MAX_RAIN } from '../js/render3d/weather3d.js';

/** Browser-Umgebung nachstellen: URL-Suche, navigator, grober Zeiger, reduzierte Bewegung, Speicher; danach alles zurück. */
function withEnv({ search = '', nav = {}, coarse = false, reduced = false, store = {} }, fn) {
  const keep = ['location', 'navigator', 'matchMedia', 'localStorage'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const def = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  def('location', { search });
  def('navigator', nav);
  def('matchMedia', (q) => ({ matches: (coarse && q.includes('coarse')) || (reduced && q.includes('prefers-reduced-motion')) }));
  const mem = { ...store };
  def('localStorage', { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) });
  try {
    return fn(mem);
  } finally {
    for (const [k, d] of keep) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete globalThis[k];
    }
  }
}

const strong = { hardwareConcurrency: 8, deviceMemory: 8 };

test('Geräteklasse: schwach nach Kernen oder Speicher, sonst Handy nach grobem Zeiger, sonst Rechner', () => {
  const W = BALANCE.graphics.weak;
  withEnv({ nav: { hardwareConcurrency: W.cores } }, () => assert.equal(deviceClass(), 'weak'));
  withEnv({ nav: { hardwareConcurrency: 8, deviceMemory: W.memoryGB } }, () => assert.equal(deviceClass(), 'weak'));
  withEnv({ nav: strong, coarse: true }, () => assert.equal(deviceClass(), 'phone'));
  withEnv({ nav: strong }, () => assert.equal(deviceClass(), 'desktop'));
  withEnv({ nav: {} }, () => assert.equal(deviceClass(), 'desktop')); // ohne Angaben: nicht schwach
  withEnv({ search: '?device=weak', nav: strong }, () => assert.equal(deviceClass(), 'weak'));
});

test('Standardwerte je Geräteklasse: Schatten, Detail, Bildauflösung', () => {
  for (const [env, cls] of [[{ nav: { hardwareConcurrency: 2 } }, 'weak'], [{ nav: strong, coarse: true }, 'phone'], [{ nav: strong }, 'desktop']]) {
    withEnv(env, () => {
      assert.equal(readShadows(), BALANCE.shadows3d[cls], cls);
      assert.equal(readDetail(), BALANCE.detail3d[cls], cls);
      assert.equal(readLowRes(), cls === 'weak', cls);
    });
  }
  assert.equal(BALANCE.shadows3d.weak, 'off');
  assert.equal(BALANCE.detail3d.weak, 'low');
});

test('Detail: gemerkte Wahl schlägt Gerät, URL schlägt alles, Unsinn fällt auf den Standard', () => {
  withEnv({ nav: { hardwareConcurrency: 2 } }, (mem) => {
    writeDetail('high');
    assert.equal(mem[DETAIL_KEY], 'high');
    assert.equal(readDetail(), 'high');
  });
  withEnv({ search: '?detail=low', nav: strong, store: { [DETAIL_KEY]: 'high' } }, () => assert.equal(readDetail(), 'low'));
  withEnv({ search: '?detail=ultra', nav: strong, store: { [DETAIL_KEY]: 'kaputt' } }, () => assert.equal(readDetail(), 'high'));
});

test('Detailstufen: grob ab höherem Zoom und weniger Teilchen je niedriger', () => {
  const { low, mid, high } = BALANCE.detail3d.levels;
  assert.ok(low.treeLod >= mid.treeLod && mid.treeLod >= high.treeLod);
  assert.ok(low.buildLod >= mid.buildLod && mid.buildLod >= high.buildLod);
  assert.ok(low.particles < mid.particles && mid.particles < high.particles && high.particles === 1);
  assert.ok(low.smoke < mid.smoke && mid.smoke <= high.smoke && high.smoke === 1);
  const tile = [0, 0, 4000, 4000];
  const full = particleCount(0.6, 1280, 800, 1300, tile, 400, MAX_RAIN);
  const few = particleCount(0.6, 1280, 800, 1300, tile, 400, MAX_RAIN, low.particles);
  assert.ok(full > 0 && Math.abs(few - full * low.particles) <= 1, `${few} gegen ${full}`);
});

test('Bildrate: Standard 60 auf allen Geräten, gemerkte Wahl und URL haben Vorrang', () => {
  withEnv({ nav: strong }, () => assert.equal(readFrameCap(), '60'));
  withEnv({ nav: strong, store: { [FPS_KEY]: 'off' } }, () => assert.equal(readFrameCap(), 'off'));
  withEnv({ search: '?fps=30', nav: strong, store: { [FPS_KEY]: 'off' } }, () => assert.equal(readFrameCap(), '30'));
  withEnv({ search: '?fps=999', nav: strong, store: { [FPS_KEY]: 'kaputt' } }, () => assert.equal(readFrameCap(), '60'));
  for (const k of ['phone', 'desktop', 'weak']) assert.ok(BALANCE.frameCap[k] in BALANCE.frameCap.levels, k);
});

test('Tiefenschärfe: Standard an, gemerkte Wahl und ?dof= haben Vorrang', () => {
  withEnv({ nav: strong }, () => assert.equal(readDof(), true));
  withEnv({ nav: strong, store: { [DOF_KEY]: '0' } }, () => assert.equal(readDof(), false));
  withEnv({ search: '?dof=1', nav: strong, store: { [DOF_KEY]: '0' } }, () => assert.equal(readDof(), true));
  withEnv({ search: '?dof=0', nav: strong, store: { [DOF_KEY]: '1' } }, () => assert.equal(readDof(), false));
  withEnv({ search: '?dof=x', nav: strong }, () => assert.equal(readDof(), true));
});

test('Bildschirmwackeln: Standard an, aus bei prefers-reduced-motion, gemerkte Wahl und ?shake= haben Vorrang', () => {
  withEnv({ nav: strong }, () => assert.equal(readShake(), true));
  withEnv({ nav: strong, reduced: true }, () => assert.equal(readShake(), false));
  withEnv({ nav: strong, reduced: true, store: { [SHAKE_KEY]: '1' } }, () => assert.equal(readShake(), true));
  withEnv({ nav: strong, store: { [SHAKE_KEY]: '0' } }, () => assert.equal(readShake(), false));
  withEnv({ search: '?shake=0', nav: strong, store: { [SHAKE_KEY]: '1' } }, () => assert.equal(readShake(), false));
  withEnv({ search: '?shake=1', nav: strong, reduced: true, store: { [SHAKE_KEY]: '0' } }, () => assert.equal(readShake(), true));
  withEnv({ search: '?shake=x', nav: strong, reduced: true }, () => assert.equal(readShake(), false));
});

/** Schleife mit nachgestelltem requestAnimationFrame laufen lassen: `hz` Bildschirm, `secs` Sekunden; zählt render() und Schritte. */
function runLoop(hz, maxFps, secs = 10) {
  const keep = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame];
  let cb = null;
  globalThis.requestAnimationFrame = (f) => ((cb = f), 1);
  globalThis.cancelAnimationFrame = () => {};
  let renders = 0;
  let steps = 0;
  try {
    const loop = createLoop({ update: () => steps++, render: () => renders++, maxFps });
    loop.start();
    for (let i = 0; i <= hz * secs; i++) cb((i * 1000) / hz);
    loop.stop();
  } finally {
    [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = keep;
  }
  return { fps: renders / secs, steps };
}

test('Bildrate: 144-Hz-Bildschirm zeichnet mit Grenze 60 genau 60 Bilder je Sekunde, die Simulation läuft gleich schnell', () => {
  const free = runLoop(144, 0);
  const cap = runLoop(144, 60);
  assert.ok(Math.abs(free.fps - 144) < 1, `frei ${free.fps}`);
  assert.ok(Math.abs(cap.fps - 60) < 1, `Grenze 60: ${cap.fps}`);
  assert.ok(Math.abs(cap.steps - free.steps) <= 2, `Schritte ${cap.steps} gegen ${free.steps}`);
  assert.ok(Math.abs(runLoop(60, 60).fps - 60) < 1, '60 Hz mit Grenze 60 verliert keine Bilder');
  assert.ok(Math.abs(runLoop(144, 30).fps - 30) < 1, 'Grenze 30');
});
