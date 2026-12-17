// Phase 1: Messhaken im Testbrowser – WebGL-Programme/Texturen/Geometrien und GL-Aufrufe um den Stall bei Minute ~21.
// Keine Änderung an js/. Aufruf: NODE_PATH=… node front-probe.mjs --seed 7 --stress 20 --sec 85 --out /tmp/probe7.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve, DEVICES } from '../../../../../tools/smoke.mjs';

const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const stress = Number(get('stress', 20));
const sec = Number(get('sec', 85));
const out = get('out', null);
const traceOut = get('trace', null);
const play = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { chromium, devices } = play;
const { srv, port } = await serve();
const browser = await chromium.launch({
  headless: false,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
});
const ctx = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
const page = await (await browser.newContext(ctx)).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('Konsole: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=${stress}&perf=1`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 180000 });
console.log('Session bereit, spule nicht weiter; Instrumentierung startet.');
await page.evaluate(() => {
  Error.stackTraceLimit = 60;
  const s = window.__frontline.session();
  const r = s.renderer;
  const gl = r.gl.getContext();
  const T0 = performance.now();
  const ev = [];
  const frames = [];
  const st = (e) => {
    const lines = (e.stack || '').split('\n').slice(1, 8).map((l) => l.trim().replace(/^at /, ''));
    return lines;
  };
  const info = (arg) => {
    if (arg == null) return String(arg);
    if (typeof arg === 'number' || typeof arg === 'boolean' || typeof arg === 'string') return arg;
    if (arg instanceof HTMLCanvasElement) return { canvas: arg.width + 'x' + arg.height };
    if (arg instanceof ImageData) return { imageData: arg.width + 'x' + arg.height };
    if (arg?.image) return { image: (arg.image.width || 0) + 'x' + (arg.image.height || 0), tag: arg.image.tagName || typeof arg.image };
    if (typeof arg === 'object') return { type: arg.constructor?.name || 'obj' };
    return typeof arg;
  };
  const wrap = (proto, name, handler) => {
    const orig = proto[name];
    if (!orig) return;
    proto[name] = function (...a) {
      const t = performance.now() - T0;
      let rec = null;
      try { rec = handler.call(this, t, a); } catch (e) { rec = { err: String(e) }; }
      const res = orig.apply(this, a);
      if (rec) { rec.t = +t.toFixed(2); rec.dur = +(performance.now() - T0 - t).toFixed(2); ev.push(rec); }
      return res;
    };
  };
  const P = WebGL2RenderingContext.prototype;
  wrap(P, 'compileShader', function (t, [sh]) {
    const src = this.getShaderSource(sh) || '';
    return { k: 'compileShader', type: sh?.__type, head: src.split('\n').filter((l) => /SHADER_NAME|#define [A-Z]/.test(l)).slice(0, 8).join(' | '), len: src.length, stack: st(new Error()) };
  });
  wrap(P, 'linkProgram', function (t, [p]) { return { k: 'linkProgram', stack: st(new Error()) }; });
  wrap(P, 'texImage2D', function (t, a) {
    // (target, level, internalformat, width, height, border, format, type, source) oder (target, level, internalformat, format, type, source)
    let w, h, isrc;
    if (a.length >= 9) { w = a[3]; h = a[4]; isrc = info(a[8]); }
    else { isrc = info(a[5]); w = a[5]?.width; h = a[5]?.height; }
    return { k: 'texImage2D', w, h, src: isrc, stack: st(new Error()) };
  });
  wrap(P, 'texSubImage2D', function (t, a) { return { k: 'texSubImage2D', stack: st(new Error()) }; });
  wrap(P, 'texStorage2D', function (t, a) { return { k: 'texStorage2D', w: a[3], h: a[4], src: info(a[2]), stack: st(new Error()) }; });
  wrap(P, 'copyTextureToTexture', function (t, a) {
    const src = a[0]?.image, dst = a[1]?.image;
    return { k: 'copyTextureToTexture', w: src?.width ?? a[0]?.image?.width, h: src?.height ?? a[0]?.image?.height, src: info(src ? { image: src } : a[0]), dst: info(dst ? { image: dst } : a[1]), stack: st(new Error()) };
  });
  wrap(P, 'bufferData', function (t, a) {
    let size = 0;
    if (typeof a[1] === 'number') size = a[1];
    else if (a[1]?.byteLength) size = a[1].byteLength;
    return { k: 'bufferData', size, stack: st(new Error()) };
  });
  // texture creation tracking
  const newTextures = [];
  wrap(P, 'createTexture', function (t) { return { k: 'createTexture', stack: st(new Error()) }; });
  // Frame-Haken
  const origOnFrame = s.loop.onFrame;
  let frameNo = 0;
  const snap = () => {
    const gi = r.gl.info;
    const progs = (gi.programs || []).map((p) => p.cacheKey || p.name || '?');
    return {
      progs,
      geos: gi.memory.geometries, texs: gi.memory.textures,
      calls: gi.render.calls, tris: gi.render.triangles,
    };
  };
  let last = snap();
  const townSnap = () => {
    const out = [];
    const t3 = r.towns3d;
    if (t3?.sets) for (const [id, st] of t3.sets) out.push(id + (st.mesh?.instanceColor ? '.' : '.nc') + (st.n ? '#' + st.n : ''));
    return out;
  };
  let lastTown = townSnap();
  const unitTypes = () => { const m = {}; for (const u of s.game.units) m[u.type] = (m[u.type] || 0) + 1; return m; };
  let lastUnits = unitTypes();
  r.gl.info.autoReset = true;
  s.loop.onFrame = (f) => {
    origOnFrame?.(f);
    frameNo++;
    const now = performance.now() - T0;
    const cur = snap();
    const addedP = [];
    if (cur.progs.length > last.progs.length) {
      const seen = new Set(last.progs);
      for (const k of cur.progs) if (!seen.has(k)) addedP.push(k);
    }
    const curTown = townSnap();
    const addedTown = curTown.filter((x) => !lastTown.includes(x));
    const curUnits = unitTypes();
    const addedUnits = Object.keys(curUnits).filter((k) => !(k in lastUnits));
    if (addedP.length || cur.geos !== last.geos || cur.texs !== last.texs || f.renderMs > 25 || addedTown.length || addedUnits.length) {
      frames.push({
        addedTown, addedUnits, townCount: curTown.length,
        townOpen: r.towns3d?.open ?? null, townSide: r.towns3d?.material?.side ?? null,
        n: frameNo, t: +now.toFixed(1), gameTime: +(s.game.time / 60).toFixed(3),
        simMs: +f.simMs.toFixed(1), renderMs: +f.renderMs.toFixed(1),
        progs: cur.progs.length, addedP, geos: cur.geos, texs: cur.texs,
        dGeos: cur.geos - last.geos, dTexs: cur.texs - last.texs,
        calls: cur.calls, tris: cur.tris,
      });
    }
    last = cur;
    lastTown = curTown;
    lastUnits = curUnits;
  };
  window.__frontProbe = {
    stop() {
      s.loop.onFrame = origOnFrame;
      return { frames, events: ev, errors: [] };
    },
    state() {
      return { gameTime: s.game.time / 60, frames, evCount: ev.length, glRenderer: (() => { const g = r.gl.getContext(); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })() };
    },
  };
});
const cdp = await page.context().newCDPSession(page);
const traceEvents = [];
let traceComplete = null;
if (traceOut) cdp.on('Tracing.dataCollected', (d) => { traceEvents.push(...d.value); });
if (traceOut) cdp.on('Tracing.tracingComplete', () => { if (traceComplete) traceComplete(); });
const t0 = Date.now();
let lastPrint = 0;
const poll = setInterval(async () => {
  try {
    const stt = await page.evaluate(() => window.__frontProbe?.state());
    if (stt && Date.now() - lastPrint > 10000) {
      lastPrint = Date.now();
      console.log(`  t=${((Date.now() - t0) / 1000).toFixed(0)}s Spiel ${stt.gameTime.toFixed(2)} min, events ${stt.evCount}, frames ${stt.frames.length}`);
    }
  } catch {}
}, 5000);
if (traceOut) {
  await page.waitForFunction(() => window.__frontProbe.state().gameTime >= 20.955, null, { timeout: 120000, polling: 100 });
  console.log('Starte CDP-Trace bei Spielminute', await page.evaluate(() => window.__frontProbe.state().gameTime.toFixed(3)));
  await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink', 'gpu', 'disabled-by-default-gpu.service', 'cc', 'v8', 'blink.user_timing'] } });
  await page.waitForTimeout(7500);
  const done = new Promise((res) => { traceComplete = res; });
  await cdp.send('Tracing.end');
  await Promise.race([done, new Promise((r) => setTimeout(r, 8000))]);
  await writeFile(traceOut, JSON.stringify(traceEvents));
  console.log('Trace-Events:', traceEvents.length);
} else {
  await page.waitForTimeout(sec * 1000);
}
clearInterval(poll);
const result = await page.evaluate(() => window.__frontProbe.stop());
result.seed = seed;
result.errors = errors;
result.glRenderer = await page.evaluate(() => { const g = window.__frontline.session().renderer.gl.getContext(); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); });
if (out) await writeFile(out, JSON.stringify(result, null, 2));
console.log('WebGL:', result.glRenderer);
console.log('Frames mit Ereignis oder >25ms:', result.frames.length, 'GL-Events:', result.events.length);
for (const f of result.frames) {
  if (f.renderMs > 25 || f.addedP.length || f.dTexs || f.dGeos) {
    console.log(`F${f.n} t=${f.t} Spiel=${f.gameTime} sim=${f.simMs} render=${f.renderMs} progs=${f.progs} +${f.addedP.length} geos=${f.geos}(${f.dGeos >= 0 ? '+' : ''}${f.dGeos}) texs=${f.texs}(${f.dTexs >= 0 ? '+' : ''}${f.dTexs})`);
    for (const p of f.addedP) console.log('   neues Programm: ' + p);
  }
}
console.log('Fehler:', result.errors);
await browser.close();
srv.close();
