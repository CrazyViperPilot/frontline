// Straßentransport (js/game/transport.js, seit v5.20, AP2): Wege über Straßen, nächstes Ziel, Stau, Lager-Anschluss, Cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { CITY } from '../js/data/city.js';
import { cellsOf, anchorOf, canZone, roadAt, accessCells, cellRect, isPart, cellFree } from '../js/game/city/cells.js';
import { connectEdge, mainZone } from '../js/game/city/roadnet.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { UNITS } from '../js/data/units.js';
import { transportOf, transportInfo, mainAccess, pathEff, addLoad, beginLoads, settleLoads } from '../js/game/transport.js';
import { cityNoise } from '../js/game/city/state.js';

const run = (g, s) => { for (let t = 0; t < s * 20; t++) g.update(0.05); };

// Freie 10 × 6-Fläche nahe der Hauptstadt (Team 0), Ursprung (c, r)
function spot(g, w, h) {
  const c = g.city[0];
  const m = g.mainFob(0);
  const fc = Math.floor(m.x / c.cell);
  const fr = Math.floor(m.y / c.cell);
  let best = null;
  for (let r = 0; r <= c.rows - h; r++) {
    for (let q = 0; q <= c.cols - w; q++) {
      let ok = true;
      for (let y = r; ok && y < r + h; y++) for (let x = q; ok && x < q + w; x++) ok = canZone(g, c, y * c.cols + x) && !c.kind[y * c.cols + x] && cellFree(g, c, x, y);
      // Rand von einer Zelle ohne Straße und ohne Gebäude: die Fläche hängt nicht am Startviertel (seit v5.33, kleinere Fabrikhalle)
      for (let y = r - 1; ok && y <= r + h; y++) {
        for (let x = q - 1; ok && x <= q + w; x++) {
          if (y < 0 || x < 0 || y >= c.rows || x >= c.cols) continue;
          const j = y * c.cols + x;
          ok = !c.kind[j] && !roadAt(c, j);
        }
      }
      if (!ok) continue;
      const d = Math.abs(q - fc) + Math.abs(r - fr);
      if (!best || d < best.d) best = { c: q, r, d };
    }
  }
  assert.ok(best, 'kein Platz im Gebiet');
  return best;
}
const base = new WeakMap();
const baseOf = (g) => {
  if (!base.has(g)) base.set(g, spot(g, 10, 6));
  return base.get(g);
};
// Zelle (col, row) relativ zur Basisfläche
const at = (g, col, row) => { const b = baseOf(g); return (b.r + row) * g.city[0].cols + b.c + col; };
// Baubefehl im Rechteck (relativ zur Basisfläche); Gebäude und Straßen
function put(g, kind, c0, r0, c1, r1) {
  const b = baseOf(g);
  const res = g.issue(0, { type: 'city', kind, c0: b.c + c0, r0: b.r + r0, c1: b.c + c1, r1: b.r + r1 });
  assert.ok(res.ok, res.reason);
  return res;
}
// Gebäude an (col, row) sofort fertig (Stufe 1) setzen, wie setLevel in cityhelp.js
function finish(g, col, row) {
  const c = g.city[0];
  const i = at(g, col, row);
  for (const j of cellsOf(c, i)) c.level[j] = 1;
  return anchorOf(c, i);
}

// Stahlwerk bei (8,1), Straße durch Zeile 0 von Spalte 0 bis 9, von Spalte 0 eine Straße bis zum Kartenrand (Einfuhrpunkt, Paket „Import“)
function edgeWorks() {
  const g = new Game({ seed: 3, startMoney: 5000 });
  clearStart(g);
  put(g, 'road', 0, 0, 9, 0);
  put(g, 'steel', 8, 1, 9, 2);
  const c = g.city[0];
  assert.ok(connectEdge(g, c, [at(g, 0, 0)], false) > 0, 'Straße zum Kartenrand');
  const stahl = finish(g, 8, 1);
  c.ver++;
  return { g, c, stahl };
}

