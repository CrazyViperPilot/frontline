// Paket STATIC, Phase 1: startet tools/ki-frames.mjs des aktuellen Ordners unverändert und hängt im Testbrowser Messhaken an den Renderer
// (_rebuildStaticTown/Trees/Nature/Props: Zeit, Spielzeit, Länge der Stadtliste, Teilzeiten _house3d/_mil3d/_hall3d/_fort3d/_ruin3d/towns3d.add,
// Zeit von _townStamp seit dem letzten Neuaufbau, bei der Stadt die geänderten Stempelteile).
// Aufruf im Wurzelordner des zu messenden Stands (Playwright über NODE_PATH, Fenster sichtbar, Rechner ruhig):
//   NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/static-skripte/frames-static.mjs \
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

// Läuft im Browser: Haken an die Renderer-Instanz (einmal), nur Instanz-Eigenschaften
const INSTALL = async () => {
  if (window.__stat) return true;
  const s = window.__frontline?.session?.();
  const ren = s?.renderer;
  if (!ren?._sc || !s.game || !ren.towns3d) return false;
  const W = (window.__stat = { on: false, rebuilds: [], stamps: [], frames: 0 });
  const g = ren.game;
  const wrap = (obj, name, fn) => {
    const o = obj[name].bind(obj);
    obj[name] = (...a) => fn(o, ...a);
  };
  // Teile der Stadtstempel (Näherung von _townStamp) zur Ursache: was hat sich seit dem letzten Neuaufbau geändert?
  const mix = (h, v) => Math.imul(h ^ (v | 0), 16777619) >>> 0;
  const parts = (f) => {
    const P = { dmg: ren.dmgWatch.stamp, mapTown: g.map.town?.buildings?.length ?? 0 };
    let h = 2166136261 >>> 0;
    for (const hs of g.houses ?? []) {
      if (!hs.ruined && !hs.occupants.length && !hs.works) continue;
      h = mix(h, hs.id);
      h = mix(h, (hs.ruined ? 1 : 0) | ((hs.occupants.length ? 1 : 0) << 1) | ((f.known(hs.x, hs.y) ? 1 : 0) << 2) | ((hs.team + 2) << 8));
    }
    P.houses = h;
    let st = 2166136261 >>> 0;
    let gr = 2166136261 >>> 0;
    let n = 0;
    for (const c of g.city ?? []) {
      n += c.list.length;
      st = mix(st, (c.team << 16) ^ c.list.length);
      for (const i of c.list) {
        const lv = c.level[i];
        st = mix(st, (i << 11) | ((c.kind[i] & 31) << 6) | ((lv & 7) << 3));
        if (c.mega?.[i]) st = mix(st, (i << 4) | 9);
        if (c.plot?.[i]) st = mix(st, (c.plot[i] << 10) | ((c.plotW?.[i] ?? 0) << 6) | ((c.plotH?.[i] ?? 0) << 2) | (c.plotStyle?.[i] ?? 0));
        if (!lv) gr = mix(gr, (i << 4) | Math.max(0, Math.min(7, Math.floor((c.timer[i] / 3) | 0))));
      }
    }
    P.cityStruct = st;
    P.cityGrowth = gr;
    P.cityCells = n;
    let bh = 2166136261 >>> 0;
    for (const b of g.buildings ?? []) {
      if (!b.alive) continue;
      bh = mix(bh, b.id);
      bh = mix(bh, (b.team & 7) | ((b.built ? 1 : 0) << 3) | ((g.alwaysVisible(f.team, b) || f.known(b.x, b.y) ? 1 : 0) << 5));
    }
    P.mil = bh;
    return P;
  };
  let prev = null;
  let stampMs = 0;
  wrap(ren, '_townStamp', (o, f, fog) => {
    if (!W.on) return o(f, fog);
    const t0 = performance.now();
    const v = o(f, fog);
    stampMs += performance.now() - t0;
    return v;
  });
  let sub = null;
  for (const [obj, name] of [[ren, '_house3d'], [ren, '_mil3d'], [ren, '_hall3d'], [ren, '_fort3d'], [ren, '_ruin3d'], [ren.towns3d, 'add']]) {
    wrap(obj, name, (o, ...a) => {
      if (!sub) return o(...a);
      const t0 = performance.now();
      const v = o(...a);
      const e = (sub[name] ??= { n: 0, ms: 0 });
      e.n++;
      e.ms += performance.now() - t0;
      return v;
    });
  }
  for (const name of ['_rebuildStaticTown', '_rebuildStaticTrees', '_rebuildStaticNature', '_rebuildStaticProps']) {
    wrap(ren, name, (o, f, rect, list) => {
      if (!W.on) return o(f, rect, list);
      let why = '';
      if (name === '_rebuildStaticTown') {
        const P = parts(f);
        if (prev) why = Object.keys(P).filter((k) => P[k] !== prev[k]).join('+');
        prev = P;
      }
      sub = {};
      const t0 = performance.now();
      const v = o(f, rect, list);
      const ms = performance.now() - t0;
      W.rebuilds.push({ gt: g.time, name: name.replace('_rebuildStatic', ''), ms, why, list: list ? list.length : 0, sub, stampMs, zoom: ren.camera.zoom });
      sub = null;
      stampMs = 0;
      return v;
    });
  }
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
      return W ? { rebuilds: W.rebuilds } : null;
    });
    page = null;
    return origClose(...c);
  };
  return browser;
};

process.on('exit', () => {
  if (statJson) writeFileSync(statJson, `${JSON.stringify({ args: rest, runs })}\n`, 'utf8');
  for (const r of runs) console.log(`Static-Haken Lauf ${r.index}: ${r.stat ? `${r.stat.rebuilds.length} Neuaufbauten` : 'keine Daten'}`);
});

process.argv = [process.argv[0], kiFrames, ...rest];
await import(pathToFileURL(kiFrames).href);
