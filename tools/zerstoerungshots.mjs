// Fotos „Zerstörung – Grundlage“: Häuserkampf in der Kartenstadt, Stadt unter Artillerie, Militärgebäude, je mit Schadensstufen 0 … 3
// (reihum je Gebäude gesetzt, Spiel angehalten). node tools/zerstoerungshots.mjs <Ordner> [Abfrage], z. B.
// node tools/zerstoerungshots.mjs .smoke/zerstoerung/nachher "detail=high". LOOKS=tag,nacht nur diese Lagen; FPS=1 zusätzlich die Bildrate
// (5 s) je Lage; DEVICE=phone für das Telefon; HEIL=1 setzt keinen Schaden (Vergleich).
// BURST=0.4,1.5 (Paket „Zerstörung – Trümmer und Brand“): Schaden erst bei laufender Partie über combat.hit setzen (Stufenwechsel,
// jedes vierte Gebäude stürzt ein), dann je Zeitpunkt (Spielsekunden nach dem Treffer) ein Foto: Staub, Trümmer, Staubwalze, Brand.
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
const bursts = process.env.BURST?.split(',').map(Number);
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
  }, !!process.env.HEIL || !!bursts);
  if (bursts) {
    // Trümmer und Brand: je Ort die Gebäude im Umkreis treffen, Partie laufen lassen, zu den Zeitpunkten anhalten und fotografieren
    for (const [name, x, y] of spots) {
      await g.run(([x, y]) => {
        const s = window.__frontline.session();
        const cam = s.renderer.camera;
        cam.zoom = 1.6;
        cam.centerOn(x, y);
        for (let k = 0; k < 3; k++) {
          const p = cam.worldToScreen(x, y);
          cam.pan(cam.viewW / 2 - p.x, cam.viewH * 0.45 - p.y);
        }
      }, [x, y]);
      await g.page.waitForTimeout(1500); // heile Stufen einmal sehen (DamageWatch)
      const t0 = await g.run(async ([x, y]) => {
        const { hit } = await import('/js/game/combat.js');
        const s = window.__frontline.session();
        const gm = s.game;
        const frac = [0.3, 0.6, 0.85, 1]; // Stufe 1, 2, 3, Einsturz
        const near = (o) => Math.hypot(o.x - x, o.y - y) < 260;
        const ts = [...gm.houses.filter((h) => h.alive && near(h)), ...gm.buildings.filter((b) => b.alive && b.built && near(b))];
        for (const c of gm.city) for (const e of c.ents.values()) if (e.alive && near(e)) ts.push(e);
        ts.forEach((t, i) => {
          const max = t.maxHp ?? t.def.hp;
          const f = frac[i % 4];
          hit(gm, t, f >= 1 ? t.hp + 1 : t.hp - max * (1 - f));
        });
        s.loop.paused = false;
        return gm.time;
      }, [x, y]);
      for (const dt of bursts) {
        await g.page.waitForFunction((t) => window.__frontline.session().game.time >= t, t0 + dt, { timeout: 60000, polling: 16 });
        await g.run(() => (window.__frontline.session().loop.paused = true));
        await g.page.waitForTimeout(400);
        await g.shot(`${look}-${name}-truemmer-${dt}s`);
        await g.run(() => (window.__frontline.session().loop.paused = false));
      }
      await g.run(() => (window.__frontline.session().loop.paused = true));
    }
    if (g.errors.length) console.log(look, g.errors.join('\n'));
    await g.close();
    continue;
  }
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