test('Einfuhrweg über Straßen: Stahlwerk bezieht Rohwaren vom Kartenrand, der Weg besteht aus Straßenzellen', () => {
  const { g, c, stahl } = edgeWorks();
  const tr = transportOf(g, c);
  const r = tr.imports.get(stahl);
  assert.equal(r.from, 'edge');
  assert.ok(r.dist > 8 && r.dist === r.path.length);
  assert.ok([...r.path].every((i) => roadAt(c, i)), 'alle Zellen des Weges sind Straßen');
  const info = transportInfo(g, c, stahl);
  assert.equal(info.importFrom, 'Kartenrand');
  assert.equal(info.importDist, r.dist);
  assert.equal(info.importEff, 1);
  assert.equal(tr.commute.get(stahl), null, 'ohne Wohnen kein Pendlerweg');
  assert.equal(info.noHome, true);
});

test('ohne Verbindung kein Einfuhrweg: Info ohne Herkunft', () => {
  const { g, c, stahl } = edgeWorks();
  const b = baseOf(g);
  g.issue(0, { type: 'city', kind: 'erase', c0: b.c + 8, r0: b.r, c1: b.c + 9, r1: b.r });
  assert.equal(transportOf(g, c).imports.get(stahl), null);
  assert.equal(transportInfo(g, c, stahl).importFrom, null);
});

test('Überlast → Stau-Faktor < 1 nach settleLoads, nach Entlastung wieder 1', () => {
  const { g, c, stahl } = edgeWorks();
  const tr = transportOf(g, c);
  const path = tr.imports.get(stahl).path;
  beginLoads(tr);
  addLoad(tr, path, CITY.transport.cap * 3);
  settleLoads(tr, CITY.transport.smooth);
  const eff = pathEff(tr, path);
  assert.ok(Math.abs(eff - 1 / 3) < 1e-4, `Wirkung ${eff} ≈ 1/3`);
  beginLoads(tr);
  settleLoads(tr, CITY.transport.smooth);
  assert.equal(pathEff(tr, path), 1);
});

test('Lager-Anschluss: Straße bis an die Hauptstadt macht mainAccess nicht leer, Werk liefert ins Lager', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = g.city[0];
  // Seit v5.20 (AP4) hat das Startviertel schon einen Anschluss ans Lager; die Straße hier ergänzt ihn. Seit v5.33 sucht der Test
  // die Zellen selbst: eine freie Zelle p im Anschlussbereich der Hauptstadt (eine Straße dort zählt zu mainAccess) und daneben ein
  // freies 2 × 2-Quadrat für das BM-Werk
  const m = g.mainFob(0);
  const mc = Math.floor(m.x / c.cell);
  const mr = Math.floor(m.y / c.cell);
  const free = (q, r) => q >= 0 && r >= 0 && q < c.cols && r < c.rows && !c.kind[r * c.cols + q] && canZone(g, c, r * c.cols + q);
  let found = null;
  for (let rad = 1; rad <= 6 && !found; rad++) {
    for (let r = mr - rad; r <= mr + rad && !found; r++) {
      for (let q = mc - rad; q <= mc + rad && !found; q++) {
        if (Math.max(Math.abs(q - mc), Math.abs(r - mr)) !== rad || !free(q, r)) continue;
        const before = mainAccess(g, c).length;
        // Werk 2 × 2 links oben daneben (die Zelle p bleibt Straße)
        for (const [dq, dr] of [[-2, 0], [1, 0], [0, -2], [0, 1], [-2, -1], [1, -1]]) {
          const ok = [[0, 0], [1, 0], [0, 1], [1, 1]].every(([x, y]) => free(q + dq + x, r + dr + y));
          if (!ok) continue;
          const res = g.issue(0, { type: 'city', kind: 'road', c0: q, r0: r, c1: q, r1: r });
          if (!res.ok) break;
          if (!mainAccess(g, c).includes(r * c.cols + q)) {
            g.issue(0, { type: 'city', kind: 'erase', c0: q, r0: r, c1: q, r1: r });
            break;
          }
          assert.ok(mainAccess(g, c).length > before);
          found = { q, r, bq: q + dq, br: r + dr };
          break;
        }
      }
    }
  }
  assert.ok(found, 'Straße reicht an die Hauptstadt');
  g.issue(0, { type: 'city', kind: 'bm', c0: found.bq, r0: found.br, c1: found.bq + 1, r1: found.br + 1 });
  const bmAnchor = anchorOf(c, found.br * c.cols + found.bq);
  for (const j of cellsOf(c, bmAnchor)) c.level[j] = 1;
  const tr = transportOf(g, c);
  const r = tr.routes.get(bmAnchor);
  assert.equal(r.to, 'main', 'BM-Werk liefert ins Lager');
  assert.equal(transportInfo(g, c, bmAnchor).to, 'Lager');
});

