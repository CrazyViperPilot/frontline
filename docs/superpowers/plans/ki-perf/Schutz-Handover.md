# Übergabe: Paket „Grenzen“ (KI-Architekturanalyse) – Sicherung „Schutz“

Diese Datei hält den Stand so fest, dass ein anderer Agent jederzeit übernehmen kann. Sie wird nach jedem Teilschritt aktualisiert.

- **Branch:** `perf/schutz` (auf GitHub gepusht). Er enthält den Analyse-Commit aus dem lokalen Branch `perf/grenzen` (dieser wurde
  nicht gepusht; `perf/schutz` ist der maßgebliche Stand).
- **Basis:** `main` v5.449, Commit `1ca7a9b`.
- **Stand:** Analyse vollständig, alle Nachmessungen eingetragen; offen nur die Abnahme.
- **Zuletzt aktualisiert:** 2026-12-16.

## 1. Ursprünglicher Auftrag und Ziel

Arbeitspaket „Grenzen“ aus dem Plan `docs/superpowers/plans/ki-performance.md` (die Datei existiert auf keinem Branch; der Auftrag stand
nur im Prompt). Rolle: Architekturanalyse der KI. Ziel: bessere Struktur, geringere Lastspitzen, Vorbereitung einer möglichen
Parallelisierung. **Nur analysieren und dokumentieren**: keine Änderungen am Spielcode, an Tests oder bestehenden Plänen, keine erfundenen
Messwerte, Statustabelle nicht bearbeiten, kein Release, kein Push auf `main`, kein Merge, kein Force-Push.

Aufgaben laut Auftrag (Kurzform): (1) Ablauf eines KI-Denkschritts; (2) je Teilbereich gelesene/veränderte Daten, Abhängigkeiten,
RNG, `game.issue`, Reihenfolge, Lebensdauer der Referenzen; (3) `snapshot()`, `cityTimer`, `cityMem`, `strategize()`, `prio()`, `budget`,
`restoreMemory()`; (4) modulare Aufteilung von `AI.think()`; (5) Verteilung über Ticks; (6) Worker-Kandidaten mit wenig Datenübertragung;
(7)–(8) Varianten A–D vergleichen und bewerten; (9) Zielstruktur mit Dateien, Schnittstellen, Mermaid; (10) parallel bearbeitbare Pakete.
Abschluss mit priorisierter Empfehlung, Modulgrenzen, Risiken. Ergebnisbericht: `docs/superpowers/plans/ki-perf/Grenzen.md`.

Ergänzung (Sicherung): eigener Branch `perf/schutz`, Commit je Teilschritt, regelmäßig pushen, diese Übergabedatei pflegen.

## 2. Erledigte Teilschritte

- [x] Regeln gelesen: `CLAUDE.md`, `AGENTS.md`, `js/ai/CLAUDE.md`, `js/ai/city/CLAUDE.md`, `js/game/CLAUDE.md`, `docs/prd/ideen.md`.
- [x] Vorarbeiten gelesen: Baseline (`frontline6immersion-baseline.md`), Plan `frontline6immersion.md` (WORK-No-Go, AISTR, CITYPERF,
      QA-Befund 5), Replay-Vertrag `specs/frontline6-replay.md`, AISTR-Entwurf `specs/frontline6-aistr.md`.
- [x] Code analysiert: `js/ai/ai.js`, `strategy.js`, `cooldown.js`, `army/*`, `city/*`, `js/game/game.js` (`issue`, `update`),
      `js/core/loop.js`, `main.js` (Schleife), `replay.js`, `replayplay.js`, `savegame.js`, `core/snapshot.js`, `pathplan.js`, `transport.js`.
- [x] Messungen (einzeln, nacheinander): `tools/f6-cityperf.mjs spitzen` Seed 7; Phasenprofil Eroberung Seeds 3/7, klassisch Seed 7;
      V8-CPU-Profil `aiCity`; Übertragungsgrößen (Abschnitt 4 im Bericht).
