// Fotos der Gebäude (Paket „Grafik: Gebäude“): Fassaden, Dächer, Gebrauchsspuren; gleicher Seed, gleiche Stellen, Spiel angehalten.
// node tools/buildshots.mjs <Ordner> [Abfrage], z. B. node tools/buildshots.mjs .smoke/gebaeude/nachher "detail=mid"
// Mit FPS=1 zusätzlich die Bildrate (5 s) je Stelle.
import { openGame, measureFps } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/gebaeude';
const query = 'wx=clear&mood=day' + (process.argv[3] ? '&' + process.argv[3] : '');
const g = await openGame({ seed: 3, out, query });
await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
await g.run(() => { window.__frontline.session().loop.paused = true; });
// Stellen (Seed 3): Stadt ganz nah, Stadt nah, Stadt mittel, Übersicht
const spots = [
  ['ganznah', 0.5, 0.42, 4],
  ['nah', 0.5, 0.42, 2.6],
  ['mittel', 0.47, 0.45, 1.6],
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