test('Cache: nach Bau wird neu berechnet, ohne Änderung bleibt der Stand (auch nach Zeit), Rückkehr Geflohener rechnet neu', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  clearStart(g);
  put(g, 'road', 0, 0, 1, 0); // Straße nur bis Spalte 1
  put(g, 'steel', 8, 1, 9, 2); // ohne Anschluss
  const c = g.city[0];
  connectEdge(g, c, [at(g, 0, 0)], false);
  const stahl = finish(g, 8, 1);
  c.ver++;
  assert.equal(transportOf(g, c).imports.get(stahl), null, 'noch keine Verbindung');
  put(g, 'road', 2, 0, 8, 0);
  const tr2 = transportOf(g, c);
  assert.equal(tr2.imports.get(stahl).from, 'edge', 'nach dem Bau gefunden');
  const routes2 = tr2.routes;
  assert.equal(transportOf(g, c).routes, routes2);
  g.time += 100;
  assert.equal(transportOf(g, c).routes, routes2, 'ohne Änderung derselbe Stand');
  put(g, 'res', 4, 1, 4, 1);
  const home = finish(g, 4, 1);
  c.flee[home] = 0.01;
  c.ver++;
  assert.equal(transportInfo(g, c, stahl).noHome, true, 'geflohen: keine Wohnung erreichbar');
  const routes3 = transportOf(g, c).routes;
  g.update(0.05);
  assert.equal(c.flee[home], 0);
  assert.notEqual(transportOf(g, c).routes, routes3, 'nach der Rückkehr neu berechnet');
  assert.equal(transportInfo(g, c, stahl).noHome, false, 'Wohnung wieder Pendlerziel');
});

// ---- Rechnung je Gebäude (seit v5.20, AP3, PLAN 1.4): Straßen zum Lager, Pendler, Stau, Kerosin ----
// Die Tests bauen ihre Straßen selbst: Breitensuche über freie Zellen, dann je Zelle ein Straßenbefehl (wie in cityhelp.js).


