# Integration – Übergabe

## Ziel

Fertige Performance-Pakete auf eigenem Branch `perf/integration` zusammenführen, Ergebnisgleichheit gegen `main` prüfen und einen ersten Messvergleich main → Integration erstellen. Keine neuen Optimierungen.

## Stand

Abgeschlossen. Basis: `origin/main` (`3cc57563`). Branch `perf/integration`, nach jedem Merge gepusht.

| Schritt | Branch | Paket-Commit | Merge-Commit | Status |
|---|---|---|---|---|
| 1 | `perf/takt` | `b9b271c1` | `f1387bb1` | zusammengeführt, Tests grün |
| 2 | `perf/schnitt` | `760b15e5` | `4bdb5af6` | zusammengeführt, Tests grün |
| 3 | `perf/transport-p21` | `036996b7` | `2baad6ff` | zusammengeführt, Tests grün |
| 4 | `perf/hud` | `d5c7216a` | `fe62adc1` | zusammengeführt, Tests grün |
| 5 | `perf/sicht` | `166590de` | `82e4cd4b` | zusammengeführt, Tests grün |

Nicht zusammengeführt: `perf/darstellung`, `perf/transport-check` (nur Doku).

## Erledigt

- Arbeits-Worktree `../frontline-integration` auf `perf/integration` angelegt, `core.autocrlf input` gesetzt.
- `CLAUDE.md`, `AGENTS.md`, `docs/testen.md` und die Ergebnis-/Risiko-Abschnitte der Paketberichte gelesen.
- Merges 1–5 in vorgegebener Reihenfolge mit `git merge --no-ff`, alle konfliktfrei. `CACHE_VERSION` unverändert.
- Tests nach jedem Merge grün (Details im Bericht `Integration.md`).
- `npm test`: 1581 Tests, 1571 bestanden, 10 übersprungen, 0 Fehler (157,1 s).
- Ergebnisgleichheit: `npm run metrics` inhaltlich identisch (nur Laufzeitangabe 11 s vs. 10 s); `npm run econ` byteweise identisch.
- Messvergleich `browser` Minute 20–30, 3 Läufe je Stand, Median je Seed; alle `stateSum`-Prüfsummen beider Stände gleich.
- Referenz-Worktree `../frontline-main-ref` entfernt.
- Bericht `docs/superpowers/plans/ki-perf/Integration.md` vollständig geschrieben.

## Offen

- Nichts für dieses Paket. Folgeschritte (P2.2, Sicht-/Rest-Optimierungen, Release/Übergabe an `main`) sind bewusst nicht Teil dieses Pakets.

## Entscheidungen

- Keine eigenen Änderungen an `js/`; keine Optimierungen, keine Balance, keine Referenzwerte, kein `npm run release`, keine Änderung an `CACHE_VERSION`, `js/version.js` oder `docs/changelog.md`.
- Doku-/Index-/`sw.js`-Konflikte wären vereinigt worden; es trat keiner auf. `npm run docs` war nicht nötig.
- `perf/darstellung` und `perf/transport-check` wurden nicht gemergt.
- Messwerkzeuge für den `main`-Vergleich nur im temporären Referenz-Worktree aus `origin/perf/takt` ausgecheckt, nicht committet.

## Tests

| Nach Merge | Prüfungen | Ergebnis |
|---|---|---|
| 1 `perf/takt` | `test/takt.test.js`; `npm run test:quick` | 2/2 grün; 49/49 grün |
| 2 `perf/schnitt` | Schutz-Tests (`ki-ablauf`, `ki-ablauf-spur`, `ki-gedaechtnis`); `test:quick` | 19/19 grün; 49/49 grün |
| 3 `perf/transport-p21` | Schutz-Tests; `transport`/`roads`/`save`; `test:quick` | 19/19; 23/23; 49/49 grün |
| 4 `perf/hud` | `test/hud-diff.test.js`; `test:quick` | 2/2 grün; 49/49 grün |
| 5 `perf/sicht` | `test/sicht-gleich.test.js`; `test:quick` | 1/1 grün; 49/49 grün |
| Abschluss | `npm test` | 1571 bestanden, 10 übersprungen, 0 Fehler |

## Kernzahlen main → Integration (Median, Gesamt)

| Seed | Mittel | p99 | Max | Ticks > 16,7 ms |
|---:|---|---|---|---|
| 3 | 3,055 → 2,951 ms (−3,4 %) | 10,742 → 8,761 ms (−18,4 %) | 17,743 → 19,924 ms (+12,3 %) | 2 → 1 |
| 7 | 3,272 → 3,057 ms (−6,6 %) | 8,133 → 6,929 ms (−14,8 %) | 25,809 → 21,512 ms (−16,6 %) | 5 → 2 |
| 11 | 3,076 → 2,905 ms (−5,6 %) | 7,862 → 6,694 ms (−14,9 %) | 18,821 → 14,581 ms (−22,5 %) | 3 → 0 |

## Risiken

- Ein Messlauf (Integration, Lauf 2, Seed 7) war auffällig erhöht (Max 62,160 ms); Median blieb stabil, Ursache nicht untersucht.
- `perf/sicht` liefert nur Werkzeug/Test, keine Sicht-Optimierung; die gemessene Verbesserung stammt aus den gemergten Laufzeitpaketen (Takt, Gedächtnis, Transport, HUD).
- Ausdrückliche Rückfrage bei Daniel zur Rechnerruhe war im nicht-interaktiven Ablauf nicht möglich; Prozessliste/Last waren ruhig, Läufe strikt sequenziell.

## Nächster Schritt

Abnahme durch Daniel; danach Entscheidung über Übergabe an `main` (Release getrennt durch Daniel) und Fortsetzung mit P2.2 bzw. den in `Sicht.md` vorgeschlagenen ergebnisgleichen Optimierungen.
