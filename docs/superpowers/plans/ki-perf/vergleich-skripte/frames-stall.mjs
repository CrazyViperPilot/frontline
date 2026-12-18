// Paket „Vergleich“: startet tools/ki-frames.mjs des aktuellen Ordners unverändert und zeichnet nebenbei lange Bilder
// aus Sicht des Browsers auf, um den verbleibenden Bildabstand von ~100 ms einzuordnen:
//   - PerformanceObserver „long-animation-frame“ (LoAF): Dauer, blockierende Zeit, Beginn von Rendern und Stil/Layout,
//     beteiligte Skripte (Aufrufer, Datei, Funktion, Dauer) – zeigt, ob der Hauptfaden beschäftigt war;
//   - PerformanceObserver „longtask“: lange Aufgaben außerhalb von Bildern;
//   - eigene rAF-Kette: Bildabstände > 50 ms mit Zeit seit dem Laden der Seite (performance.now);
//   - alle 5 s ein Paar (performance.now, Spielzeit) zum Umrechnen.
// Liegt in einem langen Bildabstand weder ein LoAF mit Skriptzeit noch eine lange Aufgabe, war der Hauptfaden frei:
// dann wartete er auf Compositor/GPU-Prozess (oder das System).
//
// Aufruf im Wurzelordner des zu messenden Stands, Argumente wie ki-frames plus --stall-json:
//   NODE_PATH=C:/Users/daniel/pw/node_modules node <pfad>/frames-stall.mjs --seeds 7 --runs 1 --stress 20 \
//     --mode 3d --duration 120 --no-gc --json ../vgl/b-stall.json --stall-json ../vgl/b-stall-loaf.json
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const si = argv.indexOf('--stall-json');
const stallJson = si >= 0 ? argv[si + 1] : null;
const rest = si >= 0 ? [...argv.slice(0, si), ...argv.slice(si + 2)] : argv;
const kiFrames = resolve(process.cwd(), 'tools/ki-frames.mjs');

const pw = createRequire(kiFrames)('playwright');
const runs = [];
const origLaunch = pw.chromium.launch.bind(pw.chromium);

