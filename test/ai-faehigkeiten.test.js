// KI-Fähigkeiten (Paket „KI-Fähigkeiten“): Nebelwerfer (log5) bei Beschuss/Rückzug/Nahkontakt mit Entdoppelung
// sowie Baufahrzeug-Minen (log7) an vorderen FOBs und Straßenzufahrten, gesperrt auf Leicht.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { RESEARCH } from '../js/data/research.js';
import {
  SMOKE_HP,
  SMOKE_HIT_WINDOW,
  SMOKE_CLOSE_R,
  SMOKE_HEAVY_FOES,
  ENG_MINE_FOB_R,
  ENG_MINE_HOME_CLEAR,
  ENG_MINE_SPACE,
  ENG_MINE_EVERY,
} from '../js/data/ai.js';

/** Echte Spielszene mit eingeschalteter Forschung und Befehlsprotokoll (echtes game.issue / cmdAbility). */
function scene(difficulty = 'normal', unlocks = []) {
  const g = new Game({ seed: 7, research: true });
  for (const u of g.units) u.alive = false;
  g.cleanup();
  g.teams[1].res.money = 1e6;
  for (const k of unlocks) g.teams[1].tech.done.push(k);
  const ai = new AI(g, 1, difficulty);
  const log = [];
  const orig = g.issue.bind(g);
  g.issue = (team, cmd) => {
    const res = orig(team, cmd);
    log.push({ team, cmd, res });
    return res;
  };
  g.time = 200;
  const home = g.buildings.find((b) => b.alive && b.built && b.team === 1 && b.main);
  return { g, ai, home, log };
}

test('Nebelwerfer (log5): Bodenfahrzeug und Hubschrauber zünden unter Beschuss unter SMOKE_HP, sonst nicht', () => {
  const { g, ai, log } = scene('normal', ['log5']);
  const z = g.zone;
  const tank = g.spawnUnit('tank', 1, z.x, z.y);
  const heli = g.spawnUnit('gunship', 1, z.x + RESEARCH.smoke.r * 3, z.y);

  // Volle HP ohne Treffer: kein Nebel
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'ohne Beschuss kein Nebel');

  // Alter Treffer außerhalb SMOKE_HIT_WINDOW: kein Nebel
  tank.hp = tank.maxHp * (SMOKE_HP - 0.1);
  tank.lastHitTime = g.time - SMOKE_HIT_WINDOW - 1;
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'veralteter Treffer löst keinen Nebel aus');

  // Aktiver Treffer über SMOKE_HP: kein Nebel
  tank.hp = tank.maxHp * (SMOKE_HP + 0.1);
  tank.lastHitTime = g.time - 1;
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'über HP-Schwelle ohne schweres Nahfeuer kein Nebel');

  // Aktiver Treffer unter SMOKE_HP bei Panzer und fliegendem Hubschrauber: beide werfen Nebel
  tank.hp = tank.maxHp * (SMOKE_HP - 0.1);
  heli.hp = heli.maxHp * (SMOKE_HP - 0.1);
  heli.lastHitTime = g.time - 0.5;
  ai.useAbilities(ai.snapshot());
  const smokes = log.filter((e) => e.cmd.type === 'smoke');
  assert.equal(smokes.length, 2, 'Panzer und Hubschrauber werfen Nebel');
  assert.ok(smokes.every((e) => e.res.ok), 'alle smoke-Befehle gelingen');
  assert.equal(g.smokes.length, 2, 'zwei aktive Nebelwolken im Spielzustand');
  assert.ok(tank.abilityCd > 0 && heli.abilityCd > 0, 'Abklingzeit gesetzt');

  // Auf Abklingzeit kein weiterer Nebel
  log.length = 0;
  g.smokes.length = 0;
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'während Abklingzeit kein weiterer Nebel');
});

