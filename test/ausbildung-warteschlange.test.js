// Ausbildung (Paket „Ausbildung: Warteschlange“): 10 Plätze, Zahlen beim Start, „Warten auf“, kein Überholen,
// wartende Einträge zählen weder Einwohner noch Einheitenlimit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { UNITS } from '../js/data/units.js';
import { BALANCE } from '../js/data/balance.js';
import { freePop } from '../js/game/city/query.js';
import { startBlock } from '../js/game/trainqueue.js';
import { run, trainerFor } from './cityhelp.js';

const money = (g) => g.teams[0].res.money;
const setMoney = (g, m) => { g.teams[0].res.money = m; };
/** Ausgaben für die Ausbildung laut Kassenbuch (Einkommen während run stört so nicht). */
const spent = (g) => g.teams[0].book?.out?.train ?? 0;
const train = (g, b, unit) => g.issue(0, { type: 'train', buildingId: b.id, unit });

/** Partie mit Startviertel und genug Einwohnern für die Ausbildung. */
function setup(startMoney = 20000) {
  const g = new Game({ seed: 3, startMoney });
  g.city[0].popF = 200;
  return { g, kas: trainerFor(g, 'rifleman'), fab: trainerFor(g, 'truck') };
}

test('Zehn Plätze in der Warteschlange', () => {
  const { g, kas } = setup();
  assert.equal(BALANCE.queueMax, 10);
  for (let k = 0; k < 10; k++) assert.ok(train(g, kas, 'rifleman').ok, `Eintrag ${k + 1}`);
  assert.equal(train(g, kas, 'rifleman').reason, 'Warteschlange ist voll');
});

test('Einreihen hinter belegten Plätzen kostet nichts, bezahlt wird beim Start', () => {
  const { g, kas } = setup();
  const slots = kas.trainSlots;
  for (let k = 0; k < slots; k++) assert.ok(train(g, kas, 'rifleman').ok);
  const s0 = spent(g);
  assert.ok(train(g, kas, 'rifleman').ok);
  assert.equal(spent(g), s0, 'Eintrag hinter den laufenden wartet unbezahlt');
  assert.equal(kas.queue[slots].wait, true);
  run(g, UNITS.rifleman.buildTime * 3);
  assert.equal(kas.queue.length, 0, 'alle fertig');
  assert.equal(spent(g), s0 + UNITS.rifleman.cost.money, 'beim Start genau einmal bezahlt');
});

test('Ohne Geld wartet der Auftrag und startet von selbst', () => {
  const { g, kas } = setup();
  setMoney(g, 0);
  assert.ok(train(g, kas, 'rifleman').ok, 'Einreihen geht auch ohne Geld');
  assert.equal(kas.queue[0].wait, true);
  assert.deepEqual(startBlock(g, kas, 'rifleman'), ['Geld']);
  run(g, 1);
  assert.equal(kas.queue[0].wait, true, 'ohne Geld kein Start');
  const s0 = spent(g);
  setMoney(g, 100);
  run(g, 0.5);
  assert.equal(kas.queue[0].wait, undefined, 'mit Geld gestartet');
  assert.equal(spent(g), s0 + UNITS.rifleman.cost.money);
});

test('Kein Überholen: ein billigerer Auftrag startet nicht vor dem wartenden davor', () => {
  const { g, kas } = setup();
  setMoney(g, UNITS.rifleman.cost.money);
  assert.ok(train(g, kas, 'sniper').ok);
  assert.ok(train(g, kas, 'rifleman').ok);
  run(g, 1);
  assert.equal(kas.queue[0].wait, true);
  assert.equal(kas.queue[1].wait, true, 'Schütze wartet hinter dem Scharfschützen');
});

