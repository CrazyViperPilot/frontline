import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { UNITS } from '../js/data/units.js';
import { once } from './util.js';

BALANCE.slotCap = 1000; // diese Tests prüfen nicht das Einheitenlimit (siehe economy.test.js)
const DT = 0.05;
const START_UNITS = BALANCE.startUnits.length;
const mine = (game, team, type, built = true) =>
  game.buildings.filter((b) => b.alive && b.team === team && b.type === type && (!built || b.built));

/**
 * Gemeinsamer Lauf: KI (normal) allein auf Seed 7, SOLO_MIN Spielminuten; daran lesen die Tests „KI allein“ und „Mörser“ (vorher 10 und
 * 12 min). Gemessen beim Paket „Gemeinsame KI-Partien“: 3 FOBs, eine in der Zone, Front-Lager gefüllt und zwei Mörser an der Zonen-FOB ab
 * Minute 4; 6 min lassen 2 min Reserve. Paket „Werkstatt“ (eigene Fahrzeuge fahren durch die Werkstattreihe der Fabrikhalle, andere Wege):
 * vorher stand der zweite Mörser genau bei 6:00 (keine Reserve mehr), danach bei 9:00; 10 min lassen 1 min Reserve.
 */
const SOLO_MIN = 10;
const soloSeed7 = once(() => {
  const game = new Game({ seed: 7 });
  const ai = new AI(game, 1, 'normal');
  for (let i = 0; i < (SOLO_MIN * 60) / DT; i++) {
    ai.update(DT);
    game.update(DT);
  }
  const fobs = mine(game, 1, 'fob');
  const z = game.zone;
  const end = {
    time: game.time,
    fobs: fobs.length,
    zoneR: z.r,
    nearest: Math.min(...fobs.map((f) => Math.hypot(f.x - z.x, f.y - z.y))),
    engineer: game.units.some((u) => u.alive && u.team === 1 && u.type === 'engineer'),
    main: !!game.mainFob(1),
    frontBm: fobs.filter((f) => !f.main).some((f) => f.store.bm > 100),
    units: game.units.filter((u) => u.alive && u.team === 1).length,
    onlyMainTrains: game.buildings.every((b) => b.main || b.produces.length === 0),
  };
  return { game, ai, end };
});

test(`KI allein (Seed 7): nach ${SOLO_MIN} min ≥ 3 FOBs, eine FOB in der Zone, Front-Lager gefüllt, Hauptstadt bildet aus [langsam]`, () => {
  const s = soloSeed7().end;
  assert.ok(s.time >= SOLO_MIN * 60 - 1, `Spielzeit ${s.time.toFixed(1)} s`);
  assert.ok(s.fobs >= 3, `fertige FOBs: ${s.fobs}`);
  assert.ok(s.nearest <= s.zoneR, `nächste FOB ${s.nearest.toFixed(0)} px von der Zonenmitte`);
  assert.ok(s.engineer, 'Baufahrzeug lebt');
  assert.ok(s.main, 'Hauptstadt lebt');
  assert.ok(s.frontBm, 'LKW haben Baumaterial an die Front gebracht');
  assert.ok(s.units > START_UNITS, 'Einheiten ausgebildet');
  // kein Förderanlagen-Gebäude und nur die Hauptstadt bildet aus
  assert.ok(s.onlyMainTrains);
});

// KI gegen KI ohne Schalter (Seeds 3 und 8) und der Späher-Test: gemeinsame Partien in test/ki-partie.test.js

test('KI: leicht und schwer laufen ohne Exception (gegeneinander) [langsam]', () => {
  const game = new Game({ seed: 3 });
  const ais = [new AI(game, 0, 'easy'), new AI(game, 1, 'hard')];
  for (let i = 0; i < Math.round((6 * 60) / DT); i++) {
    for (const ai of ais) ai.update(DT);
    game.update(DT);
  }
  assert.ok(game.time >= 6 * 60 - 1 || game.winner !== null);
});

