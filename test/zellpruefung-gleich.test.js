// Gleichheitstest für Paket „Stadt-B“ (Auflage Schutz.md §6 Lücke 4 und §9):
// Vergleicht die optimierten Zellprüfungs- und Straßennetz-Funktionen in js/game/city/cells.js und js/game/city/roadnet.js
// gegen unveränderte, zwangsläufig ungecachte Referenzfassungen des Stands vor Stadt-B über alle Zellen mehrerer Spielstände
// (Seeds 3, 7, 11; Eroberung mit 4 KIs; buildRules: true; früh und spät), inkl. Ablehnungsgründen (buildWhy) und Fällen
// direkt nach placeCell / cmdCity im selben Tick. Keine Zeitgrenzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY } from '../js/data/city.js';
import { KINDS, KIND_ID } from '../js/data/citykinds.js';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { gridBfs, bfsPath } from '../js/game/city/gridbfs.js';
import {
  isFlat, idx, sizeOf, anchorOf, cellsOf, cellRect, eachTile, cellFree, roadAt, hasRoad,
  roadsAround, accessCells, canZone, townHallCells, mainAccess, roadLinked, roadLinkWhy,
  stampDisc, inClaim, buildWhy, buildAllowed, nbrsOf, airLinked, depotCell,
} from '../js/game/city/cells.js';
import { mainRoadReach, mainZone, connectPath, importReach } from '../js/game/city/roadnet.js';
import { once, withValue } from './util.js';

// ---- Unveränderte Referenzfassungen (Stand vor Stadt-B, ohne Cache) ----

const REF_CHAIN = new Set(['res', 'com', 'bm'].map((k) => KIND_ID[k]));
const REF_NO_ROAD_LINK = new Set(['stand', 'atc', 'depot']);

function refNbrsOf(c, i) {
  const col = i % c.cols;
  const row = (i - col) / c.cols;
  const out = [];
  if (col > 0) out.push(i - 1);
  if (col < c.cols - 1) out.push(i + 1);
  if (row > 0) out.push(i - c.cols);
  if (row < c.rows - 1) out.push(i + c.cols);
  return out;
}

function refCellFree(game, c, col, row) {
  let ok = true;
  eachTile(game, c, col, row, (x, y) => {
    const i = game.grid.idx(x, y);
    if (game.grid.terrain[i] || game.grid.prop?.[i] || (game.grid.struct[i] && game.grid.struct[i] !== c.gridId)) ok = false;
  });
  return ok;
}

function refRoadNext(c, col, row) {
  return (
    (col > 0 && roadAt(c, idx(c, col - 1, row))) ||
    (col < c.cols - 1 && roadAt(c, idx(c, col + 1, row))) ||
    (row > 0 && roadAt(c, idx(c, col, row - 1))) ||
    (row < c.rows - 1 && roadAt(c, idx(c, col, row + 1)))
  );
}

function refHasRoad(c, col, row) {
  const i0 = idx(c, col, row);
  if (c.part?.[i0] || c.plot?.[i0]) {
    const all = cellsOf(c, i0);
    const direct = (cs) => cs.some((j) => refRoadNext(c, j % c.cols, Math.floor(j / c.cols)));
    if (direct(all)) return true;
    const k = c.kind[i0];
    if (!REF_CHAIN.has(k)) return false;
    const a = anchorOf(c, i0);
    for (const j of all) {
      const q = j % c.cols;
      const r = (j - q) / c.cols;
      for (const [x, y] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) {
        if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
        const n = idx(c, x, y);
        if (c.kind[n] === k && anchorOf(c, n) !== a && direct(cellsOf(c, n))) return true;
      }
    }
    return false;
  }
  if (refRoadNext(c, col, row)) return true;
  const k = c.kind[idx(c, col, row)];
  if (!REF_CHAIN.has(k)) return false;
  return (
    (col > 0 && c.kind[idx(c, col - 1, row)] === k && refRoadNext(c, col - 1, row)) ||
    (col < c.cols - 1 && c.kind[idx(c, col + 1, row)] === k && refRoadNext(c, col + 1, row)) ||
    (row > 0 && c.kind[idx(c, col, row - 1)] === k && refRoadNext(c, col, row - 1)) ||
    (row < c.rows - 1 && c.kind[idx(c, col, row + 1)] === k && refRoadNext(c, col, row + 1))
  );
}

