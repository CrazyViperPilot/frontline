// Megawerk (PRD §15 „Megawerk“, js/game/city/mega.js, js/render3d/megaworks3d.js):
// Prüft Verschmelzen (4 gleiche Stufe-3-Werke im 4 × 4-Quadrat, negativ bei 3 / gemischt / Stufe 2 / Lücke / Versatz / Schaden / Kraftwerk),
// Leistung (× CITY.mega.mul), Rohwarenbedarf, Personal/Strom (4×), Zählung als 1 Gebäude, Zerstörung (ganzes 4 × 4 Ruine),
// Abriss einer Zelle (ganzes 4 × 4 weg), Spielstand (speichern/laden + älterer Stand ohne c.mega), Determinismus (gleicher Seed),
// Flussanzeige (flow.js) und 3D-Modelle (megaworks3d.js: Geometrie, Teamfarbe, Leuchtfenster, Höhe, Budget ≤ 4× Stufe-3-Werk, keine NaN).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { CITY } from '../js/data/city.js';
import { KIND_ID, WORKS } from '../js/data/citykinds.js';
import { bigCells, bigSizeAt, cellsOf, isMega, isPart, sizeOf } from '../js/game/city/cells.js';
import { occupyCell, rebuildList, syncEntity, totals } from '../js/game/city/state.js';
import { canFormMega, formMega, mergeMegaWorks } from '../js/game/city/mega.js';
import { resourceFlow } from '../js/game/flow.js';
import { snapshotGame, restoreGame } from '../js/game/savegame.js';
import { MEGA_TALL } from '../js/render/cityspec.js';
import { MEGA_WORKS_KINDS, hasMegaWorks3d, megaWorksFx, megaWorksGeometry } from '../js/render3d/megaworks3d.js';
import { worksGeometry } from '../js/render3d/works3d.js';
import { trisOf } from '../js/render3d/solids3d.js';
import { flat } from './geohelp.js';

/** Freien Bereich (w × h Zellen) auf Stadt c suchen. */
function freeArea(c, w, h) {
  for (let r = 6; r < c.rows - h - 6; r++) {
    for (let q = 6; q < c.cols - w - 6; q++) {
      let ok = true;
      for (let y = r; y < r + h && ok; y++) {
        for (let x = q; x < q + w && ok; x++) {
          const i = y * c.cols + x;
          if (c.blocked[i] || c.kind[i]) ok = false;
        }
      }
      if (ok) return [q, r];
    }
  }
  throw new Error('Kein freier Bereich gefunden');
}

/** Zelle / Großbau direkt setzen (ohne Kosten, für kompakte Testaufstellungen). */
function put(g, c, q, r, kind, lv = 3) {
  const a = r * c.cols + q;
  const n = sizeOf(kind);
  const cells = n > 1 ? bigCells(c, a, n) : [a];
  for (const j of cells) {
    c.kind[j] = KIND_ID[kind];
    c.level[j] = kind === 'road' || kind === 'rail' ? 0 : lv;
    if (n > 1) c.part[j] = a + 1;
    if (kind !== 'road' && kind !== 'rail') occupyCell(g, c, j % c.cols, Math.floor(j / c.cols));
  }
  if (kind !== 'road' && kind !== 'rail') syncEntity(g, c, a);
  return a;
}

