// Messskript Simulation (Paket „Schnellere Simulation“): KI gegen KI mit allen Startmenü-Schaltern,
// misst Zeit je Spielminute und gibt nach jeder Partie eine Prüfsumme des Endstands aus (wie stateDigest in
// test/golden.test.js). Aufruf: node tools/speed.mjs [Minuten=8] [Seed,Seed,...=3,7]
// Ohne Änderung der Partie muss die Prüfsumme vor und nach jeder Optimierung gleich sein.
import { createHash } from 'node:crypto';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';

const MIN = Number(process.argv[2] ?? 8);
const SEEDS = (process.argv[3] ?? '3,7').split(',').map(Number);
const DT = 0.05;
const FULL = { weather: 'random', research: true, river: true };
const RES = ['money', 'bm', 'mun', 'fuel'];

function digest(value) {
  const h = createHash('sha1');
  const seen = new WeakSet();
  const feed = (v) => {
    if (v === null || v === undefined) return h.update(`${v};`);
    const t = typeof v;
    if (t === 'number' || t === 'boolean' || t === 'bigint') return h.update(`${Object.is(v, -0) ? '-0' : String(v)};`);
    if (t === 'string') return h.update(`s${v.length}:${v};`);
    if (t === 'function' || t === 'symbol') return;
    if (seen.has(v)) return h.update('@;');
    seen.add(v);
    if (ArrayBuffer.isView(v)) {
      h.update(`${v.constructor.name}${v.length}:`);
      return h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    }
    if (Array.isArray(v)) {
      h.update(`[${v.length}`);
      v.forEach(feed);
      return h.update(']');
    }
    if (v instanceof Map) return feed([...v.entries()]);
    if (v instanceof Set) return feed([...v]);
    h.update('{');
    for (const k of Object.keys(v).sort()) {
      h.update(`${k}=`);
      feed(v[k]);
    }
    return h.update('}');
  };
  feed(value);
  return h.digest('hex').slice(0, 12);
}

function stateDigest(game, ais) {
  const units = game.units.map((u) => [u.id, u.type, u.team, u.x, u.y, u.hp, u.alive, u.fuel, u.ammo, u.order?.type, u.cargo, u.house, u.crate]);
  const blds = game.buildings.map((b) => [b.id, b.type, b.team, b.x, b.y, b.hp, b.alive, b.built, b.store ?? null]);
  const teams = game.teams.map((t) => [RES.map((r) => t.res[r]), t.points, t.pointProgress]);
  const city = (game.city ?? []).map((c) => [c.kind, c.level, c.part, c.timer, c.flee, c.claim, c.popF, c.drafted, c.metal, c.kero]);
  return digest({
    time: game.time, nextId: game.nextId, rng: game.rng.getState(), ai: ais.map((a) => a.rng.getState()),
    winner: game.winner, zone: [game.zone.owner, game.zone.contested, game.zone.counts],
    units, blds, teams, city,
  });
}

for (const seed of SEEDS) {
  const game = new Game({ seed, ...FULL });
  const ais = [new AI(game, 0, 'normal'), new AI(game, 1, 'normal')];
  const steps = Math.round((MIN * 60) / DT);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < steps; i++) {
    ais[0].update(DT);
    ais[1].update(DT);
    game.update(DT);
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  console.log(`seed ${seed}: ${(ms / MIN).toFixed(0)} ms je Spielminute (gesamt ${ms.toFixed(0)} ms, ${MIN} min), Prüfsumme ${stateDigest(game, ais)}`);
}
