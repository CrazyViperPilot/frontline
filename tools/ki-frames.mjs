// Messwerkzeug Bild- und Framezeiten (Arbeitspaket „Bild“, Plan ki-performance.md):
// Startet das Spiel lokal im Browser über tools/smoke.mjs (openGame), nutzt den vorhandenen Haken loop.onFrame und
// ergänzt rein temporäre Browser-Instrumentierung (keine Änderungen am produktiven Spielcode) zur Trennung von
// KI-Berechnung (Stadt-KI, Lagebild, Strategie, Armee), normaler Simulation (game.update, Nebel, revealAll),
// Rendering (3D-Ebenen aus PerfMeter, statischer Cache, Ways3D, Post3D, Minimap, HUD), Garbage Collection (CDP-Trace),
// nachgeholten Simulationsticks (steps >= 2) und sonstiger Hintergrundarbeit (Compositor/VSync/Software-WebGL-GPU-Stau).
//
// Modi (--mode):
//   3d         unveränderter 3D-Renderpfad (Hardware-WebGL auf GPU-Rechnern; Software-WebGL im Container)
//   3d-cpu     volle 3D-CPU-Vorbereitung im Browser bei 60 Hz (gl.render/clear/clearDepth als No-Op nur im Testbrowser)
//   strategic  eingebaute Lagekarte (minimap.strategic = true, kein WebGL, 100 % unveränderter Spielpfad bei 60 Hz)
//   combo      zuerst --sw-sec s unverändertes 3D (z. B. Software-WebGL-Bestandsaufnahme), danach 3d-cpu über --windows
//
// Aufruf (im Repo-Wurzelordner):
//   node tools/ki-frames.mjs --seed 7 --stress 20 --mode 3d --duration 20
//   node tools/ki-frames.mjs --seeds 7,3,11 --runs 3 --stress 20 --mode combo --sw-sec 15 --windows 20,25,29.5 --duration 30 --json /tmp/bild.json
//   node tools/ki-frames.mjs --seed 7 --stress 20 --mode 3d-cpu --windows 20 --duration 600 --json /tmp/bild-voll.json
//   node tools/ki-frames.mjs --seed 7 --stress 20 --mode strategic --duration 30
//
// Braucht Playwright mit Chromium (wie tools/smoke.mjs; bei globalem/externem Playwright ggf. NODE_PATH setzen).
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openGame, serve, DEVICES } from './smoke.mjs';
import { createRequire } from 'node:module';

export const SOFTWARE_GL_RE = /SwiftShader|llvmpipe|Softpipe|Software|Subzero|Mesa OffScreen|Basic Render Driver/i;

/** Playwright laden (lokales Paket oder über NODE_PATH/global). */
async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    return createRequire(import.meta.url)('playwright');
  }
}

/**
 * Spiel mit Hardware-GPU öffnen: eigenes Fenster (headed) mit D3D11-ANGLE, damit der Browser die echte Grafikkarte nutzt.
 * Gleiche Schnittstelle wie openGame aus tools/smoke.mjs ({ page, browser, errors, run, close }).
 * start=false: im Startmenü bleiben (?stress= spult direkt vor).
 */
async function openGameHw({ seed = 7, query = '', start = false, device = 'desktop' } = {}) {
  const { chromium, devices } = await loadPlaywright();
  const { srv, port } = await serve();
  const browser = await chromium.launch({
    headless: false,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
  });
  let ctx = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
  if (DEVICES[device]) {
    const { defaultBrowserType, ...d } = typeof DEVICES[device] === 'string' ? devices[DEVICES[device]] : DEVICES[device];
    ctx = d;
  }
  const page = await (await browser.newContext(ctx)).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`Seite: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_(TUNNEL|NAME|INTERNET|PROXY|CONNECTION)/.test(m.text())) errors.push(`Konsole: ${m.text()}`);
  });
  const cls = /(^|&)device=/.test(query) ? '' : `&device=${device}`;
  await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${seed}${cls}${query ? '&' + query : ''}`);
  await page.waitForTimeout(1000);
  if (start) {
    await page.click('button.primary', { timeout: 15000 });
    await page.waitForFunction(() => window.__frontline?.session()?.game);
    await page.waitForTimeout(1500);
  }
  return {
    page,
    browser,
    errors,
    run: (fn, arg) => page.evaluate(fn, arg),
    close: async () => {
      await browser.close();
      srv.close();
    },
  };
}

/** Zahl mit d Nachkommastellen, deutsch (Komma). */
const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');

/** Perzentil (0..1) aus einer aufsteigend sortierten Zahlenliste. */
export function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

/** Grundstatistik (n, mean, p50, p95, p99, max, sum) für eine Zahlenreihe. */
export function statsOf(values) {
  const n = values.length;
  if (!n) return { n: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0, sum: 0 };
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  const s = [...values].sort((a, b) => a - b);
  return { n, mean: sum / n, p50: pct(s, 0.5), p95: pct(s, 0.95), p99: pct(s, 0.99), max: s[n - 1], sum };
}

/** Zählt Werte strikt über jeder Schwelle (absolut und Anteil in %). */
function thresholds(values, limits = [16.7, 20, 25, 50, 100]) {
  const n = values.length || 1;
  const out = {};
  for (const lim of limits) {
    let c = 0;
    for (let i = 0; i < values.length; i++) if (values[i] > lim) c++;
    out[String(lim)] = { count: c, pct: (c * 100) / n };
  }
  return out;
}

/** Befehlszeile lesen. */
export function parseArgs(argv) {
  const get = (name, def = null) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 && i + 1 < argv.length ? argv[i + 1] : def;
  };
  const has = (name) => argv.includes(`--${name}`);
  const seedsRaw = get('seeds', null);
  const seeds = seedsRaw ? seedsRaw.split(',').map((s) => Number.parseInt(s, 10)).filter(Number.isFinite) : [Number.parseInt(get('seed', '7'), 10) || 7];
  const stress = Math.max(1, Math.min(30, Number.parseInt(get('stress', '20'), 10) || 20));
  const winRaw = get('windows', null);
  const windows = winRaw ? winRaw.split(',').map(Number).filter(Number.isFinite).sort((a, b) => a - b) : [stress];
  return {
    seeds,
    runs: Math.max(1, Number.parseInt(get('runs', '1'), 10) || 1),
    stress,
    mode: get('mode', '3d'),
    duration: Math.max(2, Number(get('duration', '30')) || 30),
    swSec: Math.max(3, Number(get('sw-sec', '15')) || 15),
    windows,
    detail: get('detail', null),
    shadows: get('shadows', null),
    camera: get('camera', 'home'),
    device: get('device', 'desktop'),
    gc: !has('no-gc'),
    json: get('json', null),
    timeoutSec: Math.max(60, Number(get('timeout', '300')) || 300),
    launch: get('launch', 'hw'),
    quiet: has('quiet'),
  };
}

/**
 * Temporäre Instrumentierung im Testbrowser installieren. Verändert keine Dateien; hängt sich an den vorhandenen
 * Haken session.loop.onFrame und misst KI-, Simulations-, 3D-CPU-, Minimap- und HUD-Anteile je Frame und je Tick.
 */
