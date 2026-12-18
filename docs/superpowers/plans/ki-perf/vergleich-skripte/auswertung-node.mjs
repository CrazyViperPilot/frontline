// Paket „Vergleich“: Auswertung der Node-Messreihe (messreihe-node.sh) als Markdown-Tabellen.
//   node auswertung-node.mjs <daten-ordner> > tabellen.md
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? '.';
const load = (fn) => {
  const p = join(dir, fn);
  if (!existsSync(p)) return null;
  const t = readFileSync(p, 'utf8');
  try {
    return JSON.parse(t.slice(t.indexOf('{')));
  } catch {
    return null;
  }
};
const med = (a) => {
  const s = a.filter(Number.isFinite).sort((x, y) => x - y);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};
const f = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');
const pct = (a, b) => (a ? ((b - a) * 100) / a : NaN);
const sg = (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${f(v, 1)} %` : '–');
const range = (a, d) => `${f(Math.min(...a), d)}–${f(Math.max(...a), d)}`;
const eff = (a, b) => (Math.max(...b) < Math.min(...a) ? 'besser' : Math.min(...b) > Math.max(...a) ? 'schlechter' : '–');
const row = (label, a, b, d) => `| ${label} | ${f(med(a), d)} (${range(a, d)}) | ${f(med(b), d)} (${range(b, d)}) | ${sg(pct(med(a), med(b)))} | ${eff(a, b)} |`;
const HEAD = ['| Kennzahl | A Median (min–max) | B Median (min–max) | Veränderung | Effekt? |', '|---|---:|---:|---:|---|'];
const out = [];
const sumsSeen = {};
const addSum = (tool, stand, seed, sums) => {
  const k = `${tool}|${seed}`;
  (sumsSeen[k] ??= { a: new Set(), b: new Set() })[stand].add(JSON.stringify(sums));
};

// 3. ki-profil natur raw
out.push('### ki-profil natur (Minute 20–30, Baugebietsregeln an, --level raw)', '');
out.push('Rohwerte je Lauf: `aiCity Mittel / p95 / p99 / Max` (ms) · KI-Denkschritte > 16,7 ms (alle) · davon Stadt (aus Top 30) · Spiel-Mittel je Tick', '');
out.push('| Seed | Stand | Lauf 1 | Lauf 2 | Lauf 3 |', '|---:|---|---|---|---|');
const prof = {};
for (const seed of [3, 7, 11]) {
  for (const s of ['a', 'b']) {
    const cells = [];
    for (const n of [1, 2, 3]) {
      const j = load(`${s}${n}-profil-${seed}.json`);
      if (!j) { cells.push('–'); continue; }
      const o = j.outer;
      const c = o.aiCityThinkOuter;
      const cityTop = o.outerSpikesTop.filter((x) => x.ranCity).length;
      (prof[`${seed}${s}`] ??= []).push({ mean: c.mean, p95: c.p95, p99: c.p99, max: c.max, over16: o.outerSpikesOver16, n: c.n, game: o.gameUpdate.mean, aiTick: o.aiPerTick.mean });
      addSum('profil', s, seed, j.sums);
      cells.push(`${f(c.mean)} / ${f(c.p95)} / ${f(c.p99)} / ${f(c.max)} · ${o.outerSpikesOver16} · ${o.outerSpikesOver16 > 30 ? '≥' : ''}${cityTop} · ${f(o.gameUpdate.mean)}`);
    }
    out.push(`| ${seed} | ${s.toUpperCase()} | ${cells.join(' | ')} |`);
  }
}
out.push('');
for (const seed of [3, 7, 11]) {
  const A = prof[`${seed}a`] ?? [];
  const B = prof[`${seed}b`] ?? [];
  if (!A.length || !B.length) continue;
  out.push(`#### Seed ${seed} (aiCity n = ${A[0].n})`, '', ...HEAD);
  for (const [k, l, d] of [['mean', 'aiCity Mittel (ms)', 2], ['p95', 'aiCity p95 (ms)', 2], ['p99', 'aiCity p99 (ms)', 2], ['max', 'aiCity Max (ms)', 2], ['over16', 'KI-Denkschritte > 16,7 ms', 0], ['aiTick', 'KI je Tick Mittel (ms)', 3], ['game', 'game.update Mittel (ms)', 3]]) {
    out.push(row(l, A.map((x) => x[k]), B.map((x) => x[k]), d));
  }
  out.push('');
}

