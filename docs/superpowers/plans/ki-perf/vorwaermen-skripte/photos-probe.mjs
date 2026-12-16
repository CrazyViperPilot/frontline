// Phase 2: Foto an einem exakten Spielzeitpunkt (Hardware-WebGL, Belastungstest ab Minute 20).
// Szenarien: site (Baustelle), glass (Fliegerhorst mit Glas), heli (Hubschrauber); Kamera wird auf das Objekt zentriert.
// Aufruf: NODE_PATH=… node photos-probe.mjs --scenario site --seed 7 --min 21.06 --out /tmp/site-vorher.png
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { serve } from '../../../../../tools/smoke.mjs';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const scenario = get('scenario', 'site');
const seed = Number(get('seed', scenario === 'glass' ? 3 : 7));
const min = Number(get('min', scenario === 'glass' ? 20.8 : 21.06));
const out = get('out', '/tmp/photo.png');
const play = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { chromium } = play;
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('Konsole: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=20&perf=1`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 180000 });
const target = min * 60;
const info = await page.evaluate(async ({ scenario, target }) => {
  const s = window.__frontline.session();
  const r = s.renderer;
  const t0 = performance.now();
  while (r.prewarm && !r.prewarm.done && performance.now() - t0 < 30000) await new Promise((res) => setTimeout(res, 20));
  const wasPaused = s.loop.paused;
  s.loop.paused = true;
  const dt = 1 / 20;
  const reveal = r.revealAll;
  while (s.game.time < target && s.game.winner === null) {
    const sliceEnd = performance.now() + 50;
    while (s.game.time < target && s.game.winner === null && performance.now() < sliceEnd) {
      for (const a of s.ai) a.update(dt);
      s.game.update(dt);
      if (reveal) s.game.fog[0].revealAll();
    }
    await new Promise((res) => setTimeout(res, 0));
  }
  // Kamera auf das Objekt des Szenarios richten (gleiche Stelle vorher/nachher)
  const cam = s.camera;
  let focus = null;
  const fromTown = (pred) => {
    for (const [id, st] of r.towns3d.sets) {
      if (!st.mesh || !pred(id, st)) continue;
      const m = st.mesh.instanceMatrix.array;
      for (let i = 0; i < (st.n || 1); i++) return { x: m[i * 16 + 12], y: m[i * 16 + 13], kind: id };
    }
    return null;
  };
  if (scenario === 'site') focus = fromTown((id) => id.startsWith('site|1|0|0|'));
  else if (scenario === 'glass') focus = fromTown((id) => id.includes('airbase|stand|2|glass'));
  else if (scenario === 'heli') {
    const u = s.game.units.find((x) => ['gunship', 'littlebird', 'transporter', 'ah64'].includes(x.type));
    if (u) focus = { x: u.x, y: u.y, kind: u.type };
  }
  if (focus) {
    cam.zoom = scenario === 'heli' ? 1.6 : 1.2;
    cam.centerOn(focus.x, focus.y);
  }
  // zwei Bilder abwarten, damit der neue Stand sicher gezeichnet ist
  await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
  return {
    gameTime: s.game.time / 60,
    focus,
    prewarm: r.prewarm ?? null,
    townsSets: r.towns3d.sets.size,
    units: s.game.units.length,
  };
}, { scenario, target });
await page.waitForTimeout(150);
await mkdir(dirname(out), { recursive: true });
await page.screenshot({ path: out });
console.log(JSON.stringify({ scenario, seed, min, out, info, errors }));
await browser.close();
srv.close();
