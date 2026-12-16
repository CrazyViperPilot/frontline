// Profil der KI-Denkschritte je Teilschritt (Messhilfe Paket „Grenzen“, kein Werkzeug des Spiels). Aufruf aus diesem Ordner: node aiprof.mjs <seed> <min> <cq|classic> [easy|normal|hard]
import { performance } from 'node:perf_hooks';
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
import { BALANCE } from '../../../../../js/data/balance.js';

const seed = Number(process.argv[2] ?? 7), min = Number(process.argv[3] ?? 10), mode = process.argv[4] ?? 'cq', diff = process.argv[5] ?? 'normal';
const DT = 1 / BALANCE.tickRate;
const src = AI.prototype.think.toString();
const names = [...new Set([...src.matchAll(/this\.([a-zA-Z]+)\(s\)/g)].map((m) => m[1]))].filter((n) => n !== 'snapshot');
names.push('fortifyHouses', 'army', 'conquestArmy');
const P = { city: [], snapshot: [], think: [], prune: [] };
let cur = null; let issueMs = 0, issueN = 0, nodes0 = 0;
const per = {}; // name -> {ms:[], issue:[], issN:[], nodes:[]}
const add = (k, v) => ((per[k] ??= { ms: [], iss: [], n: [], nodes: [] }), per[k].ms.push(v.ms), per[k].iss.push(v.iss), per[k].n.push(v.n), per[k].nodes.push(v.nodes));
let g;
for (const n of [...names, 'snapshot', 'strategize']) {
  const orig = AI.prototype[n]; if (!orig) continue;
  AI.prototype[n] = function (...a) {
    if (cur) return orig.apply(this, a); // verschachtelt: dem äußeren zurechnen
    cur = n; const i0 = issueMs, c0 = issueN, w0 = g.pathWork || 0; const t0 = performance.now();
    try { return orig.apply(this, a); } finally {
      const ms = performance.now() - t0; cur = null;
      add(n, { ms, iss: issueMs - i0, n: issueN - c0, nodes: (g.pathWork || 0) - w0 });
      if (n === 'snapshot') this._snapAt = t0;
    }
  };
}
const thinks = []; // {team, ms, city, cityRan, issue, nodes, top}
const origThink = AI.prototype.think;
AI.prototype.think = function () {
  const t0 = performance.now(); const i0 = issueMs, w0 = g.pathWork || 0;
  const before = {}; for (const k in per) before[k] = per[k].ms.length;
  origThink.call(this);
  const ms = performance.now() - t0;
  const top = Object.keys(per).map((k) => [k, per[k].ms.length > (before[k] ?? 0) ? per[k].ms.at(-1) : 0]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  thinks.push({ team: this.team, time: g.time, ms, city: this._snapAt - t0, cityRan: this.cityTimer === 0, issue: issueMs - i0, nodes: (g.pathWork || 0) - w0, top });
};
g = mode === 'cq' ? new Game({ seed, conquest: true, players: 4, river: true, research: true, buildRules: true })
                  : new Game({ seed, river: true, research: true, buildRules: true });
const ais = g.teams.map((_, t) => new AI(g, t, diff));
const iss = Game.prototype.issue;
g.issue = function (t, c) { const t0 = performance.now(); try { return iss.call(this, t, c); } finally { issueMs += performance.now() - t0; issueN++; } };
const upd = [];
let aiTot = [];
for (let k = 0; k < Math.round(min * 60 / DT); k++) {
  let t0 = performance.now(); for (const a of ais) a.update(DT); const ta = performance.now() - t0;
  t0 = performance.now(); g.update(DT); upd.push(performance.now() - t0); aiTot.push(ta);
  if (g.winner !== null) break;
}
const st = (a) => { const s = [...a].sort((x, y) => x - y); const m = a.reduce((p, v) => p + v, 0) / (a.length || 1); return { n: a.length, mean: +m.toFixed(3), p50: +(s[Math.floor(s.length * .5)] ?? 0).toFixed(2), p95: +(s[Math.floor(s.length * .95)] ?? 0).toFixed(2), p99: +(s[Math.floor(s.length * .99)] ?? 0).toFixed(2), max: +(s.at(-1) ?? 0).toFixed(2), sum: +a.reduce((p, v) => p + v, 0).toFixed(1) }; };
const out = { seed, min, mode, steps: upd.length, units: g.units.length, game: st(upd), aiStep: st(aiTot), think: st(thinks.map((t) => t.ms)),
  cityPart: st(thinks.map((t) => t.city)), cityPartRan: st(thinks.filter((t) => t.cityRan).map((t) => t.city)), cityPartNot: st(thinks.filter((t) => !t.cityRan).map((t) => t.city)),
  thinkIssue: st(thinks.map((t) => t.issue)), thinkNodes: st(thinks.map((t) => t.nodes)),
  over16: thinks.filter((t) => t.ms > 16.7).length, over10: thinks.filter((t) => t.ms > 10).length,
  bigThinks: thinks.filter((t) => t.ms > 16.7).sort((a, b) => b.ms - a.ms).slice(0, 12).map((t) => ({ team: t.team, time: +t.time.toFixed(1), ms: +t.ms.toFixed(1), city: +t.city.toFixed(1), cityRan: t.cityRan, issue: +t.issue.toFixed(1), nodes: t.nodes, top: t.top.map(([k, v]) => `${k}:${v.toFixed(1)}`).join(' ') })),
  bigTopCount: {}, methods: {} };
for (const t of thinks.filter((t) => t.ms > 16.7)) { const k = t.city > t.top[0][1] ? 'city' : t.top[0][0]; out.bigTopCount[k] = (out.bigTopCount[k] ?? 0) + 1; }
for (const [k, v] of Object.entries(per)) out.methods[k] = { ...st(v.ms), issueSum: +v.iss.reduce((a, b) => a + b, 0).toFixed(1), issueN: v.n.reduce((a, b) => a + b, 0), nodes: v.nodes.reduce((a, b) => a + b, 0) };
console.log(JSON.stringify(out));
