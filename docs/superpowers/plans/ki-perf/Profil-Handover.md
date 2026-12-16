# Handover: Arbeitspaket „Profil“ → Nachfolgende Optimierungspakete

**Stand:** Branch `perf/profil`, Referenzbasis `origin/main` (`3cc5756`, Frontline v6.0, unverändert)  
**Vollständiger Analysebericht:** [`docs/superpowers/plans/ki-perf/Profil.md`](./Profil.md)  
**Messwerkzeug (neu, eigenständig):** [`tools/ki-profil.mjs`](../../../../tools/ki-profil.mjs)  
**Takt-Abgleich:** `tools/f6-takt.mjs` aus `origin/perf/takt` (`b9b271c`) gegen `3cc5756`

---

## 1. Wichtigste Erkenntnis für die Umsetzung

Die späten `aiCity`-Spitzen (Minute 20–30) haben **keine Einzelursache**, sondern **fünf sauber getrennte, deterministisch lösbare Engpässe** – wobei sich `?stress=20` (`buildRules: false`) und reale Startmenü-Partien (`natur`, `buildRules: true`) im Kostenprofil deutlich unterscheiden:

1. **No-Op-`transport.build()` nach Stufe-0-Bauten (P1):** In `stress` sind **70–77 %** aller `transport.build()`-Neuaufbauten in `aiCity` vollständig wirkungslos (`transport.js:267` überspringt `c.level[i] === 0`), weil `rebuildList` bei jedem `cmdCity` blind `c.ver++` erhöht und `aiNeed` → `homeless` → `transportOf` danach bis **4× im selben `aiCity`-Takt** komplett neu aufbaut. Auch `cmdCityUpgrade` und Stufenaufstiege 1→2 / 2→3 (`economy.js:241`) ändern weder Straßen noch fertige Anker.
2. **`aiAirport` → `putDepot` auf Seed 3 (P2):** `js/ai/city/airbase.js:64–77, 94–102` prüft ohne Cooldown, ohne Anker-Deduplizierung und ohne gemeinsame `netDist`-BFS alle Startbahn-Nachbarquadrate jeden Takt per `connectCells`/`connectPath` (bis **43× `connectPath`**, **134× `gridBfs`**, **70,1 % der `aiCity`-CPU** und **1 025 MiB Heap-Churn** in 10 min!).
3. **`enemyNear` + `stampDisc` unter `buildRules: true` (P3):** In realen Startmenü-Partien (`natur`) verdoppelt sich `aiCity` auf **22,8–26,1 ms** Mittel (67–80 % > 16,7 ms). `enemyNear` (`cells.js:584`) stempelt jeden Tick sämtliche ~1 400–1 590 unbeweglichen Gebäude der Gegnerstädte neu (26–30 % CPU), und `stampDisc` (`cells.js:564`) allokiert mit `const inside = (q) => ...` pro Rasterzeile **560,4 MiB** Kurzzeit-Müll in 10 min.
4. **`laneGrid` in `transport.build` (P4):** `js/game/transport.js:237` ruft das volle `laneGrid` (`js/game/roads.js:76`, 4× 29 929-Zellen-Scan, 6 TypedArrays = 240 KB, 120 000 Callback-Aufrufe) auf, liest aber nur `L.lanes` und wirft die übrigen 5 Arrays weg → **~48 % der gesamten `transport.build`-Zeit** (~2,8 ms je Neuaufbau).
5. **`parkSite` + sequenzielle `rebuildList`-Kaskade (P5 & P6):** Ursache der **120,6-ms-Spitze aus „Bild“** (Seed 11 Schritt `24129`/`24130`: `parkSite` 53,8 ms CPU / 5,39 MiB Heap wegen `at([x, y])`-Closures in `park.js:110` + 22× `rebuildList`-Vollscan über 29 929 Zellen = 18,2 ms + 3× `transport.build` im selben Takt!).

**Klare Empfehlung gegen einen frühen Web Worker:** Erst **P1–P9 im Hauptthread** umsetzen. Sie sind überwiegend **100 % bitgenau**, sparen zusammen geschätzt **75–85 %** der `aiCity`-Spitzen und vermeiden Synchronisations- sowie Replay-Risiken.

