// Hilfsskript: stateSum der Stresspartie ohne revealAll an festen Marken (Kontrolle zu Sicht.md).
// Aufruf: node docs/superpowers/plans/ki-perf/sicht-skripte/kontrolle-state.mjs --seed 3 --to 30
const arg = (name, def) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
};
const seed = Number(arg('--seed', '3'));
const toMin = Number(arg('--to', '30'));
const { Game } = await import('../../../../../js/game/game.js');
const { AI } = await import('../../../../../js/ai/ai.js');
const { stateSum } = await import('../../../../../js/game/replay.js');

const DT = 0.05;
const TEAMS = [0, 1, 2, 3];
const toTick = Math.floor(toMin * 60 * 20);
const options = { seed, conquest: true, players: 4, research: true, river: true, buildRules: false, weather: 'off', debug: false };
const game = new Game(options);
const ais = TEAMS.map((team) => new AI(game, team, 'normal'));
const marks = new Set([0, 12000, 24000, toTick]);
const out = [];
const mark = (label) => out.push({ label, tick: game.steps, stateSum: stateSum(game) });
mark('start');
while (game.steps < toTick && game.winner === null) {
  for (const a of ais) a.update(DT);
  game.update(DT);
  if (marks.has(game.steps) && game.steps > 0) mark(`tick ${game.steps}`);
}
if (!marks.has(game.steps)) mark(`ende ${game.steps}`);
console.log(JSON.stringify({ seed, noReveal: true, options, winner: game.winner, endTick: game.steps, marks: out }, null, 2));
