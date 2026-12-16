// Phase 1: Simulationssonde – was erscheint in Spielminute 0–25 erstmals? (keine Spielcode-Änderung)
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
import { BALANCE } from '../../../../../js/data/balance.js';
import { BUILDINGS } from '../../../../../js/data/buildings.js';
import { UNITS } from '../../../../../js/data/units.js';

const seeds = process.argv.slice(2).map(Number);
if (!seeds.length) seeds.push(7, 3, 11);
const dt = 1 / BALANCE.tickRate;

for (const seed of seeds) {
  const game = new Game({ conquest: true, players: 4, seed, research: true, river: true, debug: true });
  const ai = [0, 1, 2, 3].map((t) => new AI(game, t, 'normal'));
  const seenB = new Set(), seenU = new Set(), seenEff = new Set(), seenCity = new Set();
  const events = [];
  let minute = 0;
  while (game.time < 25 * 60 && game.winner === null) {
    for (const a of ai) a.update(dt);
    game.update(dt);
    for (const b of game.buildings) {
      const k = `B:${b.team}:${b.type}`;
      if (!seenB.has(k)) { seenB.add(k); events.push([game.time, k, `built=${b.built} main=${b.main}`]); }
    }
    for (const u of game.units) {
      const k = `U:${u.team}:${u.type}`;
      if (!seenU.has(k)) { seenU.add(k); events.push([game.time, k]); }
    }
    for (const e of game.effects) {
      const k = `E:${e.type ?? e.kind}`;
      if (!seenEff.has(k)) { seenEff.add(k); events.push([game.time, k]); }
    }
    // Stadtzellen: Art+Stufe je Team
    for (let t = 0; t < game.teams.length; t++) {
      const c = game.city?.[t];
      if (!c) continue;
      for (let i = 0; i < c.kind.length; i++) {
        if (!c.level[i]) continue;
        const k = `C:${t}:${c.kind[i]}:${c.level[i]}${c.part?.[i] ? 'p' + c.part[i] : ''}${c.mega?.[i] ? 'm' : ''}`;
        if (!seenCity.has(k)) { seenCity.add(k); events.push([game.time, k]); }
      }
    }
  }
  const win = events.filter(([t]) => t >= 18 * 60 && t <= 23 * 60);
  console.log(`\n=== Seed ${seed} bis min ${(game.time / 60).toFixed(2)} ===`);
  for (const [t, k, x] of win) console.log(`${(t / 60).toFixed(3)}  ${k} ${x ?? ''}`);
}
