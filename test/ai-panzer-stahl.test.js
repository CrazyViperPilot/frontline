// Paket „KI-Panzer und Stahl“: geldgewichtetes counterBase, Mindest-Panzerkern (TANK_MIN_SHARE) in counterMix,
// Stahl-Reservierung in produce() (SAVE_STEEL_DEFICIT) und proaktiver Stahlwerksbau (CITY.ai.lowMetal).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { aiNeed } from '../js/ai/city/need.js';
import { UNITS } from '../js/data/units.js';
import { CITY } from '../js/data/city.js';
import { BALANCE } from '../js/data/balance.js';
import { MIX, SHARE_CAP, TANK_MIN_SHARE, SAVE_STEEL_DEFICIT } from '../js/data/ai.js';

BALANCE.slotCap = 1000;

const foe = (type, extra = {}) => ({ type, def: UNITS[type], ...extra });
const own = (type, extra = {}) => ({ type, def: UNITS[type], order: { type: 'idle' }, ...extra });
const sumOf = (mix) => Object.values(mix).reduce((a, v) => a + v, 0);

test('counterBase(): gewichtet nach Geldwert statt Kopfzahl (viele billige Schützen zerdrücken Panzer nicht)', () => {
  const g = new Game({ seed: 3 });
  const ai = new AI(g, 1, 'normal');
  // 12 Schützen (12 × 60 = 720) + 2 SPz (2 × 450 = 900) + 1 KPz (1000): Kopfzahl wäre nur 20 % gepanzert, Geldwert ist 72,5 % gepanzert
  const enemies = [...Array(12).fill(foe('rifleman')), foe('ifv'), foe('ifv'), foe('tank')];
  const base = ai.counterBase({ enemies });
  assert.ok(base.tank > MIX.tank, `Panzeranteil ${base.tank.toFixed(3)} soll über MIX.tank (${MIX.tank}) steigen`);
  assert.ok(base.at > MIX.at, `PAK-Anteil ${base.at.toFixed(3)} soll über MIX.at (${MIX.at}) steigen`);
  assert.ok(base.rifleman < MIX.rifleman, 'Schützenanteil sinkt gegen hohen Panzer-Geldwert');

  // Reine Infanterie vs. reine Panzer bleibt klar getrennt
  const inf = ai.counterBase({ enemies: Array(10).fill(foe('rifleman')) });
  const arm = ai.counterBase({ enemies: Array(10).fill(foe('tank')) });
  assert.ok(arm.tank > inf.tank && arm.at > inf.at, 'reine Panzer → mehr KPz und PAK als gegen reine Infanterie');
  assert.ok(inf.rifleman > arm.rifleman, 'reine Infanterie → mehr Schützen');
});

test('counterMix(): schützt TANK_MIN_SHARE auch bei vielen Sonderzielen (SHARE_CAP) und reiner Gegner-Infanterie', () => {
  const g = new Game({ seed: 7 });
  const ai = new AI(g, 1, 'normal');
  const enemies = [
    ...Array(20).fill(foe('rifleman')),
    ...Array(20).fill(foe('gunship')),
    foe('sam', { house: 1 }),
  ];
  const units = [...Array(30).fill(own('rifleman')), ...Array(6).fill(own('ifv')), own('littlebird')];
  const mix = ai.counterMix({
    enemies,
    units,
    combat: Array.from({ length: 16 }, () => ({ x: 0, y: 0 })),
  });
  assert.ok(mix.tank >= TANK_MIN_SHARE - 1e-9, `Panzeranteil ${mix.tank} ≥ TANK_MIN_SHARE (${TANK_MIN_SHARE})`);
  assert.ok(Math.abs(sumOf(mix) - 1) < 1e-9, `Gesamtsumme ${sumOf(mix)} = 1`);
  const special = Object.keys(mix).filter((u) => !['rifleman', 'at', 'ifv', 'tank'].includes(u));
  const sumSpecial = special.reduce((a, u) => a + mix[u], 0);
  assert.ok(sumSpecial <= SHARE_CAP + 1e-9, `Sonderziele ${sumSpecial} ≤ SHARE_CAP`);

  // Auch ohne Sonderziele (extra = 0) bleibt der Panzerkern erhalten
  const pureInf = ai.counterMix({ enemies: Array(12).fill(foe('rifleman')), units: [], combat: [] });
  assert.ok(pureInf.tank >= TANK_MIN_SHARE - 1e-9, `ohne Sonderziele: Panzeranteil ${pureInf.tank} ≥ TANK_MIN_SHARE`);
  assert.ok(Math.abs(sumOf(pureInf) - 1) < 1e-9, 'Summe bleibt 1');
});

