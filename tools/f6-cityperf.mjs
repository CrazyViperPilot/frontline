// Messwerkzeug Stadt-KI-Spitzen (Plan frontline6immersion, Paket CITYPERF): welche KI-Schritte kosten mehr als ein Bild (16,7 ms)
// und welche Funktion in der Stadt-KI verursacht das? Nur Node, kein Bild. Zeiten sind CPU-Zeiten dieses Rechners.
//   spitzen  Seed, Minuten, Modus: je Schritt Spielzeit und je KI die Zeit; Liste der KI-Schritte über der Grenze
//   profil   wie spitzen, aber jeder Schritt mit einer KI über der Grenze wird beim zweiten Lauf mit dem CPU-Profil von V8
//            gemessen und die Zeit je Funktion (einschließlich Aufrufe) summiert
//   summe    Prüfsumme der Partie (stateSum: Städte, Einheiten, Kasse …) alle 30 s Spielzeit, zum Vergleich vor und nach einem Umbau
//   Modus natur: Eroberung, alle 4 Teams mit KI (wie f6-simbench natur); drei: Eroberung, Team 0 ohne KI (Spieler), 3 KIs; duell: klassisch
//   browser  wie der Browser-Stresstest, KI vor Spiel, getrennte Tickzeiten und Replay-Abgleich (siehe f6-takt.mjs)
// Aufruf: node tools/f6-cityperf.mjs browser [--seeds 3,7,11] [--from 20] [--to 30] [--stress-min 10] [--verify] [--json]
// Aufruf: node tools/f6-cityperf.mjs spitzen|profil|summe [--seed 7] [--min 10] [--mode natur|drei|duell] [--limit 16.7] [--runs 3]
import { performance, PerformanceObserver } from 'node:perf_hooks';
import inspector from 'node:inspector';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { stateSum } from '../js/game/replay.js';
import { BALANCE } from '../js/data/balance.js';

const DT = 1 / BALANCE.tickRate;
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const seed = Number(arg('seed', 7));
const min = Number(arg('min', 10));
const mode = arg('mode', 'natur');
const limit = Number(arg('limit', 16.7));

function makeGame() {
  // natur: wie im Startmenü (Eroberung, 4 KIs, Fluss, Forschung, Baugebiet); duell: klassisch, 2 KIs
  const g = mode === 'duell'
    ? new Game({ seed, river: true, research: true, buildRules: true })
    : new Game({ seed, conquest: true, players: 4, river: true, research: true, buildRules: true });
  // drei: wie im Spiel mit Spieler Blau (Team 0 ohne KI, drei KIs Rot, Grün, Gelb); sonst denkt jedes Team (wie f6-simbench)
  const ais = g.teams.map((_, t) => (mode === 'drei' && t === 0 ? null : new AI(g, t, 'normal'))).filter(Boolean);
  return { g, ais };
}

/** Ein Schritt: Spiel, dann jede KI; liefert die Zeiten. */
let lastWin = [0, 0];
function step(g, ais) {
  const t0 = performance.now();
  g.update(DT);
  const t1 = performance.now();
  const ai = ais.map((a) => {
    const s = performance.now();
    a.update(DT);
    return performance.now() - s;
  });
  lastWin = [t0, performance.now()];
  return { game: t1 - t0, ai };
}

function post(session, method, params) {
  return new Promise((res, rej) => session.post(method, params, (e, r) => (e ? rej(e) : res(r))));
}

