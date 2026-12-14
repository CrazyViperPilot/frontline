// Teilchen-Höchstlast der Kampfeffekte (Paket FX): feste Szene, 20 brennende Häuser (Stufe 3), je Seite 18 Panzer und 18 Schützen im Gefecht,
// dazu laufend Einschläge; gleicher Seed, gleiche Stelle. Liest je Bild fx3d.n und die Bildzeit, dazu die Bildrate (measureFps).
// node tools/fxstress.mjs [Abfrage, z. B. detail=mid] ; DEVICE=phone ; FRAMES=20 Probebilder ; FPS=1 mit Bildrate (nur mit GPU sinnvoll) ; ZOOMS=0.6,1.6 ; SHOT=Ordner (Foto je Zoom)
import { openGame, measureFps } from './smoke.mjs';

const query = `debug=1&wx=clear&mood=day${process.argv[2] ? '&' + process.argv[2] : ''}`;
const device = process.env.DEVICE ?? 'desktop';
const zooms = (process.env.ZOOMS ?? '0.6,1.6').split(',').map(Number);
const g = await openGame({ seed: 3, out: process.env.SHOT ?? '.smoke/fxstress', query, device });
try {
  await g.page.mouse.move(640, 300);
  const at = await g.run(() => {
    const s = window.__frontline.session();
    const gm = s.game;
    s.loop.paused = true;
    const hs = gm.houses;
    let best = hs[0];
    let bn = 0;
    for (const h of hs) {
      const k = hs.filter((o) => Math.hypot(o.x - h.x, o.y - h.y) < 300).length;
      if (k > bn) [bn, best] = [k, h];
    }
    const x = best.x + 200;
    const y = best.y;
    const ids = [[], []];
    for (let team = 0; team < 2; team++) {
      const side = team ? 1 : -1;
      for (let i = 0; i < 36; i++) {
        const u = gm.spawnUnit(i < 18 ? 'tank' : 'rifleman', team, x + side * (140 + (i % 6) * 24), y + ((i % 18) - 9) * 22);
        if (u) ids[team].push(u.id);
      }
    }
    for (let team = 0; team < 2; team++) gm.issue(team, { type: 'attackMove', ids: ids[team], x, y });
    gm.houses.filter((h) => h.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, 20).forEach((h) => (h.hp = h.maxHp * 0.12));
    s.loop.paused = false;
    return { x, y };
  });
  const aim = (zoom) => g.run(([x, y, zoom]) => {
    const cam = window.__frontline.session().renderer.camera;
    cam.zoom = zoom;
    cam.centerOn(x, y);
    for (let k = 0; k < 3; k++) {
      const p = cam.worldToScreen(x, y);
      cam.pan(cam.viewW / 2 - p.x, cam.viewH * 0.45 - p.y);
    }
  }, [at.x, at.y, zoom]);
  // Gefecht eine Weile laufen lassen (vorspulen), danach messen
  await g.run(() => {
    const s = window.__frontline.session();
    for (let i = 0; i < 20 * 14; i++) s.game.update(1 / 20);
  });
  for (const zoom of zooms) {
    await aim(zoom);
    await g.page.waitForTimeout(1500);
    const stat = await g.run(async (frames) => {
      const s = window.__frontline.session();
      const a = [];
      await new Promise((res) => {
        let k = 0;
        const tick = () => {
          a.push(s.renderer.fx3d.n);
          if (++k < Number(frames)) requestAnimationFrame(tick);
          else res();
        };
        requestAnimationFrame(tick);
      });
      a.sort((x, y) => x - y);
      return { max: a[a.length - 1], p50: a[a.length >> 1], cap: s.renderer.fx3d.cap, fires: s.game.houses.filter((h) => h.alive && h.hp < h.maxHp * 0.25).length };
    }, process.env.FRAMES ?? 20);
    const fps = process.env.FPS ? await measureFps(g, 4000) : 'ohne Bildrate (FPS=1 setzt sie)';
    console.log(`Zoom ${zoom}: Teilchen max ${stat.max}, Median ${stat.p50}, Puffergröße ${stat.cap}, Häuser ≥ Stufe 3 ${stat.fires} · ${JSON.stringify(fps)}`);
    if (process.env.SHOT) {
      await g.run(() => (window.__frontline.session().loop.paused = true));
      await g.shot(`stress-z${zoom}`);
      await g.run(() => (window.__frontline.session().loop.paused = false));
    }
  }
  console.log('Browserfehler:', g.errors.length);
  if (g.errors.length) console.log(g.errors.join('\n'));
} finally {
  await g.close();
}
