// KI nutzt die Artillerie (Paket K2, „KI nutzt die neuen Einheiten“): Mörsertrupp und Raketenwerfer werden ausgebildet
// (counterMix) und feuern auf gegnerische Gruppen oder Gebäude (artilleryFire). Gezielte Lagen, kein KI-gegen-KI-Lauf.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { ARTY_MONEY, ARTY_ARMY, MORTAR_MAX, MLRS_MAX, ARTY_FIRE_EVERY, ARTY_GROUP } from '../js/data/ai.js';

BALANCE.slotCap = 1000; // diese Tests prüfen nicht das Einheitenlimit

/** Lage für counterMix: `army` Kampfeinheiten (nur ihre Anzahl zählt), sonst leer. */
function situation(army) {
  return { enemies: [], units: [], combat: Array.from({ length: army }, () => ({ x: 0, y: 0 })) };
}

/** Szene: Artillerie (Team 1, die KI) bei (x, y) in einer leeren Karte, Gegner (Team 0) werden von Hand in `s` gereicht. */
function scene(seed = 7) {
  const g = new Game({ seed });
  for (const u of g.units) u.alive = false; // Startarmeen weg
  const z = g.zone;
  return { g, x: z.x + 1500, y: z.y };
}

test('Mörsertrupp und Raketenwerfer: erst ab ARTY_ARMY Kampfeinheiten, höchstens MORTAR_MAX / MLRS_MAX', () => {
  const g = new Game({ seed: 7 });
  g.teams[1].res.money = g.teams[0].res.money = 1e6; // genug Geld: die Reserve ARTY_MONEY greift hier nicht
  const ai = new AI(g, 1, 'normal');
  const low = ai.counterMix(situation(ARTY_ARMY - 1));
  assert.equal(low.mortarteam, undefined, 'unter ARTY_ARMY kein Mörsertrupp');
  assert.equal(low.mlrs, undefined, 'unter ARTY_ARMY kein Raketenwerfer');
  const mix = ai.counterMix(situation(ARTY_ARMY));
  assert.ok(Math.abs(mix.mortarteam - MORTAR_MAX / ARTY_ARMY) < 1e-9, 'Mörsertrupps als Anteil an der Armee');
  assert.ok(Math.abs(mix.mlrs - MLRS_MAX / ARTY_ARMY) < 1e-9, 'Raketenwerfer als Anteil an der Armee');
  const big = ai.counterMix(situation(ARTY_ARMY * 4));
  assert.ok(Math.abs(big.mortarteam * ARTY_ARMY * 4 - MORTAR_MAX) < 1e-9, 'Zahl bleibt bei größerer Armee gleich');
  g.teams[0].res.money = g.teams[1].res.money = ARTY_MONEY; // zu wenig über der Reserve
  assert.equal(ai.counterMix(situation(ARTY_ARMY * 4)).mlrs, undefined, 'ohne Geldreserve keine Artillerie');
  const easy = new AI(g, 1, 'easy');
  assert.equal(easy.counterMix(situation(ARTY_ARMY * 4)).mortarteam, undefined, 'auf Leicht keine Artillerie');
});

test('Artillerie: feuert auf eine gegnerische Gruppe in Reichweite (mortarTarget auf deren Mitte)', () => {
  const { g, x, y } = scene();
  g.buildings = []; // nur die Gruppe zählt
  const m = g.spawnUnit('mortarteam', 1, x, y);
  const tx = x + 400;
  const foes = [0, 1, 2].map((k) => g.spawnUnit('rifleman', 0, tx + k * 20, y));
  assert.ok(foes.length >= ARTY_GROUP);
  const ai = new AI(g, 1, 'normal');
  ai.artilleryFire({ artillery: [m], enemies: foes });
  assert.ok(m.fireTarget, 'Ziel gesetzt');
  assert.equal(m.fireTarget.x, foes[0].x, 'auf die Gruppe');
  assert.equal(m.fireTarget.y, foes[0].y);
});