/** Saubere Teststadt für ein Werk-Quadrat mit 2-spuriger Straße, Bahnhof Stufe 3, Kraftwerken und Wohnen. */
function setupWorkCity(workKind, { seed = 7, merge = false } = {}) {
  const g = new Game({ seed });
  const c = g.city[0];
  for (const i of [...c.list]) {
    const e = c.ents.get(i);
    if (e) {
      e.alive = false;
      g.entities.delete(e.id);
      c.ents.delete(i);
    }
    c.kind[i] = 0;
    c.level[i] = 0;
    c.part[i] = 0;
    c.mega[i] = 0;
    c.plot[i] = 0;
  }
  c.list = [];
  c.depotMain = null;
  const [q0, r0] = freeArea(c, 26, 18);
  // Hauptlager
  const dep = put(g, c, q0, r0, 'depot', 3);
  c.depotMain = dep;
  // 2-spurige Hauptstraße (genug Kapazität ohne Stau) + Zubringer für die unteren Werke
  const roadR = r0 + 2;
  for (let l = 0; l < 2; l++) for (let q = q0; q <= q0 + 20; q++) put(g, c, q, roadR + l, 'road');
  const wq = q0 + 5;
  const wr = roadR + 2;
  for (let r = wr; r <= wr + 4; r++) {
    put(g, c, wq - 1, r, 'road');
    put(g, c, wq - 2, r, 'road');
  }
  for (let q = wq - 2; q <= wq + 4; q++) {
    put(g, c, q, wr + 4, 'road');
    put(g, c, q, wr + 5, 'road');
  }
  // Vier Stufe-3-Werke im 4 × 4-Quadrat
  for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(g, c, wq + dq, wr + dr, workKind, 3);
  // Güterbahnhof Stufe 3 direkt daneben + Gleis zum Kartenrand
  const stQ = wq + 5;
  const stR = wr + 1;
  put(g, c, stQ, stR, 'station', 3);
  for (let r = stR + 2; r < c.rows; r++) {
    c.blocked[r * c.cols + stQ] = 0;
    put(g, c, stQ, r, 'rail');
  }
  // Genug Strom, Wohnen und Gewerbe für volle Besetzung & Strom
  put(g, c, q0 + 3, r0, 'power', 3);
  put(g, c, q0 + 5, r0, 'power', 3);
  for (let k = 0; k < 12; k++) put(g, c, q0 + 8 + k, roadR - 1, 'res', 3);
  for (let k = 0; k < 4; k++) put(g, c, q0 + 8 + k, roadR - 2, 'com', 3);
  rebuildList(c);
  if (merge) formMega(g, c, wq, wr);
  c.popF = 480;
  g.teams[0].res.money = 1e6;
  return { g, c, wq, wr };
}

test('Megawerk bildet sich bei 4 gleichen Stufe-3-Werken im 4 × 4-Quadrat (beim Ausbau und über mergeMegaWorks)', () => {
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  const [q0, r0] = freeArea(c, 8, 8);
  for (let q = q0; q < q0 + 4; q++) put(g, c, q, r0 - 1, 'road');
  for (let q = q0; q < q0 + 4; q++) put(g, c, q, r0 + 4, 'road');
  // Drei schon auf Stufe 3, das vierte auf Stufe 2 kurz vor dem Ausbau
  put(g, c, q0, r0, 'bm', 3);
  put(g, c, q0 + 2, r0, 'bm', 3);
  put(g, c, q0, r0 + 2, 'bm', 3);
  const last = put(g, c, q0 + 2, r0 + 2, 'bm', 2);
  rebuildList(c);
  c.popF = 500;
  c.timer[last] = CITY.upgradeTime - 0.05;
  assert.equal(canFormMega(c, q0, r0, KIND_ID.bm), false, 'mit einem Werk auf Stufe 2 noch kein Megawerk');

  // Ein Wirtschaftsschritt hebt das vierte Werk auf Stufe 3 → automatische Verschmelzung!
  g.update(0.2);
  const anchor = (r0 + 1) * c.cols + (q0 + 1);
  assert.equal(isMega(c, anchor), true, 'Megawerk automatisch beim Ausbau entstanden');
  assert.equal(bigSizeAt(c, anchor), 4);
  const all = cellsOf(c, anchor);
  assert.equal(all.length, 16, 'alle 16 Zellen gehören zum Megawerk');
  assert.ok(all.every((j) => c.part[j] === anchor + 1 && isMega(c, j) && c.kind[j] === KIND_ID.bm && c.level[j] === 3));
  assert.equal(all.filter((j) => !isPart(c, j)).length, 1, 'genau eine Ankerzelle');
  const ent = c.ents.get(anchor);
  assert.ok(ent?.alive, 'eine gemeinsame Ziel-Entity');
  assert.equal(ent.def.hp, CITY.hp[3] * sizeOf('bm') * CITY.mega.hpMul, 'Trefferpunkte = 4 × Stufe-3-Werk');
  assert.match(ent.def.name, /Megawerk/);
  // Zählung: ein Gebäude, aber 4× Arbeitsplätze und 4× Strombedarf
  const t = totals(c);
  assert.equal(t.n.bm, 1, 'Megawerk zählt als 1 Gebäude');
  assert.equal(t.bm, CITY.jobs[3] * CITY.mega.works, '4 × 40 Arbeitsplätze');
});

