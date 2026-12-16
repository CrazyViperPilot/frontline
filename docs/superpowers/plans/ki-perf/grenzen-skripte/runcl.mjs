// Messhilfe Paket „Grenzen“: Partie ohne Ausgabe für node --cpu-prof. Aufruf: node --cpu-prof --cpu-prof-interval 200 --cpu-prof-dir=prof runcl.mjs <seed> <min> [cq]
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
const seed = Number(process.argv[2] ?? 7), min = Number(process.argv[3] ?? 10), cq = process.argv[4] === 'cq';
const g = cq ? new Game({ seed, conquest: true, players: 4, river: true, research: true, buildRules: true, weather: 'on' }) : new Game({ seed, river: true, research: true, buildRules: true, weather: 'on' });
const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
for (let k = 0; k < min * 60 * 20; k++) { for (const a of ais) a.update(0.05); g.update(0.05); if (g.winner !== null) break; }
