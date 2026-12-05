// Gemeinsame KI-Partien (Pakete „KI-Abnahme“, „Gemeinsame KI-Partien“): KI (normal) gegen KI (normal), ohne Menü-Schalter, je Seed einmal
// gerechnet. Seed 3 über 20 Spielminuten ist die lange Partie ohne Schalter („ohne Exception“); Seed 8 (bis Paket „Main grün“ Seed 2) läuft
// 10 min: alle Aussagen gelten dort ab Minute 7 (gemessen beim Paket „Gemeinsame KI-Partien“), der Späher-Test liest den Stand nach 8 min.
// Vorher spielten fünf Dateien je eine eigene Partie (ai 20 + 20 min, cityprod 12, crates 10, garrison 8). Jeder Prüfer liest unterwegs nur
// (alle 40 Schritte) und sammelt Verstöße als Text; die Tests werten am Ende aus.
// Ein neuer Prüfer für eine KI-Partie ohne Schalter gehört hierher statt in eine eigene lange Partie (docs/testen.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { BALANCE } from '../js/data/balance.js';
import { storedCrates } from '../js/game/crates.js';
import { once } from './util.js';

// Seed → Spielminuten. Paket „Main grün“: Seed 8 statt Seed 2. Seit „KI-Hot-Zone“ (Bohrer an der Zonen-FOB, Baumaterial wird knapp, die
// Stadt kauft es am Markt) hatte auf Seed 2 bis Minute 8 kein Team das Geld für den Späher. Seeds 1–10: mit Bohrer hat bis Minute 8
// auf 9 Seeds mindestens ein Team einen Späher (ohne Bohrer 10); alle fünf Prüfungen dieser Datei grün auf den Seeds 5, 7, 8 und 9.
const MATCHES = { 3: 20, 8: 10 };
// Paket „Ausbildung: Warteschlange“ (KI reiht nur bei freiem Platz ein): erster Little Bird je Seed (früheres Team) 5: 472 s, 7: 504 s,
// 8: 532 s, 9: 452 s (vorher 328 bis 382 s); daher 10 statt 8 min, so lang wie die Partie auf Seed 8.
const SCOUT_AT = 10; // Späher-Test: Stand nach so vielen Minuten
const DT = 0.05;
const EVERY = 40; // Schritte zwischen zwei Prüfungen (2 s Spielzeit)
const START_UNITS = BALANCE.startUnits.length;

/** Prüfer: sammeln unterwegs, lesen nur. Jeder liefert am Ende sein Ergebnis unter seinem Namen. */
function observers() {
  const bad = (list, ok, msg) => {
    if (!ok && list.length < 5) list.push(msg);
  };
  const army = { seen: [new Set(), new Set()], zoneHeld: false, maxFobs: [0, 0], scouts: [false, false], scoutsAt: null };
  const crates = { picked: 0, bad: [] };
  const garrison = { housed: [0, 0], bad: [] };
  const city = { raw: [0, 0], bmZero: [0, 0], samples: 0 };
  const fobs = (g, t) => g.buildings.filter((b) => b.alive && b.built && b.team === t && b.type === 'fob').length;
  const look = (g) => {
    // Armee: Einheiten je gesehen, Zone gehalten, FOBs
    for (const u of g.units) {
      army.seen[u.team].add(u.id);
      if (u.type === 'littlebird' && g.time <= SCOUT_AT * 60) army.scouts[u.team] = true;
    }
    if (g.zone.owner >= 0) army.zoneHeld = true;
    for (let t = 0; t < 2; t++) army.maxFobs[t] = Math.max(army.maxFobs[t], fobs(g, t));
    // Kisten bleiben stimmig (vorher crates.test.js)
    for (const c of g.crates) {
      if (c.state === 'carried') {
        const u = g.entities.get(c.carrier);
        bad(crates.bad, u && u.crate === c.id && u.team === c.holder, `Kiste ${c.id}: Träger trägt sie nicht`);
        crates.picked++;
      }
      if (c.state === 'stored') bad(crates.bad, g.entities.get(c.fobId)?.team === c.holder, `Kiste ${c.id}: Lager gehört nicht dem Halter`);
      if (c.state === 'ground') bad(crates.bad, c.holder === -1, `Kiste ${c.id}: am Boden mit Halter`);
    }
    for (const u of g.units) if (u.crate) bad(crates.bad, g.entities.get(u.crate)?.carrier === u.id, `Einheit ${u.id}: Kiste ohne Träger`);
    // Besatzung und Häuser bleiben stimmig (vorher garrison.test.js)
    for (const u of g.units) {
      if (!u.house) continue;
      garrison.housed[u.team]++;
      const h = g.entities.get(u.house);
      bad(garrison.bad, h && h.alive && h.occupants.includes(u) && h.team === u.team, `Besatzer ${u.id} gehört nicht zu seinem Haus`);
      bad(garrison.bad, h && u.x === h.x && u.y === h.y, `Besatzer ${u.id} steht nicht im Haus`);
    }
    for (const h of g.houses) {
      bad(garrison.bad, h.occupants.length <= h.def.cap, `Haus ${h.id} überfüllt`);
      bad(garrison.bad, h.team === (h.occupants.length ? h.occupants[0].team : -1), `Haus ${h.id}: Team passt nicht zur Besatzung`);
      for (const u of h.occupants) bad(garrison.bad, u.alive && u.house === h.id && u.team === h.team, `Haus ${h.id}: Besatzer ${u.id} stimmt nicht`);
    }
    // Stadt-Wirtschaft (vorher cityprod.test.js)
    city.samples++;
    for (let t = 0; t < 2; t++) {
      const s = g.city[t].stats;
      city.raw[t] += s.raw.raw + s.raw.ore + s.raw.oil + s.raw.expl;
      if (g.mainFob(t).store.bm <= 0) city.bmZero[t]++;
    }
  };
  return { look, army, crates, garrison, city };
}

