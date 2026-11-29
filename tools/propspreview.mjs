// Vorschau der Props der Karte (Zäune, Mauern …; js/render/mapprops.js): zeigt je Art eine kleine Anlage mit Gerade, Ecke, T-Stück,
// Kreuz, Ende, Tor zu und offen und Trümmern, daneben Kampfpanzer und Soldat als Größenvergleich. Gezeigt wird 3D wie im Spiel
// (three.js über tools/preview3d.js, Körper aus propSolids3d bzw. den Look-Funktionen von Auto, Bank, Ballen, Busch, Fels):
// Zoom 3 Sommer und Winter, um 90° gedreht, steil 60° und Spielzoom 1,6.
//
//   node tools/propspreview.mjs                       → .preview/props.png (alle Arten, 3D)
//   node tools/propspreview.mjs fence_wood wall_stone → nur diese Arten
//   node tools/propspreview.mjs --group fence --out /tmp/x.png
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
const out = resolve(opt('out', '.preview/props.png'));
const group = opt('group', null);
const plan = opt('plan', null); // eigene Anlage: Zeilen mit | getrennt (# g o r)
const zoomArg = opt('zoom', null); // nur dieser Zoom (Iso, Sommer)
const kinds = [...args];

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
    async ({ kinds, group, plan, zoomArg }) => {
      const { PROPS } = await import('/js/data/props.js');
      const { BALANCE } = await import('/js/data/balance.js');
      const { UNITS } = await import('/js/data/units.js');
      const MP = await import('/js/render/mapprops.js');
      const U = await import('/js/render/unitpaint.js');
      const MT = await import('/js/render/materials.js');
      for (let k = 0; k < 100 && !MT.materialsReady(); k++) await new Promise((r) => setTimeout(r, 50)); // Materialfotos abwarten
      const all = Object.keys(PROPS.kinds).filter((k) => !group || PROPS.kinds[k].group === group);
      const list = kinds.length ? kinds : all;
      const bad = list.filter((k) => !PROPS.kinds[k]);
      if (bad.length) return { error: `unbekannt: ${bad.join(', ')} (Arten: ${all.join(', ')})` };
      const T = BALANCE.map.tile;
      // Anlage je Kachelart: # Kachel, g Tor zu, o Tor offen, r Trümmer (Arten ohne Trümmer: weg)
      const PLAN = plan ? plan.split('|') : [
        '##g##  #     ',
        '#   #  #     ',
        '#  ######r   ',
        '#   #  #     ',
        '##o##  r#    ',
      ];
      const X0 = 40; // Lage auf der Karte (Zellen), weit weg vom Rand
      const Y0 = 40;
      const scene = (kind) => {
        const props = [];
        const st = [];
        const K = PROPS.kinds[kind];
        if (!K.line) {
          // Einzelstück: gerade, 90°, 45°, mit Fahne in Teamfarben, zerstört; Schranke zu und offen
          const at = [[2, 1.5], [6, 1.5], [10, 1.5], [2, 3.8], [6, 3.8]];
          const set = [
            { rot: 0, team: 0 }, { rot: 2, team: 1 }, { rot: 1, team: -1 },
            K.gate ? { rot: 0, gate: 2 } : { rot: 6, team: 2 }, { rot: 0, rubble: true },
          ];
          set.forEach((o, k) => {
            if (o.rubble && !K.rubble && !K.gate) return;
            props.push({ kind, x: (X0 + at[k][0]) * T, y: (Y0 + at[k][1]) * T, rot: o.rot, ...(K.stack ? { stack: (k % K.stack) + 1 } : {}), ...(o.team >= 0 ? { team: o.team } : {}), ...(o.gate ? { gate: o.gate } : {}) });
            st.push(o.rubble && K.rubble ? 1 : 0);
          });
        } else PLAN.forEach((row, r) => [...row].forEach((ch, c) => {
          if (ch === ' ') return;
          props.push({ kind, x: (X0 + c + 0.5) * T, y: (Y0 + r + 0.5) * T, ...(K.gate && ch === 'g' ? { gate: 1 } : K.gate && ch === 'o' ? { gate: 2 } : {}) });
          st.push(ch === 'r' ? 1 : 0);
        }));
        const units = [
          { type: 'rifleman', team: 0, angle: 0.6, x: (X0 + (PROPS.kinds[kind].line ? 2 : 1.6)) * T, y: (Y0 + 2.6) * T },
          { type: 'rifleman', team: 1, angle: 2.2, x: (X0 + 5.6) * T, y: (Y0 + 1.1) * T },
          { type: 'tank', team: 0, angle: 0.3, x: (X0 + 11) * T, y: (Y0 + (PROPS.kinds[kind].line ? 1.5 : 4)) * T },
        ].map((u) => ({ ...u, def: UNITS[u.type], alive: true, id: 1 }));
        return { props, st: Uint8Array.from(st), units };
      };
      const cx = (X0 + 6.5) * T;
      const cy = (Y0 + 2.5) * T;
      // 3D wie im Spiel (renderer3d.js _prop3d): Körper je Prop, Fahnentuch in der Fahnenfarbe, Einheiten aus ihren Modellen
      const { render3d } = await import('/tools/preview3d.js');
      const PR = await import('/js/render/props.js');
      const CO = await import('/js/render/color.js');
      const NA = await import('/js/render/nature.js');
      const LOOK = { 6: PR.carLook3d, 7: PR.benchLook3d, 14: PR.baleLook3d, 13: NA.bushLook3d, 2: NA.rockLook3d };
      const { ISO_SCALE } = await import('/js/render3d/units3d.js');
      const panels3 = zoomArg ? [[`3D Zoom ${zoomArg}`, Number(zoomArg), 'summer', 0, 30]] : [
        ['3D Zoom 3, Sommer', 3, 'summer', 0, 30],
        ['3D Zoom 3, Winter', 3, 'winter', 0, 30],
        ['3D Zoom 3, um 90° gedreht', 3, 'summer', Math.PI / 2, 30],
        ['3D Zoom 3, steil 60°', 3, 'summer', 0, 60],
        ['3D Zoom 1,6 (Spiel)', 1.6, 'summer', 0, 30],
      ];
      const partsOf = (kind, ri, season) => {
        const { props, st, units } = scene(kind);
        const parts = [];
        let missing = 0;
        for (const o of MP.propLooksOf(props, st, ri + 1)) {
          let m = MP.propSolids3d(o, season);
          if (!m.S) m = LOOK[m.t]?.(m.o, season) ?? null;
          if (!m?.S) {
            missing++;
            continue;
          }
          const flag = o.flag ? MP.propFlagColor(null, o) : null;
          const seam = m.tint ? CO.mix(m.tint, '#000000', 0.35) : null;
          const S = flag || m.tint
            ? m.S.map((so) => (flag && so.col === MP.FLAG_MARK ? { ...so, col: flag } : m.tint && so.tint ? { ...so, col: so.col === '#ffffff' ? m.tint : seam } : so))
            : m.S;
          parts.push({ S, x: o.x - cx, y: o.y - cy, yaw: m.yaw ?? 0, k: m.k });
        }
        for (const u of units) {
          const m = U.unitModel(u.type, u.team, {});
          const at = { x: u.x - cx, y: u.y - cy, yaw: u.angle, k: ISO_SCALE };
          parts.push({ S: m.S, ...at });
          if (m.turret) parts.push({ S: m.turret.S, ...at, x: at.x + m.turret.x * ISO_SCALE * Math.cos(u.angle), y: at.y + m.turret.x * ISO_SCALE * Math.sin(u.angle) });
        }
        return { parts, missing };
      };
      const LABEL = 18;
      const rows = list.map((kind, ri) => ({
        kind,
        cells: panels3.map(([label, z, season, view, tilt]) => {
          const { parts, missing } = partsOf(kind, ri, season);
          return { label: missing ? `${label} (${missing} ohne 3D-Körper)` : label, season, ...render3d(parts, { s: z, view, tilt, pad: 10 }) };
        }),
      }));
      const colW = panels3.map((_, i) => Math.max(...rows.map((r) => r.cells[i].w)));
      const rowH = Math.max(...rows.flatMap((r) => r.cells.map((c) => c.h))) + LABEL;
      const cv = document.createElement('canvas');
      cv.width = colW.reduce((a, b) => a + b, 0) + 120;
      cv.height = rows.length * rowH + 22;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#2a2d27';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#e8eadf';
      ctx.font = '12px sans-serif';
      ctx.fillText('Props in 3D: Gerade, Ecke, T-Stück, Kreuz, Ende, Tor zu (oben), Tor offen (unten), Trümmer (r) · Panzer und Soldaten zum Größenvergleich · ohne Schatten', 8, 15);
      rows.forEach((r, ri) => {
        const y0 = 22 + ri * rowH;
        ctx.fillStyle = '#e8eadf';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(PROPS.kinds[r.kind].name, 8, y0 + rowH / 2);
        ctx.font = '11px sans-serif';
        ctx.fillText(r.kind, 8, y0 + rowH / 2 + 15);
        let x0 = 120;
        r.cells.forEach((c, i) => {
          ctx.fillStyle = c.season === 'winter' ? '#dfe5e8' : '#7d8a6a'; // Boden wie im Spiel: Gras, im Winter Schnee
          ctx.fillRect(x0, y0 + LABEL, colW[i], rowH - LABEL);
          ctx.drawImage(c.canvas, Math.round(x0 + (colW[i] - c.w) / 2), Math.round(y0 + LABEL + (rowH - LABEL - c.h) / 2));
          ctx.fillStyle = '#e8eadf';
          ctx.font = '11px sans-serif';
          ctx.fillText(c.label, x0 + 4, y0 + 13);
          x0 += colW[i];
        });
      });
      return { png: cv.toDataURL('image/png'), w: cv.width, h: cv.height, list };
    },
    { kinds, group, plan, zoomArg },
  );
  if (res.error) {
    console.error(res.error);
    process.exitCode = 1;
  } else {
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, Buffer.from(res.png.split(',')[1], 'base64'));
    console.log(`${out} (${res.w} × ${res.h}): ${res.list.join(', ')}`);
  }
} finally {
  await browser.close();
  srv.close();
}
