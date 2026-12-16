// Browser-Stresstest ohne Oberfläche: KI vor Simulation, nach dem Vorspulen zusätzlich Blaus Sicht aufdecken.
import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { Game } from '../js/game/game.js';
import { stateSum } from '../js/game/replay.js';
import { createPlayback } from '../js/game/replayplay.js';
import { GAME_VERSION } from '../js/version.js';

const DT = 1 / BALANCE.tickRate;
const LIMIT_MS = 16.7;
const TEAMS = [0, 1, 2, 3];
const TICKS_PER_MINUTE = 60 * BALANCE.tickRate;
const USAGE = 'browser [--seeds 3,7,11] [--from 20] [--to 30] [--stress-min 10] [--verify] [--json]';

function parseArgs(args) {
  const values = { '--seeds': '3,7,11', '--from': '20', '--to': '30', '--stress-min': '10' };
  const flags = new Set();
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === '--json' || key === '--verify') flags.add(key);
    else if (Object.hasOwn(values, key) && args[i + 1] && !args[i + 1].startsWith('--')) values[key] = args[++i];
    else throw new Error(`Unbekannte oder unvollständige Option: ${key}`);
  }
  const seeds = values['--seeds'].split(',').map((s) => s.trim() === '' ? NaN : Number(s));
  if (seeds.some((s) => !Number.isSafeInteger(s))) throw new Error('--seeds erwartet ganze Zahlen, durch Kommas getrennt.');
  const from = Number(values['--from']);
  const to = Number(values['--to']);
  const stressMin = Number(values['--stress-min']);
  const fromTick = Math.floor(from * TICKS_PER_MINUTE);
  const toTick = Math.floor(to * TICKS_PER_MINUTE);
  if (!Number.isSafeInteger(fromTick) || !Number.isSafeInteger(toTick) || from < 0 || fromTick >= toTick) {
    throw new Error('--from und --to müssen ein nichtleeres Spielzeitfenster in Minuten ergeben.');
  }
  if (!Number.isInteger(stressMin) || stressMin < 2 || stressMin > 30) {
    throw new Error('--stress-min erwartet eine ganze Zahl von 2 bis 30 (Standard für ?stress=1: 10).');
  }
  return { seeds, from, to, fromTick, toTick, stressMin, verify: flags.has('--verify') };
}

function stats(samples) {
  if (samples.length === 0) return null;
  samples.sort((a, b) => a - b);
  let sum = 0;
  let overLimit = 0;
  for (const ms of samples) {
    sum += ms;
    if (ms > LIMIT_MS) overLimit++;
  }
  const percentile = (p) => samples[Math.ceil(p * samples.length) - 1];
  return { mean: sum / samples.length, p95: percentile(0.95), p99: percentile(0.99), max: samples.at(-1), overLimit };
}

function measure(seed, { fromTick, toTick, stressMin }) {
  // main.js, startStress: Die Startoptionen des Menüs gelten hier nicht.
  const options = { seed, conquest: true, players: 4, research: true, river: true, buildRules: false, weather: 'off', debug: false };
  const game = new Game(options);
  const ais = TEAMS.map((team) => new AI(game, team, 'normal'));
  const checkpoints = [];
  const checkpoint = () => {
    if (checkpoints.at(-1)?.tick !== game.steps) checkpoints.push({ tick: game.steps, stateSum: stateSum(game) });
  };
  checkpoint();

  const ai = ais.map(() => []);
  const simulation = [];
  const total = [];
  const aiMs = new Float64Array(ais.length);
  let firstLiveTick = null;

  while (game.steps < toTick && game.winner === null) {
    const live = game.time >= stressMin * 60;
    if (live && firstLiveTick === null) {
      firstLiveTick = game.steps + 1;
      checkpoint();
    }

    if (game.steps < fromTick) {
      for (const a of ais) a.update(DT);
      game.update(DT);
      if (live) game.fog[0].revealAll();
    } else {
      const start = performance.now();
      let previous = start;
      for (let i = 0; i < ais.length; i++) {
        ais[i].update(DT);
        const now = performance.now();
        aiMs[i] = now - previous;
        previous = now;
      }
      game.update(DT);
      const afterSimulation = performance.now();
      if (live) game.fog[0].revealAll();
      const end = live ? performance.now() : afterSimulation;
      simulation.push(afterSimulation - previous);
      total.push(end - start);
      for (let i = 0; i < ai.length; i++) ai[i].push(aiMs[i]);
    }

    // Im Browser leert frame() die Meldungen nach dem Vorspulen. Kein Teil der Tickzeit.
    if (live) game.drainEvents();
    if (game.steps === fromTick) checkpoint();
  }
  checkpoint();

  return {
    seed, options, firstLiveTick, endTick: game.steps, winner: game.winner,
    measuredTicks: total.length, complete: game.steps === toTick, checkpoints,
    simulation: stats(simulation),
    ai: ais.map((a, i) => ({ team: a.team, stats: stats(ai[i]) })),
    total: stats(total),
  };
}