const nbOf = (c, j) => {
  const q = j % c.cols;
  const r = (j - q) / c.cols;
  const out = [];
  if (q > 0) out.push(j - 1);
  if (q < c.cols - 1) out.push(j + 1);
  if (r > 0) out.push(j - c.cols);
  if (r < c.rows - 1) out.push(j + c.cols);
  return out;
};
// Breitensuche über freie Zellen ab `starts` bis goal(j) gilt; baut dann die Straße dorthin.
function connect(g, starts, goal, avoid = null) {
  const c = g.city[0];
  const n = c.cols * c.rows;
  const prev = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const q = [];
  const free = (k) => !seen[k] && !c.kind[k] && canZone(g, c, k) && !avoid?.(k);
  for (const k of starts) if (free(k)) { seen[k] = 1; q.push(k); }
  for (let h = 0; h < q.length; h++) {
    const j = q[h];
    if (goal(j)) {
      for (let x = j; x !== -1; x = prev[x]) {
        const col = x % c.cols;
        const row = Math.floor(x / c.cols);
        const res = g.issue(0, { type: 'city', kind: 'road', c0: col, r0: row, c1: col, r1: row });
        assert.ok(res.ok, res.reason);
      }
      return true;
    }
    for (const k of nbOf(c, j)) if (free(k)) { seen[k] = 1; prev[k] = j; q.push(k); }
  }
  return false;
}
// Gebäude mit Anker a an das Straßennetz anschließen (hat es schon einen Anschluss: nichts).
function linkRoad(g, a) {
  const c = g.city[0];
  if (accessCells(c, a).length) return;
  const starts = [];
  for (const j of cellsOf(c, a)) starts.push(...nbOf(c, j));
  // nur eigene Straßen: eine Straße der Karte ist nicht zwingend am eigenen Netz
  assert.ok(connect(g, starts, (j) => nbOf(c, j).some((k) => c.kind[k] === KIND_ID.road)), `keine Straße zu ${a}`);
}
// Das Straßennetz an das Lager anschließen (Zellen um das Lager, wie mainAccess).
function connectMain(g) {
  const c = g.city[0];
  const zone = mainZone(g, c); // Zellen um das Lager (Paket „Rathaus und Lager“)
  const reach = (j) => zone[j] === 1;
  const starts = [];
  for (const i of c.list) if (c.kind[i] === KIND_ID.road) starts.push(...nbOf(c, i));
  // nicht durch die Basisfläche (Zeilen 1 bis 5, mit Rand): dort stehen die Testgebäude
  const b = baseOf(g);
  const inBase = (k) => { const q = k % c.cols; const r = Math.floor(k / c.cols); return q >= b.c - 1 && q <= b.c + 10 && r > b.r && r <= b.r + 6; }; // mit Rand
  assert.ok(connect(g, starts, reach, inBase), 'kein Anschluss ans Lager');
}
// Startviertel räumen: sein Straßenstück läge sonst als zweites Netz neben der Basisfläche. Das Lager bleibt (Paket „Rathaus und Lager“).
function clearStart(g) {
  const c = g.city[0];
  for (const i of [...c.list]) {
    if (c.kind[i] === KIND_ID.depot) continue;
    const q = i % c.cols;
    const r = (i - q) / c.cols;
    g.issue(0, { type: 'city', kind: 'erase', c0: q, r0: r, c1: q, r1: r });
  }
}
// Grundnetz: Straße durch Zeile 0 der Basisfläche, Wohnen in Zeile 1 (Spalten 0 … 2), Anschluss ans Lager.
function netBase(g) {
  clearStart(g);
  put(g, 'road', 0, 0, 9, 0);
  put(g, 'res', 0, 1, 2, 1);
  connectMain(g);
  return g.city[0];
}
// Fertiges Gebäude der Art kind (erstes passendes Anker-Gebäude), ohne auf den Bau zu warten.
function finishKind(g, kind) {
  const c = g.city[0];
  const a = c.list.find((i) => c.kind[i] === KIND_ID[kind] && !isPart(c, i));
  for (const j of cellsOf(c, a)) c.level[j] = 1;
  return a;
}
const stepN = (g, n) => { for (let t = 0; t < n; t++) g.update(0.05); };

// Grundnetz mit Straße zum Kartenrand (Einfuhrpunkt, Paket „Import“)
function netEdge(g) {
  const c = netBase(g);
  // nicht durch die Basisfläche (Zeilen 1 bis 5): dort stehen die Testgebäude; dafür die Zellen kurz sperren
  const b = baseOf(g);
  const held = [];
  for (let r = b.r + 1; r <= b.r + 5; r++) for (let q = b.c; q <= b.c + 9; q++) if (!c.blocked[r * c.cols + q]) { c.blocked[r * c.cols + q] = 1; held.push(r * c.cols + q); }
  const laid = connectEdge(g, c, [at(g, 0, 0)], false);
  for (const j of held) c.blocked[j] = 0;
  assert.ok(laid >= 0, 'Straße zum Kartenrand');
  return c;
}

