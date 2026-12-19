// Paket STATIC, Phase 1d: startet tools/ki-frames.mjs unverändert und hängt Zeitnehmer an Town3D (setOf, add) und die Familien (geometry), um
// teure Aufrufe von towns3d.add auf neue Geometrie bzw. neue/vergrößerte Instanzsätze zurückzuführen (auswerten-keys.mjs).
// Aufruf im Wurzelordner des zu messenden Stands (Playwright über NODE_PATH, Fenster sichtbar, Rechner ruhig):
//   NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/static-skripte/frames-keys.mjs \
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

// Läuft im Browser: Zeitnehmer an towns3d.setOf (Satz neu angelegt oder verdoppelt) und an fam.geometry der Gebäudefamilien (Geometrie neu gebaut =
// Zwischenspeicher-Fehlgriff) sowie an towns3d.add; festgehalten wird jeder Aufruf über 0,5 ms mit Art, Schlüssel und Ursache.
const INSTALL = async () => {
  if (window.__stat) return true;
  const s = window.__frontline?.session?.();
  const ren = s?.renderer;
  if (!ren?._sc || !s.game || !ren.towns3d) return false;
  const T = await import('/js/render3d/town3d.js');
  const g = ren.game;
  const W = (window.__stat = { on: false, ev: [], adds: 0, addMs: 0, geoCalls: 0, geoMs: 0, setCalls: 0 });
  let inAdd = null;
  const tw = ren.towns3d;
  const oSet = tw.setOf.bind(tw);
  tw.setOf = (id, fam, geo, need, ...r) => {
    if (!W.on) return oSet(id, fam, geo, need, ...r);
    const had = tw.sets.get(id);
    const t0 = performance.now();
    const v = oSet(id, fam, geo, need, ...r);
    const ms = performance.now() - t0;
    W.setCalls++;
    if (ms > 0.3 || !had || (had && need > had.cap)) W.ev.push({ gt: g.time, t: 'setOf', ms, id, neu: !had, wachstum: !!had && need > had.cap, cap: had ? had.cap : 0, need });
    return v;
  };
  for (const fam of Object.values(T.FAMILIES ?? {})) {
    if (typeof fam.geometry !== 'function') continue;
    const o = fam.geometry.bind(fam);
    fam.geometry = (b, coarse) => {
      if (!W.on) return o(b, coarse);
      const t0 = performance.now();
      const v = o(b, coarse);
      const ms = performance.now() - t0;
      W.geoCalls++;
      W.geoMs += ms;
      if (ms > 0.3) W.ev.push({ gt: g.time, t: 'geometry', ms, fam: fam.name, key: String(fam.key?.(b)), coarse: !!coarse });
      return v;
    };
  }
  const oAdd = tw.add.bind(tw);
  tw.add = (...a) => {
    if (!W.on) return oAdd(...a);
    const t0 = performance.now();
    const v = oAdd(...a);
    const ms = performance.now() - t0;
    W.adds++;
    W.addMs += ms;
    if (ms > 1) W.ev.push({ gt: g.time, t: 'add', ms, kind: a[0]?.kind, ck: a[0]?.ck, level: a[0]?.level });
    return v;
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
      return W ? { ev: W.ev, adds: W.adds, addMs: W.addMs, geoCalls: W.geoCalls, geoMs: W.geoMs, setCalls: W.setCalls } : null;
    });
    page = null;
    return origClose(...c);
  };
  return browser;
};

process.on('exit', () => {
  if (statJson) writeFileSync(statJson, `${JSON.stringify({ args: rest, runs })}\n`, 'utf8');
  for (const r of runs) console.log(`Static-Haken Lauf ${r.index}: ${r.stat ? `${r.stat.ev.length} Ereignisse` : 'keine Daten'}`);
});

process.argv = [process.argv[0], kiFrames, ...rest];
await import(pathToFileURL(kiFrames).href);