test('Nebelwerfer (log5): Entdoppelung verhindert überlappende eigene Wolken innerhalb RESEARCH.smoke.r', () => {
  const { g, ai, log } = scene('normal', ['log5']);
  const z = g.zone;
  const t1 = g.spawnUnit('tank', 1, z.x, z.y);
  const t2 = g.spawnUnit('ifv', 1, z.x + RESEARCH.smoke.r * 0.5, z.y);
  const t3 = g.spawnUnit('pzh', 1, z.x + RESEARCH.smoke.r * 2, z.y);
  t1.hp = t1.maxHp * 0.6;
  t2.hp = t2.maxHp * 0.3; // schwerer beschädigt: soll zuerst werfen
  t3.hp = t3.maxHp * 0.5;
  t1.lastHitTime = t2.lastHitTime = t3.lastHitTime = g.time - 0.5;

  ai.useAbilities(ai.snapshot());
  const smokes = log.filter((e) => e.cmd.type === 'smoke');
  assert.equal(smokes.length, 2, 't1 und t2 teilen sich eine Wolke, t3 außerhalb wirft eigene');
  assert.deepEqual(smokes[0].cmd.ids, [t2.id], 'schwerer beschädigte Einheit wirft zuerst');
  assert.deepEqual(smokes[1].cmd.ids, [t3.id], 'Einheit außerhalb RESEARCH.smoke.r wirft ebenfalls');
  assert.ok(!(t1.abilityCd > 0), 'abgedeckte Einheit spart ihre Abklingzeit');

  // Gegnerische Wolke blockiert eigenen Nebel nicht
  log.length = 0;
  g.smokes = [{ x: t1.x, y: t1.y, r: RESEARCH.smoke.r, team: 0, t0: g.time, until: g.time + 10 }];
  ai.useAbilities(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'smoke').length, 1, 'gegnerischer Nebel verhindert eigenen Nebel nicht');
});

test('Nebelwerfer (log5): Nahkontakt mit schwerem Gegnerfeuer und Gruppen-Rückzug (fallBack)', () => {
  const { g, ai, log } = scene('hard', ['log5']);
  const z = g.zone;
  const tank = g.spawnUnit('tank', 1, z.x, z.y);
  // Volle HP, kein Treffer, aber >= SMOKE_HEAVY_FOES bewaffnete Gegner im Nahkontakt
  for (let i = 0; i < SMOKE_HEAVY_FOES; i++) {
    g.spawnUnit('tank', 0, z.x + (i + 1) * 40, z.y);
  }
  g.updateFog();
  ai.useAbilities(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'smoke').length, 1, 'Nahkontakt mit schwerem Feuer zündet Nebel');
  assert.ok(Math.hypot(z.x + SMOKE_HEAVY_FOES * 40 - tank.x, 0) <= SMOKE_CLOSE_R);

  // Rückzug (fallBack) zündet Nebel für die abziehende Gruppe
  log.length = 0;
  g.smokes.length = 0;
  tank.abilityCd = 0;
  tank.order = { type: 'idle' };
  // Genug Gegner für fallBack (mind. 4, Wert >= 1.8x)
  g.spawnUnit('tank', 0, z.x + 160, z.y);
  g.updateFog();
  ai.fallBack(ai.snapshot());
  assert.ok(log.some((e) => e.cmd.type === 'move'), 'fallBack erteilt Rückzugsbefehl');
  assert.equal(log.filter((e) => e.cmd.type === 'smoke').length, 1, 'fallBack zündet Nebel für abziehendes Fahrzeug');
});

test('Nebelwerfer und Minenleger: auf Leicht und ohne Forschung gesperrt', () => {
  // 1. Auf Leicht trotz erforschter Fähigkeiten nichts
  const easy = scene('easy', ['log5', 'log7']);
  const z = easy.g.zone;
  const tank = easy.g.spawnUnit('tank', 1, z.x, z.y);
  tank.hp = tank.maxHp * 0.4;
  tank.lastHitTime = easy.g.time - 0.5;
  const fob = easy.g.spawnBuilding('fob', 1, z.x, z.y);
  fob.built = true;
  easy.g.spawnUnit('engineer', 1, z.x + 100, z.y);
  easy.ai.useAbilities(easy.ai.snapshot());
  assert.equal(easy.log.length, 0, 'auf Leicht weder Nebel noch Baufahrzeug-Minen');

  // 2. Auf Normal ohne Forschung nichts
  const noTech = scene('normal', []);
  const t2 = noTech.g.spawnUnit('tank', 1, z.x, z.y);
  t2.hp = t2.maxHp * 0.4;
  t2.lastHitTime = noTech.g.time - 0.5;
  const fob2 = noTech.g.spawnBuilding('fob', 1, z.x, z.y);
  fob2.built = true;
  noTech.g.spawnUnit('engineer', 1, z.x + 100, z.y);
  noTech.ai.useAbilities(noTech.ai.snapshot());
  assert.equal(noTech.log.length, 0, 'ohne log5/log7 keine Fähigkeitsbefehle');
});