test('Munitionswerk: Eisen und Sprengstoff über die Straße, Munition nur mit Weg ins Lager', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = netEdge(g);
  const m = g.mainFob(0);
  put(g, 'mun', 5, 1, 6, 2);
  const metal0 = c.metal;
  const mun0 = m.store.mun;
  run(g, CITY.growTime + 20);
  assert.ok(c.stats.gross.mun > 0, 'Munition wird hergestellt');
  assert.ok(m.store.mun > mun0, `Munition im Lager ${mun0} → ${m.store.mun}`);
  assert.ok(c.stats.raw.ore > 0 && c.stats.raw.expl > 0, 'Eisen und Sprengstoff kommen an');
  assert.equal(c.metal, metal0, 'kein Stahl abgezogen (seit Paket „Import“)');
});

test('Munitionswerk ohne Straße: keine Munition, keine Einfuhr, keine Kosten', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = netEdge(g);
  const m = g.mainFob(0);
  put(g, 'mun', 5, 3, 6, 4); // nicht an der Straße
  finishKind(g, 'mun');
  const mun0 = m.store.mun;
  run(g, 10);
  assert.equal(c.stats.gross.mun, 0);
  assert.equal(m.store.mun, mun0);
  assert.equal(c.stats.raw.expl, 0);
});

test('Arbeitsstätte ohne Weg zu Wohnen produziert nichts; mit Anschluss der Wohnungen läuft sie', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  clearStart(g);
  put(g, 'road', 0, 0, 9, 0);
  connectMain(g);
  const c = g.city[0];
  const m = g.mainFob(0);
  put(g, 'road', 0, 5, 3, 5);
  put(g, 'res', 0, 4, 3, 4);
  put(g, 'bm', 5, 1, 6, 2);
  const bm = c.list.find((i) => c.kind[i] === KIND_ID.bm);
  run(g, CITY.growTime + 10);
  assert.equal(transportInfo(g, c, bm).noHome, true, 'kein Wohnen erreichbar');
  assert.equal(c.stats.bm, 0, 'BM ohne Wohnung');
  assert.equal(c.stats.raw.raw, 0, 'keine Einfuhr ohne Arbeiter');
  const isl = [];
  for (let x = 0; x <= 3; x++) isl.push(at(g, x, 5));
  const islSet = new Set(isl);
  const starts = [];
  for (const j of isl) starts.push(...nbOf(c, j));
  assert.ok(connect(g, starts, (j) => nbOf(c, j).some((k) => c.kind[k] === KIND_ID.road && !islSet.has(k))), 'Insel anschließbar');
  assert.ok(connectEdge(g, c, [at(g, 9, 0)], false) >= 0, 'Straße zum Kartenrand');
  const bm0 = m.store.bm;
  run(g, 20);
  assert.equal(transportInfo(g, c, bm).noHome, false, 'Wohnen erreichbar');
  assert.ok(c.stats.gross.bm > 0 && m.store.bm > bm0, 'BM läuft mit Wohnen am Netz');
});

test('Überlast auf dem Lieferweg senkt die Lieferung (Stau-Faktor wirkt im Schritt)', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = netEdge(g);
  put(g, 'bm', 5, 1, 6, 2);
  run(g, CITY.growTime + 10);
  const tr = transportOf(g, c);
  const bm = c.list.find((i) => c.kind[i] === KIND_ID.bm);
  const path = tr.routes.get(bm).path;
  assert.ok(c.stats.gross.bm > 0 && path, 'BM läuft');
  for (const j of path) tr.factor[j] = 0.5; // Stau auf dem Weg zum Lager (der Einfuhrweg kann dieselben Zellen nutzen)
  stepN(g, 1);
  assert.ok(Math.abs(c.stats.bm - 0.5 * c.stats.gross.bm) < 1e-6, `Lieferung ${c.stats.bm} ≈ halb von ${c.stats.gross.bm}`);
});