function refRoadsAround(c, cells, out) {
  for (const j of cells) {
    const q = j % c.cols;
    const r = (j - q) / c.cols;
    for (const [x, y] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) {
      if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
      const n = idx(c, x, y);
      if (roadAt(c, n) && !out.includes(n)) out.push(n);
    }
  }
  return out;
}

function refAccessCells(c, a) {
  const anchor = anchorOf(c, a);
  const k = c.kind[anchor];
  const cells = cellsOf(c, anchor);
  const own = refRoadsAround(c, cells, []);
  if (own.length || !REF_CHAIN.has(k)) return own;
  const out = [];
  for (const j of cells) {
    const q = j % c.cols;
    const r = (j - q) / c.cols;
    for (const [x, y] of [[q - 1, r], [q + 1, r], [q, r - 1], [q, r + 1]]) {
      if (x < 0 || y < 0 || x >= c.cols || y >= c.rows) continue;
      const n = idx(c, x, y);
      if (c.kind[n] !== k || anchorOf(c, n) === anchor) continue;
      refRoadsAround(c, cellsOf(c, anchorOf(c, n)), out);
    }
  }
  return out;
}

function refStampDisc(near, c, x, y, R) {
  const cell = c.cell;
  const rc = Math.ceil(R / cell);
  const cr = Math.floor((y - c.y0) / cell);
  const cc = Math.floor((x - c.x0) / cell);
  const R2 = R * R;
  const lo = Math.max(0, cc - rc);
  const hi = Math.min(c.cols - 1, cc + rc);
  for (let r = Math.max(0, cr - rc); r <= Math.min(c.rows - 1, cr + rc); r++) {
    const dy = c.y0 + (r + 0.5) * cell - y;
    const rest = R2 - dy * dy;
    if (rest < 0) continue;
    const hw = Math.sqrt(rest);
    let q0 = Math.max(lo, Math.ceil((x - hw - c.x0) / cell - 0.5) - 1);
    let q1 = Math.min(hi, Math.floor((x + hw - c.x0) / cell - 0.5) + 1);
    const inside = (q) => {
      const dx = c.x0 + (q + 0.5) * cell - x;
      return dx * dx + dy * dy <= R2;
    };
    while (q0 <= q1 && !inside(q0)) q0++;
    while (q1 >= q0 && !inside(q1)) q1--;
    if (q0 <= q1) near.fill(1, r * c.cols + q0, r * c.cols + q1 + 1);
  }
}

/** Referenzfassung von enemyNear (ungecacht, rechnet jeden Aufruf frisch aus game.units, game.buildings, game.city). */
function refEnemyNear(game, c) {
  const team = c.team;
  const cities = game.city ?? [];
  const near = new Uint8Array(c.cols * c.rows);
  const R = CITY.build.enemyR;
  const stamp = (x, y) => refStampDisc(near, c, x, y, R);
  const seen = game.fog[team];
  for (const u of game.units) {
    if (u.alive && u.team !== team && !u.def.air && seen.isVisible(u.x, u.y)) stamp(u.x, u.y);
  }
  for (const b of game.buildings) {
    if (b.alive && b.team !== team) stamp(b.x, b.y);
  }
  for (const o of cities) {
    if (!o || o.team === team) continue;
    for (const j of o.list) {
      if (isFlat(o.kind[j])) continue;
      const col = j % o.cols;
      const x = o.x0 + (col + 0.5) * o.cell;
      const y = o.y0 + ((j - col) / o.cols + 0.5) * o.cell;
      stamp(x, y);
    }
  }
  return near;
}

