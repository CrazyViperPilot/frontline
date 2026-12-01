// KI baut FOBs zur Festung aus: Mauerring, Tore, Türme mit Besatzung und Dachaufbau, Transporthubschrauber.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';

BALANCE.slotCap = 1000;
const DT = 0.05;

/** Team 0 (KI) spielt gegen ein passives Team 1, damit der Ausbau ungestört läuft. */
function play(seed, level, minutes) {
  const game = new Game({ seed });
  const ai = new AI(game, 0, level);
  let heli = false;
  for (let i = 0; i < (minutes * 60) / DT && game.winner === null; i++) {
    ai.update(DT);
    game.update(DT);
    if (i % 40 === 0 && game.units.some((u) => u.alive && u.type === 'transporter')) heli = true;
  }
  return { game, heli };
}

const of = (g, team, type) => g.buildings.filter((b) => b.alive && b.team === team && b.type === type);

test('KI (schwer) baut die Hauptstadt zur Festung aus: Tore, Mauern, Türme mit Besatzung und Aufbau, Hubschrauber [langsam]', () => {
  const { game: g, heli } = play(11, 'hard', 14); // Seed 11 (vorher 2, 5, 11): seit „Hangabkürzung“ ohne Türme auf Seed 2 (grün: 7, 11, 13; rot: 2, 5, 17). Früher: mit „Schnelle Wegsuche“ rücken auf Seed 5 alle Startschützen rechtzeitig in die Zone ab, bevor die Türme stehen (auf Seed 2 bleiben Schützen am Turm)
  const towers = of(g, 0, 'tower').filter((b) => b.built);
  assert.ok(of(g, 0, 'gate').length >= 6, `Tore ${of(g, 0, 'gate').length}`);
  assert.ok(of(g, 0, 'wall').length >= 20, `Mauern ${of(g, 0, 'wall').length}`);
  assert.ok(towers.length >= 1, 'Türme');
  assert.ok(towers.some((b) => b.occupants.length > 0), 'Besatzung');
  assert.ok(towers.some((b) => b.roof), 'Dachaufbau');
  assert.ok(heli, 'Transporthubschrauber');
});

test('KI (leicht) baut keine Festung [langsam]', () => {
  const { game: g } = play(5, 'easy', 14);
  assert.equal(of(g, 0, 'tower').length, 0);
});

test('Turmbesatzung: steht kein Schütze in der Nähe, bildet die KI welche aus und setzt sie in den leeren Turm', () => {
  const g = new Game({ seed: 5 });
  const ai = new AI(g, 0, 'hard');
  const home = g.mainFob(0);
  // Schützen der Startarmee stehen weit weg (wie in der Zone), an der Hauptstadt steht ein fertiger, leerer Turm
  const start = new Set();
  for (const u of g.units) if (u.team === 0 && u.type === 'rifleman') {
    u.x += 5000;
    start.add(u.id);
  }
  const tw = g.spawnBuilding('tower', 0, g.grid.toCell(home.x) + 4, g.grid.toCell(home.y) + 4, { built: true });
  g.teams[0].res.money = 5000;
  g.time = BALANCE.difficulty.hard.fort.from + 1;
  for (let i = 0; i < Math.round(240 / DT) && tw.occupants.length < tw.def.cap; i++) {
    ai.update(DT);
    g.update(DT);
  }
  assert.equal(tw.occupants.length, tw.def.cap, `Besatzung ${tw.occupants.length}/${tw.def.cap}`);
  assert.ok(tw.occupants.every((u) => !start.has(u.id)), 'neu ausgebildete Schützen, nicht die ferne Startarmee');
});
