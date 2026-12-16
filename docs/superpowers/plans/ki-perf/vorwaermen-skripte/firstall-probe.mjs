// Phase 1: alle Ersterscheinungs-Stalls in Spielminute 0–25 (beschleunigt 10×, Stress-Vorspulung 2 min).
// Aufruf: NODE_PATH=… node firstall-probe.mjs --seed 7 --out /tmp/firstall7.json
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve } from '../../../../../tools/smoke.mjs';
const args = process.argv.slice(2);
const get = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seed = Number(get('seed', 7));
const sec = Number(get('sec', 165));
const out = get('out', null);
const play = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));
const { chromium } = play;
const { srv, port } = await serve();
const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('Seite: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('Konsole: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}&device=desktop&stress=2&speed=10&perf=1`);
await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 180000 });
await page.evaluate(() => {
  Error.stackTraceLimit = 40;
  const s = window.__frontline.session();
  const r = s.renderer;
  const gl = r.gl.getContext();
  const T0 = performance.now();
  const ev = [];
  const frames = [];
  const st = (e) => (e.stack || '').split('\n').slice(1).map((l) => l.trim().replace(/^at /, '')).filter((l) => !l.includes('three.module.min.js') && !/eval at evaluate/.test(l) && !/^proto\./.test(l) && !/^WebGL2RenderingContext\.eval/.test(l)).slice(0, 6);
  const wrap = (proto, name, handler) => {
    const orig = proto[name];
    if (!orig) return;
    proto[name] = function (...a) {
      const t = performance.now() - T0;
      let rec = null;
      try { rec = handler.call(this, t, a); } catch (e) { rec = { err: String(e) }; }
      const res = orig.apply(this, a);
      if (rec) { rec.t = +t.toFixed(1); rec.dur = +(performance.now() - T0 - t).toFixed(1); ev.push(rec); }
      return res;
    };
  };
  const P = WebGL2RenderingContext.prototype;
  wrap(P, 'compileShader', function (t, [sh]) {
    const src = this.getShaderSource(sh) || '';
    return { k: 'compileShader', head: src.split('\n').filter((l) => /^#define [A-Z]/.test(l)).join(' | '), stack: st(new Error()) };
  });
  wrap(P, 'linkProgram', function () { return { k: 'linkProgram', stack: st(new Error()) }; });
  const info = (arg) => arg instanceof HTMLCanvasElement ? arg.width + 'x' + arg.height : (arg?.image ? (arg.image.width || 0) + 'x' + (arg.image.height || 0) : typeof arg);
  wrap(P, 'texImage2D', function (t, a) {
    let w, h; if (a.length >= 9) { w = a[3]; h = a[4]; } else { w = a[5]?.width; h = a[5]?.height; }
    return { k: 'texImage2D', w, h, src: info(a.length >= 9 ? a[8] : a[5]), stack: st(new Error()) };
  });
  wrap(P, 'copyTextureToTexture', function (t, a) { return { k: 'copyTextureToTexture', w: a[0]?.image?.width, h: a[0]?.image?.height, stack: st(new Error()) }; });
  wrap(P, 'texStorage2D', function (t, a) { return { k: 'texStorage2D', w: a[3], h: a[4], stack: st(new Error()) }; });
  const snap = () => {
    const gi = r.gl.info;
    return { progs: (gi.programs || []).map((p) => p.cacheKey || '?'), geos: gi.memory.geometries, texs: gi.memory.textures };
  };
  const townSnap = () => { const o = []; if (r.towns3d?.sets) for (const [id, x] of r.towns3d.sets) o.push(id + (x.mesh?.instanceColor ? '.' : '.nc')); return o; };
  const unitTypes = () => { const m = {}; for (const u of s.game.units) m[u.type] = (m[u.type] || 0) + 1; return m; };
  const buildTypes = () => { const m = {}; for (const b of s.game.buildings) m[b.type] = (m[b.type] || 0) + 1; return m; };
  const fxTypes = () => { const m = {}; for (const e of s.game.effects) m[e.type ?? e.kind] = (m[e.type ?? e.kind] || 0) + 1; return m; };
  let last = snap(), lastTown = townSnap(), lastU = unitTypes(), lastB = buildTypes(), lastFx = fxTypes();
  const origOnFrame = s.loop.onFrame;
  let frameNo = 0;
  s.loop.onFrame = (f) => {
    origOnFrame?.(f);
    frameNo++;
    const now = performance.now() - T0;
    const cur = snap();
    const addedP = cur.progs.length > last.progs.length ? cur.progs.filter((k) => !last.progs.includes(k)) : [];
    const curTown = townSnap(), curU = unitTypes(), curB = buildTypes(), curFx = fxTypes();
    const diff = (a, b) => Object.keys(a).filter((k) => !(k in b)).map((k) => k + ':' + a[k]);
    const aT = curTown.filter((x) => !lastTown.includes(x));
    const aU = diff(curU, lastU), aB = diff(curB, lastB), aFx = diff(curFx, lastFx);
    frames.push({
      n: frameNo, t: +now.toFixed(0), gameTime: +(s.game.time / 60).toFixed(3),
      simMs: +f.simMs.toFixed(1), renderMs: +f.renderMs.toFixed(1), steps: f.steps,
      progs: cur.progs.length, addedP, dGeos: cur.geos - last.geos, dTexs: cur.texs - last.texs,
      aT, aU, aB, aFx,
    });
    last = cur; lastTown = curTown; lastU = curU; lastB = curB; lastFx = curFx;
  };
  window.__fa = {
    stop() { s.loop.onFrame = origOnFrame; return { frames, events: ev, gameTime: s.game.time / 60 }; },
    state() { return { gameTime: s.game.time / 60, frames: frames.length }; },
  };
});
const t0 = Date.now();
let lastPrint = 0;
const poll = setInterval(async () => {
  try {
    const stt = await page.evaluate(() => window.__fa?.state());
    if (stt && Date.now() - lastPrint > 10000) { lastPrint = Date.now(); console.log(`  t=${((Date.now() - t0) / 1000).toFixed(0)}s Spiel ${stt.gameTime.toFixed(2)} min, Frames ${stt.frames}`); }
  } catch {}
}, 5000);
await page.waitForTimeout(sec * 1000);
clearInterval(poll);
const result = await page.evaluate(() => window.__fa.stop());
result.seed = seed; result.errors = errors;
if (out) await writeFile(out, JSON.stringify(result));
const st = result.frames.filter((f) => f.renderMs > 25);
console.log(`Seed ${seed}: ${result.frames.length} Frames bis Spielminute ${result.gameTime.toFixed(2)}; ${st.length} Frames mit renderMs > 25 ms; Fehler ${errors.length}`);
for (const f of st) {
  console.log(`F${f.n} Spiel=${f.gameTime} sim=${f.simMs} render=${f.renderMs} prog+${f.addedP.length} geo${f.dGeos >= 0 ? '+' : ''}${f.dGeos} tex${f.dTexs >= 0 ? '+' : ''}${f.dTexs} town=${f.aT.join(',')} unit=${f.aU.join(',')} bau=${f.aB.join(',')} fx=${f.aFx.join(',')}`);
  for (const p of f.addedP) console.log('   Programm: ' + p);
}
await browser.close();
srv.close();
