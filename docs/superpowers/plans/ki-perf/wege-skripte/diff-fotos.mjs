// Paket WEGE, Phase 2: vergleicht die Fotos von fotos-wege.mjs Pixel für Pixel (Canvas im Browser): vor-<szene>-a gegen nach-<szene>-a, dazu den
// Rauschwert vor-a gegen vor-b (dieselbe Szene zweimal). Ausgabe je Szene: Zahl der Pixel mit Unterschied > 8 (Summe der Kanäle), Anteil, größter Unterschied.
// Aufruf: NODE_PATH=C:/Users/daniel/pw/node_modules node diff-fotos.mjs <Ordner> [Ausgabe-Markdown]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const [dir, mdOut] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)('playwright');
const files = readdirSync(dir).filter((f) => f.endsWith('.png'));
const scenes = [...new Set(files.filter((f) => f.startsWith('vor-')).map((f) => f.replace(/^vor-/, '').replace(/-[ab]\.png$/, '')))].sort();
const b64 = (f) => readFileSync(join(dir, f)).toString('base64');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto('about:blank');
const cmp = (x, y) =>
  page.evaluate(
    async ([x, y]) => {
      const load = (b) =>
        new Promise((res) => {
          const im = new Image();
          im.onload = () => res(im);
          im.src = `data:image/png;base64,${b}`;
        });
      const [A, B] = await Promise.all([load(x), load(y)]);
      const get = (im) => {
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const k = c.getContext('2d');
        k.drawImage(im, 0, 0);
        return k.getImageData(0, 0, im.width, im.height).data;
      };
      const a = get(A);
      const b = get(B);
      let n = 0;
      let max = 0;
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        sum += d;
        if (d > 8) n++;
        if (d > max) max = d;
      }
      return { w: A.width, h: A.height, n, max, mean: sum / (a.length / 4) };
    },
    [x, y],
  );
const rows = [];
for (const s of scenes) {
  const noise = await cmp(b64(`vor-${s}-a.png`), b64(`vor-${s}-b.png`));
  const noiseNach = await cmp(b64(`nach-${s}-a.png`), b64(`nach-${s}-b.png`));
  const diff = await cmp(b64(`vor-${s}-a.png`), b64(`nach-${s}-a.png`));
  const diff2 = await cmp(b64(`vor-${s}-b.png`), b64(`nach-${s}-b.png`));
  const pct = (r) => `${r.n} (${((r.n * 100) / (r.w * r.h)).toFixed(3)} %)`;
  rows.push(`| ${s} | ${pct(noise)} / ${noise.max} | ${pct(noiseNach)} / ${noiseNach.max} | ${pct(diff)} / ${diff.max} | ${pct(diff2)} / ${diff2.max} |`);
}
const md = ['| Szene | Rauschen vorher (Pixel > 8 / größter Unterschied) | Rauschen nachher | vorher gegen nachher (a) | vorher gegen nachher (b) |', '|---|---|---|---|---|', ...rows].join('\n');
console.log(md);
if (mdOut) writeFileSync(mdOut, `${md}\n`);
await browser.close();
