# Bericht: Paket „Stadt-B“ (`enemyNear`/`stampDisc` und Zellprüfungs-Allokationen, bitgenau)

- **Branch:** `perf/stadt-b` (Worktree `../frontline-stadt-b`)
- **Basis-Commit:** `760b15e` (`origin/perf/schnitt`, enthält Sicherungstests `test/ki-ablauf*.test.js`)
- **Commits im Paket:**
  - `6958fd8` – `Stadt-B: Messwerkzeuge übernommen` (`tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs`)
  - `47565ab` – `Stadt-B: Gleichheitstest für Zellprüfung (Auflage Schutz §9)` (`test/zellpruefung-gleich.test.js`)
  - `24b50b3` – `Stadt-B: enemyNear/stampDisc und Zellprüfungs-Allokationen optimiert` (`js/game/city/cells.js`, `js/game/city/roadnet.js`, `docs/index/game-city-c-s.md`)
  - `464316b` – `Stadt-B: O(1)-Schnellpfad im selben Tick für enemyNear` (`js/game/city/cells.js`, `docs/index/game-city-c-s.md`)
- **Ziel (Profil-Handover §3 Paket B):** `enemyNear`/`stampDisc` (P3) und Allokations-Hotspots in `js/game/city/cells.js` und `js/game/city/roadnet.js` (P7) **100 % bitgenau** beschleunigen (identische `stateSum`, Befehlsfolge und RNG-Folge).

---

## 1. Umgebung und Befehle

- **Maschine:** Linux x86_64 (`6.18.65 #1-DevBox SMP PREEMPT_DYNAMIC`), 4 vCPU (`Intel(R) Xeon(R) CPU @ 2.30GHz`), Node `v22.23.5`
- **Messbedingungen:** Vorher (`6958fd8`) und Nachher (`464316b`) auf derselben Maschine mit identischer Parallelität (max. 2 unabhängige Node-Läufe auf 4 Kernen; `s7-stress-raw` einzeln) über das Standard-Messfenster Minute 20–30 (`tick 24000` bis `tick 36000`).

```sh
# Vorher (6958fd8) und Nachher (464316b) identisch ausgeführt:
node tools/ki-profil.mjs node --seed 3 --mode natur --level full
node tools/ki-profil.mjs node --seed 7 --mode natur --level full
node tools/ki-profil.mjs node --seed 11 --mode natur --level full
node tools/ki-profil.mjs node --seed 7 --mode natur --level raw --inspector
node tools/ki-profil.mjs node --seed 7 --mode stress --level raw
node tools/ki-profil.mjs node --seed 3 --mode stress --level raw --inspector
node tools/ki-profil.mjs node --seed 7 --mode stress --level raw --inspector
node tools/ki-profil.mjs node --seed 11 --mode stress --level raw --inspector

# Funktions-, Gleichheits- und Sicherungstests:
node --test --test-reporter=spec test/zellpruefung-gleich.test.js
node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js
node --test --test-reporter=dot test/golden.test.js test/save.test.js test/replay.test.js test/buildrules.test.js test/cityperf.test.js
npm run test:quick
npm run metrics
npm run econ
npm test
```

---

## 2. Umgesetzte Optimierungen (bitgenau)