test('KI ersetzt ein verlorenes Baufahrzeug', () => {
  const game = new Game({ seed: 7 });
  const ai = new AI(game, 1, 'normal');
  const run = (sec) => {
    for (let i = 0; i < Math.round(sec / DT); i++) {
      ai.update(DT);
      game.update(DT);
    }
  };
  run(120);
  const eng = () => game.units.filter((u) => u.alive && u.team === 1 && u.type === 'engineer');
  for (const u of eng()) u.hp = 0; // alle Baufahrzeuge fallen
  run(90);
  assert.ok(eng().length >= 1, 'kein Ersatz-Baufahrzeug ausgebildet');
});

test('KI-Mischung: gegen Gepanzerte mehr PAK/Panzer, gegen Infanterie mehr Schützen; ohne Sicht Grundmischung', () => {
  const game = new Game({ seed: 3 });
  const ai = new AI(game, 1, 'normal');
  const foes = (types) => ({ enemies: types.map((type) => ({ def: UNITS[type] })) });
  const inf = ai.counterMix(foes(Array(10).fill('rifleman')));
  const arm = ai.counterMix(foes(Array(10).fill('tank')));
  assert.ok(arm.at > inf.at && arm.tank > inf.tank, 'gepanzert → mehr PAK und Panzer');
  assert.ok(inf.rifleman > arm.rifleman, 'Infanterie → mehr Schützen');
  const few = ai.counterMix(foes(['tank', 'tank']));
  assert.equal(few.at, 0.2, 'zu wenig gesehen → Grundmischung');
});

test('KI: Besatzung schickt einen Überfall auf eine gemerkte gegnerische FOB (schwer, Seed 1) [langsam]', () => {
  // Die KI hält die Zone allein; danach steht eine gegnerische FOB abseits der Zone, die sie schon gesehen hat.
  const game = new Game({ seed: 1 });
  const ai = new AI(game, 1, 'hard');
  const run = (sec, stop = () => false) => {
    for (let i = 0; i < sec / DT && !stop(); i++) {
      ai.update(DT);
      game.update(DT);
    }
  };
  run(5 * 60);
  const z = game.zone;
  let fob = null;
  for (let k = 0; k < 16 && !fob; k++) {
    const a = (k * Math.PI) / 8;
    const p = game.canPlace(0, 'fob', z.x + Math.cos(a) * (z.r + 600), z.y + Math.sin(a) * (z.r + 600));
    if (p.ok) fob = game.spawnBuilding('fob', 0, p.cx, p.cy, { built: true });
  }
  assert.ok(fob, 'Platz für die gegnerische FOB');
  ai.seenFobs.set(fob.id, fob);
  // Seit „KI-Manöver und Flanken“ kann schon ein Überfall auf einen Stadtrand laufen; die gemerkte FOB geht vor (updateRaid).
  run(5 * 60, () => ai.raid && ai.raid.ids.size > 0 && ai.raid.targetId === fob.id);
  assert.ok(ai.raid && ai.raid.ids.size > 0, 'kein Überfall gestartet');
  assert.equal(ai.raid.targetId, fob.id);
});

test('KI: Gruppen-Rückzug bei klarer Unterlegenheit (schwer, Seed 1, 20 min) und Sperre der Angriffsbefehle [langsam]', () => {
  const game = new Game({ seed: 1 });
  const ais = [new AI(game, 0, 'hard'), new AI(game, 1, 'hard')];
  let fell = false;
  for (let i = 0; i < (20 * 60) / DT && game.winner === null && !fell; i++) {
    for (const ai of ais) ai.update(DT);
    game.update(DT);
    fell = ais.some((ai) => ai.fallbackUntil > game.time);
  }
  assert.ok(fell, 'kein Rückzug ausgelöst');
});