test('Artillerie: eine einzelne Einheit ist kein Ziel, Gebäude schon', () => {
  const { g, x, y } = scene();
  g.buildings = [];
  const m = g.spawnUnit('mlrs', 1, x, y);
  const lone = g.spawnUnit('rifleman', 0, x + 500, y);
  const ai = new AI(g, 1, 'normal');
  ai.artilleryFire({ artillery: [m], enemies: [lone] });
  assert.ok(!m.fireTarget, 'eine Einheit allein ist kein Ziel');
  // gegnerisches Gebäude in Reichweite (Sicht des Teams unterstellt)
  const bld = { alive: true, built: true, team: 0, x: x + 800, y, kind: 'building' };
  g.buildings = [bld];
  g.sees = () => true;
  g.time += ARTY_FIRE_EVERY + 1; // Denktakt abwarten
  ai.artilleryFire({ artillery: [m], enemies: [lone] });
  assert.ok(m.fireTarget, 'Gebäude ist Ziel');
  assert.equal(m.fireTarget.x, bld.x);
});

test('Artillerie: kein Ziel mehr in Reichweite → Feuer wird eingestellt', () => {
  const { g, x, y } = scene();
  g.buildings = [];
  const m = g.spawnUnit('mortarteam', 1, x, y);
  const foes = [0, 1, 2].map((k) => g.spawnUnit('rifleman', 0, x + 400 + k * 20, y));
  const ai = new AI(g, 1, 'normal');
  ai.artilleryFire({ artillery: [m], enemies: foes });
  assert.ok(m.fireTarget, 'erst Ziel');
  g.time += ARTY_FIRE_EVERY + 1;
  ai.artilleryFire({ artillery: [m], enemies: [] });
  assert.ok(!m.fireTarget, 'ohne Ziel aus');
});

test('Artillerie: alle indirekten Einheiten (Mörser, Panzerhaubitze, Raketenwerfer) werden gelenkt', () => {
  const { g, x, y } = scene();
  g.buildings = [];
  const m = g.spawnUnit('mortarteam', 1, x, y);
  const p = g.spawnUnit('pzh', 1, x, y + 60);
  const r = g.spawnUnit('mlrs', 1, x, y + 120);
  const foes = [0, 1, 2].map((k) => g.spawnUnit('rifleman', 0, x + 500 + k * 20, y));
  const ai = new AI(g, 1, 'normal');
  ai.artilleryFire({ artillery: [m, p, r], enemies: foes });
  assert.ok(m.fireTarget, 'Mörser feuert');
  assert.ok(p.fireTarget, 'Panzerhaubitze feuert (gelenkt über artilleryFire)');
  assert.ok(r.fireTarget, 'Raketenwerfer feuert');
  assert.ok(UNITS.mortarteam.weapons[0].shell, 'Mörser schießt Granaten');
});

test('Artillerie: wertgewichtete Gruppen (≥ 2 Fahrzeuge schlagen 3 Schützen), besetzte Häuser und Hochwertziele', () => {
  const { g, x, y } = scene();
  g.buildings = [];
  g.houses = [];
  const p = g.spawnUnit('pzh', 1, x, y);
  const ai = new AI(g, 1, 'normal');
  // 3 Schützen vs. 2 Panzer: die Panzergruppe hat höheren Wert und wird bevorzugt
  const inf = [0, 1, 2].map((k) => g.spawnUnit('rifleman', 0, x + 500 + k * 20, y));
  const tanks = [0, 1].map((k) => g.spawnUnit('tank', 0, x + 800 + k * 30, y));
  ai.artilleryFire({ artillery: [p], enemies: [...inf, ...tanks] });
  assert.ok(p.fireTarget, 'Ziel gesetzt');
  assert.equal(p.fireTarget.x, tanks[0].x, 'Panzergruppe hat Vorrang vor Infanteriegruppe');

  // Ohne Gruppe: feindlich besetztes Haus wird beschossen
  const house = { alive: true, team: 0, x: x + 700, y, occupants: [1, 2] };
  g.houses = [house];
  g.sees = () => true;
  g.time += ARTY_FIRE_EVERY + 1;
  ai.artilleryFire({ artillery: [p], enemies: [] });
  assert.ok(p.fireTarget, 'besetztes Haus ist Ziel');
  assert.equal(p.fireTarget.x, house.x);

  // Ohne Gruppe und Haus: einzelne gegnerische Flugabwehr (SAM) wird beschossen
  g.houses = [];
  const sam = g.spawnUnit('sam', 0, x + 900, y);
  g.time += ARTY_FIRE_EVERY + 1;
  ai.artilleryFire({ artillery: [p], enemies: [sam] });
  assert.ok(p.fireTarget, 'gesehene gegnerische SAM ist Einzelziel');
  assert.equal(p.fireTarget.x, sam.x);
});