### `js/game/city/cells.js`
1. **`stampDisc` (P3a):** Zeilen-Closure `const inside = (q) => ...` aus der Rasterzeilen-Schleife entfernt, Rasterkonstanten (`x0`, `y0`, `cols`, `rLo`, `rHi`, `dy2`) vorgezogen. Exakt dieselben Gleitkomma-Ausdrücke wie vorher → 0 Closures, bitgleich.
2. **`enemyNear` (P3b):**
   - **O(1)-Schnellpfad im selben Tick:** `h.slot === slot && h.c === c && h.R === R && h.nb === buildings.length && sameFoeVer(h.foeVer, cities, team)` liefert sofort `h.near` (keine String-/Array-Allokationen, kein Scan über hunderte Militärgebäude bei den ~265 000–285 000 Aufrufen pro 10 min).
   - **Per-Stadt-Scheibenmaske (`CITY_DISC_CACHE`, zwischen Teams geteilt):** Pro Stadt `o` wird eine Scheibenmaske aller nicht-flachen Zellen vorgehalten. Bei unveränderter `o.ver` O(1)-Treffer; bei geänderter `o.ver` erkennt ein linearer Abgleich über `o.list` (ohne Allokationen):
     - unveränderte Gebäudemenge (Straße, Wachstum, Flucht, Ruine, Grundstücks-/Mega-Verschmelzung) → **0 `stampDisc`-Aufrufe**, `rev` bleibt gleich;
     - reiner Zuwachs neuer Gebäude → **monoton**, nur die neu hinzugekommenen Scheiben werden nachgestempelt;
     - Rückbau/Abriss oder unsortierte Liste → vollständiger Neuaufbau nur dieser einen Stadt.
   - **Konservativer Militärgebäude-Abgleich (`sameFoeBlds`):** Bei Tick-Wechsel oder Strukturänderung werden alle lebenden gegnerischen Gebäude in `game.buildings` exakt über `(b, b.x, b.y)` abgeglichen (erkennt Tod, Abriss, Ersetzung bei gleicher Array-Länge, Verschiebung und Teamwechsel) und in `h.bldMask` gecacht.
   - **Tick-Aktualisierung ohne Allokation:** `h.near.set(h.staticNear)` (30 KB `memcpy`), danach nur noch sichtbare lebende gegnerische Bodeneinheiten direkt per `stampDisc` (ohne `stamp`-Closure) einstempeln. Ungültigmachung prüft zudem `CITY.build.enemyR` und die komplette Rastergeometrie (`c, cols, rows, x0, y0, cell`).
3. **`roadsAround`, `accessCells`, `hasRoad`, `taxiAccess` (P7):** Direkt-Index-Prüfung der 4 Nachbarn (`j-1`, `j+1`, `j-cols`, `j+cols`) in exakt derselben Reihenfolge (links, rechts, oben, unten) ohne `[[q-1,r],...]`-Arrays und ohne `nbrsOf`.
4. **`roadLinked` & `roadLinkWhy` / `buildWhy` (P7):**
   - `roadLinked`: numerischer Cache-Schlüssel `{ ver, depot, mId, mCx, mCy }` statt zweier Template-Strings je Aufruf; direkte 4er-Nachbarn statt `nbrsOf`; geteiltes `BFS_SCRATCH`. Bei Cache-Miss bleibt ein frisches `Uint8Array`, damit Aufrufer gehaltene Masken über `c.ver++` nicht überschrieben bekommen.
   - `buildWhy`: ruft für Einzelzellen die allokationsfreie `roadLinkWhyCell` statt `roadLinkWhy(game, c, [i], kind)` auf (spart `[i]`-Array, `Set`, `.some()`-Closure und `nbrsOf` je Aufruf).
   - `airLinkWhy`, `stationLinked`, `taxiLinked`, `claimWhy`, `runwayGroups`: direkte Nachbar-/Schleifenprüfung ohne `nbrsOf`/`.some()`.
5. **`cellFree`, `eachTile`, `townHallCells`:** Ohne `cellRect`-Objekt und ohne Callback-Closure; `cellFree` bricht beim ersten Hindernis früh ab.
6. **`nbrsOf`:** Direkt-Literal `[i - 1, i + 1, i - cols, i + cols]` im Innenfeld (vermeidet Array-Wachstum bei `.push()`). Bewusst **kein** geteilter Scratch-Puffer, da externe Aufrufer (u. a. `js/ai/city/roads.js:245` → `touchesRoad`) `nbrsOf` verschachtelt aufrufen.

### `js/game/city/roadnet.js`
- **`atEnd` in `connectPath` (P7):** Direkte 4er-Nachbarprüfung auf `reach` statt `nbrsOf(c, i).some((j) => reach[j])` → **0 Allokationen**.
- **`connectPath`, `connectEdge`, `mainZone`, `roadReach`:** Alle internen `nbrsOf`-Schleifen und `.some()`-Closures durch direkte 4er-Nachbarprüfungen in exakter `nbrsOf`-Reihenfolge (links, rechts, oben, unten) ersetzt; `BFS_SCRATCH` wiederverwendet.

---

## 3. Vorher / Nachher nach Seed und Modus (Minute 20–30)

### 3.1 `natur` (`buildRules: true`, Startmenü-Modus) — `aiCity` direkt (`--level full`)

