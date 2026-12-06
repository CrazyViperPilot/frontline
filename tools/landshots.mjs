// Fotos der Landschaft (Paket „Grafik: Landschaft“): Boden, Gras, Bäume; gleicher Seed, gleiche Stellen, Spiel angehalten.
// node tools/landshots.mjs <Ordner> [Abfrage], z. B. node tools/landshots.mjs .smoke/landschaft/nachher "detail=mid"
// Mit FPS=1 zusätzlich die Bildrate (5 s) je Stelle.
import { openGame, measureFps } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/landschaft';
const query = 'wx=clear&mood=day' + (process.argv[3] ? '&' + process.argv[3] : '');
const g = await openGame({ seed: 3, out, query });
await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
await g.run(() => { window.__frontline.session().loop.paused = true; });
// Stellen (Seed 3): Stadt nah, Bäume auf dem Land nah und mittel, Land mittel, Übersicht
const spots = [
  ['nah', 0.5, 0.42, 2.6],
  ['baeume', 0.135, 0.19, 2.4],
  ['land', 0.3, 0.84, 1.4],
  ['weit', 0.5, 0.5, 0.9],
];
for (const [name, fx, fy, zoom] of spots) {
  await g.run(([fx, fy, zoom]) => {
    const s = window.__frontline.session();
    s.renderer.camera.zoom = zoom;
    s.renderer.camera.centerOn(s.camera.mapW * fx, s.camera.mapH * fy);
  }, [fx, fy, zoom]);
  await g.page.waitForTimeout(1200);
  await g.shot(name);
  if (process.env.FPS) console.log(name, JSON.stringify(await measureFps(g, 5000)));
}
if (g.errors.length) console.log(g.errors.join('\n'));
await g.close();
