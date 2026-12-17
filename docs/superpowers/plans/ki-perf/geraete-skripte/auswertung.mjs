// Auswertung der Geräte-Messläufe (tools/ki-frames.mjs): Rohwerte je Lauf, Median über 3 Läufe, Ursachenrangfolge
// der Frames > 25 ms und Vergleich main gegen Integration. Liest die (nicht eingecheckten) Rohdaten-JSONs.
//
// Aufruf: node docs/superpowers/plans/ki-perf/geraete-skripte/auswertung.mjs <ordner-mit-json>
// Erwartet dort: geraete-main-3d.json, geraete-main-strategic.json, geraete-int-3d.json, geraete-int-strategic.json
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? '.';
const STANDS = [
  ['main', 'geraete-main-3d.json', 'geraete-main-strategic.json'],
  ['int', 'geraete-int-3d.json', 'geraete-int-strategic.json'],
];

const med = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
const pctChange = (a, b) => (a ? ((b - a) * 100) / a : NaN);
const sign = (v, d = 1) => (Number.isFinite(v) ? (v > 0 ? '+' : '') + f(v, d) + ' %' : '–');

/** Kennzahlen eines Messfensters als flaches Objekt. */
function metrics(w, durationSec) {
  const min = durationSec / 60;
  const ai = w.subSim;
  const sr = w.subRender;
  const L = sr.layers ?? {};
  const layer = (name, key) => (L[name] ? L[name][key] : NaN);
  return {
    frames: w.frames,
    fps: w.fps,
    gapMean: w.gap.mean,
    gapP95: w.gap.p95,
    gapP99: w.gap.p99,
    gapMax: w.gap.max,
    over25Min: w.overGap['25'].count / min,
    over50Min: w.overGap['50'].count / min,
    workMean: w.work.mean,
    workP95: w.work.p95,
    workMax: w.work.max,
    otherMean: w.other.mean,
    otherP95: w.other.p95,
    otherMax: w.other.max,
    simAllMean: w.simAll.mean,
    simActiveMean: w.simActive.mean,
    simActiveP95: w.simActive.p95,
    simAllMax: w.simAll.max,
    aiFrameMean: ai.aiFrame.mean,
    aiFrameMax: ai.aiFrame.max,
    aiCityMean: ai.aiCityPhase.mean,
    aiCityP95: ai.aiCityPhase.p95,
    aiCityMax: ai.aiCityPhase.max,
    aiCityCalls: ai.aiCityFrames,
    aiSnapMean: ai.aiSnap.mean,
    aiStratMean: ai.aiStrat.mean,
    aiArmyMean: ai.aiArmy.mean,
    aiArmyMax: ai.aiArmy.max,
    aiThinkCalls: ai.aiThinkFrames,
    gameMean: ai.gameFrame.mean,
    gameP95: ai.gameFrame.p95,
    gameMax: ai.gameFrame.max,
    fogMean: ai.fogFrame.mean,
    fogMax: ai.fogFrame.max,
    revealMean: ai.revealFrame.mean,
    renderMean: w.render.mean,
    renderP95: w.render.p95,
    renderMax: w.render.max,
    rendererMean: sr.renderer.mean,
    postMean: sr.post.mean,
    waysMean: sr.ways.mean,
    waysMax: sr.ways.max,
    staticMean: sr.staticRebuild.mean,
    staticMax: sr.staticRebuild.max,
    staticFrames: sr.staticRebuildFrames,
    rebuildTownN: sr.staticRebuildsTotal.town,
    minimapMean: sr.minimap.mean,
    hudMean: sr.hud.mean,
    hudMax: sr.hud.max,
    objekte: layer('Objekte', 'mean'),
    boden: layer('Boden', 'mean'),
    gelaende: layer('Gelände', 'mean'),
    sortierung: layer('Sortierung', 'mean'),
    schilder: layer('Schilder', 'mean'),
    effekte: layer('Effekte', 'mean'),
    gcEvents: w.gc.totalEvents,
    gcMs: w.gc.totalMs,
    gcMinorN: w.gc.minor.n,
    gcMinorMean: w.gc.minor.mean,
    gcMinorMax: w.gc.minor.max,
    gcMajorN: w.gc.major.n,
    gcMajorMean: w.gc.major.mean,
    gcMajorMax: w.gc.major.max,
    multiTicks: w.steps.multiTickCount,
    stepsMax: w.steps.max,
    over25: w.overGap['25'].count,
    over50: w.overGap['50'].count,
    overWork25: w.overWork['25'].count,
    heapStart: w.memory.startHeapMB,
    heapEnd: w.memory.endHeapMB,
  };
}

