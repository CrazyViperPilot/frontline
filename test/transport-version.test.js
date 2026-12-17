// Stadt-A: Transportversion und vollständiger Cache-Vergleich. Nach jedem Schreibpfad muss der gecachte Transportstand
// (transportOf mit neuer Version) exakt einem vollständigen Neuaufbau mit verworfenem Cache entsprechen: alle Felder,
// Maps in Einfügereihenfolge, Zahlenwerte inkl. Kapazität/Last/Gewichte. Zusätzlich Pflichtfälle (Stufen 1→2/2→3, zwei
// Schreibpfade im selben Takt, Speichern/Laden nach transportneutralem Pfad). Keine Zeitgrenzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { CITY } from '../js/data/city.js';
import { KINDS, KIND_ID, WORKS } from '../js/data/citykinds.js';
import { transportOf } from '../js/game/transport.js';
import { placeBuilt, placeBuiltBig, rebuildList, syncEntity } from '../js/game/city/state.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { cellsOf, anchorOf, canZone, cellFree, isPart, sizeOf, bigCells, nbrsOf, roadLinked } from '../js/game/city/cells.js';
import { cityNoise } from '../js/game/city/state.js';
import { destroyRoad, clearRubble } from '../js/game/roadwar.js';
import { digCityCell } from '../js/game/city/commands.js';
import { mergeMegaWorks } from '../js/game/city/mega.js';
import { mergePlots } from '../js/game/city/plots.js';
import { connectRoad } from '../js/game/city/roadnet.js';
import { withValue } from './util.js';
import { clearStart as clearStartCity, spot } from './cityhelp.js';

// ---- Vollständiger Digest des Transportobjekts ----

/** Hash eines Werts inkl. Typed-Array-Bytes, Map-/Set-Reihenfolge und Objektfeldern. */
function hashVal(h, v) {
  if (v === null) { h.update('null;'); return; }
  if (v === undefined) { h.update('undef;'); return; }
  const t = typeof v;
  if (t === 'number') {
    h.update(`n:${Object.is(v, -0) ? '-0' : Number.isNaN(v) ? 'nan' : v};`);
    return;
  }
  if (t === 'string') { h.update(`s${v.length}:${v};`); return; }
  if (t === 'boolean') { h.update(v ? 'T;' : 'F;'); return; }
  if (t === 'function') { h.update('fn;'); return; }
  if (ArrayBuffer.isView(v)) {
    h.update(`a:${v.constructor.name}:${v.length}:`);
    h.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength));
    return;
  }
  if (Array.isArray(v)) {
    h.update(`L${v.length}[`);
    for (const x of v) hashVal(h, x);
    h.update('];');
    return;
  }
  if (v instanceof Map) {
    h.update(`M${v.size}{`);
    for (const [k, x] of v) { hashVal(h, k); hashVal(h, x); }
    h.update('};');
    return;
  }
  if (v instanceof Set) {
    h.update(`S${v.size}{`);
    for (const x of v) hashVal(h, x);
    h.update('};');
    return;
  }
  h.update(`O{`);
  for (const k of Object.keys(v)) { h.update(`${k}=`); hashVal(h, v[k]); }
  h.update('};');
}

/** Digest je Feld; Arbeitspuffer (listBuf, active, queue) zählen nur über ihren gültigen Bereich. */
function digest(tr) {
  const out = {};
  for (const k of Object.keys(tr)) {
    const h = createHash('sha256');
    if (k === 'listBuf') {
      hashVal(h, tr.listBuf.subarray(0, tr.list.length));
      h.update(`len:${tr.listBuf.length}`);
    } else if (k === 'active') {
      // Arbeitsliste aktiver Stauzellen: Reihenfolge ist reines Arbeitsmittel (begin/min/settle rechnen je Zelle unabhaengig),
      // verglichen wird die vollstaendige Menge aller Eintraege und nActive.
      hashVal(h, Array.from(tr.active.subarray(0, tr.nActive)).sort((a, b) => a - b));
      h.update(`len:${tr.active.length}`);
    } else if (k === 'fields') {
      const groups = {};
      for (const g of Object.keys(tr.fields)) {
        const f = tr.fields[g];
        const gh = createHash('sha256');
        for (const fk of Object.keys(f)) {
          if (fk === 'queue') hashVal(gh, f.queue.subarray(0, f.count));
          else hashVal(gh, f[fk]);
        }
        groups[g] = gh.digest('hex');
      }
      out[k] = groups;
      continue;
    } else hashVal(h, tr[k]);
    out[k] = h.digest('hex');
  }
  return out;
}

