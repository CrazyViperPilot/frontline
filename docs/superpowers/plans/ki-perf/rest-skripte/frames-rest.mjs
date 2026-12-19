// Paket REST-SPITZEN, Phase 1: startet tools/ki-frames.mjs unverändert (Bildzahlen, Metrik overWork['16.7']) und legt daneben
//  (a) die Rohdaten aller Bilder des Messfensters ab (Teilzeiten von Sim, KI, Renderer, Ebenen, Minimap, HUD je Bild) und
//  (b) auf Wunsch ein CPU-Profil des Messfensters (--rest-prof) samt Zeit-Abgleich (zwei „Brenner“ am Anfang und Ende), damit
//      auswerten-rest.mjs jedem Bild über 16,7 ms seine Funktionen (auch den Müllsammler) zuordnen kann.
// Eigene Schalter (werden vor ki-frames abgetrennt): --rest-out <Präfix> (Pflicht), --rest-prof (Profil), --rest-us <µs> (Abtastabstand, Vorgabe 250).
// Aufruf im Wurzelordner des zu messenden Stands (Playwright über NODE_PATH, Fenster sichtbar, Rechner ruhig):
//   NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/rest-skripte/frames-rest.mjs \
//     --rest-out ../rest-daten/s7 --rest-prof --seeds 7 --runs 1 --stress 20 --mode 3d --duration 150 --no-gc --quiet --json ../rest-daten/s7-k.json
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const take = (name, withVal) => {
  const i = argv.indexOf(`--${name}`);
  if (i < 0) return null;
  const v = withVal ? argv[i + 1] : true;
  argv.splice(i, withVal ? 2 : 1);
  return v;
};
const outPrefix = take('rest-out', true);
const withProf = !!take('rest-prof', false);
const sampleUs = Number(take('rest-us', true)) || 250;
if (!outPrefix) throw new Error('--rest-out <Präfix> fehlt');
const kiFrames = resolve(process.cwd(), 'tools/ki-frames.mjs');

const pw = createRequire(kiFrames)('playwright');
const origLaunch = pw.chromium.launch.bind(pw.chromium);
let runNo = 0;

// Im Browser: stopWindow/startWindow von ki-frames umhängen (Rohbilder sichern, Beginn melden); „Brenner“ für den Zeit-Abgleich.
const INSTALL = () => {
  const K = window.__kiFrames;
  if (!K || window.__rest) return !!window.__rest;
  const R = (window.__rest = { winStart: null, winStop: false, raw: [] });
  window.__restBurn = function restBurnLoop(ms) {
    const t0 = performance.now();
    let x = 1;
    while (performance.now() - t0 < ms) x = Math.sqrt(x + 3.7) + 1;
    return [t0, performance.now(), x];
  };
  const o1 = K.startWindow.bind(K);
  K.startWindow = () => {
    o1();
    R.winStart = performance.now();
  };
  const o2 = K.stopWindow.bind(K);
  K.stopWindow = () => {
    const raw = o2();
    R.winStop = true;
    const r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
    R.raw.push({
      frames: raw.frames.map((f) => ({
        now: r3(f.now), endNow: r3(f.endNow), simMs: r3(f.simMs), renderMs: r3(f.renderMs), steps: f.steps,
        aiMs: r3(f.aiMs), aiThinkCount: f.aiThinkCount, aiCityCount: f.aiCityCount, aiCityPhaseMs: r3(f.aiCityPhaseMs),
        aiSnapMs: r3(f.aiSnapMs), aiStratMs: r3(f.aiStratMs), aiArmyMs: r3(f.aiArmyMs),
        gameMs: r3(f.gameMs), fogMs: r3(f.fogMs), cleanupMs: r3(f.cleanupMs), revealMs: r3(f.revealMs), tick1Ms: r3(f.tick1Ms),
        extraTicksMs: r3(f.extraTicksMs), rendererMs: r3(f.rendererMs), postMs: r3(f.postMs), waysMs: r3(f.waysMs),
        staticMs: r3(f.staticMs), rebuildTownMs: r3(f.rebuildTownMs), rebuildTreesMs: r3(f.rebuildTreesMs),
        rebuildNatureMs: r3(f.rebuildNatureMs), rebuildPropsMs: r3(f.rebuildPropsMs), rebuilds: f.rebuilds,
        minimapMs: r3(f.minimapMs), hudMs: r3(f.hudMs),
        layers: f.layers ? Object.fromEntries(Object.entries(f.layers).map(([k, v]) => [k, r3(v)])) : null,
        gameTime: r3(f.gameTime), gameStep: f.gameStep,
      })),
      memSamples: raw.memSamples,
    });
    return raw;
  };
  return true;
};

pw.chromium.launch = async (...a) => {
  const browser = await origLaunch(...a);
  const idx = ++runNo;
  const base = `${outPrefix}-lauf${idx}`;
  let page = null;
  let timer = null;
  let busy = false;
  let cdp = null;
  let profOn = false;
  let burnA = null;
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
        if (!ready) {
          ready = !!(await ev(INSTALL));
          return;
        }
        if (withProf && !profOn && !busy) {
          const st = await ev(() => window.__rest.winStart);
          if (st === null) return;
          profOn = true;
          busy = true;
          try {
            cdp = await page.context().newCDPSession(page);
            await cdp.send('Profiler.enable');
            await cdp.send('Profiler.setSamplingInterval', { interval: sampleUs });
            await cdp.send('Profiler.start');
          } finally {
            busy = false;
          }
          burnA = await ev(() => window.__restBurn(40));
        }
      }, 100);
      return page;
    };
    return ctx;
  };
  const origClose = browser.close.bind(browser);
  browser.close = async (...c) => {
    clearInterval(timer);
    while (busy) await new Promise((r) => setTimeout(r, 20));
    try {
      if (profOn && cdp) {
        const burnB = await ev(() => window.__restBurn(40));
        const { profile } = await cdp.send('Profiler.stop');
        writeFileSync(`${base}.cpuprofile`, JSON.stringify(profile), 'utf8');
        writeFileSync(`${base}-sync.json`, JSON.stringify({ burnA, burnB, sampleUs }), 'utf8');
      }
      const raw = await ev(() => window.__rest?.raw ?? null);
      if (raw) writeFileSync(`${base}-frames.json`, JSON.stringify({ args: argv, windows: raw }), 'utf8');
      console.log(`Rest-Haken Lauf ${idx}: ${raw ? raw.map((w) => w.frames.length).join('+') : 'keine'} Bilder${profOn ? ', Profil gesichert' : ''} -> ${base}-*`);
    } catch (e) {
      console.log(`Rest-Haken Lauf ${idx}: Fehler beim Sichern: ${e.message}`);
    }
    page = null;
    return origClose(...c);
  };
  return browser;
};

process.argv = [process.argv[0], kiFrames, ...argv];
await import(pathToFileURL(kiFrames).href);
