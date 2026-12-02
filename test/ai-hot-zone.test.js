// KI-Hot-Zone (Paket „KI-Hot-Zone“): Hot-Zone-Ausrichtung in army() (Klassisch) sowie Bau und Aktivierung
// von Bohrern (`drill`) an der Zonen-FOB (Normal & Schwer, Klassisch).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import {
  HOT_HOLD_MIN,
  HOT_HOLD_EVERY,
  DRILL_BM_MIN,
  DRILL_FUEL_MIN,
  DRILL_ACTIVATE_FUEL,
  DRILL_WANT_FUEL,
  DRILL_MIN_GUARDS,
  FOB_WANT,
} from '../js/data/ai.js';

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/** Spielszene mit Befehlsprotokoll (echtes game.issue). */
function scene(difficulty = 'normal', opts = {}) {
  const g = new Game({ seed: 7, ...opts });
  for (const u of g.units) u.alive = false;
  g.cleanup();
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, difficulty);
  ai.budget = 200;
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

test('Hot Zone (Klassisch): Angriffswelle ohne sichtbare Gegner sammelt auf Kuppe in game.hot statt im fernen Zonenzentrum', () => {
  const { g, ai, home, log } = scene('normal');
  const z = g.zone;
  // Hot Zone deutlich weg vom Zonenzentrum setzen (innerhalb zone.r - hot.r)
  g.hot.x = z.x + 500;
  g.hot.y = z.y - 300;
  g.hot.owner = -1;

  // Genug freie Kampfeinheiten außerhalb der Zone für eine Welle
  for (let i = 0; i < 6; i++) g.spawnUnit('tank', 1, home.x + 150 + i * 30, home.y);
  g.updateFog();
  ai.army(ai.snapshot());

  const waves = log.filter((e) => e.cmd.type === 'attackMove');
  assert.ok(waves.length >= 1, 'Welle rückt aus');
  // Hauptangriff (erste attackMove-Order) zielt in game.hot
  const main = waves[0].cmd;
  assert.ok(
    dist(main.x, main.y, g.hot.x, g.hot.y) <= g.hot.r,
    `Wellen-Ziel (${Math.round(main.x)}, ${Math.round(main.y)}) liegt in game.hot (Abstand ${Math.round(dist(main.x, main.y, g.hot.x, g.hot.y))} <= ${g.hot.r})`,
  );
});

test('Hot Zone (Klassisch): bei gegnerfreier Zone rückt ein Teil der Zonenverteidiger in game.hot; Einheiten darin werden nicht weggestreut', () => {
  const { g, ai, log } = scene('normal');
  const z = g.zone;
  g.hot.x = z.x + 480;
  g.hot.y = z.y;
  g.hot.owner = -1;

  // 6 freie Verteidiger am Zonenzentrum (außerhalb der verschobenen Hot Zone)
  for (let i = 0; i < 6; i++) g.spawnUnit('rifleman', 1, z.x - 40 + i * 16, z.y);
  g.updateFog();
  ai.army(ai.snapshot());

  const toHot = log.filter((e) => e.cmd.type === 'attackMove' && dist(e.cmd.x, e.cmd.y, g.hot.x, g.hot.y) <= g.hot.r);
  assert.equal(toHot.length, 1, 'ein Teil der Zonenverteidiger wird in die Hot Zone geschickt');
  assert.ok(toHot[0].cmd.ids.length >= HOT_HOLD_MIN, 'mindestens HOT_HOLD_MIN Einheiten besetzen die Hot Zone');
  assert.ok(toHot[0].cmd.ids.length < 6, 'nicht alle Verteidiger verlassen ihre Stellungen gleichzeitig');

  // Einheiten, die bereits in der Hot Zone am Zonenzentrum stehen, werden nicht durch clumped herausgedrängt
  const s2 = scene('normal');
  s2.g.hot.x = s2.g.zone.x;
  s2.g.hot.y = s2.g.zone.y;
  s2.g.hot.owner = 1;
  for (let i = 0; i < 4; i++) s2.g.spawnUnit('rifleman', 1, s2.g.zone.x + i * 20, s2.g.zone.y);
  s2.g.updateFog();
  s2.ai.army(s2.ai.snapshot());
  assert.equal(s2.log.filter((e) => e.cmd.type === 'attackMove').length, 0, 'Einheiten in der Hot Zone bleiben darin und werden nicht weggestreut');
});

