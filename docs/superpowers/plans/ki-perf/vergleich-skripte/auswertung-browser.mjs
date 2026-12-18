// Paket „Vergleich“: Auswertung der Browser-Messreihe (messreihe-browser.sh) als Markdown-Tabellen.
// Liest die nicht eingecheckten Rohdaten: {a,b}{1,2,3}-3d.json, {a,b}{1,2,3}-frueh.json, {a,b}1-strategic.json
// sowie die zugehörigen *-prog.json (Shader-Programme).
//   node auswertung-browser.mjs <daten-ordner> > tabellen.md
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? '.';
const load = (f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : null);
const med = (a) => {
  const s = a.filter(Number.isFinite).sort((x, y) => x - y);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
const pct = (a, b) => (a ? ((b - a) * 100) / a : NaN);
const sg = (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f(v, 1)} %` : '–');

/** Kennzahlen eines Messfensters. */
function metrics(w, durSec, prog, errors) {
  const min = durSec / 60;
  const ai = w.subSim;
  const sr = w.subRender;
  const L = sr.layers ?? {};
  const lay = (k) => (L[k] ? L[k].mean : NaN);
  return {
    fps: w.fps,
    gapMean: w.gap.mean,
    gapP95: w.gap.p95,
    gapP99: w.gap.p99,
    gapMax: w.gap.max,
    over25Min: w.overGap['25'].count / min,
    over50Min: w.overGap['50'].count / min,
    over25: w.overGap['25'].count,
    over50: w.overGap['50'].count,
    over100: w.overGap['100'].count,
    work16Min: w.overWork['16.7'].count / min,
    work16: w.overWork['16.7'].count,
    work25: w.overWork['25'].count,
    workMean: w.work.mean,
    workP95: w.work.p95,
    workMax: w.work.max,
    otherMean: w.other.mean,
    aiMean: ai.aiFrame.mean,
    aiMax: ai.aiFrame.max,
    aiCityMean: ai.aiCityPhase.mean,
    aiCityMax: ai.aiCityPhase.max,
    simMean: w.simAll.mean,
    simMax: w.simAll.max,
    gameMean: ai.gameFrame.mean,
    renderMean: w.render.mean,
    renderMax: w.render.max,
    rendererMean: sr.renderer.mean,
    postMean: sr.post.mean,
    waysMean: sr.ways.mean,
    waysMax: sr.ways.max,
    staticMean: sr.staticRebuild.mean,
    staticMax: sr.staticRebuild.max,
    minimapMean: sr.minimap.mean,
    hudMean: sr.hud.mean,
    hudMax: sr.hud.max,
    objekte: lay('Objekte'),
    boden: lay('Boden'),
    gelaende: lay('Gelände'),
    sortierung: lay('Sortierung'),
    schilder: lay('Schilder'),
    effekte: lay('Effekte'),
    gcMs: w.gc.totalMs,
    gcN: w.gc.totalEvents,
    gcMinorN: w.gc.minor.n,
    gcMinorMax: w.gc.minor.max,
    gcMajorN: w.gc.major.n,
    gcMajorMax: w.gc.major.max,
    multi: w.steps.multiTickCount,
    heapStart: w.memory.startHeapMB,
    heapEnd: w.memory.endHeapMB,
    progStart: prog?.first?.programs ?? NaN,
    progEnd: prog?.end?.programs ?? NaN,
    progNew: prog ? prog.newKeys.length : NaN,
    errors: errors?.length ?? NaN,
  };
}

/** Alle Läufe eines Satzes laden: [{stand, lauf, seed, m, w, run, prog}] */
function collect(name, laeufe = [1, 2, 3]) {
  const out = [];
  for (const stand of ['a', 'b']) {
    for (const lauf of laeufe) {
      const j = load(`${stand}${lauf}-${name}.json`);
      const p = load(`${stand}${lauf}-${name}-prog.json`);
      if (!j) continue;
      j.runs.forEach((r, i) => {
        const w = r.windows[0];
        if (!w) return;
        out.push({ stand, lauf, seed: r.seed, run: r, w, prog: p?.runs[i], m: metrics(w, j.options.duration, p?.runs[i], r.errors) });
      });
    }
  }
  return out;
}

const COLS = [
  ['fps', 'FPS', 1], ['gapMean', 'Ø', 1], ['gapP95', 'p95', 1], ['gapP99', 'p99', 1], ['gapMax', 'Max', 1],
  ['over25Min', '>25/min', 1], ['over50Min', '>50/min', 1], ['over100', '>100', 0], ['work16Min', 'Arbeit>16,7/min', 1],
  ['workMean', 'Arbeit Ø', 2], ['aiMean', 'KI Ø', 3], ['simMean', 'Sim Ø', 2], ['renderMean', 'Render Ø', 2], ['hudMean', 'HUD Ø', 3],
  ['gcMs', 'GC ms', 1], ['multi', '≥2 Ticks', 0], ['progStart', 'Progr. Beginn', 0], ['progEnd', 'Progr. Ende', 0], ['errors', 'Fehler', 0],
];

function rawTable(rows, title) {
  const o = [`#### ${title}`, '', `| Stand | Lauf | Seed | ${COLS.map((c) => c[1]).join(' | ')} |`, `|---|---:|---:|${COLS.map(() => '---:').join('|')}|`];
  for (const r of rows) o.push(`| ${r.stand.toUpperCase()} | ${r.lauf} | ${r.seed} | ${COLS.map(([k, , d]) => f(r.m[k], d)).join(' | ')} |`);
  return o.join('\n');
}