/** Referenzfassung von roadLinked (ungecacht). */
function refRoadLinked(game, c) {
  const n = c.cols * c.rows;
  const r = gridBfs(c, mainAccess(game, c), (j) => roadAt(c, j), CITY.transport.maxDist, { scratch: true });
  const mask = new Uint8Array(n);
  for (let h = 0; h < r.count; h++) for (const j of refNbrsOf(c, r.queue[h])) mask[j] = 1;
  return mask;
}

function refNeedsLink(game, kind) {
  return !!game.buildRules && CITY.build.needRoad && !REF_NO_ROAD_LINK.has(kind) && !(kind && isFlat(KIND_ID[kind]));
}

function refTaxiLinked(c, cells) {
  const air = airLinked(c);
  return cells.some((j) => refNbrsOf(c, j).some((n) => c.kind[n] === KIND_ID.taxi && air[n]));
}

function refRoadLinkWhy(game, c, cells, kind, linkMask = refRoadLinked(game, c)) {
  if (!refNeedsLink(game, kind)) return null;
  if (kind === 'heliport') {
    if (cells.some((j) => linkMask[j])) return null;
    return refTaxiLinked(c, cells) ? null : 'heli';
  }
  if (cells.some((j) => linkMask[j])) return null;
  const id = KIND_ID[kind];
  if (kind && REF_CHAIN.has(id)) {
    const own = new Set(cells);
    for (const j of cells) {
      for (const q of refNbrsOf(c, j)) {
        if (own.has(q) || c.kind[q] !== id) continue;
        if (cellsOf(c, anchorOf(c, q)).some((x) => linkMask[x])) return null;
      }
    }
  }
  return 'road';
}

function refClaimAny(kind) {
  return !!kind && CITY.build.anyClaim.includes(kind);
}

/** Referenzfassung von buildWhy mit optional vorberechneter enemyNear-/roadLinked-Maske (bei unverändertem Stand identisch). */
function refBuildWhy(game, c, i, kind, nearMask = refEnemyNear(game, c), linkMask = refRoadLinked(game, c)) {
  if (!game.buildRules) return null;
  if (kind !== 'road' && kind !== 'runway' && kind !== 'taxi' && kind !== 'rail' && !refClaimAny(kind) && !inClaim(c, i, kind)) return 'territory';
  const col = i % c.cols;
  const x = c.x0 + (col + 0.5) * c.cell;
  const y = c.y0 + ((i - col) / c.cols + 0.5) * c.cell;
  if (!game.fog[c.team].isExplored(x, y)) return 'unexplored';
  const z = game.zone;
  if (c.own && !c.own[i]) return c.inZone[i] ? 'zone' : 'quarter';
  if (CITY.build.noZone && z && (x - z.x) ** 2 + (y - z.y) ** 2 <= z.r * z.r) return 'zone';
  if (nearMask[i]) return 'enemy';
  if (!kind || sizeOf(kind) === 1) return refRoadLinkWhy(game, c, [i], kind, linkMask);
  return null;
}

function refBuildAllowed(game, c, i, kind, nearMask, linkMask) {
  return canZone(game, c, i) && refBuildWhy(game, c, i, kind, nearMask, linkMask) === null;
}

function refRoadReach(c, starts) {
  const n = c.cols * c.rows;
  const from = [];
  for (const i of starts) if (roadAt(c, i)) from.push(i);
  const r = gridBfs(c, from, (j) => roadAt(c, j), CITY.transport.maxDist, { scratch: true });
  const reach = new Uint8Array(n);
  for (let k = 0; k < r.count; k++) reach[r.queue[k]] = 1;
  return reach;
}

function refMainZone(game, c) {
  const zone = new Uint8Array(c.cols * c.rows);
  const a = depotCell(c);
  if (a < 0) return zone;
  for (const j of cellsOf(c, a)) for (const n of refNbrsOf(c, j)) zone[n] = 1;
  for (const j of townHallCells(game, c, false)) zone[j] = 1;
  return zone;
}

