// Phase 2: Ladezeit bis zum ersten Bild (normaler Spielstart über den Startknopf, Hardware-WebGL).
// Misst in der Seite: Navigation → Klick auf „Start“ → erster WebGL-Zeichnaufruf (drawElements/drawArrays/…).
// Aufruf: NODE_PATH=… node load-probe.mjs --seed 7 --runs 5 --out /tmp/load.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve } from '../../../../../tools/smoke.mjs';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const runs = Math.max(1, Number(get('runs', 5)));
const out = get('out', null);
const play = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { chromium } = play;
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const results = [];
for (let run = 1; run <= runs; run++) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('Konsole: ' + m.text()); });
  await page.addInitScript(() => {
    const P = WebGL2RenderingContext.prototype;
    const mark = () => {
      const p = window.__loadProbe;
      if (p && p.clickAt !== null && p.firstDrawAt === null) p.firstDrawAt = performance.now();
    };
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
      const orig = P[name];
      if (!orig) continue;
      P[name] = function (...a) { mark(); return orig.apply(this, a); };
    }
    window.__loadProbe = { navStart: performance.now(), clickAt: null, firstDrawAt: null, firstFrameAt: null, firstFrameRenderMs: null };
    document.addEventListener('click', (e) => {
      if (window.__loadProbe.clickAt === null && e.target?.closest?.('button.primary')) window.__loadProbe.clickAt = performance.now();
    }, true);
    let sval;
    Object.defineProperty(window, 'frontline', {
      configurable: true,
      get() { return sval; },
      set(s) {
        sval = s;
        if (s?.loop && !s.__loadHooked) {
          s.__loadHooked = true;
          const orig = s.loop.onFrame;
          s.loop.onFrame = (f) => {
            orig?.(f);
            const p = window.__loadProbe;
            if (p.clickAt !== null && p.firstFrameAt === null) {
              p.firstFrameAt = performance.now();
              p.firstFrameRenderMs = f.renderMs;
            }
          };
        }
        Object.defineProperty(window, 'frontline', { configurable: true, writable: true, value: s });
      },
    });
  });
  await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop`);
  await page.waitForSelector('button.primary', { timeout: 30000 });
  await page.click('button.primary', { timeout: 15000 });
  await page.waitForFunction(() => window.__loadProbe?.firstFrameAt !== null, null, { timeout: 30000, polling: 20 });
  const data = await page.evaluate(() => {
    const p = window.__loadProbe;
    const s = window.__frontline?.session?.();
    const gl = s?.renderer?.gl;
    return {
      clickAt: p.clickAt,
      firstDrawAt: p.firstDrawAt,
      firstFrameAt: p.firstFrameAt,
      firstFrameRenderMs: p.firstFrameRenderMs,
      clickToDraw: p.firstDrawAt - p.clickAt,
      navToDraw: p.firstDrawAt - p.navStart,
      clickToFrame: p.firstFrameAt - p.clickAt,
      navToFrame: p.firstFrameAt - p.navStart,
      prewarm: s?.renderer?.prewarm ?? null,
      programs: gl?.info?.programs?.length ?? null,
      webgl: (() => { const g = gl?.getContext?.(); const x = g?.getExtension?.('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; })(),
    };
  });
  data.run = run;
  data.errors = errors;
  results.push(data);
  console.log(`Lauf ${run}: Klick→Bild fertig ${data.clickToFrame.toFixed(0)} ms (erster Zeichenaufruf ${data.clickToDraw.toFixed(0)} ms, Frame ${data.firstFrameRenderMs.toFixed(0)} ms), Navigation→Bild ${data.navToFrame.toFixed(0)} ms, Programme ${data.programs}, Prewarm ${JSON.stringify(data.prewarm)}${errors.length ? ' FEHLER ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
const stat = (vals) => {
  const s = [...vals].sort((a, b) => a - b);
  const n = s.length;
  const med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  return { median: +med.toFixed(1), min: +s[0].toFixed(1), max: +s[n - 1].toFixed(1), all: vals.map((v) => +v.toFixed(1)) };
};
const summary = {
  clickToFrame: stat(results.map((r) => r.clickToFrame)),
  navToFrame: stat(results.map((r) => r.navToFrame)),
  clickToDraw: stat(results.map((r) => r.clickToDraw)),
  navToDraw: stat(results.map((r) => r.navToDraw)),
};
if (out) await writeFile(out, JSON.stringify({ seed, runs, results, summary }, null, 2));
console.log('Zusammenfassung:', JSON.stringify(summary));
await browser.close();
srv.close();
