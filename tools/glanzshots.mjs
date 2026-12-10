// Fotos „Glanz – Abnahme“: Stadt, Einheiten und Straßen bei Tag, Abend, Nacht und Regen; gleicher Seed, gleiche Stellen, Spiel angehalten.
// node tools/glanzshots.mjs <Ordner> [Abfrage], z. B. node tools/glanzshots.mjs .smoke/glanz/nachher "detail=high"
// Mit FPS=1 zusätzlich die Bildrate (5 s) je Lage; DEVICE=phone für das Telefon; LOOKS=regen,nacht nur diese Lagen.
import { openGame, measureFps } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/glanz';
const extra = process.argv[3] ? '&' + process.argv[3] : '';
const device = process.env.DEVICE ?? 'desktop';
const looks = [
  ['tag', 'wx=clear&mood=day'],
  ['abend', 'wx=clear&mood=evening'],
  ['nacht', 'wx=clear&mood=night'],
  ['regen', 'wx=rain&mood=day'],
  ['regenabend', 'wx=rain&mood=evening'],
  ['regennacht', 'wx=rain&mood=night'],
];
const only = process.env.LOOKS?.split(',');
for (const [look, q] of looks.filter(([l]) => !only || only.includes(l))) {
  const g = await openGame({ seed: 3, out, query: q + extra, device });
  await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
  await g.run(() => { window.__frontline.session().loop.paused = true; });
  // Stellen (Seed 3): Stadt nah und mittel, eigene Einheiten nah
  const spots = [
    ['stadt', 0.5, 0.42, 2.6],
    ['stadtmittel', 0.52, 0.45, 1.6],
    ['einheiten', null, null, 2.6],
  ];
  for (const [name, fx, fy, zoom] of spots) {
    await g.run(([fx, fy, zoom]) => {
      const s = window.__frontline.session();
      s.renderer.camera.zoom = zoom;
      if (fx === null) {
        const mine = s.game.units.filter((x) => x.team === 0 && x.alive);
        const u = mine.find((x) => x.type !== 'truck') ?? mine[0];
        s.renderer.camera.centerOn(u.x, u.y);
      } else s.renderer.camera.centerOn(s.camera.mapW * fx, s.camera.mapH * fy);
    }, [fx, fy, zoom]);
    await g.page.waitForTimeout(1500);
    await g.shot(`${look}-${name}`);
  }
  if (process.env.FPS) console.log(device, look, JSON.stringify(await measureFps(g, 5000)));
  if (g.errors.length) console.log(look, g.errors.join('\n'));
  await g.close();
}