/** Setzt die nicht aufzählbare Transportversion einer Stadt (für erzwungene Cache-Fehltreffer im Test). */
function bumpTrVer(c) {
  if (!Object.prototype.hasOwnProperty.call(c, 'trVer')) {
    Object.defineProperty(c, 'trVer', { value: 0, writable: true, enumerable: false, configurable: true });
    Object.defineProperty(c, 'trNoop', { value: 0, writable: true, enumerable: false, configurable: true });
  }
  c.trVer = (c.trVer ?? 0) + 1;
}

/**
 * Gecachter Stand gegen vollständigen Neuaufbau mit verworfenem Cache: erst der normale transportOf-Aufruf (Cachetreffer oder
 * Fehltreffer der neuen Logik), dann ein erzwungener Fehltreffer auf demselben Stadtobjekt (echter Cache-Weg: build auf dem
 * vorhandenen tr; Last/Stau bleiben wie bei jedem Neuaufbau erhalten). Verglichen wird das vollständige Transportobjekt.
 */
function assertFresh(g, c, label) {
  const tr = transportOf(g, c);
  const before = digest(tr);
  bumpTrVer(c);
  transportOf(g, c); // vollständiger build auf demselben tr
  const after = digest(tr);
  assert.deepEqual(before, after, label);
  return tr;
}

/** Versucht eine Zelle per Befehl zu setzen; true bei Erfolg. */
function tryIssue(g, c, kind, x) {
  if (x < 0 || x >= c.kind.length || c.kind[x] || c.mapRoads?.[x]) return false;
  if (!canZone(g, c, x)) return false;
  const q = x % c.cols;
  const r = Math.floor(x / c.cols);
  if (!cellFree(g, c, q, r)) return false;
  return g.issue(c.team, { type: 'city', kind, c0: q, r0: r, c1: q, r1: r }).ok;
}

/** Sucht eine freie Zelle für `kind` (bevorzugt in `prefer`, dann neben Straßen mit Lageranschluss, dann neben allen Zellen). */
function findIssue(g, c, kind, prefer = []) {
  const seen = new Set();
  const test = (x) => {
    if (seen.has(x)) return false;
    seen.add(x);
    return tryIssue(g, c, kind, x);
  };
  for (const x of prefer) if (test(x)) return x;
  const list = [...c.list];
  if (kind !== 'road' && kind !== 'rail') {
    let mask = null;
    try { mask = roadLinked(g, c); } catch { mask = null; }
    if (mask) {
      for (const i of list) if (c.kind[i] === KIND_ID.road) for (const x of nbrsOf(c, i)) if (mask[x] && test(x)) return x;
    }
  }
  for (const i of list) if (c.kind[i] === KIND_ID.road || c.kind[i] === KIND_ID.rail) for (const x of nbrsOf(c, i)) if (test(x)) return x;
  for (const i of list) for (const x of nbrsOf(c, i)) if (test(x)) return x;
  // Notfall: freie Fläche neben der Hauptstadt scannen
  const m = g.mainFob(c.team);
  if (m) {
    const mc = Math.floor(m.x / c.cell);
    const mr = Math.floor(m.y / c.cell);
    for (let rad = 1; rad <= 14; rad++) {
      for (let rr = mr - rad; rr <= mr + rad; rr++) {
        for (let qq = mc - rad; qq <= mc + rad; qq++) {
          if (Math.max(Math.abs(qq - mc), Math.abs(rr - mr)) !== rad) continue;
          if (qq < 0 || rr < 0 || qq >= c.cols || rr >= c.rows) continue;
          if (test(rr * c.cols + qq)) return rr * c.cols + qq;
        }
      }
    }
  }
  return -1;
}

