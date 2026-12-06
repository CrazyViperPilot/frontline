// Fotos der Kampfeffekte (Paket „Grafik: Kampfeffekte“): ein Panzer brennt, rundum schlagen Granaten ein; gleicher Seed, gleiche Stelle.
// node tools/fxshots.mjs <Ordner> [Abfrage], z. B. node tools/fxshots.mjs .smoke/kampfeffekte/nachher "detail=mid"
import { openGame } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/kampfeffekte';
const query = 'wx=clear&mood=day' + (process.argv[3] ? '&' + process.argv[3] : '');
const g = await openGame({ seed: 3, out, query });
await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
await g.run(() => {
  const s = window.__frontline.session();
  const t = s.game.units.find((u) => u.team === 0 && u.def.armor !== 'inf' && u.def.radius > 10);
  t.hp = t.maxHp * 0.12;
  t.x = s.camera.mapW / 2 + 600; // auf freies Feld neben der Mitte
  t.y = s.camera.mapH / 2 + 600;
  s.renderer.camera.zoom = 2.6;
  s.renderer.camera.centerOn(t.x - 140, t.y - 140);
  window.__fxTank = t;
});
// Einschläge über drei Sekunden Spielzeit, Muster fest (kein Zufall)
for (let i = 0; i < 10; i++) {
  await g.run((i) => {
    const s = window.__frontline.session();
    const t = window.__fxTank;
    const a = i * 2.4;
    const d = 60 + (i % 3) * 45;
    s.game.addEffect('explosion', t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, 1, t.x, t.y, i % 4 === 0 ? 'artillery' : 'cannon');
    s.game.addEffect('muzzle', t.x + 30, t.y - 20, 0, t.x + 200, t.y, 'cannon');
  }, i);
  await g.page.waitForTimeout(250);
}
await g.run((v) => { const s = window.__frontline.session(); s.loop.paused = true; if (v) Object.assign(s.renderer.fx3d, JSON.parse(v)); }, process.env.FXSET ?? '');
await g.page.waitForTimeout(400);
await g.shot('kampf');
if (g.errors.length) console.log(g.errors.join('\n'));
await g.close();
