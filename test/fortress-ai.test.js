// KI baut FOBs zur Festung aus: Mauerring, Tore, Türme mit Besatzung und Dachaufbau, Transporthubschrauber.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { FORT_BM_MIN, FORT_EVERY } from '../js/data/ai.js';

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

/**
 * Zellen des Mauerrings um die FOB f (BALANCE.fortress.ring Zellen um die Mitte, wie planFortress in js/game/tower.js) und wie viele
 * davon noch frei und bebaubar sind (Lücke). Stadtzellen und Gelände auf dem Ring sind keine Lücke: dort baut die KI keine Mauer.
 */
function ring(g, f) {
  const R = BALANCE.fortress.ring;
  const mc = f.cx + Math.floor(f.w / 2);
  const mr = f.cy + Math.floor(f.h / 2);
  const at = new Map();
  for (const b of g.buildings) if (b.alive && b.team === f.team) for (let c = b.cx; c < b.cx + b.w; c++) for (let r = b.cy; r < b.cy + b.h; r++) at.set(`${c},${r}`, b);
  const out = { wall: 0, gate: 0, gaps: [] };
  for (let c = mc - R; c <= mc + R; c++) {
    for (let r = mr - R; r <= mr + R; r++) {
      if (Math.max(Math.abs(c - mc), Math.abs(r - mr)) !== R) continue;
      const b = at.get(`${c},${r}`);
      if (b?.built && (b.type === 'wall' || b.type === 'gate')) out[b.type]++;
      else if (!b && g.canPlace(f.team, 'wall', g.grid.center(c), g.grid.center(r)).ok) out.gaps.push(`${c},${r}`);
    }
  }
  return out;
}

test('KI (schwer) baut die Hauptstadt zur Festung aus: Mauerring ohne Lücke, Tore, Türme mit Besatzung und Aufbau, Hubschrauber [langsam]', () => {
  // Geprüft wird der Ring selbst, keine Mauerzahl (Paket „Aussagekräftige Tests“): vorher „≥ 20 Mauern“ auf der ganzen Karte, die
  // Schwelle hing an Seed und Stadtgrundriss (Seed fünfmal gewechselt). Gemessen auf Seed 2, 3, 5, 7, 11: der Ring hat ab Minute 10–12
  // keine bebaubare Lücke mehr (32 Ringzellen: 11 Mauern, 6 Tore, 15 von der Stadt belegt).
  const { game: g, heli } = play(2, 'hard', 12);
  const towers = of(g, 0, 'tower').filter((b) => b.built);
  const rg = ring(g, g.mainFob(0));
  assert.deepEqual(rg.gaps, [], `Lücken im Mauerring (Mauern ${rg.wall}, Tore ${rg.gate})`);
  assert.ok(rg.wall > 0 && rg.gate > 0, `Mauern ${rg.wall} und Tore ${rg.gate} auf dem Ring`);
  assert.ok(towers.length >= 1, 'Türme');
  assert.ok(towers.some((b) => b.occupants.length > 0), 'Besatzung');
  assert.ok(towers.some((b) => b.roof), 'Dachaufbau');
  assert.ok(heli, 'Transporthubschrauber');
});

test('Festung: KI gibt den Ausbau der Hauptstadt erst ab fort.from in Auftrag, mit fort.towers Türmen; „leicht“ nie', () => {
  // Die Entscheidung der KI ohne lange Partie: Spielzeit kurz vor fort.from gestellt, Baumaterial im Lager über FORT_BM_MIN
  for (const level of ['hard', 'easy']) {
    const g = new Game({ seed: 5 });
    const ai = new AI(g, 0, level);
    const cfg = BALANCE.difficulty[level].fort;
    const home = g.mainFob(0);
    home.store.bm = Math.max(home.store.bm, FORT_BM_MIN * 4);
    const sent = [];
    const issue = g.issue.bind(g);
    g.issue = (team, cmd) => {
      if (team === 0 && cmd.type === 'fortify') sent.push({ ...cmd, t: g.time });
      return issue(team, cmd);
    };
    const from = Number.isFinite(cfg.from) ? cfg.from : BALANCE.difficulty.hard.fort.from;
    g.time = from - 3;
    for (let i = 0; i < Math.round((3 + FORT_EVERY) / DT); i++) {
      ai.update(DT);
      g.update(DT);
    }
    if (level === 'easy') {
      assert.equal(sent.length, 0, 'leicht baut keine Festung');
      continue;
    }
    assert.ok(sent.length >= 1, 'Ausbau in Auftrag gegeben');
    assert.ok(sent.every((c) => c.t >= from), `nicht vor fort.from (${sent[0].t.toFixed(1)} s)`);
    assert.equal(sent[0].buildingId, home.id, 'zuerst die Hauptstadt');
    assert.equal(sent[0].towers, cfg.towers);
  }
});

test('KI (leicht) baut keine Festung [langsam]', () => {
  // 10 min (vorher 14): auf Seed 5 hat „schwer“ nach 8 min Türme und nach 10 min die ganze Festung (gemessen beim Paket „Gemeinsame KI-Partien“)
  const { game: g } = play(5, 'easy', 10);
  assert.equal(of(g, 0, 'tower').length, 0);
});

test('Turmbesatzung: steht kein Schütze in der Nähe, bildet die KI welche aus und setzt sie in den leeren Turm [langsam]', () => {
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