---

## 2. Vorher-Baseline & Referenz-Prüfsummen (unverändertes `3cc5756`, Minute 20–30)

Alle bitgenauen Optimierungen (**P1, P3, P4, P5a, P6, P7, P8, P9**) müssen exakt diese Prüfsummen (`stateSum`) erhalten:

| Seed | Modus | `aiCity` / KI Referenzwerte (unverändert) | Voll-Rebuilds in `aiCity` | Prüfsummen (`tick 24000` / `tick 36000`) |
| ---: | --- | --- | ---: | --- |
| **7** | `stress` (Browser `b7-uninst` / Node `raw` / Takt) | Browser: Ø 9,59 · p95 23,0 · p99 31,3 · Max **66,4 ms** · Node `raw`: Ø 12,39 · Max **66,3 ms** · Takt T3 Max **71,0 ms** | 190 (374 außen) | `8a2ebfcbf7b0` / `0153a0d83de9` (Browser Min 30: `2adaa965de38`) |
| **3** | `stress` (Browser `b3-uninst` / Takt) | Browser: Ø 15,43 · p95 32,3 · p99 37,7 · Max **45,3 ms** (133× > 25 ms!) · Takt T2 Max **47,9 ms** (118× > 16,7 ms) | 114 (234 außen) | `c7738df271bc` / `ec3a32fc2972` (Browser Min 30: `b7e8b8ce5992`) |
| **11** | `stress` (Browser `b11-uninst` / Takt / `b11-spikes`) | Browser: Ø 8,27 · p95 22,2 · p99 29,0 · Max **58,2 ms** (Einzel-CDP `24129`: **121,4 ms**, 6,83 MiB) · Takt T3 Max **75,0 ms** | 172 (347 außen) | `7546e49dcf54` / `a207dd3df7ac` (Takt `24001` = Browser `min20`: `00d8583cbae0`) |
| **7** | `natur` (`buildRules=true`, Node `full` / `raw+insp`) | `aiCity` Ø **23,62 ms** · p95 42,4 · p99 53,8 · Max **76,5 ms** (229/300 > 16,7 ms) · Heap **1 025 MiB** | 349 (344 außen) | `d0f9e70d72d4` / `db3c64cf463e` |
| **3** | `natur` (`buildRules=true`, Node `full`) | `aiCity` Ø **22,77 ms** · p95 44,7 · p99 58,7 · Max **94,1 ms** (240/359 > 16,7 ms) | 328 (287 außen) | `6ca642eff572` / `f25fc3d45176` |
| **11** | `natur` (`buildRules=true`, Node `full`) | `aiCity` Ø **26,07 ms** · p95 46,7 · p99 68,2 · Max **71,7 ms** (239/300 > 16,7 ms) | 356 (309 außen) | `971016a07d72` / `6ec459856620` |

---

## 3. Paket-Zuschnitt, Dateigrenzen und Koordination mit parallelen Branches

Um Merge-Konflikte (insbesondere mit dem parallelen Branch `perf/transport-p21`) zu vermeiden, empfehlen sich klar getrennte Arbeitspakete:

1. **Paket A – Transport-Invalidierung & `laneGrid` (P1 + P4, Koordination mit `perf/transport-p21`!):**
   - **Dateien:** `js/game/transport.js` (L230–258, L349–365), `js/game/roads.js` (neue schlanke `roadLanes`-Funktion neben `laneGrid`), `js/game/city/state.js` (`rebuildList` / Versionstrennung), `js/game/city/commands.js` (L65, L154, L215), `js/game/city/economy.js` (L120, L140, L166, L241).
   - **Achtung:** Unbedingt zuerst prüfen, welche Teile P2.1 in `transport.js` bereits umgesetzt hat!
   - **Ziel:** `transport.build`-Aufrufe in `aiCity` von 190 → ≤ 45 (`stress`) bzw. 349 → ≤ 180 (`natur`); Dauer je Neuaufbau von ~5,8 ms → ≤ 2,8 ms.
   - **Prüfung:** Bitgenaue `stateSum`-Übereinstimmung auf Seeds 3, 7, 11 (`stress` & `natur`).