test('Abbruch erstattet nur, was schon bezahlt war', () => {
  const { g, kas } = setup();
  for (let k = 0; k < kas.trainSlots + 1; k++) assert.ok(train(g, kas, 'rifleman').ok);
  const m0 = money(g);
  assert.ok(g.issue(0, { type: 'cancelTrain', buildingId: kas.id }).ok);
  assert.equal(money(g), m0, 'wartender Eintrag: nichts zurück');
  assert.ok(g.issue(0, { type: 'cancelTrain', buildingId: kas.id }).ok);
  assert.equal(money(g), m0 + UNITS.rifleman.cost.money, 'laufender Eintrag: Preis zurück');
});

test('Wartende Einträge zählen weder Einheitenlimit noch Einwohner', () => {
  const { g, kas } = setup();
  setMoney(g, 0);
  const used = g.slotsUsed(0);
  const free = freePop(g, 0);
  for (let k = 0; k < 10; k++) assert.ok(train(g, kas, 'rifleman').ok);
  assert.equal(g.slotsUsed(0), used);
  assert.equal(freePop(g, 0), free);
});

test('Zweiter Kommandeur abgelehnt, auch wenn der erste nur wartet', () => {
  const { g, kas } = setup();
  for (const u of g.units) if (u.team === 0 && u.def.hero) u.alive = false; // Kommandeur der Startarmee fällt
  setMoney(g, 0);
  assert.ok(train(g, kas, 'commander').ok);
  assert.equal(kas.queue[0].wait, true);
  assert.match(train(g, kas, 'commander').reason, /Kommandeur/);
});

test('Alter Spielstand: Eintrag ohne wait gilt als laufend', () => {
  const { g, kas } = setup();
  const s0 = spent(g);
  const n0 = g.units.filter((u) => u.team === 0 && u.type === 'rifleman').length;
  kas.queue.push({ unit: 'rifleman', payerId: kas.id });
  kas.queueTimes.push(0);
  run(g, UNITS.rifleman.buildTime * 2);
  assert.equal(g.units.filter((u) => u.team === 0 && u.type === 'rifleman').length, n0 + 1);
  assert.equal(spent(g), s0, 'nicht noch einmal bezahlt');
});

test('KI reiht nur ein, was gerade starten kann, und nimmt hängende Aufträge zurück', async () => {
  const { AI } = await import('../js/ai/ai.js');
  const g = new Game({ seed: 3, startMoney: 20000 });
  g.city[1].popF = 200;
  const ai = new AI(g, 1, 'normal');
  const fab = trainerFor(g, 'truck', 1);
  g.teams[1].res.money = 0;
  assert.equal(ai.trainNow(fab, 'truck').ok, false, 'ohne Geld kein Auftrag');
  assert.equal(fab.queue.length, 0);
  // ein wartender Auftrag, der nicht starten kann, wird zurückgenommen
  assert.ok(g.issue(1, { type: 'train', buildingId: fab.id, unit: 'truck' }).ok);
  assert.equal(fab.queue[0].wait, true);
  ai.dropStuck({ producers: [fab] });
  assert.equal(fab.queue.length, 0);
});

test('KI (now: true) reiht nur ein, wenn ein Ausbildungsplatz frei ist: kein wartender Auftrag zieht später Geld ab', () => {
  // Paket „Ausbildung: Warteschlange“, nach dem Zusammenführen gemessen: wartende KI-Aufträge zahlten jedes eingehende Geld sofort
  // und umgingen die Sparlogik der KI (Seed 13, Team 0: Stadt bis Minute 5 ohne Ausbau, nach 20 min 5 Werke statt 32).
  const { g, kas } = setup();
  const now = () => g.issue(0, { type: 'train', buildingId: kas.id, unit: 'rifleman', now: true });
  for (let k = 0; k < kas.trainSlots; k++) assert.ok(now().ok, `Platz ${k + 1}`);
  const r = now();
  assert.equal(r.ok, false, 'alle Plätze belegt');
  assert.equal(r.reason, 'Alle Ausbildungsplätze belegt');
  assert.ok(kas.queue.every((e) => !e.wait), 'nur laufende Einträge');
});
