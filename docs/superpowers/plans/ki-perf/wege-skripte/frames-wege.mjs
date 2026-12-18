// Paket WEGE, Phase 1: startet tools/ki-frames.mjs des aktuellen Ordners unverändert und hängt im Testbrowser Messhaken an
// die Instanz von Ways3D (nur Instanz-Eigenschaften, keine Datei wird geändert). Aufgezeichnet wird je Bild:
//   update gesamt, paint (Teile: initTexture-Upload, getImageData der Grasmaske, Rest = Malen), syncRails, refreshCity, wetLamps,
//   Rest; je paint: Kachel, Stufe d, welche Stempelteile sich geändert haben, Zahl neuer Path2D und fill-Aufrufe (zeigt den
//   Neuaufbau der Straßenpfade in render/citylayer.js buildRoads); je setRails: Dreiecke; Stichprobe alle 20 Bilder: Kosten von
//   cityRailPieces und cityStreetStamp (Näherung für den Fingerabdruck in drawRoads) im Spielzustand des Bildes.
//
// Aufruf im Wurzelordner des zu messenden Stands (Playwright über NODE_PATH, Fenster sichtbar, Rechner ruhig):
//   NODE_PATH=C:/Users/daniel/pw/node_modules node docs/superpowers/plans/ki-perf/wege-skripte/frames-wege.mjs \
//     --seeds 7 --runs 1 --stress 20 --mode 3d --duration 120 --no-gc --json ../wege-daten/k.json --wege-json ../wege-daten/w.json
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const wi = argv.indexOf('--wege-json');
const wegeJson = wi >= 0 ? argv[wi + 1] : null;
const rest = wi >= 0 ? [...argv.slice(0, wi), ...argv.slice(wi + 2)] : argv;
const kiFrames = resolve(process.cwd(), 'tools/ki-frames.mjs');

const pw = createRequire(kiFrames)('playwright');
const runs = [];
const origLaunch = pw.chromium.launch.bind(pw.chromium);