| Seed | Kennzahl | Vorher (`6958fd8`) | Nachher (`464316b`) | Veränderung |
| ---: | --- | ---: | ---: | ---: |
| **3** (`n=359`) | Mittel / p95 / p99 / Max | 21,07 / 41,37 / 56,01 / 67,43 ms | **13,78 / 32,26 / 43,28 / 60,08 ms** | **−34,6 %** / −22,0 % / −22,7 % / −10,9 % |
| **3** (`n=359`) | Anteil `> 16,7 ms` | 225 / 359 (**62,7 %**) | **99 / 359 (27,6 %)** | **−35,1 Pp (−56,0 %)** |
| **7** (`n=300`) | Mittel / p95 / p99 / Max | 22,66 / 42,04 / 53,25 / 79,34 ms | **16,74 / 35,17 / 46,64 / 62,00 ms** | **−26,1 %** / −16,3 % / −12,4 % / −21,9 % |
| **7** (`n=300`) | Anteil `> 16,7 ms` | 214 / 300 (**71,3 %**) | **136 / 300 (45,3 %)** | **−26,0 Pp (−36,4 %)** |
| **11** (`n=300`) | Mittel / p95 / p99 / Max | 23,51 / 45,02 / 56,90 / 117,59 ms | **16,89 / 34,47 / 47,84 / 60,16 ms** | **−28,2 %** / −23,4 % / −15,9 % / **−48,8 %** |
| **11** (`n=300`) | Anteil `> 16,7 ms` | 220 / 300 (**73,3 %**) | **119 / 300 (39,7 %)** | **−33,7 Pp (−45,9 %)** |

### 3.2 Uninstrumentierte äußere `ai.update`-Zeiten mit `aiCity` (`--level raw` / `--inspector`) & Heap-Churn

| Seed & Modus | Stufe | `aiCity` äußerlich Mittel / p95 / p99 / Max (Vorher → Nachher) | `> 16,7 ms` äußerlich | V8-CPU `aiCity` | Heap-Churn `aiCity` (Vorher → Nachher) |
| --- | --- | --- | ---: | ---: | ---: |
| **7 `natur`** (`n=300`) | `raw + insp` | 25,48 / 43,90 / 56,44 / 65,65 → **19,39 / 35,71 / 55,46 / 58,87 ms** | 236 → **166** (78,7 → 55,3 %) | 5 407,1 → **3 687,0 ms (−31,8 %)** | 1 040,08 → **285,32 MiB (−72,6 %)** |
| **7 `stress`** (`n=300`) | `raw` (rein) | 12,20 / 29,60 / 32,50 / 67,86 → **11,77 / 29,16 / 36,87 / 63,33 ms** | 94 → **93** (31,3 → 31,0 %) | – | – |
| **7 `stress`** (`n=300`) | `raw + insp` | 15,98 / 37,91 / 44,81 / 86,27 → **15,24 / 36,48 / 41,68 / 85,06 ms** | 108 → 110 (36,0 → 36,7 %) | 2 524,3 → **2 338,9 ms (−7,3 %)** | 250,47 → **157,33 MiB (−37,2 %)** |
| **3 `stress`** (`n=375`) | `raw + insp` | 22,36 / 47,68 / 61,13 / 75,08 → **17,50 / 33,75 / 40,25 / 50,57 ms** | 180 → **172** (48,0 → 45,9 %) | 5 508,4 → **4 002,1 ms (−27,3 %)** | 2 093,13 → **217,24 MiB (−89,6 %)** |
| **11 `stress`** (`n=300`) | `raw + insp` | 14,60 / 36,83 / 54,38 / 91,86 → **14,68 / 34,97 / 59,46 / 174,14 ms\*** | 95 → 105 (31,7 → 35,0 %) | 2 297,7 → 2 328,9 ms (+1,4 %) | 234,35 → **125,76 MiB (−46,3 %)** |

*\*Seed 11 `stress` Max 174,14 ms: einzelner Host-/GC-Ausreißer auf dem bekannten `parkSite`-Spitzenschritt (Paket C); p95 sank von 36,83 → 34,97 ms, `> 25 ms` von 69 → 64.*

### 3.3 Zielfunktionen im Detail (Aufrufe, inklusive Zeit, Heap-Churn)

