// Paket „Vergleich“: startet tools/ki-frames.mjs des aktuellen Ordners unverändert und zählt nebenbei die
// Shader-Programme von three.js (renderer.info.programs) – das Werkzeug selbst erfasst sie nicht.
// Dazu wird nur chromium.launch von Playwright umhüllt: alle 5 s eine kurze Abfrage (Spielzeit, Programmzahl,
// Vorwärmen fertig?), am Ende vor dem Schließen zusätzlich die Programmschlüssel, die seit Beginn neu sind.
//
// Aufruf im Wurzelordner des zu messenden Stands (A oder B), Argumente wie ki-frames plus --prog-json:
//   NODE_PATH=C:/Users/daniel/pw/node_modules node <pfad>/frames-programme.mjs --seeds 7,3,11 --runs 1 \
//     --stress 20 --mode 3d --duration 120 --json ../vgl/a1-3d.json --prog-json ../vgl/a1-3d-prog.json
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const pi = argv.indexOf('--prog-json');
const progJson = pi >= 0 ? argv[pi + 1] : null;
const rest = pi >= 0 ? [...argv.slice(0, pi), ...argv.slice(pi + 2)] : argv;
const kiFrames = resolve(process.cwd(), 'tools/ki-frames.mjs');

const pw = createRequire(kiFrames)('playwright');
const runs = [];
const origLaunch = pw.chromium.launch.bind(pw.chromium);

const PROBE = (withKeys) => {
  const s = window.__frontline?.session?.();
  const info = s?.renderer?.gl?.info;
  if (!s || !info?.programs) return null;
  return {
    t: performance.now(),
    gameTime: s.game?.time ?? null,
    stress: !!s.stress,
    prewarmDone: s.renderer.prewarm ? !!s.renderer.prewarm.done : null,
    programs: info.programs.length,
    keys: withKeys ? info.programs.map((p) => p.cacheKey) : undefined,
  };
};

pw.chromium.launch = async (...a) => {
  const browser = await origLaunch(...a);
  const run = { index: runs.length + 1, samples: [], first: null, end: null, newKeys: [] };
  runs.push(run);
  let page = null;
  let timer = null;
  let busy = false;
  const take = async (withKeys) => {
    if (!page || busy) return null;
    busy = true;
    try {
      return await page.evaluate(PROBE, withKeys);
    } catch {
      return null;
    } finally {
      busy = false;
    }
  };
  const tick = async () => {
    const smp = await take(false);
    if (!smp) return;
    // Beginn = erste Abfrage nach dem Vorspulen (stress bereit) und, falls vorhanden, nach dem Vorwärmen
    if (!run.first && smp.stress && smp.prewarmDone !== false) {
      const full = await take(true);
      if (full) run.first = full;
    }
    run.samples.push({ gameMin: smp.gameTime != null ? +(smp.gameTime / 60).toFixed(3) : null, programs: smp.programs, prewarmDone: smp.prewarmDone });
  };
  const origNewContext = browser.newContext.bind(browser);
  browser.newContext = async (...c) => {
    const ctx = await origNewContext(...c);
    const origNewPage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...p) => {
      page = await origNewPage(...p);
      timer = setInterval(tick, 5000);
      return page;
    };
    return ctx;
  };
  const origClose = browser.close.bind(browser);
  browser.close = async (...c) => {
    clearInterval(timer);
    while (busy) await new Promise((r) => setTimeout(r, 20));
    const end = await take(true);
    if (end) {
      run.end = { gameMin: +(end.gameTime / 60).toFixed(3), programs: end.programs };
      const before = new Set(run.first?.keys ?? []);
      run.newKeys = end.keys.filter((k) => !before.has(k)).map((k) => k.slice(0, 300));
    }
    if (run.first) run.first = { gameMin: +(run.first.gameTime / 60).toFixed(3), programs: run.first.programs, prewarmDone: run.first.prewarmDone };
    page = null;
    return origClose(...c);
  };
  return browser;
};

process.on('exit', () => {
  if (progJson) writeFileSync(progJson, `${JSON.stringify({ args: rest, runs }, null, 2)}\n`, 'utf8');
  for (const r of runs) {
    console.log(`Programme Lauf ${r.index}: Beginn ${r.first?.programs ?? '–'} (Min ${r.first?.gameMin ?? '–'}) → Ende ${r.end?.programs ?? '–'} (Min ${r.end?.gameMin ?? '–'}), neu ${r.newKeys.length}`);
  }
});

process.argv = [process.argv[0], kiFrames, ...rest];
await import(pathToFileURL(kiFrames).href);
