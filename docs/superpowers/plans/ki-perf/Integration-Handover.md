# Integration – Übergabe

## Ziel

Fertige Performance-Pakete auf eigenem Branch `perf/integration` zusammenführen, Ergebnisgleichheit prüfen und Messvergleiche erstellen. Keine neuen Optimierungen.

## Stand

**Integration 1, Integration 2 und Integration 3 abgeschlossen.** Basis: `origin/main` (`3cc57563`). Branch `perf/integration`, nach jedem Merge gepusht.

| Schritt | Paket | Branch | Paket-Commit | Merge-Commit | Status |
|---|---|---|---|---|---|
| 1 | Integration 1 | `perf/takt` | `b9b271c1` | `f1387bb1` | zusammengeführt, Tests grün |
| 2 | Integration 1 | `perf/schnitt` | `760b15e5` | `4bdb5af6` | zusammengeführt, Tests grün |
| 3 | Integration 1 | `perf/transport-p21` | `036996b7` | `2baad6ff` | zusammengeführt, Tests grün |
| 4 | Integration 1 | `perf/hud` | `d5c7216a` | `fe62adc1` | zusammengeführt, Tests grün |
| 5 | Integration 1 | `perf/sicht` | `166590de` | `82e4cd4b` | zusammengeführt, Tests grün |
| 6 | Integration 2 | `perf/stadt-b` | `80217e09` | `41b74052` | zusammengeführt, Tests grün |
| 7 | Integration 2 | `perf/stadt-c` | `d3e36d03` | `048cdd2b` | zusammengeführt, Tests grün |
| 8 | Integration 3 | `perf/stadt-a` | `d37b0479` | `ef99c1a9` | zusammengeführt, Tests grün |
| 9 | Integration 3 | `perf/vorwaermen` | `84d8f6b1` | `37bbae17` | zusammengeführt, Tests grün (inkl. `perf/geraete` & `perf/bild`) |
| – | Integration 3 | Index-Nachzug | – | `f3db2bdc` | `npm run index` (`docs/index/render3d-*.md`), `test:quick` 49/49 grün |

Nicht zusammengeführt: `perf/darstellung`, `perf/transport-check` (nur Doku).

## Erledigt (Integration 3)

- Arbeits-Worktree `../frontline-integration3` auf `perf/integration` (`b3812b26`) angelegt.
- `CLAUDE.md`, `AGENTS.md`, `docs/testen.md`, `Integration.md`, `Integration-Handover.md`, `Stadt-A.md` und `Vorwaermen.md` gelesen.
- Merges 8 (`origin/perf/stadt-a`) und 9 (`origin/perf/vorwaermen`) mit `git merge --no-ff`, beide konfliktfrei; nach Merge 9 veralteten Symbol-Index per `npm run index` als eigenen Commit `f3db2bdc` (`Integration 3: Index`) nachgezogen. Nach jedem Merge nach `origin/perf/integration` gepusht. `CACHE_VERSION`, `js/version.js` und `docs/changelog.md` unberührt.
- Volltest auf 4-Kern-VM wegen 10-min-Limit vollständig aufgeteilt: `test:fast` Teil 1 (`a–l`, 876 Tests), `test:fast` Teil 2 (`m–z`, 639 Tests; zusammen alle 242 Testdateien / 1515 Tests) und `npm run test:langsam` (92 Tests), alle Exit 0, 0 Fehler.
- Ergebnisgleichheit gegen `b3812b26` (`../frontline-int3-ref`): `npm run metrics` und `npm run econ` byteweise identisch (`diff -u` leer).
- `stateSum`: alle 18 Werte (`natur` & `stress`, Seeds 3/7/11, Ticks 24000/30000/36000) über alle 48 Läufe bitgenau identisch zu `Integration.md` (Integration 2) und `Stadt-A.md`.
- Sequenzieller Messvergleich alt (`b3812b26`) → neu (`f3db2bdc`), je 3 Läufe, Median für `ki-profil` `natur --level raw` und `stress --level raw` sowie deterministische `transport.build`-Zählung (`--level full`) auf derselben Cloud-VM.
- Referenz-Worktree `../frontline-int3-ref` entfernt.
- `docs/superpowers/plans/ki-perf/Integration.md` um Abschnitt „Integration 3“ fortgeschrieben.

## Offen

- Nichts für Integration 3. Browser-/GPU-Messungen übernimmt das Paket Vergleich auf Daniels PC; Release/Übergabe an `main` folgt getrennt.

