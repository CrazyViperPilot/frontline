// Messwerkzeug für das Paket SICHT: zerlegt game.update je Tick in Stadt-Teil, fog.update je Team und übriges Update.
// Nutzt die Einrichtung des Modus browser aus tools/f6-takt.mjs (keine eigene Partie) und hängt die Messhüllen nur im
// eigenen Prozess um die geladenen Module; Dateien unter js/ bleiben unverändert.
//
// Aufruf (im Repo-Wurzelordner):
//   node tools/sicht-prof.mjs --seed 3 --from 20 --to 30 > sicht-3.csv
//   node tools/sicht-prof.mjs --seed 3 --from 20 --to 30 --json > sicht-3.json
// Optionen: --seed (auch --seeds mit Komma), --from/--to in Spielminuten, --stress-min (Standard 10), --json,
// --no-reveal (Kontrolllauf: revealAll in der Messhülle überspringen, ohne Datei unter js/ zu ändern).
import { performance } from 'node:perf_hooks';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const TICKS_PER_MINUTE = 60 * 20; // BALANCE.tickRate = 20 Hz, wie in tools/f6-takt.mjs

let hooksRegistered = false;
let gameTransformed = false;

/**
 * Lädt js/game/game.js im eigenen Prozess mit einer bedingten Messhülle um den Aufruf `updateCity(this, dt)`.
 * Ohne gesetzte Hülle (`globalThis.__sichtHuelle`) läuft der Originalaufruf unverändert. Vor dem ersten Import
 * von js/game/game.js aufrufen.
 */
export function registerSichtHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (!/\/js\/game\/game\.js(?:\?.*)?$/.test(url) || result.format !== 'module') return result;
      const src = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString('utf8');
      const marker = '    updateCity(this, dt);';
      if (!src.includes(marker)) throw new Error('sicht-prof: Aufruf updateCity(this, dt) in js/game/game.js nicht gefunden.');
      const ersatz = "    if (globalThis.__sichtHuelle) globalThis.__sichtHuelle.run('city', () => updateCity(this, dt)); else updateCity(this, dt);";
      gameTransformed = true;
      return { ...result, source: src.replace(marker, ersatz) };
    },
  });
}

/**
 * Setzt die Messhüllen (Game.update, Fog.update, Fog.revealAll, Stadthülle) und sammelt je Tick eine Zeile.
 * Liefert { rows, uninstall }. `fromTick`/`toTick` filtern wie der Browser-Modus (fromTick < tick <= toTick).
 */