async function installInstrumentation(page) {
  await page.evaluate(() => {
    const s = window.__frontline?.session?.();
    if (!s) throw new Error('Keine laufende Sitzung unter window.__frontline.session()');
    if (window.__kiFrames) return;

    // Vorhandenen PerfMeter-Haken beibehalten und erweitern
    const origOnFrame = s.loop.onFrame;
    const perfMeter = s.renderer.perf;
    const state = {
      active: false,
      prevNow: null,
      frames: [],
      ticks: [],
      memSamples: [],
      lastMemAt: 0,
      // Akkumulatoren für den laufenden Frame
      cur: null,
      // Aktueller Tick (wird über ai[0..3].update, game.update, fog[0].revealAll befüllt)
      tick: null,
      // Originale WebGL-Methoden für optionales 3d-cpu-Umschalten
      glOrig: {
        render: s.renderer.gl.render.bind(s.renderer.gl),
        clear: s.renderer.gl.clear.bind(s.renderer.gl),
        clearDepth: s.renderer.gl.clearDepth.bind(s.renderer.gl),
      },
      glStubbed: false,
      rebuildsPrev: { ...(s.renderer._sc?.rebuilds ?? { trees: 0, nature: 0, town: 0, props: 0 }) },
      // Vorherige PerfMeter-Frame-Länge zum Ablesen der Ebenenzeiten
      lastPerfFrame: null,
    };

    const freshCur = () => ({
      aiMs: 0,
      aiThinkCount: 0,
      aiCityCount: 0,
      aiCityPhaseMs: 0,
      aiSnapMs: 0,
      aiStratMs: 0,
      aiArmyMs: 0,
      aiTeams: [],
      gameMs: 0,
      fogMs: 0,
      cleanupMs: 0,
      revealMs: 0,
      tickList: [],
      rendererMs: 0,
      postMs: 0,
      waysMs: 0,
      staticMs: 0,
      rebuildTownMs: 0,
      rebuildTreesMs: 0,
      rebuildNatureMs: 0,
      rebuildPropsMs: 0,
      minimapMs: 0,
      hudMs: 0,
      layers: null,
    });

    const freshTick = () => ({
      aiMs: 0,
      aiThinkCount: 0,
      aiCityCount: 0,
      aiCityPhaseMs: 0,
      aiSnapMs: 0,
      aiStratMs: 0,
      aiArmyMs: 0,
      aiTeams: [],
      gameMs: 0,
      fogMs: 0,
      cleanupMs: 0,
      revealMs: 0,
      tStart: performance.now(),
    });

    state.cur = freshCur();

    const cityCellCount = () => {
      let n = 0;
      for (const c of s.game.city ?? []) n += c.list?.length ?? 0;
      return n;
    };

    const ensureTick = () => {
      if (!state.tick) state.tick = freshTick();
      return state.tick;
    };

    // 1) KI-Instanzen instrumentieren: update(), think(), snapshot(), strategize()
    for (const a of s.ai) {
      const origUpdate = a.update.bind(a);
      const origThink = a.think.bind(a);
      const origSnap = a.snapshot.bind(a);
      const origStrat = a.strategize.bind(a);

      let thinkT0 = 0;
      let snapT0 = 0;
      let snapT1 = 0;
      let stratT0 = 0;
      let stratT1 = 0;
      let cityRan = false;
      let inThink = false;

      a.snapshot = function wrappedSnapshot() {
        const t0 = performance.now();
        if (inThink) {
          snapT0 = t0;
          // In ai.js setzt think() cityTimer = 0 genau dann, wenn aiCity in diesem Schritt lief
          cityRan = this.cityTimer === 0;
        }
        const res = origSnap();
        if (inThink) snapT1 = performance.now();
        return res;
      };

      a.strategize = function wrappedStrategize(snap) {
        if (inThink) stratT0 = performance.now();
        const res = origStrat(snap);
        if (inThink) stratT1 = performance.now();
        return res;
      };

      a.think = function wrappedThink() {
        inThink = true;
        cityRan = false;
        thinkT0 = performance.now();
        snapT0 = snapT1 = stratT0 = stratT1 = thinkT0;
        try {
          return origThink();
        } finally {
          const end = performance.now();
          inThink = false;
          if (state.active) {
            const tk = ensureTick();
            const cityPhase = Math.max(0, snapT0 - thinkT0);
            const snapMs = Math.max(0, snapT1 - snapT0);
            const stratMs = Math.max(0, stratT1 - stratT0);
            const armyMs = Math.max(0, end - stratT1);
            tk.aiThinkCount++;
            if (cityRan) tk.aiCityCount++;
            tk.aiCityPhaseMs += cityPhase;
            tk.aiSnapMs += snapMs;
            tk.aiStratMs += stratMs;
            tk.aiArmyMs += armyMs;
            tk.aiTeams.push(this.team);
          }
        }
      };

      a.update = function wrappedUpdate(dt) {
        if (!state.active) return origUpdate(dt);
        const tk = ensureTick();
        const t0 = performance.now();
        try {
          return origUpdate(dt);
        } finally {
          tk.aiMs += performance.now() - t0;
        }
      };
    }

    // 2) Spiel-Simulation instrumentieren: game.update, fog[t].update, game.cleanup, fog[0].revealAll
    for (const fg of s.game.fog ?? []) {
      const origFogUp = fg.update.bind(fg);
      fg.update = function wrappedFogUpdate(g, t) {
        if (!state.active) return origFogUp(g, t);
        const t0 = performance.now();
        try {
          return origFogUp(g, t);
        } finally {
          if (state.tick) state.tick.fogMs += performance.now() - t0;
        }
      };
    }
    const origReveal = s.game.fog?.[0]?.revealAll?.bind(s.game.fog[0]);
    if (origReveal) {
      s.game.fog[0].revealAll = function wrappedReveal() {
        if (!state.active) return origReveal();
        const t0 = performance.now();
        try {
          return origReveal();
        } finally {
          const dt = performance.now() - t0;
          if (state.cur) state.cur.revealMs += dt;
          if (state.ticks.length) state.ticks[state.ticks.length - 1].revealMs += dt;
        }
      };
    }
    const origCleanup = s.game.cleanup.bind(s.game);
    s.game.cleanup = function wrappedCleanup() {
      if (!state.active) return origCleanup();
      const t0 = performance.now();
      try {
        return origCleanup();
      } finally {
        if (state.tick) state.tick.cleanupMs += performance.now() - t0;
      }
    };
    const origGameUpdate = s.game.update.bind(s.game);
    s.game.update = function wrappedGameUpdate(dt) {
      if (!state.active) return origGameUpdate(dt);
      const tk = ensureTick();
      const t0 = performance.now();
      try {
        return origGameUpdate(dt);
      } finally {
        tk.gameMs += performance.now() - t0;
        const total = tk.aiMs + tk.gameMs;
        const rec = {
          step: s.game.steps,
          gameTime: s.game.time,
          aiMs: tk.aiMs,
          aiThinkCount: tk.aiThinkCount,
          aiCityCount: tk.aiCityCount,
          aiCityPhaseMs: tk.aiCityPhaseMs,
          aiSnapMs: tk.aiSnapMs,
          aiStratMs: tk.aiStratMs,
          aiArmyMs: tk.aiArmyMs,
          aiTeams: tk.aiTeams,
          gameMs: tk.gameMs,
          fogMs: tk.fogMs,
          cleanupMs: tk.cleanupMs,
          revealMs: 0,
          totalMs: total,
        };
        state.ticks.push(rec);
        const c = state.cur;
        c.aiMs += tk.aiMs;
        c.aiThinkCount += tk.aiThinkCount;
        c.aiCityCount += tk.aiCityCount;
        c.aiCityPhaseMs += tk.aiCityPhaseMs;
        c.aiSnapMs += tk.aiSnapMs;
        c.aiStratMs += tk.aiStratMs;
        c.aiArmyMs += tk.aiArmyMs;
        if (tk.aiTeams.length) c.aiTeams.push(...tk.aiTeams);
        c.gameMs += tk.gameMs;
        c.fogMs += tk.fogMs;
        c.cleanupMs += tk.cleanupMs;
        c.tickList.push(total);
        state.tick = null;
      }
    };

    // 3) Rendering, Minimap, HUD, Post3D, Ways3D und statische Cache-Neuaufbauten instrumentieren
    const r = s.renderer;
    const origRender = r.render.bind(r);
    r.render = function wrappedRender(view) {
      if (!state.active) return origRender(view);
      const t0 = performance.now();
      try {
        return origRender(view);
      } finally {
        state.cur.rendererMs += performance.now() - t0;
      }
    };
    if (r.post3d?.end) {
      const origPostEnd = r.post3d.end.bind(r.post3d);
      r.post3d.end = function wrappedPostEnd(...args) {
        if (!state.active) return origPostEnd(...args);
        const t0 = performance.now();
        try {
          return origPostEnd(...args);
        } finally {
          state.cur.postMs += performance.now() - t0;
        }
      };
    }
    if (r.ways3d?.update) {
      const origWays = r.ways3d.update.bind(r.ways3d);
      r.ways3d.update = function wrappedWays(...args) {
        if (!state.active) return origWays(...args);
        const t0 = performance.now();
        try {
          return origWays(...args);
        } finally {
          state.cur.waysMs += performance.now() - t0;
        }
      };
    }
    for (const [fnName, field] of [
      ['_rebuildStaticTrees', 'rebuildTreesMs'],
      ['_rebuildStaticNature', 'rebuildNatureMs'],
      ['_rebuildStaticTown', 'rebuildTownMs'],
      ['_rebuildStaticProps', 'rebuildPropsMs'],
    ]) {
      if (typeof r[fnName] === 'function') {
        const origFn = r[fnName].bind(r);
        r[fnName] = function wrappedRebuild(...args) {
          if (!state.active) return origFn(...args);
          const t0 = performance.now();
          try {
            return origFn(...args);
          } finally {
            const dt = performance.now() - t0;
            state.cur.staticMs += dt;
            state.cur[field] += dt;
          }
        };
      }
    }
    const origMinimap = s.minimap.render.bind(s.minimap);
    s.minimap.render = function wrappedMinimap() {
      if (!state.active) return origMinimap();
      const t0 = performance.now();
      try {
        return origMinimap();
      } finally {
        state.cur.minimapMs += performance.now() - t0;
      }
    };
    const origHud = s.hud.update.bind(s.hud);
    s.hud.update = function wrappedHud(force) {
      if (!state.active) return origHud(force);
      const t0 = performance.now();
      try {
        return origHud(force);
      } finally {
        state.cur.hudMs += performance.now() - t0;
      }
    };

    // 4) Vorhandenen loop.onFrame-Haken erweitern
    s.loop.onFrame = (f) => {
      const endNow = performance.now();
      origOnFrame?.(f);
      if (!state.active) {
        state.cur = freshCur();
        state.tick = null;
        return;
      }
      const gap = state.prevNow === null ? null : f.now - state.prevNow;
      state.prevNow = f.now;
      const c = state.cur;

      // Letzten Eintrag des PerfMeter ablesen (Ebenenzeiten)
      let layers = null;
      if (perfMeter?.frames?.length) {
        const last = perfMeter.frames[perfMeter.frames.length - 1];
        if (last && last !== state.lastPerfFrame) {
          state.lastPerfFrame = last;
          layers = {};
          for (const [k, v] of last.layers) layers[k] = v;
        }
      }

      const rbNow = s.renderer._sc?.rebuilds ?? { trees: 0, nature: 0, town: 0, props: 0 };
      const rebuilds = {
        trees: rbNow.trees - state.rebuildsPrev.trees,
        nature: rbNow.nature - state.rebuildsPrev.nature,
        town: rbNow.town - state.rebuildsPrev.town,
        props: rbNow.props - state.rebuildsPrev.props,
      };
      state.rebuildsPrev = { ...rbNow };

      const tick1Ms = c.tickList.length ? c.tickList[0] : 0;
      const extraTicksMs = c.tickList.length > 1 ? c.tickList.slice(1).reduce((a, b) => a + b, 0) : 0;

      state.frames.push({
        now: f.now,
        endNow,
        gap,
        simMs: f.simMs,
        steps: f.steps,
        renderMs: f.renderMs,
        renderErrors: f.renderErrors ?? 0,
        aiMs: c.aiMs,
        aiThinkCount: c.aiThinkCount,
        aiCityCount: c.aiCityCount,
        aiCityPhaseMs: c.aiCityPhaseMs,
        aiSnapMs: c.aiSnapMs,
        aiStratMs: c.aiStratMs,
        aiArmyMs: c.aiArmyMs,
        aiTeams: c.aiTeams,
        gameMs: c.gameMs,
        fogMs: c.fogMs,
        cleanupMs: c.cleanupMs,
        revealMs: c.revealMs,
        tick1Ms,
        extraTicksMs,
        rendererMs: c.rendererMs,
        postMs: c.postMs,
        waysMs: c.waysMs,
        staticMs: c.staticMs,
        rebuildTownMs: c.rebuildTownMs,
        rebuildTreesMs: c.rebuildTreesMs,
        rebuildNatureMs: c.rebuildNatureMs,
        rebuildPropsMs: c.rebuildPropsMs,
        rebuilds,
        minimapMs: c.minimapMs,
        hudMs: c.hudMs,
        layers,
        gameTime: s.game.time,
        gameStep: s.game.steps,
      });

      if (f.now - state.lastMemAt >= 1000) {
        state.lastMemAt = f.now;
        const mem = performance.memory;
        const gi = s.renderer.gl.info;
        state.memSamples.push({
          now: f.now,
          gameTime: s.game.time,
          usedHeapMB: mem ? mem.usedJSHeapSize / 1048576 : null,
          totalHeapMB: mem ? mem.totalJSHeapSize / 1048576 : null,
          units: s.game.units.length,
          buildings: s.game.buildings.length,
          effects: s.game.effects.length,
          projectiles: s.game.projectiles.length,
          cityCells: cityCellCount(),
          glGeos: gi?.memory?.geometries ?? null,
          glTex: gi?.memory?.textures ?? null,
          glCalls: gi?.render?.calls ?? null,
          glTris: gi?.render?.triangles ?? null,
          bbPages: s.renderer.billboards?.stats?.().pages ?? null,
        });
      }

      state.cur = freshCur();
    };

    window.__kiFrames = {
      setMode(mode) {
        const gl = s.renderer.gl;
        if (mode === '3d-cpu') {
          s.minimap.strategic = false;
          if (!state.glStubbed) {
            gl.render = () => {};
            gl.clear = () => {};
            gl.clearDepth = () => {};
            state.glStubbed = true;
          }
        } else if (mode === 'strategic') {
          if (state.glStubbed) {
            gl.render = state.glOrig.render;
            gl.clear = state.glOrig.clear;
            gl.clearDepth = state.glOrig.clearDepth;
            state.glStubbed = false;
          }
          s.minimap.strategic = true;
          s.minimap.redrawAt = 0;
        } else {
          if (state.glStubbed) {
            gl.render = state.glOrig.render;
            gl.clear = state.glOrig.clear;
            gl.clearDepth = state.glOrig.clearDepth;
            state.glStubbed = false;
          }
          s.minimap.strategic = false;
        }
      },
      setCamera(camMode) {
        const cam = s.camera;
        if (camMode === 'center') {
          cam.zoom = 1;
          cam.centerOn(s.game.map.width / 2, s.game.map.height / 2);
        } else if (camMode === 'front') {
          cam.zoom = 0.7;
          cam.centerOn(s.game.zone.x, s.game.zone.y);
        } else if (camMode === 'home') {
          const home = s.game.buildings.find((b) => b.main && b.team === 0);
          cam.zoom = 1;
          if (home) cam.centerOn(home.x, home.y);
        }
      },
      startWindow() {
        state.frames = [];
        state.ticks = [];
        state.memSamples = [];
        state.prevNow = null;
        state.lastMemAt = 0;
        state.cur = freshCur();
        state.tick = null;
        state.rebuildsPrev = { ...(s.renderer._sc?.rebuilds ?? { trees: 0, nature: 0, town: 0, props: 0 }) };
        state.active = true;
      },
      stopWindow() {
        state.active = false;
        return {
          frames: state.frames,
          ticks: state.ticks,
          memSamples: state.memSamples,
          perfPanelText: document.querySelector('pre.perf')?.textContent ?? '',
          winner: s.game.winner,
          gameTime: s.game.time,
          gameStep: s.game.steps,
        };
      },
      /** Zwischen zwei Messfenstern bis targetMin vorspulen und jeden einzelnen Simulationstick mitmessen. */
      async fastForwardTo(targetMin) {
        const targetSec = targetMin * 60;
        const wasPaused = s.loop.paused;
        s.loop.paused = true;
        state.ticks = [];
        state.cur = freshCur();
        state.tick = null;
        state.active = true;
        const dt = 1 / 20;
        const reveal = s.renderer.revealAll;
        const tStart = performance.now();
        while (s.game.time < targetSec && s.game.winner === null) {
          const sliceEnd = performance.now() + 50;
          while (s.game.time < targetSec && s.game.winner === null && performance.now() < sliceEnd) {
            for (const a of s.ai) a.update(dt);
            s.game.update(dt);
            if (reveal) s.game.fog[0].revealAll();
            state.cur = freshCur();
          }
          await new Promise((r) => setTimeout(r, 0));
        }
        state.active = false;
        s.loop.paused = wasPaused;
        return {
          wallMs: performance.now() - tStart,
          ticks: state.ticks,
          gameTime: s.game.time,
          winner: s.game.winner,
          units: s.game.units.length,
          buildings: s.game.buildings.length,
          cityCells: cityCellCount(),
          usedHeapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
        };
      },
    };
  });
}