test('Hot Zone (Klassisch): bei verstreuten Gegnern außerhalb der Hot Zone besetzt ein Teil der Verteidiger game.hot', () => {
  const { g, ai, log } = scene('normal');
  const z = g.zone;
  g.hot.x = z.x + 450;
  g.hot.y = z.y;
  g.hot.owner = -1;

  // 2 verstreute Gegner außerhalb der Hot Zone, sichtbar durch eigenen Späher
  g.spawnUnit('rifleman', 0, z.x - 500, z.y - 300);
  g.spawnUnit('rifleman', 0, z.x - 450, z.y + 300);
  g.spawnUnit('littlebird', 1, z.x - 475, z.y);
  // 5 eigene Verteidiger im Zonenzentrum (ohne direkten Nahkontakt zu den Gegnern)
  for (let i = 0; i < 5; i++) g.spawnUnit('rifleman', 1, z.x + i * 20, z.y);
  g.updateFog();
  ai.army(ai.snapshot());

  const toHot = log.filter((e) => e.cmd.type === 'attackMove' && dist(e.cmd.x, e.cmd.y, g.hot.x, g.hot.y) <= g.hot.r);
  const toFoes = log.filter((e) => e.cmd.type === 'attackMove' && dist(e.cmd.x, e.cmd.y, g.hot.x, g.hot.y) > g.hot.r);
  assert.equal(toHot.length, 1, 'Teilgruppe sichert die Hot Zone');
  assert.ok(toHot[0].cmd.ids.length >= HOT_HOLD_MIN, 'mindestens HOT_HOLD_MIN Einheiten gehen in die Hot Zone');
  assert.equal(toFoes.length, 1, 'übrige Verteidiger rücken gegen die verstreuten Gegner vor');
});

test('Hot Zone (Klassisch): hält der Gegner game.hot, priorisiert army() den Gegenstoß in game.hot (sichtbar und im Nebel)', () => {
  // 1. Gegner hält Hot Zone und steht sichtbar darin (neben weiteren Gegnern außerhalb)
  const { g, ai, log } = scene('normal');
  const z = g.zone;
  g.hot.x = z.x + 450;
  g.hot.y = z.y;
  g.hot.owner = 0;
  g.spawnUnit('rifleman', 0, g.hot.x, g.hot.y);
  g.spawnUnit('rifleman', 0, z.x - 500, z.y);
  g.spawnUnit('rifleman', 0, z.x - 520, z.y + 40);
  // Eigene Verteidiger sehen die Gegner und rücken vor
  for (let i = 0; i < 4; i++) g.spawnUnit('tank', 1, z.x, z.y + i * 30);
  g.updateFog();
  ai.army(ai.snapshot());
  const moves = log.filter((e) => e.cmd.type === 'attackMove');
  assert.ok(moves.length >= 1, 'Verteidiger rücken vor');
  assert.ok(dist(moves[0].cmd.x, moves[0].cmd.y, g.hot.x, g.hot.y) <= g.hot.r, 'Ziel liegt in der vom Gegner gehaltenen Hot Zone');

  // 2. Gegner hält Hot Zone im Nebel (keine sichtbaren Gegner in der Zone)
  const s2 = scene('normal');
  s2.g.hot.x = s2.g.zone.x + 500;
  s2.g.hot.y = s2.g.zone.y;
  s2.g.hot.owner = 0;
  for (let i = 0; i < 3; i++) s2.g.spawnUnit('rifleman', 1, s2.g.zone.x - 300, s2.g.zone.y + i * 25);
  s2.g.updateFog();
  s2.ai.army(s2.ai.snapshot());
  const fogPush = s2.log.filter((e) => e.cmd.type === 'attackMove');
  assert.equal(fogPush.length, 1, 'freie Zonenverteidiger stoßen auch im Nebel in die gegnerische Hot Zone vor');
  assert.ok(dist(fogPush[0].cmd.x, fogPush[0].cmd.y, s2.g.hot.x, s2.g.hot.y) <= s2.g.hot.r, 'Zielpunkt liegt in game.hot');
});