export async function installSichtHuelle({ fromTick = -1, toTick = Infinity, noReveal = false } = {}) {
  const { Game } = await import('../js/game/game.js');
  const { Fog } = await import('../js/game/fog.js');
  const { AI } = await import('../js/ai/ai.js');
  if (!gameTransformed) throw new Error('sicht-prof: registerSichtHooks() muss vor dem Laden von js/game/game.js laufen.');
  const proto = Game.prototype;
  const fogProto = Fog.prototype;
  const aiProto = AI.prototype;
  const origUpdate = proto.update;
  const origFogUpdate = fogProto.update;
  const origRevealAll = fogProto.revealAll;
  const origAiUpdate = aiProto.update;
  const origAiThink = aiProto.think;

  const rows = [];
  let cur = null;
  let curGame = null;
  let lastGame = null;
  let lastRow = null;
  // KI-Zeiten und Denkschritte fallen vor game.update an und werden je Partie gesammelt, bis der Tick sie übernimmt.
  const pendingAi = new Map();
  const pendingOf = (game) => {
    let p = pendingAi.get(game);
    if (!p) {
      p = { ms: [], thinks: [] };
      pendingAi.set(game, p);
    }
    return p;
  };

  const fogsOf = (game) => game.fog ?? [];

  proto.update = function (dt) {
    const game = this;
    const tick = game.steps + 1;
    const start = performance.now();
    const pending = pendingAi.get(game);
    pendingAi.delete(game);
    const row = {
      seed: game.seed,
      tick,
      time: game.time + dt,
      totalMs: 0,
      cityMs: 0,
      fogMs: game.teams.map(() => 0),
      fogTotalMs: 0,
      restMs: 0,
      revealMs: 0,
      aiMs: game.teams.map((_, i) => pending?.ms[i] ?? 0),
      aiThink: game.teams.map((_, i) => pending?.thinks[i] ?? 0),
      units: game.teams.map(() => 0),
      buildings: game.teams.map(() => 0),
    };
    const prev = cur;
    const prevGame = curGame;
    cur = row;
    curGame = game;
    let result;
    try {
      result = origUpdate.call(this, dt);
    } finally {
      const end = performance.now();
      row.totalMs = end - start;
      row.restMs = row.totalMs - row.cityMs - row.fogTotalMs;
      for (const u of game.units) if (u.alive && u.team < row.units.length) row.units[u.team]++;
      for (const b of game.buildings) if (b.alive && b.team < row.buildings.length) row.buildings[b.team]++;
      cur = prev;
      curGame = prevGame;
      lastGame = game;
      lastRow = row;
      if (tick > fromTick && tick <= toTick) rows.push(row);
    }
    return result;
  };

  fogProto.update = function (game, team) {
    const start = performance.now();
    try {
      return origFogUpdate.call(this, game, team);
    } finally {
      const d = performance.now() - start;
      if (cur && curGame === game) {
        cur.fogMs[team] = (cur.fogMs[team] ?? 0) + d;
        cur.fogTotalMs += d;
      }
    }
  };

  fogProto.revealAll = function () {
    if (noReveal) return undefined;
    const start = performance.now();
    try {
      return origRevealAll.call(this);
    } finally {
      const d = performance.now() - start;
      if (lastRow && lastGame && fogsOf(lastGame).includes(this) && lastRow.tick === lastGame.steps) {
        lastRow.revealMs += d;
      }
    }
  };

  aiProto.update = function (dt) {
    const game = this.game;
    const team = this.team;
    const start = performance.now();
    try {
      return origAiUpdate.call(this, dt);
    } finally {
      const d = performance.now() - start;
      if (cur && curGame === game) cur.aiMs[team] = (cur.aiMs[team] ?? 0) + d;
      else pendingOf(game).ms[team] = (pendingOf(game).ms[team] ?? 0) + d;
    }
  };

  aiProto.think = function () {
    const game = this.game;
    const team = this.team;
    if (cur && curGame === game) cur.aiThink[team] = (cur.aiThink[team] ?? 0) + 1;
    else pendingOf(game).thinks[team] = (pendingOf(game).thinks[team] ?? 0) + 1;
    return origAiThink.call(this);
  };

  const huelle = {
    run(label, fn) {
      if (!cur) return fn();
      const start = performance.now();
      try {
        return fn();
      } finally {
        const d = performance.now() - start;
        if (label === 'city') cur.cityMs += d;
      }
    },
  };
  globalThis.__sichtHuelle = huelle;

  const uninstall = () => {
    proto.update = origUpdate;
    fogProto.update = origFogUpdate;
    fogProto.revealAll = origRevealAll;
    aiProto.update = origAiUpdate;
    aiProto.think = origAiThink;
    if (globalThis.__sichtHuelle === huelle) delete globalThis.__sichtHuelle;
  };
  return { rows, uninstall };
}

