// Messwerkzeug Simulationszeit (Plan frontline6immersion, Paket BAS, Worker-Gate): wie viele Millisekunden kostet ein
// Simulationsschritt (game.update plus alle KIs) bei wachsender Einheitenzahl? Nur Node, kein Bild.
//   natur  Eroberung, 4 KIs, Fluss, Forschung, Baugebiet; historisch mit Spiel vor KI, je Zeitfenster Mittel und p95
// Einheiten zählt Feld plus Passagiere in Fahrzeugen und Hubschraubern.
//   last   wie natur, aber am Start je Team zusätzliche Einheiten neben dem Startplatz (Stufen --levels), je Stufe ein Lauf
//   browser  wie der Browser-Stresstest, KI vor Spiel, getrennte Tickzeiten und Replay-Abgleich (siehe f6-takt.mjs)
// Zeiten sind vergangene Zeit auf diesem Rechner; Geräte sind langsamer (Faktor in der Baseline-Datei). Gleicher Seed = gleiche Partie.
//
// Aufruf (im Repo-Wurzelordner):
//   node tools/f6-simbench.mjs browser [--seeds 3,7,11] [--from 20] [--to 30] [--stress-min 10] [--verify] [--json]
//   node tools/f6-simbench.mjs natur [--seeds 3,7,11] [--min 20] [--window 60]
//   node tools/f6-simbench.mjs last  [--seeds 3,7,11] [--levels 0,60,120,200,300] [--sec 40]
import { performance } from 'node:perf_hooks';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { nearestPassable } from '../js/game/movement.js';

const DT = 1 / BALANCE.tickRate;
const MIX = ['rifleman', 'rifleman', 'rifleman', 'at', 'tank', 'ifv', 'truck', 'mortarteam', 'rifleman', 'gunship'];

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const list = (s) => String(s).split(',').map(Number);

function makeGame(seed) {
  const g = new Game({ seed, conquest: true, players: 4, river: true, research: true, buildRules: true });
  const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
  return { g, ais };
}

/** Je Team n Einheiten in einem Raster neben dem Mittelpunkt der Startarmee, zur Kartenmitte hin versetzt. */
function addUnits(g, n) {
  const mid = { x: g.map.width / 2, y: g.map.height / 2 };
  for (let t = 0; t < g.teams.length; t++) {
    const own = g.units.filter((u) => u.team === t);
    const cx = own.reduce((s, u) => s + u.x, 0) / own.length;
    const cy = own.reduce((s, u) => s + u.y, 0) / own.length;
    const len = Math.hypot(mid.x - cx, mid.y - cy) || 1;
    const ox = cx + ((mid.x - cx) / len) * 600;
    const oy = cy + ((mid.y - cy) / len) * 600;
    const side = Math.ceil(Math.sqrt(n));
    for (let i = 0; i < n; i++) {
      const x = ox + ((i % side) - side / 2) * 36;
      const y = oy + (Math.floor(i / side) - side / 2) * 36;
      const p = nearestPassable(g.grid, x, y, t) || { x, y };
      g.spawnUnit(MIX[i % MIX.length], t, p.x, p.y);
    }
  }
}

function step(g, ais) {
  const t0 = performance.now();
  g.update(DT);
  for (const ai of ais) ai.update(DT);
  return performance.now() - t0;
}

const stats = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const mean = a.reduce((p, v) => p + v, 0) / a.length;
  return { mean, p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] };
};
/** Einheiten auf dem Feld plus Passagiere (Eingestiegene fallen aus game.units, wie slotsUsed in game.js). */
const count = (g) => g.units.reduce((n, u) => n + 1 + (u.passengers?.length || 0), 0);
const f = (v) => v.toFixed(2).padStart(6);

function natur(seeds, min, win) {
  console.log(`natur: Eroberung 4 KIs, ${min} Spielminuten, Fenster ${win} s, ms je Schritt (dt ${DT} s)`);
  console.log('Seed  Minute  Einheiten  Mittel    p95    max');
  for (const seed of seeds) {
    const { g, ais } = makeGame(seed);
    const per = Math.round(win / DT);
    let buf = [];
    for (let k = 1; k <= Math.round((min * 60) / DT); k++) {
      buf.push(step(g, ais));
      if (k % per === 0) {
        const s = stats(buf);
        console.log(`${String(seed).padStart(4)}  ${(k * DT / 60).toFixed(1).padStart(6)}  ${String(count(g)).padStart(9)}  ${f(s.mean)} ${f(s.p95)} ${f(s.max)}`);
        buf = [];
      }
      if (g.over) break;
    }
  }
}

function last(seeds, levels, sec) {
  console.log(`last: Eroberung 4 KIs, je Team zusätzliche Einheiten, 5 s Anlauf, dann ${sec} s gemessen, ms je Schritt`);
  console.log('Seed  Zusatz/Team  Einheiten(Start→Ende)  Mittel    p95    max');
  for (const seed of seeds) {
    for (const n of levels) {
      const { g, ais } = makeGame(seed);
      addUnits(g, n);
      const start = count(g);
      for (let k = 0; k < Math.round(5 / DT); k++) step(g, ais);
      const buf = [];
      for (let k = 0; k < Math.round(sec / DT); k++) buf.push(step(g, ais));
      const s = stats(buf);
      console.log(`${String(seed).padStart(4)}  ${String(n).padStart(11)}  ${`${start}→${count(g)}`.padStart(21)}  ${f(s.mean)} ${f(s.p95)} ${f(s.max)}`);
    }
  }
}

const mode = process.argv[2];
const seeds = list(arg('seeds', '3,7,11'));
if (mode === 'natur') natur(seeds, Number(arg('min', 20)), Number(arg('window', 60)));
else if (mode === 'browser') {
  const { browserBenchmark } = await import('./f6-takt.mjs');
  browserBenchmark(process.argv.slice(3));
} else if (mode === 'last') last(seeds, list(arg('levels', '0,60,120,200,300')), Number(arg('sec', 40)));
else {
  console.error('Aufruf: node tools/f6-simbench.mjs natur|last|browser [Optionen], siehe Kopf der Datei');
  process.exit(1);
}