/** Referenzfassung von connectPath (inkl. alter atEnd-Closure mit nbrsOf). */
function refConnectPath(game, c, cells, pay, goal = null, have = refRoadsAround(c, cells, []), max = CITY.transport.connectMax) {
  const reach = goal ?? refRoadReach(c, mainAccess(game, c));
  const zone = goal ? null : refMainZone(game, c);
  const atEnd = (i) => !!zone?.[i] || refNbrsOf(c, i).some((j) => reach[j]);
  if (have.some((j) => reach[j])) return [];
  if (max < 1) return null;
  const n = c.cols * c.rows;
  const nearMask = pay ? refEnemyNear(game, c) : null;
  const linkMask = pay ? refRoadLinked(game, c) : null;
  const inside = new Set(cells);
  const ok = (j) => !c.kind[j] && !inside.has(j) && (pay ? refBuildAllowed(game, c, j, 'road', nearMask, linkMask) : canZone(game, c, j)) && refCellFree(game, c, j % c.cols, Math.floor(j / c.cols));
  const starts = [];
  for (const i of cells) for (const j of refNbrsOf(c, i)) if (ok(j)) starts.push(j);
  const own = pay ? refRoadReach(c, have) : null;
  for (let i = 0; own && i < n; i++) {
    if (!own[i] || !roadAt(c, i)) continue;
    for (const j of refNbrsOf(c, i)) if (ok(j)) starts.push(j);
  }
  const r = gridBfs(c, starts, ok, max, { base: 1, goal: atEnd, scratch: true });
  if (r.end < 0) return null;
  return bfsPath(r, r.end);
}

// ---- Gemeinsame Vergleichshelfer ----

const CHECK_KINDS = [undefined, 'road', 'res', 'com', 'bm', 'depot', 'heliport', 'runway', 'stand', 'factory'];

