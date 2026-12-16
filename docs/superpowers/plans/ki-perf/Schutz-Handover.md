# Übergabe: Paket „Schutz“ (Sicherung des KI-Verhaltens vor P2–P5)

Diese Datei hält den Stand so fest, dass ein anderer Agent jederzeit übernehmen kann. Sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/schutz` (auf GitHub). Enthält auch das abgeschlossene Paket „Grenzen“ (Anhang A).
- **Basis:** `main` v5.449, Commit `1ca7a9b`. `origin/main` steht inzwischen auf v6.0 (`3cc57563`), ändert aber nur `js/version.js`,
  `tools/release.mjs` und Tests, keine Simulation: kein Merge (Auftrag „Kein Merge“), Referenzwerte werden gegen einen Worktree von
  `origin/main` gegengeprüft.
- **Stand:** Analyse der vorhandenen Tests fertig; Aufzeichner und `test/ki-ablauf.test.js` in Arbeit.
- **Zuletzt aktualisiert:** 2026-12-16.

## 1. Ursprünglicher Auftrag und Ziel

Vor jeder Performance- oder Strukturänderung eine verlässliche automatische Sicherung des aktuellen KI-Verhaltens bauen. Spätere
Umbauten, die verhaltensgleich sein müssen: P2 Straßentransport optimieren, P3 Zellprüfung optimieren, P4 Gedächtnis-Register,
P5 Phasentabelle/modulare KI-Struktur (Paketliste: `Grenzen.md` Abschnitt 10).

Gesichert werden sollen: Reihenfolge der KI-Befehle; Zeitpunkt (Schritt) und Team; Ergebnisse von `game.issue`; RNG-Zustände und
-Verbrauch; `stateSum`; KI-Gedächtnis und `cityMem`; `cityTimer` und Strategie-Prioritäten; Reihenfolge Stadt-KI → Lagebild →
Strategie → Fachmethoden. Abgedeckt: Klassisch, Eroberung mit 4 KIs, Seeds 3/7/11, verschiedene Stufen, Browser-Reihenfolge
(KI zuerst, dann `game.update`). Speichern/Laden direkt vor und nach einem Denkschritt, vor und nach einem Stadt-KI-Schritt, mit
älteren Ständen; fortgesetzte = durchgehende Partie. Kompakte Referenzwerte, keine großen JSON-Stände. Nachweis per vorübergehender,
vollständig zurückgenommener Änderung, dass die Tests anschlagen. Laufzeit beachten, lange Tests markieren. Dokumentieren, welche
Umbauten durch welche Tests geschützt sind, und die Lücken.

Verbote: keine produktiven Änderungen an KI oder Simulation, keine Performanceoptimierung, keine Balanceänderung, keine Anpassung
bestehender Golden-Referenzen, keine Änderung an Messwerkzeugen, keine zeitabhängigen Grenzen in CI-Tests. Bestehende Fehler separat
dokumentieren. Bericht: `docs/superpowers/plans/ki-perf/Schutz.md`. Kein Merge, kein Release, kein Push auf `main`, kein Force-Push.
Parallel arbeiten andere Agenten an „Takt“ und „Bild“: deren Dateien nicht anfassen.

## 2. Erledigte Teilschritte

- [x] Vorhandene Tests gelesen und Überdeckung bestimmt (Ergebnis in Abschnitt 5, „Abgrenzung“).

## 3. Offene Teilschritte

- [ ] Testhilfe `test/kiablauf.js` (Aufzeichner über `AI.prototype`/`Game.prototype.issue`, Digest, Gedächtnis-Digest, RNG-Zählung).
- [ ] `test/ki-ablauf.test.js`: Phasenreihenfolge, Kopplung `cityTimer` ↔ `aiCity`, Referenz-Spuren (Klassisch Seeds 3/7/11,
      Eroberung 4 KIs, Stufen gemischt), Speichern/Laden an vier Stellen, alte Stände.
- [ ] Referenzwerte setzen (`KIABLAUF=print`), gegen Worktree `origin/main` gegenprüfen.
- [ ] Mutationsnachweis (vorübergehende Änderung, `git diff` danach leer), Ergebnis im Bericht.
- [ ] Laufzeiten messen, Marker „[langsam]“/„[KI-Partie]“ setzen.
- [ ] Bericht `Schutz.md` (Abdeckung P2–P5, Lücken, Risiken, Befunde, Laufzeiten).
- [ ] `npm run test:quick`, `npm test`, Push.

## 4. Geänderte Dateien und Zweck

| Datei | Zweck |
|---|---|
| `docs/superpowers/plans/ki-perf/Schutz-Handover.md` | diese Übergabedatei |

## 5. Architekturentscheidungen mit Begründung

1. **Abgrenzung zu vorhandenen Tests.** `golden.test.js` sichert `stateSum` alle 30 s (2 KIs normal, Klassisch, Seeds 2/3/7);
   `ai-strategie.test.js` Leicht/Schwer-Prüfsummen (Seeds 2/3); `save.test.js` ein Laden mitten in der Partie (1 KI, Seed 11, 75 s);
   `replay.test.js`/`qa-replay.test.js` Abspielen und Fortsetzen; `cooldown.test.js` und `ai-strategie.test.js` `restoreMemory` einzeln.
   **Nicht** gesichert sind: die Befehlsfolge der KI selbst (Replay nimmt KI-Befehle nicht auf), Ergebnisse von `game.issue`,
   Phase/Fachmethode je Befehl, RNG-Verbrauch je Denkschritt, Gedächtnis außerhalb `strat`, `cityTimer`, Eroberung mit 4 KIs auf exakte
   Werte, Laden an Takt-Grenzen (vor/nach Denkschritt, vor/nach Stadt-Takt). Genau das deckt das neue Paket ab, ohne die vorhandenen
   Prüfsummen zu wiederholen.
2. **Aufzeichnung über Prototyp-Hüllen im Testprozess**, nicht auf Instanzen: `encode` speichert alle eigenen Felder der KI, eine Funktion
   auf der Instanz würde den Spielstand verändern. `node --test` startet je Datei einen eigenen Prozess, die Hüllen wirken nur dort.
3. **Phase je Befehl = äußerste laufende Fachmethode.** Befehle vor dem ersten `prio()`-Aufruf in `think` gehören zu `aiRaid`/`aiDefend`
   („stadtwehr“), danach bis `snapshot()` zu `aiCity` („stadt“); `aiCity` selbst ist eine Modulfunktion und von außen nicht umhüllbar.
4. **Gedächtnis-Digest normalisiert** (Objektschlüssel sortiert, Map/Set in Einfügereihenfolge, Entitäten als Kennung, leere Behälter und
   `undefined` weggelassen), damit P4 (Register) nicht an bloßer Darstellung scheitert, aber jede Wertänderung auffällt.
5. **Zwei Arten Test:** Struktur-Tests (Reihenfolge, Kopplung, Laden = durchgehend) ohne Referenzzahlen und schnell; Referenz-Spuren
   (exakte Digests) als „[KI-Partie]“ wie `golden.test.js`, mit Druckmodus `KIABLAUF=print`.

## 6. Ausgeführte Tests und Ergebnisse

| Wann | Befehl | Ergebnis |
|---|---|---|
| — | — | noch keine im Paket „Schutz“ |

## 7. Bekannte Fehler und offene Probleme

Befunde aus „Grenzen“ (nicht behoben, gehören nicht in dieses Paket): siehe Anhang A. Neue Befunde aus „Schutz“: noch keine.

## 8. Konkreter nächster Arbeitsschritt

Testhilfe `test/kiablauf.js` schreiben (Abschnitt 5, Punkte 2–4), dann die Struktur-Tests in `test/ki-ablauf.test.js`.

## 9. Hinweise für den übernehmenden Agenten

- `git fetch origin perf/schutz && git checkout perf/schutz`. Nur auf diesen Branch pushen, kein Force-Push, kein Merge.
- Vor jedem Push `npm test` (alle grün, auch [langsam]); Läufe dauern Minuten.
- Produktiven Code (`js/`) nur für den Mutationsnachweis anfassen und sofort mit `git checkout -- <datei>` zurücknehmen; danach
  `git diff --stat js/` muss leer sein.
- Bestehende Referenzen (`golden.test.js`, `ai-strategie.test.js` …) nicht neu setzen.

## Anhang A: Paket „Grenzen“ (abgeschlossen und ausgewertet)

Bericht `Grenzen.md`; Messhilfen `grenzen-skripte/` (`aiprof.mjs`, `runcl.mjs`, `cpuagg.mjs`, `deps.mjs`, `sizes.mjs`,
`trcount-hook.mjs`, `trcount.mjs`). Tests damals: `npm run test:quick` 45/45, `npm test` 1541/1541 grün (dreimal, vor jedem Push).
Befunde (nicht behoben):

- `cityTimer` wird auf 0 gesetzt statt um den Takt verringert: `prio('city')` zwischen 1 und 1,33 wirkungslos (Bericht 3.2).
- Kommentar `js/ai/army/build.js` Zeile 474 behauptet, `crewSent` sei nicht im Spielstand; es wird gespeichert (Bericht 3.6).
- Erster Schritt: alle KIs denken gleichzeitig (Startwert `timer ≥ think` für jedes Team).
- Einzelne Wegsuche in einem KI-Befehl kann allein eine Spitze sein (Schwer: 49 ms, Bericht 4.3b).
- Messwerkzeuge `f6-simbench`/`f6-cityperf` rechnen `g.update` vor den KIs, das Spiel umgekehrt.
- Plandatei `ki-performance.md` fehlt im Repository.