test('Artillerie: Frontanker ignoriert Basisreserve, Stellung nach eigener Reichweite und Rückzug bei Gefahr', () => {
  const g = new Game({ seed: 7 });
  for (const u of g.units) u.alive = false;
  const ai = new AI(g, 1, 'normal');
  const home = g.mainFob(1);
  const z = g.zone;
  // Große Reserve an der Hauptstadt + kleine Frontgruppe an der Zone + sichtbare Gegner in der Zone
  for (let k = 0; k < 20; k++) g.spawnUnit('rifleman', 1, home.x + 80 + (k % 5) * 20, home.y + 80 + Math.floor(k / 5) * 20);
  for (let k = 0; k < 4; k++) g.spawnUnit('tank', 1, z.x - 100 + k * 30, z.y);
  const foe = g.spawnUnit('tank', 0, z.x, z.y);
  g.sees = () => true;

  const sp = ai.freeNear(home.x - 160, home.y + 160);
  const mortar = g.spawnUnit('mortarteam', 1, sp.x, sp.y);
  const pzh = g.spawnUnit('pzh', 1, sp.x - 40, sp.y);
  const s = ai.snapshot();
  ai.artillery(s);

  assert.equal(mortar.order.type, 'move', 'Mörser verlegt zur Front');
  assert.equal(pzh.order.type, 'move', 'Panzerhaubitze verlegt zur Front');
  const dMortar = Math.hypot(mortar.order.x - foe.x, mortar.order.y - foe.y);
  const dPzh = Math.hypot(pzh.order.x - foe.x, pzh.order.y - foe.y);
  assert.ok(dMortar > UNITS.mortarteam.minRange && dMortar < UNITS.mortarteam.range, `Mörser-Stellung in Reichweite (${Math.round(dMortar)} px)`);
  assert.ok(dPzh > UNITS.pzh.minRange && dPzh < UNITS.pzh.range, `PzH-Stellung in Reichweite (${Math.round(dPzh)} px)`);
  assert.ok(dPzh > dMortar, 'Panzerhaubitze steht weiter hinten als der Mörsertrupp');

  // Gefahr: gegnerische Bodeneinheit innerhalb Gefahrenabstand → sofortiger Rückzug & fireTarget gelöscht
  const threat = g.spawnUnit('rifleman', 0, mortar.x + 80, mortar.y);
  mortar.fireTarget = { x: foe.x, y: foe.y };
  g.time += ARTY_FIRE_EVERY + 1;
  const sDanger = ai.snapshot();
  ai.artillery(sDanger);
  assert.equal(mortar.order.type, 'move', 'Mörser weicht vor nahem Gegner zurück');
  assert.equal(mortar.fireTarget, null, 'Rückzug beendet fireTarget');
  assert.ok(Math.hypot(mortar.order.x - threat.x, mortar.order.y - threat.y) > 200, 'Rückzugspunkt entfernt sich vom Gegner');
});