/** Umgebungs- und WebGL-Informationen der laufenden Sitzung auslesen. */
async function readEnvInfo(page) {
  return page.evaluate(() => {
    const s = window.__frontline.session();
    const gl = s.renderer.gl.getContext();
    const ext = gl?.getExtension?.('WEBGL_debug_renderer_info');
    const glRenderer = gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'unbekannt';
    const glVendor = gl ? (ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)) : 'unbekannt';
    const glVersion = gl ? gl.getParameter(gl.VERSION) : 'unbekannt';
    const mem = performance.memory;
    return {
      glRenderer,
      glVendor,
      glVersion,
      detail: s.renderer.detail,
      shadows: s.renderer.shadows,
      dpr: s.renderer.dpr,
      canvas: `${s.renderer.canvas.width}×${s.renderer.canvas.height}`,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      maxFps: s.loop.maxFps,
      speed: s.loop.speed,
      cores: navigator.hardwareConcurrency ?? null,
      hasPerfMemory: !!mem,
      heapLimitMB: mem ? Math.round(mem.jsHeapSizeLimit / 1048576) : null,
      gameTime: s.game.time,
      gameStep: s.game.steps,
      units: s.game.units.length,
      buildings: s.game.buildings.length,
      teams: s.game.teams.length,
      profiles: s.ai.map((a) => ({ team: a.team, difficulty: a.difficulty, profile: a.profile })),
    };
  });
}