/** Vergleicht alle geänderten Funktionen über sämtliche Zellen einer Stadt c gegen die ungecachten Referenzfassungen. */
function assertCityEqual(game, c, tag, { checkAllCells = true, checkConnect = true } = {}) {
  const n = c.cols * c.rows;
  const refLink = refRoadLinked(game, c);
  const gotLink = roadLinked(game, c);
  assert.deepEqual(gotLink, refLink, `${tag}: roadLinked weicht ab`);

  const refZone = refMainZone(game, c);
  const gotZone = mainZone(game, c);
  assert.deepEqual(gotZone, refZone, `${tag}: mainZone weicht ab`);

  const refNear = refEnemyNear(game, c);

  if (checkAllCells) {
    for (let i = 0; i < n; i++) {
      const col = i % c.cols;
      const row = (i - col) / c.cols;

      // nbrsOf: exakte Reihenfolge
      assert.deepEqual(nbrsOf(c, i), refNbrsOf(c, i), `${tag}: nbrsOf(${i})`);

      // cellFree
      assert.equal(cellFree(game, c, col, row), refCellFree(game, c, col, row), `${tag}: cellFree(${col},${row})`);

      // buildWhy + buildAllowed über alle relevanten Arten (inkl. Ablehnungsgründe)
      for (const kind of CHECK_KINDS) {
        const expectedWhy = refBuildWhy(game, c, i, kind, refNear, refLink);
        const actualWhy = buildWhy(game, c, i, kind);
        assert.equal(actualWhy, expectedWhy, `${tag}: buildWhy(${i}, ${kind}) erwartet ${expectedWhy}, bekommen ${actualWhy}`);
        assert.equal(buildAllowed(game, c, i, kind), canZone(game, c, i) && expectedWhy === null, `${tag}: buildAllowed(${i}, ${kind})`);
      }
    }
  } else {
    // Vollständige Prüfung von buildWhy/buildAllowed für 'road', 'res', 'com', 'bm', 'heliport', undefined über alle Zellen
    const fastKinds = [undefined, 'road', 'res', 'com', 'bm', 'heliport'];
    for (let i = 0; i < n; i++) {
      for (const kind of fastKinds) {
        const expectedWhy = refBuildWhy(game, c, i, kind, refNear, refLink);
        const actualWhy = buildWhy(game, c, i, kind);
        assert.equal(actualWhy, expectedWhy, `${tag}: buildWhy(${i}, ${kind})`);
        assert.equal(buildAllowed(game, c, i, kind), canZone(game, c, i) && expectedWhy === null, `${tag}: buildAllowed(${i}, ${kind})`);
      }
    }
  }

  // roadsAround, accessCells, hasRoad, roadLinkWhy für belegte Gebäude/Anker
  const seenAnchors = new Set();
  for (const j of c.list) {
    const a = anchorOf(c, j);
    if (seenAnchors.has(a)) continue;
    seenAnchors.add(a);
    const cells = cellsOf(c, a);
    assert.deepEqual(roadsAround(c, cells, []), refRoadsAround(c, cells, []), `${tag}: roadsAround(anchor=${a})`);
    assert.deepEqual(accessCells(c, a), refAccessCells(c, a), `${tag}: accessCells(anchor=${a})`);
    const col = a % c.cols;
    const row = (a - col) / c.cols;
    assert.equal(hasRoad(c, col, row), refHasRoad(c, col, row), `${tag}: hasRoad(${col},${row})`);
    const k = KINDS[c.kind[a] - 1];
    assert.equal(roadLinkWhy(game, c, cells, k), refRoadLinkWhy(game, c, cells, k, refLink), `${tag}: roadLinkWhy(${a},${k})`);
  }

  // connectPath (atEnd ohne Allokationen) an mehreren Startplätzen, mit und ohne Zielnetz
  if (checkConnect) {
    const imp = importReach(c);
    let tested = 0;
    for (const a of seenAnchors) {
      if (isFlat(c.kind[a])) continue;
      const cells = cellsOf(c, a);
      assert.deepEqual(connectPath(game, c, cells, true, null), refConnectPath(game, c, cells, true, null), `${tag}: connectPath(pay, main, a=${a})`);
      assert.deepEqual(connectPath(game, c, cells, false, null), refConnectPath(game, c, cells, false, null), `${tag}: connectPath(free, main, a=${a})`);
      if (imp) assert.deepEqual(connectPath(game, c, cells, true, imp), refConnectPath(game, c, cells, true, imp), `${tag}: connectPath(pay, imp, a=${a})`);
      if (++tested >= 12) break;
    }
  }
}

/** Partie aufsetzen (Eroberung mit 4 KIs, Baugebiet an, Fluss, Forschung). */
function startMatch(seed) {
  const game = new Game({ seed, conquest: true, players: 4, river: true, research: true, buildRules: true });
  const diffs = ['normal', 'hard', 'normal', 'easy'];
  const ais = diffs.map((d, t) => new AI(game, t, d));
  return { game, ais };
}

function advance(game, ais, ticks, dt = 0.05) {
  for (let k = 0; k < ticks && game.winner === null; k++) {
    game.update(dt);
    for (const ai of ais) ai.update(dt);
  }
}

// ---- Schnelle Tests (laufen im Deploy-Tor und test:fast) ----

test('stampDisc: bitgleich zur Referenzfassung über Zufallspunkte, Ränder und kleine/große Radien', () => {
  const c = { x0: 0, y0: 0, cell: CITY.cell, cols: 60, rows: 60 };
  const n = c.cols * c.rows;
  let s = 1234567;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const radii = [0, 1, CITY.cell * 0.5, CITY.cell * 1.5, CITY.build.enemyR, CITY.build.enemyR * 1.3];
  for (let k = 0; k < 80; k++) {
    const x = (rnd() * (c.cols + 4) - 2) * c.cell;
    const y = (rnd() * (c.rows + 4) - 2) * c.cell;
    const R = radii[k % radii.length];
    const got = new Uint8Array(n);
    const ref = new Uint8Array(n);
    stampDisc(got, c, x, y, R);
    refStampDisc(ref, c, x, y, R);
    assert.deepEqual(got, ref, `stampDisc Abweichung Fall ${k} (${x}, ${y}, R=${R})`);
  }
});

