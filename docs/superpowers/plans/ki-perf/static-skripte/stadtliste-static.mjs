// Paket STATIC, Phase 1c: Kosten der Funktionen, die objects3d vor dem Neuaufbau der statischen Stadt-Schicht aufruft (cityBuildings,
// cityTreesStamp, _townStamp), einzeln im angehaltenen Spielzustand (kein Fenster-Rauschen). Aufruf im Wurzelordner des Stands:
//   NODE_PATH=C:/Users/daniel/pw/node_modules node …/stadtliste-static.mjs <Seed> <stress>
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const seed = Number(process.argv[2] ?? 7);
const stress = Number(process.argv[3] ?? 20);
const { serve } = await import(pathToFileURL(resolve(process.cwd(), 'tools/smoke.mjs')).href);
const { chromium } = createRequire(resolve(process.cwd(), 'tools/x.mjs'))('playwright');
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=${stress}&perf=1`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 300000 });
await page.waitForTimeout(3000);
const res = await page.evaluate(async () => {
  const s = window.__frontline.session();
  s.loop.paused = true;
  const ren = s.renderer;
  const g = s.game;
  const C = await import('/js/render/citylayer.js');
  const team = 0;
  const known = (x, y) => g.fog[0].isVisible?.(x, y) ?? true;
  const rect = ren._sc.rect;
  const inRect = (x, y, pad = 0) => x >= rect.x0 - 100 - pad && x <= rect.x1 + 100 + pad && y >= rect.y0 - 100 - pad && y <= rect.y1 + 100 + pad;
  const time = (fn, n = 60) => {
    const a = [];
    let len = 0;
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      const r = fn();
      a.push(performance.now() - t0);
      len = r?.length ?? len;
    }
    a.sort((x, y) => x - y);
    return { mean: a.reduce((x, y) => x + y, 0) / n, p50: a[n >> 1], p95: a[Math.floor(n * 0.95)], max: a[n - 1], first: a[0], len };
  };
  const cells = g.city.reduce((n, c) => n + c.list.length, 0);
  const fAll = () => C.cityBuildings(g, team, known, () => true);
  const fRect = () => C.cityBuildings(g, team, known, inRect);
  const out = { cells, cities: g.city.length, rect, all: time(fAll), rect_: time(fRect) };
  // nur der Generator (ohne Objekte): Zellen mit bekanntem Gelände zählen
  out.houses = g.houses?.length ?? 0;
  out.buildings = g.buildings.length;
  // Neuaufbau einzeln: _rebuildStaticTown mit fertiger Liste
  const f = ren._f;
  if (f) {
    const list = C.cityBuildings(f.g, f.team, f.known, (x, y, pad = 0) => x >= rect.x0 - 150 - pad && x <= rect.x1 + 150 + pad && y >= rect.y0 - 150 - pad && y <= rect.y1 + 150 + pad);
    out.listLen = list.length;
    out.rebuildTown = time(() => (ren._rebuildStaticTown(f, rect, list), null), 40);
    out.townStamp = time(() => [ren._townStamp(f, 0)], 200);
  }
  return out;
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
srv.close();
