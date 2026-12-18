// Paket Wege: Straßenpfade der Bodenkacheln (render/citylayer.js, roadPaths). Der Zwischenspeicher baut nach einer Änderung nur Kacheln neu,
// deren Eingaben sich geändert haben. Hier: Nach jeder Änderung stimmt der Stand des Zwischenspeichers mit einem vollen Neuaufbau
// (frischer Zwischenspeicher) überein, Kachel für Kachel und Ebene für Ebene (Befehlsfolge der Pfade, mit einem aufzeichnenden Ersatz für
// Path2D, ohne Browser und GPU), und es werden weniger Kacheln gebaut als beim vollen Neuaufbau. Keine Zeitgrenzen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { rebuildList } from '../js/game/city/state.js';
import { makeRng } from '../js/core/rng.js';
import { KIND_ID } from '../js/data/citykinds.js';
import { makeRoadCache, roadPaths } from '../js/render/citylayer.js';

// Ersatz für Path2D: zeichnet jeden Befehl mit seinen Zahlen auf
globalThis.Path2D = class {
  constructor() {
    this.ops = [];
  }
  moveTo(x, y) {
    this.ops.push('M', x, y);
  }
  lineTo(x, y) {
    this.ops.push('L', x, y);
  }
  closePath() {
    this.ops.push('Z');
  }
};

const FLAT = { relief: null, u: [1, 0, 0, 1] };
// Gelände mit Hang: Pfadkoordinaten mit Höhe und einer gedrehten Ansicht (u1, u2) wie bei „draping“
const HILL = { relief: { displayAt: (x, y) => 0.013 * x - 0.007 * y + 4 * Math.sin(x / 90) }, u: [0.82, -0.31, 0.55, 0.68] };
const ROAD = KIND_ID.road;

/** Zwischenspeicher als Zeichenfolge: je Kachel und Ebene die Befehle (Reihenfolge der Kacheln und Ebenen ist gleichgültig). */
function dump(chunks) {
  const out = {};
  for (const [k, ch] of chunks ?? []) {
    out[k] = {};
    for (const name of Object.keys(ch.p).sort()) out[k][name] = ch.p[name].ops.join(',');
  }
  return JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b))));
}

/** Pfade über den Zwischenspeicher (inkrementell) und über einen frischen (voller Neuaufbau) holen und vergleichen. */
function check(inc, g, team, view, season, label) {
  const known = (x, y) => g.isExplored(team, x, y);
  const before = inc.rebuilt;
  const a = roadPaths(inc, g, team, known, view.relief, ...view.u, season);
  const built = inc.rebuilt - before;
  const full = makeRoadCache();
  const b = roadPaths(full, g, team, known, view.relief, ...view.u, season);
  assert.equal(dump(a), dump(b), `${label}: Pfade weichen vom vollen Neuaufbau ab`);
  return { built, total: full.rebuilt };
}

const setRoad = (c, col, row, on) => {
  c.kind[row * c.cols + col] = on ? ROAD : 0;
};

test('Straßenpfade: einzelne Zellen setzen und entfernen (Kachelränder, Bänder, Kreuzungen) = voller Neuaufbau', () => {
  const g = new Game({ seed: 7 });
  const c = g.city[0];
  const rng = makeRng(11);
  for (const view of [FLAT, HILL]) {
    const inc = makeRoadCache();
    let saved = 0;
    let steps = 0;
    check(inc, g, 0, view, 'summer', 'Start');
    for (let step = 0; step < 60; step++) {
      // meist auf oder neben Kachelgrenzen (Vielfache von 16), auch breite Bänder aus 2–3 Zellen und lange Reihen
      const edge = rng.int(1, 9) * 16;
      const col = Math.max(1, Math.min(c.cols - 2, edge + rng.int(-2, 1)));
      const row = rng.int(2, c.rows - 3);
      const kind = rng.int(0, 5);
      if (kind === 0) for (let q = 0; q < rng.int(2, 24); q++) setRoad(c, Math.min(c.cols - 1, col + q), row, true); // waagrechte Reihe
      else if (kind === 1) for (let r = 0; r < rng.int(2, 24); r++) setRoad(c, col, Math.min(c.rows - 1, row + r), true); // senkrechte Reihe
      else if (kind === 2) for (const [dq, dr] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [2, 1]]) setRoad(c, col + dq, row + dr, true); // Band 2 breit
      else if (kind === 3) for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) setRoad(c, col + q, row + r, rng.next() < 0.5); // Haufen
      else setRoad(c, col, row, false); // Zelle entfernen
      rebuildList(c);
      const r = check(inc, g, 0, view, 'summer', `Schritt ${step}`);
      saved += r.total - r.built;
      steps++;
    }
    assert.ok(saved > 0, 'der Zwischenspeicher baut insgesamt weniger Kacheln als der volle Neuaufbau');
    assert.ok(steps === 60);
  }
});

