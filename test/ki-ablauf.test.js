// Ablauf der KI (Paket „Schutz“): sichert Befehlsfolge, Phasen, Zufallsverbrauch, Gedächtnis, Stadt-Takt und Strategie der KI vor
// Umbauten, die verhaltensgleich sein müssen (P2 Straßentransport, P3 Zellprüfung, P4 Gedächtnis-Register, P5 Phasentabelle; Bericht
// docs/superpowers/plans/ki-perf/Schutz.md). Ergänzt golden.test.js (nur stateSum) um das, was dort nicht sichtbar ist: welche KI in
// welcher Phase welchen Befehl mit welchem Ergebnis gibt, wie viele Zufallszahlen jede Phase zieht und wie sich ihr Gedächtnis ändert.
//
// Referenzwerte neu setzen (nur bei einer gewollten Verhaltensänderung, im Commit begründen):
//   KIABLAUF=print node --test --test-name-pattern=Referenz test/ki-ablauf.test.js
// und die ausgegebenen Zeilen in REF unten ersetzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { CITY } from '../js/data/city.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { stateSum } from '../js/game/replay.js';
import {
  install, rec, newLog, run, roundtrip, summary, firstDiff, digest, stateDigest, memoryDigest, memoryOf, HEAD, PHASES, DT,
} from './kiablaufhelp.js';

install();
const PRINT = process.env.KIABLAUF === 'print';
const STEPS = (s) => Math.round(s / DT);
/** Alle Startmenü-Schalter wie im Menü (BALANCE.menuDefaults), außer Eroberung und Gegnerzahl (je Fall). */
const ALL = { weather: 'random', research: true, river: true, buildRules: true };

/** Neue Partie mit Aufzeichnung: Klassisch (2 Teams) oder Eroberung (so viele Teams wie Stufen), jede Stufe eine KI. */
function start({ seed, cq = false, diffs }) {
  const game = new Game({ seed, ...ALL, ...(cq ? { conquest: true, players: diffs.length } : {}) });
  rec.log = newLog();
  const ais = diffs.map((d, team) => new AI(game, team, d));
  return { game, ais, log: rec.log };
}

/** Erwartete Phasenfolge eines Denkschritts (Text wie log.orders). */
const ORDER = [...HEAD, ...PHASES].join(' ');

// ---- Struktur: ohne Referenzzahlen, schnell (laufen im Deploy-Tor) ---------------------------------------------------------

test('Denkschritt: Stadt (Überfall, Abwehr, Takt) → Lagebild → Strategie → 51 Fachmethoden, jede genau einmal und in fester Folge', () => {
  for (const sc of [{ seed: 3, diffs: ['normal', 'hard'] }, { seed: 7, cq: true, diffs: ['easy', 'normal', 'hard', 'normal'] }]) {
    const { game, ais, log } = start(sc);
    run(game, ais, STEPS(12));
    rec.log = null;
    assert.equal(PHASES.length, 51);
    assert.ok(log.orders.length >= sc.diffs.length * 4, 'jede KI hat mehrmals gedacht');
    for (const o of log.orders) assert.equal(o, ORDER, `Seed ${sc.seed}: Phasenfolge`);
    // Befehle im Denkschritt gehören dem denkenden Team; außerhalb nur die Markierung als KI (setDifficulty im Konstruktor)
    for (const c of log.cmds) {
      assert.ok(!c[2].includes('@'), `Befehl ${c[4]} für ein fremdes Team in Phase ${c[2]}`);
      if (c[2] === 'aussen') assert.equal(c[4], 'setDifficulty');
      else assert.ok([...HEAD, ...PHASES].includes(c[2]), `Phase ${c[2]}`);
    }
  }
});

