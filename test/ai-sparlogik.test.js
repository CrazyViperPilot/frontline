// KI-Sparlogik (Paket „KI-Sparlogik“): Abstimmung zwischen Armee-Sparflags (saveForJet, airportSave), Stadt-KI (aiCity, growCells,
// aiAirport), Pionieren/Kamikazedrohnen sowie Zeitlimit und Mindestarmee, damit Sparen die Bodenproduktion nie dauerhaft einfriert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { aiCity, aiAirport, cityAiMemory } from '../js/ai/cityai.js';
import { CITY } from '../js/data/city.js';
import { UNITS } from '../js/data/units.js';
import { BALANCE } from '../js/data/balance.js';
import { JET_SAVE_MIN_ARMY, JET_SAVE_MAX, JET_SAVE_PAUSE, JET_SAVE_COOLDOWN, FPV_ARMY, FPV_MONEY, SAPPER_ARMY, SAPPER_MONEY } from '../js/data/ai.js';
import { airbase } from './airbasehelp.js';
import { withValue } from './util.js';

BALANCE.slotCap = 1000;

test('jets(): Mindestarmee (JET_SAVE_MIN_ARMY) und Alarm verhindern saveForJet; cityMem.jetSave bleibt synchron', () => {
  const g = new Game({ seed: 3 });
  airbase(g);
  const ai = new AI(g, 0, 'normal');
  g.teams[0].res.money = 1000;

  // Zu wenige Kampfeinheiten → nicht sparen
  const sLow = ai.snapshot();
  sLow.combat = sLow.combat.slice(0, JET_SAVE_MIN_ARMY - 1);
  ai.jets(sLow);
  assert.equal(ai.saveForJet, false, 'unter JET_SAVE_MIN_ARMY kein Sparen');
  assert.equal(ai.cityMem.jetSave, false, 'cityMem.jetSave synchron false');

  // Genug Kampfeinheiten, aber Alarm an der Hauptstadt → nicht sparen
  const sAlarm = ai.snapshot();
  sAlarm.alarm = true;
  ai.jets(sAlarm);
  assert.equal(ai.saveForJet, false, 'bei Alarm kein Sparen');
  assert.equal(ai.cityMem.jetSave, false, 'cityMem.jetSave bei Alarm false');

  // Genug Kampfeinheiten ohne Alarm → Sparen aktiv
  const sOk = ai.snapshot();
  ai.jets(sOk);
  assert.equal(ai.saveForJet, true, 'mit genug Armee und ohne Alarm: Sparen aktiv');
  assert.equal(ai.cityMem.jetSave, true, 'cityMem.jetSave synchron true');
});

test('jets(): Spar-Zeitlimit (JET_SAVE_MAX) bricht ab und pausiert JET_SAVE_PAUSE s', () => {
  const g = new Game({ seed: 3 });
  airbase(g);
  const ai = new AI(g, 0, 'normal');
  g.teams[0].res.money = 1000;
  g.time = 100;

  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, true, 'Start der Sparphase');
  assert.equal(ai.jetSaveSince, 100);

  g.time = 100 + JET_SAVE_MAX - 1;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, true, 'kurz vor JET_SAVE_MAX noch aktiv');

  g.time = 100 + JET_SAVE_MAX;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, false, 'nach JET_SAVE_MAX abgebrochen');
  assert.equal(ai.cityMem.jetSave, false, 'cityMem.jetSave zurückgesetzt');
  assert.equal(ai.jetSaveSince, null);

  g.time = 100 + JET_SAVE_MAX + JET_SAVE_PAUSE - 1;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, false, 'während JET_SAVE_PAUSE kein neues Sparen');

  g.time = 100 + JET_SAVE_MAX + JET_SAVE_PAUSE;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, true, 'nach JET_SAVE_PAUSE neuer Sparversuch erlaubt');
});