/** Ein Gebäude/eine Straße direkt setzen (Testaufbau) plus rebuildList; fertige Gebäude erhalten eine Entity. */
function putBuilt(g, c, q, r, kind, lv = 1) {
  const a = r * c.cols + q;
  const n = sizeOf(kind);
  if (n > 1) {
    for (const j of bigCells(c, a, n)) {
      c.kind[j] = KIND_ID[kind];
      c.level[j] = lv;
      c.part[j] = a + 1;
    }
  } else {
    c.kind[a] = KIND_ID[kind];
    c.level[a] = lv;
  }
  rebuildList(c);
  if (lv > 0 && kind !== 'road' && kind !== 'rail') syncEntity(g, c, a);
  return a;
}

/** Ein Gebiet mit freiem Rechteck abseits der Hauptstadt für direkte Testaufbauten. */
function freeRect(g, c, w, h) {
  const b = spot(g, w, h, c.team);
  return b;
}

/** Startviertel räumen, Lager behalten, Geld/Baumaterial reichlich. */
function cleanCity(seed, buildRules = false) {
  const g = new Game({ seed, startMoney: 5000, buildRules });
  clearStartCity(g);
  g.teams[0].res.money = 1e6;
  const m = g.mainFob(0);
  if (m?.store) { m.store.bm = 1e6; m.store.mun = 1e6; m.store.fuel = 1e6; }
  const c = g.city[0];
  c.metal = 1e6;
  c.kero = 1e6;
  return { g, c };
}

