import { openGame } from './smoke.mjs';
import { writeFileSync } from 'node:fs';
const out = process.argv[2];
const all = new Map(); // url → Map(fnName@offset → count)
const add = (cov) => {
  for (const e of cov) {
    if (!e.url.includes('/js/')) continue;
    const u = e.url.replace(/^.*?\/js\//, 'js/');
    const m = all.get(u) ?? new Map();
    for (const f of e.functions) {
      const r = f.ranges[0];
      const k = `${f.functionName || '(anon)'}@${r.startOffset}`;
      m.set(k, (m.get(k) ?? 0) + r.count);
    }
    all.set(u, m);
  }
};
for (const [seed, query] of [[7, 'stress=10&shadows=high&weather=winter&wx=snow'], [3, 'stress=8&shadows=mid&river=1&weather=summer&wx=rain']]) {
  const g = await openGame({ seed, query, scale: 1, start: false, coverage: true, beforeGoto: async (page) => page.coverage.startJSCoverage({ resetOnNavigation: false, reportAnonymousScripts: false }) });
  const page = g.page;
  if (!g.coverageStarted) { /* falls openGame es nicht kennt */ }
  await page.waitForFunction(() => { const s = window.__frontline?.session?.(); return s && s.game.time > 470; }, null, { timeout: 240000 });
  await g.run(async () => {
    const s = window.__frontline.session(); s.loop.paused = false; s.loop.speed = 3;
    const spots = [...s.game.buildings.filter((b) => b.alive), ...(s.game.map.town?.buildings ?? []).slice(0, 30)];
    for (let i = 0; i < spots.length; i += 2) {
      const b = spots[i];
      for (const z of [1.6, 0.6]) { s.camera.zoom = z; s.camera.centerOn(b.x, b.y); await new Promise((r) => requestAnimationFrame(r)); }
    }
    s.camera.turn = 0.4; s.camera.tilt = 0.9; await new Promise((r) => setTimeout(r, 500));
    const u = s.game.units.find((u) => u.team === 0); if (u) { s.controller.view.sel = [u]; }
  });
  for (const k of ['F1', 'Escape', 'p', 'Escape', 'y', 'y', 'F3', 'F3']) { await page.keyboard.press(k); await page.waitForTimeout(400); }
  await page.mouse.move(400, 300); await page.mouse.down(); await page.mouse.move(600, 450); await page.mouse.up();
  await page.waitForTimeout(2000);
  add(await page.coverage.stopJSCoverage());
  console.log('Partie', seed, 'Fehler:', g.errors.slice(0, 3));
  await g.close();
}
writeFileSync(out, JSON.stringify(Object.fromEntries([...all].map(([u, m]) => [u, Object.fromEntries(m)]))));
process.exit(0);
