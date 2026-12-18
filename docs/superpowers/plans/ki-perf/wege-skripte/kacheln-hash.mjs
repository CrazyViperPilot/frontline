// Paket WEGE, Phase 2: Prüfsumme jeder gemalten Wege-Kachel (Inhalt der Leinwand nach paint) für denselben Spielzustand, damit vor und nach
// der Änderung Kachel für Kachel verglichen werden können (genauer als Bildschirmfotos: kein Rauschen durch Animation).
// Aufruf im Wurzelordner des Stands: NODE_PATH=C:/Users/daniel/pw/node_modules node …/kacheln-hash.mjs <ausgabe.json>
// Danach: node kacheln-hash.mjs --vergleich vor.json nach.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

if (process.argv[2] === '--vergleich') {
  const a = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const b = JSON.parse(readFileSync(process.argv[4], 'utf8'));
  let n = 0;
  let diff = 0;
  for (const s of Object.keys(a)) {
    for (const k of new Set([...Object.keys(a[s]), ...Object.keys(b[s] ?? {})])) {
      n++;
      if (a[s][k] !== b[s]?.[k]) {
        diff++;
        console.log(`Abweichung: ${s} Kachel ${k}: ${a[s][k]} gegen ${b[s]?.[k]}`);
      }
    }
  }
  console.log(`${n} Kachel-Prüfsummen verglichen, ${diff} Abweichungen`);
  process.exit(diff ? 1 : 0);
}

const out = process.argv[2];
const { serve } = await import(pathToFileURL(resolve(process.cwd(), 'tools/smoke.mjs')).href);
const { chromium } = createRequire(resolve(process.cwd(), 'tools/x.mjs'))('playwright');
const { srv, port } = await serve();
// Zustände: Seed, stress, Minute, danach Straßen abreißen?
const STATES = [
  { id: 'seed7-21.0', seed: 7, stress: 20, min: 21.0 },
  { id: 'seed7-21.06', seed: 7, stress: 20, min: 21.06 },
  { id: 'seed7-abriss', seed: 7, stress: 20, min: 21.06, abriss: true },
  { id: 'seed11-20.0', seed: 11, stress: 20, min: 20.0 },
  { id: 'seed11-20.4', seed: 11, stress: 20, min: 20.4 },
  { id: 'seed3-20.0', seed: 3, stress: 20, min: 20.0 },
];
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const res = {};
let page = null;
let cur = null;
for (const st of STATES) {
  if (!page || cur.seed !== st.seed) {
    await page?.close();
    page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
    await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${st.seed}&device=desktop&stress=${st.stress}&perf=1`);
    await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 300000 });
    await page.evaluate(() => {
      const s = window.__frontline.session();
      s.loop.paused = true;
      const w = s.renderer.ways3d;
      window.__hash = {};
      const o = w.paint.bind(w);
      w.paint = (t, r, f, d, stamp) => {
        o(t, r, f, d, stamp);
        const cv = w.scratch;
        const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let h = 2166136261;
        for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619);
        window.__hash[`${t.tx},${t.ty}@${d}`] = (h >>> 0).toString(16);
      };
    });
  }
  cur = st;
  await page.evaluate(async ([min, abriss]) => {
    const s = window.__frontline.session();
    const dt = 1 / 20;
    while (s.game.time < min * 60 && s.game.winner === null) {
      const end = performance.now() + 50;
      while (s.game.time < min * 60 && performance.now() < end) {
        for (const a of s.ai) a.update(dt);
        s.game.update(dt);
      }
      await new Promise((r) => setTimeout(r, 0));
    }
    s.loop.paused = true;
    if (abriss) {
      const { KIND_ID } = await import('/js/data/citykinds.js');
      const { rebuildList } = await import('/js/game/city/state.js');
      const g = s.game;
      const c = g.city[0];
      const home = g.buildings.find((b) => b.main && b.team === 0);
      const xy = (i) => [c.x0 + ((i % c.cols) + 0.5) * c.cell, c.y0 + (Math.floor(i / c.cols) + 0.5) * c.cell];
      const near = (x, y) => Math.hypot(x - home.x, y - home.y);
      const mine = c.list.filter((i) => c.kind[i] === KIND_ID.road).sort((a, b) => near(...xy(a)) - near(...xy(b)));
      for (const i of mine.slice(0, 8)) c.kind[i] = 0;
      rebuildList(c);
      const R = g.roads;
      const idx = [];
      for (let i = 0; i < R.kind.length; i++) if (R.kind[i] && R.kind[i] !== 2) idx.push(i);
      const rxy = (i) => [((i % R.cols) + 0.5) * R.cell, (Math.floor(i / R.cols) + 0.5) * R.cell];
      idx.sort((a, b) => near(...rxy(a)) - near(...rxy(b)));
      for (const i of idx.slice(0, 10)) R.kind[i] = 0;
      R.ver++;
    }
  }, [st.min, !!st.abriss]);
  // Kamerapunkte: Stadt (Heim), Rand, jeweils alle Kacheln neu malen lassen
  const spots = await page.evaluate(() => {
    const s = window.__frontline.session();
    const g = s.game;
    const home = g.buildings.find((b) => b.main && b.team === 0);
    const c = g.city[0];
    let west = null;
    for (const i of c.list) {
      const x = c.x0 + ((i % c.cols) + 0.5) * c.cell;
      const y = c.y0 + (Math.floor(i / c.cols) + 0.5) * c.cell;
      if (!west || x < west[0]) west = [x, y];
    }
    return [[home.x, home.y], [home.x + 500, home.y - 300], [home.x + 500, home.y + 300], west, [home.x + 1500, home.y]];
  });
  res[st.id] = {};
  for (const [x, y] of spots) {
    await page.evaluate(([x, y]) => {
      const s = window.__frontline.session();
      s.camera.zoom = 1.2;
      s.camera.centerOn(x, y);
      s.renderer.ways3d.invalidate();
      window.__hash = {};
    }, [x, y]);
    await page.waitForTimeout(3500);
    const h = await page.evaluate(() => window.__hash);
    Object.assign(res[st.id], h);
  }
  console.log(`${st.id}: ${Object.keys(res[st.id]).length} Kacheln`);
}
writeFileSync(out, JSON.stringify(res, null, 1));
await browser.close();
srv.close();