test('Keine Ware aus dem Nichts: Lager-Zuwachs je Schritt ≤ angekommene Rohwaren über die Kette (auch Gewerbe-BM)', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = netEdge(g);
  const m = g.mainFob(0);
  const N = CITY.chain;
  put(g, 'bm', 3, 1, 4, 2);
  put(g, 'steel', 7, 1, 8, 2);
  put(g, 'com', 9, 1, 9, 1);
  put(g, 'mun', 5, 1, 6, 2);
  let bad = 0;
  let mun = 0;
  for (let t = 0; t < 1200; t++) {
    const metal0 = c.metal;
    const bm0 = m.store.bm;
    const mun0 = m.store.mun;
    g.update(0.05);
    const s = c.stats;
    if (c.metal - metal0 > (s.raw.ore * 0.05) / N.steel.need.ore + 1e-9) bad++;
    if (m.store.mun - mun0 > (s.raw.expl * 0.05) / N.mun.need.expl + 1e-9) bad++;
    if (m.store.bm - bm0 + s.shopBm * 0.05 > (s.raw.raw * 0.05) / N.bm.need.raw + 1e-9) bad++;
    if (c.metal < 0 || m.store.bm < 0 || !Number.isFinite(m.store.mun)) bad++;
    mun += Math.max(0, m.store.mun - mun0);
  }
  assert.equal(bad, 0, 'nie mehr im Lager als eingeführt');
  assert.ok(mun > 0, 'Munition entsteht (die Prüfung greift)');
});

test('Ohne Hauptstadt (zerstört): Werke fordern nichts an, liefern nichts, Gewerbe unversorgt, keine ungültigen Zahlen', () => {
  const g = new Game({ seed: 3, startMoney: 5000 });
  const c = netEdge(g);
  put(g, 'steel', 7, 1, 8, 2);
  put(g, 'com', 9, 1, 9, 1);
  put(g, 'mun', 5, 1, 6, 2);
  run(g, CITY.growTime + 20);
  assert.ok(c.stats.gross.metal > 0 && c.stats.gross.mun > 0, 'vorher: Stahl und Munition');
  const m = g.mainFob(0);
  m.alive = false;
  m.hp = 0;
  stepN(g, 40);
  const s = c.stats;
  assert.equal(g.mainFob(0), null);
  assert.equal(s.mun, 0, 'keine Munition');
  assert.equal(s.importCost, 0, 'keine Einfuhr ohne Lager');
  assert.equal(s.shopSupply, 0, 'Gewerbe ohne Waren');
  for (const v of [s.money, s.jam, s.lost, s.shop, s.happy]) assert.ok(Number.isFinite(v), `Zahl ${v}`);
});