test('Bohrer bauen (buildDrill): 1 Bohrer an gut versorgter Zonen-FOB (Normal & Schwer, Klassisch), nicht auf Leicht/Eroberung/Vorratsmangel', () => {
  // 1. Auf Normal mit gebauter, gut versorgter Zonen-FOB: baut genau 1 Bohrer im Bauradius
  const { g, ai, log } = scene('normal');
  const z = g.zone;
  const zf = g.spawnBuilding('fob', 1, g.grid.toCell(z.x) - 1, g.grid.toCell(z.y) - 1, { built: true });

  // Zu wenig BM oder Treibstoff -> kein Bau
  zf.store.bm = DRILL_BM_MIN - 10;
  zf.store.fuel = DRILL_FUEL_MIN + 20;
  ai.buildDrill(ai.snapshot());
  assert.equal(log.length, 0, 'unter DRILL_BM_MIN kein Bohrer');

  zf.store.bm = DRILL_BM_MIN + 50;
  zf.store.fuel = DRILL_FUEL_MIN - 10;
  ai.buildDrill(ai.snapshot());
  assert.equal(log.length, 0, 'unter DRILL_FUEL_MIN kein Bohrer');

  // Ausreichend BM und Treibstoff -> baut 1 Bohrer im Bauradius der Zonen-FOB
  zf.store.fuel = DRILL_FUEL_MIN + 20;
  ai.buildDrill(ai.snapshot());
  const builds = log.filter((e) => e.cmd.type === 'build' && e.cmd.building === 'drill');
  assert.equal(builds.length, 1, 'genau ein Bohrer wird in Auftrag gegeben');
  assert.equal(builds[0].res.ok, true, 'Bohrer-Bau gelingt');
  assert.ok(dist(builds[0].cmd.x, builds[0].cmd.y, zf.x, zf.y) <= BALANCE.fob.buildRadius, 'Bohrer steht im Bauradius der Zonen-FOB');

  // Zweiter Aufruf baut keinen zweiten Bohrer
  log.length = 0;
  zf.store.bm = 500;
  zf.store.fuel = 200;
  ai.buildDrill(ai.snapshot());
  assert.equal(log.length, 0, 'höchstens DRILL_MAX Bohrer');

  // Soll-Treibstoffbestand der Zonen-FOB steigt um DRILL_WANT_FUEL
  const want = ai.wantOf(ai.snapshot(), zf);
  assert.equal(want.fuel, FOB_WANT.zone.fuel + DRILL_WANT_FUEL, 'Zonen-FOB mit Bohrer fordert DRILL_WANT_FUEL extra Treibstoff');

  // 2. Auf Leicht kein Bohrer
  const easy = scene('easy');
  const ezf = easy.g.spawnBuilding('fob', 1, easy.g.grid.toCell(easy.g.zone.x) - 1, easy.g.grid.toCell(easy.g.zone.y) - 1, { built: true });
  ezf.store.bm = 500;
  ezf.store.fuel = 200;
  easy.ai.buildDrill(easy.ai.snapshot());
  assert.equal(easy.log.length, 0, 'auf Leicht kein Bohrer');

  // 3. In der Eroberung kein Bohrer
  const cq = scene('hard', { conquest: true, players: 2 });
  const czf = cq.g.spawnBuilding('fob', 1, cq.g.grid.toCell(cq.g.zone.x) - 1, cq.g.grid.toCell(cq.g.zone.y) - 1, { built: true });
  czf.store.bm = 500;
  czf.store.fuel = 200;
  cq.ai.buildDrill(cq.ai.snapshot());
  assert.equal(cq.log.length, 0, 'in der Eroberung kein Bohrer');
});

test('Bohrer aktivieren (manageDrills): startet bereiten Bohrer nur bei Treibstoffpuffer und Zonenpräsenz', () => {
  const { g, ai, log } = scene('hard');
  const z = g.zone;
  const cx = g.grid.toCell(z.x) - 1;
  const cy = g.grid.toCell(z.y) - 1;
  const zf = g.spawnBuilding('fob', 1, cx, cy, { built: true });
  const d = g.spawnBuilding('drill', 1, cx + 5, cy, { built: true });

  // 1. Im Zustand 'warmup' nicht starten
  d.drill.state = 'warmup';
  zf.store.fuel = DRILL_ACTIVATE_FUEL + 30;
  g.zone.owner = 1;
  ai.manageDrills(ai.snapshot());
  assert.equal(log.length, 0, 'im Warmup kein Start');

  // 2. Bereit, aber zu wenig Treibstoff -> nicht starten
  d.drill.state = 'ready';
  zf.store.fuel = DRILL_ACTIVATE_FUEL - 5;
  ai.manageDrills(ai.snapshot());
  assert.equal(log.length, 0, 'unter DRILL_ACTIVATE_FUEL kein Start');

  // 3. Bereit mit genug Treibstoff, aber Zone nicht gehalten und keine Wachen nahe der FOB -> nicht starten
  zf.store.fuel = DRILL_ACTIVATE_FUEL + 30;
  g.zone.owner = 0;
  ai.manageDrills(ai.snapshot());
  assert.equal(log.length, 0, 'ohne eigene Truppen nahe der Zonen-FOB kein Start');

  // 4. Eigene Bodeneinheiten behaupten/umkämpfen die Zonen-FOB -> Bohrer wird aktiviert
  for (let i = 0; i < DRILL_MIN_GUARDS; i++) g.spawnUnit('rifleman', 1, zf.x + 80 + i * 25, zf.y);
  ai.manageDrills(ai.snapshot());
  const acts = log.filter((e) => e.cmd.type === 'drill');
  assert.equal(acts.length, 1, 'bereiter Bohrer wird aktiviert');
  assert.equal(acts[0].res.ok, true, 'cmdDrill gelingt');
  assert.deepEqual(acts[0].cmd.ids, [d.id]);
  assert.equal(d.drill.state, 'active', 'Bohrer läuft');

  // 5. Bereits aktiv -> kein zweiter Befehl
  log.length = 0;
  g.time += HOT_HOLD_EVERY;
  ai.manageDrills(ai.snapshot());
  assert.equal(log.length, 0, 'aktiver Bohrer wird nicht doppelt gestartet');
});