/** CDP-Metriken als kompaktes Objekt lesen. */
async function readCdpMetrics(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const map = Object.fromEntries(metrics.map((m) => [m.name, m.value]));
  return {
    jsHeapUsedMB: (map.JSHeapUsedSize ?? 0) / 1048576,
    jsHeapTotalMB: (map.JSHeapTotalSize ?? 0) / 1048576,
    nodes: map.Nodes ?? 0,
    layoutObjects: map.LayoutObjects ?? 0,
    layoutCount: map.LayoutCount ?? 0,
    recalcStyleCount: map.RecalcStyleCount ?? 0,
    scriptDuration: map.ScriptDuration ?? 0,
    taskDuration: map.TaskDuration ?? 0,
  };
}

/**
 * Ein Echtzeit-Messfenster aufnehmen (inkl. optionalem CDP-V8-GC-Tracing und Speicher-Stichproben).
 */
async function captureWindow(g, cdp, { mode, durationSec, gcTrace, camera }) {
  await g.run(({ mode, camera }) => {
    window.__kiFrames.setMode(mode);
    window.__kiFrames.setCamera(camera);
  }, { mode, camera });
  // Kurze Einschwingzeit nach Modus-/Kamerawechsel (1 s)
  await g.page.waitForTimeout(1000);

  const cdpBefore = await readCdpMetrics(cdp);
  const traceEvents = [];
  const onTrace = (d) => {
    for (const e of d.value) {
      if (e.name === 'MinorGC' || e.name === 'MajorGC' || e.name === 'ki-frames-sync') traceEvents.push(e);
    }
  };

  if (gcTrace) {
    cdp.on('Tracing.dataCollected', onTrace);
    await cdp.send('Tracing.start', {
      traceConfig: { includedCategories: ['devtools.timeline', 'v8.gc', 'blink.user_timing'] },
    });
  }

  // Zeitstempel-Sync zwischen performance.now() (ms) und CDP-Trace-Uhr (µs)
  const syncPerfNow = await g.run(() => {
    const t0 = performance.now();
    performance.mark('ki-frames-sync');
    const t1 = performance.now();
    window.__kiFrames.startWindow();
    return (t0 + t1) / 2;
  });

  const cdpSeries = [{ sec: 0, ...cdpBefore }];
  const panSteps = camera === 'pan' ? Math.max(1, Math.floor(durationSec * 2)) : 0;
  if (panSteps > 0) {
    for (let i = 0; i < panSteps; i++) {
      await g.page.waitForTimeout(500);
      await g.run((i) => {
        const s = window.__frontline.session();
        const dx = Math.cos(i * 0.4) * 140;
        const dy = Math.sin(i * 0.4) * 100;
        s.camera.pan(dx, dy);
      }, i);
      if ((i + 1) % 10 === 0) cdpSeries.push({ sec: (i + 1) * 0.5, ...(await readCdpMetrics(cdp)) });
    }
  } else {
    const sliceMs = 5000;
    const totalMs = Math.round(durationSec * 1000);
    let doneMs = 0;
    while (doneMs < totalMs) {
      const wait = Math.min(sliceMs, totalMs - doneMs);
      await g.page.waitForTimeout(wait);
      doneMs += wait;
      if (doneMs < totalMs) cdpSeries.push({ sec: +(doneMs / 1000).toFixed(1), ...(await readCdpMetrics(cdp)) });
    }
  }

  const raw = await g.run(() => window.__kiFrames.stopWindow());
  const cdpAfter = await readCdpMetrics(cdp);
  cdpSeries.push({ sec: +durationSec.toFixed(1), ...cdpAfter });

  let gcEvents = [];
  let gcAligned = false;
  if (gcTrace) {
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.end');
    await done;
    cdp.off('Tracing.dataCollected', onTrace);
    const syncEv = traceEvents.find((e) => e.name === 'ki-frames-sync');
    const traceSyncMs = syncEv ? syncEv.ts / 1000 : null;
    gcAligned = traceSyncMs !== null;
    gcEvents = traceEvents
      .filter((e) => (e.name === 'MinorGC' || e.name === 'MajorGC') && e.dur > 0)
      .map((e) => {
        const durMs = e.dur / 1000;
        const startNow = traceSyncMs !== null ? e.ts / 1000 - traceSyncMs + syncPerfNow : null;
        return {
          kind: e.name,
          durMs,
          startNow,
          endNow: startNow !== null ? startNow + durMs : null,
          usedBefore: e.args?.usedHeapSizeBefore ?? null,
          usedAfter: e.args?.usedHeapSizeAfter ?? null,
        };
      });
  }

  return analyzeWindow(raw, gcEvents, gcAligned, cdpBefore, cdpAfter, cdpSeries, mode);
}