// Paket „Ausbildung: Warteschlange“: Mit der einspurigen Fabrikhalle kommt das zweite Baufahrzeug später, der zweite Mörser an der
// Zonen-FOB stand gemessen bei Minute 13 (vorher 6). Der Test setzt den gemeinsamen Lauf (Endstand schon gelesen) bis MORTAR_MIN fort.
const MORTAR_MIN = 15;
test(`KI: Zonen-FOB bekommt zwei Mörser (Seed 7, ${MORTAR_MIN} min) [langsam]`, () => {
  const { game, ai } = soloSeed7(); // gemeinsamer Lauf Seed 7, ab dem Endstand weiter
  // bis MORTAR_MIN oder bis zum Sieg: danach steht die Spielzeit (Paket STYLE: die Persönlichkeit Aggressor gewinnt allein bei 13 min)
  while (game.time < MORTAR_MIN * 60 && game.winner === null) {
    ai.update(DT);
    game.update(DT);
  }
  const zf = ai.snapshot().zoneFob;
  assert.ok(zf, 'keine Zonen-FOB');
  const near = game.buildings.filter((b) => b.alive && b.team === 1 && b.type === 'mortar' && Math.hypot(b.x - zf.x, b.y - zf.y) < BALANCE.fob.buildRadius);
  assert.ok(near.length >= 2, `Mörser an der Zonen-FOB: ${near.length}`);
});

test('KI-Schwierigkeit über Verhalten: leicht ohne Späher/Konter/Überfall/Rückzug, schwer ohne Einkommensbonus', () => {
  const d = BALANCE.difficulty;
  assert.deepEqual([d.easy.scout, d.easy.counter, d.easy.raid, d.easy.fallback], [false, false, false, false]);
  assert.deepEqual([d.normal.scout, d.normal.counter, d.normal.raid, d.normal.fallback], [true, true, false, false]);
  assert.deepEqual([d.hard.scout, d.hard.counter, d.hard.raid, d.hard.fallback], [true, true, true, true]);
  assert.equal(d.hard.incomeMult, 1);
});

test('KI meldet ihr Team über game.issue an (setDifficulty) und führt die Stadt-Buchhaltung selbst (seit v5.58)', () => {
  const g = new Game({ seed: 3 });
  assert.equal(g.teams[1].isAI, false);
  const ai = new AI(g, 1, 'easy');
  assert.equal(g.teams[1].isAI, true);
  assert.equal(g.teams[1].incomeMult, BALANCE.difficulty.easy.incomeMult);
  assert.equal(g.issue(0, { type: 'setDifficulty', difficulty: 'unbekannt' }).ok, false);
  for (let i = 0; i < 20 * 60; i++) {
    g.update(DT);
    ai.update(DT);
  }
  assert.ok(ai.cityMem.turn > 0, 'Ausbautakte zählen in der KI');
  for (const k of ['aiTurn', 'raidTimer', 'defendAt']) assert.equal(g.city[1][k], undefined, `${k} nicht im Stadtzustand`);
});

test('Debug-Befehl nur mit debug im Spiel: Geld und festes Wetter (seit v5.58)', () => {
  const off = new Game({ seed: 3 });
  const m0 = off.teams[0].res.money;
  assert.equal(off.issue(0, { type: 'debug', money: 1000 }).ok, false);
  assert.equal(off.teams[0].res.money, m0);
  const g = new Game({ seed: 3, debug: true, weather: 'summer' });
  assert.ok(g.issue(0, { type: 'debug', money: 1000 }).ok);
  assert.equal(g.teams[0].res.money, m0 + 1000);
  assert.equal(g.issue(0, { type: 'debug', weather: 'hagel' }).ok, false);
  assert.equal(g.issue(0, { type: 'debug', weather: 'fog' }).ok, false, 'Nebel als Wetter gibt es nicht mehr');
  assert.ok(g.issue(0, { type: 'debug', weather: 'snow', hold: true }).ok);
  assert.equal(g.weather.kind, 'snow');
  assert.equal(g.weather.next, Infinity);
});
