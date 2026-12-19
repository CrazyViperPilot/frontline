// Paket STATIC, Phase 1b: startet tools/ki-frames.mjs unverändert und hängt Zeitnehmer an die Methoden des Renderers und seiner Teilsysteme
// (inklusive Zeit je Bild); Bilder mit render() > 9 ms werden mit den größten Teilzeiten festgehalten (auswerten-teile.mjs).
// Aufruf im Wurzelordner des zu messenden Stands (Playwright über NODE_PATH, Fenster sichtbar, Rechner ruhig):
//   NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/static-skripte/frames-teile.mjs \
//     --seeds 7 --runs 1 --stress 20 --mode 3d --duration 120 --no-gc --json ../static-daten/k.json --stat-json ../static-daten/s.json
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const wi = argv.indexOf('--stat-json');
const statJson = wi >= 0 ? argv[wi + 1] : null;
const rest = wi >= 0 ? [...argv.slice(0, wi), ...argv.slice(wi + 2)] : argv;
const kiFrames = resolve(process.cwd(), 'tools/ki-frames.mjs');

const pw = createRequire(kiFrames)('playwright');
const runs = [];
const origLaunch = pw.chromium.launch.bind(pw.chromium);

// Läuft im Browser: Zeitnehmer an den Methoden des Renderers und seiner Teilsysteme (inklusive Zeit, verschachtelt), je Bild.
// Bilder mit render > SCHWELLE ms werden mit den größten Teilzeiten festgehalten; alle Bilder gehen in die Summenstatistik je Name.
const INSTALL = async () => {
  if (window.__stat) return true;
  const s = window.__frontline?.session?.();
  const ren = s?.renderer;
  if (!ren?._sc || !s.game || !ren.towns3d || !ren.ground3d) return false;
  const SCHWELLE = 9;
  const W = (window.__stat = { on: false, slow: [], sum: {}, frames: 0, calls: 0 });
  const g = ren.game;
  let cur = null;
  const NAMES = new Set(['begin', 'end', 'update', 'flush', 'draw', 'render', 'sync', 'finish', 'upload', 'apply', 'pass', 'build', 'refresh', 'rebuild', 'paint', 'tick', 'step']);
  const wrapM = (obj, label, name) => {
    const o = obj[name];
    if (typeof o !== 'function') return;
    obj[name] = function (...a) {
      if (!cur) return o.apply(this, a);
      const t0 = performance.now();
      try {
        return o.apply(this, a);
      } finally {
        const e = (cur[label] ??= { ms: 0, n: 0 });
        e.ms += performance.now() - t0;
        e.n++;
      }
    };
  };
  const methods = (obj) => {
    const out = new Set();
    for (let p = obj; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const n of Object.getOwnPropertyNames(p)) out.add(n);
    return [...out];
  };
  const skipRen = new Set(['constructor', '_townBaseH', '_houseDmg', '_milBaseH', 'lightVec', 'render', 'dprLimit']);
  for (const n of methods(ren)) {
    if (skipRen.has(n)) continue;
    try {
      if (typeof ren[n] === 'function' && (/^(_?(rebuild|sync|terrain|objects|fog|weather|lights|fx|decal|town|prewarm)|[a-z]+3dPass|syncRelief|invalidate)/.test(n))) wrapM(ren, 'R.' + n, n);
    } catch {}
  }
  for (const k of Object.keys(ren)) {
    const v = ren[k];
    if (!v || typeof v !== 'object' || !/3d$|^(billboards|ground|fog|sun|post|camera)/.test(k) || k === 'game') continue;
    for (const n of methods(v)) {
      if (n === 'constructor' || !NAMES.has(n)) continue;
      try {
        if (typeof v[n] === 'function') wrapM(v, k + '.' + n, n);
      } catch {}
    }
  }
  const r0 = ren.render.bind(ren);
  ren.render = (...a) => {
    if (!W.on) return r0(...a);
    cur = {};
    const t0 = performance.now();
    const rb = { ...ren._sc.rebuilds };
    try {
      return r0(...a);
    } finally {
      const ms = performance.now() - t0;
      W.frames++;
      for (const [k, v] of Object.entries(cur)) {
        const e = (W.sum[k] ??= { ms: 0, n: 0, max: 0 });
        e.ms += v.ms;
        e.n += v.n;
        if (v.ms > e.max) e.max = v.ms;
      }
      if (ms > SCHWELLE) {
        const top = Object.entries(cur).sort((x, y) => y[1].ms - x[1].ms).slice(0, 12).map(([k, v]) => [k, +v.ms.toFixed(2), v.n]);
        const rbN = ren._sc.rebuilds;
        W.slow.push({ gt: g.time, ms: +ms.toFixed(2), rb: ['trees', 'nature', 'town', 'props'].filter((k) => rbN[k] !== rb[k]).join('+'), top });
      }
      cur = null;
    }
  };
  return true;
};

pw.chromium.launch = async (...a) => {
  const browser = await origLaunch(...a);
  const run = { index: runs.length + 1, stat: null };
  runs.push(run);
  let page = null;
  let timer = null;
  let busy = false;
  const ev = async (fn, arg) => {
    if (!page || busy) return null;
    busy = true;
    try {
      return await page.evaluate(fn, arg);
    } catch {
      return null;
    } finally {
      busy = false;
    }
  };
  const origNewContext = browser.newContext.bind(browser);
  browser.newContext = async (...c) => {
    const ctx = await origNewContext(...c);
    const origNewPage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...p) => {
      page = await origNewPage(...p);
      let ready = false;
      timer = setInterval(async () => {
        if (ready) return;
        const ok = await ev(INSTALL);
        if (ok) {
          ready = true;
          await ev(() => {
            window.__stat.on = true;
          });
        }
      }, 1000);
      return page;
    };
    return ctx;
  };
  const origClose = browser.close.bind(browser);
  browser.close = async (...c) => {
    clearInterval(timer);
    while (busy) await new Promise((r) => setTimeout(r, 20));
    run.stat = await ev(() => {
      const W = window.__stat;
      return W ? { slow: W.slow, sum: W.sum, frames: W.frames } : null;
    });
    page = null;
    return origClose(...c);
  };
  return browser;
};

process.on('exit', () => {
  if (statJson) writeFileSync(statJson, `${JSON.stringify({ args: rest, runs })}\n`, 'utf8');
  for (const r of runs) console.log(`Static-Haken Lauf ${r.index}: ${r.stat ? `${r.stat.slow.length} langsame Bilder von ${r.stat.frames}` : 'keine Daten'}`);
});

process.argv = [process.argv[0], kiFrames, ...rest];
await import(pathToFileURL(kiFrames).href);