test('Stadt-Takt: aiCity läuft genau dann, wenn cityTimer den Takt erreicht, und setzt ihn auf 0; sonst wächst er um den Denktakt', () => {
  // Schwer auf Team 1 und 3: Startversatz 5·1/4 und 5·3/4 s ist kein Vielfaches des Denktakts (1 s), der Takt wird überschritten.
  // Nur dann unterscheidet sich „auf 0 setzen“ (heute) von „um den Takt verringern“.
  const sc = { seed: 11, cq: true, diffs: ['normal', 'hard', 'easy', 'hard'] };
  const { game, ais, log } = start(sc);
  // prio('city') wird in think vor strategize gelesen: es gilt der Wert nach dem vorigen Denkschritt desselben Teams
  const lastPrio = new Map();
  let over = 0;
  run(game, ais, STEPS(40));
  rec.log = null;
  const per = new Map();
  for (const [step, team, ran, before, after, , , , prio] of log.thinks) {
    const ai = ais[team];
    const need = CITY.ai.interval[ai.difficulty] / (lastPrio.get(team)?.city ?? 1);
    const reached = before + ai.cfg.think >= need;
    assert.equal(ran, reached ? 1 : 0, `Schritt ${step}, Team ${team}: aiCity läuft genau bei erreichtem Takt`);
    assert.equal(after, reached ? 0 : before + ai.cfg.think, `Schritt ${step}, Team ${team}: cityTimer`);
    lastPrio.set(team, prio);
    per.set(team, (per.get(team) ?? 0) + ran);
    if (ran && before + ai.cfg.think > need) over++;
  }
  assert.ok(over > 0, 'mindestens ein Stadt-Takt mit Überschreitung (Rest verfällt)');
  for (const ai of ais) assert.ok(per.get(ai.team) >= 2, `Team ${ai.team} (${ai.difficulty}): Stadt-KI lief mehrmals`);
  // Startversatz: Team t beginnt bei interval·t/n (ai.js), die Stadt-Takte der Teams fallen nicht zusammen
  const first = sc.diffs.map((_, t) => log.thinks.find((x) => x[1] === t)[3]);
  assert.deepEqual(first, sc.diffs.map((d, t) => (CITY.ai.interval[d] * t) / sc.diffs.length));
});

test('Denktakt in Browser-Reihenfolge: jede KI denkt im Takt ihrer Stufe, alle im ersten Schritt, nie zweimal im selben Schritt', () => {
  const { game, ais, log } = start({ seed: 3, cq: true, diffs: ['easy', 'normal', 'hard', 'normal'] });
  run(game, ais, STEPS(20));
  rec.log = null;
  for (const ai of ais) {
    const steps = log.thinks.filter((t) => t[1] === ai.team).map((t) => t[0]);
    assert.equal(steps[0], 1, `Team ${ai.team}: erster Denkschritt sofort`);
    assert.equal(new Set(steps).size, steps.length);
    const gaps = steps.slice(1).map((s, i) => s - steps[i]);
    // erster Abstand: Versatz je Team (timer = think·(1 + team/n), ai.js); danach genau der Denktakt der Stufe
    assert.ok(gaps[0] <= STEPS(ai.cfg.think), `Team ${ai.team}: erster Abstand ${gaps[0]}`);
    assert.deepEqual(new Set(gaps.slice(1)), new Set([STEPS(ai.cfg.think)]), `Team ${ai.team} (${ai.difficulty}): Abstände ${gaps}`);
  }
});

test('Aufzeichner erkennt Abweichungen: gleicher Lauf gleich, ein Zufallszug oder ein Gedächtniswert mehr fällt sofort auf', () => {
  const play = (poke) => {
    const { game, ais, log } = start({ seed: 3, diffs: ['normal', 'normal'] });
    run(game, ais, STEPS(6));
    poke?.(ais);
    run(game, ais, STEPS(6));
    rec.log = null;
    return log;
  };
  const a = play();
  const b = play();
  assert.deepEqual(summary(b), summary(a), 'Determinismus: zweimal derselbe Lauf');
  const r = play((ais) => ais[0].rng.next());
  const dr = firstDiff(r.thinks, a.thinks);
  assert.ok(dr && dr.a[0] > STEPS(6), 'zusätzlicher Zufallszug: Abweichung erst nach dem Eingriff');
  const m = play((ais) => (ais[1].memo.probe = 1e9)); // Sperre bis weit nach Spielende: prune lässt sie stehen
  const dm = firstDiff(m.thinks, a.thinks);
  assert.ok(dm && dm.a[0] > STEPS(6) && dm.a[1] === 1, 'Gedächtniswert: Abweichung im nächsten Denkschritt von Team 1');
});

