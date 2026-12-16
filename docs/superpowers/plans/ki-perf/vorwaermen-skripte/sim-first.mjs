// Phase 1: wann erscheint welcher Einheiten-/Gebäudetyp global erstmals? (bis 22 Spielminuten)
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
import { BALANCE } from '../../../../../js/data/balance.js';
const seed = Number(process.argv[2]);
const maxMin = Number(process.argv[3] ?? 22);
const dt = 1 / BALANCE.tickRate;
const game = new Game({ conquest: true, players: 4, seed, research: true, river: true, debug: true });
const ai = [0, 1, 2, 3].map((t) => new AI(game, t, 'normal'));
const seen = new Map();
while (game.time < maxMin * 60 && game.winner === null) {
  for (const a of ai) a.update(dt);
  game.update(dt);
  for (const u of game.units) if (!seen.has('U:' + u.type)) seen.set('U:' + u.type, game.time);
  for (const b of game.buildings) if (!seen.has('B:' + b.type)) seen.set('B:' + b.type, game.time);
  for (const e of game.effects) { const k = 'E:' + (e.type ?? e.kind); if (!seen.has(k)) seen.set(k, game.time); }
}
console.log(`Seed ${seed}, bis ${(game.time / 60).toFixed(2)} min`);
for (const [k, t] of [...seen].sort((a, b) => a[1] - b[1])) console.log(`${(t / 60).toFixed(3)}  ${k}`);