- [x] Bericht `Grenzen.md` mit allen Aufgaben 1–10, Empfehlung, Modulgrenzen, Risiken (Commit `0cea0338`).
- [x] Messhilfen eingecheckt unter `docs/superpowers/plans/ki-perf/grenzen-skripte/` (vorher nur im Scratch-Ordner).
- [x] Branch `perf/schutz`, diese Übergabedatei, erster Push (nach `npm test` grün).
- [x] Zählskript für Transport-Neuaufbauten (`grenzen-skripte/trcount.mjs` mit Lade-Haken `trcount-hook.mjs`) ausgewertet.

## 3. Offene Teilschritte

- [x] Zahl der `transportOf`-Neuaufbauten gezählt (`trcount.mjs`): Bericht 4.3a.
- [x] Phasenprofil Schwer, Eroberung Seed 7: Bericht 4.3b (`aiprof.mjs` hat dafür ein fünftes Argument Schwierigkeit).
- [x] Phasenprofil Leicht, Eroberung Seed 7: Bericht 4.3b.
- [x] Vorher/Nachher `f6-cityperf` v5.442 gegen v5.449 auf demselben Rechner: je 4 Spitzen, kein Rückschritt (Bericht 4.1).
- [ ] Bericht durch Daniel bzw. den Koordinator abnehmen lassen; Statustabelle trägt der Koordinator ein (nicht dieses Paket).

## 4. Geänderte Dateien und Zweck

| Datei | Zweck |
|---|---|
| `docs/superpowers/plans/ki-perf/Grenzen.md` | Ergebnisbericht (Ablauf, Teilbereiche, Prüfpunkte, Messung, Varianten A–D, Zielstruktur, Pakete) |
| `docs/superpowers/plans/ki-perf/Schutz-Handover.md` | diese Übergabedatei |
| `docs/superpowers/plans/ki-perf/grenzen-skripte/aiprof.mjs` | Phasenprofil: Zeit je Fachmethode, Stadtteil, `game.issue`, Wegsuche-Zellen je Denkschritt; JSON-Ausgabe |
| `.../grenzen-skripte/runcl.mjs` | Partie ohne Ausgabe für `node --cpu-prof` |
| `.../grenzen-skripte/cpuagg.mjs` | Inklusivzeit je Funktion unter einer Wurzel (`aiCity`, `think`) aus `.cpuprofile` |
| `.../grenzen-skripte/deps.mjs` | statische Tabelle 2.3 (gelesene/geschriebene Felder, `s`-Felder, `cityMem`, issue-Stellen, RNG, prio) |
| `.../grenzen-skripte/sizes.mjs` | Übertragungsgrößen (Stadtfelder, Raster, KI-Gedächtnis, Klonzeit) |
| `.../grenzen-skripte/trcount-hook.mjs`, `trcount.mjs` | Zählung der Transport-Neuaufbauten je Ort (Lade-Haken, Datei bleibt unverändert) |

Kein Spielcode, keine Tests, keine bestehenden Pläne geändert. Die Skripte liegen bewusst unter `docs/` (nicht `tools/`), damit kein
Werkzeug des Spiels entsteht; sie importieren `js/` relativ innerhalb des Repositorys (Regel 5).

## 5. Architekturentscheidungen (Empfehlungen im Bericht) mit Begründung

1. **A vor B vor C; D bleibt No-Go.** Die teuersten Teile sind Simulationsabfragen auf großen Feldern (`transportOf`, `buildAllowed`,
   Wegsuche), nicht kleine reine KI-Rechnungen; Optimieren ist ergebnisgleich möglich und hilft auch `game.update`.
2. **Stadt-Takt vom Armee-Denkschritt trennen (B, klein).** 37 von 48 Denkschritten über 16,7 ms werden vom Stadtteil dominiert, und
   `aiCity` fällt heute zwangsläufig mit einem vollen Armee-Denkschritt zusammen (`cityTimer` zählt in `think()`).
3. **Fassade erhalten.** `ai.snapshot()` (198 Aufrufe in 22 Testdateien) und `ai.<methode>(s)` sind faktisch öffentliche
   Testschnittstelle; Umbau nur hinter der Klasse `AI`.
4. **Reihenfolge als Daten (Phasentabelle) und Gedächtnis-Register**, weil Geld-, Einheiten- und Budget-Reihenfolge heute die Semantik
   tragen und Konstruktor/`restoreMemory` zwei Wahrheiten sind.