const LABELS = [
  ['frames', 'Frames', 0],
  ['fps', 'FPS', 1],
  ['gapMean', 'Frame Ø (ms)', 1],
  ['gapP95', 'Frame p95 (ms)', 1],
  ['gapP99', 'Frame p99 (ms)', 1],
  ['gapMax', 'Frame Max (ms)', 1],
  ['over25Min', 'Frames > 25 ms je min', 1],
  ['over50Min', 'Frames > 50 ms je min', 1],
  ['workMean', 'Arbeit je Bild Ø (ms)', 1],
  ['workP95', 'Arbeit je Bild p95 (ms)', 1],
  ['workMax', 'Arbeit je Bild Max (ms)', 1],
  ['otherMean', 'Rest/GPU-Warte Ø (ms)', 1],
  ['otherP95', 'Rest/GPU-Warte p95 (ms)', 1],
  ['otherMax', 'Rest/GPU-Warte Max (ms)', 1],
  ['simAllMean', 'Simulation je Bild Ø (ms)', 1],
  ['simActiveMean', 'Simulation aktiv Ø (ms)', 1],
  ['simActiveP95', 'Simulation aktiv p95 (ms)', 1],
  ['simAllMax', 'Simulation Max (ms)', 1],
  ['aiFrameMean', 'KI je Bild Ø (ms)', 2],
  ['aiFrameMax', 'KI je Bild Max (ms)', 1],
  ['aiCityMean', 'Stadt-KI Ø je Aufruf (ms)', 2],
  ['aiCityP95', 'Stadt-KI p95 je Aufruf (ms)', 1],
  ['aiCityMax', 'Stadt-KI Max (ms)', 1],
  ['aiCityCalls', 'Stadt-KI Aufrufe', 0],
  ['aiSnapMean', 'Lagebild Ø je Aufruf (ms)', 2],
  ['aiStratMean', 'Strategie Ø je Aufruf (ms)', 2],
  ['aiArmyMean', 'Armee Ø je Aufruf (ms)', 2],
  ['aiArmyMax', 'Armee Max (ms)', 1],
  ['gameMean', 'Normale Simulation Ø je Bild (ms)', 2],
  ['gameP95', 'Normale Simulation p95 (ms)', 1],
  ['gameMax', 'Normale Simulation Max (ms)', 1],
  ['fogMean', 'davon Nebel Ø (ms)', 2],
  ['fogMax', 'davon Nebel Max (ms)', 1],
  ['renderMean', 'Rendering (CPU) Ø (ms)', 2],
  ['renderP95', 'Rendering (CPU) p95 (ms)', 1],
  ['renderMax', 'Rendering (CPU) Max (ms)', 1],
  ['rendererMean', 'davon renderer.render Ø (ms)', 2],
  ['postMean', 'davon Post3D Ø (ms)', 2],
  ['waysMean', 'davon ways3d Ø (ms)', 2],
  ['waysMax', 'davon ways3d Max (ms)', 1],
  ['staticMean', 'davon staticCache Ø (ms)', 2],
  ['staticMax', 'davon staticCache Max (ms)', 1],
  ['staticFrames', 'staticCache Neuaufbau-Frames', 0],
  ['rebuildTownN', 'staticCache Town-Neuaufbauten', 0],
  ['objekte', 'Ebene Objekte Ø (ms)', 2],
  ['boden', 'Ebene Boden Ø (ms)', 2],
  ['gelaende', 'Ebene Gelände Ø (ms)', 2],
  ['sortierung', 'Ebene Sortierung Ø (ms)', 2],
  ['schilder', 'Ebene Schilder Ø (ms)', 2],
  ['effekte', 'Ebene Effekte Ø (ms)', 2],
  ['minimapMean', 'Minimap Ø (ms)', 2],
  ['hudMean', 'HUD Ø (ms)', 2],
  ['hudMax', 'HUD Max (ms)', 1],
  ['gcEvents', 'GC-Ereignisse', 0],
  ['gcMs', 'GC gesamt (ms)', 1],
  ['gcMinorN', 'MinorGC n', 0],
  ['gcMinorMean', 'MinorGC Ø (ms)', 2],
  ['gcMinorMax', 'MinorGC Max (ms)', 1],
  ['gcMajorN', 'MajorGC n', 0],
  ['gcMajorMean', 'MajorGC Ø (ms)', 1],
  ['gcMajorMax', 'MajorGC Max (ms)', 1],
  ['multiTicks', 'Frames mit ≥ 2 Ticks', 0],
  ['stepsMax', 'Ticks je Bild Max', 0],
  ['over25', 'Frames > 25 ms (absolut)', 0],
  ['over50', 'Frames > 50 ms (absolut)', 0],
  ['overWork25', 'Arbeit > 25 ms (absolut)', 0],
  ['heapStart', 'Heap Start (MB)', 1],
  ['heapEnd', 'Heap Ende (MB)', 1],
];

