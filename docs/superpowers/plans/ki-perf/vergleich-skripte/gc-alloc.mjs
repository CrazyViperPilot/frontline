// Paket „Vergleich“: Allokations-Stichprobe (CDP HeapProfiler.startSampling) im Modus strategic (Lagekarte, kein WebGL),
// um den Verursacher zusätzlicher Garbage Collection einzugrenzen. Hardware-Chromium wie tools/ki-frames.mjs.
// Zählt auch von Minor-/Major-GC eingesammelte Objekte mit (= Kurzzeit-Müll, „Churn“).
// Aufruf im Wurzelordner des Stands:
//   NODE_PATH=C:/Users/daniel/pw/node_modules node <pfad>/gc-alloc.mjs --seed 7 --stress 20 --sec 60 --mode strategic --out x.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const stress = Number(get('stress', 20));
const sec = Number(get('sec', 60));
const mode = get('mode', 'strategic');
const interval = Number(get('interval', 8192));
const out = get('out', null);
const { serve } = await import(pathToFileURL(resolve(process.cwd(), 'tools/smoke.mjs')).href);
const { chromium } = createRequire(resolve(process.cwd(), 'tools/x.mjs'))('playwright');
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=${stress}&perf=1`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 240000 });
await page.evaluate((m) => {
  const s = window.__frontline.session();
  s.minimap.strategic = m === 'strategic';
  s.minimap.redrawAt = 0;
}, mode);
await page.waitForTimeout(1000);
const cdp = await page.context().newCDPSession(page);
await cdp.send('HeapProfiler.enable');
const t0 = await page.evaluate(() => window.__frontline.session().game.time);
await cdp.send('HeapProfiler.startSampling', { samplingInterval: interval, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
await page.waitForTimeout(sec * 1000);
const { profile } = await cdp.send('HeapProfiler.stopSampling');
const t1 = await page.evaluate(() => window.__frontline.session().game.time);

// Eigengröße je Funktion (Name + Datei:Zeile) und je Datei; dazu der Aufrufpfad der größten Knoten
const byFn = new Map();
const byFile = new Map();
const byPath = [];
let total = 0;
const walk = (node, stack) => {
  const cf = node.callFrame;
  const file = (cf.url || '(intern)').replace(/^https?:\/\/[^/]+\//, '');
  const key = `${cf.functionName || '(anonym)'} ${file}:${cf.lineNumber + 1}`;
  const here = [...stack, `${cf.functionName || '(anonym)'}@${file.split('/').pop()}:${cf.lineNumber + 1}`];
  if (node.selfSize) {
    total += node.selfSize;
    byFn.set(key, (byFn.get(key) ?? 0) + node.selfSize);
    byFile.set(file, (byFile.get(file) ?? 0) + node.selfSize);
    byPath.push({ bytes: node.selfSize, path: here.slice(-6).join(' ← ') });
  }
  for (const c of node.children ?? []) walk(c, here);
};
walk(profile.head, []);
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ key: k, mib: +(v / 1048576).toFixed(2) }));
const res = {
  seed, stress, mode, sec, interval,
  gameMin: [+(t0 / 60).toFixed(2), +(t1 / 60).toFixed(2)],
  totalMiB: +(total / 1048576).toFixed(1),
  topFunctions: top(byFn, 30),
  topFiles: top(byFile, 20),
  topPaths: byPath.sort((a, b) => b.bytes - a.bytes).slice(0, 20).map((p) => ({ mib: +(p.bytes / 1048576).toFixed(2), path: p.path })),
  errors,
};
if (out) await writeFile(out, JSON.stringify(res, null, 2) + '\n');
console.log(`Allokationen ${res.totalMiB} MiB in ${sec} s (Spielmin ${res.gameMin.join('–')}), Modus ${mode}`);
for (const t of res.topFunctions.slice(0, 15)) console.log(`  ${String(t.mib).padStart(7)} MiB  ${t.key}`);
console.log('Dateien:');
for (const t of res.topFiles.slice(0, 10)) console.log(`  ${String(t.mib).padStart(7)} MiB  ${t.key}`);
await browser.close();
srv.close();