test('Megawerk bildet sich NICHT bei 3 Werken, gemischten Arten, Stufe 2, Lücke, Versatz, Schaden oder Kraftwerk', () => {
  const checkNoMerge = (setup, msg) => {
    const g = new Game({ seed: 3 });
    const c = g.city[0];
    const [q0, r0] = freeArea(c, 10, 10);
    setup(g, c, q0, r0);
    rebuildList(c);
    assert.equal(mergeMegaWorks(g, c), 0, msg);
  };

  // Nur 3 Werke
  checkNoMerge((g, c, q, r) => {
    put(g, c, q, r, 'steel', 3);
    put(g, c, q + 2, r, 'steel', 3);
    put(g, c, q, r + 2, 'steel', 3);
  }, 'nicht bei 3 Werken');

  // Gemischte Arten
  checkNoMerge((g, c, q, r) => {
    put(g, c, q, r, 'steel', 3);
    put(g, c, q + 2, r, 'steel', 3);
    put(g, c, q, r + 2, 'steel', 3);
    put(g, c, q + 2, r + 2, 'bm', 3);
  }, 'nicht bei gemischten Arten');

  // Stufe 2
  checkNoMerge((g, c, q, r) => {
    for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(g, c, q + dq, r + dr, 'fuel', 2);
  }, 'nicht auf Stufe 2');

  // Lücke (1 Zelle Abstand)
  checkNoMerge((g, c, q, r) => {
    put(g, c, q, r, 'mun', 3);
    put(g, c, q + 3, r, 'mun', 3);
    put(g, c, q, r + 2, 'mun', 3);
    put(g, c, q + 3, r + 2, 'mun', 3);
  }, 'nicht bei Lücke');

  // Versetzte Lage (untere Reihe um 1 Zelle verschoben)
  checkNoMerge((g, c, q, r) => {
    put(g, c, q, r, 'kero', 3);
    put(g, c, q + 2, r, 'kero', 3);
    put(g, c, q + 1, r + 2, 'kero', 3);
    put(g, c, q + 3, r + 2, 'kero', 3);
  }, 'nicht bei versetzter Lage');

  // 8 × 2-Reihe statt 4 × 4-Quadrat
  checkNoMerge((g, c, q, r) => {
    for (let k = 0; k < 4; k++) put(g, c, q + k * 2, r, 'bm', 3);
  }, 'nicht bei 8 × 2-Reihe');

  // Beschädigtes Werk
  checkNoMerge((g, c, q, r) => {
    const a = put(g, c, q, r, 'bm', 3);
    put(g, c, q + 2, r, 'bm', 3);
    put(g, c, q, r + 2, 'bm', 3);
    put(g, c, q + 2, r + 2, 'bm', 3);
    c.ents.get(a).hp *= 0.85;
  }, 'nicht bei beschädigtem Werk');

  // Kraftwerk (nicht in WORKS)
  checkNoMerge((g, c, q, r) => {
    for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(g, c, q + dq, r + dr, 'power', 3);
  }, 'nicht bei Kraftwerken');
});

