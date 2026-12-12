// Referenzwerte je Seed (seit v5.55, Review-Paket P2): Prüfsummen der Zufallskarte, des Startzustands und eines kurzen
// Laufs KI gegen KI. Sie belegen, dass ein reiner Umbau (ohne gewollte Regeländerung) jede Partie bitgleich lässt
// (CLAUDE.md Regel 4: gleicher Seed = gleiche Partie, Zufallskarten ohne Fluss je Seed unverändert).
//
// Was geprüft wird (je Seed in SEEDS):
//   map    Karte ohne Fluss (generateMap(seed)): alle Felder des Kartenobjekts. Regel 4, ändert sich praktisch nie.
//   river  Karte mit Fluss (generateMap(seed, { river: true })). Markiert „[Referenz]“ (nur Hinweis, wie start).
//   start  Startzustand einer Partie mit allen Menü-Schaltern an (Stadt, Fluss, Wetter, Forschung).
//   play   KI gegen KI (normal) mit allen Schaltern, Prüfsumme alle 30 s bis PLAY_S. Eine Abweichung zeigt den Zeitpunkt.
//          Markiert „[KI-Partie]“: läuft in der CI im Workflow „KI-Partien“ und hält den Deploy nicht auf (docs/testen.md).
// Die Zustandssumme (stateDigest) liest nur sichtbare Spielgrößen (Einheiten, Gebäude, Kassen, Lager, Punkte, Zone, Stadtzellen,
// Zufallszustände), nicht die Form der Objekte: Umbenennen innerer Felder oder ein anderes Speicherformat ändert sie nicht.
//
// Neu setzen (nur bei GEWOLLTER Regel- oder Kartenänderung, z. B. Balance-Wert, KI-Verhalten, P8 Wegsuche):
//   1. GOLDEN=print node --test test/golden.test.js
//      Die Tests laufen dann ohne Vergleich und drucken am Ende je Seed eine fertige Zeile `N: { … },` (der Testläufer
//      setzt `# ` davor; das gehört nicht dazu).
//   2. Die Zeilen in GOLDEN unten ersetzen, im Commit sagen, welche Änderung die Werte verschiebt (PRD-Änderungsverlauf).
//   3. Normal laufen lassen: node --test test/golden.test.js (grün).
// Bei einem Umbau, der bitgleich sein soll, NIE neu setzen: eine rote Prüfsumme heißt, der Umbau verändert Partien.
// Laufzeit: 1 bis 3 s je Test, zusammen etwa 17 s (die Datei läuft in `npm test` parallel zu den anderen).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Game } from '../js/game/game.js';
import { AI } from '../js/ai/ai.js';
import { generateMap } from '../js/game/map.js';

const PRINT = process.env.GOLDEN === 'print';
const SEEDS = [2, 3, 7];
const DT = 0.05;
const EVERY_S = 30; // Abstand der Prüfsummen im Lauf
const PLAY_S = 120; // Länge des Laufs mit allen Schaltern (vorher sind beide Seiten noch symmetrisch)
const FULL = { weather: 'random', research: true, river: true }; // wie BALANCE.menuDefaults