test('Straßenpfade: Abzweige an Kachelgrenzen (Zebrastreifen, Umkreis 2) und große Blöcke (Bänder, weite Wirkung) = voller Neuaufbau', () => {
  const g = new Game({ seed: 7 });
  const c = g.city[0];
  const inc = makeRoadCache();
  check(inc, g, 0, FLAT, 'summer', 'Start');
  const clear = () => {
    for (let i = 0; i < c.kind.length; i++) if (c.kind[i] === ROAD) c.kind[i] = 0;
    rebuildList(c);
  };
  let saved = 0;
  // gerade Straße durch die Kachelgrenze, Abzweig in 0–3 Zellen Abstand beiderseits der Grenze (Zebrastreifen hängen am Abzweig des Nachbarn)
  for (const vertical of [true, false]) {
    for (let d = -4; d <= 4; d++) {
      clear();
      const at = (a, b) => (vertical ? [a, b] : [b, a]); // a quer, b längs
      for (let b = 32 - 8; b <= 32 + 8; b++) setRoad(c, ...at(40, b), true);
      rebuildList(c);
      check(inc, g, 0, FLAT, 'summer', `Straße ${vertical} ${d}`);
      setRoad(c, ...at(41, 32 + d), true); // Abzweig rechts
      rebuildList(c);
      const r = check(inc, g, 0, FLAT, 'summer', `Abzweig ${vertical} ${d}`);
      saved += r.total - r.built;
      setRoad(c, ...at(39, 32 + d), true); // und links: Kreuzung
      rebuildList(c);
      check(inc, g, 0, FLAT, 'summer', `Kreuzung ${vertical} ${d}`);
    }
  }
  assert.ok(saved > 0);
  // Zebrastreifen hängen am Abzweig des Nachbarn der Nachbarzelle (Umkreis 2): erst die Lücke, dann der Abzweig daneben schließt sie
  for (const vertical of [true, false]) {
    for (const dir of [-1, 1]) {
      for (let base = -3; base <= 3; base++) {
        clear();
        const at = (a, b) => (vertical ? [a, b] : [b, a]);
        const gap = 32 + base;
        for (let b = 32 - 8; b <= 32 + 8; b++) if (b !== gap) setRoad(c, ...at(40, b), true);
        setRoad(c, ...at(41, gap + dir), true);
        rebuildList(c);
        check(inc, g, 0, FLAT, 'summer', `Lücke ${vertical} ${dir} ${base}`);
        setRoad(c, ...at(40, gap), true);
        rebuildList(c);
        check(inc, g, 0, FLAT, 'summer', `Lücke geschlossen ${vertical} ${dir} ${base}`);
      }
    }
  }
  // Bänder (Spurlinien) hängen an den Reihen ganz: fällt am Ende eine Zelle weg, ändern sich Zellen bis w Zellen entfernt, auch in der Nachbarkachel
  for (const vertical of [true, false]) {
    for (const w of [2, 3, 4, 5, 6]) {
      for (const start of [32 - w, 32 - 1, 32 - 3]) {
        clear();
        const at = (a, b) => (vertical ? [a, b] : [b, a]); // a quer, b längs
        for (let r = 0; r <= w; r++) for (let q = 0; q < w; q++) setRoad(c, ...at(40 + q, start + r), true);
        rebuildList(c);
        check(inc, g, 0, FLAT, 'summer', `Block ${vertical} ${w} ${start}`);
        for (const [q, r] of [[1, w], [1, 0], [0, w], [w - 1, 0]]) {
          setRoad(c, ...at(40 + q, start + r), false);
          rebuildList(c);
          check(inc, g, 0, FLAT, 'summer', `Block ${vertical} ${w} ${start} ohne ${q},${r}`);
          setRoad(c, ...at(40 + q, start + r), true);
          rebuildList(c);
          check(inc, g, 0, FLAT, 'summer', `Block ${vertical} ${w} ${start} mit ${q},${r}`);
        }
      }
    }
  }
  // große Blöcke und Bänder über Kachelgrenzen; eine Zelle am Rand ändert die Bänder weit entfernt (Reihen und Spalten gelten ganz)
  for (const w of [2, 3, 6, 14, 20]) {
    clear();
    for (let r = 0; r < w; r++) for (let q = 0; q < 34; q++) setRoad(c, 10 + q, 24 + r, true); // waagrechtes Band, 34 lang, über 2 Kachelgrenzen
    rebuildList(c);
    check(inc, g, 0, FLAT, 'summer', `Band ${w}`);
    for (const [q, r] of [[43, 23], [10, 24 + w], [26, 23], [44, 24], [9, 24 + w - 1], [25, 24 + w], [33, 23 + w + 1]]) {
      setRoad(c, q, r, true);
      rebuildList(c);
      check(inc, g, 0, FLAT, 'summer', `Band ${w} + Zelle ${q},${r}`);
      setRoad(c, q, r, false);
      rebuildList(c);
      check(inc, g, 0, FLAT, 'summer', `Band ${w} - Zelle ${q},${r}`);
    }
  }
});

