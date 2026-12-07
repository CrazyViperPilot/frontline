// Fotos zu Licht und Himmel (Paket „Grafik: Licht und Himmel“): Kartenrand mit Himmel, weiche Schatten, Leuchten nachts;
// gleicher Seed, gleiche Stellen, Spiel angehalten. node tools/skyshots.mjs <Ordner> [Abfrage], z. B. „sky=0“ zum Vergleich.
// Mit FPS=1 zusätzlich die Bildrate (5 s) je Stelle.
import { openGame, measureFps } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/licht';
const extra = process.argv[3] ? '&' + process.argv[3] : '';
// Stellen (Seed 3): [Name, Stimmung, x, y (Anteil der Karte), Zoom]
const spots = [
  ['rand-tag', 'day', 0.08, 0.06, 0.8],
  ['rand-abend', 'evening', 0.5, 0.04, 0.7],
  ['schatten', 'day', 0.5, 0.42, 2.6],
  ['stadt-nacht', 'night', 0.5, 0.42, 1.6],
  ['weit-morgen', 'morning', 0.5, 0.2, 0.6],
];
for (const mood of ['day', 'evening', 'night', 'morning']) {
  const mine = spots.filter((s) => s[1] === mood);
  if (!mine.length) continue;
  const g = await openGame({ seed: 3, out, query: `wx=clear&mood=${mood}${extra}` });
  await g.page.mouse.move(640, 300);
  await g.run(() => { window.__frontline.session().loop.paused = true; });
  for (const [name, , fx, fy, zoom] of mine) {
    await g.run(([fx, fy, zoom]) => {
      const s = window.__frontline.session();
      s.renderer.camera.zoom = zoom;
      s.renderer.camera.centerOn(s.camera.mapW * fx, s.camera.mapH * fy);
    }, [fx, fy, zoom]);
    await g.page.waitForTimeout(1500);
    await g.shot(name);
    if (process.env.FPS) console.log(name, JSON.stringify(await measureFps(g, 5000)));
  }
  if (g.errors.length) console.log(g.errors.join('\n'));
  await g.close();
}