// Läuft im Browser: Haken an die Ways3D-Instanz (einmal)
const INSTALL = async () => {
  if (window.__wege) return true;
  const s = window.__frontline?.session?.();
  const ren = s?.renderer;
  const w = ren?.ways3d;
  if (!w || !s.game) return false;
  const C = await import('/js/render/citylayer.js');
  const W = (window.__wege = {
    on: false,
    t0: 0,
    upd: [], // je Bild: [spielzeit, gesamt, paint, rails, refresh, wet, rest, nPaint, pending, stale]
    paints: [], // je paint
    rails: [], // je Neubau einer Schienen-/Zaungeometrie
    cities: [], // refreshCity-Neuberechnungen
    probe: [], // [spielzeit, cityRailPieces ms, cityStreetStamp ms, Schienenstücke, Stadtzellen]
    nPath: 0,
    nFill: 0,
    nUpd: 0,
  });
  const g = ren.game;
  // Zähler: Path2D und fill (Neuaufbau der Straßenpfade zeigt sich als viele neue Path2D im ersten paint nach einer Änderung)
  const P0 = window.Path2D;
  window.Path2D = class extends P0 {
    constructor(...a) {
      super(...a);
      W.nPath++;
    }
  };
  const fill0 = CanvasRenderingContext2D.prototype.fill;
  CanvasRenderingContext2D.prototype.fill = function (...a) {
    W.nFill++;
    return fill0.apply(this, a);
  };
  let tInit = 0;
  let tImg = 0;
  const gl = w.gl;
  const init0 = gl.initTexture.bind(gl);
  gl.initTexture = (tex) => {
    const t = performance.now();
    try {
      return init0(tex);
    } finally {
      tInit += performance.now() - t;
    }
  };
  const img0 = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...a) {
    const t = performance.now();
    try {
      return img0.apply(this, a);
    } finally {
      tImg += performance.now() - t;
    }
  };
  let cur = null;
  const wrap = (name, fn) => {
    const o = w[name].bind(w);
    w[name] = (...a) => fn(o, ...a);
  };
  wrap('paint', (o, t, r, f, d, stamp) => {
    if (!W.on) return o(t, r, f, d, stamp);
    const old = t.stamp.split('|');
    const nw = stamp.split('|');
    const why = [];
    ['d', 'season', 'waysStamp', 'mapCellsVer', 'cityTile'].forEach((n, i) => {
      if (old[i] !== nw[i]) why.push(n);
    });
    if (!t.stamp) why.length = 0, why.push('neu');
    const p0 = W.nPath;
    const f0 = W.nFill;
    tInit = 0;
    tImg = 0;
    const t0 = performance.now();
    o(t, r, f, d, stamp);
    const total = performance.now() - t0;
    const rec = { gt: g.time, key: `${t.tx},${t.ty}`, d, why: why.join('+'), total, init: tInit, img: tImg, draw: total - tInit - tImg, paths: W.nPath - p0, fills: W.nFill - f0, hadTex: !!t.tex, n: cur ? cur.nPaint : 0 };
    W.paints.push(rec);
    if (cur) {
      cur.paint += total;
      cur.nPaint++;
    }
  });
  wrap('syncRails', (o, r, f, relief) => {
    if (!W.on) return o(r, f, relief);
    const before = { ...w.railKeys };
    const t0 = performance.now();
    o(r, f, relief);
    const ms = performance.now() - t0;
    if (cur) cur.rails += ms;
    const changed = ['map', 'city', 'fence'].filter((k) => before[k] !== w.railKeys[k]);
    if (changed.length) W.rails.push({ gt: g.time, changed: changed.join('+'), ms });
    if (W.nUpd % 20 === 0) {
      const t1 = performance.now();
      const list = C.cityRailPieces(g, f.team, f.known);
      const t2 = performance.now();
      const cells = C.cityStreetStamp(g, f.team, f.known, () => {});
      const t3 = performance.now();
      W.probe.push([g.time, t2 - t1, t3 - t2, list.rails.length, cells]);
    }
  });
  wrap('refreshCity', (o, gg, f) => {
    if (!W.on) return o(gg, f);
    const at = w.cityAt;
    const mv = w.mapCellsVer;
    const t0 = performance.now();
    o(gg, f);
    const ms = performance.now() - t0;
    if (cur) cur.refresh += ms;
    if (w.cityAt !== at || w.mapCellsVer !== mv) W.cities.push({ gt: g.time, ms, map: w.mapCellsVer !== mv });
  });
  wrap('wetLamps', (o, r) => {
    if (!W.on) return o(r);
    const t0 = performance.now();
    const v = o(r);
    if (cur) cur.wet += performance.now() - t0;
    return v;
  });
  wrap('update', (o, r, f) => {
    if (!W.on) return o(r, f);
    cur = { paint: 0, rails: 0, refresh: 0, wet: 0, nPaint: 0 };
    W.nUpd++;
    const t0 = performance.now();
    const res = o(r, f);
    const total = performance.now() - t0;
    const c = cur;
    cur = null;
    W.upd.push([g.time, total, c.paint, c.rails, c.refresh, c.wet, total - c.paint - c.rails - c.refresh - c.wet, c.nPaint, res.pending, res.visible]);
    return res;
  });
  return true;
};

pw.chromium.launch = async (...a) => {
  const browser = await origLaunch(...a);
  const run = { index: runs.length + 1, wege: null };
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
            window.__wege.on = true;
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
    run.wege = await ev(() => {
      const W = window.__wege;
      return W ? { upd: W.upd, paints: W.paints, rails: W.rails, cities: W.cities, probe: W.probe, nUpd: W.nUpd } : null;
    });
    page = null;
    return origClose(...c);
  };
  return browser;
};

process.on('exit', () => {
  if (wegeJson) writeFileSync(wegeJson, `${JSON.stringify({ args: rest, runs })}\n`, 'utf8');
  for (const r of runs) console.log(`Wege-Haken Lauf ${r.index}: ${r.wege ? `${r.wege.upd.length} Bilder, ${r.wege.paints.length} paint, ${r.wege.rails.length} Schienenneubauten` : 'keine Daten'}`);
});

process.argv = [process.argv[0], kiFrames, ...rest];
await import(pathToFileURL(kiFrames).href);
