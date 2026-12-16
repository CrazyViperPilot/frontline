// Messhilfe Paket „Grenzen“: Wie oft baut der Straßentransport neu (transport.js build) – im Stadtteil der KI (aiRaid/aiDefend/aiCity),
// in den Fachmethoden der KI und in game.update? Zählung ist deterministisch (keine Zeiten). Aufruf aus dem Repo-Wurzelordner:
//   node --import ./docs/superpowers/plans/ki-perf/grenzen-skripte/trcount-hook.mjs docs/superpowers/plans/ki-perf/grenzen-skripte/trcount.mjs <seed> <min> <cq|classic>
import { Game } from '../../../../../js/game/game.js';
import { AI } from '../../../../../js/ai/ai.js';
const seed = Number(process.argv[2] ?? 7), min = Number(process.argv[3] ?? 10), cq = (process.argv[4] ?? 'cq') === 'cq';
const n = () => globalThis.__trBuild || 0;
let inCity = 0, inArmy = 0, inGame = 0, cityTicks = 0, cityTicksWithBuild = 0, maxPerCityTick = 0, verEdits = 0;
const snap = AI.prototype.snapshot;
let mark = null;
AI.prototype.snapshot = function () { if (mark) { const d = n() - mark.b; inCity += d; if (this.cityTimer === 0) { cityTicks++; if (d) cityTicksWithBuild++; maxPerCityTick = Math.max(maxPerCityTick, d); verEdits += this.game.city[this.team].ver - mark.v; } mark.b = n(); mark.after = true; } return snap.call(this); };
const think = AI.prototype.think;
AI.prototype.think = function () { mark = { b: n(), v: this.game.city[this.team].ver }; think.call(this); inArmy += n() - mark.b; mark = null; };
const g = cq ? new Game({ seed, conquest: true, players: 4, river: true, research: true, buildRules: true }) : new Game({ seed, river: true, research: true, buildRules: true });
const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
for (let k = 0; k < min * 1200; k++) { for (const a of ais) a.update(0.05); const b = n(); g.update(0.05); inGame += n() - b; if (g.winner !== null) break; }
console.log(JSON.stringify({ seed, min, mode: cq ? 'cq' : 'classic', total: n(), inCity, inArmy, inGame, cityTicks, cityTicksWithBuild, maxPerCityTick, avgPerCityTick: +(inCity / Math.max(1, cityTicks)).toFixed(2), cityVerEdits: verEdits }));