5. **Worker nur als spekulativer Beschleuniger mit synchronem Rückfall**, falls je C: Hauptthread kann im Browser nicht blockierend
   warten; Ergebnis zu festem Schritt T+k, sonst rechnet der Hauptthread selbst (Prüfsummen gleich, Node-Tests unverändert).

## 6. Ausgeführte Tests und Ergebnisse

| Wann | Befehl | Ergebnis |
|---|---|---|
| nach Bericht (Branch `perf/grenzen`) | `npm run test:quick` | 45/45 grün |
| vor erstem Push (`perf/schutz`, Commit `1244be5d`) | `npm run test:quick` | 45/45 grün |
| vor erstem Push (`perf/schutz`, Commit `1244be5d`) | `npm test` (alle, auch [langsam]) | 1541 Tests, 1541 bestanden, 0 fehlgeschlagen, 0 übersprungen, Exit 0 |
| vor zweitem Push (Commit `554184c8`) | `npm test` (alle, auch [langsam]) | 1541 Tests, 1541 bestanden, 0 fehlgeschlagen, 0 übersprungen, Exit 0 |
| vor drittem Push (Commit `cbb287ce`, danach nur Überschrift in `Grenzen.md` 4.3b und diese Zeile) | `npm test` (alle, auch [langsam]) | 1541 Tests, 1541 bestanden, 0 fehlgeschlagen, 0 übersprungen, Exit 0 |

## 7. Bekannte Fehler und offene Probleme (Befunde, nicht behoben)

- `cityTimer` wird auf 0 gesetzt statt um den Takt verringert: `prio('city')` zwischen 1 und 1,33 wirkungslos (Bericht 3.2).
- Kommentar `js/ai/army/build.js` Zeile 474 behauptet, `crewSent` sei nicht im Spielstand; es wird gespeichert (Bericht 3.6).
- Erster Schritt: alle KIs denken gleichzeitig (Startwert `timer ≥ think` für jedes Team).
- Einzelne Wegsuche in einem KI-Befehl kann allein eine Spitze sein (Schwer: 49 ms in einem `guardCommander`-Befehl, Bericht 4.3b).
- Messwerkzeuge `f6-simbench`/`f6-cityperf` rechnen `g.update` vor den KIs, das Spiel umgekehrt.
- Plandatei `ki-performance.md` fehlt im Repository.
- Kein Rückschritt seit CITYPERF nachweisbar (gleicher Rechner: v5.442 und v5.449 je 4 wiederholbare Spitzen); die Spitzen sind auf
  langsameren Rechnern weiter vorhanden (Bericht 4.1).
- Messzahlen stammen aus einem Cloud-Container; nicht mit Geräten oder anderen Rechnern vergleichbar.

## 8. Konkreter nächster Arbeitsschritt

Die Analyse ist vollständig. Nächster Schritt ist die Abnahme des Berichts `Grenzen.md` durch Daniel bzw. den Koordinator; danach können
die Umsetzungspakete P1–P4 (Bericht Abschnitt 10) parallel vergeben werden.

## 9. Hinweise für den übernehmenden Agenten

- Vor dem Weiterarbeiten: `git fetch origin perf/schutz && git checkout perf/schutz`. Nur auf diesen Branch pushen, kein Force-Push.
- Regel CLAUDE.md: vor jedem Push `npm test` (alle grün, auch [langsam]); Läufe dauern Minuten.
- Messläufe **einzeln** starten: parallele Node-Läufe auf 4 Kernen verfälschen die Zeiten (eine frühe parallele Messreihe wurde verworfen).
- Skripte aus ihrem Ordner starten, z. B. `node docs/superpowers/plans/ki-perf/grenzen-skripte/aiprof.mjs 7 10 cq` funktioniert auch aus
  dem Repo-Wurzelordner (relative Importe beziehen sich auf die Skriptdatei).
- Datendateien (`js/data/*.js`) nicht ganz lesen, nur Schlüssel suchen (CLAUDE.md „Kontext sparen“).
- Andere Agenten arbeiten parallel an anderen `ki-perf`-Paketen: nur `Grenzen.md`, diese Datei und `grenzen-skripte/` anfassen.
