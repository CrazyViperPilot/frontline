// Phase 2: früher Lauf ab Spielbeginn (normaler Start ab Minute 0, 1×, 10 Spielminuten = 10 reale Minuten).
// Zählt alle Bilder > 25 ms / > 50 ms und den maximalen Bildabstand (Hardware-WebGL).
// Aufruf: NODE_PATH=… node early-probe.mjs --seed 7 --game-min 10 --out /tmp/early.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve } from '../../../../../tools/smoke.mjs';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const gameMin = Number(get('game-min', 10));
const out = get('out', null);
const play = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { chromium } = play;
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('Konsole: ' + m.text()); });
await page.addInitScript(() => {
  window.__early = { frames: [], prevNow: null, clickAt: null, started: false };
  document.addEventListener('click', (e) => {
    if (window.__early.clickAt === null && e.target?.closest?.('button.primary')) { window.__early.clickAt = performance.now(); window.__early.started = true; }
  }, true);
  let sval;
  Object.defineProperty(window, 'frontline', {
    configurable: true,
    get() { return sval; },
    set(s) {
      sval = s;
      if (s && s.loop && !s.__earlyHooked) {
        s.__earlyHooked = true;
        const orig = s.loop.onFrame;
        s.loop.onFrame = (f) => {
          orig?.(f);
          const st = window.__early;
          if (!st.started) return;
          st.frames.push({
            t: +f.now.toFixed(1),
            gap: st.prevNow === null ? null : +(f.now - st.prevNow).toFixed(1),
            simMs: +f.simMs.toFixed(1),
            renderMs: +f.renderMs.toFixed(1),
            steps: f.steps,
            gameTime: +(s.game.time / 60).toFixed(4),
          });
          st.prevNow = f.now;
        };
      }
      // nicht erneut umdefinieren: weitere Zuweisungen nur Wert setzen
      Object.defineProperty(window, 'frontline', { configurable: true, writable: true, value: s });
    },
  });
});
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&perf=1`);
await page.waitForSelector('button.primary', { timeout: 30000 });
await page.click('button.primary', { timeout: 15000 });
await page.waitForFunction(() => window.frontline?.game && window.frontline.loop?.running, null, { timeout: 30000 });
const done = await page.waitForFunction((min) => window.frontline.game.time >= min * 60 || window.frontline.game.winner !== null, gameMin, { timeout: (gameMin * 60 + 120) * 1000, polling: 500 }).then(() => true).catch(() => false);
const result = await page.evaluate(() => {
  const st = window.__early;
  const s = window.frontline;
  const fr = st.frames;
  const gaps = fr.map((f) => f.gap).filter((v) => v !== null);
  const renders = fr.map((f) => f.renderMs);
  const over = (arr, v) => arr.filter((x) => x > v).length;
  const top = [...fr].sort((a, b) => b.renderMs - a.renderMs).slice(0, 12);
  const topGap = [...fr].sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0)).slice(0, 12);
  return {
    gameTimeEnd: s.game.time / 60,
    frames: fr.length,
    gapMax: gaps.length ? Math.max(...gaps) : 0,
    gapMean: gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0,
    renderMax: renders.length ? Math.max(...renders) : 0,
    renderOver25: over(renders, 25),
    renderOver50: over(renders, 50),
    gapOver25: over(gaps, 25),
    gapOver50: over(gaps, 50),
    top,
    topGap,
  };
});
result.seed = seed; result.gameMin = gameMin; result.done = done; result.errors = errors;
if (out) await writeFile(out, JSON.stringify(result, null, 2));
console.log(`Seed ${seed}, Spiel bis ${result.gameTimeEnd.toFixed(2)} min (${done ? 'ok' : 'Timeout'}), Frames ${result.frames}, Bildabstand Ø ${result.gapMean.toFixed(1)} / Max ${result.gapMax.toFixed(1)} ms, Bilder >25 ms ${result.gapOver25}, >50 ms ${result.gapOver50}, renderMs Max ${result.renderMax.toFixed(1)} (>25 ${result.renderOver25}, >50 ${result.renderOver50}), Fehler ${errors.length}`);
console.log('größte renderMs:', result.top.map((f) => `${f.gameTime.toFixed(3)}min ${f.renderMs}ms`).join(', '));
console.log('größte Bildabstände:', result.topGap.map((f) => `${f.gameTime.toFixed(3)}min ${f.gap}ms`).join(', '));
await browser.close();
srv.close();