/** Roh-Frames, Ticks und GC-Ereignisse eines Messfensters vollständig auswerten. */
function analyzeWindow(raw, gcEvents, gcAligned, cdpBefore, cdpAfter, cdpSeries, mode) {
  const frames = raw.frames;
  // Kausale Frame-Dauer: frameSpan = frames[i+1].now - frames[i].now ist genau die Zeitspanne, die durch
  // frames[i].simMs + frames[i].renderMs sowie nachfolgende GC/Compositor/GPU-Arbeit entsteht.
  for (let i = 0; i < frames.length; i++) {
    frames[i].frameSpan = i + 1 < frames.length ? frames[i + 1].now - frames[i].now : null;
  }
  const withSpan = frames.filter((f) => f.frameSpan !== null);
  const gaps = withSpan.map((f) => f.frameSpan);
  const simsAll = frames.map((f) => f.simMs);
  const simsActive = frames.filter((f) => f.steps > 0).map((f) => f.simMs);
  const renders = frames.map((f) => f.renderMs);
  const works = frames.map((f) => f.simMs + f.renderMs);
  const others = withSpan.map((f) => Math.max(0, f.frameSpan - (f.simMs + f.renderMs)));
  const stepsArr = frames.map((f) => f.steps);

  // GC-Ereignisse kausal dem Frame-Intervall [frames[i].now, frames[i+1].now] zuordnen;
  // getrennt in gcInWorkMs (während JS) und gcOutWorkMs (zwischen JS-Ende und nächstem rAF).
  let gcCursor = 0;
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    f.gcMs = 0;
    f.gcInWorkMs = 0;
    f.gcOutWorkMs = 0;
    f.gcMajorMs = 0;
    f.gcMinorMs = 0;
    f.gcCount = 0;
    if (!gcAligned || !gcEvents.length) continue;
    const winStart = f.now;
    const winEnd = i + 1 < frames.length ? frames[i + 1].now : f.endNow;
    while (gcCursor < gcEvents.length && gcEvents[gcCursor].endNow < winStart) gcCursor++;
    for (let j = gcCursor; j < gcEvents.length && gcEvents[j].startNow <= winEnd; j++) {
      const g = gcEvents[j];
      const ov = Math.min(winEnd, g.endNow) - Math.max(winStart, g.startNow);
      if (ov > 0) {
        f.gcMs += ov;
        const ovIn = Math.max(0, Math.min(f.endNow, g.endNow) - Math.max(f.now, g.startNow));
        f.gcInWorkMs += ovIn;
        f.gcOutWorkMs += Math.max(0, ov - ovIn);
        if (g.kind === 'MajorGC') f.gcMajorMs += ov;
        else f.gcMinorMs += ov;
        f.gcCount++;
      }
    }
  }

  // Schrittzahl-Verteilung (0, 1, 2, ...)
  const stepDist = {};
  for (const st of stepsArr) stepDist[st] = (stepDist[st] ?? 0) + 1;

  // PerfMeter-Ebenen aggregieren
  const layerMap = new Map();
  for (const f of frames) {
    if (!f.layers) continue;
    for (const [k, v] of Object.entries(f.layers)) {
      let arr = layerMap.get(k);
      if (!arr) layerMap.set(k, (arr = []));
      arr.push(v);
    }
  }
  const layers = {};
  for (const [k, arr] of layerMap) layers[k] = statsOf(arr);

  // Ursachen-Klassifikation je Ruckler-Frame (ohne VSync-Rastzeit fälschlich als Ursache zu werten)
  const classify = (f, metric = 'gap') => {
    const work = f.simMs + f.renderMs;
    const span = f.frameSpan ?? work;
    const stall = Math.max(0, span - work);
    const aiCityMs = f.aiCityCount > 0 ? f.aiCityPhaseMs : 0;
    const aiRestMs = Math.max(0, f.aiMs - aiCityMs);
    const simNormalMs = f.gameMs + f.revealMs;
    const catchupMs = f.steps >= 2 ? f.extraTicksMs : 0;
    const renderCpuMs = f.renderMs;
    const gcMs = metric === 'work' ? (f.gcInWorkMs ?? 0) : (f.gcMs ?? 0);
    const gcOut = f.gcOutWorkMs ?? 0;
    const mainTotal = work + gcOut;
    const expectedVsync = mainTotal >= 15 ? Math.ceil(mainTotal / 16.667) * 16.667 : 16.667;
    const extraStall = Math.max(0, span - expectedVsync);
    const gpuWaitMs = metric === 'work' ? 0 : mode === '3d' && stall > 30 ? Math.max(0, stall - gcOut) : 0;
    const bgMs = metric === 'work' ? 0 : mode === '3d' ? Math.max(0, extraStall - gpuWaitMs) : mainTotal >= 15 ? extraStall : Math.max(0, stall - gcOut);

    const parts = [
      ['KI (Stadt-KI)', aiCityMs],
      ['KI (Armee/Lagebild)', aiRestMs],
      ['Normale Simulation', simNormalMs],
      ['Rendering (CPU)', renderCpuMs],
      ['Garbage Collection', gcMs],
      ['Nachhol-Ticks (>=2)', catchupMs],
      ['GPU/Software-WebGL-Stau', gpuWaitMs],
      ['Sonstige/Compositor', bgMs],
    ];
    parts.sort((a, b) => b[1] - a[1]);
    return { primary: parts[0][0], parts: Object.fromEntries(parts) };
  };

  const jankSummary = (limit, metric = 'gap') => {
    const hits = withSpan.filter((f) => (metric === 'gap' ? f.frameSpan : f.simMs + f.renderMs) > limit);
    const byPrimary = {};
    const co = {
      withAiThink: 0,
      withAiCity: 0,
      withMultiTick: 0,
      withGc: 0,
      withStaticRebuild: 0,
      withRenderOver10: 0,
      withGameOver10: 0,
      withWorkOver15: 0,
    };
    const intervals = [];
    let lastHitT = null;
    for (const f of hits) {
      const c = classify(f, metric);
      byPrimary[c.primary] = (byPrimary[c.primary] ?? 0) + 1;
      if (f.aiThinkCount > 0) co.withAiThink++;
      if (f.aiCityCount > 0) co.withAiCity++;
      if (f.steps >= 2) co.withMultiTick++;
      if ((f.gcMs ?? 0) >= 1) co.withGc++;
      if (f.staticMs >= 0.5) co.withStaticRebuild++;
      if (f.renderMs >= 10) co.withRenderOver10++;
      if (f.gameMs >= 10) co.withGameOver10++;
      if (f.simMs + f.renderMs >= 15) co.withWorkOver15++;
      if (lastHitT !== null) intervals.push((f.now - lastHitT) / 1000);
      lastHitT = f.now;
    }
    return {
      count: hits.length,
      pct: withSpan.length ? (hits.length * 100) / withSpan.length : 0,
      byPrimary,
      co,
      intervalSec: statsOf(intervals),
    };
  };

  const wallMs = frames.length >= 2 ? frames[frames.length - 1].now - frames[0].now : 0;
  const gapStats = statsOf(gaps);
  const fpsWall = wallMs > 0 ? ((frames.length - 1) * 1000) / wallMs : 0;
  const fpsGap = gapStats.mean > 0 ? 1000 / gapStats.mean : 0;

  // Top-10 langsamste Frames (nach kausaler Frame-Dauer frameSpan, bei Gleichstand nach workMs)
  const slowest = [...withSpan]
    .sort((a, b) => b.frameSpan - a.frameSpan || (b.simMs + b.renderMs) - (a.simMs + a.renderMs))
    .slice(0, 10)
    .map((f) => {
      const c = classify(f);
      return {
        gameTime: +f.gameTime.toFixed(2),
        gameStep: f.gameStep,
        gapMs: +f.frameSpan.toFixed(2),
        workMs: +(f.simMs + f.renderMs).toFixed(2),
        steps: f.steps,
        simMs: +f.simMs.toFixed(2),
        aiMs: +f.aiMs.toFixed(2),
        aiCityCount: f.aiCityCount,
        aiCityPhaseMs: +f.aiCityPhaseMs.toFixed(2),
        aiArmyMs: +(f.aiSnapMs + f.aiStratMs + f.aiArmyMs).toFixed(2),
        gameMs: +f.gameMs.toFixed(2),
        fogMs: +f.fogMs.toFixed(2),
        revealMs: +f.revealMs.toFixed(2),
        renderMs: +f.renderMs.toFixed(2),
        staticMs: +f.staticMs.toFixed(2),
        rebuildTownMs: +f.rebuildTownMs.toFixed(2),
        waysMs: +f.waysMs.toFixed(2),
        minimapMs: +f.minimapMs.toFixed(2),
        hudMs: +f.hudMs.toFixed(2),
        gcMs: +(f.gcMs ?? 0).toFixed(2),
        gcMajorMs: +(f.gcMajorMs ?? 0).toFixed(2),
        extraTicksMs: +f.extraTicksMs.toFixed(2),
        primary: c.primary,
      };
    });

  // Minütliche Verteilung innerhalb des Fensters (relevant bei langen Läufen z. B. Min 20..30)
  const byMinute = {};
  for (const f of withSpan) {
    const m = Math.floor(f.gameTime / 60);
    let b = byMinute[m];
    if (!b) byMinute[m] = b = { gaps: [], works: [], sims: [], renders: [], steps: [], aiMs: [], gameMs: [], gcMs: [] };
    b.gaps.push(f.frameSpan);
    b.works.push(f.simMs + f.renderMs);
    b.sims.push(f.simMs);
    b.renders.push(f.renderMs);
    b.steps.push(f.steps);
    b.aiMs.push(f.aiMs);
    b.gameMs.push(f.gameMs);
    b.gcMs.push(f.gcMs ?? 0);
  }
  const perMinute = Object.entries(byMinute)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([m, b]) => {
      const gSt = statsOf(b.gaps);
      const tGap = thresholds(b.gaps, [16.7, 20, 25, 50, 100]);
      const tWork = thresholds(b.works, [16.7, 25, 50, 100]);
      return {
        minute: Number(m),
        frames: b.gaps.length,
        fps: gSt.mean > 0 ? 1000 / gSt.mean : 0,
        gap: gSt,
        work: statsOf(b.works),
        sim: statsOf(b.sims),
        render: statsOf(b.renders),
        ai: statsOf(b.aiMs),
        game: statsOf(b.gameMs),
        gcTotalMs: b.gcMs.reduce((a, v) => a + v, 0),
        stepsMean: statsOf(b.steps).mean,
        multiTickFrames: b.steps.filter((s) => s >= 2).length,
        overGap: tGap,
        overWork: tWork,
      };
    });

  // GC-Zusammenfassung
  const minorGc = gcEvents.filter((e) => e.kind === 'MinorGC');
  const majorGc = gcEvents.filter((e) => e.kind === 'MajorGC');

  // Tick-Zusammenfassung innerhalb des Fensters
  const tickSummary = summarizeTicks(raw.ticks);

  // Speicherverlauf (CDP JSHeapUsedSize bytegenau bevorzugt; performance.memory ergänzend)
  const mem = raw.memSamples;
  const cdpHeaps = cdpSeries.map((x) => x.jsHeapUsedMB);
  const memSummary = {
    samples: mem.length,
    startHeapMB: cdpBefore.jsHeapUsedMB,
    endHeapMB: cdpAfter.jsHeapUsedMB,
    minHeapMB: Math.min(...cdpHeaps),
    maxHeapMB: Math.max(...cdpHeaps),
    perfMemStartMB: mem[0]?.usedHeapMB ?? null,
    perfMemEndMB: mem[mem.length - 1]?.usedHeapMB ?? null,
    cdpBefore,
    cdpAfter,
    cdpSeries,
    unitsStart: mem[0]?.units ?? null,
    unitsEnd: mem[mem.length - 1]?.units ?? null,
    buildingsStart: mem[0]?.buildings ?? null,
    buildingsEnd: mem[mem.length - 1]?.buildings ?? null,
    cityCellsStart: mem[0]?.cityCells ?? null,
    cityCellsEnd: mem[mem.length - 1]?.cityCells ?? null,
    glCalls: mem[mem.length - 1]?.glCalls ?? null,
    glTris: mem[mem.length - 1]?.glTris ?? null,
    glGeos: mem[mem.length - 1]?.glGeos ?? null,
    glTex: mem[mem.length - 1]?.glTex ?? null,
    bbPages: mem[mem.length - 1]?.bbPages ?? null,
    series: mem,
  };

  return {
    mode,
    gameTimeStart: frames[0]?.gameTime ?? raw.gameTime,
    gameTimeEnd: frames[frames.length - 1]?.gameTime ?? raw.gameTime,
    winner: raw.winner,
    wallMs,
    frames: frames.length,
    fps: fpsGap,
    fpsWall,
    gap: gapStats,
    work: statsOf(works),
    other: statsOf(others),
    simAll: statsOf(simsAll),
    simActive: statsOf(simsActive),
    render: statsOf(renders),
    steps: { ...statsOf(stepsArr), dist: stepDist, multiTickCount: stepsArr.filter((x) => x >= 2).length },
    overGap: thresholds(gaps, [16.7, 20, 25, 50, 100]),
    overWork: thresholds(works, [16.7, 25, 50, 100]),
    subRender: {
      renderer: statsOf(frames.map((f) => f.rendererMs)),
      post: statsOf(frames.map((f) => f.postMs)),
      ways: statsOf(frames.map((f) => f.waysMs)),
      staticRebuild: statsOf(frames.map((f) => f.staticMs)),
      rebuildTown: statsOf(frames.filter((f) => f.rebuildTownMs > 0).map((f) => f.rebuildTownMs)),
      rebuildTrees: statsOf(frames.filter((f) => f.rebuildTreesMs > 0).map((f) => f.rebuildTreesMs)),
      rebuildNature: statsOf(frames.filter((f) => f.rebuildNatureMs > 0).map((f) => f.rebuildNatureMs)),
      rebuildProps: statsOf(frames.filter((f) => f.rebuildPropsMs > 0).map((f) => f.rebuildPropsMs)),
      staticRebuildFrames: frames.filter((f) => f.staticMs > 0).length,
      staticRebuildsTotal: {
        trees: frames.reduce((a, f) => a + f.rebuilds.trees, 0),
        nature: frames.reduce((a, f) => a + f.rebuilds.nature, 0),
        town: frames.reduce((a, f) => a + f.rebuilds.town, 0),
        props: frames.reduce((a, f) => a + f.rebuilds.props, 0),
      },
      minimap: statsOf(frames.map((f) => f.minimapMs)),
      hud: statsOf(frames.map((f) => f.hudMs)),
      layers,
    },
    subSim: {
      aiFrame: statsOf(frames.map((f) => f.aiMs)),
      aiThinkFrames: frames.filter((f) => f.aiThinkCount > 0).length,
      aiCityFrames: frames.filter((f) => f.aiCityCount > 0).length,
      aiCityPhase: statsOf(frames.filter((f) => f.aiCityCount > 0).map((f) => f.aiCityPhaseMs)),
      aiSnap: statsOf(frames.filter((f) => f.aiThinkCount > 0).map((f) => f.aiSnapMs)),
      aiStrat: statsOf(frames.filter((f) => f.aiThinkCount > 0).map((f) => f.aiStratMs)),
      aiArmy: statsOf(frames.filter((f) => f.aiThinkCount > 0).map((f) => f.aiArmyMs)),
      gameFrame: statsOf(frames.map((f) => f.gameMs)),
      fogFrame: statsOf(frames.map((f) => f.fogMs)),
      cleanupFrame: statsOf(frames.map((f) => f.cleanupMs)),
      revealFrame: statsOf(frames.map((f) => f.revealMs)),
    },
    ticks: tickSummary,
    gc: {
      aligned: gcAligned,
      totalEvents: gcEvents.length,
      totalMs: gcEvents.reduce((a, e) => a + e.durMs, 0),
      minor: statsOf(minorGc.map((e) => e.durMs)),
      major: statsOf(majorGc.map((e) => e.durMs)),
    },
    jankGap25: jankSummary(25, 'gap'),
    jankGap50: jankSummary(50, 'gap'),
    jankGap100: jankSummary(100, 'gap'),
    jankWork16_7: jankSummary(16.7, 'work'),
    jankWork25: jankSummary(25, 'work'),
    slowest,
    perMinute,
    memory: memSummary,
    perfPanelText: raw.perfPanelText,
  };
}

