// Sichtfelder und Spielzustand bleiben mit und ohne Messhüllen des Sicht-Profils gleich (Paket SICHT).
// Fester Seed 7, feste Tickzahl, kompakter Hash über visible/explored aller Teams und stateSum.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerSichtHooks, installSichtHuelle } from '../tools/sicht-prof.mjs';

const SEED = 7;
const TICKS = 160;
const DT = 0.05;
const OPTIONS = { seed: SEED, conquest: true, players: 4, research: true, river: true, buildRules: false, weather: 'off', debug: false };

/** Ein Lauf mit KI in Teamreihenfolge vor game.update (wie der Browser-Modus), danach Hash der Sichtfelder und stateSum. */
function lauf(Game, AI, stateSum) {
  const game = new Game(OPTIONS);
  const ais = [0, 1, 2, 3].map((team) => new AI(game, team, 'normal'));
  for (let i = 0; i < TICKS; i++) {
    for (const ai of ais) ai.update(DT);
    game.update(DT);
  }
  const h = createHash('sha1');
  for (let t = 0; t < game.teams.length; t++) {
    const fog = game.fog[t];
    h.update(`t${t}:${fog.version};`);
    h.update(Buffer.from(fog.visible));
    h.update(Buffer.from(fog.explored));
  }
  return { hash: h.digest('hex').slice(0, 12), sum: stateSum(game) };
}

test('Sichtfelder aller Teams nach fester Tickzahl: gleicher Seed gleich, Messhüllen ändern nichts', async () => {
  // Hülle vor dem ersten Laden von js/game/game.js anmelden; ohne gesetzte Hülle läuft der Originalpfad.
  registerSichtHooks();
  const { Game } = await import('../js/game/game.js');
  const { AI } = await import('../js/ai/ai.js');
  const { stateSum } = await import('../js/game/replay.js');

  const erste = lauf(Game, AI, stateSum);
  const zweite = lauf(Game, AI, stateSum);
  assert.equal(zweite.hash, erste.hash, 'zweimal gleicher Seed ergibt denselben Sicht-Hash');
  assert.equal(zweite.sum, erste.sum, 'zweimal gleicher Seed ergibt dieselbe stateSum');

  const huelle = await installSichtHuelle();
  let mitHuelle;
  try {
    mitHuelle = lauf(Game, AI, stateSum);
  } finally {
    huelle.uninstall();
  }
  assert.ok(huelle.rows.length >= TICKS, 'Messhülle zeichnet Ticks auf');
  assert.equal(mitHuelle.hash, erste.hash, 'Sicht-Hash mit und ohne Messhüllen gleich');
  assert.equal(mitHuelle.sum, erste.sum, 'stateSum mit und ohne Messhüllen gleich');
});
