// Kompakte Median-Tabellen je Stand und Modus (Seeds als Spalten) für den Bericht Geraete.md.
// Aufruf: node docs/superpowers/plans/ki-perf/geraete-skripte/median-tabellen.mjs <ordner-mit-json>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? '.';
const FILES = [
  ['main', '3d', 'geraete-main-3d.json'],
  ['Integration', '3d', 'geraete-int-3d.json'],
  ['main', 'strategic', 'geraete-main-strategic.json'],
  ['Integration', 'strategic', 'geraete-int-strategic.json'],
];
const med = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');

const rows = [
  ['Frames', 0, (w) => w.frames],
  ['FPS', 1, (w) => w.fps],
  ['Bildabstand Ø (ms)', 1, (w) => w.gap.mean],
  ['Bildabstand p95 (ms)', 1, (w) => w.gap.p95],
  ['Bildabstand p99 (ms)', 1, (w) => w.gap.p99],
  ['Bildabstand Max (ms)', 1, (w) => w.gap.max],
  ['Bilder > 25 ms je min', 1, (w) => w.overGap['25'].count / (w.wallMs / 60000)],
  ['Bilder > 50 ms je min', 1, (w) => w.overGap['50'].count / (w.wallMs / 60000)],
  ['CPU-Arbeit je Bild Ø (ms)', 2, (w) => w.work.mean],
  ['CPU-Arbeit je Bild p95 (ms)', 1, (w) => w.work.p95],
  ['CPU-Arbeit je Bild Max (ms)', 1, (w) => w.work.max],
  ['KI gesamt Ø je Bild (ms)', 3, (w) => w.subSim.aiFrame.mean],
  ['KI gesamt Max je Bild (ms)', 1, (w) => w.subSim.aiFrame.max],
  ['· Stadt-KI Ø je Aufruf (ms)', 2, (w) => w.subSim.aiCityPhase.mean],
  ['· Stadt-KI p95 je Aufruf (ms)', 1, (w) => w.subSim.aiCityPhase.p95],
  ['· Stadt-KI Max (ms)', 1, (w) => w.subSim.aiCityPhase.max],
  ['· Lagebild Ø je Aufruf (ms)', 2, (w) => w.subSim.aiSnap.mean],
  ['· Strategie Ø je Aufruf (ms)', 2, (w) => w.subSim.aiStrat.mean],
  ['· Armee Ø je Aufruf (ms)', 2, (w) => w.subSim.aiArmy.mean],
  ['· Armee Max (ms)', 1, (w) => w.subSim.aiArmy.max],
  ['Simulation je Bild Ø (ms)', 2, (w) => w.simAll.mean],
  ['Simulation aktiv Ø (ms)', 2, (w) => w.simActive.mean],
  ['Simulation aktiv p95 (ms)', 1, (w) => w.simActive.p95],
  ['Simulation Max (ms)', 1, (w) => w.simAll.max],
  ['· Nebel Ø je Bild (ms)', 2, (w) => w.subSim.fogFrame.mean],
  ['· Nebel Max (ms)', 1, (w) => w.subSim.fogFrame.max],
  ['Rendering (CPU) Ø (ms)', 2, (w) => w.render.mean],
  ['Rendering (CPU) p95 (ms)', 1, (w) => w.render.p95],
  ['Rendering (CPU) Max (ms)', 1, (w) => w.render.max],
  ['· renderer.render Ø (ms)', 2, (w) => w.subRender.renderer.mean],
  ['· Post3D Ø (ms)', 2, (w) => w.subRender.post.mean],
  ['· ways3d Ø (ms)', 2, (w) => w.subRender.ways.mean],
  ['· ways3d Max (ms)', 1, (w) => w.subRender.ways.max],
  ['· staticCache Ø (ms)', 2, (w) => w.subRender.staticRebuild.mean],
  ['· staticCache Max (ms)', 1, (w) => w.subRender.staticRebuild.max],
  ['Ebene Objekte Ø (ms)', 2, (w) => w.subRender.layers?.Objekte?.mean],
  ['Ebene Boden Ø (ms)', 2, (w) => w.subRender.layers?.Boden?.mean],
  ['Ebene Gelände Ø (ms)', 2, (w) => w.subRender.layers?.['Gelände']?.mean],
  ['Ebene Sortierung Ø (ms)', 2, (w) => w.subRender.layers?.Sortierung?.mean],
  ['Ebene Schilder Ø (ms)', 2, (w) => w.subRender.layers?.Schilder?.mean],
  ['Ebene Effekte Ø (ms)', 2, (w) => w.subRender.layers?.Effekte?.mean],
  ['Minimap Ø (ms)', 2, (w) => w.subRender.minimap.mean],
  ['HUD Ø (ms)', 2, (w) => w.subRender.hud.mean],
  ['HUD Max (ms)', 1, (w) => w.subRender.hud.max],
  ['GC gesamt (ms je 120 s)', 1, (w) => w.gc.totalMs],
  ['MinorGC n · Ø (ms)', 2, (w) => w.gc.minor.n, (w) => w.gc.minor.mean],
  ['MajorGC n · Max (ms)', 1, (w) => w.gc.major.n, (w) => w.gc.major.max],
  ['Frames mit ≥ 2 Ticks', 0, (w) => w.steps.multiTickCount],
  ['GPU-Warte/Rest Ø je Bild (ms)', 1, (w) => w.other.mean],
  ['GPU-Warte/Rest p95 (ms)', 1, (w) => w.other.p95],
  ['GPU-Warte/Rest Max (ms)', 1, (w) => w.other.max],
];

for (const [stand, mode, file] of FILES) {
  const json = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const seeds = [...new Set(json.runs.map((r) => r.seed))].sort((a, b) => a - b);
  const by = Object.fromEntries(seeds.map((s) => [s, json.runs.filter((r) => r.seed === s).map((r) => r.windows[0])]));
  console.log(`\n### ${stand} · ${mode}\n`);
  console.log('| Kennzahl | ' + seeds.map((s) => `Seed ${s} Median (min–max)`).join(' | ') + ' |');
  console.log('|---|' + seeds.map(() => '---:|').join('') );
  for (const [label, d, fn, second] of rows) {
    if (second) {
      const cells = seeds.map((s) => {
        const a = by[s].map(fn).filter(Number.isFinite);
        const b = by[s].map(second).filter(Number.isFinite);
        return `${f(med(a), 0)} · ${f(med(b), d)} (${f(Math.min(...b), d)}–${f(Math.max(...b), d)})`;
      });
      console.log(`| ${label} | ${cells.join(' | ')} |`);
      continue;
    }
    const cells = seeds.map((s) => {
      const vals = by[s].map(fn).filter(Number.isFinite);
      return `${f(med(vals), d)} (${f(Math.min(...vals), d)}–${f(Math.max(...vals), d)})`;
    });
    console.log(`| ${label} | ${cells.join(' | ')} |`);
  }
}