const data = {};
const raw = {};
for (const [stand, file3d, fileStrat] of STANDS) {
  for (const [mode, file] of [['3d', file3d], ['strategic', fileStrat]]) {
    const json = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const r of json.runs) {
      const w = r.windows[0];
      const m = metrics(w, json.options.duration);
      const key = `${stand}-${mode}-${r.seed}`;
      (data[key] ??= []).push(m);
      (raw[key] ??= []).push({ run: r.run, m, createdAt: json.createdAt, errors: r.errors, targetMin: w.targetMin });
    }
  }
}

const out = [];
const say = (s = '') => out.push(s);

// 1) Rohwerte je Lauf
say('## Rohwerte je Lauf (Median-Kennzahlen je Lauf)\n');
for (const key of Object.keys(raw)) {
  const [stand, mode, seed] = key.split('-');
  say(`### ${stand} · ${mode} · Seed ${seed}\n`);
  say('| Lauf | FPS | Frame Ø | p95 | p99 | Max | >25/min | >50/min | Arbeit Ø | Render Ø | Sim Ø | KI Max | Stadt-KI Max | GC ms | MajorGC | Ticks≥2 | Fehler |');
  say('|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of raw[key]) {
    const m = r.m;
    say(
      `| ${r.run} | ${f(m.fps)} | ${f(m.gapMean)} | ${f(m.gapP95)} | ${f(m.gapP99)} | ${f(m.gapMax)} | ${f(m.over25Min)} | ${f(m.over50Min)} | ` +
        `${f(m.workMean, 2)} | ${f(m.renderMean, 2)} | ${f(m.simAllMean, 2)} | ${f(m.aiFrameMax)} | ${f(m.aiCityMax)} | ${f(m.gcMs)} | ` +
        `${m.gcMajorN}×/${f(m.gcMajorMax)} | ${m.multiTicks} | ${r.errors.length} |`,
    );
  }
  say('');
}

// 2) Median + Streuung je Stand/Modus/Seed
say('## Median der 3 Läufe (Streuung min–max)\n');
for (const key of Object.keys(data)) {
  const [stand, mode, seed] = key.split('-');
  const runs = data[key];
  say(`### ${stand} · ${mode} · Seed ${seed}\n`);
  say('| Kennzahl | Median | min–max |');
  say('|---|---:|---:|');
  for (const [k, label, d] of LABELS) {
    const vals = runs.map((r) => r[k]).filter(Number.isFinite);
    if (!vals.length) continue;
    say(`| ${label} | ${f(med(vals), d)} | ${f(Math.min(...vals), d)}–${f(Math.max(...vals), d)} |`);
  }
  say('');
}