test('aiAirport(): Bahn-Sparphase endet nach CITY.ai.airportSaveMax und pausiert CITY.ai.airportWait s', () => {
  const g = new Game({ seed: 3 });
  const c = g.city[1];
  const m = g.mainFob(1);
  const mem = cityAiMemory();
  withValue(CITY.ai, 'airportFrom', 0, () => {
    m.store.bm = CITY.ai.airportBm;
    g.teams[1].res.money = CITY.ai.airportMoney - 1;
    g.time = 200;

    aiAirport(g, c, m, 0, 2, 'normal', mem);
    assert.equal(mem.airportSave, true, 'Start der Bahn-Sparphase');
    assert.equal(mem.airportSaveSince, 200);

    g.time = 200 + CITY.ai.airportSaveMax - 1;
    aiAirport(g, c, m, 0, 2, 'normal', mem);
    assert.equal(mem.airportSave, true, 'vor Ablauf noch aktiv');

    g.time = 200 + CITY.ai.airportSaveMax;
    aiAirport(g, c, m, 0, 2, 'normal', mem);
    assert.equal(mem.airportSave, false, 'nach airportSaveMax abgebrochen');
    assert.equal(mem.airportSaveSince, null);

    g.time = 200 + CITY.ai.airportSaveMax + CITY.ai.airportWait - 1;
    aiAirport(g, c, m, 0, 2, 'normal', mem);
    assert.equal(mem.airportSave, false, 'während airportWait kein neues Sparen');

    g.time = 200 + CITY.ai.airportSaveMax + CITY.ai.airportWait;
    aiAirport(g, c, m, 0, 2, 'normal', mem);
    assert.equal(mem.airportSave, true, 'nach airportWait wieder erlaubt');
  });
});

test('aiCity(): pausiert nicht-kritischen Ausbau während jetSave/airportSave, erlaubt aber Strom und Markt', () => {
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  const m = g.mainFob(0);
  const mem = cityAiMemory();
  const issued = [];
  const origIssue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return origIssue(team, cmd);
  };

  // Genug Strom und BM, aber jetSave aktiv: kein nicht-kritischer Bau (res/com/Werke), Geld bleibt unangetastet
  g.teams[0].res.money = 1500;
  m.store.bm = 1000;
  c.stats.powerUse = 0;
  mem.jetSave = true;
  aiCity(g, 0, 'normal', mem);
  assert.equal(
    issued.filter((cmd) => cmd.type === 'city').length,
    0,
    `kein nicht-kritischer Stadtbau während jetSave: ${JSON.stringify(issued)}`,
  );
  assert.equal(g.teams[0].res.money, 1500, 'Geld bleibt erhalten');

  // Strommangel während jetSave: Kraftwerk (saveAllow) darf gebaut werden
  issued.length = 0;
  c.stats.powerUse = 200;
  aiCity(g, 0, 'normal', mem);
  const built = issued.filter((cmd) => cmd.type === 'city').map((cmd) => cmd.kind);
  assert.ok(built.includes('power'), `Kraftwerk bei Strommangel trotz jetSave erlaubt: ${built.join(', ')}`);
  assert.ok(built.every((k) => CITY.ai.saveAllow.includes(k)), `nur kritische Arten gebaut: ${built.join(', ')}`);

  // Kritischer Marktkauf (BM unter buyBmBelow) läuft trotz jetSave
  issued.length = 0;
  c.stats.powerUse = 0;
  m.store.bm = CITY.ai.buyBmBelow - 10;
  aiCity(g, 0, 'normal', mem);
  assert.ok(
    issued.some((cmd) => cmd.type === 'trade' && cmd.good === 'bm' && cmd.dir === 'buy'),
    'kritischer BM-Kauf am Markt bleibt während jetSave aktiv',
  );
});

test('aiAirport(): keine Stellplatz-Upgrades während jetSave', () => {
  const g = new Game({ seed: 3 });
  const { c, m } = airbase(g);
  const mem = cityAiMemory();
  mem.jetSave = true;
  g.teams[0].res.money = 5000;
  m.store.bm = 2000;
  c.metal = 2000;
  const issued = [];
  const origIssue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return origIssue(team, cmd);
  };
  aiAirport(g, c, m, 300, 2, 'normal', mem);
  assert.equal(
    issued.some((cmd) => cmd.type === 'cityUpgrade'),
    false,
    'kein Stellplatz-Ausbau während jetSave',
  );
});