const KEYS = [
  ['gapMean', 'Bildabstand Ø (ms)', 2], ['gapP95', 'Bildabstand p95 (ms)', 1], ['gapP99', 'Bildabstand p99 (ms)', 1], ['gapMax', 'Bildabstand Max (ms)', 1],
  ['over25Min', 'Bilder > 25 ms je min', 1], ['over50Min', 'Bilder > 50 ms je min', 1], ['over100', 'Bilder > 100 ms (Fenster)', 0],
  ['work16Min', 'CPU-Arbeit > 16,7 ms je min', 1], ['workMean', 'CPU-Arbeit je Bild Ø (ms)', 2], ['workP95', 'CPU-Arbeit je Bild p95 (ms)', 2], ['workMax', 'CPU-Arbeit je Bild Max (ms)', 1],
  ['aiMean', 'KI je Bild Ø (ms)', 3], ['aiMax', 'KI je Bild Max (ms)', 1], ['aiCityMean', 'Stadt-KI je Aufruf Ø (ms)', 2], ['aiCityMax', 'Stadt-KI Max (ms)', 1],
  ['simMean', 'Simulation je Bild Ø (ms)', 3], ['simMax', 'Simulation Max (ms)', 1], ['gameMean', 'davon normale Simulation Ø (ms)', 3],
  ['renderMean', 'Rendering je Bild Ø (ms)', 2], ['renderMax', 'Rendering Max (ms)', 1], ['rendererMean', '  renderer.render Ø (ms)', 2], ['postMean', '  Post3D Ø (ms)', 3],
  ['waysMean', '  ways3d Ø (ms)', 3], ['waysMax', '  ways3d Max (ms)', 1], ['staticMean', '  staticCache Ø (ms)', 3], ['staticMax', '  staticCache Max (ms)', 1],
  ['objekte', '  Ebene Objekte Ø (ms)', 2], ['boden', '  Ebene Boden Ø (ms)', 2], ['gelaende', '  Ebene Gelände Ø (ms)', 2], ['sortierung', '  Ebene Sortierung Ø (ms)', 3],
  ['schilder', '  Ebene Schilder Ø (ms)', 3], ['effekte', '  Ebene Effekte Ø (ms)', 3], ['minimapMean', 'Minimap Ø (ms)', 3], ['hudMean', 'HUD Ø (ms)', 3], ['hudMax', 'HUD Max (ms)', 1],
  ['otherMean', 'GPU-/VSync-Warte Ø (ms)', 2], ['gcMs', 'GC gesamt (ms je Fenster)', 1], ['gcMinorN', 'MinorGC Anzahl', 0], ['gcMajorN', 'MajorGC Anzahl', 0], ['gcMajorMax', 'MajorGC Max (ms)', 1],
  ['multi', 'Nachgeholte Ticks (Bilder mit ≥ 2 Ticks)', 0], ['heapEnd', 'Heap am Ende (MB)', 1], ['progStart', 'Shader-Programme Beginn', 0], ['progEnd', 'Shader-Programme Ende', 0],
];

/** Median A/B mit Spannweite; „Effekt“ nur, wenn sich die Spannweiten nicht überlappen. */
function medianTable(rows, seed, title) {
  const A = rows.filter((r) => r.stand === 'a' && (seed == null || r.seed === seed));
  const B = rows.filter((r) => r.stand === 'b' && (seed == null || r.seed === seed));
  const o = [`#### ${title}`, '', '| Kennzahl | A Median (min–max) | B Median (min–max) | Veränderung | Effekt? |', '|---|---:|---:|---:|---|'];
  for (const [k, label, d] of KEYS) {
    const a = A.map((r) => r.m[k]);
    const b = B.map((r) => r.m[k]);
    if (!a.some(Number.isFinite) && !b.some(Number.isFinite)) continue;
    const [amin, amax, bmin, bmax] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)];
    const eff = bmax < amin ? 'besser' : bmin > amax ? 'schlechter' : '–';
    o.push(`| ${label} | ${f(med(a), d)} (${f(amin, d)}–${f(amax, d)}) | ${f(med(b), d)} (${f(bmin, d)}–${f(bmax, d)}) | ${sg(pct(med(a), med(b)))} | ${eff} |`);
  }
  return o.join('\n');
}