test('Zwischenleser nach mehreren Befehlen in derselben game.time, Staupflege und reiner Hallen-Ausbau', () => {
  const g = new Game({ seed: 3, startMoney: 20000 });
  g.mainFob(0).store.bm = 30000;
  clearStart(g);
  put(g, 'road', 0, 0, 5, 0);
  put(g, 'road', 7, 0, 9, 0); // Lücke bei (6, 0)
  put(g, 'steel', 8, 1, 9, 2);
  const c = g.city[0];
  assert.ok(connectEdge(g, c, [at(g, 0, 0)], false) >= 0, 'Straße zum Kartenrand');
  const stahl = finish(g, 8, 1);
  c.ver++;
  const t0 = g.time;

  // 1) Mit Zwischenlesern in derselben game.time: null -> exakter Weg -> null
  assert.equal(transportOf(g, c).imports.get(stahl), null, 'vorher kein Weg');
  put(g, 'road', 6, 0, 6, 0);
  assert.equal(g.time, t0);
  const trOpen = transportOf(g, c);
  const impOpen = trOpen.imports.get(stahl);
  assert.ok(impOpen && impOpen.from === 'edge' && impOpen.path.length === impOpen.dist, 'nach Bau exakter Weg');
  assert.ok([...impOpen.path].includes(at(g, 6, 0)), 'Weg läuft über geschlossene Zelle');

  // Stau auf Zelle (6, 0) setzen, räumen, mit Zwischenleser lesen -> Stau zurückgesetzt
  const gapCell = at(g, 6, 0);
  trOpen.factor[gapCell] = 0.4;
  trOpen.on[gapCell] = 1;
  put(g, 'erase', 6, 0, 6, 0);
  assert.equal(g.time, t0);
  const trCut = transportOf(g, c);
  assert.equal(trCut.imports.get(stahl), null, 'nach Räumen wieder null');
  assert.equal(trCut.factor[gapCell], 1, 'Zwischenleser setzt Stau entfernter Straße zurück');
  assert.equal(trCut.load[gapCell], 0);
  assert.equal(trCut.on[gapCell], 0);

  // 2) Zwei Änderungen ohne Zwischenleser: Entfernen + Wiederbauen in derselben game.time erhält Stau
  put(g, 'road', 6, 0, 6, 0);
  const trAgain = transportOf(g, c);
  assert.deepEqual([...trAgain.imports.get(stahl).path], [...impOpen.path], 'Weg exakt wiederhergestellt');
  trAgain.factor[gapCell] = 0.5;
  put(g, 'erase', 6, 0, 6, 0);
  put(g, 'road', 6, 0, 6, 0);
  assert.equal(g.time, t0);
  const trCoalesced = transportOf(g, c);
  assert.deepEqual([...trCoalesced.imports.get(stahl).path], [...impOpen.path], 'zusammengefasst: exakter Weg');
  assert.ok(Math.abs(trCoalesced.factor[gapCell] - 0.5) < 1e-6, 'ohne Zwischenleser bleibt Stau auf wiederhergestellter Zelle erhalten');

  // 3) Reiner Ausbau einer bestehenden Fabrikhalle ändert weder Route noch Kapazität
  const g2 = new Game({ seed: 3, startMoney: 20000 });
  g2.mainFob(0).store.bm = 30000;
  const c2 = g2.city[0];
  const fab = [...c2.ents.values()].find((e) => e.produces?.includes('tank'));
  assert.ok(fab, 'Start-Fabrikhalle vorhanden');
  const before = transportOf(g2, c2);
  const beforeCap = Array.from(before.cap);
  const beforeLanes = Array.from(before.lanes);
  const beforeList = [...before.list];
  const beforeSupply = [...(before.supply.get(fab.cityCell) ?? [])];
  const beforeRoutes = [...before.routes.entries()].map(([k, v]) => [k, v.to, v.dist, v.path ? [...v.path] : null]);
  assert.ok(g2.issue(0, { type: 'cityUpgrade', buildingId: fab.id }).ok, 'Fabrikhalle ausbauen');
  const after = transportOf(g2, c2);
  assert.deepEqual(Array.from(after.cap), beforeCap, 'Kapazität nach Ausbau unverändert');
  assert.deepEqual(Array.from(after.lanes), beforeLanes, 'Spuren nach Ausbau unverändert');
  assert.deepEqual([...after.list], beforeList, 'Straßenliste nach Ausbau unverändert');
  assert.deepEqual([...(after.supply.get(fab.cityCell) ?? [])], beforeSupply, 'Versorgungsweg nach Ausbau unverändert');
  assert.deepEqual([...after.routes.entries()].map(([k, v]) => [k, v.to, v.dist, v.path ? [...v.path] : null]), beforeRoutes, 'Lieferwege unverändert');
});

