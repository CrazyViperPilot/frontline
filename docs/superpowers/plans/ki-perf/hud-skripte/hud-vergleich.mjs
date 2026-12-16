// Nimmt HUD-Inhalte zu festen, deterministischen Simulationszeitpunkten auf (Vergleich vor/nach Umbau).
// Aufruf: node docs/superpowers/plans/ki-perf/hud-skripte/hud-vergleich.mjs --out datei.json [--shots ordner]
// Szene: ?debug=1&seed=7 (klassisch), Schleife sofort pausiert; danach feste Schritte mit denselben KI-/Spielschritten.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { serve } from '../../../../../tools/smoke.mjs';

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    return createRequire(import.meta.url)('playwright');
  }
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const out = opt('out', '');
const shotDir = opt('shots', '');
const { chromium } = await loadPlaywright();
const { srv, port } = await serve();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`Seite: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error' && !/ERR_(TUNNEL|NAME|INTERNET|PROXY|CONNECTION)/.test(m.text())) errors.push(`Konsole: ${m.text()}`);
});
// Schleife schon beim Anlegen der Partie pausieren, damit die Simulationszeit exakt bei 0 beginnt.
await page.addInitScript(() => {
  let s;
  Object.defineProperty(window, 'frontline', {
    configurable: true,
    get: () => s,
    set: (v) => {
      s = v;
      if (v?.loop) v.loop.paused = true;
    },
  });
});
await page.goto(`http://127.0.0.1:${port}/?debug=1&seed=7`);
await page.waitForTimeout(500);
await page.click('button.primary');
await page.waitForFunction(() => window.__frontline?.session()?.game && window.__frontline?.session()?.hud, null, { timeout: 60000 });
await page.waitForTimeout(300);

if (shotDir) await mkdir(shotDir, { recursive: true });
const snapshots = [];
const capture = async (label) =>
  page.evaluate((label) => {
    const s = window.__frontline.session();
    s.hud.refresh();
    const html = (sel) => document.querySelector(sel)?.innerHTML ?? null;
    return {
      label,
      gameTime: s.game.time,
      top: html('.top'),
      res: html('.res-row'),
      pts: html('.pts'),
      zone: html('[data-zone]'),
      hot: html('[data-hot]'),
      clock: html('.clock'),
      cap: document.querySelector('[data-cap]')?.getAttribute('style') ?? null,
    };
  }, label);

snapshots.push(await capture('t0'));
for (const minute of [1, 2]) {
  const steps = minute === 1 ? 1200 : 1200; // dt 0,05 s → je 60 s Spielzeit
  await page.evaluate((n) => {
    const s = window.__frontline.session();
    const dt = 0.05;
    for (let i = 0; i < n; i++) {
      for (const a of s.ai) a.update(dt);
      s.game.update(dt);
    }
  }, steps);
  snapshots.push(await capture(`min${minute}`));
  if (shotDir) {
    await page.evaluate(() => {
      const s = window.__frontline.session();
      s.renderer.render(s.controller.view);
      s.renderer.gl.getContext().finish();
    });
    await page.screenshot({ path: join(shotDir, `debug-seed7-min${minute}.png`) });
  }
}
await browser.close();
srv.close();
if (out) {
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify({ snapshots, errors }, null, 2) + '\n');
}
console.log(JSON.stringify({ snapshots: snapshots.map((s) => ({ label: s.label, gameTime: s.gameTime, topLength: s.top?.length })), errors }));