/** Ticks nach Spielminute und Teilkosten auswerten (für Echtzeitfenster und Vorspul-Abschnitte). */
function summarizeTicks(ticks) {
  const byMin = {};
  for (const t of ticks) {
    const m = Math.floor(t.gameTime / 60);
    let b = byMin[m];
    if (!b) byMin[m] = b = [];
    b.push(t);
  }
  const perMinute = Object.entries(byMin)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([m, arr]) => {
      const tot = arr.map((x) => x.totalMs + x.revealMs);
      const ai = arr.map((x) => x.aiMs);
      const gm = arr.map((x) => x.gameMs);
      const thinks = arr.filter((x) => x.aiThinkCount > 0);
      const cities = arr.filter((x) => x.aiCityCount > 0);
      return {
        minute: Number(m),
        ticks: arr.length,
        total: statsOf(tot),
        ai: statsOf(ai),
        game: statsOf(gm),
        fog: statsOf(arr.map((x) => x.fogMs)),
        reveal: statsOf(arr.map((x) => x.revealMs)),
        thinkCount: thinks.length,
        thinkMs: statsOf(thinks.map((x) => x.aiMs)),
        cityCount: cities.length,
        cityPhaseMs: statsOf(cities.map((x) => x.aiCityPhaseMs)),
        armyPhaseMs: statsOf(thinks.map((x) => x.aiSnapMs + x.aiStratMs + x.aiArmyMs)),
        overTotal: thresholds(tot, [16.7, 25, 50, 100]),
        overAi: thresholds(ai, [16.7, 25, 50, 100]),
        overGame: thresholds(gm, [16.7, 25, 50, 100]),
      };
    });

  const tot = ticks.map((x) => x.totalMs + x.revealMs);
  const thinks = ticks.filter((x) => x.aiThinkCount > 0);
  const cities = ticks.filter((x) => x.aiCityCount > 0);
  return {
    count: ticks.length,
    total: statsOf(tot),
    ai: statsOf(ticks.map((x) => x.aiMs)),
    game: statsOf(ticks.map((x) => x.gameMs)),
    fog: statsOf(ticks.map((x) => x.fogMs)),
    cleanup: statsOf(ticks.map((x) => x.cleanupMs)),
    reveal: statsOf(ticks.map((x) => x.revealMs)),
    thinkCount: thinks.length,
    thinkMs: statsOf(thinks.map((x) => x.aiMs)),
    cityCount: cities.length,
    cityPhaseMs: statsOf(cities.map((x) => x.aiCityPhaseMs)),
    snapMs: statsOf(thinks.map((x) => x.aiSnapMs)),
    stratMs: statsOf(thinks.map((x) => x.aiStratMs)),
    armyMs: statsOf(thinks.map((x) => x.aiArmyMs)),
    overTotal: thresholds(tot, [16.7, 25, 50, 100]),
    overAi: thresholds(ticks.map((x) => x.aiMs), [16.7, 25, 50, 100]),
    overGame: thresholds(ticks.map((x) => x.gameMs), [16.7, 25, 50, 100]),
    perMinute,
  };
}