// 3b. transport.build und Heap-Churn
out.push('#### transport.build in aiCity (--level full) und Heap-Churn (raw + --inspector, Heap-Sampling)', '');
out.push('| Seed | Stand | Neuaufbauten in aiCity | Dauer je Neuaufbau Ø / Max (ms) | transportOf-Aufrufe in aiCity | Heap-Churn aiCity (MiB) | Heap-Churn gesamt (MiB) |', '|---:|---|---:|---|---:|---:|---:|');
for (const seed of [3, 7, 11]) {
  for (const s of ['a', 'b']) {
    const fu = load(`${s}-profil-full-${seed}.json`);
    const ins = load(`${s}-profil-insp-${seed}.json`);
    const t = fu?.instrumented?.transport;
    if (fu) addSum('profil', s, seed, fu.sums);
    if (ins) addSum('profil', s, seed, ins.sums);
    out.push(`| ${seed} | ${s.toUpperCase()} | ${t?.rebuildsInAiCity ?? '–'} | ${f(t?.buildMsInAiCity?.mean)} / ${f(t?.buildMsInAiCity?.max)} | ${t?.callsInAiCity ?? '–'} | ${f((ins?.inspector?.heapAiCityTotalBytes ?? NaN) / 1048576, 1)} | ${f((ins?.inspector?.heapAllTotalBytes ?? NaN) / 1048576, 1)} |`);
  }
}
out.push('');

// 4. f6-simbench browser
out.push('### f6-simbench browser (Minute 20–30, ganzer Tick in Browser-Reihenfolge)', '');
const sim = {};
for (const s of ['a', 'b']) {
  for (const n of [1, 2, 3]) {
    const j = load(`${s}${n}-simbench.json`);
    if (!j) continue;
    for (const r of j.runs) {
      addSum('simbench', s, r.seed, r.checkpoints);
      const aiMax = Math.max(...r.ai.map((x) => x.stats.max));
      (sim[`${r.seed}${s}`] ??= []).push({ mean: r.total.mean, p95: r.total.p95, p99: r.total.p99, max: r.total.max, over: r.total.overLimit, simMean: r.simulation.mean, aiMax, aiTeam: r.ai.map((x) => x.stats.max), aiMean: r.ai.reduce((p, x) => p + x.stats.mean, 0) });
    }
  }
}
out.push('Rohwerte je Lauf: `Gesamt Mittel / p95 / p99 / Max / Ticks > 16,7 ms` · KI-Max je Team 0/1/2/3', '');
out.push('| Seed | Stand | Lauf 1 | Lauf 2 | Lauf 3 |', '|---:|---|---|---|---|');
for (const seed of [3, 7, 11]) {
  for (const s of ['a', 'b']) {
    const L = sim[`${seed}${s}`] ?? [];
    out.push(`| ${seed} | ${s.toUpperCase()} | ${L.map((x) => `${f(x.mean, 3)} / ${f(x.p95, 3)} / ${f(x.p99, 3)} / ${f(x.max, 1)} / ${x.over} · ${x.aiTeam.map((v) => f(v, 1)).join(' / ')}`).join(' | ')} |`);
  }
}
out.push('');
for (const seed of [3, 7, 11]) {
  const A = sim[`${seed}a`] ?? [];
  const B = sim[`${seed}b`] ?? [];
  if (!A.length || !B.length) continue;
  out.push(`#### Seed ${seed}`, '', ...HEAD);
  for (const [k, l, d] of [['mean', 'Gesamttick Mittel (ms)', 3], ['p95', 'Gesamttick p95 (ms)', 3], ['p99', 'Gesamttick p99 (ms)', 3], ['max', 'Gesamttick Max (ms)', 2], ['over', 'Ticks > 16,7 ms', 0], ['simMean', 'Simulation Mittel (ms)', 3], ['aiMean', 'KI Summe Mittel (ms)', 3], ['aiMax', 'KI Max (höchstes Team, ms)', 2]]) {
    out.push(row(l, A.map((x) => x[k]), B.map((x) => x[k]), d));
  }
  for (let t = 0; t < 4; t++) out.push(row(`KI Team ${t} Max (ms)`, A.map((x) => x.aiTeam[t]), B.map((x) => x.aiTeam[t]), 2));
  out.push('');
}

