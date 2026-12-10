// Fotos der Karte „Office City“ (Paket „Office City“): Wolkenkratzer und Bürogebäude im Spiel, Tag und Nacht, nah und fern.
// node tools/cityshots.mjs [Ordner] [Abfrage], z. B. node tools/cityshots.mjs .smoke/office-city "mood=night"
import { openGame } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/office-city';
const extra = process.argv[3] ?? '';
const query = ['wx=clear', /(^|&)mood=/.test(extra) ? '' : 'mood=day', extra].filter(Boolean).join('&'); // erste Angabe gilt
const g = await openGame({
  out,
  query,
  beforeGoto: (page) => page.addInitScript(() => localStorage.setItem('frontline-kartenwahl', 'fest:office-city')),
});
await g.page.mouse.move(640, 300);
await g.run(() => { window.__frontline.session().loop.paused = true; });
// Stellen (Anteile der Karte): Zentralplatz, Bankenviertel, Altstadt, Hauptbahnhof, Stadtpark, Übersicht
const only = process.env.SPOTS?.split(','); // nur diese Stellen (Namen), z. B. SPOTS=weit,typ-wk_prisma
const spots = [
  ['zentrum-nah', 0.5, 0.5, 2.2],
  ['zentrum', 0.5, 0.5, 1.2],
  ['banken', 0.5, 0.33, 1.6],
  ['altstadt', 0.5, 0.67, 1.8],
  ['bahnhof', 0.67, 0.48, 1.6],
  ['stadtpark', 0.64, 0.37, 1.4],
  ['weit', 0.5, 0.5, 0.55],
];
for (const [name, fx, fy, zoom] of spots.filter(([n]) => !only || only.includes(n))) {
  await g.run(([fx, fy, zoom]) => {
    const s = window.__frontline.session();
    s.renderer.camera.zoom = zoom;
    s.renderer.camera.centerOn(s.camera.mapW * fx, s.camera.mapH * fy);
  }, [fx, fy, zoom]);
  await g.page.waitForTimeout(1500);
  await g.shot(name);
}
// Nahaufnahme je Gebäudetyp der Großstadt (erstes Haus des Stils)
const styles = ['wk_glas', 'wk_deco', 'wk_prisma', 'wk_nadel', 'bu_riegel', 'bu_kontor', 'bu_campus', 'bu_wuerfel', 'bu_parkhaus'];
for (const st of styles.filter((st) => !only || only.includes(`typ-${st}`))) {
  const ok = await g.run(([st]) => {
    const s = window.__frontline.session();
    const b = s.game.map.town.buildings.find((o) => o.style === st && Math.abs(o.x - 5536) < 2600 && Math.abs(o.y - 5536) < 2600);
    if (!b) return false;
    s.renderer.camera.zoom = 2.6;
    s.renderer.camera.centerOn(b.x, b.y - 60);
    return true;
  }, [st]);
  if (!ok) continue;
  await g.page.waitForTimeout(1200);
  await g.shot(`typ-${st}`);
}
console.log('Karte:', await g.run(() => window.__frontline.session().game.map.name));
if (g.errors.length) console.log(g.errors.join('\n'));
await g.close();