/** Alle Bilder > limit aus den Top-10-Listen (slowest). */
function slowTable(rows, stand, limit, title) {
  const o = [`#### ${title}`, '', '| Lauf | Seed | Spielmin | Abstand | Arbeit | Render | ways3d | staticCache | Stadt-KI | KI Rest | Sim | GC | Ticks | Hauptursache |', '|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|'];
  const by = {};
  let n = 0;
  for (const r of rows.filter((x) => x.stand === stand)) {
    for (const s of r.w.slowest.filter((x) => x.gapMs > limit)) {
      n++;
      by[s.primary] = (by[s.primary] ?? 0) + 1;
      o.push(`| ${r.lauf} | ${r.seed} | ${f(s.gameTime / 60, 3)} | ${f(s.gapMs, 1)} | ${f(s.workMs, 1)} | ${f(s.renderMs, 1)} | ${f(s.waysMs, 1)} | ${f(s.staticMs, 1)} | ${f(s.aiCityPhaseMs, 1)} | ${f(s.aiArmyMs, 1)} | ${f(s.gameMs, 1)} | ${f(s.gcMs, 1)} | ${s.steps} | ${s.primary} |`);
    }
  }
  o.push('', `Summe ${n}; nach Hauptursache: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  // Zählung über jankGap25 (alle Bilder, nicht nur Top 10)
  const tot = {};
  let cnt = 0;
  for (const r of rows.filter((x) => x.stand === stand)) {
    cnt += r.w.jankGap25.count;
    for (const [k, v] of Object.entries(r.w.jankGap25.byPrimary)) tot[k] = (tot[k] ?? 0) + v;
  }
  o.push(`Alle Bilder > 25 ms laut ki-frames (jankGap25): ${cnt}; ${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  return o.join('\n');
}

const out = [];
const d3 = collect('3d');
if (d3.length) {
  out.push('### Grafik (3d, Minute 20–22)', '', rawTable(d3, 'Rohwerte je Lauf'), '');
  out.push(medianTable(d3, null, 'Alle Seeds zusammen (9 Messfenster je Stand)'), '');
  for (const seed of [7, 3, 11]) out.push(medianTable(d3, seed, `Seed ${seed}`), '');
  out.push(slowTable(d3, 'a', 25, 'A: Bilder > 25 ms (aus Top-10 je Lauf)'), '');
  out.push(slowTable(d3, 'b', 25, 'B: Bilder > 25 ms (aus Top-10 je Lauf)'), '');
  out.push('#### Neue Shader-Programme nach Beginn', '');
  for (const r of d3) if (r.prog?.newKeys?.length) out.push(`- ${r.stand.toUpperCase()}${r.lauf} Seed ${r.seed}: ${r.prog.newKeys.length} neu, Verlauf ${r.prog.samples.filter((s, i, a) => i === 0 || s.programs !== a[i - 1].programs).map((s) => `${s.programs}@${s.gameMin}`).join(' → ')}`);
  out.push('');
}
const fr = collect('frueh');
if (fr.length) {
  out.push('### Früher Spielverlauf (Seed 7, ab Minute 2, 300 s)', '', rawTable(fr, 'Rohwerte je Lauf'), '');
  out.push(medianTable(fr, 7, 'Seed 7, Median'), '');
  out.push(slowTable(fr, 'a', 50, 'A: Bilder > 50 ms'), '', slowTable(fr, 'b', 50, 'B: Bilder > 50 ms'), '');
  out.push('#### Shader-Programme im frühen Lauf', '');
  for (const r of fr) out.push(`- ${r.stand.toUpperCase()}${r.lauf}: ${r.prog?.newKeys?.length ?? '–'} neu, Verlauf ${(r.prog?.samples ?? []).filter((s, i, a) => i === 0 || s.programs !== a[i - 1].programs).map((s) => `${s.programs}@${s.gameMin}`).join(' → ')}`);
  out.push('');
}
const st = collect('strategic', [1, 2, 3]);
if (st.length) {
  out.push('### Ohne WebGL (strategic, Seed 7)', '', rawTable(st, 'Rohwerte je Lauf'), '');
  out.push(medianTable(st, 7, 'Seed 7'), '');
}
console.log(out.join('\n'));
