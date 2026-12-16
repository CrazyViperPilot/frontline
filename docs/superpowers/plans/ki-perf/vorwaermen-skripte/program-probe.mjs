// Phase 2: Programmzuwachs nach dem Vorwärmen (Hardware-WebGL, 10 Spielminuten bei 10× Tempo).
// Aufruf: NODE_PATH=… node program-probe.mjs --seed 7 --stress 20 --game-min 10 --out /tmp/prog.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve } from '../../../../../tools/smoke.mjs';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const stress = Number(get('stress', 20));
const gameMin = Number(get('game-min', 10));
const speed = Number(get('speed', 10));
const extra = get('query', '');
const timeoutSec = Number(get('timeout', 240));
const out = get('out', null);
const play = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { chromium } = play;
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('Konsole: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=${stress}&speed=${speed}&perf=1${extra ? '&' + extra : ''}`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 180000 });
const ready = await page.evaluate(async () => {
  const s = window.__frontline.session();
  const r = s.renderer;
  if (!window.__keysAtPrewarm && r.prewarm?.done) window.__keysAtPrewarm = r.gl.info.programs.map((p) => p.cacheKey);
  if (!window.__keysAtPrewarm && r.prewarm === undefined) {
    let pw;
    Object.defineProperty(r, 'prewarm', {
      configurable: true,
      get() { return pw; },
      set(v) { pw = v; if (v?.done) window.__keysAtPrewarm = r.gl.info.programs.map((p) => p.cacheKey); },
    });
  }
  const t0 = performance.now();
  while (!window.__keysAtPrewarm && performance.now() - t0 < 30000) await new Promise((res) => setTimeout(res, 5));
  return {
    prewarm: r.prewarm ?? null,
    gameTime: s.game.time / 60,
    programs: (window.__keysAtPrewarm ?? r.gl.info.programs.map((p) => p.cacheKey)).length,
    keys: window.__keysAtPrewarm ?? r.gl.info.programs.map((p) => p.cacheKey),
    error: r.prewarmError ?? null,
  };
});
console.log('Nach Vorwärmen:', JSON.stringify({ prewarm: ready.prewarm, gameTime: +ready.gameTime.toFixed(2), programs: ready.programs }));
await page.evaluate((keysAt) => {
  const s = window.__frontline.session();
  const r = s.renderer;
  const state = {
    active: true,
    startGameTime: s.game.time,
    startPrograms: keysAt.length,
    startKeys: new Set(keysAt),
    added: [],
    frames: 0,
    framesOver25: 0,
    framesOver50: 0,
    maxRenderMs: 0,
    typesSeen: new Set(),
  };
  for (const u of s.game.units) state.typesSeen.add('U:' + u.type);
  for (const b of s.game.buildings) state.typesSeen.add('B:' + b.type);
  const origOnFrame = s.loop.onFrame;
  s.loop.onFrame = (f) => {
    origOnFrame?.(f);
    if (!state.active) return;
    state.frames++;
    if (f.renderMs > 25) state.framesOver25++;
    if (f.renderMs > 50) state.framesOver50++;
    if (f.renderMs > state.maxRenderMs) state.maxRenderMs = f.renderMs;
    const progs = r.gl.info.programs;
    for (const p of progs) {
      if (!state.startKeys.has(p.cacheKey)) {
        state.startKeys.add(p.cacheKey);
        state.added.push({ gameTime: +(s.game.time / 60).toFixed(3), cacheKey: p.cacheKey, renderMs: +f.renderMs.toFixed(1) });
      }
    }
    for (const u of s.game.units) state.typesSeen.add('U:' + u.type);
    for (const b of s.game.buildings) state.typesSeen.add('B:' + b.type);
  };
  window.__progProbe = {
    state,
    stop() {
      state.active = false;
      s.loop.onFrame = origOnFrame;
      const keysEnd = r.gl.info.programs.map((p) => p.cacheKey);
      return {
        gameTimeEnd: s.game.time / 60,
        frames: state.frames,
        framesOver25: state.framesOver25,
        framesOver50: state.framesOver50,
        maxRenderMs: +state.maxRenderMs.toFixed(1),
        added: state.added,
        programsEnd: keysEnd.length,
        keysEnd,
        typesSeen: [...state.typesSeen],
        units: s.game.units.length,
        buildings: s.game.buildings.length,
        prewarm: r.prewarm ?? null,
      };
    },
  };
}, ready.keys);
const done = await page.waitForFunction((min) => {
  const s = window.__frontline.session();
  return s.game.time >= window.__progProbe.state.startGameTime + min * 60 || s.game.winner !== null;
}, gameMin, { timeout: timeoutSec * 1000, polling: 200 }).then(() => true).catch(() => false);
const result = await page.evaluate(() => window.__progProbe.stop());
result.seed = seed; result.stress = stress; result.speed = speed; result.extra = extra; result.done = done; result.errors = errors;
result.programsAfter = ready.programs;
result.keysAfter = ready.keys;
if (out) await writeFile(out, JSON.stringify(result, null, 2));
console.log(`Ende nach ${gameMin} Spielmin (${done ? 'erreicht' : 'Timeout'}): Spiel ${result.gameTimeEnd.toFixed(2)} min, Programme ${ready.programs} → ${result.programsEnd}, neu ${result.added.length}, Frames ${result.frames}, >25ms ${result.framesOver25}, >50ms ${result.framesOver50}, max render ${result.maxRenderMs} ms`);
for (const a of result.added) console.log('  NEUES PROGRAMM', a.gameTime, a.renderMs + ' ms', a.cacheKey);
console.log('Typen gesehen:', result.typesSeen.length, result.typesSeen.join(','));
console.log('Fehler:', errors);
await browser.close();
srv.close();
