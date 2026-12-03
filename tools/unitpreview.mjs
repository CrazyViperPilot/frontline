// Vorschau der Einheiten-Modelle (Rezept docs/rezept-einheiten.md): zeigt Modelle aus js/render/unitpaint.js als PNG, damit ein
// Mensch oder ein Modell (KI) die Form prüfen kann, ohne eine Partie zu starten. Gezeigt wird 3D wie im Spiel (three.js, dieselbe
// Geometrie wie render3d/solids3d.js, tools/preview3d.js). Je Einheit eine Zeile: 8 Richtungen bei 30° Neigung (Blau), steil 60°,
// Rot, Grün, Gelb und Ausstellungsstück, am Boden (Fahrwerk/Waffen, nur Luftfahrzeuge) und „Spielgröße“ (so klein wie im Spiel bei Zoom 1).
// Zum Vergleich stehen Referenzmodelle (Standard: f16 und tank) mit im Bild, im selben Maßstab.
//
//   node tools/unitpreview.mjs f22                    → .preview/units.png (f22 neben f16 und tank, 3D)
//   node tools/unitpreview.mjs f22 u2 --ref tank      → eigene Referenzen (--ref none: keine)
//   node tools/unitpreview.mjs f22 --scale 6 --out /tmp/x.png
//   node tools/unitpreview.mjs tank@glb               → Modell aus Datei (units/meshunit.js) neben dem gebauten
//   node tools/unitpreview.mjs --list                 → alle Modelle
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { serve } from './smoke.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const list = args.includes('--list');
if (list) args.splice(args.indexOf('--list'), 1);
const scale = Number(opt('scale', 4));
const out = resolve(opt('out', '.preview/units.png'));
const refArg = opt('ref', 'f16,tank');
const refs = refArg === 'none' ? [] : refArg.split(',').filter(Boolean);
const types = [...args, ...refs.filter((r) => !args.includes(r))];

let pw;
try {
  pw = await import('playwright');
} catch {
  pw = createRequire(import.meta.url)('playwright');
}
const { srv, port } = await serve();
const browser = await pw.chromium.launch();
try {
  const page = await (await browser.newContext({ deviceScaleFactor: 1 })).newPage();
  await page.goto(`http://127.0.0.1:${port}/manifest.json`); // gleiche Herkunft für die Modul-Importe
  const res = await page.evaluate(
    async ({ types, scale, list }) => {
      const U = await import('/js/render/unitpaint.js');
      const MT = await import('/js/render/materials.js');
      for (let k = 0; k < 100 && !MT.materialsReady(); k++) await new Promise((r) => setTimeout(r, 50)); // Materialfotos abwarten
      const { UNITS } = await import('/js/data/units.js');
      const all = [...U.unitModelTypes(), ...U.unitModelVariants()]; // dazu Modelle aus Dateien (typ@glb)
      if (list) return { list: all };
      const bad = types.filter((t) => !all.includes(t));
      if (bad.length) return { error: `unbekannt: ${bad.join(', ')} (Modelle: ${all.join(', ')})` };
      // 3D wie im Spiel: je Zelle eine Szene aus Wanne und Turm (tools/preview3d.js)
      const { render3d } = await import('/tools/preview3d.js');
      const { ISO_SCALE } = await import('/js/render3d/units3d.js');
      const TAU = Math.PI * 2;
      const cellsOf = (t) => {
        const b = t.split('@')[0];
        const air = !!UNITS[b]?.air || !!UNITS[b]?.jet;
        const c = [];
        for (let k = 0; k < 8; k++) c.push([`${k * 45}°`, 0, (k / 8) * TAU, 30, {}, scale]);
        c.push(['steil 60°', 0, TAU / 8, 60, {}, scale]);
        c.push(['Rot', 1, TAU / 8, 30, {}, scale], ['Grün', 2, TAU / 8, 30, {}, scale], ['Gelb', 3, TAU / 8, 30, {}, scale]);
        c.push(['Ausstellung', U.SHOWROOM, TAU / 8, 30, {}, scale]);
        if (air) c.push(['am Boden', 0, TAU / 8, 30, { gear: true }, scale]);
        c.push(['Spielgröße', 0, TAU / 8, 30, {}, ISO_SCALE]);
        return c;
      };
      const rows = types.map((t) => ({
        t,
        cells: cellsOf(t).map(([label, team, yaw, tilt, look, s]) => {
          const m = U.unitModel(t, team, look);
          const parts = [{ S: m.S, yaw }];
          if (m.turret) parts.push({ S: m.turret.S, x: m.turret.x * Math.cos(yaw), y: m.turret.x * Math.sin(yaw), yaw });
          return { label, ...render3d(parts, { s, tilt, pad: 6 }) };
        }),
      }));
      const LABEL = 16;
      const cellW = Math.max(...rows.flatMap((r) => r.cells.map((c) => c.w)), 60) + 8;
      const cellH = Math.max(...rows.flatMap((r) => r.cells.map((c) => c.h)), 40) + LABEL + 6;
      const nCol = Math.max(...rows.map((r) => r.cells.length));
      const head = 22;
      const cv = document.createElement('canvas');
      cv.width = nCol * cellW + 90;
      cv.height = rows.length * cellH + head;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#7d8a6a'; // Boden wie Gras im Spiel
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#10140e';
      ctx.fillText(`3D wie im Spiel · Maßstab ${scale} Pixel je Welt-Pixel (Spielgröße: ${ISO_SCALE}) · Nase zeigt bei 0° nach rechts unten · ohne Rotoren, Flamme, Lackfotos, Schatten`, 8, 15);
      rows.forEach((r, ri) => {
        const y0 = head + ri * cellH;
        ctx.fillStyle = '#10140e';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(r.t, 8, y0 + cellH / 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.moveTo(0, y0 + 0.5);
        ctx.lineTo(cv.width, y0 + 0.5);
        ctx.stroke();
        r.cells.forEach((c, ci) => {
          const x0 = 90 + ci * cellW;
          ctx.font = '11px sans-serif';
          ctx.fillStyle = '#1d2418';
          ctx.fillText(c.label, x0 + 4, y0 + 13);
          ctx.drawImage(c.canvas, Math.round(x0 + (cellW - c.w) / 2), Math.round(y0 + LABEL + (cellH - LABEL - c.h) / 2));
        });
      });
      return { png: cv.toDataURL('image/png'), w: cv.width, h: cv.height };
    },
    { types, scale, list },
  );
  if (res.list) console.log(res.list.join(' '));
  else if (res.error) {
    console.error(res.error);
    process.exitCode = 1;
  } else {
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, Buffer.from(res.png.split(',')[1], 'base64'));
    console.log(`${out} (${res.w} × ${res.h}): ${types.join(', ')}`);
  }
} finally {
  await browser.close();
  srv.close();
}
