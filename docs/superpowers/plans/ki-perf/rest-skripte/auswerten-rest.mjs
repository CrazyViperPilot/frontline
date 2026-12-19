// Paket REST-SPITZEN, Phase 1: wertet die Dateien von frames-rest.mjs aus (<Präfix>-lauf<N>-frames.json, optional .cpuprofile + -sync.json).
// Aufruf: node auswerten-rest.mjs [--schwelle 16.7] [--tief 25] <Präfix-Lauf1> [<Präfix-Lauf2> …]   (Präfix ohne „-frames.json“, z. B. rest-daten/s7-lauf1)
// Teil A (nur Bilddaten): je Bild über der Schwelle der Teil mit dem größten Mehrverbrauch gegenüber dem Median aller Bilder; Rangliste mit Anzahl je Minute.
// Teil B (mit Profil): je Bild die Stelle im Aufrufbaum, an der der Mehrverbrauch gegenüber normalen Bildern liegt (tiefster Pfad, der mindestens
//         die Hälfte des Mehrverbrauchs seines Vaters trägt); Rangliste dieser Stellen, Müllsammler und „(program)“ gesondert.
import { readFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  if (i < 0) return d;
  const v = Number(args[i + 1]);
  args.splice(i, 2);
  return v;
};
const LIMIT = opt('schwelle', 16.7);
const TIEF = opt('tief', 12);
const prefixes = args;
const f1 = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const sum = (a) => a.reduce((s, v) => s + v, 0);

// ---------------------------------------------------------------- Teil A: Bilddaten
/** Teile eines Bildes (disjunkt gedacht; Werte in ms). */
function partsOf(f) {
  const L = f.layers ?? {};
  const aiCity = f.aiCityCount > 0 ? f.aiCityPhaseMs : 0;
  const p = {
    'Sim: Stadt-KI': aiCity,
    'Sim: KI Armee/Lagebild': Math.max(0, f.aiMs - aiCity),
    'Sim: Spiel (game.update)': f.gameMs,
    'Sim: Aufdecken': f.revealMs,
    'Sim: Rest (Schleife)': Math.max(0, f.simMs - f.aiMs - f.gameMs - f.revealMs),
  };
  let layerSum = 0;
  for (const [k, v] of Object.entries(L)) {
    if (k === 'Minimap, HUD') continue;
    p[`Render: Ebene ${k}`] = v;
    layerSum += v;
  }
  p['Render: Renderer ohne Ebenen (post3d, Rest)'] = Math.max(0, f.rendererMs - layerSum);
  p['Render: Minimap'] = f.minimapMs;
  p['Render: HUD'] = f.hudMs;
  p['Render: Schleife Rest'] = Math.max(0, f.renderMs - f.rendererMs - f.minimapMs - f.hudMs);
  return p;
}

const runs = [];
for (const pre of prefixes) {
  const fr = JSON.parse(readFileSync(`${pre}-frames.json`, 'utf8'));
  const w = fr.windows[fr.windows.length - 1];
  const frames = w.frames;
  const minutes = (frames[frames.length - 1].now - frames[0].now) / 60000;
  runs.push({ pre, frames, minutes, mem: w.memSamples, prof: existsSync(`${pre}.cpuprofile`) });
}