test('Minenleger (log7): untätiges Baufahrzeug nahe vorderer FOB oder Straßenzufahrt legt Mine, nicht am Basisausgang und nicht über Limit', () => {
  const { g, ai, home, log } = scene('normal', ['log7']);
  const z = g.zone;

  // 1. Nahe der Hauptstadt: Basisausgang bleibt minenfrei
  const engHome = g.spawnUnit('engineer', 1, home.x + ENG_MINE_HOME_CLEAR * 0.5, home.y);
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'nahe der Hauptstadt legt das Baufahrzeug keine Mine');
  engHome.alive = false;
  g.cleanup();

  // 2. Nahe einer vorderen FOB (nicht main): legt Mine
  const frontFob = g.spawnBuilding('fob', 1, z.x, z.y);
  frontFob.built = true;
  const eng = g.spawnUnit('engineer', 1, frontFob.x + Math.min(180, ENG_MINE_FOB_R - 50), frontFob.y);
  ai.useAbilities(ai.snapshot());
  const mines = log.filter((e) => e.cmd.type === 'mine');
  assert.equal(mines.length, 1, 'Baufahrzeug nahe vorderer FOB legt eine Mine');
  assert.equal(mines[0].res.ok, true, 'cmdAbility mine gelingt');
  assert.deepEqual(mines[0].cmd.ids, [eng.id]);
  assert.equal(g.mines.length, 1, 'Mine in game.mines eingetragen');
  assert.ok(eng.abilityCd > 0, 'Abklingzeit gesetzt');

  // 3. Zu nah an eigener Mine (< ENG_MINE_SPACE): auch ohne CD keine zweite auf derselben Stelle
  log.length = 0;
  eng.abilityCd = 0;
  g.time += ENG_MINE_EVERY + 1;
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'keine zweite Mine innerhalb ENG_MINE_SPACE');

  // 4. Beschäftigtes Baufahrzeug (nicht idle) legt keine Mine
  eng.x += ENG_MINE_SPACE + 30;
  eng.order = { type: 'move', x: eng.x + 200, y: eng.y };
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'beschäftigtes Baufahrzeug legt keine Mine');

  // 5. Bei vollem Minenlimit (RESEARCH.mine.max) keine weitere Mine
  eng.order = { type: 'idle' };
  while (g.mines.length < RESEARCH.mine.max) g.mines.push({ x: 50 + g.mines.length * 100, y: 50, team: 1 });
  ai.useAbilities(ai.snapshot());
  assert.equal(log.length, 0, 'bei RESEARCH.mine.max keine weitere Mine');

  // 6. Ohne vordere FOB, aber auf einer Straßenzufahrt Richtung Zone/Gegner: legt Mine
  frontFob.alive = false;
  g.mines.length = 0;
  const s0 = ai.snapshot();
  const rx = home.x + s0.dir.x * (ENG_MINE_HOME_CLEAR + 300);
  const ry = home.y + s0.dir.y * (ENG_MINE_HOME_CLEAR + 300);
  g.map.town = { ...(g.map.town ?? {}), roads: [{ x1: rx - 100, y1: ry, x2: rx + 100, y2: ry }] };
  eng.x = rx;
  eng.y = ry + 30;
  eng.abilityCd = 0;
  g.time += ENG_MINE_EVERY + 1;
  ai.useAbilities(ai.snapshot());
  assert.equal(log.filter((e) => e.cmd.type === 'mine').length, 1, 'Baufahrzeug auf Straßenzufahrt Richtung Zone legt Mine');
});
