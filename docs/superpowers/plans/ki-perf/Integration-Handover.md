# Integration – Übergabe

## Ziel

Fertige Performance-Pakete auf eigenem Branch `perf/integration` zusammenführen, Ergebnisgleichheit gegen `main` prüfen und einen ersten Messvergleich main → Integration erstellen. Keine neuen Optimierungen.

## Stand

Basis: `origin/main` (`3cc57563`). Branch `perf/integration`.

| Schritt | Branch | Commit | Merge-Commit | Status |
|---|---|---|---|---|
| 1 | `perf/takt` | `b9b271c1` | `f1387bb1` | zusammengeführt, Tests grün |
| 2 | `perf/schnitt` | `760b15e5` | `4bdb5af6` | zusammengeführt, Tests grün |
| 3 | `perf/transport-p21` | `036996b7` | `2baad6ff` | zusammengeführt, Tests grün |
| 4 | `perf/hud` | `d5c7216a` | `fe62adc1` | zusammengeführt, Tests grün |
| 5 | `perf/sicht` | `166590de` | `82e4cd4b` | zusammengeführt, Tests grün |

Nicht zusammenzuführen: `perf/darstellung`, `perf/transport-check` (nur Doku).

## Erledigt

- Arbeits-Worktree `../frontline-integration` auf `perf/integration` angelegt, `core.autocrlf input` gesetzt.
- `CLAUDE.md`, `AGENTS.md`, `docs/testen.md` und die Ergebnis-/Risiko-Abschnitte der Paketberichte gelesen.
- Merge 1 `perf/takt`: ohne Konflikt, `test/takt.test.js` grün, `npm run test:quick` 49/49 grün.
- Merge 2 `perf/schnitt`: ohne Konflikt (enthält Schutz + Gedächtnis), `ki-ablauf`/`ki-ablauf-spur`/`ki-gedaechtnis` 19 Tests grün, `npm run test:quick` 49/49 grün.
- Merge 3 `perf/transport-p21`: ohne Konflikt, Schutz-Tests 19/19 grün, `transport`/`roads`/`save` 23/23 grün, `npm run test:quick` 49/49 grün.
- Merge 4 `perf/hud`: ohne Konflikt, `test/hud-diff.test.js` 2/2 grün, `npm run test:quick` 49/49 grün.
- Merge 5 `perf/sicht`: ohne Konflikt, `test/sicht-gleich.test.js` 1/1 grün, `npm run test:quick` 49/49 grün.

## Offen

- Merge 5 mit den jeweils vorgeschriebenen Tests.
- `npm test` komplett nach allen Merges (nach Rückfrage bei Daniel, ob der Rechner ruhig ist).
- Ergebnisgleichheit `npm run metrics` und `npm run econ` gegen `origin/main`.
- Messvergleich `tools/f6-simbench.mjs browser` (3 Läufe je Stand, Median je Seed) gegen `origin/main` mit temporär ausgecheckten Werkzeugen aus `perf/takt`.
- Bericht `Integration.md` mit allen Ergebnissen und Rohwerten.

## Entscheidungen

- Doku-/Index-/`sw.js`-Konflikte werden vereinigt; `CACHE_VERSION` bleibt unverändert.
- Konflikte in `js/` (Produktivcode) oder Testreferenzen werden nicht selbst gelöst, sondern gemeldet.
- Keine Anpassung von Referenzwerten, keine Änderung an `js/version.js`, `CACHE_VERSION` oder `docs/changelog.md`.

## Tests

- Nach Merge 1: `node --test --test-reporter=dot test/takt.test.js` grün; `npm run test:quick` 49/49 grün.
- Nach Merge 2: `node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/ki-gedaechtnis.test.js` 19/19 grün; `npm run test:quick` 49/49 grün.
- Nach Merge 3: Schutz-Tests 19/19 grün; `transport.test.js`/`roads.test.js`/`save.test.js` 23/23 grün; `npm run test:quick` 49/49 grün.
- Nach Merge 4: `node --test --test-reporter=dot test/hud-diff.test.js` 2/2 grün; `npm run test:quick` 49/49 grün.
- Nach Merge 5: `node --test --test-reporter=dot test/sicht-gleich.test.js` 1/1 grün; `npm run test:quick` 49/49 grün.

## Risiken

- Mögliche Doku-/Index-Konflikte bei `perf/schnitt` (Basis älter als `main` v6.0) und `perf/sicht` (Basis vor `perf/takt`).
- `js/ai/CLAUDE.md` (4-KB-Grenze) und `test/CLAUDE.md` (3 KB) müssen bei Konflikten knapp, aber inhaltlich vollständig bleiben.
- Messvergleich nur aussagekräftig bei ruhigem Rechner und sequenzieller Ausführung.

## Nächster Schritt

Vollprüfung (`npm test`), Ergebnisgleichheit (`metrics`/`econ`) und Messvergleich gegen `origin/main`.
