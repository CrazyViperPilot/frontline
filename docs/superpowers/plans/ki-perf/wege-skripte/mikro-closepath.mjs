// Paket WEGE, Phase 1: Mikromessung im Browser (Hardware-Chromium): Kosten von Path2D.closePath in Abhängigkeit von der Zahl der
// Teilpfade je Pfad. Zeigt, dass closePath mit der Teilpfadzahl wächst (insgesamt quadratisch). Aufruf: NODE_PATH=C:/Users/daniel/pw/node_modules node mikro-closepath.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ headless: false, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto('about:blank');
console.log(await p.evaluate(() => {
  // 24 Pfade mit je `per` Rechtecken (moveTo, 3 × lineTo, optional closePath), Zeit in ms
  const run = (close, per) => {
    const t = performance.now();
    const paths = [];
    for (let k = 0; k < 24; k++) {
      const P = new Path2D();
      for (let i = 0; i < per; i++) {
        P.moveTo(i, 0);
        P.lineTo(i + 5, 0);
        P.lineTo(i + 5, 5);
        P.lineTo(i, 5);
        if (close) P.closePath();
      }
      paths.push(P);
    }
    return +(performance.now() - t).toFixed(1);
  };
  const out = [];
  for (const per of [64, 256, 1024]) out.push({ teilpfade: per, mitClose: run(true, per), ohneClose: run(false, per) });
  return JSON.stringify(out);
}));
await b.close();