/** Alle Schreibpfade der Analyse an einem Stand durchspielen und nach jedem den vollen Transportstand vergleichen. */
function exercisePaths(g, c, tag) {
  const dep = c.depotMain ?? c.list.find((i) => c.kind[i] === KIND_ID.depot);
  assert.ok(dep != null && dep >= 0, `${tag}: Hauptlager vorhanden`);
  assertFresh(g, c, `${tag}: Ausgang`);

  // Straße (Bau) an/neben dem Lager; falls nötig frei im Gebiet
  const depNb = [];
  for (const j of cellsOf(c, dep)) depNb.push(...nbrsOf(c, j));
  const roadCell = findIssue(g, c, 'road', depNb);
  assert.ok(roadCell >= 0, `${tag}: Straße gebaut`);
  assertFresh(g, c, `${tag}: Straße`);

  // transportneutral: Stufe-0-Bau (Markt) an einer Straße mit Lageranschluss; Cache bleibt gültig
  const neutral = findIssue(g, c, 'market', nbrsOf(c, roadCell));
  assert.ok(neutral >= 0, `${tag}: Stufe-0-Zelle gefunden`);
  const routesBeforeNeutral = transportOf(g, c).routes;
  assert.equal(transportOf(g, c).routes, routesBeforeNeutral, `${tag}: Stufe-0-Bau nutzt Cache weiter`);
  assertFresh(g, c, `${tag}: Stufe-0-Bau`);

  // zwei Schreibpfade nacheinander im selben Takt: Stufe-0-Bau (com), dann Straße, ohne Zwischenleser
  const second = findIssue(g, c, 'com', nbrsOf(c, neutral).concat(nbrsOf(c, roadCell)));
  assert.ok(second >= 0, `${tag}: zweite Zelle gefunden`);
  const road2 = findIssue(g, c, 'road', nbrsOf(c, second).concat(nbrsOf(c, roadCell)));
  assert.ok(road2 >= 0, `${tag}: zweite Straße gebaut`);
  assertFresh(g, c, `${tag}: zwei Schreibpfade im selben Takt`);

  // Abriss der zweiten Straße
  const q2 = road2 % c.cols;
  const r2 = Math.floor(road2 / c.cols);
  assert.ok(g.issue(0, { type: 'city', kind: 'erase', c0: q2, r0: r2, c1: q2, r1: r2 }).ok, `${tag}: Straße abreißen`);
  assertFresh(g, c, `${tag}: Abriss Straße`);

  // Fertigstellung Stufe 0→1 (Markt) über updateCity
  c.timer.fill(0);
  c.timer[neutral] = CITY.growTime;
  g.update(0.05);
  assert.ok(c.level[neutral] > 0, `${tag}: Stufe-0→1 fertig`);
  assertFresh(g, c, `${tag}: Fertigstellung 0→1`);

  // Res 1→2 und 2→3 über updateCity (Grundstücksfusion für diesen Teil aus, separater Fusionsfall unten)
  const rb = freeRect(g, c, 5, 3);
  const roadRow = rb.r + 1;
  for (let q = rb.c; q < rb.c + 5; q++) putBuilt(g, c, q, roadRow, 'road', 0);
  const resA = putBuilt(g, c, rb.c + 1, roadRow - 1, 'res', 1);
  const comA = putBuilt(g, c, rb.c + 3, roadRow - 1, 'com', 1);
  assertFresh(g, c, `${tag}: res/com Stufe 1 gesetzt`);
  withValue(CITY.plots, 'res', [], () => withValue(CITY.plots, 'com', [], () => {
    withValue(CITY, 'demand', 0, () => withValue(CITY.shop, 'per', 1e9, () => {
      c.timer.fill(0);
      c.timer[resA] = CITY.upgradeTime;
      let routes = transportOf(g, c).routes;
      g.update(0.05);
      assert.equal(c.level[resA], 2, `${tag}: res 1→2`);
      assert.equal(transportOf(g, c).routes, routes, `${tag}: res 1→2 nutzt Cache weiter`);
      assertFresh(g, c, `${tag}: res 1→2`);
      c.timer.fill(0);
      c.timer[resA] = CITY.upgradeTime;
      routes = transportOf(g, c).routes;
      g.update(0.05);
      assert.equal(c.level[resA], 3, `${tag}: res 2→3`);
      assert.equal(transportOf(g, c).routes, routes, `${tag}: res 2→3 nutzt Cache weiter`);
      assertFresh(g, c, `${tag}: res 2→3`);
      c.timer.fill(0);
      c.timer[comA] = CITY.upgradeTime;
      routes = transportOf(g, c).routes;
      g.update(0.05);
      assert.equal(c.level[comA], 2, `${tag}: com 1→2`);
      assert.equal(transportOf(g, c).routes, routes, `${tag}: com 1→2 nutzt Cache weiter`);
      assertFresh(g, c, `${tag}: com 1→2`);
      c.timer.fill(0);
      c.timer[comA] = CITY.upgradeTime;
      routes = transportOf(g, c).routes;
      g.update(0.05);
      assert.equal(c.level[comA], 3, `${tag}: com 2→3`);
      assert.equal(transportOf(g, c).routes, routes, `${tag}: com 2→3 nutzt Cache weiter`);
      assertFresh(g, c, `${tag}: com 2→3`);
    }));
  }));

  // Grundstücksfusion über economy.growCells/mergePlots: zwei benachbarte res steigen gemeinsam 1→2 und verschmelzen
  const pb = freeRect(g, c, 5, 3);
  for (let q = pb.c; q < pb.c + 5; q++) putBuilt(g, c, q, pb.r + 1, 'road', 0);
  const p1 = putBuilt(g, c, pb.c + 1, pb.r, 'res', 1);
  const p2 = putBuilt(g, c, pb.c + 2, pb.r, 'res', 1);
  assertFresh(g, c, `${tag}: Plot-Ausgang`);
  withValue(CITY.plots, 'res', [{ w: 2, h: 1, chance: 1, solo: 1, styles: 2 }], () => {
    withValue(CITY, 'demand', 0, () => {
      c.timer.fill(0);
      c.timer[p1] = CITY.upgradeTime;
      c.timer[p2] = CITY.upgradeTime;
      g.update(0.05);
      assert.equal(c.level[p1], 2, `${tag}: Plot-res 1→2`);
      assert.ok(c.plot?.[p1] || c.plot?.[p2], `${tag}: Grundstück gebildet`);
      assertFresh(g, c, `${tag}: Grundstücksfusion`);
    });
  });
  // Trennen per Abriss einer Grundstückszelle
  const anchor = c.plot?.[p1] ? c.plot[p1] - 1 : c.plot?.[p2] ? c.plot[p2] - 1 : p1;
  const partCell = cellsOf(c, anchor)[0];
  const qa = partCell % c.cols;
  const ra = Math.floor(partCell / c.cols);
  assert.ok(g.issue(0, { type: 'city', kind: 'erase', c0: qa, r0: ra, c1: qa, r1: ra }).ok, `${tag}: Grundstücksteil abreißen`);
  assertFresh(g, c, `${tag}: Grundstück getrennt`);

  // cmdCityUpgrade (Fabrikhalle/Stellplatz): nur Ausbaustufe, transportneutral
  let up = c.list.find((i) => !isPart(c, i) && c.level[i] && ['stand', 'factory'].includes(KINDS[c.kind[i] - 1]) && c.ents.get(i));
  if (up == null) {
    const fb = freeRect(g, c, 6, 6);
    up = putBuilt(g, c, fb.c + 2, fb.r + 2, 'factory', 1);
    assertFresh(g, c, `${tag}: Fabrikhalle gesetzt`);
  }
  const eUp = c.ents.get(up);
  assert.ok(eUp, `${tag}: Fabrikhalle-Entity`);
  const routesBeforeUp = transportOf(g, c).routes;
  const rUp = g.issue(0, { type: 'cityUpgrade', buildingId: eUp.id });
  assert.ok(rUp.ok, `${tag}: cityUpgrade ${rUp.reason}`);
  assert.equal(c.level[up], 2, `${tag}: Stufe 2 nach cityUpgrade`);
  assert.equal(transportOf(g, c).routes, routesBeforeUp, `${tag}: cmdCityUpgrade nutzt Cache weiter`);
  assertFresh(g, c, `${tag}: cmdCityUpgrade`);

  // Flucht und Rückkehr
  const resCells = c.list.filter((i) => c.kind[i] === KIND_ID.res && c.level[i] && !isPart(c, i));
  assert.ok(resCells.length > 0, `${tag}: Wohnzelle für Flucht`);
  const home = resCells[0];
  const inZoneOld = c.inZone[home];
  c.inZone[home] = 1;
  const qh = home % c.cols;
  const rh = Math.floor(home / c.cols);
  cityNoise(g, c.x0 + (qh + 0.5) * c.cell, c.y0 + (rh + 0.5) * c.cell);
  c.inZone[home] = inZoneOld;
  assert.ok(c.flee[home] > 0, `${tag}: geflohen`);
  assertFresh(g, c, `${tag}: Flucht`);
  c.flee[home] = 0.0001;
  g.update(0.05);
  assert.equal(c.flee[home], 0, `${tag}: zurück`);
  assertFresh(g, c, `${tag}: Rückkehr`);

  // Ruine: ein fertiges Gebäude zerstören und im nächsten Schritt räumen
  const victim = c.list.find((i) => c.kind[i] !== KIND_ID.road && c.kind[i] !== KIND_ID.rail && c.level[i] && !isPart(c, i) && i !== dep && c.ents.get(i));
  assert.ok(victim != null, `${tag}: Gebäude für Ruine`);
  c.ents.get(victim).hp = 0;
  g.update(0.05);
  assert.equal(c.level[victim], 0, `${tag}: Ruine`);
  assertFresh(g, c, `${tag}: Ruine`);

  // Megawerk: vier Stufe-3-Werke im 4×4-Quadrat über mergeMegaWorks
  const mb = freeRect(g, c, 8, 8);
  const wq = mb.c + 2;
  const wr = mb.r + 2;
  for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    const a = (wr + dr) * c.cols + wq + dq;
    for (const j of bigCells(c, a, 2)) {
      c.kind[j] = KIND_ID.bm;
      c.level[j] = 3;
      c.part[j] = a + 1;
    }
    syncEntity(g, c, a);
  }
  rebuildList(c);
  assertFresh(g, c, `${tag}: vier Werke`);
  assert.ok(mergeMegaWorks(g, c) >= 1, `${tag}: Megawerk gebildet`);
  assertFresh(g, c, `${tag}: Megawerk`);

  // Kartenstraße: Zerstören und Räumen (roadwar.touch trifft alle Städte)
  if (g.roads?.kind && g.roads.kind.length === c.cols * c.rows) {
    let mapRoad = -1;
    for (let i = 0; i < g.roads.kind.length; i++) if (g.roads.kind[i] === 1) { mapRoad = i; break; }
    if (mapRoad >= 0) {
      // Altverhalten: roadwar.touch erhöht c.ver aller Städte, deshalb verwarf der alte Cache auch die Daten anderer Städte.
      const otherRoutesBefore = transportOf(g, g.city[1]).routes;
      assert.ok(destroyRoad(g, mapRoad), `${tag}: Kartenstraße zerstört`);
      assert.notEqual(transportOf(g, g.city[1]).routes, otherRoutesBefore, `${tag}: Kartenstraße verwirft andere Stadt wie bisher`);
      assertFresh(g, c, `${tag}: Kartenstraße zerstört`);
      assertFresh(g, g.city[1], `${tag}: Kartenstraße zerstört Team 1`);
      const otherRoutes2 = transportOf(g, g.city[1]).routes;
      assert.ok(clearRubble(g, mapRoad), `${tag}: Kartenstraße geräumt`);
      assert.notEqual(transportOf(g, g.city[1]).routes, otherRoutes2, `${tag}: Kartenstraße geräumt verwirft andere Stadt wie bisher`);
      assertFresh(g, c, `${tag}: Kartenstraße geräumt`);
      assertFresh(g, g.city[1], `${tag}: Kartenstraße geräumt Team 1`);
    }
  }

  // eigene Straße zerstören/räumen und Bagger (digCityCell)
  const br = freeRect(g, c, 3, 3);
  const ownRoad = putBuilt(g, c, br.c, br.r, 'road', 0);
  assertFresh(g, c, `${tag}: eigene Straße`);
  assert.ok(destroyRoad(g, ownRoad), `${tag}: eigene Straße zerstört`);
  assertFresh(g, c, `${tag}: eigene Straße zerstört`);
  assertFresh(g, g.city[1], `${tag}: eigene Straße zerstört Team 1`);
  assert.ok(clearRubble(g, ownRoad), `${tag}: eigene Straße geräumt`);
  assertFresh(g, c, `${tag}: eigene Straße geräumt`);
  const ownRoad2 = putBuilt(g, c, br.c + 1, br.r, 'road', 0);
  assert.ok(digCityCell(g, 0, ownRoad2 % c.cols, Math.floor(ownRoad2 / c.cols)), `${tag}: Bagger räumt eigene Straße`);
  assertFresh(g, c, `${tag}: Bagger eigene Straße`);
}

