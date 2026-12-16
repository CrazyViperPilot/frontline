// Messwerkzeug Bild- und Framezeiten (tools/ki-frames.mjs): Befehlszeile, Statistikfunktionen (statsOf/pct) und die
// Erkennung von Software-WebGL (SOFTWARE_GL_RE) ohne Browser. Die echte Browsermessung läuft auf Hardware-WebGL mit
// node tools/ki-frames.mjs --mode 3d (siehe docs/superpowers/plans/ki-perf/Geraete.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, pct, statsOf, SOFTWARE_GL_RE } from '../tools/ki-frames.mjs';

test('parseArgs: Vorgaben für einen einfachen Lauf', () => {
  const o = parseArgs(['--seed', '7']);
  assert.deepEqual(o.seeds, [7]);
  assert.equal(o.runs, 1);
  assert.equal(o.stress, 20);
  assert.equal(o.mode, '3d');
  assert.equal(o.duration, 30);
  assert.deepEqual(o.windows, [20]);
  assert.equal(o.gc, true);
  assert.equal(o.launch, 'hw');
  assert.equal(o.json, null);
});

test('parseArgs: Seeds, Läufe, Fenster und Schalter', () => {
  const o = parseArgs([
    '--seeds', '7,3,11', '--runs', '3', '--stress', '25', '--mode', 'strategic',
    '--duration', '120', '--windows', '29,20,25', '--no-gc', '--quiet', '--json', '..\\out.json',
  ]);
  assert.deepEqual(o.seeds, [7, 3, 11]);
  assert.equal(o.runs, 3);
  assert.equal(o.stress, 25);
  assert.equal(o.mode, 'strategic');
  assert.equal(o.duration, 120);
  assert.deepEqual(o.windows, [20, 25, 29], 'Fenster aufsteigend sortiert');
  assert.equal(o.gc, false);
  assert.equal(o.quiet, true);
  assert.equal(o.json, '..\\out.json');
});

test('parseArgs: Grenzen und Ersatzwerte', () => {
  const o = parseArgs(['--stress', '99', '--duration', '1', '--seed', 'abc']);
  assert.equal(o.stress, 30, 'Stress auf 30 begrenzt');
  assert.equal(o.duration, 2, 'Dauer mindestens 2 s');
  assert.deepEqual(o.seeds, [7], 'unlesbarer Seed fällt auf 7 zurück');
  assert.equal(parseArgs(['--launch', 'default']).launch, 'default');
});

test('pct: Perzentil aus aufsteigend sortierter Liste', () => {
  const s = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  assert.equal(pct(s, 0), 1);
  assert.equal(pct(s, 0.5), 5);
  assert.equal(pct(s, 1), 10);
  assert.equal(pct([], 0.5), 0);
  assert.equal(pct([7], 0.99), 7);
  assert.equal(pct(s, -1), 1);
  assert.equal(pct(s, 2), 10);
});

test('statsOf: Mittel, Perzentile, Maximum und Summe', () => {
  const r = statsOf([4, 1, 3, 2]);
  assert.deepEqual(r, { n: 4, mean: 2.5, p50: 2, p95: 3, p99: 3, max: 4, sum: 10 });
  assert.equal(statsOf([10, 20, 30]).mean, 20);
  const leer = statsOf([]);
  assert.equal(leer.n, 0);
  assert.equal(leer.max, 0);
  assert.equal(leer.mean, 0);
});

test('SOFTWARE_GL_RE erkennt Software-WebGL und lässt Hardware durch', () => {
  const software = [
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Mesa OffScreen',
    'Microsoft Basic Render Driver',
    'Softpipe',
    'ANGLE (Software Rasterizer)',
  ];
  for (const s of software) assert.ok(SOFTWARE_GL_RE.test(s), `Software erkannt: ${s}`);
  const hardware = [
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti SUPER (0x00002705) Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Apple M1',
  ];
  for (const s of hardware) assert.ok(!SOFTWARE_GL_RE.test(s), `Hardware nicht als Software gewertet: ${s}`);
});
