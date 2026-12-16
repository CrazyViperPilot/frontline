// Misst DOM-Schreibvorgänge im HUD und Layout-/Style-Zahlen (CDP) in der Stressszene.
// Aufruf: node docs/superpowers/plans/ki-perf/hud-skripte/hud-zaehlen.mjs [--runs 3] [--seconds 60] [--out datei.json]
// Szene: ?stress=5&perf=1&seed=7 (Eroberung, 4 KIs, 5 Spielminuten vorgespult, danach 60 s Echtzeit).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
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
const runs = Number(opt('runs', 1));
const seconds = Number(opt('seconds', 60));
const out = opt('out', '');
const { chromium } = await loadPlaywright();
const { srv, port } = await serve();

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const results = [];
for (let run = 1; run <= runs; run++) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`Seite: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_(TUNNEL|NAME|INTERNET|PROXY|CONNECTION)/.test(m.text())) errors.push(`Konsole: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:${port}/?stress=5&perf=1&seed=7`);
  await page.waitForFunction(() => !document.getElementById('hud')?.hidden && !!document.querySelector('#hud .top') && document.getElementById('overlay')?.hidden === true, null, { timeout: 180000 });
  await page.waitForTimeout(1000); // Anfangslayout und Messanzeige setzen sich fest

  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const readMetrics = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
  };
  const m0 = await readMetrics();

  const dom = await page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const hud = document.getElementById('hud');
        if (!hud) return resolve({ error: 'HUD-Container #hud fehlt' });
        const counts = { records: 0, childList: 0, attributes: 0, characterData: 0, addedNodes: 0, removedNodes: 0 };
        const observer = new MutationObserver((list) => {
          for (const r of list) {
            counts.records++;
            if (r.type === 'childList') {
              counts.childList++;
              counts.addedNodes += r.addedNodes.length;
              counts.removedNodes += r.removedNodes.length;
            } else if (r.type === 'attributes') counts.attributes++;
            else if (r.type === 'characterData') counts.characterData++;
          }
        });
        observer.observe(hud, { subtree: true, childList: true, attributes: true, characterData: true });
        setTimeout(() => {
          const rest = observer.takeRecords();
          for (const r of rest) {
            counts.records++;
            if (r.type === 'childList') {
              counts.childList++;
              counts.addedNodes += r.addedNodes.length;
              counts.removedNodes += r.removedNodes.length;
            } else if (r.type === 'attributes') counts.attributes++;
            else if (r.type === 'characterData') counts.characterData++;
          }
          observer.disconnect();
          resolve(counts);
        }, ms);
      }),
    seconds * 1000,
  );

  const m1 = await readMetrics();
  const delta = (key) => (m1[key] ?? 0) - (m0[key] ?? 0);
  const entry = {
    run,
    url: '/?stress=5&perf=1&seed=7',
    seconds,
    dom,
    layoutCount: delta('LayoutCount'),
    recalcStyleCount: delta('RecalcStyleCount'),
    layoutDurationMs: delta('LayoutDuration') * 1000,
    recalcStyleDurationMs: delta('RecalcStyleDuration') * 1000,
    taskDurationMs: delta('TaskDuration') * 1000,
    errors,
  };
  results.push(entry);
  console.log(JSON.stringify(entry));
  await browser.close();
}
srv.close();

const summary = {
  runs: results.length,
  seconds,
  domRecordsMedian: median(results.map((r) => r.dom.records)),
  domChildListMedian: median(results.map((r) => r.dom.childList)),
  addedNodesMedian: median(results.map((r) => r.dom.addedNodes)),
  layoutCountMedian: median(results.map((r) => r.layoutCount)),
  recalcStyleCountMedian: median(results.map((r) => r.recalcStyleCount)),
  layoutDurationMsMedian: median(results.map((r) => r.layoutDurationMs)),
  recalcStyleDurationMsMedian: median(results.map((r) => r.recalcStyleDurationMs)),
};
console.log('MEDIAN ' + JSON.stringify(summary));
if (out) {
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify({ summary, results }, null, 2) + '\n');
}