/** Zeit je Funktion (einschließlich aller Aufrufe darunter) aus einem V8-CPU-Profil, in ms; Rekursion zählt einmal je Pfad. */
function inclusive(profile) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  profile.samples.forEach((id, k) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[k] ?? 0) / 1000));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const out = new Map();
  for (const [id, ms] of self) {
    const seen = new Set();
    for (let k = id; k !== undefined; k = parent.get(k)) {
      const n = byId.get(k);
      const key = `${n.callFrame.functionName || '(anonym)'} ${n.callFrame.url.replace(/^.*\/js\//, '')}:${n.callFrame.lineNumber + 1}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.set(key, (out.get(key) ?? 0) + ms);
    }
  }
  return out;
}

/** Aufrufbaum unter der ersten Funktion `name` im Profil: Zeit einschließlich Aufrufe in ms, bis `depth` Ebenen (Wirkung des Profilers eingerechnet). */
function printTree(profile, name, depth) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000));
  const tot = (n) => (self.get(n.id) ?? 0) + (n.children ?? []).reduce((a, c) => a + tot(byId.get(c)), 0);
  const label = (n) => `${n.callFrame.functionName || '(anonym)'} ${n.callFrame.url.replace(/^.*\/js\//, '')}:${n.callFrame.lineNumber + 1}`;
  const walk = (n, d) => {
    console.log(`${'  '.repeat(d)}${tot(n).toFixed(1).padStart(7)} (selbst ${(self.get(n.id) ?? 0).toFixed(1)})  ${label(n)}`);
    if (d >= depth) return;
    for (const c of (n.children ?? []).map((id) => byId.get(id)).sort((a, b) => tot(b) - tot(a))) if (tot(c) >= 0.4) walk(c, d + 1);
  };
  const root = profile.nodes.find((n) => n.callFrame.functionName === name);
  if (root) walk(root, 0);
}

const command = process.argv[2];
if (command === 'browser') {
  const { browserBenchmark } = await import('./f6-takt.mjs');
  browserBenchmark(process.argv.slice(3));
}

const steps = Math.round((min * 60) / DT);
if (command === 'summe') {
  const { g, ais } = makeGame();
  const every = Math.round(30 / DT);
  for (let k = 1; k <= steps && !g.over; k++) {
    step(g, ais);
    if (k % every === 0) console.log(`seed ${seed} ${mode} ${(k * DT).toFixed(0)} s ${stateSum(g)}`);
  }
  process.exit(0);
}
// Lauf 1: Spitzen suchen. Mehrere Läufe derselben Partie (gleicher Seed = gleiche Schritte): ein Schritt zählt nur, wenn er in jedem
// Lauf über der Grenze liegt (Minimum über die Läufe), sonst wäre es Rauschen (Speicherbereinigung, JIT).
const runs = command === 'browser' ? 0 : Number(arg('runs', process.argv.includes('--steps') ? 0 : 3));
const spikes = [];
const gcs = []; // Speicherbereinigungen: { start, ms, major } (V8 meldet sie nur, wenn die Ereignisschleife läuft: darum ein Halt je Schritt)
const tick = () => new Promise((r) => setImmediate(r));
if (runs > 0) {
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) gcs.push({ start: e.startTime, ms: e.duration, major: e.detail?.kind === 4 || e.kind === 4 });
  }).observe({ entryTypes: ['gc'] });
  const wins = [];
  const worst = []; // je Lauf Float64Array der KI-Zeit je Schritt (teuerste KI)
  const who = new Int8Array(steps + 1);
  const gameMs = [];
  for (let r = 0; r < runs; r++) {
    const { g, ais } = makeGame();
    const w = new Float64Array(steps + 1);
    const gm = new Float64Array(steps + 1);
    const win = new Float64Array(2 * (steps + 1));
    wins.push(win);
    for (let k = 1; k <= steps && !g.over; k++) {
      const x = step(g, ais);
      win[2 * k] = lastWin[0];
      win[2 * k + 1] = lastWin[1];
      if (k % 4 === 0) await tick();
      gm[k] = x.game;
      w[k] = Math.max(...x.ai);
      who[k] = x.ai.indexOf(w[k]);
    }
    worst.push(w);
    gameMs.push(gm);
  }
  let over = 0;
  for (let k = 1; k <= steps; k++) {
    const lo = Math.min(...worst.map((w) => w[k]));
    const hi = Math.max(...worst.map((w) => w[k]));
    if (Math.min(...gameMs.map((w) => w[k])) > limit) over++;
    if (lo > limit) spikes.push({ k, t: (k * DT).toFixed(1), team: who[k], lo, hi });
  }
  console.log(`Seed ${seed}, ${min} min, ${mode}, ${runs} Läufe: ${spikes.length} KI-Schritte über ${limit} ms (in jedem Lauf), ${over} Spielschritte`);
  for (const s of spikes) console.log(`  Schritt ${s.k} (${s.t} s): KI ${s.team}, ${s.lo.toFixed(1)} bis ${s.hi.toFixed(1)} ms`);
  // Sicherer Höchstwert: größtes Minimum über die Läufe (Rauschen einzelner Läufe fällt heraus); dazu Mittel aller KI-Zeiten je Lauf
  let robust = 0;
  let rk = 0;
  for (let k = 2; k <= steps; k++) {
    const lo = Math.min(...worst.map((w) => w[k]));
    if (lo > robust) (robust = lo), (rk = k);
  }
  console.log(`  sicherer Höchstwert (größtes Minimum über die Läufe, ohne Schritt 1): ${robust.toFixed(1)} ms bei Schritt ${rk}; Mittel der KI-Zeit je Schritt: ${worst.map((w) => (w.reduce((a, v) => a + v, 0) / steps).toFixed(2)).join(' / ')} ms`);
  // je Lauf: Schritte über der Grenze (auch einzelne, die in den anderen Läufen nicht auftreten: Rauschen oder Kaltstart) und Schritt 1 (Kaltstart)
  worst.forEach((w, r) => {
    const list = [];
    for (let k = 2; k <= steps; k++) if (w[k] > limit) list.push(`${k} (${w[k].toFixed(1)} ms)`);
    console.log(`  Lauf ${r + 1}: Schritt 1 ${w[1].toFixed(1)} ms; über ${limit} ms: ${list.length ? list.join(', ') : 'keiner'}`);
    // Speicherbereinigung im Schritt? (Zeit der Bereinigungen, die das Fenster des Schritts schneiden)
    const gcIn = (k) => gcs.filter((e) => e.start < wins[r][2 * k + 1] + 20 && e.start + e.ms > wins[r][2 * k] - 20);
    for (let k = 2; k <= steps; k++) {
      if (w[k] <= limit) continue;
      const hit = gcIn(k);
      console.log(`      Schritt ${k}: Speicherbereinigung ${hit.length ? hit.map((e) => `${e.ms.toFixed(1)} ms${e.major ? ' (groß)' : ''}`).join(', ') : 'keine'}`);
    }
  });
  const mx = Math.max(...worst.map((w) => Math.max(...w.slice(2))));
  const all = worst.map((w) => [...w.slice(2)].filter((v) => v > 0).sort((a, b) => a - b));
  const p99 = all.map((a) => a[Math.floor(a.length * 0.99)]);
  console.log(`  größte KI-Zeit eines Schritts (ohne Schritt 1): ${mx.toFixed(1)} ms; p99 der KI-Schritte mit Arbeit je Lauf: ${p99.map((v) => v.toFixed(1)).join(' / ')} ms`);
}