## Entscheidungen

- Keine eigenen Änderungen an `js/`; keine Optimierungen, keine Balance, keine Referenzwerte, kein `npm run release`, keine Änderung an `CACHE_VERSION`, `js/version.js` oder `docs/changelog.md`.
- Keine Konflikte aufgetreten; `npm run index` war nach `perf/vorwaermen` wegen neuer `js/render3d/`-Exporte nötig (`f3db2bdc`), `npm run docs` nicht.

## Tests (Integration 3)

| Schritt | Prüfungen | Ergebnis |
|---|---|---|
| Nach Merge 8 (`perf/stadt-a`) | `transport-version`, `ki-ablauf`, `ki-ablauf-spur`, `transport`, `save`; `test:quick` | 45/45 grün; 49/49 grün |
| Nach Merge 9 (`perf/vorwaermen`) | `ki-frames` + 40 `render`/`3d`/`grafik`/`renderguard`-Dateien; `test:quick` | 259/259 grün; nach `npm run index` 49/49 grün |
| Abschluss | `test:fast` (`a–l` + `m–z`) + `test:langsam` | 876 + 639 + 92 = 1607 Tests grün, 0 Fehler |

## Kernzahlen Integration 3 (`b3812b26` → `f3db2bdc`, Median, Cloud-VM Xeon 2,30 GHz / Node v22.23.5)

### `ki-profil` Modus `natur` (`aiCityThinkOuter`, Minute 20–30)

| Seed | Mittel | p95 | p99 | Max | `> 16,7 ms` (von 1200) | `transport.build` |
|---:|---|---|---|---|---|---|
| 3 | 8,45 → 8,07 ms (−4,5 %) | 15,20 → 13,93 ms (−8,4 %) | 17,17 → 16,47 ms (−4,1 %) | 23,16 → 20,10 ms (−13,2 %) | 8 → 7 (0,67 % → 0,58 %) | 328 → 242 (−26,2 %) |
| 7 | 10,58 → 10,25 ms (−3,1 %) | 17,43 → 17,02 ms (−2,3 %) | 23,41 → 24,96 ms (+6,6 %) | 36,50 → 33,51 ms (−8,2 %) | 23 → 18 (1,92 % → 1,50 %) | 349 → 259 (−25,8 %) |
| 11 | 8,56 → 8,21 ms (−4,1 %) | 14,30 → 14,02 ms (−1,9 %) | 18,99 → 17,82 ms (−6,1 %) | 27,49 → 21,53 ms (−21,7 %) | 8 → 5 (0,67 % → 0,42 %) | 356 → 229 (−35,7 %) |

### `ki-profil` Modus `stress` (`aiCityThinkOuter`, Minute 20–30)

| Seed | Mittel | p95 | p99 | Max | `> 16,7 ms` (von 1200) | `transport.build` |
|---:|---|---|---|---|---|---|
| 3 | 7,86 → 7,60 ms (−3,2 %) | 13,10 → 12,37 ms (−5,6 %) | 17,19 → 16,14 ms (−6,1 %) | 40,38 → 37,02 ms (−8,3 %) | 7 → 3 (0,58 % → 0,25 %) | 114 → 29 (−74,6 %) |
| 7 | 9,07 → 8,45 ms (−6,8 %) | 18,06 → 16,10 ms (−10,9 %) | 23,77 → 22,05 ms (−7,2 %) | 53,73 → 53,85 ms (+0,2 %) | 27 → 13 (2,25 % → 1,08 %) | 190 → 43 (−77,4 %) |
| 11 | 8,03 → 7,42 ms (−7,5 %) | 17,07 → 15,66 ms (−8,3 %) | 21,21 → 19,92 ms (−6,1 %) | 65,18 → 52,33 ms (−19,7 %) | 18 → 12 (1,50 % → 1,00 %) | 172 → 51 (−70,3 %) |

## Risiken

- Absolutwerte stammen von einer 4-Kern-Cloud-VM (Xeon 2,30 GHz) und sind nicht direkt mit Daniels Rechner vergleichbar (nur relativ alt → neu).
- Keine Browser-/GPU-Prüfung (`ki-frames`, `npm run smoke`) in diesem Paket (erfolgt im Paket Vergleich auf Daniels PC).

## Nächster Schritt

Paket Vergleich auf Daniels PC (Browser-/GPU-Messung inkl. Vorwärmen) und Abnahme durch Daniel; danach Release/Übergabe an `main` getrennt durch Daniel.