| Funktion | Seed 3 `natur` (Vorher → Nachher) | Seed 7 `natur` (Vorher → Nachher) | Seed 11 `natur` (Vorher → Nachher) | Heap-Churn Vorher → Nachher (`s7 natur` / `s3 stress`) |
| --- | --- | --- | --- | --- |
| **`stampDisc`** | 533 300 → **5 975** \| 2 039,9 → **12,8 ms (−99,4 %)** | 399 830 → **8 405** \| 1 509,6 → **14,5 ms (−99,0 %)** | 413 387 → **6 732** \| 1 562,2 → **13,7 ms (−99,1 %)** | 571,17 MiB → **< 0,1 MiB** / – |
| **`enemyNear`** | 2 367,9 → **199,9 ms (−91,6 %)** | 1 777,3 → **184,5 ms (−89,6 %)** | 1 853,2 → **190,1 ms (−89,7 %)** | 587,62 → **5,18 MiB (−99,1 %)** / – |
| **`buildWhy`** | 2 801,8 → **472,4 ms (−83,1 %)** | 2 200,5 → **485,4 ms (−77,9 %)** | 2 297,8 → **475,4 ms (−79,3 %)** | 357,44 → **< 1 MiB** / – |
| **`buildAllowed`** | 2 919,3 → **618,1 ms (−78,8 %)** | 2 301,7 → **600,9 ms (−73,9 %)** | 2 406,6 → **611,8 ms (−74,6 %)** | – |
| **`roadLinked`** | 166,2 → **85,0 ms (−48,9 %)** | 179,4 → **89,7 ms (−50,0 %)** | 183,1 → **83,9 ms (−54,2 %)** | 34,82 → **2,28 MiB (−93,5 %)** / 8,22 → **< 0,1 MiB** |
| **`roadLinkWhy`** | 156,6 → **4,1 ms** (Einzelzellen via `roadLinkWhyCell`) | 170,6 → **4,5 ms** | 161,0 → **7,1 ms** | 13,08 → **0 MiB** / – |
| **`roadsAround`** | 147,0 → **65,5 ms (−55,4 %)** | 139,1 → **63,9 ms (−54,1 %)** | 142,6 → **63,5 ms (−55,5 %)** | 96,39 → **0 MiB** / 49,55 → **0 MiB** |
| **`nbrsOf`** | 231 957 → **88 142** \| 67,4 → **22,0 ms (−67,4 %)** | 213 804 → **76 880** \| 61,4 → **15,7 ms (−74,4 %)** | 203 922 → **60 336** \| 63,9 → **16,4 ms (−74,3 %)** | 8,66 → **4,68 MiB** / 9,71 → **< 0,1 MiB** |
| **`atEnd` (`roadnet.js`)** | – | – | – | – / **1 193,00 → 0 MiB** (`connectPath` inkl. 1 812,39 → 28,87 MiB) |
| **`cellFree`** | 79,5 → 74,4 ms | 63,2 → 60,9 ms | 77,0 → 65,3 ms | 8,42 → **0 MiB** / **563,36 → 0 MiB** |

*(Hinweis: Im ersten Versuch `24b50b3` war `stampDisc` bereits um > 99 % gefallen, aber `sameFoeBlds` lief auf allen ~265 000–285 000 Same-Tick-Treffern über hunderte Mauer-/Gebäude-Objekte und erzeugte ~2,1–2,5 s Eigenzeit. Der O(1)-Schnellpfad in `464316b` behob dies vollständig.)*

---

## 4. `stateSum`-Prüftabelle (100 % bitgenau)

Alle 18 Prüfsummen (`min20` = Tick 24000, `min25` = Tick 30000, `min30` = Tick 36000) stimmen zwischen `Profil-Handover.md` §2, Vorher (`6958fd8`) und Nachher (`464316b`) **bitgenau** überein:

| Seed | Modus | Tick 24000 (`min20`) | Tick 30000 (`min25`) | Tick 36000 (`min30`) | Abgleich |
| ---: | --- | --- | --- | --- | --- |
| **3** | `natur` | `6ca642eff572` | `74e8b429e6b2` | `f25fc3d45176` | **identisch** (Handover = Vorher = Nachher) |
| **7** | `natur` | `d0f9e70d72d4` | `4639b1df16fb` | `db3c64cf463e` | **identisch** (Handover = Vorher = Nachher) |
| **11** | `natur` | `971016a07d72` | `58c73f956e0d` | `6ec459856620` | **identisch** (Handover = Vorher = Nachher) |
| **3** | `stress` | `c7738df271bc` | `a71a9f92554f` | `ec3a32fc2972` | **identisch** (Handover = Vorher = Nachher) |
| **7** | `stress` | `8a2ebfcbf7b0` | `0f11243f7c0f` | `0153a0d83de9` | **identisch** (Handover = Vorher = Nachher) |
| **11** | `stress` | `7546e49dcf54` | `daa27e84dcaf` | `a207dd3df7ac` | **identisch** (Handover = Vorher = Nachher) |