2. **Paket B – `cells.js` & `roadnet.js` (`enemyNear`/`stampDisc` + Allokations-Sanierung, P3 + P7):**
   - **Dateien:** `js/game/city/cells.js` (`roadsAround` L357, `roadLinked` L464, `stampDisc` L549–572, `enemyNear` L584–623, `nbrsOf` L692), `js/game/city/roadnet.js` (`atEnd` L87).
   - **Kein Konflikt mit `transport.js` oder `js/ai/city/**`!**
   - **Ziel:** `stampDisc` von ~1 560–2 115 ms / 560 MiB auf **< 80 ms / < 5 MiB** (`natur`); `roadsAround` von 35–95 MiB auf **< 5 MiB**; `atEnd` von 832 MiB auf **0 MiB**!
   - **Prüfung:** 100 % bitgenaue `stateSum` in `stress` und `natur`.

3. **Paket C – Stadt-KI-Hotspots (`putDepot`, `parkSite`, `outletsOf`, Doppelaufrufe, P2 + P5 + P8 + P9):**
   - **Dateien:** `js/ai/city/airbase.js` (`putDepot` L64–77, L94–102; Doppel-`connectPath` L329+331), `js/ai/city/park.js` (`parkSite` L46–142), `js/ai/city/roads.js` (`outletsOf` L61, `keepsOutlets` L75), `js/ai/city/warehouse.js` (Doppel-`connectPath` L65+71), `js/ai/city/build.js` (Doppel-`linkSpare` L44–45), `js/ai/city/grow.js` + `js/ai/city/need.js` (Takt-Cache für `totals`/`count`/`homeless`).
   - **Wichtig für Determinismus:** Zuerst alle **bitgenauen** Teile (Anker-Deduplizierung & `netDist`-Vorfilter in `putDepot`, Closure-Entfernung in `parkSite`, `outletsOf`-Caching, Doppel-`connectPath`/`linkSpare` entfernen) landen und per `stateSum` absichern. Erst danach (falls noch nötig) Verhaltensänderungen wie `putDepot`-Cooldown oder `growCells`-Skip nach `aiStation` getrennt bewerten (berühren `test/golden.test.js` / `test/ai-strategie.test.js`).

4. **Paket D – Inkrementelles `rebuildList` / Straßen-Batch (P6):**
   - **Dateien:** `js/game/city/state.js` (`rebuildList` L105), `js/game/city/commands.js`, `js/game/city/roadnet.js` (`connectCells` L67–71), `js/ai/city/station.js` (L87–89).
   - **Invarianten-Warnung:** `c.list` muss **streng aufsteigend nach Zellindex sortiert** bleiben (`aiConnect`, `parkSpot`, `totals`, `transport.build` hängen für deterministische Reihenfolge davon ab!).

---

## 4. Abnahme-Checkliste für jedes Optimierungspaket

Nach jeder Umsetzung (vor dem Merge):
1. `npm test` komplett grün (inkl. `[langsam]`, `test/golden.test.js`, `test/ai-strategie.test.js`, `test/replay.test.js`).
2. **Prüfsummen-Check** (für bitgenaue Pakete): `stateSum` bei `min20`, `min25`, `min30` identisch zu Abschnitt 2 (sowohl `stress` als auch `natur`!).
3. **Node-Abgleich (Takt + `ki-profil`):**
   ```sh
   node tools/ki-profil.mjs node --seed 7 --mode stress --level raw
   node tools/ki-profil.mjs node --seed 7 --mode natur --level full
   node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --stress-min 20 --json
   ```
4. **Browser-Gegenmessung:** `NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 7|3|11 --pass uninstrumented` (Ziel nach P1–P8: `aiCity` p95 < 10 ms, Max < 20–25 ms auf allen drei Seeds in `stress` und `natur`, keine 50-/100-ms-Spitzen mehr).