// ---- Kernschreibpfade auf Seeds 3/7/11, früh, buildRules an/aus ----

for (const seed of [3, 7, 11]) {
  for (const buildRules of [false, true]) {
    test(`Stadt-A: jeder Schreibpfad liefert denselben vollen Transportstand wie ein Neuaufbau (früh Seed ${seed}, buildRules=${buildRules})`, () => {
      const { g, c } = cleanCity(seed, buildRules);
      exercisePaths(g, c, `früh Seed ${seed} buildRules=${buildRules}`);
    });
  }
}

test('Stadt-A: dieselben Schreibpfade auf späten KI-Ständen (Seeds 3/7/11, buildRules an/aus) [langsam]', () => {
  for (const seed of [3, 7, 11]) {
    for (const buildRules of [false, true]) {
      const g = new Game({ seed, buildRules, startMoney: 5000 });
      const ais = [new AI(g, 0, 'normal'), new AI(g, 1, 'normal')];
      for (let k = 0; k < 3600; k++) { // 180 s Spielzeit
        g.update(0.05);
        ais[0].update(0.05);
        ais[1].update(0.05);
      }
      g.teams[0].res.money = 1e6;
      const m = g.mainFob(0);
      if (m?.store) { m.store.bm = 1e6; m.store.mun = 1e6; m.store.fuel = 1e6; }
      const c = g.city[0];
      c.metal = 1e6;
      c.kero = 1e6;
      exercisePaths(g, c, `spät Seed ${seed} buildRules=${buildRules}`);
    }
  }
});

