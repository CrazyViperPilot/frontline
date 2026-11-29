// Grafik-Einstellungen (Plan docs/plan-3d.md, Paket „Grafik-Einstellungen“): Geräteklasse, Standardstufen je Gerät, gemerkte Wahl
// und URL-Vorrang (js/ui/menu/prefs.js), Detail-Faktoren der Ansicht 3D (Wetterteilchen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { deviceClass, readDetail, writeDetail, readShadows, readLowRes, DETAIL_KEY } from '../js/ui/menu/prefs.js';
import { particleCount, MAX_RAIN } from '../js/render3d/weather3d.js';

/** Browser-Umgebung nachstellen: URL-Suche, navigator, grober Zeiger, Speicher; danach alles zurück. */
function withEnv({ search = '', nav = {}, coarse = false, store = {} }, fn) {
  const keep = ['location', 'navigator', 'matchMedia', 'localStorage'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const def = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  def('location', { search });
  def('navigator', nav);
  def('matchMedia', (q) => ({ matches: coarse && q.includes('coarse') }));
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