const totalMin = sum(runs.map((r) => r.minutes));
const work = (f) => f.simMs + f.renderMs;
const slowAll = [];
const causeCount = {};
const decisive = {};
const excessSum = {};
console.log(`# Auswertung (Schwelle Arbeit > ${f1(LIMIT)} ms)\n`);
console.log('| Lauf | Minuten | Bilder | Arbeit > Schwelle | je min | Arbeit Ø | p99 | Max | Sim > 10 ms | Render > 10 ms | beides (Sim+Render) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of runs) {
  const ws = r.frames.map(work);
  const s = [...ws].sort((a, b) => a - b);
  r.slow = r.frames.filter((f) => work(f) > LIMIT);
  r.base = {};
  const names = new Set();
  const all = r.frames.map(partsOf);
  for (const p of all) for (const k of Object.keys(p)) names.add(k);
  for (const k of names) r.base[k] = median(all.map((p) => p[k] ?? 0));
  for (const f of r.slow) {
    const p = partsOf(f);
    const w = work(f);
    let best = null;
    for (const k of names) {
      const ex = (p[k] ?? 0) - r.base[k];
      excessSum[k] = (excessSum[k] ?? 0) + ex;
      if (!best || ex > best[1]) best = [k, ex];
      // entscheidend: Ohne diesen Teil (auf Median gesetzt) läge das Bild unter der Schwelle
      if (w - ex <= LIMIT) decisive[k] = (decisive[k] ?? 0) + 1;
    }
    causeCount[best[0]] = (causeCount[best[0]] ?? 0) + 1;
    slowAll.push({ run: r.pre, f, w, p, cause: best[0] });
  }
  const sim10 = r.slow.filter((f) => f.simMs > 10).length;
  const ren10 = r.slow.filter((f) => f.renderMs > 10).length;
  const both = r.slow.filter((f) => f.simMs > 5 && f.renderMs > 5).length;
  console.log(`| ${r.pre.split(/[\\/]/).pop()} | ${f1(r.minutes, 2)} | ${r.frames.length} | ${r.slow.length} | ${f1(r.slow.length / r.minutes, 2)} | ${f1(sum(ws) / ws.length, 2)} | ${f1(s[Math.floor(s.length * 0.99)])} | ${f1(s[s.length - 1])} | ${sim10} | ${ren10} | ${both} |`);
}
console.log(`\nZusammen: ${slowAll.length} Bilder in ${f1(totalMin, 2)} min = **${f1(slowAll.length / totalMin, 2)} je min**.\n`);

console.log('## Teil A: Teil mit dem größten Mehrverbrauch (gegenüber dem Median) je Bild über der Schwelle\n');
console.log('| Teil | Bilder (größter Mehrverbrauch) | Anteil | je min | allein entscheidend¹ | Ø Mehrverbrauch je Spitzenbild ms |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const [k, n] of Object.entries(causeCount).sort((a, b) => b[1] - a[1])) {
  console.log(`| ${k} | ${n} | ${f1((n * 100) / slowAll.length, 0)} % | ${f1(n / totalMin, 2)} | ${decisive[k] ?? 0} | ${f1(excessSum[k] / slowAll.length)} |`);
}
console.log('\n¹ Anzahl der Spitzenbilder, die ohne den Mehrverbrauch dieses Teils unter der Schwelle lägen (ein Bild kann mehrfach zählen).\n');
console.log('Die Teile ohne eigenen größten Mehrverbrauch (decisive aber nicht primär) stehen nur in der letzten Spalte der Bildliste.\n');

console.log('## Spitzenbilder einzeln (bis 60, nach Arbeit absteigend)\n');
console.log('| Lauf | Spielzeit s | Arbeit ms | Sim | Render | Schritte | KI Stadt | KI Armee | Spiel | Neuaufbau Stadt/…¹ | Wege | größter Mehrverbrauch |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---|');
for (const x of slowAll.sort((a, b) => b.w - a.w).slice(0, 60)) {
  const f = x.f;
  const rb = ['trees', 'nature', 'town', 'props'].filter((k) => f.rebuilds?.[k]).join('+');
  console.log(`| ${x.run.split(/[\\/]/).pop()} | ${f1(f.gameTime, 0)} | ${f1(x.w)} | ${f1(f.simMs)} | ${f1(f.renderMs)} | ${f.steps} | ${f1(x.p['Sim: Stadt-KI'])} | ${f1(x.p['Sim: KI Armee/Lagebild'])} | ${f1(f.gameMs)} | ${rb || '–'} ${f1(f.staticMs)} | ${f1(f.waysMs)} | ${x.cause.replace(/^(Sim|Render): /, '')} (+${f1((x.p[x.cause] ?? 0) - (runs.find((r) => r.pre === x.run).base[x.cause] ?? 0))}) |`);
}
console.log('\n¹ Neuaufbau-Art(en) und Dauer der statischen Neuaufbauten in ms.\n');

// ---------------------------------------------------------------- Teil B: Profil
const withProf = runs.filter((r) => r.prof && existsSync(`${r.pre}-sync.json`));
if (!withProf.length) process.exit(0);