// ---- Gleis/Bahnhof: Stufe-0-Gleis ändert die Bahnhofsanbindung ----

test('Stadt-A: Gleisbau und Gleisabriss (Stufe 0) invalidieren den Transport, Bahnhofsanbindung bleibt bitgenau', () => {
  for (const seed of [3, 7, 11]) {
    const g = new Game({ seed, startMoney: 5000 });
    g.teams[0].res.money = 1e6;
    g.mainFob(0).store.bm = 1e6;
    const c = g.city[0];
    // Freien Streifen am linken Rand suchen: Bahnhof 3×3 in Spalten 3..5, Zeilen r0+1..r0+3; Gleisreihe r0+4 bis Spalte 0.
    let r0 = -1;
    for (let r = 1; r < c.rows - 5 && r0 < 0; r++) {
      let ok = true;
      for (let y = r + 1; ok && y <= r + 4; y++) {
        for (let q = 0; ok && q <= 12; q++) {
          const x = y * c.cols + q;
          if (c.kind[x] || c.mapRoads?.[x] || !canZone(g, c, x) || !cellFree(g, c, q, y)) ok = false;
        }
      }
      if (ok) r0 = r;
    }
    assert.ok(r0 >= 0, `Gleis Seed ${seed}: freier Streifen am Rand`);
    const st = putBuilt(g, c, 4, r0 + 2, 'station', 1);
    assertFresh(g, c, `Gleis Seed ${seed}: Bahnhof ohne Gleis`);
    assert.ok(!transportOf(g, c).stations.includes(st), `Gleis Seed ${seed}: Bahnhof noch nicht angebunden`);
    const railRow = r0 + 4;
    let railCells = 0;
    for (let q = 0; q <= 10; q++) {
      const r = g.issue(0, { type: 'city', kind: 'rail', c0: q, r0: railRow, c1: q, r1: railRow });
      assert.ok(r.ok, `Gleis Seed ${seed}: Gleiszelle ${q} (${r.reason})`);
      railCells++;
      assertFresh(g, c, `Gleis Seed ${seed}: Gleis ${q} Stufe 0`);
    }
    assert.ok(railCells === 11);
    assert.ok(transportOf(g, c).stations.includes(st), `Gleis Seed ${seed}: Bahnhof angebunden`);
    // Lücke ins Gleis reißen (Stufe-0-Abriss über Befehl) -> Anbindung fällt weg
    const cut = g.issue(0, { type: 'city', kind: 'erase', c0: 0, r0: railRow, c1: 0, r1: railRow });
    assert.ok(cut.ok, `Gleis Seed ${seed}: Gleis abgerissen`);
    assertFresh(g, c, `Gleis Seed ${seed}: Abriss Stufe 0`);
    assert.ok(!transportOf(g, c).stations.includes(st), `Gleis Seed ${seed}: Bahnhof getrennt`);
    void connectRoad;
  }
});