// Separater Lauf über die produktive Replay-Schleife. Darin stehen Reihenfolge und Teamaufrufe
// unabhängig vom Messwerkzeug. Blaus Sicht muss außen erst beim Übergang aufgedeckt werden.
function verify(result, stressMin) {
  const replay = createPlayback({
    dt: DT,
    start: {
      step: 0,
      opts: { seed: result.seed, conquest: true, players: 4, research: true, river: true, debug: false },
      ais: [0, 1, 2, 3].map((team) => ({ team, difficulty: 'normal' })),
    },
    human: [],
    cmds: [],
    sums: result.checkpoints.slice(1).map(({ tick, stateSum: sum }) => [tick, sum]),
    end: { step: result.endTick, time: result.endTick * DT, sum: result.checkpoints.at(-1).stateSum },
  });
  const expectedStart = result.checkpoints[0].stateSum;
  if (stateSum(replay.game) !== expectedStart) throw new Error(`Seed ${result.seed}: Startzustand weicht vom Replay ab.`);

  let firstLiveTick = null;
  while (!replay.done) {
    const live = replay.game.time >= stressMin * 60;
    replay.step();
    if (live) {
      firstLiveTick ??= replay.game.steps;
      replay.game.fog[0].revealAll();
    }
  }
  if (!replay.endSum || replay.mismatch !== null || result.firstLiveTick !== firstLiveTick) {
    throw new Error(`Seed ${result.seed}: Abweichung im Referenzlauf (Replay-Prüfsumme bei ${replay.mismatch} s, Live-Start ${firstLiveTick}).`);
  }
  return { reference: 'createPlayback', passed: true };
}

export function browserReport(args) {
  const opts = parseArgs(args);
  const { seeds, from, to, fromTick, toTick, stressMin } = opts;
  const runs = seeds.map((seed) => measure(seed, opts));
  if (opts.verify) for (const run of runs) run.verification = verify(run, stressMin);
  return {
    schemaVersion: 1, mode: 'browser', scenario: 'stress', gameVersion: GAME_VERSION,
    runtime: { node: process.version, v8: process.versions.v8, platform: process.platform, arch: process.arch, cpu: cpus()[0]?.model },
    tickSeconds: DT, limitMs: LIMIT_MS, stressMin, difficulty: 'normal',
    window: { fromMinute: from, toMinute: to, fromTickExclusive: fromTick, toTickInclusive: toTick },
    runs,
  };
}

export function browserBenchmark(args) {
  try {
    const report = browserReport(args);
    const { runs, stressMin, window: { fromMinute: from, toMinute: to } } = report;
    if (args.includes('--json')) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }
    console.log(`Browser-Stresstest, Minute ${from} bis ${to}, Vorspulen bis Minute ${stressMin}, ms je Tick`);
    for (const run of runs) {
      console.log(`Seed ${run.seed}, ${run.measuredTicks} gemessene Ticks bis Schritt ${run.endTick}${run.complete ? '' : ' (Partie vor Fensterende beendet)'}`);
      const row = (label, s) => ({
        Abschnitt: label, Mittel: s?.mean.toFixed(3), p95: s?.p95.toFixed(3), p99: s?.p99.toFixed(3), Maximum: s?.max.toFixed(3), 'Über 16,7 ms': s?.overLimit,
      });
      console.table([
        row('Simulation', run.simulation),
        ...run.ai.map(({ team, stats: s }) => row(`KI Team ${team}`, s)),
        row('Gesamt', run.total),
      ]);
      console.log(run.checkpoints.map((c) => `Schritt ${c.tick} ${c.stateSum}`).join(', '));
      if (run.verification) console.log('Replay-Referenzlauf stimmt überein.');
    }
  } catch (error) {
    console.error(error.message);
    console.error(`Aufruf: node tools/f6-simbench.mjs ${USAGE}`);
    process.exitCode = 1;
  }
}
