# Übergabe: Paket „Schutz“ (Sicherung des KI-Verhaltens vor P2–P5)

Diese Datei hält den Stand so fest, dass ein anderer Agent jederzeit übernehmen kann. Sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/schutz` (auf GitHub). Enthält auch das abgeschlossene Paket „Grenzen“ (Anhang A).
- **Basis:** `main` v5.449, Commit `1ca7a9b`. `origin/main` steht inzwischen auf v6.0 (`3cc57563`), ändert aber nur `js/version.js`,
  `tools/release.mjs` und Tests, keine Simulation: kein Merge (Auftrag „Kein Merge“), Referenzwerte werden gegen einen Worktree von
  `origin/main` gegengeprüft.
- **Stand:** Paket fertig und gepusht (Tests, Referenzen, Mutationsnachweis, Bericht `Schutz.md`); offen nur die Abnahme.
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

- [x] Vorhandene Tests gelesen und Überdeckung bestimmt (Bericht Abschnitt 1).
- [x] Testhilfe `test/kiablaufhelp.js` (Aufzeichner, Digest, Gedächtnis-Digest, Zufallszählung, gemeinsame Fälle).
- [x] `test/ki-ablauf.test.js` (8 Tests: Reihenfolge, Stadt-Takt, Denktakt, Erkennung, Gegenprobe ohne Hüllen, Laden an 5 Stellen
      Klassisch und Eroberung, älterer Stand) und `test/ki-ablauf-spur.test.js` (7 Referenz-Spuren, je Minute auch Laden verlustfrei).
- [x] Referenzwerte gesetzt (`KIABLAUF=print`), zweimal gleich gedruckt, gegen Worktree `origin/main` v6.0 grün.
- [x] Mutationsnachweis (9 Mutationen in Worktrees, je zurückgenommen, `git diff` leer); dabei gefundene Lücke (Laden verwirft
      Gedächtnisfeld) durch „Laden je Minute“ geschlossen; Stadt-Takt-Test nachgeschärft.
- [x] Laufzeiten gemessen, Marker gesetzt; Hinweis in `docs/testen.md`.
- [x] Bericht `Schutz.md` (Abdeckung P2–P5, Mutationen, Lücken, Risiken, Befunde, Einschätzung).

## 3. Offene Teilschritte

- [x] `npm test` auf dem letzten Teststand grün (1557/1557), Push nach `perf/schutz`.
- [ ] Abnahme durch Daniel bzw. den Koordinator.

## 4. Geänderte Dateien und Zweck

| Datei | Zweck |
|---|---|
| `test/kiablaufhelp.js` | Aufzeichner (Hüllen auf `AI.prototype`, `Game.prototype.issue`), `digest`, `norm`/`memoryOf`, `draws`, `run`, `roundtrip`, gemeinsame Fälle (`start`, `oldSave` …) |
| `test/ki-ablauf.test.js` | Struktur-Tests (Deploy-Tor), Laden an Takt-Grenzen [langsam], älterer Stand |
| `test/ki-ablauf-spur.test.js` | 7 Referenz-Spuren [KI-Partie] [langsam], `REF`, Druckmodus `KIABLAUF=print` |
| `docs/testen.md` | zwei Zeilen unter „Prüfsummen und Prüftests“ |
| `docs/superpowers/plans/ki-perf/Schutz.md` | Ergebnisbericht |
| `docs/superpowers/plans/ki-perf/Schutz-Handover.md` | diese Übergabedatei |

Kein produktiver Code (`js/`), keine bestehende Referenz, kein Messwerkzeug geändert (`git diff origin/perf/schutz~ -- js tools` leer).
`test/CLAUDE.md` nicht ergänzt: Die Datei ist bei 3 061 von 3 072 erlaubten Bytes (`test/docs.test.js`).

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
6. **Spuren in eigener Datei**, damit `node --test` sie parallel zu den anderen Dateien rechnet (beide zusammen 84 s statt 118 s).
7. **Längen nach Abdeckung:** Klassisch 10/8/8 min statt 4–6 min: 33 statt 25 Fachmethoden geben Befehle (Artillerie, Minen,
   Späher, Festung, Turmbesatzung). Eroberung 2 min (4 KIs sind teuer).
8. **Laden je Minute in den Spuren:** Die Mutation „`routes` beim Laden verworfen“ blieb in Runde 1 unentdeckt, weil es bis 110 s
   keine Pendlerrouten gibt. Ein Speichern-und-Laden-Vergleich je Minute (Gedächtnis, `stateSum`) schließt das billig.

## 6. Ausgeführte Tests und Ergebnisse

| Wann | Befehl | Ergebnis |
|---|---|---|
| nach den Spuren (`1cccefce`) | `node --test test/ki-ablauf.test.js` | 14/14 grün, 80 s |
| gegen Worktree `origin/main` v6.0 | Spuren, Laden, älterer Stand | grün (Referenzwerte gelten auch dort) |
| während des Pakets | `npm run test:quick` | 45/45 grün |
| Mutationen Runde 1 und 2 | `ki-ablauf`, `golden`, `save` je Mutation | Tabelle in `Schutz.md` Abschnitt 5 |
| nach Aufteilung (`722d1b80`) | `node --test test/ki-ablauf.test.js test/ki-ablauf-spur.test.js` | 15/15 grün, 84 s Wandzeit |
| vor dem Push (`722d1b80`) | `npm test` (alle, auch [langsam]) | 1557/1557 grün, Exit 0, 665 s; drei Struktur-Tests knapp über 5 s (Warnung) |
| vor dem Push (`10fd6654`, Struktur-Tests gekürzt) | `npm test` (alle, auch [langsam]) | 1557/1557 grün, Exit 0, 632 s; keine Warnung für die neuen Tests |
| danach (nur Doku geändert) | `npm run test:quick` | 45/45 grün |

## 7. Bekannte Fehler und offene Probleme

Befunde aus „Grenzen“: Anhang A. Neu aus „Schutz“ (nicht behoben, Bericht Abschnitt 8): abgelehnte KI-Befehle (`buildWall` auf
belegter Fläche, Stadt-KI auf belegter Zelle, Ausbildung ohne Einwohner/Stahl); `prio('city')` in allen sieben Partien 1. Lücken und
Risiken der Sicherung: Bericht Abschnitte 6 und 7 (u. a. 18 Spätspiel-Fachmethoden ohne Befehl in den Spuren).

## 8. Konkreter nächster Arbeitsschritt

Abnahme des Berichts `Schutz.md` durch Daniel bzw. den Koordinator; danach können P2–P5 laut Bericht Abschnitt 9 beginnen (Auflagen dort).

## 9. Hinweise für den übernehmenden Agenten

- `git fetch origin perf/schutz && git checkout perf/schutz`. Nur auf diesen Branch pushen, kein Force-Push, kein Merge.
- Vor jedem Push `npm test` (alle grün, auch [langsam]); Läufe dauern Minuten.
- Produktiven Code (`js/`) nur für den Mutationsnachweis anfassen und sofort mit `git checkout -- <datei>` zurücknehmen; danach
  `git diff --stat js/` muss leer sein.
- Bestehende Referenzen (`golden.test.js`, `ai-strategie.test.js` …) nicht neu setzen; die neuen (`REF` in
  `test/ki-ablauf-spur.test.js`) für P2–P5 ebenso wenig.
- Mutationen nie im Arbeitsverzeichnis, sondern in einem Worktree (`git worktree add --detach <pfad> perf/schutz`), danach entfernen.
- Eine Spur bricht: die Meldung nennt die Minute; dann mit `rec.log` aus `test/kiablaufhelp.js` und `firstDiff` die erste abweichende
  Zeile suchen (Befehl: [schritt, team, phase, tiefe, typ, befehl, ok, ergebnis]; Denkschritt: siehe Kommentar an `rec`).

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