// Je Werkart ein Test (vorher einer über alle Arten, 11 s): zwei Partien je Art, die Meldung nennt die Art.
for (const kind of WORKS) {
  test(`Ausstoß ${kind}: mul × Stufe-3-Werk, Rohwarenbedarf ×8 und Flussanzeige (flow.js) stimmt überein`, () => {
    const prod = CITY.chain[kind].to;
    const needSum = Object.values(CITY.chain[kind].need).reduce((a, n) => a + n, 0);
    const sep = setupWorkCity(kind, { merge: false });
    const meg = setupWorkCity(kind, { merge: true });
    for (const run of [sep, meg]) {
      const main = run.g.mainFob(0);
      for (let s = 0; s < 100; s++) {
        main.store.bm = 500;
        main.store.mun = 500;
        main.store.fuel = 500;
        run.c.metal = 500;
        run.c.kero = 500;
        run.g.teams[0].res.money = 1e6;
        run.g.update(0.1);
      }
    }
    const s4 = sep.c.stats;
    const sM = meg.c.stats;
    const expectedFactor = CITY.mega.mul / CITY.mega.works; // 8 / 4 = 2× gegenüber vier getrennten Werken
    assert.ok(Math.abs(sM.cap[prod] / s4.cap[prod] - expectedFactor) < 0.02, `${kind}: cap-Verhältnis ${sM.cap[prod] / s4.cap[prod]} ≈ ${expectedFactor}`);
    assert.ok(Math.abs(sM.gross[prod] / s4.gross[prod] - expectedFactor) < 0.02, `${kind}: Ausstoß-Verhältnis ${sM.gross[prod] / s4.gross[prod]} ≈ ${expectedFactor}`);
    const rawM = Object.values(sM.raw).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(rawM - sM.gross[prod] * needSum) < 0.05, `${kind}: Rohwarenbedarf passend (${rawM} ≈ ${sM.gross[prod] * needSum})`);

    // Flussanzeige (flow.js) stimmt mit echtem Ausstoß überein und zählt 1 Gebäude
    const fl = resourceFlow(meg.g, 0);
    const wn = fl.nodes[`works:${kind}`];
    assert.equal(wn.count, 1, `${kind}: flow zählt 1 Gebäude`);
    assert.ok(Math.abs(wn.cap - sM.cap[prod]) < 1e-6 && Math.abs(wn.out - sM.gross[prod]) < 1e-6, `${kind}: flow.js stimmt mit stats überein`);
  });
}

test('Zerstörung → ganzes 4 × 4 wird Ruine; Abriss einer beliebigen Zelle entfernt alles', () => {
  // 1. Zerstörung
  const { g, c, wq, wr } = setupWorkCity('fuel', { merge: true });
  const anchor = (wr + 1) * c.cols + (wq + 1);
  const all = cellsOf(c, anchor);
  assert.equal(all.length, 16);
  const ent = c.ents.get(anchor);
  ent.hp = 0;
  g.update(0.1);
  assert.ok(!c.ents.has(anchor), 'Ziel-Entity nach Zerstörung entfernt');
  assert.ok(all.every((j) => c.level[j] === 0 && !isMega(c, j) && c.kind[j] === KIND_ID.fuel), 'alle 16 Zellen sind Ruine (level 0, mega 0)');
  for (const [dq, dr] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
    assert.ok(c.timer[(wr + dr) * c.cols + (wq + dq)] < 0, 'alle vier 2 × 2-Quadranten tragen Ruinen-Zeitgeber');
  }

  // 2. Abriss einer Eckzelle entfernt das gesamte Megawerk
  const { g: g2, c: c2, wq: q2, wr: r2 } = setupWorkCity('mun', { merge: true });
  const a2 = (r2 + 1) * c2.cols + (q2 + 1);
  const all2 = cellsOf(c2, a2);
  const res = g2.issue(0, { type: 'city', kind: 'erase', c0: q2 + 3, r0: r2 + 3, c1: q2 + 3, r1: r2 + 3 });
  assert.ok(res.ok, res.reason);
  assert.ok(!c2.ents.has(a2), 'Ziel-Entity nach Abriss weg');
  assert.ok(all2.every((j) => c2.kind[j] === 0 && c2.part[j] === 0 && !isMega(c2, j)), 'alle 16 Zellen nach Abriss leer');
});