/** Einen einzelnen getrennten Browser-Messlauf ausführen. */
async function runSingle(seed, runIndex, opts) {
  const q = [`stress=${opts.stress}`, 'perf=1'];
  if (opts.detail) q.push(`detail=${opts.detail}`);
  if (opts.shadows) q.push(`shadows=${opts.shadows}`);
  const tLaunch = Date.now();
  const g = opts.launch === 'default'
    ? await openGame({ seed, query: q.join('&'), start: false, device: opts.device, out: '.smoke/ki-frames' })
    : await openGameHw({ seed, query: q.join('&'), start: false, device: opts.device });
  try {
    await g.page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: opts.timeoutSec * 1000 });
    const stressReadySec = (Date.now() - tLaunch) / 1000;
    const env = await readEnvInfo(g.page);
    env.webglKind = SOFTWARE_GL_RE.test(env.glRenderer) ? 'software' : 'hardware';

    const cdp = await g.page.context().newCDPSession(g.page);
    await cdp.send('Performance.enable');
    await installInstrumentation(g.page);

    const results = {
      seed,
      run: runIndex,
      stress: opts.stress,
      mode: opts.mode,
      camera: opts.camera,
      stressReadySec: +stressReadySec.toFixed(1),
      env,
      errors: g.errors,
      swWindow: null,
      windows: [],
      fastForwards: [],
    };

    // Im Modus combo oder suite zuerst unverändertes 3D (Software-WebGL) kurz messen
    if (opts.mode === 'combo' || opts.mode === 'suite') {
      results.swWindow = await captureWindow(g, cdp, {
        mode: '3d',
        durationSec: opts.swSec,
        gcTrace: opts.gc,
        camera: opts.camera,
      });
    }

    const activeModes = opts.mode === 'suite' ? ['strategic', '3d-cpu'] : [opts.mode === 'combo' ? '3d-cpu' : opts.mode];
    for (let wi = 0; wi < opts.windows.length; wi++) {
      const targetMin = opts.windows[wi];
      const curTime = await g.run(() => window.__frontline.session().game.time);
      if (targetMin * 60 > curTime + 5) {
        const ff = await g.run((m) => window.__kiFrames.fastForwardTo(m), targetMin);
        const cdpFf = await readCdpMetrics(cdp);
        results.fastForwards.push({
          fromMin: +(curTime / 60).toFixed(2),
          toMin: +(ff.gameTime / 60).toFixed(2),
          wallSec: +(ff.wallMs / 1000).toFixed(1),
          units: ff.units,
          buildings: ff.buildings,
          cityCells: ff.cityCells,
          usedHeapMB: cdpFf.jsHeapUsedMB,
          perfMemMB: ff.usedHeapMB,
          cdp: cdpFf,
          ticks: summarizeTicks(ff.ticks),
        });
      }
      for (const m of activeModes) {
        const win = await captureWindow(g, cdp, {
          mode: m,
          durationSec: opts.duration,
          gcTrace: opts.gc,
          camera: opts.camera,
        });
        win.targetMin = targetMin;
        results.windows.push(win);
        if (win.winner !== null) break;
      }
      if (results.windows[results.windows.length - 1]?.winner !== null) break;
    }

    return results;
  } finally {
    await g.close();
  }
}

