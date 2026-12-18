// Paket „Vergleich“: ganze Tickzeit (KI + Simulation) getrennt nach Ticks mit und ohne KI-Denkschritt.
// Das Planziel „p95 der Ticks mit KI < 16,7 ms“ lässt sich aus f6-simbench (alle Ticks) und ki-profil (nur ai.update)
// nicht direkt ablesen. Diese Sonde nutzt dieselben Spieloptionen und dieselbe Reihenfolge wie die Werkzeuge:
//   browser  wie tools/f6-takt.mjs (buildRules aus, KI vor Spiel, ab Minute 10 Blaus Sicht aufdecken)
//   natur    wie tools/ki-profil.mjs --mode natur (Baugebietsregeln an, Spiel vor KI)
// Ein Tick „mit KI“ hat mindestens einen Denkschritt (ai.timer fällt zurück), „mit Stadt-KI“ zusätzlich aiCity.
// Läuft im Wurzelordner des zu messenden Stands; nur Lesen, keine Änderung am Spiel.
//   node <pfad>/tick-ki.mjs natur --seeds 3,7,11 --from 20 --to 30 > ergebnis.json
import { performance } from 'node:perf_hooks';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = pathToFileURL(resolve(process.cwd()) + '/').href;
const { Game } = await import(new URL('js/game/game.js', root));
const { AI } = await import(new URL('js/ai/ai.js', root));
const { BALANCE } = await import(new URL('js/data/balance.js', root));
const { stateSum } = await import(new URL('js/game/replay.js', root));

const mode = process.argv[2] ?? 'natur';
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const seeds = String(arg('seeds', '3,7,11')).split(',').map(Number);
const from = Number(arg('from', 20));
const to = Number(arg('to', 30));
const DT = 1 / BALANCE.tickRate;
const LIMIT = 16.7;
const fromTick = Math.floor(from * 60 * BALANCE.tickRate);
const toTick = Math.floor(to * 60 * BALANCE.tickRate);

function stats(a) {
  if (!a.length) return null;
  const s = Float64Array.from(a).sort();
  let sum = 0;
  let over = 0;
  for (const v of s) {
    sum += v;
    if (v > LIMIT) over++;
  }
  const p = (q) => s[Math.ceil(q * s.length) - 1];
  return { n: s.length, mean: sum / s.length, p50: p(0.5), p95: p(0.95), p99: p(0.99), max: s[s.length - 1], over16_7: over };
}

function run(seed) {
  const browser = mode === 'browser';
  const opts = browser
    ? { seed, conquest: true, players: 4, research: true, river: true, buildRules: false, weather: 'off', debug: false }
    : { seed, conquest: true, players: 4, research: true, river: true, buildRules: true };
  const g = new Game(opts);
  const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
  const all = [];
  const withAi = [];
  const withCity = [];
  const without = [];
  const cityAi = []; // ai.update eines Teams in Ticks, in denen sein aiCity lief (wie aiCityThinkOuter in ki-profil)
  const sums = {};
  while (g.steps < toTick && g.winner === null) {
    const live = browser && g.time >= 10 * 60;
    const measured = g.steps >= fromTick;
    if (g.steps === fromTick) sums[g.steps] = stateSum(g);
    let think = false;
    let city = false;
    const runAis = () => {
      for (const a of ais) {
        const pt = a.timer;
        const pc = a.cityTimer;
        const a0 = performance.now();
        a.update(DT);
        const ams = performance.now() - a0;
        if (a.timer < pt) think = true;
        if (a.cityTimer < pc) {
          city = true;
          if (measured) cityAi.push(ams);
        }
      }
    };
    const t0 = performance.now();
    if (browser) {
      runAis();
      g.update(DT);
      if (live) g.fog[0].revealAll();
    } else {
      g.update(DT);
      runAis();
    }
    const ms = performance.now() - t0;
    if (live) g.drainEvents?.();
    if (measured) {
      all.push(ms);
      if (think) withAi.push(ms);
      else without.push(ms);
      if (city) withCity.push(ms);
    }
  }
  sums[g.steps] = stateSum(g);
  return { seed, endTick: g.steps, winner: g.winner, sums, all: stats(all), withAi: stats(withAi), withCity: stats(withCity), withoutAi: stats(without), cityAi: stats(cityAi) };
}

const runs = seeds.map(run);
console.log(JSON.stringify({ mode, from, to, node: process.version, runs }, null, 2));