// prettier-ignore
// Läufe (play) neu gesetzt mit v5.61 (Review-Paket P8: Wegsuche mit Budget je Schritt, unerreichbare Ziele, lange Suchen); Paket K1: KI bildet Unterstützer aus; Paket K2: KI bildet Artillerie aus und lässt sie feuern; Start und Läufe: Paket „Startaufstellung mit Stadt“ (Einheiten nach dem Startviertel aufgestellt); Karten und Läufe: Paket „Zäune und Mauern“ (Props an Äckern, Wege je Bewegungsklasse), Militär-Props (Feldlager an Kisten), Industrie-Props (Lagerhöfe an Hallen), Zivil-Props (Hecken, Kriegsspuren, Kleinkram an Häusern); Läufe: Paket „Schnelle Wegsuche“ (Sichtlinien-Fast-Path, verzögerte Taschenprüfung, Mikro-Bewegung, Verfolgung ohne Stillstand, Spieler-Priorität); Läufe: Paket „Mikro-Wegpunkte“ (weicheres Vorbeigleiten um stehende eigene Einheiten); Läufe: Paket „KI-Artillerie an der Front“ (Frontanker, Reichweiten-Stellung, Zielwahl für alle indirekten Typen, ARTY_MONEY 200); Läufe: Paket „KI-Manöver und Flanken“ (Zangenmanöver, kontextabhängige Formationen, mobile Flanken-Überfälle); Läufe: Paket „KI-Truppentransport“ (mechanisierte Infanterie im IFV, Hubschrauber-Luftlandung, C-130-Fallschirmjäger); Läufe: Paket „KI-Hot-Zone“ (Hot-Zone-Ausrichtung in army() und Bohrer-Bau/-Aktivierung); Lauf Seed 3 ab 120 s: Paket „KI-Phalanx und Feldstellungen“ (Sandsack-Linien beim Eingraben, Baufahrzeug-Barrieren; nachgetragen im Paket „Main grün“); Läufe: Paket „Hauptstadtradius“ (Bau- und Sichtradius der Hauptstadt 1000 px); Start und Läufe: Paket „Rathaus und Lager“ (Startlager im Startviertel); Läufe: Paket „Reichweite Fahrzeuge“ (Bodenfahrzeuge halber Treibstoffverbrauch); Karten und Läufe: Paket „Main grün“ (zeitgenössische Quartiere und Einkaufszentren auf Zufallskarten aus Paket „Konfliktzone & Karteneditor“, zusammengelegte Stadtgrundstücke)
const GOLDEN = {
   2: { map: '6b515a1aec19', river: 'da2ee8929c4c', start: '30b8d2707d49', play: ['0257b5a88040', '56e927b53f45', '163ca27db559', 'cc84ad0e36a4'] },
   3: { map: '736ea1472ea8', river: '7e77fe315db1', start: '66d13920b469', play: ['83a3e5472920', 'a340d20b1fba', 'd3eeba30ee73', '2e797e958113'] },
   7: { map: '9caf378994fe', river: '1f8ae4ab72c6', start: '027c654b660d', play: ['493809f5d350', '749be327ee18', '38e40a30501c', '22a45589671c'] },
};

/** Prüfsumme (12 Hex-Zeichen) über einen Wert: Zahlen exakt (String), Typed Arrays als Bytes, Objekte mit sortierten Schlüsseln. */
function digest(value) {
  const h = createHash('sha1');
  const seen = new WeakSet();
  const feed = (v) => {
    if (v === null || v === undefined) return h.update(`${v};`);
    const t = typeof v;
    if (t === 'number' || t === 'boolean' || t === 'bigint') return h.update(`${Object.is(v, -0) ? '-0' : String(v)};`);
    if (t === 'string') return h.update(`s${v.length}:${v};`);
    if (t === 'function' || t === 'symbol') return;
    if (seen.has(v)) return h.update('@;');
    seen.add(v);
    if (ArrayBuffer.isView(v)) {
      h.update(`${v.constructor.name}${v.length}:`);
      return h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    }
    if (Array.isArray(v)) {
      h.update(`[${v.length}`);
      v.forEach(feed);
      return h.update(']');
    }
    if (v instanceof Map) return feed([...v.entries()]);
    if (v instanceof Set) return feed([...v]);
    h.update('{');
    for (const k of Object.keys(v).sort()) {
      h.update(`${k}=`);
      feed(v[k]);
    }
    return h.update('}');
  };
  feed(value);
  return h.digest('hex').slice(0, 12);
}

const RES = ['money', 'bm', 'mun', 'fuel'];

/** Sichtbare Spielgrößen eines Zustands (siehe Kopf); `ais` optional (Zufallszustand der KI). */
function stateDigest(game, ais = []) {
  const units = game.units.map((u) => [u.id, u.type, u.team, u.x, u.y, u.hp, u.alive, u.fuel, u.ammo, u.order?.type, u.cargo, u.house, u.crate]);
  const blds = game.buildings.map((b) => [b.id, b.type, b.team, b.x, b.y, b.hp, b.alive, b.built, b.store ?? null]);
  const teams = game.teams.map((t) => [RES.map((r) => t.res[r]), t.points, t.pointProgress]);
  const city = (game.city ?? []).map((c) => [c.kind, c.level, c.part, c.timer, c.flee, c.claim, c.popF, c.drafted, c.metal, c.kero]);
  return digest({
    time: game.time,
    nextId: game.nextId,
    rng: game.rng.getState(),
    ai: ais.map((a) => a.rng.getState()),
    winner: game.winner,
    zone: [game.zone.owner, game.zone.contested, game.zone.counts],
    units,
    blds,
    teams,
    city,
  });
}