- **`npm run metrics` (Vorher vs. Nachher):** 100 % inhaltsgleich (`diff` zeigt ausschließlich die Laufzeit `43 s → 42 s`).
- **`npm run econ` (Vorher vs. Nachher):** 100 % inhaltsgleich (`diff` zeigt ausschließlich die Laufzeit `103 s → 101 s`).

---

## 5. Gleichheitstest (`test/zellpruefung-gleich.test.js`, Auflage `Schutz.md` §9)

Vor Beginn der Optimierung angelegt (`47565ab`) mit unveränderten, ungecachten Referenzfassungen von `stampDisc`, `enemyNear`, `roadsAround`, `accessCells`, `hasRoad`, `roadLinked`, `roadLinkWhy`, `buildWhy`, `buildAllowed`, `nbrsOf`, `cellFree`, `mainZone` und `connectPath` (inkl. altem `atEnd`):
- **Zufalls-/Randtest `stampDisc`:** 80 Zufalls-, Rand- und Grenzradien (0 bis `1,3 × enemyR`).
- **Live-Haken `placeCell` / `cmdCity` im selben Tick:** Prüft direkt nach echten KI-Stadtbefehlen während `aiCity` eigenes und gegnerisches Team bei unveränderter `game.time`.
- **Gezielte Cache-Invalidierungen:** Gegner baut Gebäude (`res`), Gegner baut Straße (`road`, flach), Gegner reißt Gebäude ab (`erase`), Militärgebäude-Tausch bei gleicher `game.buildings.length` über Tick-Wechsel, Gebäude-Verschiebung bei gleicher Referenz/Länge, Änderung von `CITY.build.enemyR`, Fortschreiten der mobilen Einheiten am nächsten Tick.
- **Vollständiger Zellvergleich über Eroberung mit 4 KIs (`buildRules: true`, Fluss, Forschung, `[langsam]`):** Seeds **3, 7, 11**, je ein früher (2 min) und ein später (8 min) Stand, alle 4 Teams, alle 29 929 Zellen, 10 Zellenarten inkl. aller Ablehnungsgründe (`buildWhy`), sowie `connectPath` (mit/ohne Bezahlung, Lager- und Importziel) und Prüfung direkt nach `cmdCity` im späten Stand.
- **Ergebnis:** 5/5 Tests grün, **0 Abweichungen**, keine Zeitgrenzen.

---

## 6. Teststatus und nicht ausgeführte Prüfungen

- `test/zellpruefung-gleich.test.js`: 5/5 grün
- `test/ki-ablauf.test.js` + `test/ki-ablauf-spur.test.js`: alle grün (Referenzspuren unverändert)
- `test/golden.test.js`, `test/save.test.js`, `test/replay.test.js`, `test/buildrules.test.js`, `test/cityperf.test.js`: alle grün (keine Referenzwerte geändert)
- `npm run test:quick`: 45/45 grün (inkl. `literals.test.js`, `docs.test.js`, `index.test.js`, `release.test.js`)
- `npm test` (wegen 10-Minuten-Befehlslimit auf dieser 4-Kern-VM wie vorgegeben aufgeteilt über alle 236 Testdateien):
  - `node tools/runtests.mjs --test-reporter=dot --test-skip-pattern="\[langsam\]" test/[a-m]*.test.js` (156 Dateien): **1 012 Tests, 0 Fehler, Exit 0**
  - `node tools/runtests.mjs --test-reporter=dot --test-skip-pattern="\[langsam\]" test/[n-z]*.test.js` (80 Dateien): **469 Tests, 0 Fehler, Exit 0**
  - `npm run test:langsam -- --test-reporter=dot` (`[langsam]`, `[KI-Partie]`, `[Referenz]` über alle 236 Dateien): **91 Tests, 0 Fehler, Exit 0**
  - Gesamt: **alle 236 Testdateien / 1 572 Durchläufe (ohne Doppelzählung der überlappenden `[KI-Partie]`/`[Referenz]`-Tests vollständig abgedeckt), 0 Fehler**.

**Nicht ausgeführte Prüfungen:**
- **Browser-Gegenmessung** (`tools/ki-profil.mjs browser` / `npm run smoke` / `tools/f6-simbench.mjs browser`): In dieser Container-Sitzung nicht ausgeführt, da die bitgenaue Identität vollständig in Node (inkl. aller `stateSum`, `ki-ablauf*`, `golden`, `save`, `replay`, `metrics`, `econ`) nachgewiesen ist und die 3D-/Browser-Schicht nicht geändert wurde.