test('Spielstand: speichern/laden mit Megawerk und älterer Spielstand ohne c.mega lädt fehlerfrei', () => {
  const { g, c, wq, wr } = setupWorkCity('kero', { merge: true });
  const anchor = (wr + 1) * c.cols + (wq + 1);
  g.update(1);
  const snap = snapshotGame(g, null);
  const { game: g2 } = restoreGame(snap);
  const c2 = g2.city[0];
  assert.equal(isMega(c2, anchor), true, 'Megawerk bleibt nach Laden erhalten');
  assert.equal(cellsOf(c2, anchor).length, 16);
  assert.equal(c2.ents.get(anchor)?.def.hp, CITY.hp[3] * sizeOf('kero') * CITY.mega.hpMul);

  // Älterer Spielstand ohne Feld `mega` auf der Stadt
  const gOld = new Game({ seed: 5 });
  for (const city of gOld.city) delete city.mega;
  const snapOld = snapshotGame(gOld, null);
  const { game: gLoaded } = restoreGame(snapOld);
  assert.ok(gLoaded.city[0].mega instanceof Uint8Array, 'restoreGame ergänzt fehlendes c.mega');
  assert.equal(gLoaded.city[0].mega.some((v) => v !== 0), false, 'alter Stand lädt ohne Megawerk');
  gLoaded.update(0.5);
});

test('Determinismus: gleicher Seed mit Megawerk liefert bitgleichen Ablauf', () => {
  const runOnce = () => {
    const { g, c } = setupWorkCity('steel', { seed: 11, merge: true });
    for (let s = 0; s < 40; s++) g.update(0.25);
    return { metal: c.metal, money: g.teams[0].res.money, gross: c.stats.gross.metal, cap: c.stats.cap.metal, pop: c.popF };
  };
  assert.deepEqual(runOnce(), runOnce(), 'gleicher Seed = gleiche Partie');
});

test('3D-Modelle (megaworks3d.js): alle 5 Arten, gültige Geometrie, Teamfarbe, Leuchtfenster, Höhe, Budget ≤ 4× Stufe-3-Werk', () => {
  assert.deepEqual(MEGA_WORKS_KINDS.slice().sort(), WORKS.slice().sort(), 'genau die 5 Werkarten aus WORKS');
  for (const kind of WORKS) {
    assert.ok(hasMegaWorks3d(kind), `${kind}: 3D-Megawerk vorhanden`);
    assert.ok(megaWorksFx(kind).length > 0, `${kind}: Dampf-/Rauch-/Funkenquelle vorhanden`);
    for (const coarse of [false, true]) {
      const geo = megaWorksGeometry(kind, coarse);
      const flatGeo = flat(geo);
      const pos = flatGeo.getAttribute('position');
      const info = flatGeo.getAttribute('aInfo');
      assert.ok(pos.count > 0 && pos.count % 3 === 0, `${kind}: gültige Dreiecke`);
      for (const a of ['position', 'normal', 'color', 'aUv', 'aInfo', 'aGloss']) {
        for (const v of flatGeo.getAttribute(a).array) assert.ok(Number.isFinite(v), `${kind}: ${a} enthält NaN/Inf`);
      }
      flatGeo.computeBoundingBox();
      const bb = flatGeo.boundingBox;
      assert.ok(bb.min.x >= -128 && bb.max.x <= 128 && bb.min.y >= -128 && bb.max.y <= 128, `${kind}: im 4 × 4-Grundriss (±128)`);
      if (!coarse) assert.ok(bb.max.z >= MEGA_TALL[kind] - 1.5, `${kind}: Höhe ${bb.max.z.toFixed(1)} ≥ MEGA_TALL (${MEGA_TALL[kind]})`);
      let teamVerts = 0;
      let litVerts = 0;
      for (let i = 0; i < info.count; i++) {
        if (info.getY(i) === 97) teamVerts++;
        if (info.getY(i) < 3) litVerts++;
      }
      assert.ok(teamVerts > 0, `${kind}: Teamfarbe je Instanz (TEAM_WIN = 97)`);
      assert.ok(litVerts > 0, `${kind}: nachts leuchtende Fenster/Warnlichter`);
      const megaTris = trisOf(geo);
      const fourWorksTris = trisOf(worksGeometry(kind, 3, coarse)) * 4;
      assert.ok(megaTris <= fourWorksTris, `${kind} (coarse=${coarse}): ${megaTris} Dreiecke > 4× Stufe-3 (${fourWorksTris})`);
    }
  }
});