// 3) Ursachenrangfolge der Frames > 25 ms (Summe über alle Läufe je Stand/Modus/Seed und gesamt)
say('## Ursachenrangfolge Frames > 25 ms (Frame-Abstand)\n');
const coKeys = [
  ['withAiThink', 'KI-Denkschritt beteiligt'],
  ['withAiCity', 'davon Stadt-KI'],
  ['withMultiTick', 'Nachhol-Ticks ≥ 2'],
  ['withGc', 'GC ≥ 1 ms'],
  ['withStaticRebuild', 'staticCache-Neuaufbau'],
  ['withRenderOver10', 'Rendering-CPU > 10 ms'],
  ['withGameOver10', 'Simulation > 10 ms'],
  ['withWorkOver15', 'Arbeit > 15 ms'],
];
for (const [stand, file3d, fileStrat] of STANDS) {
  for (const [mode, file] of [['3d', file3d], ['strategic', fileStrat]]) {
    const json = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const bySeed = {};
    for (const r of json.runs) {
      const w = r.windows[0];
      const j = w.jankGap25;
      const b = (bySeed[r.seed] ??= { count: 0, byPrimary: {}, co: Object.fromEntries(coKeys.map(([k]) => [k, 0])), jank50: 0, jank100: 0 });
      b.count += j.count;
      for (const [k, v] of Object.entries(j.byPrimary)) b.byPrimary[k] = (b.byPrimary[k] ?? 0) + v;
      for (const [k] of coKeys) b.co[k] += j.co[k] ?? 0;
      b.jank50 += w.jankGap50.count;
      b.jank100 += w.jankGap100.count;
    }
    say(`### ${stand} · ${mode}\n`);
    say('| Seed | Frames >25 ms (3 Läufe) | davon >50 | davon >100 | Ursache (primär) |');
    say('|---:|---:|---:|---:|---|');
    for (const seed of Object.keys(bySeed)) {
      const b = bySeed[seed];
      const prim = Object.entries(b.byPrimary)
        .sort((a, c) => c[1] - a[1])
        .map(([k, v]) => `${k}: ${v} (${f((v * 100) / b.count)} %)`)
        .join(', ');
      say(`| ${seed} | ${b.count} | ${b.jank50} | ${b.jank100} | ${prim} |`);
    }
    say('');
    say('| Seed | ' + coKeys.map(([, l]) => l).join(' | ') + ' |');
    say('|---:|' + coKeys.map(() => '---:').join('|') + '|');
    for (const seed of Object.keys(bySeed)) {
      const b = bySeed[seed];
      say(`| ${seed} | ` + coKeys.map(([k]) => b.co[k]).join(' | ') + ' |');
    }
    say('');
  }
}

// 4) Vergleich main gegen Integration (Median je Kennzahl, Veränderung in %, Streuung der 3 Läufe)
say('## Vergleich main → Integration (Median, Veränderung in %)\n');
const CMP = LABELS.filter(([k]) =>
  [
    'fps', 'gapMean', 'gapP95', 'gapP99', 'gapMax', 'over25Min', 'over50Min', 'over25', 'over50',
    'workMean', 'workP95', 'workMax', 'otherMean', 'simAllMean', 'simActiveMean', 'simActiveP95', 'simAllMax',
    'aiFrameMean', 'aiCityMean', 'aiCityP95', 'aiCityMax', 'aiArmyMean', 'aiArmyMax', 'gameMean', 'gameP95', 'gameMax',
    'fogMean', 'fogMax', 'renderMean', 'renderP95', 'renderMax', 'rendererMean', 'waysMean', 'waysMax',
    'staticMean', 'staticMax', 'staticFrames', 'objekte', 'boden', 'gelaende', 'sortierung', 'schilder', 'effekte',
    'minimapMean', 'hudMean', 'gcEvents', 'gcMs', 'gcMinorN', 'gcMinorMean', 'gcMajorN', 'gcMajorMean', 'gcMajorMax',
    'multiTicks',
  ].includes(k),
);
for (const mode of ['3d', 'strategic']) {
  const seeds = mode === '3d' ? ['7', '3', '11'] : ['7'];
  for (const seed of seeds) {
    const a = data[`main-${mode}-${seed}`];
    const b = data[`int-${mode}-${seed}`];
    if (!a || !b) continue;
    say(`### ${mode} · Seed ${seed}\n`);
    say('| Kennzahl | main Median (min–max) | Integration Median (min–max) | Δ Median | außerhalb Streuung? |');
    say('|---|---:|---:|---:|---|');
    for (const [k, label, d] of CMP) {
      const va = a.map((r) => r[k]).filter(Number.isFinite);
      const vb = b.map((r) => r[k]).filter(Number.isFinite);
      if (!va.length || !vb.length) continue;
      const ma = med(va);
      const mb = med(vb);
      const delta = pctChange(ma, mb);
      const rangeA = [Math.min(...va), Math.max(...va)];
      const rangeB = [Math.min(...vb), Math.max(...vb)];
      const overlap = Math.max(rangeA[0], rangeB[0]) <= Math.min(rangeA[1], rangeB[1]);
      const flag = overlap ? 'nein (Streuung überlappt)' : k === 'frames' || k === 'gcEvents' || k === 'gcMinorN' ? 'ja' : 'ja';
      say(`| ${label} | ${f(ma, d)} (${f(rangeA[0], d)}–${f(rangeA[1], d)}) | ${f(mb, d)} (${f(rangeB[0], d)}–${f(rangeB[1], d)}) | ${sign(delta, d)} | ${flag} |`);
    }
    say('');
  }
}

console.log(out.join('\n'));
