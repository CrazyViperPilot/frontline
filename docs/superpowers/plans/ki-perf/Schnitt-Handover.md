# Übergabe: Paket „Schnitt“ (P5, AI.think in Phasen gliedern, ergebnisgleich)

Diese Datei hält den Stand so fest, dass ein anderer Agent übernehmen kann; sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/schnitt`, Basis `origin/perf/gedaechtnis` (`7cfc9508`), Code-Stand `0868e902`
- **Stand:** Umsetzung abgeschlossen; Code-Stand `0868e902`; alle vorgeschriebenen Prüfungen grün; Bericht/Übergabe/Eintrag
  im letzten Doku-Commit; Branch gepusht
- **Zuletzt aktualisiert:** 2026-12-16

## 1. Ziel und Auftrag

`AI.think()` in klar gekapselte Phasen gliedern, die `think()` synchron über eine geordnete, modulweit eingefrorene Tabelle
`PHASES` durchläuft. Verhalten exakt gleich: gleiche Befehle in gleicher Reihenfolge, gleiche RNG-Folge, gleiche Prüfsummen,
gleicher Takt. Keine Taktänderung, keine Verteilung über Ticks, keine Worker, keine Änderung an `js/data`/`js/game`/Speicherformat/
Referenzwerten. Zusatzauflagen: `PHASES` tief eingefroren, kein Speichern an der KI, je `think()` nur `ctx` als neues Objekt,
keine Closures je Aufruf; `test/kiablaufhelp.js` unverändert.

## 2. Erledigt / offen

- [x] Vorbereitung: Worktree `../frontline-schnitt`, Branch `perf/schnitt` von `origin/perf/gedaechtnis`, `core.autocrlf input`.
- [x] Vollständig gelesen: `CLAUDE.md`, `AGENTS.md`, `js/ai/CLAUDE.md`, `Schutz.md`, `Gedaechtnis.md`, `Gedaechtnis-Handover.md`,
      `test/kiablaufhelp.js`, relevante Abschnitte `Grenzen.md`; Plan in `Schnitt.md` (Commit `cb6e4307`) und gepusht.
- [x] Vorher-Messung auf Basis `7cfc9508`: `metrics`, `econ`, `ki-partie` (10/10 grün).
- [x] (a) `js/ai/think/sense.js` + `snapshot()`-Fassade, Schutz-Tests + `test:quick` grün, Commit `4805dc7b`, gepusht.
- [x] (b) `js/ai/think/citytick.js` (`clockTick`, `cityWehr`, `cityPhase`), Schutz-Tests + `test:quick` grün, Commit `5595f151`,
      gepusht.
- [x] (c) `js/ai/think/phases.js` + `think()` über `PHASES`, Schutz-Tests + `test:quick` grün, Commit `942ddb2a`, gepusht.
- [x] Zusatzauflage: `PHASES` und jeder Eintrag `Object.freeze`, indexierte Schleife (kein Iteratorobjekt), Schutz-Tests +
      `test:quick` grün, Commit `0868e902`, gepusht.
- [x] Nachher-Messung auf `0868e902`: `metrics` bytegleich, `econ` bytegleich, `ki-partie` 10/10 grün.
- [x] `npm test` (alle, auch `[langsam]`): 1561 Tests, 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0 (156,8 s).
- [x] Doku: `sw.js` `ASSETS` (3 neue Dateien, `CACHE_VERSION` unverändert), `js/ai/CLAUDE.md` (4 088 Bytes), `npm run index`,
      `docs/changes/schnitt.md`, Bericht `Schnitt.md`, diese Übergabe.
- [ ] Doku-Commit (Bericht, Übergabe, Änderungseintrag) auf `perf/schnitt` und Push (letzter Schritt).

## 3. Entscheidungen mit Begründung

1. **Methodennamen bleiben auf `AI.prototype`:** Die Tabelle ruft Fachmethoden als `ai[key](ctx.s)` auf (`fortifyHouses()` ohne
   Argument, `army`/`conquestArmy` dynamisch über `game.mode.aiArmy`). Dadurch greifen alle Hüllen in `test/kiablaufhelp.js`
   unverändert; die Datei wurde nicht angepasst (Auflage `Schutz.md` Risiko 2).
2. **`PHASES` umfasst alle Phasen:** 6 feste Phasen (`takt`, `stadtwehr`, `stadt`, `lagebild`, `strategie`, `vorbereitung`) und
   51 Fachmethoden in heutiger Reihenfolge/Gruppen, modulweit mit `Object.freeze` (Array und Einträge) eingefroren. `think()`
   legt nur `const ctx = { s: null }` an und läuft indexiert `for (let i = 0; i < PHASES.length; i++) PHASES[i].run(this, ctx);`.
   Kein neues KI-Feld, kein Spielstand-Einfluss, keine Closures je Aufruf.
3. **`snapshot()` bleibt Fassade:** Lagebild-Logik in `js/ai/think/sense.js` als `sense(game, team, pickupWorks) → { s, corridor }`;
   `AI.prototype.snapshot()` setzt `this.corridor` weiter und gibt `s` zurück (direkte Testaufrufe unverändert).
4. **Stadt-Takt als Kapsel in `citytick.js`:** `clockTick`/`cityWehr`/`cityPhase` übernehmen `prune`, `cityTimer`, `aiRaid`,
   `aiDefend`, Schwelle mit `prio('city')`, `cityTimer = 0` (Befund bewusst nicht korrigiert), `fleet`, `aiCity`.
5. **Doku knapp:** `js/ai/CLAUDE.md` auf 4 088 Bytes gekürzt und um je eine Zeile für `think/sense.js`, `think/citytick.js`,
   `think/phases.js` ergänzt; `docs/index/ai.md`/`ai-think.md` mit `npm run index` erzeugt; `CACHE_VERSION` unberührt.

## 4. Geänderte Dateien

| Datei | Zweck |
|---|---|
| `js/ai/think/sense.js` (neu) | reines Lagebild `sense`, Rückgabe `{ s, corridor }` |
| `js/ai/think/citytick.js` (neu) | Stadt-Takt `clockTick`, `cityWehr`, `cityPhase` |
| `js/ai/think/phases.js` (neu) | eingefrorene Phasentabelle `PHASES` (6 feste Phasen + 51 Fachmethoden) |
| `js/ai/ai.js` | `think()` über `PHASES`, `snapshot()`-Fassade, aufgeräumte Importe; `AI.prototype`-Methoden unverändert |
| `sw.js` | drei neue Dateien unter `ASSETS`; `CACHE_VERSION` unverändert |
| `js/ai/CLAUDE.md` | drei Dateizeilen, auf 4 088 Bytes gekürzt |
| `docs/index/ai.md`, `docs/index/ai-think.md` | erzeugt mit `npm run index` |
| `docs/changes/schnitt.md` (neu) | Änderungseintrag (eine Zeile, ohne Versionsnummer) |
| `docs/superpowers/plans/ki-perf/Schnitt.md` | Plan und fortgeschriebener Bericht |
| `docs/superpowers/plans/ki-perf/Schnitt-Handover.md` | diese Übergabe |

Nicht angefasst: `test/kiablaufhelp.js`, `js/ai/memory.js`, `js/ai/city/grow.js`, `js/game/*`, `js/data/*`, Referenzwerte.

## 5. Testergebnisse

| Befehl | Ergebnis |
|---|---|
| Schutz-Tests nach jedem Schritt: `node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/ki-gedaechtnis.test.js test/golden.test.js test/save.test.js test/replay.test.js` | 46 Tests grün, Exit 0 |
| `npm run test:quick` nach jedem Schritt | 45/45 grün |
| `node --test --test-reporter=dot test/ki-partie.test.js` vorher/nachher | 10/10 grün, Exit 0 |
| `npm run metrics` vorher/nachher | bytegleich (`diff` leer) |
| `npm run econ` vorher/nachher | bytegleich (`diff` leer) |
| `npm test` (alle, auch `[langsam]`) | 1561 Tests: 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0 |

## 6. Risiken und Hinweise

- **`f6-simbench` nicht vergleichbar:** Werkzeug im Worktree kennt nur `natur|last`, der aufgetragene Aufruf
  `browser --seeds 7 --from 20 --to 22` wird mit Exit 1 abgelehnt (andere Fassung als `perf/takt`). Laut Auflage vermerkt und
  übersprungen; `metrics`/`econ` sind inhaltsgleich.
- **Bekannter Befund bleibt:** `cityTimer = 0` (Rest verfällt), `prio('city')`/`prio('fleet')` vor `strategize` – P5 ist reine
  Struktur, keine Verhaltensänderung.
- **Aufzeichner:** Alle Methodennamen bleiben auf `AI.prototype`; falls später eine Methode entfällt, wird der Struktur-Test rot
  und `test/kiablaufhelp.js` müsste bewusst nachgezogen werden.
- **Schutzlücken:** Spätspiel-Methoden ohne Befehl in den Referenzspuren (`Schutz.md` §6) bleiben durch `ki-partie`, `metrics`,
  `econ` und `npm test` mit abgedeckt, nicht durch die Spur allein.

## 7. Nächster Schritt

1. Doku-Commit mit `Schnitt.md`, `Schnitt-Handover.md`, `docs/changes/schnitt.md` und Push auf `origin/perf/schnitt`.
2. Abnahme durch Daniel/Koordinator; danach kann P6 (Takt, Verhaltenspaket) auf diesem Stand aufsetzen.