if (command === 'profil') {
  if (process.argv.includes('--steps')) for (const k of arg('steps', '').split(',').map(Number)) spikes.push({ k });
  // Lauf 2: gleiche Partie (deterministisch), die Spitzenschritte mit Profil; --warm n: vorher n Partien unvermessen laufen lassen (warmes JIT)
  for (let w = 0; w < Number(arg('warm', 0)); w++) {
    const x = makeGame();
    for (let k = 1; k <= steps && !x.g.over; k++) step(x.g, x.ais);
  }
  const { g, ais } = makeGame();
  const session = new inspector.Session();
  session.connect();
  await post(session, 'Profiler.enable');
  await post(session, 'Profiler.setSamplingInterval', { interval: 100 });
  const want = new Set(spikes.map((s) => s.k));
  const total = new Map();
  const per = [];
  const selfTotal = new Map();
  for (let k = 1; k <= steps && !g.over; k++) {
    if (!want.has(k)) {
      step(g, ais);
      continue;
    }
    await post(session, 'Profiler.start');
    step(g, ais);
    const { profile } = await post(session, 'Profiler.stop');
    const inc = inclusive(profile);
    per.push({ k, inc });
    if (process.argv.includes('--tree')) printTree(profile, arg('tree', 'aiCity'), 4);
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => {
      const n = byId.get(id);
      const key = `${n.callFrame.functionName || '(anonym)'} ${n.callFrame.url.replace(/^.*\/js\//, '')}:${n.callFrame.lineNumber + 1}`;
      selfTotal.set(key, (selfTotal.get(key) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
    });
    for (const [key, ms] of inc) total.set(key, (total.get(key) ?? 0) + ms);
  }
  const show = (m, n) => [...m].filter(([key]) => /ai\/|game\/city|data\//.test(key)).sort((a, b) => b[1] - a[1]).slice(0, n);
  console.log('\nZeit je Funktion, summiert über die Spitzenschritte (ms, einschließlich Aufrufe; mit Profil langsamer):');
  for (const [key, ms] of show(total, 28)) console.log(`  ${ms.toFixed(1).padStart(8)}  ${key}`);
  console.log('\nEigene Zeit (ohne Aufrufe darunter), alle Funktionen, ms:');
  for (const [key, ms] of [...selfTotal].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`  ${ms.toFixed(1).padStart(8)}  ${key}`);
  console.log('\nJe Spitzenschritt: Anteil der wichtigsten Stadt-KI-Funktionen (ms)');
  const names = ['aiCity', 'aiStation', 'parkSite', 'parkSlots', 'parkSpot', 'growCells', 'growContext', 'placeCell', 'chooseKind', 'workSpot', 'aiCandidates', 'nearCells', 'mainRoadReach', 'keepsOutlets', 'keepsPassage', 'fitBig', 'gridBfs', 'linkPaths', 'linkField', 'extendNet', 'aiConnect', 'aiAirport', 'aiWarehouse', 'aiLanes'];
  for (const p of per) {
    const row = names.map((n) => {
      let v = 0;
      for (const [key, ms] of p.inc) if (key.startsWith(`${n} `)) v += ms;
      return v >= 0.5 ? `${n} ${v.toFixed(1)}` : null;
    }).filter(Boolean);
    const all = [...p.inc].find(([key]) => key.startsWith('update ') && key.includes('ai/ai.js'));
    console.log(`  Schritt ${p.k}: ${row.join(', ')}`);
  }
  session.disconnect();
}