test('Straßenpfade: Jahreszeit, Straßen der Karte (roads.ver) und Sicht des Betrachters bauen alles neu, bleiben gleich', () => {
  const g = new Game({ seed: 3 });
  const c = g.city[0];
  const inc = makeRoadCache();
  for (let i = 0; i < 12; i++) setRoad(c, 20 + i, 30, true);
  rebuildList(c);
  const first = check(inc, g, 0, FLAT, 'summer', 'Sommer');
  const same = check(inc, g, 0, FLAT, 'summer', 'unverändert');
  assert.equal(same.built, 0, 'ohne Änderung wird nichts gebaut');
  const winter = check(inc, g, 0, FLAT, 'winter', 'Winter');
  assert.equal(winter.built, first.total, 'neue Jahreszeit: alle Kacheln');
  g.roads.ver++;
  const ver = check(inc, g, 0, FLAT, 'winter', 'roads.ver');
  assert.equal(ver.built, first.total, 'roads.ver: alle Kacheln');
  // fremde Straßen nur, wo erkundet: der Betrachter wechselt, die Kacheln mit anderer Sicht ändern sich
  const other = g.city[1];
  for (let i = 0; i < 20; i++) setRoad(other, 100 + i, 90, true);
  rebuildList(other);
  check(inc, g, 0, FLAT, 'winter', 'Team 1 baut');
  check(inc, g, 1, FLAT, 'winter', 'Betrachter Team 1');
  check(inc, g, 0, FLAT, 'winter', 'Betrachter Team 0');
});

/** KI gegen KI spielen und die Pfade alle `every` Spielsekunden prüfen (Straßen, Kreuzungen, Bänder wie im Spiel). */
function partie(seed, minutes, every, view) {
  const g = new Game({ seed });
  const ais = g.teams.map((_, t) => new AI(g, t, 'normal'));
  const inc = makeRoadCache();
  let next = 0;
  let built = 0;
  let total = 0;
  let checks = 0;
  for (let step = 0; step < (minutes * 60) / 0.05; step++) {
    for (const a of ais) a.update(0.05);
    g.update(0.05);
    if (g.time < next) continue;
    next = g.time + every;
    const r = check(inc, g, 0, view, 'summer', `Seed ${seed}, ${(g.time / 60).toFixed(1)} min`);
    built += r.built;
    total += r.total;
    checks++;
  }
  assert.ok(checks > 5);
  return { built, total };
}

test('Straßenpfade: Partie Seed 7 (5 Minuten, flach) = voller Neuaufbau', () => {
  const r = partie(7, 5, 5, FLAT);
  assert.ok(r.built < r.total, `gebaut ${r.built} von ${r.total}`);
});

for (const seed of [3, 11]) {
  test(`Straßenpfade: Partie Seed ${seed} (12 Minuten, mit Gelände) = voller Neuaufbau [langsam]`, () => {
    const r = partie(seed, 12, 4, HILL);
    assert.ok(r.built < r.total, `gebaut ${r.built} von ${r.total}`);
  });
}