test('Gleichstand und Rückkehr eines Wohnankers: Pendlerweg und Besitzer wechseln exakt hin und zurück', () => {
  const g = new Game({ seed: 3, startMoney: 10000 });
  const c = netEdge(g);
  // Start-Wohnen aus netBase (0..2, 1) räumen, damit exakt zwei gleichweit entfernte Wohnanker zählen
  put(g, 'erase', 0, 1, 2, 1);
  // Zwei einzelne Wohnanker bei (2, 1) und (7, 1); Werk 2×2 bei (4..5, 1..2) mit Anschlüssen (4, 0) und (5, 0):
  //   (4, 0) -> (2, 0) = 2 Kanten; (5, 0) -> (7, 0) = 2 Kanten -> exakter Gleichstand!
  put(g, 'res', 2, 1, 2, 1);
  put(g, 'res', 7, 1, 7, 1);
  put(g, 'steel', 4, 1, 5, 2);
  const resL = finish(g, 2, 1);
  const resR = finish(g, 7, 1);
  const work = finish(g, 4, 1);
  c.ver++;

  const snap = () => {
    const tr = transportOf(g, c);
    const comm = tr.commute.get(work);
    const startCell = comm ? comm[0] : -1;
    return {
      comm: comm ? [...comm] : null,
      owner: startCell >= 0 ? tr.fields.res.owner[startCell] : -1,
      route: tr.routes.get(work) ? { to: tr.routes.get(work).to, dist: tr.routes.get(work).dist, path: tr.routes.get(work).path ? [...tr.routes.get(work).path] : null } : null,
      imp: tr.imports.get(work) ? { from: tr.imports.get(work).from, dist: tr.imports.get(work).dist, path: [...tr.imports.get(work).path] } : null,
      cap: Array.from(tr.cap),
      lanes: Array.from(tr.lanes),
    };
  };

  const s0 = snap();
  assert.ok(s0.comm && s0.comm.length === 3, 'Pendlerweg mit 3 Straßenzellen (2 Kanten)');
  assert.equal(s0.owner, resL, 'bei Gleichstand gewinnt der erste Anschluss/Wohnanker');
  assert.deepEqual(s0.comm, [at(g, 4, 0), at(g, 3, 0), at(g, 2, 0)]);

  // Beschuss nahe resL löst Flucht nur bei resL aus (cityNoise wirkt auf Wohnzellen in der Konfliktzone)
  c.inZone[resL] = 1;
  c.inZone[resR] = 0;
  const qL = resL % c.cols;
  const rL = (resL - qL) / c.cols;
  cityNoise(g, (qL + 0.5) * c.cell, (rL + 0.5) * c.cell);
  assert.ok(c.flee[resL] > 0, 'linker Wohnanker geflohen');
  assert.equal(c.flee[resR], 0, 'rechter Wohnanker bleibt bewohnt');

  const sFled = snap();
  assert.equal(sFled.owner, resR, 'während Flucht wechselt Besitzer auf den zweiten Wohnanker');
  assert.deepEqual(sFled.comm, [at(g, 5, 0), at(g, 6, 0), at(g, 7, 0)], 'exakter Weg zum zweiten Wohnanker');
  assert.deepEqual(sFled.route, s0.route, 'Lieferweg unverändert');
  assert.deepEqual(sFled.imp, s0.imp, 'Einfuhrweg unverändert');
  assert.deepEqual(sFled.cap, s0.cap, 'Kapazität unverändert');
  assert.deepEqual(sFled.lanes, s0.lanes, 'Spuren unverändert');

  // Zeit ablaufen lassen bis Rückkehr (flee -> 0)
  run(g, CITY.flee.calm + 1);
  assert.equal(c.flee[resL], 0, 'linker Wohnanker zurückgekehrt');
  const sBack = snap();
  assert.equal(sBack.owner, s0.owner, 'nach Rückkehr gewinnt wieder der erste Gleichstand-Anker');
  assert.deepEqual(sBack.comm, s0.comm, 'Pendlerweg exakt wiederhergestellt');
  assert.deepEqual(sBack.route, s0.route, 'Lieferweg weiterhin unverändert');
  assert.deepEqual(sBack.imp, s0.imp, 'Einfuhrweg weiterhin unverändert');
});