// 4b. tick-ki
for (const mode of ['natur', 'browser']) {
  const tk = {};
  for (const s of ['a', 'b']) {
    const files = mode === 'natur' ? [1, 2, 3].map((n) => `${s}${n}-tickki-natur.json`) : [`${s}-tickki-browser.json`];
    for (const fn of files) {
      const j = load(fn);
      if (!j) continue;
      for (const r of j.runs) {
        addSum(`tickki-${mode}`, s, r.seed, r.sums);
        (tk[`${r.seed}${s}`] ??= []).push(r);
      }
    }
  }
  if (!Object.keys(tk).length) continue;
  out.push(`### Ticks mit KI (tick-ki ${mode}, Minute 20–30)`, '');
  out.push('Je Seed: Median über die Läufe; `n` = Anzahl Ticks, Zeiten in ms.', '');
  for (const seed of [3, 7, 11]) {
    const A = tk[`${seed}a`] ?? [];
    const B = tk[`${seed}b`] ?? [];
    if (!A.length || !B.length) continue;
    out.push(`#### Seed ${seed} (Ticks mit KI n = ${A[0].withAi.n}, mit Stadt-KI n = ${A[0].withCity?.n})`, '', ...HEAD);
    const g = (L, a, b) => L.map((r) => r[a]?.[b]);
    for (const [a, b, l, d] of [['all', 'mean', 'alle Ticks Mittel', 3], ['all', 'p95', 'alle Ticks p95', 3], ['withAi', 'mean', 'Ticks mit KI Mittel', 3], ['withAi', 'p95', 'Ticks mit KI p95', 3], ['withAi', 'p99', 'Ticks mit KI p99', 3], ['withAi', 'max', 'Ticks mit KI Max', 2], ['withAi', 'over16_7', 'Ticks mit KI > 16,7 ms', 0], ['withCity', 'p95', 'Ticks mit Stadt-KI p95', 3], ['withCity', 'over16_7', 'Ticks mit Stadt-KI > 16,7 ms', 0], ['cityAi', 'mean', 'Stadt-Takt ai.update Mittel', 3], ['cityAi', 'p95', 'Stadt-Takt ai.update p95', 3], ['cityAi', 'over16_7', 'Stadt-Takte > 16,7 ms', 0], ['withoutAi', 'mean', 'Ticks ohne KI Mittel', 3]]) {
      out.push(row(l, g(A, a, b), g(B, a, b), d));
    }
    const nC = A[0].cityAi?.n;
    out.push('', `Anteil Stadt-Takte > 16,7 ms: A ${f((med(g(A, 'cityAi', 'over16_7')) * 100) / nC, 1)} %, B ${f((med(g(B, 'cityAi', 'over16_7')) * 100) / nC, 1)} % (von ${nC} Stadt-Takten)`, '');
  }
}

// 5. Prüfsummen
out.push('### stateSum-Prüfsummen A gegen B', '', '| Werkzeug | Seed | Varianten A | Varianten B | gleich? | Werte |', '|---|---:|---:|---:|---|---|');
for (const [k, v] of Object.entries(sumsSeen)) {
  const [tool, seed] = k.split('|');
  const same = v.a.size === 1 && v.b.size === 1 && [...v.a][0] === [...v.b][0];
  const val = [...v.a][0] ?? [...v.b][0];
  out.push(`| ${tool} | ${seed} | ${v.a.size} | ${v.b.size} | ${same ? 'ja' : '**nein**'} | \`${val}\` |`);
}
console.log(out.join('\n'));
