// Fotos „Grafik – Gesamtabnahme“: gleiche Stellen bei Tag, Morgen, Abend, Nacht, Regen und Winter (Seed 3, Spiel angehalten):
// Kartenstadt nah, Stadt fern, eigene Basis, Gefecht (je Seite Panzer und Schützen, 6 Spielsekunden aufeinander zu, zwei Häuser brennen).
// Läuft auch in alten Ständen (Vergleich in einem git worktree, Skript dorthin kopieren).
// node tools/abnahmeshots.mjs <Ordner> [Abfrage], z. B. node tools/abnahmeshots.mjs .smoke/abnahme/nachher "detail=high"
// LOOKS=tag,nacht nur diese Lagen; DEVICE=phone für das Telefon; FPS=1 zusätzlich die Bildrate (5 s) über dem Gefecht.
import { openGame, measureFps } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/abnahme';
const extra = process.argv[3] ? '&' + process.argv[3] : '';
const device = process.env.DEVICE ?? 'desktop';
const looks = [
  ['tag', 'wx=clear&mood=day'],
  ['morgen', 'wx=clear&mood=morning'],
  ['abend', 'wx=clear&mood=evening'],
  ['nacht', 'wx=clear&mood=night'],
  ['regen', 'wx=rain&mood=day'],
  ['winter', 'weather=winter&wx=snow&mood=day'],
];
const only = process.env.LOOKS?.split(',');

/** Kamera auf (x, y) mit Zoom; Ziel auf 45 % der Bildhöhe (unten liegen Minimap und Auswahl). */
const aim = (g, x, y, zoom) =>
  g.run(([x, y, zoom]) => {
    const cam = window.__frontline.session().renderer.camera;
    cam.zoom = zoom;
    cam.centerOn(x, y);
    for (let k = 0; k < 3; k++) {
      const p = cam.worldToScreen(x, y);
      cam.pan(cam.viewW / 2 - p.x, cam.viewH * 0.45 - p.y);
    }
  }, [x, y, zoom]);

for (const [look, q] of looks.filter(([l]) => !only || only.includes(l))) {
  const g = await openGame({ seed: 3, out, query: `debug=1&${q}${extra}`, device });
  await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
  const at = await g.run(() => {
    const s = window.__frontline.session();
    s.loop.paused = true;
    const gm = s.game;
    const hs = gm.houses;
    let best = hs[0], bn = 0;
    for (const h of hs) {
      const k = hs.filter((o) => Math.hypot(o.x - h.x, o.y - h.y) < 300).length;
      if (k > bn) [bn, best] = [k, h];
    }
    const hq = gm.buildings.find((b) => b.main && b.team === 0) ?? gm.buildings.find((b) => b.team === 0);
    return { town: [best.x, best.y], hq: [hq.x, hq.y] };
  });
  for (const [name, [x, y], zoom] of [['stadt-nah', at.town, 2.4], ['stadt-fern', at.town, 0.6], ['basis', at.hq, 1.3]]) {
    await aim(g, x, y, zoom);
    await g.page.waitForTimeout(1500);
    await g.shot(`${look}-${name}`);
  }
  // Gefecht am Rand der Kartenstadt: je Seite 3 Panzer und 6 Schützen, aufeinander zu
  const [gx, gy] = await g.run(([tx, ty]) => {
    const s = window.__frontline.session();
    const gm = s.game;
    const x = tx + 260;
    const y = ty;
    const ids = [[], []];
    for (let team = 0; team < 2; team++) {
      const side = team ? 1 : -1;
      for (let i = 0; i < 9; i++) {
        const u = gm.spawnUnit(i < 3 ? 'tank' : 'rifleman', team, x + side * (150 + (i % 3) * 22), y + (i - 4) * 24);
        if (u) ids[team].push(u.id);
      }
    }
    for (let team = 0; team < 2; team++) gm.issue(team, { type: 'attackMove', ids: ids[team], x, y });
    // zwei Häuser nahe dem Gefecht brennen (Schadensstufe 3), eins mit Löchern (Stufe 2)
    const near = gm.houses.filter((h) => h.alive).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    near.slice(0, 3).forEach((h, i) => (h.hp = h.maxHp * (i < 2 ? 0.15 : 0.4)));
    s.loop.paused = false;
    return [x, y];
  }, at.town);
  await aim(g, gx, gy, 1.6);
  const t0 = await g.run(() => window.__frontline.session().game.time);
  await g.page.waitForFunction((t) => window.__frontline.session().game.time >= t, t0 + 6, { timeout: 120000, polling: 16 });
  if (process.env.FPS) console.log(device, look, 'gefecht', JSON.stringify(await measureFps(g, 5000)));
  await g.run(() => (window.__frontline.session().loop.paused = true));
  await g.page.waitForTimeout(500);
  await g.shot(`${look}-gefecht`);
  if (g.errors.length) console.log(look, g.errors.join('\n'));
  await g.close();
}
