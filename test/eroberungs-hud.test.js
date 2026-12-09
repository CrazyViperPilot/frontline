// Eroberungs-HUD (§7): Die Anzeige sagt den nächsten regulären Ticketabzug aus der Simulation voraus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../js/data/balance.js';
import { topMethods } from '../js/ui/hud/top.js';
import { mkGame, withValue } from './util.js';

const Q = BALANCE.conquest;

function pointsHud(g) {
  return {
    team: 0,
    pts: g.teams.map(() => ({ fill: { style: {} }, num: {} })),
    ticketRate: { textContent: '', classList: { toggle() {} } },
  };
}

test('Ticketanzeige und tatsächlicher Abzug bei neutraler Karte, Führung, Gleichstand und Rückstand', () => {
  const g = mkGame({ conquest: true, players: 3 });
  const hud = pointsHud(g);
  const check = (owners, text, loss) => {
    for (const [i, f] of g.conquest.flags.entries()) {
      f.owner = f.capTeam = owners[i] ?? -1;
      f.p = f.owner >= 0 ? 1 : 0;
    }
    g.conquest.timer = 0;
    g.update(0.05); // Flaggenzahl aus den Besitzern ermitteln
    const before = g.teams[0].tickets;
    topMethods.updatePoints.call(hud, g, g.conquest);
    assert.equal(hud.ticketRate.textContent, text);
    g.conquest.timer = Q.tickEvery - 0.025;
    g.update(0.05);
    assert.equal(before - g.teams[0].tickets, loss);
  };

  check([], '0 Tickets je 10 s · Karte neutral', 0);
  check([0], '0 Tickets je 10 s · an der Spitze', 0);
  check([0, 1], '0 Tickets je 10 s · an der Spitze', 0);
  check([0, 1, 1], '−1 Ticket je 10 s · weniger Flaggen', 1);
  check([2], '−2 Tickets je 10 s · keine Flagge', 2);
  withValue(Q, 'tickEvery', 8, () =>
    withValue(Q, 'behindLoss', 3, () =>
      withValue(Q, 'noFlagLoss', 2, () => {
        check([0, 1, 1], '−3 Tickets je 8 s · weniger Flaggen', 3);
        check([1], '−5 Tickets je 8 s · keine Flagge', 5);
      }),
    ),
  );
  g.teams[0].tickets = 1;
  check([2], '−1 Ticket je 10 s · keine Flagge', 1);
  assert.ok(g.teams[0].out);
  topMethods.updatePoints.call(hud, g, g.conquest);
  assert.equal(hud.ticketRate.textContent, '');
});

test('Klassischer Punktebalken zeigt Punkte und Zielwert', () => {
  const g = mkGame();
  const hud = pointsHud(g);
  g.teams[0].points = 4;
  topMethods.updatePoints.call(hud, g, g.conquest);
  assert.equal(hud.pts[0].num.textContent, `4 / ${g.winPoints}`);
  assert.equal(hud.pts[0].fill.style.width, `${(4 / g.winPoints) * 100}%`);
  assert.equal(hud.ticketRate.textContent, '');
});