test('Zellprüfung: Gleichheit direkt nach placeCell / cmdCity im selben Tick und bei Gegner-Invalidierung', () => {
  const { game, ais } = startMatch(7);
  // 10 s Anlauf (dt=0.1 → sicher unter 5 s auch bei Parallellauf), Startviertel und KI-Takt sind aktiv
  advance(game, ais, 100, 0.1);

  // 1) Ausgangszustand (alle 4 Teams, alle Zellen für schnelle Arten + Stichproben)
  for (const c of game.city) assertCityEqual(game, c, `seed7-10s-t${c.team}`, { checkAllCells: false, checkConnect: true });

  // 2) Live-Haken auf game.issue während echter aiCity-Schritte (direkt nach placeCell im selben Tick!)
  for (let t = 0; t < game.teams.length; t++) {
    game.teams[t].res.money += 3000;
    const m = game.mainFob(t);
    if (m) m.store.bm += 1000;
  }
  const origIssue = game.issue.bind(game);
  let cityCmdsChecked = 0;
  game.issue = (team, cmd) => {
    const res = origIssue(team, cmd);
    if (res.ok && cmd.type === 'city' && cityCmdsChecked < 4) {
      cityCmdsChecked++;
      // Direkt nach placeCell / cmdCity im selben Tick (game.time unverändert!): eigenes UND fremdes Team prüfen
      assertCityEqual(game, game.city[team], `nach-placeCell#${cityCmdsChecked}-own-t${team}`, { checkAllCells: false, checkConnect: false });
      const foe = (team + 1) % game.city.length;
      assertCityEqual(game, game.city[foe], `nach-placeCell#${cityCmdsChecked}-foe-t${foe}`, { checkAllCells: false, checkConnect: false });
    }
    return res;
  };
  try {
    advance(game, ais, 120, 0.1); // 12 s → jede KI hat mindestens zwei Stadt-Takte
  } finally {
    game.issue = origIssue;
  }
  assert.ok(cityCmdsChecked >= 2, `mindestens zwei city-Befehle aus aiCity/placeCell direkt im selben Tick geprüft (waren ${cityCmdsChecked})`);

  // 3) Gezielte Cache-Invalidierung für enemyNear im selben Tick (game.time unverändert!):
  //    (a) Gegner baut ein Nicht-Straßen-Gebäude, (b) Gegner baut eine Straße, (c) Gegner reißt ein Gebäude ab,
  //    (d) gegnerisches Militärgebäude stirbt (b.alive = false bei gleicher buildings.length),
  //    (e) gegnerisches Militärgebäude wird bei gleicher Array-Länge ersetzt,
  //    (f) CITY.build.enemyR wird vorübergehend geändert.
  const c0 = game.city[0];
  const c1 = game.city[1];
  // Vorwärmen des Caches im aktuellen Tick
  for (let i = 0; i < c0.cols * c0.rows; i += 37) buildWhy(game, c0, i, 'road');

  // (a) Gegner (Team 1) weist ein Haus aus
  const mask1 = roadLinked(game, c1);
  let spotRes = -1;
  for (let i = 0; i < c1.cols * c1.rows; i++) {
    if (!c1.kind[i] && mask1[i] && buildAllowed(game, c1, i, 'res') && cellFree(game, c1, i % c1.cols, Math.floor(i / c1.cols))) {
      spotRes = i;
      break;
    }
  }
  assert.ok(spotRes >= 0, 'Bauplatz für Gegner-Haus gefunden');
  game.teams[1].res.money += 1000;
  const colR = spotRes % c1.cols;
  const rowR = (spotRes - colR) / c1.cols;
  assert.ok(game.issue(1, { type: 'city', kind: 'res', c0: colR, r0: rowR, c1: colR, r1: rowR }).ok);
  assertCityEqual(game, c0, 'inval-foe-add-res', { checkAllCells: false, checkConnect: false });

  // (b) Gegner weist eine Straße aus (o.ver++, aber flache Zelle → Maske darf sich nicht ändern)
  let spotRoad = -1;
  for (let i = 0; i < c1.cols * c1.rows; i++) {
    if (!c1.kind[i] && mask1[i] && buildAllowed(game, c1, i, 'road') && cellFree(game, c1, i % c1.cols, Math.floor(i / c1.cols))) {
      spotRoad = i;
      break;
    }
  }
  assert.ok(spotRoad >= 0, 'Bauplatz für Gegner-Straße gefunden');
  const colRd = spotRoad % c1.cols;
  const rowRd = (spotRoad - colRd) / c1.cols;
  assert.ok(game.issue(1, { type: 'city', kind: 'road', c0: colRd, r0: rowRd, c1: colRd, r1: rowRd }).ok);
  assertCityEqual(game, c0, 'inval-foe-add-road', { checkAllCells: false, checkConnect: false });

  // (c) Gegner reißt das eben gesetzte Haus im selben Tick wieder ab
  assert.ok(game.issue(1, { type: 'city', kind: 'erase', c0: colR, r0: rowR, c1: colR, r1: rowR }).ok);
  assertCityEqual(game, c0, 'inval-foe-erase-res', { checkAllCells: false, checkConnect: false });

  // (d) Gegnerisches Militärgebäude stirbt und ein anderes wird bei gleicher buildings.length am Folgetick platziert
  //     (fängt naive statische Caches ab, die nur game.buildings.length prüfen!)
  const foeBld = game.buildings.find((b) => b.alive && b.team === 1 && !b.main);
  if (foeBld) {
    const oldLen = game.buildings.length;
    foeBld.alive = false;
    foeBld.demolished = true;
    game.update(0.05); // cleanup entfernt foeBld (length - 1)
    // Neues Gegnergebäude an freier Kachel in der eigenen Ecke spawnen, sodass buildings.length wieder gleich oldLen ist
    const m1 = game.mainFob(1);
    if (m1) {
      for (let dc = -8; dc <= 8 && game.buildings.length < oldLen; dc++) {
        for (let dr = -8; dr <= 8 && game.buildings.length < oldLen; dr++) {
          const cx = m1.cx + dc;
          const cy = m1.cy + dr;
          if (cx < 2 || cy < 2 || cx >= game.grid.cols - 2 || cy >= game.grid.rows - 2) continue;
          if (game.canPlace(1, 'tower', cx * game.grid.tile, cy * game.grid.tile).ok) {
            game.spawnBuilding('tower', 1, cx, cy, { built: true });
          }
        }
      }
    }
    const refSwap = refEnemyNear(game, c0);
    game.fog[0].revealAll();
    withValue(CITY.build, 'noZone', false, () => {
      for (let i = 0; i < c0.cols * c0.rows; i++) {
        if (c0.own && !c0.own[i]) continue;
        assert.equal(buildWhy(game, c0, i, 'road') === 'enemy', !!refSwap[i], `inval-foe-bld-swap(${i})`);
      }
    });
  } else {
    game.fog[0].revealAll();
  }

  // (e) Gegnerisches Militärgebäude verschoben + neuer Tick (gleiche Referenz, gleiche buildings.length, geänderte x/y)
  const foeMain = game.buildings.find((b) => b.alive && b.team === 1);
  assert.ok(foeMain, 'gegnerisches Militärgebäude vorhanden');
  const oldX = foeMain.x;
  foeMain.x += CITY.cell * 3;
  const savedTime = game.time;
  game.time += 0.05;
  const refMoved = refEnemyNear(game, c0);
  withValue(CITY.build, 'noZone', false, () => {
    for (let i = 0; i < c0.cols * c0.rows; i++) {
      if (c0.own && !c0.own[i]) continue;
      assert.equal(buildWhy(game, c0, i, 'road') === 'enemy', !!refMoved[i], `inval-foe-bld-moved(${i})`);
    }
  });
  foeMain.x = oldX;

  // (f) CITY.build.enemyR vorübergehend verändert (neuer Tick)
  game.time += 0.05;
  withValue(CITY.build, 'enemyR', CITY.build.enemyR * 1.5, () => {
    const refWide = refEnemyNear(game, c0);
    withValue(CITY.build, 'noZone', false, () => {
      for (let i = 0; i < c0.cols * c0.rows; i++) {
        if (c0.own && !c0.own[i]) continue;
        assert.equal(buildWhy(game, c0, i, 'road') === 'enemy', !!refWide[i], `inval-enemyR(${i})`);
      }
    });
  });
  game.time = savedTime;

  // (g) Nächster Simulationsschritt (game.time rückt vor → mobile sichtbare Bodeneinheiten neu gestempelt)
  advance(game, ais, 2);
  assertCityEqual(game, c0, 'inval-next-tick', { checkAllCells: false, checkConnect: false });
});