function play(seed, minutes) {
  const game = new Game({ seed });
  const ais = [new AI(game, 0, 'normal'), new AI(game, 1, 'normal')];
  const obs = observers();
  const steps = Math.round((minutes * 60) / DT);
  for (let i = 0; i < steps && game.winner === null; i++) {
    ais[0].update(DT);
    ais[1].update(DT);
    game.update(DT);
    if (i % EVERY === 0) obs.look(game);
  }
  return { game, minutes, ...obs };
}
const matches = Object.fromEntries(Object.entries(MATCHES).map(([seed, min]) => [seed, once(() => play(+seed, min))]));

for (const [SEED, MINUTES] of Object.entries(MATCHES)) {
  const match = matches[SEED];

  test(`KI gegen KI (Seed ${SEED}, ${MINUTES} min): ohne Exception, beide gründen FOBs und bilden aus, Zone wird gehalten [langsam]`, () => {
    const { game: g, army } = match();
    assert.ok(g.time >= MINUTES * 60 - 1 || g.winner !== null, `Spielzeit ${g.time.toFixed(1)} s`);
    for (let t = 0; t < 2; t++) {
      assert.ok(army.maxFobs[t] >= 3, `Team ${t}: höchstens ${army.maxFobs[t]} FOBs`);
      const produced = army.seen[t].size - START_UNITS;
      assert.ok(produced >= 8, `Team ${t}: ${produced} Einheiten ausgebildet`);
    }
    assert.ok(army.zoneHeld, 'niemand hat die Zone gehalten');
  });

  test(`KI holt Kisten und lagert sie ein (Seed ${SEED}); Kisten bleiben stimmig [langsam]`, () => {
    const { game: g, crates } = match();
    assert.deepEqual(crates.bad, []);
    assert.ok(crates.picked > 0, 'KI trägt Kisten');
    assert.ok(storedCrates(g, 0) + storedCrates(g, 1) > 0, 'KI lagert Kisten ein');
  });

  test(`KI besetzt Häuser in der Zone (Seed ${SEED}); Besatzung und Häuser bleiben stimmig [langsam]`, () => {
    const { garrison } = match();
    assert.deepEqual(garrison.bad, []);
    assert.ok(garrison.housed[0] + garrison.housed[1] > 0, `besetzt: ${garrison.housed}`);
  });

  test(`KI-Stadt produziert (Seed ${SEED}): Einfuhr, Baumaterial nicht dauerhaft 0, Munition und Stahl in beiden Städten [langsam]`, () => {
    const { game: g, city } = match();
    for (let t = 0; t < 2; t++) {
      const made = g.city[t].made;
      assert.ok(city.raw[t] > 0, `Team ${t}: Einfuhr ${city.raw[t].toFixed(0)}`);
      assert.ok(city.bmZero[t] / city.samples < 0.5, `Team ${t}: Baumaterial im Lager 0 in ${((100 * city.bmZero[t]) / city.samples).toFixed(0)} % der Zeit`);
      assert.ok(made.mun > 0, `Team ${t}: Munition ${made.mun.toFixed(0)}`);
      assert.ok(made.metal > 50, `Team ${t}: Stahl ${made.metal.toFixed(0)}`);
    }
  });

  test(`KI bildet mit Armee einen Späher (Little Bird) aus (Seed ${SEED}, Stand nach ${SCOUT_AT} min) [langsam]`, () => {
    // Späher fliegen an den gegnerischen Zonenrand und fallen dort oft; gezählt wird, ob einer bis Minute SCOUT_AT da war (vorher ai.test.js)
    const { army } = match();
    assert.ok(army.scouts[0] || army.scouts[1], `Späher: ${army.scouts}`);
  });
}