// Läuft in jeder Seite vor deren Skripten
const INIT = () => {
  const rec = { loaf: [], longtask: [], gaps: [], supported: [] };
  window.__vglStall = rec;
  const types = PerformanceObserver.supportedEntryTypes ?? [];
  rec.supported = types.filter((t) => t === 'long-animation-frame' || t === 'longtask');
  if (types.includes('long-animation-frame')) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.duration < 50) continue;
        rec.loaf.push({
          start: +e.startTime.toFixed(1),
          dur: +e.duration.toFixed(1),
          blocking: +(e.blockingDuration ?? 0).toFixed(1),
          renderStart: +(e.renderStart ?? 0).toFixed(1),
          styleLayoutStart: +(e.styleAndLayoutStart ?? 0).toFixed(1),
          scripts: (e.scripts ?? []).map((sc) => ({
            invoker: sc.invoker,
            type: sc.invokerType,
            src: (sc.sourceURL ?? '').split('/').slice(-2).join('/'),
            fn: sc.sourceFunctionName,
            dur: +sc.duration.toFixed(1),
            forcedLayout: +(sc.forcedStyleAndLayoutDuration ?? 0).toFixed(1),
          })),
        });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  }
  if (types.includes('longtask')) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) rec.longtask.push({ start: +e.startTime.toFixed(1), dur: +e.duration.toFixed(1), name: e.name });
    }).observe({ type: 'longtask', buffered: true });
  }
  let last = null;
  const step = (t) => {
    if (last !== null && t - last > 50) rec.gaps.push({ at: +last.toFixed(1), gap: +(t - last).toFixed(1) });
    last = t;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

const PROBE = () => {
  const s = window.__frontline?.session?.();
  return { t: performance.now(), gameTime: s?.game?.time ?? null };
};
const COLLECT = () => window.__vglStall ?? null;

pw.chromium.launch = async (...a) => {
  const browser = await origLaunch(...a);
  const run = { index: runs.length + 1, map: [], stall: null };
  runs.push(run);
  let page = null;
  let timer = null;
  let busy = false;
  const ev = async (fn) => {
    if (!page || busy) return null;
    busy = true;
    try {
      return await page.evaluate(fn);
    } catch {
      return null;
    } finally {
      busy = false;
    }
  };
  const origNewContext = browser.newContext.bind(browser);
  browser.newContext = async (...c) => {
    const ctx = await origNewContext(...c);
    await ctx.addInitScript(INIT);
    const origNewPage = ctx.newPage.bind(ctx);
    ctx.newPage = async (...p) => {
      page = await origNewPage(...p);
      timer = setInterval(async () => {
        const m = await ev(PROBE);
        if (m && m.gameTime != null) run.map.push(m);
      }, 5000);
      return page;
    };
    return ctx;
  };
  const origClose = browser.close.bind(browser);
  browser.close = async (...c) => {
    clearInterval(timer);
    while (busy) await new Promise((r) => setTimeout(r, 20));
    const m = await ev(PROBE);
    if (m && m.gameTime != null) run.map.push(m);
    run.stall = await ev(COLLECT);
    page = null;
    return origClose(...c);
  };
  return browser;
};

// performance.now → Spielminute, linear zwischen den Stützstellen (außerhalb: nächste Stützstelle fortgeschrieben)
function toGameMin(map, t) {
  if (!map.length) return null;
  let a = map[0];
  let b = map[map.length - 1];
  for (let i = 1; i < map.length; i++) {
    if (map[i].t >= t) {
      a = map[i - 1];
      b = map[i];
      break;
    }
  }
  const rate = b.t > a.t ? (b.gameTime - a.gameTime) / (b.t - a.t) : 0;
  return +((a.gameTime + (t - a.t) * rate) / 60).toFixed(3);
}

process.on('exit', () => {
  for (const r of runs) {
    const st = r.stall;
    if (!st) continue;
    for (const g of st.gaps) g.gameMin = toGameMin(r.map, g.at);
    for (const l of st.loaf) l.gameMin = toGameMin(r.map, l.start);
    for (const l of st.longtask) l.gameMin = toGameMin(r.map, l.start);
  }
  if (stallJson) writeFileSync(stallJson, `${JSON.stringify({ args: rest, runs }, null, 2)}\n`, 'utf8');
  for (const r of runs) {
    const st = r.stall;
    if (!st) {
      console.log(`Stall-Sonde Lauf ${r.index}: keine Daten`);
      continue;
    }
    const big = st.gaps.filter((g) => g.gap > 75);
    console.log(`Stall-Sonde Lauf ${r.index}: unterstützt ${st.supported.join(',') || '–'}; rAF-Abstände > 50 ms ${st.gaps.length}, > 75 ms ${big.length}; LoAF ≥ 50 ms ${st.loaf.length}; longtask ${st.longtask.length}`);
    for (const g of big) {
      const near = st.loaf.filter((l) => l.start <= g.at + g.gap && l.start + l.dur >= g.at);
      const lt = st.longtask.filter((l) => l.start <= g.at + g.gap && l.start + l.dur >= g.at);
      const sc = near.flatMap((l) => l.scripts).map((s) => `${s.fn || s.invoker}@${s.src}:${s.dur}`).join(', ');
      console.log(`  ${(g.at / 1000).toFixed(1)} s nach Laden (Min ${g.gameMin}): ${g.gap} ms; LoAF ${near.map((l) => `${l.dur}/${l.blocking}`).join(' ') || '–'}; longtask ${lt.map((l) => l.dur).join(' ') || '–'}; Skripte ${sc || '–'}`);
    }
  }
});

process.argv = [process.argv[0], kiFrames, ...rest];
await import(pathToFileURL(kiFrames).href);
