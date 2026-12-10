// Fotos „Zerstörung – Grundlage“: Häuserkampf in der Kartenstadt, Stadt unter Artillerie, Militärgebäude, je mit Schadensstufen 0 … 3
// (reihum je Gebäude gesetzt, Spiel angehalten). node tools/zerstoerungshots.mjs <Ordner> [Abfrage], z. B.
// node tools/zerstoerungshots.mjs .smoke/zerstoerung/nachher "detail=high". LOOKS=tag,nacht nur diese Lagen; FPS=1 zusätzlich die Bildrate
// (5 s) je Lage; DEVICE=phone für das Telefon; HEIL=1 setzt keinen Schaden (Vergleich).
import { openGame, measureFps } from './smoke.mjs';

const out = process.argv[2] ?? '.smoke/zerstoerung';
const extra = process.argv[3] ? '&' + process.argv[3] : '';
const device = process.env.DEVICE ?? 'desktop';
const looks = [
  ['tag', 'wx=clear&mood=day'],
  ['abend', 'wx=clear&mood=evening'],
  ['nacht', 'wx=clear&mood=night'],
];
const only = process.env.LOOKS?.split(',');
for (const [look, q] of looks.filter(([l]) => !only || only.includes(l))) {
  const g = await openGame({ seed: 3, out, query: `debug=1&${q}${extra}`, device });
  await g.page.mouse.move(640, 300); // nicht am Rand: sonst schiebt der Rand die Kamera
  const spots = await g.run((heil) => {
    const s = window.__frontline.session();
    s.loop.paused = true;
    const gm = s.game;
    const frac = [0, 0.3, 0.6, 0.85]; // Schadensanteil je Stufe 0 … 3
    // Kartenstadt: Häuser reihum in Stufe 0 … 3; Bild über dem dichtesten Häuserhaufen
    const hs = gm.houses;
    hs.forEach((h, i) => {
      if (!heil) h.hp = h.maxHp * (1 - frac[i % 4]);
    });
    let best = hs[0], bn = 0;
    for (const h of hs) {
      const k = hs.filter((o) => Math.hypot(o.x - h.x, o.y - h.y) < 300).length;
      if (k > bn) [bn, best] = [k, h];
    }
    const hx = best.x, hy = best.y;
    // eigene Stadt: Zellen reihum
    const c = gm.city.find((x) => x.team === 0) ?? gm.city[0];
    let n = 0, cx = 0, cy = 0;
    const at = [];
    for (const [i, e] of c.ents) {
      if (!heil) e.hp = e.def.hp * (1 - frac[n % 4]);
      const col = i % c.cols;
      at.push([c.x0 + (col + 0.5) * c.cell, c.y0 + ((i - col) / c.cols + 0.5) * c.cell]);
      cx += at[n][0];
      cy += at[n][1];
      n++;
    }
    // Bild über der Zelle nahe der Mitte der Stadt
    const mid = [cx / Math.max(1, n), cy / Math.max(1, n)];
    [cx, cy] = at.sort((a, b) => Math.hypot(a[0] - mid[0], a[1] - mid[1]) - Math.hypot(b[0] - mid[0], b[1] - mid[1]))[0] ?? mid;
    // Militärgebäude von Blau reihum
    const bs = gm.buildings.filter((b) => b.team === 0 && b.built && b.alive);
    bs.forEach((b, i) => {
      if (!heil) b.hp = b.maxHp * (1 - frac[i % 4]);
    });
    const hq = bs.find((b) => b.type === 'fob') ?? bs[0];
    return [['haeuserkampf', hx, hy], ['stadt', cx, cy], ['militaer', hq?.x ?? hx, hq?.y ?? hy]];
  }, !!process.env.HEIL);
  for (const [name, x, y] of spots) {
    for (const [zn, zoom] of [['nah', 2.4], ['mittel', 1.3]]) {
      await g.run(([x, y, zoom]) => {
        const s = window.__frontline.session();
        s.renderer.camera.zoom = zoom;
        const cam = s.renderer.camera;
        cam.centerOn(x, y);
        // Ziel auf 45 % der Bildhöhe (unten liegen Minimap und Auswahl); pan schiebt den Inhalt um den Versatz
        for (let k = 0; k < 3; k++) {
          const p = cam.worldToScreen(x, y);
          cam.pan(cam.viewW / 2 - p.x, cam.viewH * 0.45 - p.y);
        }
      }, [x, y, zoom]);
      await g.page.waitForTimeout(1500);
      await g.shot(`${look}-${name}-${zn}`);
    }
  }
  if (process.env.FPS) {
    await g.run(([x, y]) => window.__frontline.session().renderer.camera.centerOn(x, y), [spots[1][1], spots[1][2]]);
    console.log(device, look, JSON.stringify(await measureFps(g, 5000)));
  }
  if (g.errors.length) console.log(look, g.errors.join('\n'));
  await g.close();
}