/** Kompakte Textausgabe für ein Messfenster. */
function printWindow(label, w) {
  const g = w.gap;
  const rk = w.render;
  const sa = w.simAll;
  const st = w.steps;
  console.log(
    `  [${label}] ${w.mode} | Spiel ${(w.gameTimeStart / 60).toFixed(1)}–${(w.gameTimeEnd / 60).toFixed(1)} min | ` +
    `${w.frames} Frames | ${fmt(w.fps)} fps | ` +
    `Frame ms: Ø ${fmt(g.mean)} / p95 ${fmt(g.p95)} / p99 ${fmt(g.p99)} / max ${fmt(g.max)} | ` +
    `>16,7/20/25/50/100 ms: ${w.overGap['16.7'].count}/${w.overGap['20'].count}/${w.overGap['25'].count}/${w.overGap['50'].count}/${w.overGap['100'].count}`,
  );
  console.log(
    `      Sim Ø ${fmt(sa.mean)} (aktiv Ø ${fmt(w.simActive.mean)}, p95 ${fmt(w.simActive.p95)}, max ${fmt(sa.max)}) | ` +
    `Render Ø ${fmt(rk.mean)} (p95 ${fmt(rk.p95)}, max ${fmt(rk.max)}) | ` +
    `Arbeit >16,7/25/50/100: ${w.overWork['16.7'].count}/${w.overWork['25'].count}/${w.overWork['50'].count}/${w.overWork['100'].count} | ` +
    `Ticks/F Ø ${fmt(st.mean, 2)} (max ${st.max}, ≥2: ${st.multiTickCount}) | ` +
    `GC ${w.gc.totalEvents}× (${fmt(w.gc.totalMs)} ms, Maj ${w.gc.major.n}× max ${fmt(w.gc.major.max)}) | ` +
    `Heap ${fmt(w.memory.startHeapMB)}→${fmt(w.memory.endHeapMB)} MB`,
  );
  if (w.jankGap25.count > 0) {
    const reasons = Object.entries(w.jankGap25.byPrimary).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(', ');
    console.log(`      Ursachen Frame >25 ms (n=${w.jankGap25.count}): ${reasons}`);
  }
  if (w.jankWork16_7.count > 0) {
    const reasons = Object.entries(w.jankWork16_7.byPrimary).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(', ');
    console.log(`      Ursachen Arbeit >16,7 ms (n=${w.jankWork16_7.count}): ${reasons}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const all = [];
  if (opts.json) await mkdir(dirname(opts.json), { recursive: true });
  for (const seed of opts.seeds) {
    for (let r = 1; r <= opts.runs; r++) {
      if (!opts.quiet) console.log(`\n=== Seed ${seed} · Lauf ${r}/${opts.runs} · ?stress=${opts.stress}&perf=1 · Modus ${opts.mode} ===`);
      const res = await runSingle(seed, r, opts);
      all.push(res);
      if (!opts.quiet) {
        console.log(
          `  Start in ${res.stressReadySec} s | WebGL: ${res.env.webglKind.toUpperCase()} (${res.env.glRenderer}) | ` +
          `Detail ${res.env.detail}, Schatten ${res.env.shadows}, ${res.env.canvas} DPR ${res.env.dpr} | ` +
          `Einheiten ${res.env.units}, Gebäude ${res.env.buildings}, Fehler ${res.errors.length}`,
        );
        if (res.swWindow) printWindow('3D unverändert', res.swWindow);
        for (const w of res.windows) printWindow(`Min ${w.targetMin} ${w.mode}`, w);
      }
      if (opts.json) {
        const payload = { createdAt: new Date().toISOString(), options: opts, runs: all };
        await writeFile(opts.json, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
      }
    }
  }
  if (opts.json && !opts.quiet) console.log(`\nJSON gespeichert: ${opts.json}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
