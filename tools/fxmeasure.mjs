// Teilchenzahl der Kampfeffekte im langen Lauf (Paket FX): beide Seiten KI, je Durchgang 15 Spielsekunden vorgespult, dann 2,5 s gezeichnet; Kamera bleibt auf dem größten Gefecht.
// Je Bild wird fx3d.n (Teilchen dieses Bildes), die Zahl gemerkter Einschläge und die Bildzeit gelesen; je Spielminute eine Zeile
// mit Höchstwert, 95-%-Wert und Mittel. Danach muss die Zahl nach Minute 5 flach bleiben (kein Anwachsen).
// node tools/fxmeasure.mjs [Minuten=8] [Abfrage, z. B. detail=mid] ; DEVICE=phone für das Telefon; SEED=3
import { openGame } from './smoke.mjs';

const minutes = Number(process.argv[2] ?? 8);
const query = `debug=1&wx=clear&mood=day${process.argv[3] ? '&' + process.argv[3] : ''}`;
const g = await openGame({ seed: Number(process.env.SEED ?? 3), out: '.smoke/fxmeasure', query, device: process.env.DEVICE ?? 'desktop' });
try {
  await g.run(async () => {
    const { AI } = await import('/js/ai/ai.js');
    const s = window.__frontline.session();
    const blue = new AI(s.game, 0, 'normal');
    const step = s.game.update.bind(s.game);
    s.game.update = (dt) => {
      blue.update(dt);
      step(dt);
    };
    s.loop.speed = 1;
    window.__ff = (sec) => {
      for (let i = 0; i < sec * 20; i++) s.game.update(1 / 20); // Vorspulen ohne Zeichnen (die Schleife schafft im Browser ohne GPU kaum 1 Spielsekunde je Sekunde)
    };
    const w = (window.__fxm = { rows: new Map(), last: 0 });
    const tick = (t) => {
      const fx = s.renderer.fx3d;
      const m = Math.floor(s.game.time / 60);
      const r = w.rows.get(m) ?? { n: [], mem: 0, ms: 0 };
      r.n.push(fx.n);
      r.mem = Math.max(r.mem, fx.mem.size);
      if (w.last) r.ms = Math.max(r.ms, t - w.last);
      w.last = t;
      w.rows.set(m, r);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const t0 = Date.now();
  let k = 0;
  let rows = [];
  const grab = () => g.run(() => [...window.__fxm.rows].map(([m, r]) => {
    const a = [...r.n].sort((x, y) => x - y);
    return { m, max: a[a.length - 1], p95: a[Math.floor(a.length * 0.95)], avg: a.reduce((s, x) => s + x, 0) / a.length, mem: r.mem, ms: r.ms, frames: a.length };
  }));
  try {
    while (Date.now() - t0 < (minutes + 3) * 60000) {
      const t = await g.run((k) => {
        const s = window.__frontline.session();
        window.__ff(15);
        const game = s.game;
        const alive = game.units.filter((u) => u.alive);
        let best = null;
        let bn = 0;
        for (let i = 0; i < alive.length; i += 3) {
          const u = alive[i];
          const n = alive.filter((e) => e.team !== u.team && Math.abs(e.x - u.x) < 500 && Math.abs(e.y - u.y) < 500).length;
          if (n > bn) [bn, best] = [n, u];
        }
        const p = best ?? game.zone;
        s.camera.zoom = [1, 1.6, 0.6][k % 3];
        s.camera.centerOn(p.x, p.y);
        return game.time;
      }, k++);
      rows = await grab();
      if (process.env.VERBOSE) console.log('t', t.toFixed(0), 'real', ((Date.now() - t0) / 1000).toFixed(0), 'n', rows.at(-1)?.max);
      if (t / 60 >= minutes) break;
      await g.page.waitForTimeout(2500);
    }
  } catch (e) {
    console.log('Abbruch:', String(e.message).split('\n')[0]);
  }
  console.log('Min   Teilchen max   p95   Mittel   Einschläge   langsamstes Bild ms   Bilder');
  for (const r of rows) console.log(String(r.m).padStart(3), String(r.max).padStart(13), String(r.p95).padStart(6), r.avg.toFixed(0).padStart(8), String(r.mem).padStart(12), r.ms.toFixed(0).padStart(21), String(r.frames).padStart(8));
  console.log('Browserfehler:', g.errors.length);
  if (g.errors.length) console.log(g.errors.join('\n'));
} finally {
  await g.close();
}
