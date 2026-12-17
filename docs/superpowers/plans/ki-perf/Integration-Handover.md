# Integration – Übergabe

## Ziel

Fertige Performance-Pakete auf eigenem Branch `perf/integration` zusammenführen, Ergebnisgleichheit prüfen und Messvergleiche erstellen. Keine neuen Optimierungen.

## Stand

**Integration 1 und Integration 2 abgeschlossen.** Basis: `origin/main` (`3cc57563`). Branch `perf/integration`, nach jedem Merge gepusht.

| Schritt | Paket | Branch | Paket-Commit | Merge-Commit | Status |
|---|---|---|---|---|---|
| 1 | Integration 1 | `perf/takt` | `b9b271c1` | `f1387bb1` | zusammengeführt, Tests grün |
| 2 | Integration 1 | `perf/schnitt` | `760b15e5` | `4bdb5af6` | zusammengeführt, Tests grün |
| 3 | Integration 1 | `perf/transport-p21` | `036996b7` | `2baad6ff` | zusammengeführt, Tests grün |
| 4 | Integration 1 | `perf/hud` | `d5c7216a` | `fe62adc1` | zusammengeführt, Tests grün |
| 5 | Integration 1 | `perf/sicht` | `166590de` | `82e4cd4b` | zusammengeführt, Tests grün |
| 6 | Integration 2 | `perf/stadt-b` | `80217e09` | `41b74052` | zusammengeführt, Tests grün |
| 7 | Integration 2 | `perf/stadt-c` | `d3e36d03` | `048cdd2b` | zusammengeführt, Tests grün |

Nicht zusammengeführt: `perf/darstellung`, `perf/transport-check` (nur Doku).

## Erledigt (Integration 2)

- Arbeits-Worktree `../frontline-integration2` auf `perf/integration` (`72060816`) angelegt.
- `CLAUDE.md`, `AGENTS.md`, `docs/testen.md`, `Integration.md`, `Integration-Handover.md`, `Stadt-B.md`, `Stadt-C.md` und `Profil-Handover.md` gelesen.
- Merges 6 (`origin/perf/stadt-b`) und 7 (`origin/perf/stadt-c`) mit `git merge --no-ff`, beide konfliktfrei; nach jedem Merge nach `origin/perf/integration` gepusht. `CACHE_VERSION`, `js/version.js` und `docs/changelog.md` unberührt.
- Volltest auf 4-Kern-VM wegen 10-min-Limit aufgeteilt: `npm run test:fast` (1510 Tests, Exit 0) und `npm run test:langsam` (91 Tests, Exit 0) komplett grün.
- Ergebnisgleichheit gegen `72060816` (`../frontline-int-ref`): `npm run metrics` inhaltlich identisch (Diff nur Laufzeit `36 s → 35 s`); `npm run econ` byteweise identisch.
- `stateSum`: alle 18 Werte (`stress` & `natur`, Seeds 3/7/11, Ticks 24000/30000/36000) bitgenau identisch zu `Stadt-B.md` §4 / `Profil-Handover.md` §2; alle 12 `f6-simbench`-Checkpoints identisch zu Integration 1.
- Sequenzieller Messvergleich alt (`72060816`) → neu (`048cdd2b`), je 3 Läufe, Median für `ki-profil natur --level raw` und `f6-simbench browser` (Minute 20–30) auf derselben Cloud-VM.
- Referenz-Worktree `../frontline-int-ref` entfernt.
- `docs/superpowers/plans/ki-perf/Integration.md` um Abschnitt „Integration 2“ fortgeschrieben.

## Offen

- Nichts für Integration 2. Weitere Pakete (z. B. Stadt-A / Transport-Invalidierung, Stadt-D, Sicht-Optimierungen) sowie Release/Übergabe an `main` folgen getrennt.

## Entscheidungen

- Keine eigenen Änderungen an `js/`; keine Optimierungen, keine Balance, keine Referenzwerte, kein `npm run release`, keine Änderung an `CACHE_VERSION`, `js/version.js` oder `docs/changelog.md`.
- Keine Konflikte aufgetreten; `npm run docs` / `npm run index` waren nicht nötig.
- Für den `ki-profil`-Vergleich auf `72060816` wurde `tools/ki-profil.mjs` nur temporär in den Referenz-Worktree kopiert (nicht committet, Worktree entfernt).

## Tests (Integration 2)

| Schritt | Prüfungen | Ergebnis |
|---|---|---|
| Nach Merge 6 (`perf/stadt-b`) | `zellpruefung-gleich`, `ki-ablauf`, `ki-ablauf-spur`; `test:quick` | 20/20 grün; 49/49 grün |
| Nach Merge 7 (`perf/stadt-c`) | Schutz-Tests + `ki-gedaechtnis`, `golden`, `save`; `test:quick` | 42/42 grün; 49/49 grün |
| Abschluss | `npm run test:fast` + `npm run test:langsam` | 1510 + 91 Tests grün, 0 Fehler |

## Kernzahlen Integration 2 (`72060816` → `048cdd2b`, Median, Cloud-VM Xeon 2,30 GHz / Node v22.23.5)

### `ki-profil` Modus `natur` (`aiCityThinkOuter`, Minute 20–30)

| Seed | Mittel | p95 | p99 | Max | `> 16,7 ms` (von 1200 Denkschritten) |
|---:|---|---|---|---|---|
| 3 | 10,98 → 8,12 ms (−26,1 %) | 17,72 → 14,19 ms (−19,9 %) | 20,55 → 17,52 ms (−14,8 %) | 23,16 → 22,96 ms (−0,9 %) | 30 → 9 (2,5 % → 0,8 %) |
| 7 | 14,65 → 10,10 ms (−31,1 %) | 23,55 → 17,29 ms (−26,6 %) | 30,19 → 23,07 ms (−23,6 %) | 40,06 → 33,74 ms (−15,8 %) | 97 → 20 (8,1 % → 1,7 %) |
| 11 | 10,87 → 8,03 ms (−26,1 %) | 17,16 → 13,75 ms (−19,9 %) | 21,25 → 17,05 ms (−19,7 %) | 25,36 → 21,14 ms (−16,6 %) | 18 → 6 (1,5 % → 0,5 %) |

### `f6-simbench browser` (Gesamttick, Minute 20–30)

| Seed | p99 | Max | Ticks > 16,7 ms |
|---:|---|---|---|
| 3 | 29,319 → 19,349 ms (−34,0 %) | 56,520 → 39,763 ms (−29,6 %) | 313 → 292 (−6,7 %) *(KI T2: 115 → 2)* |
| 7 | 23,251 → 22,714 ms (−2,3 %) | 84,654 → 70,688 ms (−16,5 %) | 548 → 535 (−2,4 %) |
| 11 | 22,191 → 21,307 ms (−4,0 %) | 78,150 → 67,951 ms (−13,1 %) | 378 → 339 (−10,3 %) |

## Risiken

- Absolutwerte stammen von einer 4-Kern-Cloud-VM (Xeon 2,30 GHz) und sind nicht direkt mit Daniels Rechner vergleichbar (nur relativ alt → neu).
- Kein Browser-Rundgang (`npm run smoke`) in diesem Paket (reine Node-Prüfung).

## Nächster Schritt

Abnahme durch Daniel; danach Einbindung weiterer fertiger Pakete (z. B. Stadt-A / Stadt-D) auf `perf/integration` oder Übergabe an `main` (Release getrennt durch Daniel).