test('Aufzeichner verändert das Spiel nicht: mit und ohne Aufzeichnung dieselbe stateSum, derselbe Zufall, dasselbe Gedächtnis', () => {
  const play = (record) => {
    const { game, ais } = start({ seed: 7, diffs: ['normal', 'hard'] });
    if (!record) rec.log = null; // Hüllen rufen dann nur das Original
    run(game, ais, STEPS(10));
    rec.log = null;
    return [stateSum(game), ais.map((a) => a.rng.getState()), game.rng.getState(), ais.map(memoryDigest)];
  };
  const withLog = play(true);
  assert.deepEqual(play(false), withLog);
  // Gegenprobe ganz ohne Hüllen: derselbe Lauf in einem eigenen Prozess, der kiablaufhelp.js nicht lädt
  const code = `import { Game } from './js/game/game.js'; import { AI } from './js/ai/ai.js'; import { stateSum } from './js/game/replay.js';
    const game = new Game(${JSON.stringify({ seed: 7, ...ALL })}); const ais = [new AI(game, 0, 'normal'), new AI(game, 1, 'hard')];
    for (let i = 0; i < ${STEPS(10)}; i++) { for (const a of ais) a.update(${DT}); game.update(${DT}); }
    console.log(JSON.stringify([stateSum(game), ais.map((a) => a.rng.getState()), game.rng.getState()]));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), withLog.slice(0, 3), 'ohne Hüllen dieselbe stateSum und derselbe Zufall');
});

// ---- Speichern und Laden an Takt-Grenzen ----------------------------------------------------------------------------------

/**
 * Spielt `sc` durchgehend und noch einmal mit Speichern und Laden (über JSON) an den Stellen, die `points(log)` aus dem
 * durchgehenden Lauf wählt; die geladene Partie spielt jeweils weiter. Stelle { step, mid }: nach Schritt `step` (mid: nach den
 * KI-Updates von Schritt `step`, vor game.update). Liefert beide Aufzeichnungen und Endstände.
 */
function saveLoad(sc, secs, points) {
  const a = start(sc);
  run(a.game, a.ais, STEPS(secs));
  rec.log = null;
  const at = points(a.log);
  const b = start(sc);
  let { game, ais } = b;
  for (let i = 1; i <= STEPS(secs); i++) {
    b.log.step++;
    for (const ai of ais) ai.update(DT);
    if (at.some((p) => p.mid && p.step === i)) ({ game, ais } = roundtrip(game, ais));
    game.update(DT);
    if (at.some((p) => !p.mid && p.step === i)) ({ game, ais } = roundtrip(game, ais));
  }
  rec.log = null;
  return { at, a: { ...a, log: a.log }, b: { game, ais, log: b.log } };
}

/** Ladestellen: vor und nach einem Denkschritt, mitten im Schritt nach dem Denken, vor und nach einem Stadt-KI-Schritt. */
function boundaries(log) {
  const think = (from) => log.thinks.find((t) => t[0] >= STEPS(from))[0];
  const city = (from) => log.thinks.find((t) => t[0] >= STEPS(from) && t[2])[0];
  const pts = [
    { name: 'vor Denkschritt', step: think(20) - 1 },
    { name: 'nach Denkschritt', step: think(35) },
    { name: 'mitten im Schritt nach dem Denken', step: think(50), mid: true },
    { name: 'vor Stadt-KI', step: city(65) - 1 },
    { name: 'nach Stadt-KI', step: city(80) },
  ];
  return pts;
}

function sameRun({ at, a, b }, label) {
  for (const p of at) assert.ok(p.step > 0, `${label}: Ladestelle ${p.name} gefunden`);
  const dc = firstDiff(b.log.cmds, a.log.cmds);
  assert.equal(dc, null, `${label}: Befehlsfolge gleich (erste Abweichung ${JSON.stringify(dc)}; Ladestellen ${JSON.stringify(at)})`);
  const dt = firstDiff(b.log.thinks, a.log.thinks);
  assert.equal(dt, null, `${label}: Denkschritte gleich (RNG, Takt, Strategie, Gedächtnis; erste Abweichung ${JSON.stringify(dt)})`);
  assert.equal(stateSum(b.game), stateSum(a.game), `${label}: stateSum am Ende`);
  assert.deepEqual(b.ais.map(memoryDigest), a.ais.map(memoryDigest), `${label}: Gedächtnis am Ende`);
  assert.deepEqual(b.ais.map((x) => x.rng.getState()), a.ais.map((x) => x.rng.getState()), `${label}: KI-Zufall am Ende`);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshotGame(b.game, b.ais))), JSON.parse(JSON.stringify(snapshotGame(a.game, a.ais))), `${label}: Spielstand am Ende`);
}

test('Laden vor/nach Denkschritt und vor/nach Stadt-KI: Klassisch Seed 11 (Normal gegen Schwer) gleich dem durchgehenden Spiel [langsam]', () => {
  sameRun(saveLoad({ seed: 11, diffs: ['normal', 'hard'] }, 110, boundaries), 'Klassisch Seed 11');
});

test('Laden vor/nach Denkschritt und vor/nach Stadt-KI: Eroberung Seed 7, vier KIs gemischt, gleich dem durchgehenden Spiel [langsam]', () => {
  sameRun(saveLoad({ seed: 7, cq: true, diffs: ['normal', 'hard', 'easy', 'normal'] }, 100, boundaries), 'Eroberung Seed 7');
});

// ---- Ältere Spielstände ----------------------------------------------------------------------------------------------------

/**
 * Macht aus dem Gedächtnis einer laufenden KI das eines älteren Stands, wie restoreMemory (ai.js) ihn kennt: Sperren als Map, ohne
 * airMemo, Sparuhren, Flanke, Patrouillen, SEAD, Transporte, Strategie und Profil; Rückzugsliste als Array; cityMem in alter Form.
 */
function ageMemory(ai) {
  ai.memo = new Map(Object.entries(ai.memo));
  ai.hpRetreat = [...ai.hpRetreat];
  for (const k of ['airMemo', 'jetSaveSince', 'gunSaveSince', 'lastCqWave', 'flankSign', 'scoutPatrolIdx', 'scoutPatrolSince', 'dronePatrolIdx',
    'dronePatrolSince', 'seadTargets', 'transports', 'boardSince', 'cargoSince', 'strat', 'profile']) delete ai[k];
  const m = ai.cityMem;
  for (const k of ['wait', 'parkWait', 'linkWait', 'laneWait', 'laneHot', 'steelWant', 'digCells']) delete m[k];
  Object.assign(m, { importNext: 100, defendAt: 7, parkFail: { 3: 5 }, linkFail: {}, laneFail: {}, importAt: undefined });
}

/** Form des Gedächtnisses: Feldnamen mit Art (Map, Set, Array, Tabelle oder einfacher Wert), auch in cityMem und strat. */
function shape(ai) {
  const kind = (v) => (v instanceof Map ? 'Map' : v instanceof Set ? 'Set' : Array.isArray(v) ? 'Array' : v && typeof v === 'object' ? 'Tabelle' : 'Wert');
  const of = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, kind(o[k])]));
  const own = of(ai);
  for (const k of ['game', 'cfg', 'rng']) delete own[k];
  return { own: Object.keys(own), cityMem: of(ai.cityMem), strat: Object.keys(ai.strat ?? {}).sort() };
}

/** Partie bis `warm` s, Gedächtnis gealtert, gespeichert (JSON); `shapes`: Form des Gedächtnisses vor dem Altern. */
function oldSave(sc, warm) {
  const { game, ais } = start(sc);
  run(game, ais, STEPS(warm));
  rec.log = null;
  const shapes = ais.map(shape);
  for (const ai of ais) ageMemory(ai);
  return { json: JSON.stringify(snapshotGame(game, ais)), shapes };
}

function continueOld(json, secs, steps0) {
  const back = roundtripJson(json);
  const types = back.ais.map(shape);
  rec.log = newLog(steps0);
  run(back.game, back.ais, STEPS(secs));
  const log = rec.log;
  rec.log = null;
  return { ...back, log, types };
}

const roundtripJson = (json) => {
  const back = restoreGame(JSON.parse(json));
  return { game: back.game, ais: back.ai };
};

test('Älterer Stand (Gedächtnis vor AISTR, Sparuhren, Transporten; altes cityMem): Laden ergänzt die heutige Form, Weiterspielen ist deterministisch', () => {
  const sc = { seed: 3, diffs: ['normal', 'hard'] };
  const { json, shapes: want } = oldSave(sc, 20);
  const x = continueOld(json, 10, STEPS(20));
  const y = continueOld(json, 10, STEPS(20));
  assert.deepEqual(x.types, want, 'geladene KIs haben dieselben Felder und Arten wie neue');
  assert.deepEqual(summary(y.log), summary(x.log), 'zweimal geladen: gleicher Ablauf');
  assert.equal(stateSum(y.game), stateSum(x.game));
  assert.ok(x.log.thinks.length >= 10, 'beide KIs haben nach dem Laden gedacht');
});

// ---- Referenz-Spuren: exakte Werte, eine Partie KI gegen KI je Fall ------------------------------------------------------------

/**
 * Je Fall und Minute: „stateDigest befehle denkschritte“ (Digest über Befehle bzw. Denkschritte dieser Minute) und am Ende eine
 * lesbare Zählung. Bricht eine Minute, ist dort die erste Abweichung.
 */
const CASES = {
  'kl3': { seed: 3, diffs: ['normal', 'normal'], secs: 360 },
  'kl7': { seed: 7, diffs: ['hard', 'easy'], secs: 240 },
  'kl11': { seed: 11, diffs: ['normal', 'hard'], secs: 240 },
  'cq3': { seed: 3, cq: true, diffs: ['normal', 'hard', 'easy', 'normal'], secs: 120 },
  'cq7': { seed: 7, cq: true, diffs: ['normal', 'normal', 'normal', 'normal'], secs: 120 },
  'cq11': { seed: 11, cq: true, diffs: ['hard', 'normal', 'normal', 'easy'], secs: 120 },
  'alt3': { old: true, seed: 3, diffs: ['normal', 'hard'], secs: 60 },
};

const REF = {
  kl3: [
    'fdb61bd2dcd7 10279e4489fc 8b39b924a650',
    'cff877ca81d9 62e6850332dd a9dcc600c127',
    'e953b01bd47c 1d9cd8cd9e67 9572e77ab5a0',
    '1c62afd00597 258bafcd22cc e2911815aef2',
    '7dfafe0dcbf0 dbbcd4df2fed c1bd1b02d6fe',
    '8b431f5df324 0432d93a1259 9687f942c258',
    '538 Befehle, 521 angenommen, 362 Denkschritte, 90 Stadt-KI, 225 KI-Zufallszüge',
  ],
  kl7: [
    'd8162ab7c182 cf175f91e68f 5906ab3e511b',
    '4c5da85a5de9 903ac9f7c68c c9a1db6cfe4c',
    '1741bf01ed2b aa20cfed1a00 31973ea8d56d',
    '38276b12e4a8 a07a08269cee b5db5ec279d6',
    '413 Befehle, 402 angenommen, 322 Denkschritte, 68 Stadt-KI, 4 KI-Zufallszüge',
  ],
  kl11: [
    '36268272509e 4e32f258f530 297f3dbd8e83',
    '8a30dccbc404 8134d9b21f98 5267e1e6ca62',
    '1ea1350c7f01 287359553928 a0879dde512f',
    'fe08b70c2889 e04f6b872b38 b1531f35ede8',
    '417 Befehle, 404 angenommen, 362 Denkschritte, 78 Stadt-KI, 74 KI-Zufallszüge',
  ],
  cq3: [
    'baa51780d5be 5d681899ccb8 442793c94128',
    '71af2a2bf6d6 e6f98e29117a 6336370fa0a7',
    '459 Befehle, 438 angenommen, 284 Denkschritte, 65 Stadt-KI, 69 KI-Zufallszüge',
  ],
  cq7: [
    '92a7f7c1628b 00caf00b3b00 51dc4a7bb80b',
    '9a485622e922 1f744d380687 9b6868da55d6',
    '493 Befehle, 470 angenommen, 244 Denkschritte, 61 Stadt-KI, 142 KI-Zufallszüge',
  ],
  cq11: [
    '3a1a43aa2709 53197c28c399 e14080738ae3',
    '176646536aec 245000aeadb2 c262a10cf234',
    '421 Befehle, 402 angenommen, 284 Denkschritte, 65 Stadt-KI, 75 KI-Zufallszüge',
  ],
  alt3: [
    '2846667b1abb 0cae30bbaf9f 013f33099636',
    '120 Befehle, 120 angenommen, 90 Denkschritte, 20 Stadt-KI, 19 KI-Zufallszüge',
  ],
};

function trace(name) {
  const sc = CASES[name];
  let game;
  let ais;
  let log;
  if (sc.old) {
    const { json } = oldSave(sc, 60);
    ({ game, ais } = roundtripJson(json));
    log = rec.log = newLog(STEPS(60));
  } else ({ game, ais, log } = start(sc));
  const out = [];
  let c0 = 0;
  let t0 = 0;
  for (let m = 1; m <= sc.secs / 60; m++) {
    run(game, ais, STEPS(60));
    out.push(`${stateDigest(game, ais)} ${digest(log.cmds.slice(c0))} ${digest(log.thinks.slice(t0))}`);
    // Jede Minute: Speichern und Laden (JSON) lässt Gedächtnis und Prüfsumme unverändert; gespielt wird mit dem Original weiter.
    // Später im Spiel sind mehr Felder belegt (Pendlerrouten, Transporte …) als an den Ladestellen der Tests oben.
    const back = roundtrip(game, ais);
    assert.deepEqual(back.ais.map(memoryOf), ais.map(memoryOf), `${name}: Gedächtnis nach Speichern und Laden, Minute ${m}`);
    assert.equal(stateSum(back.game), stateSum(game), `${name}: stateSum nach Speichern und Laden, Minute ${m}`);
    c0 = log.cmds.length;
    t0 = log.thinks.length;
  }
  rec.log = null;
  const s = summary(log);
  out.push(`${s.cmds} Befehle, ${s.ok} angenommen, ${s.thinks} Denkschritte, ${s.city} Stadt-KI, ${s.rng} KI-Zufallszüge`);
  return out;
}

for (const [name, sc] of Object.entries(CASES)) {
  const what = sc.old ? `älterer Stand Seed ${sc.seed}` : `${sc.cq ? `Eroberung ${sc.diffs.length} KIs` : 'Klassisch'} Seed ${sc.seed} (${sc.diffs.join(', ')})`;
  test(`Referenz-Spur ${name}: ${what}, ${sc.secs / 60} min, Befehle, Denkschritte und Prüfsumme je Minute unverändert, Laden je Minute verlustfrei [KI-Partie] [langsam]`, () => {
    const out = trace(name);
    if (PRINT) {
      console.log(`  ${name}: ${JSON.stringify(out)},`);
      return;
    }
    assert.ok(REF[name], `keine Referenz für ${name}: KIABLAUF=print`);
    for (let i = 0; i < out.length; i++) assert.equal(out[i], REF[name][i], `${name}: ${i < out.length - 1 ? `Minute ${i + 1}` : 'Zählung'} weicht ab`);
  });
}