function parseArgs(args) {
  const values = { '--seed': '3', '--from': '20', '--to': '30', '--stress-min': '10' };
  let json = false;
  let noReveal = false;
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === '--json') json = true;
    else if (key === '--no-reveal') noReveal = true;
    else if (key === '--seeds' && args[i + 1] && !args[i + 1].startsWith('--')) {
      values['--seed'] = args[++i];
    } else if (Object.hasOwn(values, key) && args[i + 1] && !args[i + 1].startsWith('--')) values[key] = args[++i];
    else throw new Error(`Unbekannte oder unvollständige Option: ${key}`);
  }
  const seeds = values['--seed'].split(',').map((s) => s.trim() === '' ? NaN : Number(s));
  if (seeds.some((s) => !Number.isSafeInteger(s))) throw new Error('--seed erwartet ganze Zahlen, durch Kommas getrennt.');
  const from = Number(values['--from']);
  const to = Number(values['--to']);
  const stressMin = Number(values['--stress-min']);
  const fromTick = Math.floor(from * TICKS_PER_MINUTE);
  const toTick = Math.floor(to * TICKS_PER_MINUTE);
  if (!Number.isSafeInteger(fromTick) || !Number.isSafeInteger(toTick) || from < 0 || fromTick >= toTick) {
    throw new Error('--from und --to müssen ein nichtleeres Spielzeitfenster in Minuten ergeben.');
  }
  if (!Number.isInteger(stressMin) || stressMin < 2 || stressMin > 30) {
    throw new Error('--stress-min erwartet eine ganze Zahl von 2 bis 30.');
  }
  return { seeds, from, to, fromTick, toTick, stressMin, json, noReveal };
}

function toCsv(rows) {
  const teams = rows.reduce((n, r) => Math.max(n, r.units.length), 0);
  const head = ['seed', 'tick', 'time', 'total_ms', 'city_ms', 'fog_total_ms'];
  for (let t = 0; t < teams; t++) head.push(`fog${t}_ms`);
  head.push('rest_ms', 'reveal_ms');
  for (let t = 0; t < teams; t++) head.push(`ai${t}_ms`);
  for (let t = 0; t < teams; t++) head.push(`think${t}`);
  for (let t = 0; t < teams; t++) head.push(`units${t}`);
  for (let t = 0; t < teams; t++) head.push(`buildings${t}`);
  const lines = [head.join(',')];
  const f = (v) => Number(v).toFixed(4);
  for (const r of rows) {
    const cells = [r.seed, r.tick, r.time.toFixed(3), f(r.totalMs), f(r.cityMs), f(r.fogTotalMs)];
    for (let t = 0; t < teams; t++) cells.push(f(r.fogMs[t] ?? 0));
    cells.push(f(r.restMs), f(r.revealMs));
    for (let t = 0; t < teams; t++) cells.push(f(r.aiMs[t] ?? 0));
    for (let t = 0; t < teams; t++) cells.push(r.aiThink[t] ?? 0);
    for (let t = 0; t < teams; t++) cells.push(r.units[t] ?? 0);
    for (let t = 0; t < teams; t++) cells.push(r.buildings[t] ?? 0);
    lines.push(cells.join(','));
  }
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  registerSichtHooks();
  const huelle = await installSichtHuelle({ fromTick: opts.fromTick, toTick: opts.toTick, noReveal: opts.noReveal });
  // Dieselbe Einrichtung wie der Modus browser in tools/f6-takt.mjs (Eroberung, 4 KIs, KI vor Simulation, Vorspulen).
  const { browserReport } = await import('./f6-takt.mjs');
  const args = [
    '--seeds', opts.seeds.join(','),
    '--from', String(opts.from),
    '--to', String(opts.to),
    '--stress-min', String(opts.stressMin),
  ];
  let report;
  try {
    report = browserReport(args);
  } finally {
    huelle.uninstall();
  }
  if (opts.json) {
    console.log(JSON.stringify({
      schemaVersion: 1,
      mode: 'sicht-prof',
      seeds: opts.seeds,
      window: { fromMinute: opts.from, toMinute: opts.to, fromTickExclusive: opts.fromTick, toTickInclusive: opts.toTick },
      stressMin: opts.stressMin,
      noReveal: opts.noReveal,
      runtime: report.runtime,
      rows: huelle.rows,
    }, null, 2));
  } else {
    console.log(toCsv(huelle.rows));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    console.error('Aufruf: node tools/sicht-prof.mjs [--seed 3] [--from 20] [--to 30] [--stress-min 10] [--no-reveal] [--json]');
    process.exitCode = 1;
  });
}