/** KI gegen KI über `seconds`; Prüfsumme alle EVERY_S Sekunden. */
function play(seed, opts, seconds) {
  const game = new Game({ seed, ...opts });
  const ais = [new AI(game, 0, 'normal'), new AI(game, 1, 'normal')];
  const out = [];
  const per = Math.round(EVERY_S / DT);
  for (let i = 1; i <= Math.round(seconds / DT); i++) {
    ais[0].update(DT);
    ais[1].update(DT);
    game.update(DT);
    if (i % per === 0) out.push(stateDigest(game, ais));
  }
  return out;
}

const found = {}; // nur für GOLDEN=print
function check(seed, key, actual) {
  if (PRINT) {
    (found[seed] ??= {})[key] = actual;
    return;
  }
  const want = GOLDEN[seed]?.[key];
  assert.ok(want !== undefined, `Seed ${seed}: kein Referenzwert für ${key} (GOLDEN=print, siehe Kopf)`);
  if (Array.isArray(want)) {
    const at = want.findIndex((w, k) => w !== actual[k]);
    assert.ok(at < 0, `Seed ${seed} ${key}: weicht ab ${at * EVERY_S}–${(at + 1) * EVERY_S} s Spielzeit (${actual[at]} statt ${want[at]})`);
  }
  assert.deepEqual(actual, want, `Seed ${seed} ${key}`);
}

// Im Deploy-Tor nur, was eine Regel festschreibt: die Karte ohne Fluss je Seed (Regel 4) und dass dieselbe Partie zweimal gleich
// abläuft. Fluss-Karte, Startzustand und Lauf sind Änderungsmelder: Sie werden bei jeder gewollten Regeländerung rot und tragen
// „[Referenz]“ bzw. „[KI-Partie]“ (Workflow „KI-Partien“, nur Hinweis; Paket „Aussagekräftige Tests“).
for (const seed of SEEDS) {
  test(`Referenzwerte Seed ${seed}: Karte ohne Fluss bleibt je Seed gleich (Regel 4)`, () => {
    check(seed, 'map', digest(generateMap(seed)));
  });
  test(`Referenzwerte Seed ${seed}: Karte mit Fluss, Startzustand mit allen Schaltern [Referenz]`, () => {
    check(seed, 'river', digest(generateMap(seed, { river: true })));
    check(seed, 'start', stateDigest(new Game({ seed, ...FULL })));
  });
  test(`Referenzwerte Seed ${seed}: KI gegen KI ${PLAY_S} s mit allen Schaltern [KI-Partie]`, () => {
    check(seed, 'play', play(seed, FULL, PLAY_S));
  });
}

// Regel 4 ohne Referenzwert: dieselbe Partie (KI gegen KI, alle Schalter) zweimal gerechnet ergibt dieselben Prüfsummen. Wird nur
// bei echtem Nichtdeterminismus rot (Math.random, Zustand, der zwischen zwei Partien hängen bleibt), nie bei einer Balance-Änderung.
// Laden mittendrin prüft test/save.test.js.
const DET_S = 60;
test(`Determinismus: KI gegen KI ${DET_S} s mit allen Schaltern zweimal gerechnet, gleiche Prüfsummen (Seed 3)`, () => {
  const a = play(3, FULL, DET_S);
  const b = play(3, FULL, DET_S);
  assert.equal(a.length, DET_S / EVERY_S);
  const at = a.findIndex((x, k) => x !== b[k]);
  assert.ok(at < 0, `zweiter Lauf weicht ab ${at * EVERY_S}–${(at + 1) * EVERY_S} s Spielzeit`);
});

if (PRINT) {
  after(() => {
    const q = (v) => (Array.isArray(v) ? `[${v.map((s) => `'${s}'`).join(', ')}]` : `'${v}'`);
    const lines = Object.entries(found).map(([s, o]) => `  ${s}: { ${Object.entries(o).map(([k, v]) => `${k}: ${q(v)}`).join(', ')} },`);
    console.log(`\n// --- neue Referenzwerte für GOLDEN in test/golden.test.js ---\n${lines.join('\n')}\n`);
  });
}