console.log('## Teil B: Aufrufbaum der Spitzenbilder (CPU-Profil)\n');
const keyOf = (cf) => `${cf.functionName || '(anonym)'} ${(cf.url || '').split('/').slice(-2).join('/')}:${(cf.lineNumber ?? 0) + 1}`;
const RULES = [
  [/units\/emblem|units3d|solids3d|render\/units\//, 'Einheiten-Geometrie/Dachzeichen (units3d, emblem)'],
  [/town3d|site3d|works3d|townplots3d|airbase3d|bigpart|index3d|townhouses/, 'Stadt-Geometrie (town3d, site3d, …)'],
  [/citylayer|city\/roads/, 'Straßen/Stadtboden zeichnen (citylayer)'],
  [/city\/(build|grow|park|station|plan|econ|think)|citytick/, 'Stadt-KI (city/…)'],
  [/ai\/|think\//, 'KI Armee (ai/, think/)'],
  [/audio\//, 'Audio (engines.js)'],
  [/game\/game\.js/, 'Spiel (game.update)'],
  [/three\.module/, 'three.js (Abgabe, Programme)'],
  [/grass3d|trees3d|nature3d|props3d|ground3d|terrain/, 'Gelände/Bäume/Gras'],
  [/minimap/, 'Minimap'],
  [/hud|ui\//, 'HUD'],
];
const catOf = (chainKeys, fnName) => {
  if (fnName === '(garbage collector)') return 'Müllsammler';
  if (fnName === '(program)') return '(program)';
  for (let i = chainKeys.length - 1; i >= 0; i--) for (const [re, c] of RULES) if (re.test(chainKeys[i])) return c;
  return 'Sonstiges';
};
const catRank = {};
const rank = {}; // Stelle → { n, ms, bsp }
const rankTop = {}; // Funktion allein (ohne Pfad)
let nSlow = 0;
let unmatched = 0;
const gcStat = { n: 0, ms: 0, frames: 0 };
const covRatio = [];
const baseTot = { n: 0, gc: 0, prog: 0 };
const perFrameOut = [];

for (const r of withProf) {
  const prof = JSON.parse(readFileSync(`${r.pre}.cpuprofile`, 'utf8'));
  const sync = JSON.parse(readFileSync(`${r.pre}-sync.json`, 'utf8'));
  const nodes = new Map(prof.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of prof.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const keyCache = new Map();
  const nk = (id) => { let k = keyCache.get(id); if (!k) { k = keyOf(nodes.get(id).callFrame); keyCache.set(id, k); } return k; };
  // Zeiten der Abtastwerte (µs, Profiluhr)
  const N = prof.samples.length;
  const tt = new Float64Array(N);
  let acc = prof.startTime;
  for (let i = 0; i < N; i++) { acc += prof.timeDeltas[i]; tt[i] = acc; }
  // Brenner suchen
  const burnNodes = new Set(prof.nodes.filter((n) => n.callFrame.functionName === 'restBurnLoop').map((n) => n.id));
  const isBurn = (id) => { for (let c = id; c !== undefined; c = parent.get(c)) if (burnNodes.has(c)) return true; return false; };
  const burnT = [];
  const burnCache = new Map();
  for (let i = 0; i < N; i++) {
    const id = prof.samples[i];
    let b = burnCache.get(id);
    if (b === undefined) { b = isBurn(id); burnCache.set(id, b); }
    if (b) burnT.push(tt[i]);
  }
  if (!burnT.length) { console.log(`(${r.pre}: Brenner im Profil nicht gefunden, übersprungen)`); continue; }
  const gapAt = burnT.findIndex((t, i) => i > 0 && t - burnT[i - 1] > 1e6);
  const aT = burnT.slice(0, gapAt < 0 ? burnT.length : gapAt);
  const bT = gapAt < 0 ? [] : burnT.slice(gapAt);
  const offA = sync.burnA[0] * 1000 - aT[0];
  const offAe = sync.burnA[1] * 1000 - aT[aT.length - 1];
  const offB = bT.length ? sync.burnB[0] * 1000 - bT[0] : offA;
  console.log(`(${r.pre.split(/[\\/]/).pop()}: Brenner A ${aT.length} Abtastwerte, Versatz Anfang–Ende ${f1((offAe - offA) / 1000, 2)} ms, Drift bis Brenner B ${f1((offB - offA) / 1000, 2)} ms)`);
  const off = (offA + offAe) / 2;
  // Linear: Drift zwischen A und B ausgleichen
  const slope = bT.length ? (offB - offA) / (bT[0] - aT[0]) : 0;
  const perfOf = (t) => (t + off + slope * (t - aT[0])) / 1000; // ms in performance.now()-Zeit
  // Zeiten als performance.now()
  const pf = new Float64Array(N);
  for (let i = 0; i < N; i++) pf[i] = perfOf(tt[i]);
  const lower = (x) => { let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; if (pf[m] < x) lo = m + 1; else hi = m; } return lo; };

  /** Aufrufbaum eines Bildes: Pfadschlüssel → inklusive ms; plus Müllsammler und (program). */
  const treeOf = (f) => {
    const t1 = f.endNow + 0.2;
    const t0 = f.endNow - work(f) - 0.5;
    const tree = new Map();
    let tot = 0, gc = 0, prog = 0;
    const cat = new Map();
    for (let i = lower(t0); i < N && pf[i] < t1; i++) {
      const w = (i + 1 < N ? pf[i + 1] : pf[i]) - pf[i];
      if (w <= 0 || w > 5) continue;
      let id = prof.samples[i];
      const cf = nodes.get(id).callFrame.functionName;
      if (cf === '(garbage collector)') gc += w;
      else if (cf === '(program)') prog += w;
      else if (cf === '(idle)') continue;
      tot += w;
      // Pfad von der Wurzel
      const chain = [];
      for (let c = id; c !== undefined; c = parent.get(c)) chain.push(c);
      chain.reverse();
      let path = '';
      { const c0 = catOf(chain.map(nk), cf); cat.set(c0, (cat.get(c0) ?? 0) + w); }
      for (const c of chain) {
        const fn = nodes.get(c).callFrame.functionName;
        if (fn === '(root)') continue;
        path += `>${nk(c)}`;
        tree.set(path, (tree.get(path) ?? 0) + w);
      }
    }
    return { tree, tot, gc, prog, cat };
  };

  // Grundlinie: Bilder unter der Schwelle (Stichprobe jedes 3. Bild, höchstens 1500)
  const baseTree = new Map();
  const baseCat = new Map();
  let nb = 0, bGc = 0, bProg = 0, bTot = 0;
  const normals = r.frames.filter((f) => work(f) <= LIMIT);
  const stride = Math.max(1, Math.floor(normals.length / 1500));
  for (let i = 0; i < normals.length; i += stride) {
    const { tree, gc, prog, tot, cat } = treeOf(normals[i]);
    for (const [k, v] of cat) baseCat.set(k, (baseCat.get(k) ?? 0) + v);
    for (const [k, v] of tree) baseTree.set(k, (baseTree.get(k) ?? 0) + v);
    nb++; bGc += gc; bProg += prog; bTot += tot;
  }
  baseTot.n += nb; baseTot.gc += bGc; baseTot.prog += bProg;
  const baseOf = (k) => (baseTree.get(k) ?? 0) / nb;
  console.log(`(Grundlinie ${r.pre.split(/[\\/]/).pop()}: ${nb} normale Bilder, Ø ${f1(bTot / nb, 2)} ms im Profil, davon Müllsammler ${f1(bGc / nb, 3)} ms, (program) ${f1(bProg / nb, 3)} ms)`);

  for (const f of r.slow) {
    const { tree, tot, gc, prog, cat } = treeOf(f);
    nSlow++;
    { let best = null; for (const [k, v] of cat) { const e = v - (baseCat.get(k) ?? 0) / nb; if (!best || e > best[1]) best = [k, e]; }
      const early = f.gameTime - r.frames[0].gameTime < 20;
      const lab = best ? (early ? 'Fensterbeginn (erste 20 s) / ' : '') + best[0] : '?';
      const ce = (catRank[lab] ??= { n: 0, ms: 0, w: [], gts: [] }); ce.n++; ce.ms += best?.[1] ?? 0; ce.w.push(work(f)); ce.gts.push(Math.round(f.gameTime - r.frames[0].gameTime)); }
    covRatio.push(tot / work(f));
    if (tot < work(f) * 0.5) { unmatched++; continue; }
    // Abstieg im Baum nach Mehrverbrauch
    const kids = new Map(); // Vaterpfad → Kinder
    for (const k of tree.keys()) {
      const i = k.lastIndexOf('>');
      const par = k.slice(0, i);
      (kids.get(par) ?? kids.set(par, []).get(par)).push(k);
    }
    const ex = (k) => (tree.get(k) ?? 0) - baseOf(k);
    let cur = '';
    let curEx = work(f) - bTot / nb;
    let path = [];
    for (;;) {
      const ch = (kids.get(cur) ?? []).map((k) => [k, ex(k)]).sort((a, b) => b[1] - a[1]);
      if (!ch.length || ch[0][1] < 0.5 * curEx || ch[0][1] < 1) break;
      cur = ch[0][0];
      curEx = ch[0][1];
      path.push(cur.slice(cur.lastIndexOf('>') + 1));
    }
    const exGc = gc - bGc / nb;
    const exProg = prog - bProg / nb;
    gcStat.ms += gc;
    if (gc > 0.5) gcStat.frames++;
    let label;
    let share = curEx;
    if (exGc >= Math.max(curEx, 0.5 * (work(f) - bTot / nb))) { label = '(garbage collector)'; share = exGc; }
    else if (exProg >= Math.max(curEx, 0.5 * (work(f) - bTot / nb))) { label = '(program)'; share = exProg; }
    else if (!path.length) label = '(verteilt, kein Posten ≥ 50 %)';
    else label = path.slice(-Math.min(path.length, 1)).join('') + (path.length > 1 ? `   [via ${path.slice(Math.max(0, path.length - 3), -1).join(' > ')}]` : '');
    const fnOnly = label.split('   ')[0];
    const e = (rank[label] ??= { n: 0, ms: 0, ex: [] });
    e.n++; e.ms += share; e.ex.push(work(f));
    const e2 = (rankTop[fnOnly] ??= { n: 0, ms: 0 });
    e2.n++; e2.ms += share;
    perFrameOut.push({ run: r.pre.split(/[\\/]/).pop(), gt: f.gameTime, w: work(f), label, share, gc, prog });
  }
}
const nDone = nSlow - unmatched;
console.log(`\n${nSlow} Spitzenbilder mit Profil, davon ${unmatched} ohne ausreichende Abdeckung (Profil < 50 % der Arbeit). Mittlere Abdeckung ${f1(sum(covRatio) / Math.max(1, covRatio.length), 2)}.`);
console.log(`Müllsammler in Spitzenbildern: Ø ${f1(gcStat.ms / Math.max(1, nDone), 2)} ms je Bild, ${gcStat.frames} Bilder mit > 0,5 ms (normale Bilder: Ø ${f1(baseTot.gc / Math.max(1, baseTot.n), 3)} ms).\n`);
console.log('### Nach Ursachen-Gruppe (Aufrufbaum, größter Mehrverbrauch je Bild)\n');
console.log('| Gruppe | Bilder | Anteil | je min | Ø Mehrverbrauch ms | Ø Arbeit ms | Zeit nach Fensterbeginn s |');
console.log('|---|---:|---:|---:|---:|---:|---|');
for (const [k, v] of Object.entries(catRank).sort((a, b) => b[1].n - a[1].n)) console.log(`| ${k} | ${v.n} | ${f1((v.n * 100) / Math.max(1, nDone), 0)} % | ${f1(v.n / totalMin, 2)} | ${f1(v.ms / v.n)} | ${f1(sum(v.w) / v.n)} | ${v.gts.sort((a, b) => a - b).join(' ')} |`);
console.log('\n### Nach Stelle\n');
console.log('| Stelle des größten Mehrverbrauchs | Bilder | Anteil | je min | Ø Mehrverbrauch ms | Ø Arbeit ms |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const [k, v] of Object.entries(rank).sort((a, b) => b[1].n - a[1].n).slice(0, TIEF)) {
  console.log(`| ${k} | ${v.n} | ${f1((v.n * 100) / Math.max(1, nDone), 0)} % | ${f1(v.n / totalMin, 2)} | ${f1(v.ms / v.n)} | ${f1(sum(v.ex) / v.n)} |`);
}
console.log('\nNach Funktion zusammengefasst (ohne „via“):\n');
console.log('| Funktion | Bilder | Anteil | je min | Ø Mehrverbrauch ms |');
console.log('|---|---:|---:|---:|---:|');
for (const [k, v] of Object.entries(rankTop).sort((a, b) => b[1].n - a[1].n).slice(0, TIEF)) {
  console.log(`| ${k} | ${v.n} | ${f1((v.n * 100) / Math.max(1, nDone), 0)} % | ${f1(v.n / totalMin, 2)} | ${f1(v.ms / v.n)} |`);
}
console.log('\n### Je Spitzenbild (Profil)\n');
console.log('| Lauf | Spielzeit s | Arbeit ms | Stelle | Mehrverbrauch ms | Müllsammler ms |');
console.log('|---|---:|---:|---|---:|---:|');
for (const x of perFrameOut.sort((a, b) => b.w - a.w).slice(0, 60)) console.log(`| ${x.run} | ${f1(x.gt, 0)} | ${f1(x.w)} | ${x.label} | ${f1(x.share)} | ${f1(x.gc)} |`);