test('sappers() und kamikaze(): respektieren saveForJet und airportSave (Angriffe bestehender FPV laufen weiter)', () => {
  const g = new Game({ seed: 7 });
  for (const u of g.units) u.alive = false;
  g.teams[1].res.money = 1e6;
  const ai = new AI(g, 1, 'normal');
  const issued = [];
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return { ok: true };
  };
  ai.pickProducer = () => ({ id: 9, team: 1, queue: [] }); // team: trainNow prüft, ob der Auftrag starten könnte
  g.city[1].popF = 200; // Einwohner für die Ausbildung
  const z = g.zone;
  const s = {
    home: true,
    ax: z.x - 800,
    ay: z.y,
    zone: z,
    combat: Array.from({ length: Math.max(FPV_ARMY, SAPPER_ARMY) }, () => ({ x: 0, y: 0 })),
    units: [{ id: 1, type: 'fpv', order: { type: 'idle' } }],
    producers: [],
    enemies: [{ id: 21, type: 'tank', x: z.x + 100, y: z.y, def: { armor: 'heavy', air: false } }],
  };
  g.teams[1].res.money = Math.max(UNITS.fpv.cost.money + FPV_MONEY, UNITS.sapper.cost.money + SAPPER_MONEY);
  g.time = 100;

  // Während saveForJet: keine Ausbildung von Pionier oder FPV, aber vorhandene FPV greift an
  ai.saveForJet = true;
  ai.sappers(s);
  ai.kamikaze(s);
  assert.equal(issued.some((c) => c.type === 'train'), false, 'keine Ausbildung während saveForJet');
  assert.deepEqual(issued, [{ type: 'attack', ids: [1], targetId: 21 }], 'vorhandene FPV greift weiter an');

  // Während airportSave: ebenfalls keine Ausbildung
  issued.length = 0;
  ai.saveForJet = false;
  ai.cityMem.airportSave = true;
  g.time = 200;
  ai.sappers(s);
  ai.kamikaze(s);
  assert.equal(issued.some((c) => c.type === 'train'), false, 'keine Ausbildung während airportSave');

  // Ohne Sparflag: beide bilden aus
  issued.length = 0;
  ai.cityMem.airportSave = false;
  g.time = 300;
  ai.sappers(s);
  ai.kamikaze(s);
  assert.ok(issued.some((c) => c.type === 'train' && c.unit === 'sapper'), 'Pionier ohne Sparflag ausgebildet');
  assert.ok(issued.some((c) => c.type === 'train' && c.unit === 'fpv'), 'FPV ohne Sparflag ausgebildet');
});

test('jets(): nach einer Jet-Bestellung pausiert das Sparen für JET_SAVE_COOLDOWN s; recon() kauft während saveForJet keine U-2', () => {
  const g = new Game({ seed: 3 });
  airbase(g);
  const ai = new AI(g, 0, 'normal');
  g.time = 500;
  g.teams[0].res.money = UNITS.f16.cost.money + CITY.ai.jetReserve + 100;
  g.city[0].metal = 1000;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, false, 'Jet bestellt, kein Sparen');

  // Direkt nach der Bestellung mit wenig Geld: Pause aktiv (Bodentruppen nachziehen)
  g.teams[0].res.money = 500;
  g.time = 500 + JET_SAVE_COOLDOWN - 1;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, false, 'während JET_SAVE_COOLDOWN kein sofortiges Weiter-Sparen');

  g.time = 500 + JET_SAVE_COOLDOWN;
  ai.jets(ai.snapshot());
  assert.equal(ai.saveForJet, true, 'nach JET_SAVE_COOLDOWN darf für den nächsten Jet gespart werden');

  // Während saveForJet kauft recon() keine U-2 (auch wenn Geld für U-2 reicht)
  g.time = Math.max(g.time, CITY.ai.reconFrom.normal + 10);
  g.spawnUnit('f16', 0, g.map.spawns[0].x, g.map.spawns[0].y);
  g.teams[0].res.money = UNITS.u2.cost.money + CITY.ai.jetReserve + 100;
  const issued = [];
  const origIssue = g.issue.bind(g);
  g.issue = (team, cmd) => {
    issued.push(cmd);
    return origIssue(team, cmd);
  };
  ai.saveForJet = true;
  ai.recon(ai.snapshot());
  assert.equal(issued.some((c) => c.type === 'train' && c.unit === 'u2'), false, 'keine U-2-Bestellung während saveForJet');
});
