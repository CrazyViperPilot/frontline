// Paket WEGE, Phase 1: CDP-Profil der 3D-Ansicht (Hardware-Chromium wie tools/ki-frames.mjs), um die Spitzen in ways3d.update einer
// Funktion zuzuordnen (cpu: Profiler, 200 µs) und die Allokationen je Bild je Funktion zu messen (heap: HeapProfiler.startSampling mit
// GC-Objekten). Aufruf im Wurzelordner des Stands:
//   NODE_PATH=C:/Users/daniel/pw/node_modules node …/prof-wege.mjs --seed 7 --stress 20 --sec 150 --kind cpu --out ../wege-daten/cpu7.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const stress = Number(get('stress', 20));
const sec = Number(get('sec', 150));
const kind = get('kind', 'cpu');
const out = get('out', null);
const { serve } = await import(pathToFileURL(resolve(process.cwd(), 'tools/smoke.mjs')).href);
const { chromium } = createRequire(resolve(process.cwd(), 'tools/x.mjs'))('playwright');
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=${stress}&perf=1`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 240000 });
await page.waitForTimeout(1500);
const cdp = await page.context().newCDPSession(page);
const t0 = await page.evaluate(() => ({ t: window.__frontline.session().game.time, frames: window.__frontline.session().renderer.ways3d.frame }));
if (kind === 'cpu') {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
} else {
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
}
await page.waitForTimeout(sec * 1000);
const t1 = await page.evaluate(() => ({ t: window.__frontline.session().game.time, frames: window.__frontline.session().renderer.ways3d.frame }));
const res = { seed, stress, sec, kind, game: [t0.t, t1.t], frames: t1.frames - t0.frames };
const label = (cf) => `${cf.functionName || '(anonym)'} ${(cf.url || '(intern)').replace(/^https?:\/\/[^/]+\//, '')}:${cf.lineNumber + 1}`;
if (kind === 'cpu') {
  const { profile } = await cdp.send('Profiler.stop');
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const self = new Map();
  const incl = new Map();
  const inBuild = new Map();
  for (let i = 0; i < profile.samples.length; i++) {
    const dt = (profile.timeDeltas[i] ?? 0) / 1000;
    let id = profile.samples[i];
    const k = label(nodes.get(id).callFrame);
    self.set(k, (self.get(k) ?? 0) + dt);
    // Eigenzeit der Funktionen in und unterhalb von buildRoads (Aufschlüsselung des Neuaufbaus der Straßenpfade)
    for (let a = id; a; a = parent.get(a)) {
      if (nodes.get(a).callFrame.functionName === 'buildRoads') {
        inBuild.set(k, (inBuild.get(k) ?? 0) + dt);
        break;
      }
    }
    const seen = new Set();
    while (id) {
      const l = label(nodes.get(id).callFrame);
      if (!seen.has(l)) {
        incl.set(l, (incl.get(l) ?? 0) + dt);
        seen.add(l);
      }
      id = parent.get(id);
    }
  }
  const top = (m, n, f = () => true) => [...m.entries()].filter(([k]) => f(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ key: k, ms: +v.toFixed(1) }));
  res.selfTop = top(self, 25);
  res.inclWays = top(incl, 40, (k) => /ways3d|citylayer|render\/ways|paving|terrain|fields/.test(k));
  res.buildRoadsSelf = top(inBuild, 20);
  console.log('Eigenzeit in und unter buildRoads (ms):');
  for (const t of res.buildRoadsSelf.slice(0, 14)) console.log(`  ${String(t.ms).padStart(8)}  ${t.key}`);
  console.log(`CPU-Profil ${sec} s, Spielzeit ${(t0.t / 60).toFixed(2)}–${(t1.t / 60).toFixed(2)} min, ${res.frames} ways3d-Bilder`);
  console.log('Eigenzeit (ms):');
  for (const t of res.selfTop.slice(0, 12)) console.log(`  ${String(t.ms).padStart(8)}  ${t.key}`);
  console.log('Gesamtzeit Wege/Stadtstraßen (ms):');
  for (const t of res.inclWays.slice(0, 25)) console.log(`  ${String(t.ms).padStart(8)}  ${t.key}`);
} else {
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const byFn = new Map();
  let total = 0;
  const walk = (node) => {
    if (node.selfSize) {
      total += node.selfSize;
      byFn.set(label(node.callFrame), (byFn.get(label(node.callFrame)) ?? 0) + node.selfSize);
    }
    for (const c of node.children ?? []) walk(c);
  };
  walk(profile.head);
  const top = (n, f = () => true) => [...byFn.entries()].filter(([k]) => f(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ key: k, kib: Math.round(v / 1024), kibPerFrame: +(v / 1024 / Math.max(1, res.frames)).toFixed(3) }));
  res.totalMiB = +(total / 1048576).toFixed(1);
  res.top = top(25);
  res.ways = top(40, (k) => /ways3d|citylayer|render\/ways|paving/.test(k));
  console.log(`Allokationen ${res.totalMiB} MiB in ${sec} s (${res.frames} Bilder, ${(total / 1024 / Math.max(1, res.frames)).toFixed(1)} KiB je Bild gesamt)`);
  console.log('Wege/Stadtstraßen:');
  for (const t of res.ways.slice(0, 20)) console.log(`  ${String(t.kib).padStart(7)} KiB (${t.kibPerFrame} je Bild)  ${t.key}`);
}
if (out) await writeFile(out, JSON.stringify(res, null, 2) + '\n');
await browser.close();
srv.close();