// ---- Gründlicher Mehrfach-Seed-Vergleich früh und spät (Eroberung 4 KIs, buildRules: true) ----

for (const seed of [3, 7, 11]) {
  const runSeed = once(() => {
    const { game, ais } = startMatch(seed);
    // Früher Stand: 2 Spielminuten (dt=0.1 → 1200 Schritte, schnell und mit aktivem Stadtausbau)
    advance(game, ais, 1200, 0.1);
    const earlyCheck = [];
    for (const c of game.city) {
      assertCityEqual(game, c, `seed${seed}-frueh-t${c.team}`, { checkAllCells: true, checkConnect: true });
      earlyCheck.push(c.list.length);
    }
    // Später Stand: bis 8 Spielminuten (weitere 3600 Schritte, große Städte, Gefecht, Ruinen, Plots)
    advance(game, ais, 3600, 0.1);
    const lateCheck = [];
    for (const c of game.city) {
      assertCityEqual(game, c, `seed${seed}-spaet-t${c.team}`, { checkAllCells: true, checkConnect: true });
      lateCheck.push(c.list.length);
    }
    // Direkt nach einem eigenen cmdCity (Straße + Wohnen) im späten Stand im selben Tick erneut prüfen
    const c0 = game.city[0];
    const m0 = roadLinked(game, c0);
    for (let i = 0; i < c0.cols * c0.rows; i++) {
      if (!c0.kind[i] && m0[i] && buildAllowed(game, c0, i, 'road') && cellFree(game, c0, i % c0.cols, Math.floor(i / c0.cols))) {
        game.teams[0].res.money += 500;
        const main = game.mainFob(0);
        if (main) main.store.bm += 500;
        const col = i % c0.cols;
        const row = (i - col) / c0.cols;
        if (game.issue(0, { type: 'city', kind: 'road', c0: col, r0: row, c1: col, r1: row }).ok) {
          assertCityEqual(game, c0, `seed${seed}-spaet-nach-road`, { checkAllCells: false, checkConnect: true });
          break;
        }
      }
    }
    return { earlyCheck, lateCheck };
  });

  test(`Zellprüfung Gleichheit Seed ${seed}: früh (2 min) und spät (8 min), alle Zellen & Teams [langsam]`, () => {
    const res = runSeed();
    assert.ok(res.earlyCheck.every((n) => n > 0), `Seed ${seed}: alle 4 Städte früh aktiv`);
    assert.ok(res.lateCheck.some((n, k) => n >= res.earlyCheck[k]), `Seed ${seed}: Städte spät gewachsen`);
  });
}