// ---- Speichern/Laden nach transportneutralem Schreibpfad ----

test('Stadt-A: Speichern/Laden direkt nach transportneutralem Pfad lässt keinen Transportzähler im Stand und startet mit leerem Cache', () => {
  const g = new Game({ seed: 7, startMoney: 5000 });
  g.teams[0].res.money = 1e6;
  const c = g.city[0];
  // Stufe-0-Bau neben einer vorhandenen Straße suchen (Startviertel hat Straßen)
  let built = false;
  for (const i of [...c.list]) {
    if (c.kind[i] !== KIND_ID.road) continue;
    for (const x of nbrsOf(c, i)) {
      if (c.kind[x] || c.mapRoads?.[x] || !canZone(g, c, x)) continue;
      const q = x % c.cols;
      const r = Math.floor(x / c.cols);
      if (!cellFree(g, c, q, r)) continue;
      if (g.issue(0, { type: 'city', kind: 'res', c0: q, r0: r, c1: q, r1: r }).ok) { built = true; break; }
    }
    if (built) break;
  }
  assert.ok(built, 'Stufe-0-Bau für Speicherfall');
  const routesBefore = transportOf(g, c).routes;
  assert.equal(transportOf(g, c).routes, routesBefore, 'neutraler Pfad nutzt Cache weiter');
  const snap = snapshotGame(g, null);
  const json = JSON.stringify(snap);
  assert.ok(!json.includes('trVer') && !json.includes('trNoop'), 'Transportzähler nicht im Spielstand');
  const { game: g2 } = restoreGame(JSON.parse(json));
  const c2 = g2.city[0];
  assert.ok(!Object.keys(c2).includes('trVer') && !Object.keys(c2).includes('trNoop'), 'geladene Stadt ohne Transportzähler');
  assertFresh(g2, c2, 'Laden nach transportneutralem Pfad');
  assertFresh(g, c, 'Original nach neutralem Pfad');
});
