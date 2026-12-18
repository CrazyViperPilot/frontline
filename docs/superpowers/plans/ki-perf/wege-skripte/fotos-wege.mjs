// Paket WEGE, Phase 2: Bildschirmfotos desselben Spielzustands für den Vorher/Nachher-Vergleich (Hardware-Chromium wie ki-frames).
// Der Spielstand wird deterministisch (KI-Ticks mit dt = 1/20 wie ki-frames fastForwardTo) auf feste Spielzeiten vorgespult und angehalten;
// danach gehen Kamera und Fotos an feste Orte (Stadtmitte, Gleise, Brücke, Stadtrand; „abriss“ reißt Straßen der Stadt und der Karte ab).
// Aufruf im Wurzelordner des Stands:
//   NODE_PATH=C:/Users/daniel/pw/node_modules node …/fotos-wege.mjs <Ausgabeordner> <Name des Stands>
// Fotos: <Ausgabeordner>/<Stand>-<Szene>-a.png und -b.png (zweimal derselbe Zustand = Rauschwert der Animation); Szenen: siehe RUNS.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [out, stand] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { serve } = await import(pathToFileURL(resolve(process.cwd(), 'tools/smoke.mjs')).href);
const { chromium } = createRequire(resolve(process.cwd(), 'tools/x.mjs'))('playwright');
const { srv, port } = await serve();

// Seed, vorgespulte Minute (stress), Schritte: Spielzeit in Minuten und Szenen
const RUNS = [
  { seed: 7, stress: 20, steps: [{ min: 21.0, shots: ['home', 'rand'] }, { min: 21.06, shots: ['home-neu', 'abriss'] }] },
  { seed: 11, stress: 20, steps: [{ min: 20.0, shots: ['gleise', 'bruecke', 'rand', 'home'] }, { min: 20.4, shots: ['gleise-neu'] }] },
  { seed: 3, stress: 20, steps: [{ min: 20.0, shots: ['gleise', 'bruecke', 'rand', 'home'] }] },
];

const browser = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
const log = [];
for (const run of RUNS) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=${run.seed}&device=desktop&stress=${run.stress}&perf=1`);
  await page.waitForFunction(() => window.__frontline?.session()?.stress, null, { timeout: 300000 });
  await page.evaluate(() => {
    window.__frontline.session().loop.paused = true;
  });
  for (const step of run.steps) {
    await page.evaluate(async (min) => {
      const s = window.__frontline.session();
      const dt = 1 / 20;
      while (s.game.time < min * 60 && s.game.winner === null) {
        const end = performance.now() + 50;
        while (s.game.time < min * 60 && performance.now() < end) {
          for (const a of s.ai) a.update(dt);
          s.game.update(dt);
        }
        await new Promise((r) => setTimeout(r, 0));
      }
      s.loop.paused = true;
    }, step.min);
    for (const shot of step.shots) {
      const info = await page.evaluate(async (shot) => {
        const { KIND_ID } = await import('/js/data/citykinds.js');
        const { rebuildList } = await import('/js/game/city/state.js');
        const s = window.__frontline.session();
        const g = s.game;
        const c = g.city[0];
        const home = g.buildings.find((b) => b.main && b.team === 0);
        const cellXY = (t, i) => {
          const col = i % t.cols;
          return [t.x0 + (col + 0.5) * t.cell, t.y0 + ((i - col) / t.cols + 0.5) * t.cell];
        };
        let at = home ? [home.x, home.y] : [g.map.width / 2, g.map.height / 2];
        let zoom = 1.2;
        let note = '';
        if (shot.startsWith('gleise')) {
          const pts = [];
          for (const t of g.city) for (const i of t.list) if (t.kind[i] === KIND_ID.rail && t.team === 0) pts.push(cellXY(t, i));
          if (pts.length) at = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
          note = `${pts.length} Gleiszellen`;
        } else if (shot.startsWith('bruecke')) {
          const R = g.roads;
          for (let i = 0; R && i < R.kind.length; i++) {
            if (R.kind[i] === 2) {
              const col = i % R.cols;
              at = [(col + 0.5) * R.cell, ((i - col) / R.cols + 0.5) * R.cell];
              note = 'Brücke bei Zelle ' + i;
              break;
            }
          }
          if (!note) note = 'keine Brücke';
        } else if (shot === 'rand') {
          let best = null;
          for (const i of c.list) {
            const [x, y] = cellXY(c, i);
            if (!best || x < best[0]) best = [x, y];
          }
          if (best) at = best;
        } else if (shot === 'abriss') {
          // Straßen der Stadt (acht nächste Zellen) und der Karte (zehn nächste) abreißen, wie Abriss und Beschuss
          const near = (x, y) => Math.hypot(x - at[0], y - at[1]);
          const mine = c.list.filter((i) => c.kind[i] === KIND_ID.road).sort((a, b) => near(...cellXY(c, a)) - near(...cellXY(c, b)));
          for (const i of mine.slice(0, 8)) c.kind[i] = 0;
          rebuildList(c);
          const R = g.roads;
          const idx = [];
          for (let i = 0; R && i < R.kind.length; i++) if (R.kind[i] && R.kind[i] !== 2) idx.push(i);
          idx.sort((a, b) => near((a % R.cols + 0.5) * R.cell, (((a - (a % R.cols)) / R.cols) + 0.5) * R.cell) - near((b % R.cols + 0.5) * R.cell, (((b - (b % R.cols)) / R.cols) + 0.5) * R.cell));
          for (const i of idx.slice(0, 10)) R.kind[i] = 0;
          if (R) R.ver++;
          note = `${Math.min(8, mine.length)} Stadt- und ${Math.min(10, idx.length)} Kartenstraßenzellen entfernt`;
        }
        s.camera.zoom = zoom;
        s.camera.centerOn(at[0], at[1]);
        return { at, note, time: g.time };
      }, shot);
      await page.waitForTimeout(3000); // Kacheln malen (Budget je Bild), Boden und Nebel einschwingen
      for (const v of ['a', 'b']) {
        await page.screenshot({ path: `${out}/${stand}-${run.seed}-${shot}-${v}.png` });
        await page.waitForTimeout(400);
      }
      log.push({ seed: run.seed, shot, ...info, errors: errors.length });
      console.log(`Seed ${run.seed} ${shot}: ${info.note} bei ${info.at.map((v) => v.toFixed(0)).join(',')}, Spielzeit ${info.time.toFixed(1)} s`);
    }
  }
  await page.close();
}
writeFileSync(`${out}/${stand}-fotos.json`, JSON.stringify(log, null, 1));
await browser.close();
srv.close();