test('produce(): Stahl-Reservierung schützt Stahlpuffer vor billigeren Fahrzeugen, lässt 0-Stahl-Infanterie aber weiter ausbilden', () => {
  const g = new Game({ seed: 3 });
  const ai = new AI(g, 0, 'normal');
  const t = 0;
  g.teams[t].res.money = 5000;
  g.city[t].metal = CITY.metalCost.ifv + 30; // 150 Stahl: reicht für SPz (120) und Aufklärer (30), nicht für KPz (250)

  const snap = ai.snapshot();
  assert.ok(snap.producers.some((b) => b.produces.includes('rifleman')), 'Kaserne vorhanden');
  assert.ok(snap.producers.some((b) => b.produces.includes('tank')), 'Fabrikhalle vorhanden');

  const trained = [];
  const origIssue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    if (cmd.type === 'train') trained.push(cmd.unit);
    return origIssue(team, cmd);
  };

  // 11 Einheiten ohne KPz (Aufklärer schon vorhanden) → KPz hat klar das höchste Defizit (> SAVE_STEEL_DEFICIT)
  const units = [
    ...Array.from({ length: 5 }, () => own('rifleman')),
    ...Array.from({ length: 3 }, () => own('at')),
    ...Array.from({ length: 2 }, () => own('ifv')),
    own('scout'),
  ];
  const s = {
    ...snap,
    engineers: [own('engineer')],
    trucks: [own('truck'), own('truck'), own('truck')],
    helis: [],
    units,
    combat: units,
    enemies: [],
  };
  ai.produce(s);

  const vehiclesTrained = trained.filter((u) => (CITY.metalCost[u] ?? 0) > 0);
  const infantryTrained = trained.filter((u) => (CITY.metalCost[u] ?? 0) === 0);
  assert.equal(vehiclesTrained.length, 0, `keine stahlpflichtigen Fahrzeuge bei KPz-Stahlmangel, bekam: ${vehiclesTrained.join(', ')}`);
  assert.ok(infantryTrained.length > 0, 'Infanterie (0 Stahl) darf weiter ausbilden');
  assert.equal(ai.cityMem.steelWant?.amount, CITY.metalCost.tank, 'Stahlbedarf für KPz am Markt gemerkt');

  // Sobald genug Stahl da ist, wird der KPz ausgebildet
  trained.length = 0;
  g.city[t].metal = CITY.metalCost.tank + 50;
  ai.produce(s);
  assert.ok(trained.includes('tank'), `mit genug Stahl wird ein KPz ausgebildet, bekam: ${trained.join(', ')}`);
});

test('produce(): bei kleinem Defizit (≤ SAVE_STEEL_DEFICIT) dürfen günstigere Fahrzeuge den vorhandenen Stahl nutzen', () => {
  const g = new Game({ seed: 3 });
  const ai = new AI(g, 0, 'normal');
  const t = 0;
  g.teams[t].res.money = 5000;
  g.city[t].metal = CITY.metalCost.ifv; // 120 Stahl: reicht für SPz, nicht für KPz (250)

  const snap = ai.snapshot();
  const trained = [];
  const origIssue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    if (cmd.type === 'train') trained.push(cmd.unit);
    return origIssue(team, cmd);
  };

  ai.counterMix = () => ({ tank: 0.4, ifv: 0.35, rifleman: 0.25 });
  const s = {
    ...snap,
    engineers: [own('engineer')],
    trucks: [own('truck'), own('truck'), own('truck')],
    helis: [],
    units: [],
    combat: [],
    enemies: [],
  };
  assert.ok(0.4 <= SAVE_STEEL_DEFICIT);
  ai.produce(s);
  assert.ok(trained.includes('ifv'), `bei kleinem KPz-Defizit darf SPz ausbilden, bekam: ${trained.join(', ')}`);
});

test('CITY.ai.lowMetal: liegt über Startstahl, damit die Stadt-KI früh ein Stahlwerk baut', () => {
  assert.ok(CITY.ai.lowMetal > CITY.startMetal, `lowMetal (${CITY.ai.lowMetal}) > startMetal (${CITY.startMetal})`);
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  // Nach dem ersten BM-Werk (und vorhandenen Ausbildungsgebäuden) fordert aiNeed bei Startstahl sofort ein Stahlwerk an
  const need = aiNeed(g, c, { bm: 1, barracks: 1, factory: 1, heliport: 2 });
  assert.equal(need, 'steel', `erwartet steel bei Startstahl ${c.metal} < lowMetal ${CITY.ai.lowMetal}, bekam ${need}`);
});
