# Arbeitspaket „Profil“ – Tiefenanalyse der `aiCity`-Spitzen (Minute 20–30)

## 1. Kurzfassung und Ausgangslage

### Referenzstand und Methodik

Alle Messungen dieses Berichts laufen auf dem unveränderten Referenzstand **`origin/main` (`3cc5756`, Frontline v6.0)** ohne Änderungen am produktiven Spielcode (`js/**`) und ohne Änderungen an bestehenden Messwerkzeugen (`tools/smoke.mjs`, `tools/f6-cityperf.mjs`, `tools/f6-simbench.mjs`, `tools/bench3d.mjs`). Das neu erstellte, eigenständige Messwerkzeug [`tools/ki-profil.mjs`](../../../../tools/ki-profil.mjs) nutzt für den Browser-Teil `openGame` aus `tools/smoke.mjs` (wie in Arbeitspaket „Bild“) zusammen mit dem Chrome DevTools Protocol (`Profiler` + `HeapProfiler.startSampling` inkl. kurzlebiger, durch Minor-/Major-GC abgeräumter Objekte) und für den Node-Teil einen reinen In-Memory-Loader (`node:module` `registerHooks`) ohne jede Dateiänderung auf Platte. Für den abschließenden Node-Abgleich wurde das Werkzeug `tools/f6-takt.mjs` aus `origin/perf/takt` (`b9b271c`) unverändert gegen den Referenzstand `3cc5756` ausgeführt.

- **Testumgebung:** Linux x86_64, 4× Intel Xeon @ 2,30 GHz, Node `v22.23.5` (V8 `12.4.254.21-node.57`), Headless Chromium über Playwright mit Software-WebGL (`ANGLE / SwiftShader`).
- **Untersuchtes Fenster:** Spielminute **20 bis 30** (12 000 Simulationsticks bei 20 Hz, `steps 24001–36000`) auf **Seed 7** (Referenz) sowie **Seed 3** und **Seed 11** (Kontrolle), 4 KIs (`normal`), Eroberung, Fluss, Forschung.
- **Wichtige Konfigurations-Entdeckung (`stress` vs. `natur`):** `startStress()` in `js/main.js:816` (`?stress=20&perf=1`) erzeugt `new Game({ conquest: true, players: 4, seed, research: true, river: true, debug: DEBUG })` **ohne `buildRules: true`** (Standardwert `false`). Normale Partien aus dem Startmenü (`js/main.js:796`, `BALANCE.menuDefaults`) sowie `tools/f6-cityperf.mjs` (`natur`) laufen dagegen **mit `buildRules: true`**. Da `buildWhy` (`js/game/city/cells.js:667`) bei `buildRules: false` sofort `null` liefert und `linkNeeded` (`js/ai/city/roads.js:43`) `false` ergibt, sind `enemyNear`, `stampDisc`, `roadLinked` und `extendNet` im reinen `?stress=20`-Szenario inaktiv – in realen Startmenü-Partien hingegen gehören sie zu den größten Kostentreibern. Beide Modi wurden daher vollständig auf allen drei Seeds profiliert.

### Die fünf dominanten Ursachen auf einen Blick

1. **Redundante `transport.build()`-Vollneuaufbauten durch Stufe-0-Gebäude (`stress` & `natur`, alle Seeds):** Bis zu **4× innerhalb eines einzigen `aiCity`-Schritts** löst `aiNeed` → `homeless` → `transportOf` einen vollständigen Transport-Neuaufbau (~5,6–6,2 ms, davon ~48 % allein `laneGrid`) aus, weil `cmdCity` → `rebuildList` bei jeder einzelnen platzierten Zelle `c.ver++` hochzählt – obwohl `transport.js:267` alle unfertigen Gebäude (`c.level[i] === 0`) vollständig ignoriert. In `stress` sind **77–81 %** aller `transport.build()`-Aufrufe in `aiCity` reine No-Op-Neuaufbauten (100 % identisches Ergebnis).
2. **`aiStation` → `parkSite` + sequenzielle `rebuildList`-Kaskade (Auslöser der > 100-ms-Spitze auf Seed 11 und > 70-ms-Spitzen auf Seed 7):** Die konkrete **120,6-ms-Spitze aus „Bild“** (Seed 11, Schritt `24129`/`24130`, 1 206,5 s, Team 3) misst im Einzel-CDP-Profil in Chromium **121,4 ms** (94,8 ms reine V8-CPU, **6,83 MiB Allokation** in einem Schritt). Ursache: `parkSite` (53,8 ms CPU, 5,39 MiB Heap durch zwei Vollraster-BFS und `at([x, y])`-Closures in der 4-Drehungen-Schleife) + 19 sequenzielle 1-Zellen-`cmdCity`-Befehle (= 19× `rebuildList`-Vollscan über 29 929 Zellen) + unmittelbar anschließendes `aiHallTrainer`/`growCells` im selben Tick mit 3× `transport.build()`.
3. **`aiAirport` → `putDepot`-Pathologie ohne Cooldown und ohne Deduplizierung (Seed 3 `stress`, 70,1 % der `aiCity`-CPU, 1,02 GiB Heap-Churn):** Auf Seed 3 prüft Team 2 in **jedem einzelnen `aiCity`-Schritt** alle Nachbar-2×2-Quadrate seiner 20 Startbahnzellen für `ktank`/`mdepot` ohne Cooldown, ohne Anker-Deduplizierung und ohne gemeinsame `netDist`-BFS: bis zu **43× `connectCells`/`connectPath`**, **134× `gridBfs`**, **50 477× `buildAllowed`** und **45 062× `nbrsOf`** in einem einzigen Schritt. Allein `atEnd` (`js/game/city/roadnet.js:87`) erzeugt über `nbrsOf`-Arrays **831,6 MiB** Kurzzeit-Müll in 10 Spielminuten.
4. **`enemyNear` → `stampDisc` + `extendNet` unter realen Startmenü-Regeln (`natur`, `buildRules: true`, alle Seeds):** Unter `buildRules: true` **verdoppelt sich die mittlere `aiCity`-Laufzeit** (22,8–26,1 ms; 67–80 % aller Schritte > 16,7 ms). `enemyNear` stempelt auf jedem `aiCity`-Tick sämtliche ~1 400–1 590 statischen Gebäude der drei Gegnerstädte komplett neu (`stampDisc`: 21–26 % der gesamten `aiCity`-Eigenzeit, **399 830–533 300 Aufrufe** in 10 min) und allokiert über die innere Zeilen-Closure `const inside = (q) => ...` (`cells.js:564`) **560,4 MiB** Kurzzeit-Müll in 10 min (Gesamt-Heap-Churn in `natur`: **1 025 MiB**).
5. **Vollraster-Scans in `rebuildList`, `outletsOf` und `laneGrid` sowie Array-Allokationen in `roadsAround`/`nbrsOf` (alle Modi, alle Seeds):** Das Stadtraster hat auf allen Seeds `173 × 173 = 29 929` Zellen. `rebuildList` scannt bei jedem einzelnen `cmdCity` alle 29 929 Zellen (bis 22–33× je Schritt = bis 26,3 ms Eigenzeit); `outletsOf` scannt bei jedem Nicht-Straßen-Kandidaten erneut alle 29 929 Zellen (bis 7–10× je Schritt = bis 19,6 ms in `stress` / 35,4 ms in `natur`); `laneGrid` allokiert 6 TypedArrays (240 KB), wirft 5 davon weg und ruft die Callback-Closure `transport.js:237` ~120 000× je Neuaufbau auf; `roadsAround` (`cells.js:361`) allokiert 5 JS-Arrays pro Zelle (**34,7–95,2 MiB** Eigen-Allokation).

---

## 2. Zerlegung von `aiCity` und Kosten je Funktion

### 2.1 Aufrufstruktur von `aiCity` (`js/ai/city/build.js:17`)

Ein `aiCity`-Denkschritt läuft je KI alle `CITY.ai.interval[difficulty] / prio('city')` Spielsekunden (im Normalmodus ca. alle 4–8 s, 300–375 Aufrufe je 10 Spielminuten über alle 4 KIs) in fester Reihenfolge:

```text
aiCity (ai/city/build.js:17)
├─ importWatch (station.js:29)                — Rohwaren-Engpasszähler (leichtgewichtig)
├─ aiMarket (market.js:8)                     — Markthandel (leichtgewichtig)
├─ aiEdge (roads.js:20)                       — importReach (gridBfs) + transportInfo-Scan + ggf. connectEdge
├─ aiDepot (warehouse.js:133)                 — nur bei zerstörtem Hauptlager
├─ [nur buildRules] extendNet (roads.js:147)  — linkSpare (roadLinked + buildAllowed/enemyNear) + outletsOf (29 929 Zellen) + ggf. connectNear → connectRoad + cmdCity(road)
├─ [nur buildRules] linkSpare (roads.js:47)   — FOB-Fallback-Prüfung (2. Aufruf im selben Takt!)
├─ aiFactoryUpgrade (factory.js:8)            — ggf. cmdCityUpgrade → c.ver++
├─ aiAirport (airbase.js:40)                  — putDepot → bis 43× connectCells/connectPath/gridBfs (Seed 3!)
├─ aiHeliDepots (airbase.js:217)              — mainRoadReach + Kandidatensuche + keepsOutlets/keepsPassage + connectPath/connectCells
├─ aiStation (station.js:53)                  — mainRoadReach + parkSlots/stationBusy + parkSite (2× gridBfs + 4-Drehungen-Vollscan) + ~19× cmdCity → rebuildList
├─ aiWarehouse (warehouse.js:19)              — FOB-Außenlager + doppeltes connectPath + connectCells
├─ aiHallTrainer (warehouse.js:89)            — transportOf (triggert Voll-Neuaufbau nach extendNet/aiStation!)
├─ aiConnect (roads.js:252)                   — Loop über c.list: transportInfo/transportOf (bis 642×/Schritt) + ggf. connectRoad
├─ aiLanes (roads.js:302)                     — transportOf + Uint8Array(29 929) + ggf. cmdCity(road) → c.ver++ vor growCells!
└─ growCells (grow.js:216)
   ├─ growContext (grow.js:25)                — mainRoadReach + mainZone + aiCandidates + nearCells (gridBfs)
   ├─ Schleife über ctx.cands → placeCell (grow.js:129) [bis 332× je Schritt]
   │  ├─ linkPath → linkPaths (roads.js:227)  — Vollraster-BFS ab reach-Nachbarn (nach jedem Straßenbau verworfen!)
   │  ├─ chooseKind (grow.js:106)
   │  │  ├─ aiNeed (need.js:23)               — totals(c) + c.list-Scan + homeless → transportOf → build()!
   │  │  └─ workSpot (grow.js:70)             — parkSpot + fitBig/bigFits über cands
   │  ├─ keepsOutlets → outletsOf (roads.js:61) — Vollscan 29 929 Zellen + roadLinked + roadFree
   │  ├─ keepsPassage (roads.js:109)          — 1–4× gridBfs + walkCell
   │  ├─ game.issue → cmdCity / placeBig      — rebuildList (Vollscan 29 929 Zellen) + c.ver++!
   │  └─ netChanged (grow.js:97)              — mainRoadReach (gridBfs) + ctx.links = null
   └─ findClearableNear (grow.js:183)         — nur nach excavFails Fehlschritten
```

### 2.2 Browser-V8-Profile (Chromium CDP: CPU & GC-inklusive Heap-Allokationen, Minute 20–30)

Die folgenden Werte stammen direkt aus unverändertem Spielcode in Headless Chromium (`?stress=20&perf=1`, `b7-prof.json`, `b3-prof.json`, `b11-prof.json`) mit 100 µs CPU-Sampling und 16 KB Heap-Sampling (inkl. Minor- und Major-GC-Objekte). Zum Vergleich für `buildRules: true` steht rechts daneben der identische V8-CPU+Heap-Sampler aus Node (`n7-natur-raw-insp.json`).

| Funktion (`Datei:Zeile`) | Seed 7 `stress` CPU inkl. / selbst | Seed 7 `stress` Heap inkl. / selbst | Seed 3 `stress` CPU inkl. / selbst | Seed 3 `stress` Heap inkl. / selbst | Seed 11 `stress` CPU inkl. / selbst | Seed 11 `stress` Heap inkl. / selbst | Seed 7 `natur` (`buildRules=true`) CPU inkl. / Heap inkl. |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`aiCity`** (`ai/city/build.js:17`) | **2 059,3** / 13,4 ms | **156,1** / 0,1 MiB | **5 890,5** / 17,8 ms | **1 024,5** / 0,0 MiB | **1 789,5** / 15,4 ms | **126,4** / 0,0 MiB | **5 842,5 ms** / **1 025,1 MiB** |
| **`growCells`** (`ai/city/grow.js:216`) | 1 601,1 / 4,2 ms (77,8 %) | 117,8 / 0,1 MiB | 1 193,3 / 4,3 ms (20,3 %) | 97,4 / 0,7 MiB | 1 317,0 / 4,7 ms (73,6 %) | 95,0 / 0,1 MiB | 2 252,1 ms (38,5 %) / 260,9 MiB |
| **`placeCell`** (`ai/city/grow.js:129`) | 1 426,5 / 6,8 ms (69,3 %) | 104,7 / 0,1 MiB | 951,5 / 8,6 ms (16,2 %) | 73,9 / 0,0 MiB | 1 125,6 / 5,7 ms (62,9 %) | 80,8 / 0,0 MiB | 1 650,1 ms (28,2 %) / 148,5 MiB |
| **`chooseKind`** (`ai/city/grow.js:106`) | 952,1 / 3,6 ms (46,2 %) | 68,6 / 0,0 MiB | 667,0 / 3,9 ms (11,3 %) | 47,3 / 0,0 MiB | 789,1 / 4,1 ms (44,1 %) | 56,1 / 0,0 MiB | ~980 ms / 96,4 MiB |
| **`aiNeed`** (`ai/city/need.js:23`) | 935,1 / 33,7 ms (45,4 %) | 66,2 / 8,1 MiB | 654,0 / 27,4 ms (11,1 %) | 45,5 / 5,2 MiB | 772,4 / 32,2 ms (43,2 %) | 54,5 / 5,9 MiB | ~940 ms / 91,6 MiB |
| **`homeless`** (`ai/city/need.js:99`) | 861,1 / 1,2 ms (41,8 %) | 55,1 / 0,6 MiB | 602,3 / 1,1 ms (10,2 %) | 38,9 / 0,5 MiB | 706,0 / 1,9 ms (39,5 %) | 46,8 / 0,5 MiB | ~820 ms / ~80 MiB |
| **`transportOf`** (`game/transport.js:349`) | 938,9 / 12,4 ms (45,6 %) | 58,5 / 0,0 MiB | 669,3 / 9,6 ms (11,4 %) | 41,8 / 0,0 MiB | 766,0 / 13,9 ms (42,8 %) | 49,0 / 0,0 MiB | 1 843,3 ms (31,5 %) / 161,3 MiB |
| **`transport.build`** (`game/transport.js:230`) | 925,7 / 214,9 ms (45,0 %) | 58,5 / 4,7 MiB | 658,7 / 192,9 ms (11,2 %) | 41,8 / 3,1 MiB | 751,7 / 177,4 ms (42,0 %) | 49,0 / 3,7 MiB | 1 682,2 ms (28,8 %) / 161,3 MiB |
| **`laneGrid`** (`game/roads.js:76` + CB `:237`) | 489,0 / 280,4 ms (23,7 %)* | (TypedArrays) | ~340 ms | (TypedArrays) | 384,8 / 203,4 ms (21,5 %)* | (TypedArrays) | ~820 ms / (TypedArrays) |
| **`aiAirport` / `putDepot`** (`airbase.js:40,64`) | < 25 ms | < 1 MiB | **4 128,0** / 37,6 ms (**70,1 %**) | **873,4** / 4,4 MiB | < 25 ms | < 1 MiB | < 50 ms / < 2 MiB |
| **`connectCells` / `connectPath`** (`roadnet.js`) | < 10 ms | < 1 MiB | **4 097,0** / 1 130,5 ms (**69,6 %**) | **878,6** / 6,5 MiB | < 10 ms | < 1 MiB | ~25 ms / ~2 MiB |
| **`gridBfs`** (`game/city/gridbfs.js:25`) | 298,3 / 214,2 ms (14,5 %) | ~8 MiB | **2 858,9** / 786,8 ms (**48,5 %**) | **849,6** / 0,5 MiB | 228,5 / 165,3 ms (12,8 %) | ~7 MiB | ~360 ms / ~15 MiB |
| **`atEnd` (`nbrsOf`)** (`roadnet.js:87` / `cells.js:692`) | 13,0 MiB (`nbrsOf`) | 13,0 MiB self | 895,7 / 187,2 ms (15,2 %) | **839,8 / 831,6 MiB** | ~10 MiB (`nbrsOf`) | ~10 MiB | ~25 MiB |
| **`extendNet` / `linkSpare`** (`roads.js:147,47`) | 0 ms (`buildRules=false`) | 0 MiB | 0 ms | 0 MiB | 0 ms | 0 MiB | **1 870,3 ms (32,0 %)** / **548,6 MiB** |
| **`buildAllowed` / `buildWhy`** (`cells.js:687,666`) | ~35 ms | < 2 MiB | ~1 095 ms (`ok` in `connectPath`) | ~20 MiB | ~25 ms | < 2 MiB | **1 861,7 ms (31,9 %)** / **353,0 MiB** |
| **`enemyNear` / `stampDisc`** (`cells.js:584,549`) | 0 ms (`buildRules=false`) | 0 MiB | 0 ms | 0 MiB | 0 ms | 0 MiB | **1 667,6 ms (28,5 %)** / **577,8 MiB** (`stampDisc`: **560,4 MiB** self!) |
| **`keepsOutlets` / `outletsOf`** (`roads.js:75,61`) | 151,3 / 94,4 ms (7,3 %) | 17,3 / 2,1 MiB | ~130 ms | ~14 MiB | 114,4 / 69,9 ms (6,4 %) | ~13 MiB | ~1 100 ms (`outletsOf`) / **220,7 MiB** |
| **`linkPaths`** (`roads.js:227`) | 133,3 / 29,7 ms (6,5 %) | 7,7 / 0,2 MiB | ~80 ms | ~5 MiB | ~85 ms | ~5 MiB | 0 ms (in `natur` ersetzt durch `extendNet`) |
| **`aiConnect` / `transportInfo`** (`roads.js:252`) | 111,5 / 17,3 ms (5,4 %) | 10,8 / 4,7 MiB | ~210 ms | ~15 MiB | 108,4 / 14,4 ms (6,1 %) | ~9 MiB | ~550 ms / ~22 MiB |
| **`rebuildList`** (`game/city/state.js:105`) | 84,8 / 84,8 ms (4,1 %) | ~5 MiB | ~55 ms | ~3 MiB | ~80 ms | ~5 MiB | ~110 ms / ~6 MiB |
| **`roadsAround`** (`game/city/cells.js:357`) | ~65 ms | **36,8 / 34,7 MiB** | ~50 ms | ~25 MiB | ~55 ms | **31,1 / 29,0 MiB** | ~120 ms / **105,4 / 95,2 MiB** |
| **`keepsPassage`** (`roads.js:109`) | 70,9 / 14,4 ms (3,4 %) | ~4 MiB | ~50 ms | ~3 MiB | ~55 ms | ~3 MiB | ~130 ms / ~8 MiB |

*\*Anmerkung zu `laneGrid`: Die anonyme Callback-Funktion `(i) => c.kind[i] === KIND_ID.road || !!c.mapRoads?.[i]` in `js/game/transport.js:237` trägt zusätzlich 217,7 ms (Seed 7) bzw. 190,9 ms (Seed 11) reine Eigenzeit bei und ist in der inklusiven Zeit von `laneGrid` enthalten.*

### 2.3 Exakte Funktions-Metriken im Node-Aufrufbaum: `?stress=20` (`buildRules: false`)

Die folgenden Tabellen liefern die exakten Aufrufzahlen, Eigen- und Inklusivzeiten, Perzentile (Durchschnitt, p95, p99, Max je Aufruf und Max je `aiCity`-Schritt), Mehrfachaufrufe im selben Schritt sowie den Anteil an langsamen Denkschritten (`> 25 ms` und `> 50 ms`) aus `tools/ki-profil.mjs node --level full` für Minute 20–30.

#### Referenz-Seed 7 (`n7-stress-full.json`, `n = 300` `aiCity`-Schritte, Summe 3 387,0 ms, > 25 ms: 53, > 50 ms: 2)

| Funktion | Aufrufe | Eigenzeit (ms / %) | Inkl. Zeit (ms / %) | Ø / p95 / p99 / Max je Aufruf (ms) | Max / Schritt | Anteil > 25 / > 50 ms | Mehrfach-Schritte (Max/Schritt) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `aiCity` | 300 | 25,1 (0,7 %) | 3 387,0 (100,0 %) | 11,29 / 32,94 / 42,00 / 85,17 | 85,17 ms | 100 / 100 % | 0/300 (1) |
| `growCells` | 300 | 8,6 (0,3 %) | 2 715,9 (80,2 %) | 9,05 / 30,22 / 37,36 / 78,86 | 78,86 ms | 88,9 / 58,7 % | 0/300 (1) |
| `placeCell` | 5 778 | 23,6 (0,7 %) | 2 455,6 (72,5 %) | 0,43 / 2,16 / 7,87 / 19,20 | 75,82 ms | 85,3 / 56,4 % | 200/200 (112) |
| `transportOf` | 131 622 | 52,1 (1,5 %) | 1 146,5 (33,8 %) | 0,009 / 0,001 / 0,002 / 12,59 | 37,52 ms | 43,7 / 30,9 % | 300/300 (572) |
| `chooseKind` | 4 319 | 8,0 (0,2 %) | 1 146,3 (33,8 %) | 0,27 / 0,34 / 5,90 / 13,53 | 38,97 ms | 45,5 / 27,7 % | 200/200 (82) |
| `aiNeed` | 587 | 42,8 (1,3 %) | 1 109,6 (32,8 %) | 1,89 / 6,01 / 7,22 / 12,84 | 38,09 ms | 44,4 / 27,0 % | 109/200 (8) |
| `transport.build` | 190 | 343,6 (10,1 %) | 1 068,2 (31,5 %) | 5,62 / 6,73 / 11,68 / 12,39 | 35,83 ms | 42,6 / 29,7 % | 62/100 (4) |
| `homeless` | 544 | 2,0 (0,1 %) | 1 019,4 (30,1 %) | 1,87 / 5,88 / 6,97 / 12,60 | 36,23 ms | 41,9 / 25,4 % | 105/199 (7) |
| `gridBfs` | 3 237 | 269,0 (7,9 %) | 530,3 (15,7 %) | 0,16 / 0,81 / 1,49 / 4,83 | 11,28 ms | 16,0 / 13,1 % | 300/300 (35) |
| `laneGrid` | 190 | 515,3 (15,2 %) | 515,3 (15,2 %) | 2,71 / 2,96 / 4,30 / 5,92 | 13,15 ms | 20,4 / 7,8 % | 62/100 (4) |
| `cmdCity` | 616 | 12,2 (0,4 %) | 506,0 (14,9 %) | 0,82 / 1,02 / 1,74 / 3,36 | 17,94 ms | 14,1 / 12,9 % | 109/113 (22) |
| `rebuildList` | 572 | 486,2 (14,4 %) | 486,2 (14,4 %) | 0,85 / 0,96 / 1,67 / 3,21 | 17,35 ms | 13,4 / 12,4 % | 109/113 (22) |
| `keepsOutlets` | 494 | 9,4 (0,3 %) | 303,9 (9,0 %) | 0,62 / 1,30 / 2,62 / 4,85 | 19,60 ms | 10,6 / 14,0 % | 105/115 (7) |
| `outletsOf` | 494 | 123,2 (3,6 %) | 294,4 (8,7 %) | 0,60 / 1,14 / 2,27 / 4,81 | 19,35 ms | 10,3 / 13,8 % | 105/115 (7) |
| `linkPaths` | 142 | 44,5 (1,3 %) | 275,4 (8,1 %) | 1,94 / 3,18 / 4,97 / 6,37 | 6,37 ms | 7,4 / 5,7 % | 26/116 (2) |
| `roadFree` | 509 689 | 117,8 (3,5 %) | 262,3 (7,7 %) | 0,001 / – / – / 2,37 | 9,05 ms | 7,9 / 7,7 % | 204/218 (7 077) |
| `growContext` | 300 | 39,0 (1,2 %) | 245,8 (7,3 %) | 0,82 / 1,47 / 2,53 / 2,95 | 2,95 ms | 3,3 / 2,3 % | 0/300 (1) |
| `aiConnect` | 300 | 58,0 (1,7 %) | 231,2 (6,8 %) | 0,77 / 1,64 / 5,89 / 7,36 | 7,36 ms | 2,5 / 2,1 % | 0/300 (1) |
| `keepsPassage` | 494 | 30,8 (0,9 %) | 213,2 (6,3 %) | 0,43 / 0,82 / 1,62 / 2,21 | 6,55 ms | 7,7 / 4,8 % | 105/115 (7) |
| `transportInfo` | 126 886 | 79,6 (2,4 %) | 181,7 (5,4 %) | 0,001 / 0,002 / 0,004 / 5,97 | 6,89 ms | 2,0 / 2,4 % | 300/300 (555) |
| `buildAllowed` | 172 567 | 72,5 (2,1 %) | 149,4 (4,4 %) | 0,001 / – / – / 1,35 | 4,57 ms | 3,8 / 3,7 % | 300/300 (2 008) |
| `aiCandidates` | 300 | 49,3 (1,5 %) | 127,4 (3,8 %) | 0,43 / 0,88 / 2,10 / 2,56 | 2,56 ms | 1,9 / 1,7 % | 0/300 (1) |
| `accessCells` / `roadsAround` | 40 898 | 28,0 / 76,9 | 104,9 (3,1 %) | 0,003 / – / – / 2,07 | 3,36 ms | 3,9 / 3,2 % | 298/300 (802) |
| `aiEdge` / `importReach` | 264 | 16,3 / 13,1 | 82,8 (2,4 %) | 0,31 / 0,41 / 0,54 / 2,08 | 2,08 ms | 1,0 / 1,4 % | 0/264 (1) |
| `roadReach` / `mainRoadReach` | 953 / 689 | 19,1 / 3,5 | 81,9 (2,4 %) | 0,09 / 0,15 / 0,20 / 0,58 | 2,33 ms | 1,0 / 0,4 % | 298/300 (7) |
| `aiStation` / `parkSite` | 196 / 1 | 9,2 / 29,5 | 64,8 / 37,8 | 0,33 / 0,11 / 0,41 / **53,66** | **53,66 ms** | 3,2 / **31,7 %** | 0/196 (1) |
| `aiLanes` | 300 | 44,2 (1,3 %) | 62,5 (1,8 %) | 0,21 / 0,44 / 1,87 / 2,05 | 2,05 ms | 0,8 / 0,4 % | 0/300 (1) |
| `nearestField` | 760 | 18,8 (0,6 %) | 61,3 (1,8 %) | 0,08 / 0,13 / 0,18 / 0,33 | 1,34 ms | 2,4 / 1,2 % | 100/100 (16) |
| `roadLinked` | 494 | 22,3 (0,7 %) | 61,3 (1,8 %) | 0,12 / 0,27 / 0,45 / 1,17 | 1,81 ms | 2,2 / 1,5 % | 105/115 (7) |
| `totals` | 587 | 47,3 (1,4 %) | 47,3 (1,4 %) | 0,08 / 0,12 / 0,15 / 0,51 | 1,08 ms | 1,3 / 0,8 % | 109/200 (8) |
| `nearCells` | 300 | 26,8 (0,8 %) | 43,9 (1,3 %) | 0,15 / 0,20 / 0,26 / 0,34 | 0,34 ms | 0,4 / 0,2 % | 0/300 (1) |
| `workSpot` / `fitBig` | 115 / 525 | 1,9 / 4,4 | 22,6 (0,7 %) | 0,20 / 0,33 / 0,43 / 0,71 | 0,99 ms | 0,7 / 0,5 % | 25/85 (3) |
| `buildWhy` (`buildRules=false`) | 162 452 | 22,9 (0,7 %) | 22,9 (0,7 %) | 0,000 / – / – / 0,18 | 1,08 ms | 0,6 / 0,9 % | 201/201 (8 032) |
| `enemyNear` (`buildRules=false`) | 0 | 0 | 0 | – | 0 | 0 / 0 % | – |

#### Kontroll-Seeds 3 und 11 (`stress`, `n3-stress-full.json` & `n11-stress-full.json`) – wichtigste Unterschiede

| Funktion | Seed 3 (`n = 375`, `putDepot`-Last!) Aufrufe / Inkl. / Max je Schritt / Anteil > 50 ms | Seed 11 (`n = 300`, 121-ms-`parkSite`-Spitze!) Aufrufe / Inkl. / Max je Schritt / Anteil > 50 ms |
| --- | --- | --- |
| `aiCity` | 375× · 15 937 ms* · Max 166,31 ms* · 120× > 50 ms* | 300× · 3 128 ms · Max **150,82 ms** · 1× > 100 ms |
| **`aiAirport`** (`putDepot`) | **375× · 12 691 ms (79,6 %!) · Max 156,91 ms · 93,3 %** | 300× · 59,3 ms (1,9 %) · Max 0,72 ms · 0,1 % |
| **`connectCells` / `connectPath`** | **5 144× · 12 735 ms (79,9 %!) · Max 156,39 ms (43×/Schritt!) · 93,3 %** | 49× · 8,6 ms (0,3 %) · Max 1,98 ms (2×) · 0,1 % |
| **`gridBfs`** | **17 962× · 11 806 ms (74,1 %!) · Max 140,43 ms (134×/Schritt!) · 84,3 %** | 2 789× · 408,5 ms (13,1 %) · Max 28,00 ms (32×) · 18,6 % |
| **`buildAllowed` / `cellFree` / `nbrsOf`** | **6,08 Mio. / 5,37 Mio. / 5,45 Mio. Aufrufe** (bis 50 477×/Schritt!) | 118 k / 106 k / 168 k Aufrufe |
| `growCells` / `placeCell` | 375× / 35 196× · 2 144 ms (13,5 %) · Max 108,90 ms | 300× / 2 536× · 2 413 ms (77,1 %) · Max 41,11 ms |
| `transportOf` / `transport.build` | 148 790× / 114× · 793 / 705 ms · Max 64,75 ms (4×) | 130 962× / 172× · 1 091 / 1 016 ms (32,5 %) · Max 25,71 ms (4×) |
| `homeless` | 468× · 674 ms (4,2 %) · Max 64,46 ms (9×) | 418× · 965 ms (30,9 %) · Max 22,09 ms (6×) |
| `cmdCity` / `rebuildList` | 371× / 350× · 303 / 292 ms · Max 15,54 ms (19×) | 583× / 551× · 510 / 493 ms (15,7 %) · Max **18,73 ms (22×)** |
| **`aiStation` / `parkSite`** | 288× / 5× · 74 / 49 ms · Max 55,91 ms | 176× / 1× · 92 / 67 ms · Max **83,95 / 67,11 ms** (**55,7 %** an > 50 ms!) |
| `keepsOutlets` / `outletsOf` | 394× · 285 / 280 ms · Max 19,09 ms (10×) | 346× · 245 / 240 ms (7,8 %) · Max 12,62 ms (7×) |
| `aiConnect` | 375× · 648 ms (4,1 %) · Max 9,33 ms | 300× · 241 ms (7,7 %) · Max 7,61 ms |

*\*Hinweis zu Seed 3 `full`: Durch ~28 Mio. Mikro-Helfer-Wrapper-Aufrufe in `putDepot` ist die Absolutzeit in `full` um Faktor ~2,5–3× erhöht (unveränderte Browser-Referenz: 15,43 ms Mittel, 45,30 ms Max; unverändertes Takt-Node: 47,87 ms Max). Die Prozentanteile decken sich mit dem verzerrungsfreien Browser-CDP-Profil (`aiAirport` 70,1 %, `connectCells` 69,6 %).*

### 2.4 Exakte Funktions-Metriken unter Startmenü-Regeln: `natur` (`buildRules: true`, Seeds 7, 3, 11)

Unter den realen Startmenü-Einstellungen (`buildRules: true`) zeigt sich über alle drei Seeds hinweg ein hochkonsistentes, deutlich schwereres Lastprofil:

| Funktion | Seed 7 `natur` (`n = 300`, 7 087 ms) Aufrufe · Inkl. (%) · Selbst · Max/Schritt | Seed 3 `natur` (`n = 359`, 8 175 ms) Aufrufe · Inkl. (%) · Selbst · Max/Schritt | Seed 11 `natur` (`n = 300`, 7 820 ms) Aufrufe · Inkl. (%) · Selbst · Max/Schritt | Mehrfach (Max/Schritt, Seed 7) |
| --- | --- | --- | --- | ---: |
| **`aiCity`** | 300× · **7 087 ms** · Mittel 23,62 · Max 76,47 ms | 359× · **8 175 ms** · Mittel 22,77 · Max 94,08 ms | 300× · **7 820 ms** · Mittel 26,07 · Max 71,67 ms | 0/300 (1) |
| **`growCells`** | 300× · 2 813 ms (39,7 %) · 7,2 · 40,78 ms | 359× · 2 854 ms (34,9 %) · 9,6 · 61,00 ms | 300× · 3 006 ms (38,4 %) · 8,9 · 41,48 ms | 0/300 (1) |
| **`buildAllowed`** | 239 660× · **2 406 ms (34,0 %)** · 109 · 19,30 ms | 264 085× · **3 069 ms (37,5 %)** · 123 · 28,73 ms | 252 078× · **2 632 ms (33,7 %)** · 137 · 21,78 ms | 300/300 (1 963) |
| **`buildWhy`** | 284 394× · **2 301 ms (32,5 %)** · 258 · 20,98 ms | 299 349× · **2 932 ms (35,9 %)** · 276 · 24,93 ms | 296 462× · **2 495 ms (31,9 %)** · 300 · 20,01 ms | 300/300 (5 902) |
| **`extendNet`** | 272× · **2 217 ms (31,3 %)** · 50 · 35,72 ms | 319× · **2 922 ms (35,7 %)** · 68 · 30,54 ms | 286× · **2 582 ms (33,0 %)** · 57 · 21,23 ms | 0/272 (1) |
| **`placeCell`** | 1 188× · 2 091 ms (29,5 %) · 18 · 36,90 ms | 909× · 2 101 ms (25,7 %) · 20 · 57,17 ms | 942× · 2 328 ms (29,8 %) · 24 · 39,58 ms | 156/299 (21) |
| **`transportOf` / `build`** | 137 622× / **349×** · 2 035 / **1 943 ms (27,4 %)** · 24,94 ms | 190 429× / **328×** · 2 095 / **1 977 ms (24,2 %)** · 37,01 ms | 143 331× / **356×** · 2 187 / **2 073 ms (26,5 %)** · 30,48 ms | 88/234 (4) |
| **`enemyNear`** | 264 500× · **1 852 ms (26,1 %)** · 292 · 13,77 ms | 285 277× · **2 476 ms (30,3 %)** · 361 · 19,83 ms | 276 028× · **2 001 ms (25,6 %)** · 337 · 17,99 ms | 300/300 (5 204) |
| **`stampDisc`** | **399 830×** · **1 559 ms (22,0 % selbst!)** · 10,35 ms | **533 300×** · **2 115 ms (25,9 % selbst!)** · 15,96 ms | **413 387×** · **1 665 ms (21,3 % selbst!)** · 13,78 ms | 300/300 (**1 491**) |
| **`outletsOf`** | 766× · **1 191 ms (16,8 %)** · 207 · 16,74 ms | 848× · **1 502 ms (18,4 %)** · 230 · 35,39 ms | 830× · **1 302 ms (16,7 %)** · 230 · 19,72 ms | 172/234 (**10**) |
| **`linkSpare`** | 372× · **1 148 ms (16,2 %)** · 10 · 14,09 ms | 439× · **1 514 ms (18,5 %)** · 14 · 15,20 ms | 386× · **1 321 ms (16,9 %)** · 10 · 19,44 ms | 92/280 (**2**) |
| **`chooseKind` / `aiNeed` / `homeless`** | 711 / 770 / 741× · 1 082 / 1 032 / 899 ms · 22,61 ms | 762 / 773 / 761× · 983 / 931 / 777 ms · 25,48 ms | 769 / 804 / 706× · 1 134 / 1 073 / 916 ms · 23,46 ms | 153/298 (10) |
| **`laneGrid`** | 349× · 957 ms (13,5 % selbst) · 10,36 ms | 328× · 954 ms (11,7 % selbst) · 13,90 ms | 356× · 1 015 ms (13,0 % selbst) · 15,30 ms | 88/234 (4) |
| **`aiHallTrainer`** | 206× · 662 ms (9,3 %) · 14,69 ms | 245× · 725 ms (8,9 %) · 36,54 ms | 185× · 708 ms (9,1 %) · 12,62 ms | 0/206 (1) |
| **`aiConnect`** | 300× · 627 ms (8,8 %) · 10,69 ms | 359× · 814 ms (10,0 %) · 12,57 ms | 300× · 747 ms (9,6 %) · 13,35 ms | 0/300 (1) |
| **`cmdCity` / `rebuildList`** | 585 / 561× · 508 / 480 ms (6,8 %) · **27,38 ms (33×)** | 473 / 462× · 464 / 437 ms (5,3 %) · 6,61 ms (6×) | 563 / 542× · 520 / 485 ms (6,2 %) · 10,75 ms (6×) | 128/238 (**32**) |
| **`gridBfs`** | 3 997× · 459 ms (6,5 %) · 310 · 13,89 ms | 4 301× · 518 ms (6,3 %) · 367 · 13,68 ms | 4 056× · 537 ms (6,9 %) · 357 · 14,27 ms | 300/300 (36) |
| **`aiStation` / `parkSite`** | 206 / **16×** · 254 / 244 ms · Max 27,78 ms | 245 / **16×** · 273 / 264 ms · Max 25,67 ms | 185 / **16×** · 308 / 296 ms · Max 30,00 ms | 0/16 (1) |
| **`roadLinked`** | **53 876×** · 188 ms (2,7 %) · 90 · 2,26 ms | **37 683×** · 198 ms (2,4 %) · 89 · 4,58 ms | **39 536×** · 209 ms (2,7 %) · 94 · 3,74 ms | 300/300 (309) |
| **`keepsPassage`** | 579× · 202 ms (2,9 %) · 64 · 5,72 ms | 622× · 234 ms (2,9 %) · 91 · 10,38 ms | 637× · 264 ms (3,4 %) · 81 · 6,22 ms | 139/175 (10) |

### 2.5 Gezielte Einzelbewertung der geforderten Kernfunktionen

- **`growCells`:** Größter Einzelblock in `stress` (73–80 % der `aiCity`-Zeit auf Seeds 7 und 11) und weiterhin #1 in `natur` (35–40 %). Die Eigenzeit ist minimal (< 0,3 %); die Kosten entstehen in `placeCell` (68–73 % in `stress`, 26–30 % in `natur`) und `growContext` (7–8 %).
- **`transportOf` und Voll-Neuaufbauten (`transport.build`):** Extrem hohe Aufrufzahl (131 000–190 000× je 10 min, überwiegend aus `aiConnect` → `transportInfo`), Cache-Trefferquote 99,7–99,9 %, aber **jeder der 114–356 Cache-Misses kostet im Mittel 5,6–6,2 ms** (p95 6,7–8,1 ms, Max bis 35,5 ms). Allein `transport.build` macht 24–45 % der gesamten `aiCity`-Zeit aus.
- **`buildAllowed` und `buildWhy`:** In `?stress=20` (`buildRules: false`) liefert `buildWhy` sofort `null` (0,6–0,7 % der Zeit außer in Seed 3 `putDepot`, wo 6,08 Mio. Aufrufe auflaufen). In `natur` (`buildRules: true`) kosten `buildAllowed`/`buildWhy` **32–38 %** von `aiCity`, fast vollständig durch den nachgelagerten `enemyNear`-Erstaufbau (~80 % der `buildWhy`-Zeit) und `roadLinked`.
- **`enemyNear` (und `stampDisc`):** Nur bei `buildRules: true` aktiv – dort aber **25,6–30,3 % der gesamten `aiCity`-CPU** und **577,8 MiB (56,4 %) der gesamten `aiCity`-Allokationen**! Hauptfehler: (a) `ENEMY_CACHE` läuft jeden einzelnen Simulationstick (`slot = game.time`) ab und stempelt dann sämtliche ~1 400–1 590 statischen Gebäude der gegnerischen Städte erneut; (b) `stampDisc` (`cells.js:564`) legt pro Rasterzeile jeder Scheibe eine neue Closure `const inside = (q) => ...` an (~7,6 Mio. Closures = **560,4 MiB** Müll in 10 min!).
- **`placeCell`:** 68–73 % in `stress` (Seeds 7/11), 26–30 % in `natur`. Kombiniert `chooseKind`, `keepsOutlets` (`outletsOf`), `keepsPassage`, `linkPath` und `game.issue(cmdCity)` (`rebuildList`) in einer Kandidatenschleife bis zu 332× je Schritt.
- **`chooseKind`:** 34 % in `stress` (Seeds 7/11), 12–15 % in `natur`. `workSpot` + `fitBig` sind erstaunlich günstig (< 0,7 %); **> 95 % von `chooseKind` stecken in `aiNeed` → `homeless` → `transport.build()`**.
- **`aiConnect`:** 4–10 % von `aiCity` (0,8–2,5 ms Mittel, Max 13,4 ms). In `natur` triggert der erste `transportInfo`-Aufruf in `aiConnect` 74–87× einen vollen `transport.build()` nach vorherigem `extendNet`; außerdem erzeugt `transportInfo` (`transport.js:392`) bis zu 642 temporäre Rückgabeobjekte je Schritt.
- **`homeless`:** Eigenzeit < 0,1 %, aber inklusiv **30–42 % der gesamten `aiCity`-Zeit** in `stress` (10–13 % in `natur`), weil es nach jedem Stufe-0-Bau in `placeCell` über `transportOf` einen vollständigen, wirkungslosen `transport.build()` erzwingt.
- **Wegsuche & Erreichbarkeit (`gridBfs`, `mainRoadReach`, `roadReach`, `roadLinked`, `connectPath`, `linkPaths`, `outletsOf`, `keepsPassage`, `parkSite`, `nearCells`):**
  - `gridBfs` selbst ist sehr effizient (~0,12–0,16 ms je Normalaufruf), wird aber **2 789–4 301×** (normal) bzw. **17 962×** (Seed 3 `putDepot`) in 10 min aufgerufen; jeder Aufruf füllt `dist` und `prev` über 29 929 `Int32`-Werte (= 240 KB `memset`).
  - `linkPaths` (`roads.js:227`) kostet ~2 ms je Aufruf und wird in `growCells` bei jedem Straßenbau verworfen und neu gerechnet.
  - `outletsOf` (`roads.js:61`) scannt alle 29 929 Zellen (0,6–1,8 ms je Aufruf, bis 10× je Schritt).
  - `parkSite` (`park.js:46`) kostet **15–67 ms** je Einzelaufruf (2× Vollraster-BFS + 4-Drehungen-Schleife mit Closure-Allokation `at([x, y])`).

---

## 3. Tiefenanalyse einzelner KI-Schritte über 25, 50 und 100 ms

### 3.1 Schritte über 100 ms (Extremspitzen)

1. **Seed 11, Schritt `24129`/`24130` (`1 206,5 s`, Team 3) – exakte Reproduktion der 120,6-ms-Spitze aus „Bild“:**
   - **Messwerte:** Browser-Einzelprofil (`b11-spikes.json`, 50 µs CPU / 4 KB Heap): **121,40 ms** Wandzeit, **94,8 ms** reine V8-CPU, **6,83 MiB** Allokation in einem Schritt | Browser unverändert (`b11-uninst`, ohne 3D-Konkurrenz): 58,20 ms | Takt-Node unverändert (`takt-s11`): **75,03 ms** | Node `full`: **150,82 ms** | „Bild“ (unter 3D-Renderlast): **120,6 ms** (Frame 166,7 ms + 3-Tick-Nachholkaskade).
   - **Exakte Zerlegung in einem Schritt:**
     - `aiStation` → `parkSite`: **53,8 ms CPU / 5,39 MiB Heap** (Browser) bzw. **67,1 ms** (Node `full`) – 2× Vollraster-BFS (`link`, `rail`) + 4-Drehungen-Scan mit `at([x, y])`-Closures (3,94 MiB Self-Allokation in `parkSite`!).
     - 19 sequenzielle `game.issue`-Aufrufe in `aiStation` (17× `road` + 1× `rail` + 1× `station`) → **19× `rebuildList`** (~15,7 ms) + `c.ver` springt von `650` auf `669`.
     - `aiHallTrainer` läuft direkt danach → **Transport-Neuaufbau #1** (11,6 ms).
     - `aiLanes` allokiert `Uint8Array(29 929)` und prüft alle Straßen (11,0 ms).
     - `growCells` läuft **trotz des bereits gebauten kompletten Industrieparks im selben Tick** (da `aiStation` `n` nur um `1` von `perStep = 4` erhöht!) → baut `road`, `res`, `res` → **3× weitere `rebuildList`** (gesamt **22× `rebuildList` = 18,2 ms**) + **Transport-Neuaufbau #2** (7,4 ms) + **Transport-Neuaufbau #3** (6,0 ms, reiner Stufe-0-No-Op!) + gesamt **32× `gridBfs`**.
2. **Seed 3 `stress`, Schritte `24020`, `24100`, `28580`, `32260` (Team 2, 119–133× je 10 min):**
   - **Messwerte:** Browser unverändert: 35–45,3 ms (133 Schritte > 25 ms!) | Takt-Node: 47,87 ms (118 Ticks > 16,7 ms allein für Team 2) | Browser-CDP: bis 75,5 ms | „Bild“ (unter 3D-Last): bis **80,2 ms** (Schritt `24180`) | Node `full`: **166,31 ms** (verstärkt durch 28 Mio. Mikro-Wrapper).
   - **Exakte Zerlegung (Schritt `28580`, `c.ver` unverändert `+0`, `0` Transport-Neuaufbauten!):**
     - `aiAirport` → `putDepot` ruft **`connectCells` / `connectPath` 43×** in einem Schritt auf → **134× `gridBfs`**, **50 362× `buildAllowed`**, **50 709× `canZone`**, **44 500× `cellFree`**, **45 062× `nbrsOf`** – und scheitert am Ende ohne Cooldown, um denselben Block 4 Sekunden später identisch zu wiederholen!

### 3.2 Schritte zwischen 50 und 100 ms

| Szenario & Schritt | Zeit / Team | Dauer (unverändert / `full`) | Dominante Kostenkette in diesem Einzelschritt |
| --- | --- | ---: | --- |
| Seed 7 `stress`, Schritt `32770` | 1 638,4 s / T3 | 71,0 ms (Takt) / 84,3 ms | `aiStation` 53,7 ms (`parkSite` 37,8 ms) + **22× `rebuildList`** (17,3 ms) + **2× `transport.build`** (14,4 ms) + 27× `gridBfs` |
| Seed 7 `stress`, Schritt `24020` | 1 200,9 s / T2 | ~35 ms (Browser) / 85,2 ms | 4× Stufe-0-Bau (`res`, `mun`, `res`, `com`) → **3× No-Op-`transport.build`** (35,8 ms!) + **7× `outletsOf`** (19,6 ms) + 32× `gridBfs` |
| Seed 7 `natur`, Schritt `31270` | 1 563,4 s / T1 | ~65 ms / 76,5 ms | `extendNet` → `connectNear` → 3× `connectRoad` baut 30-Zellen-Straße einzeln → **32× `rebuildList` (26,3 ms!)** + **3× `transport.build`** |
| Seed 7 `natur`, Schritt `24920` | 1 245,9 s / T0 | ~60 ms / 71,7 ms | `aiStation` (`parkSite` 27,4 ms) + `buildWhy` 5 757× (21,0 ms) + 6× `outletsOf` (14,7 ms) + 2× `transport.build` |
| Seed 3 `natur`, Schritt `24020` | 1 200,9 s / T2 | ~80 ms / 94,1 ms | `aiHallTrainer` (`transport.build` 35,5 ms) + 5× `outletsOf` (35,4 ms) + `extendNet` (30,5 ms) + `enemyNear` |
| Seed 11 `natur`, Schritt `29250` | 1 462,4 s / T3 | ~60 ms / 71,7 ms | `growCells` 40,0 ms: **3× `transport.build`** (19,1 ms) über `homeless` + `extendNet` + `enemyNear`/`stampDisc` + 35× `gridBfs` |

### 3.3 Schritte zwischen 25 und 50 ms (chronisches Spätspiel-Muster)

In den 46–53 (`stress`, Seeds 7/11) bzw. 113–129 (`natur`) Schritten zwischen 25 und 50 ms wiederholt sich auf allen Seeds exakt dasselbe Muster (belegt u. a. durch Browser-Einzelprofile `b11-spikes.json` Schritte `24119`, `29349`, `32439` und Node `n7-stress-full` Schritte `32820`, `34050`, `34530`):
- **In `stress`:** 2–3× unnötiger `transport.build()` (12–23 ms, ~50–65 % des Schritts) durch `homeless` nach Stufe-0-Bauten + 5–7× `outletsOf` (3–9 ms) + `keepsPassage` (2–5 ms) + `growContext` (2–4 ms) + 4× `rebuildList` (3–4 ms), ~1,0–1,5 MiB Heap je Schritt.
- **In `natur`:** Schon ein einziger normaler Bautakt ohne Park oder Flughafen erreicht **25–45 ms**, weil **drei Vollkosten-Blöcke additiv zusammenfallen**: `enemyNear`/`stampDisc` (~6–10 ms) + `extendNet` mit `linkSpare` & `outletsOf` (~8–13 ms) + 1–3× `transport.build()` (~6–19 ms).

---

## 4. Mehrfachberechnungen innerhalb desselben Denkschritts

Die Aufrufbaum-Analyse zeigt, dass ein Großteil der `aiCity`-Laufzeit nicht durch einmalig teure Algorithmen entsteht, sondern durch **wiederholte Neuberechnung derselben Daten innerhalb desselben `aiCity`-Takts**:

| Berechnung / Funktion | Mehrfach-Schritte (Seed 7 `stress` / `natur`) | Max je Schritt (`stress` / `natur`) | Ursache der Wiederholung im selben Takt |
| --- | --- | ---: | --- |
| **`transport.build()`** | 62/100 (62 %) · 88/234 (38 %) | **4×** / **4×** | Jedes `cmdCity` erhöht `c.ver++` (auch Stufe-0-Bauten!); nächster Kandidat ruft `homeless` → `transportOf` → Voll-Neuaufbau. In `natur` zusätzlich 1× nach `extendNet` in `aiHallTrainer`/`aiConnect`. |
| **`rebuildList(c)`** | 109/113 (96 %) · 128/238 (54 %) | **22×** / **32×** | `aiStation` (19×), `connectCells` (bis 30×) und `placeCell` (4×) senden Einzelzellen-`cmdCity`; jeder Befehl scannt 29 929 Zellen komplett neu. |
| **`outletsOf` / `keepsOutlets`** | 105/115 (91 %) · 172/234 (74 %) | **7×** / **10×** | In `placeCell` für jeden Nicht-Straßen-Kandidaten (und vorher schon 1× in `extendNet`) kompletter 29 929-Zellen-Scan, auch wenn das Straßennetz unverändert ist. |
| **`aiNeed` + `totals` + `homeless`** | 109/200 (55 %) · 153/298 (51 %) | **8×** / **10×** | `chooseKind` ruft `aiNeed` für jeden Kandidaten und bis zu `bigTries` (8×) in der Großbau-Schleife erneut auf; `totals(c)` und `c.list`-Zählung laufen jedes Mal neu. |
| **`connectCells` / `connectPath`** | Seed 3: **121/185** (65 %); `warehouse`/`airbase`: 2× | **43×** (Seed 3) | `airbase.js:64` (`putDepot`) ruft `connectCells` ohne Deduplizierung bis 43× je Takt auf. Zudem rufen `warehouse.js:65+71` und `airbase.js:329+331` erst `connectPath` und sofort danach `connectCells` (das `connectPath` ein **2. Mal identisch** ausführt!). |
| **`gridBfs`** | **300/300** (100 %) · **300/300** (100 %) | **35×** (S3: **134×**) / **36×** | `mainRoadReach` (bis 7×), `roadReach` (bis 9×/89×), `nearestField` (4× je `transport.build` = bis 16×), `keepsPassage` (bis 10×), `linkPaths` (bis 3×), `roadLinked` (nach jedem `c.ver++`!). |
| **`mainRoadReach` / `roadLinked`** | 200/300 · 300/300 (`natur`) | **6–7×** / **7×** (BFS-Misses) | `aiStation`, `aiHeliDepots`, `growContext` und `netChanged` rechnen `mainRoadReach` getrennt ohne gemeinsamen Cache; `roadLinked` invalidiert bei jedem `c.ver++` (auch Stufe-0-Bau!). |
| **`linkSpare`** | 0 (`stress`) · **92/280** (`natur`) | 0 / **2×** | `build.js:44` ruft `extendNet` (ruft `linkSpare`), und `build.js:45` ruft bei FOB-Anker direkt danach erneut `linkSpare` auf demselben Anker! |
| **`enemyNear` → `stampDisc`** | 0 (`stress`) · **300/300** (`natur`) | 0 / **1 491–1 591** Scheiben | Nicht nur mehrfach je Schritt, sondern bei jedem `aiCity`-Schritt (100 %) werden ~1 400 unbewegliche gegnerische Stadtgebäude erneut gestempelt. |

---

## 5. Ursachen und Häufigkeit vollständiger Transport-Neuaufbauten

### 5.1 Gesamthäufigkeit (Minute 20–30, innerhalb vs. außerhalb `aiCity`)

| Lauf (Seed / Modus) | `transportOf` in `aiCity` | Voll-Neuaufbauten in `aiCity` (Summe / Ø / p95 / Max) | Histogramm Neuaufbauten je `aiCity`-Schritt (`0 / 1 / 2 / 3 / 4`) | Aufrufer in `aiCity` (`homeless` / `aiHallTrainer` / `aiConnect`) | Voll-Neuaufbauten **außerhalb** `aiCity` (`game.update`) |
| --- | ---: | ---: | --- | --- | ---: |
| Seed 7 `stress` | 131 622 | **190** (1 068 ms · 5,62 / 6,73 / 12,39 ms) | `200 / 38 / 35 / 26 / 1` (62 % Mehrfach!) | **181** (95 %) / 3 / 6 | **374** (2 046 ms) |
| Seed 3 `stress` | 148 790 | **114** (705 ms · 6,19 / 8,03 / 24,86 ms) | `314 / 24 / 22 / 14 / 1` (61 % Mehrfach!) | **108** (95 %) / 2 / 4 | **234** (1 361 ms) |
| Seed 11 `stress` | 130 962 | **172** (1 016 ms · 5,91 / 8,12 / 11,56 ms) | `205 / 38 / 38 / 18 / 1` (60 % Mehrfach!) | **163** (95 %) / 2 / 7 | **347** (1 984 ms) |
| Seed 7 `natur` | 137 622 | **349** (1 943 ms · 5,57 / 6,74 / 14,49 ms) | `66 / 146 / 62 / 25 / 1` (38 % Mehrfach!) | **160** (46 %) / **115** (33 %) / **74** (21 %) | **344** (1 860 ms) |
| Seed 3 `natur` | 190 429 | **328** (1 977 ms · 6,03 / 7,84 / 35,53 ms) | `123 / 172 / 36 / 28 / 0` (27 % Mehrfach!) | **131** (40 %) / **110** (34 %) / **87** (27 %) | **287** (1 631 ms) |
| Seed 11 `natur` | 143 331 | **356** (2 073 ms · 5,82 / 7,89 / 12,36 ms) | `58 / 168 / 36 / 36 / 2` (31 % Mehrfach!) | **160** (45 %) / **114** (32 %) / **82** (23 %) | **309** (1 727 ms) |

### 5.2 Exakte `c.ver`-Auslöser vor jedem Neuaufbau (und Anteil echter No-Ops)

`transportOf` (`js/game/transport.js:356`) invalidiert seinen gesamten Cache, sobald `st.ver !== c.ver` (oder `main`/`mapRoads` wechselt). Die Aufzeichnung jeder einzelnen `c.ver`-Änderung beweist jedoch:

1. **In `stress` sind 77–81 % aller Neuaufbauten in `aiCity` reine No-Ops:**
   - Beispiel Seed 7 (`190` Neuaufbauten): `cmdCity:res` (**77**), `cmdCity:com` (**25**), `cmdCity:mun` (**18**), `cmdCity:power` (**10**), `cmdCityUpgrade` (**8**), `cmdCity:bm` (**5**), `cmdCity:steel` (**4**) = **147 von 190 (77,4 %)** rein durch Stufe-0-Ausweisungen oder Stellplatz-/Fabrik-Upgrades (Stufe 1→2/2→3), ohne dass sich eine einzige Straße oder ein fertiges Gebäude (`c.level[i] > 0`) geändert hat!
   - Nur **43 von 190 (22,6 %)** hatten überhaupt eine Straßenänderung (`cmdCity:road`, teils gemischt mit Gebäuden).
   - Seed 3: **85/114 (74,6 %)** reine No-Ops; Seed 11: **120/172 (69,8 %)** reine No-Ops.
2. **In `natur` verdoppelt `extendNet` die Neuaufbauten durch genau 1 Straße am Taktanfang:**
   - `extendNet` legt früh im Schritt (Zeile `build.js:44`) 1 Straße (`cmdCity:road`, **212–245×** je 10 min) → `c.ver++` → `aiHallTrainer` (110–115×) bzw. `aiConnect` (74–87×) löst sofort Neuaufbau #1 aus → danach folgen in `growCells` weitere **80–131** reine Stufe-0-No-Op-Neuaufbauten über `homeless`!
3. **Auch außerhalb von `aiCity` (`game.update`) dominieren vermeidbare Neuaufbauten:**
   - **234–374** Voll-Neuaufbauten pro 10 min (1,36–2,05 s in `game.update`), davon ~65–75 % aus `economy.js:241` (`growCells` im Wirtschaftsschritt). Auch dort lösen Stufenaufstiege 1→2 und 2→3 `c.ver++` aus, obwohl `transport.build()` nur prüft, ob `c.level[i] > 0` (also lediglich der Übergang `0 → 1` neue Anker erzeugt!).
4. **Wo steckt die Zeit innerhalb eines 5,6-ms-`transport.build()`?**
   - **`laneGrid` (`js/game/roads.js:76`):** ~**2,71–2,91 ms (48 % von `build`!)** — scannt das 29 929-Zellen-Raster 4× (waagrecht, senkrecht, Bänder x, Bänder y), allokiert 6 TypedArrays (`hl`, `vl`, `dir`, `width`, `idx`, `lanes` = 240 KB), obwohl `transport.js:238` **ausschließlich `L.lanes`** liest und die anderen 5 Felder (inkl. der kompletten Band-Erkennung Zeilen 109–138!) sofort wegwirft.
   - **Anker-Schleife + `accessCells`/`roadsAround` + `Map`-Aufbau (`transport.js:255–328`):** ~**1,8–2,0 ms (~33 %)** und **35–95 MiB** GC-Müll durch `roadsAround`.
   - **4× `nearestField` (`gridBfs`):** nur ~**0,32–0,40 ms (~7 %)**! (Anders als intuitiv vermutet, sind die vier BFS-Felder in `transport.build` **nicht** der Hauptkostenblock – `laneGrid` ist ~7× teurer als alle 4 BFS zusammen!)

---

## 6. Einordnung nach Optimierungsstrategien

| Berechnung / Kostenblock | Vermeiden | Zwischenspeichern (Cachen) | Inkrementell berechnen | Zeitlich verteilen | Web Worker | Bewertung & Begründung |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| **Stufe-0-`c.ver++` → `transport.build`** (70–77 % in `stress`, ~35 % in `natur`) | **★★★** | ★★ | – | – | ✗ | Separater `c.transportVer` (oder `c.roadVer` + `c.anchorVer`), der nur bei Straßen-, Abriss-, Flucht-, Depot- oder `level 0 ↔ 1`-Änderungen steigt. **Eliminiert ~75 % der Rebuilds komplett, 100 % bitgenau!** |
| **`aiAirport` → `putDepot`** (Seed 3: 70 % CPU, 1 GiB Heap) | **★★★** | **★★★** | – | ★ | ✗ | Anker-Deduplizierung (`Set`), 1× gemeinsame `netDist`-BFS (wie `aiHeliDepots` bereits hat!), `maxRoad`-Vorfilter und Cooldown bei Fehlschlag. Senkt 43× `connectPath` auf 0–1×! |
| **`enemyNear` → `stampDisc`** (`natur`: 26–30 % CPU, 578 MiB Heap) | **★★★** (Closure raus!) | **★★★** (statische Schicht!) | ★★ | – | △ | 1) `inside`-Closure aus `for`-Schleife entfernen (spart sofort ~560 MiB Müll!). 2) Statische Gebäude-Maske (`game.buildings` + `o.list`) nach `foeVer + nb` getrennt cachen und nur mobile sichtbare Bodeneinheiten je Tick dazustempeln → **> 95 % weniger `stampDisc`-Aufrufe, 100 % bitgenau!** |
| **`laneGrid` in `transport.build`** (13–24 % CPU) | **★★★** (nur `lanes` statt Bänder!) | **★★★** (nach `roadVer`!) | ★★ (lokales Kreuz) | – | ✗ | Eigene schlanke `roadLanes`-Funktion (ohne `dir`/`width`/`idx` und ohne Callback-Closure; direkt auf `c.kind`/`c.mapRoads` mit wiederverwendeten Puffern) + nur bei Straßenänderung neu rechnen → ~85–95 % Ersparnis, **100 % bitgenau**! |
| **`rebuildList(c)`** (6–16 % CPU, bis 32×/Schritt) | ★★ (Batch-Befehl) | – | **★★★** | – | ✗ | Bei Einzelzellen-/Großbau-Änderung `c.list` inkrementell pflegen (oder am Ende von `connectCells`/`aiStation` genau 1× statt 19–32×) → 26 ms → < 0,5 ms! |
| **`outletsOf` / `keepsOutlets`** (7–18 % CPU, bis 10×/Schritt) | ★★ | **★★★** | ★★ | – | ✗ | Pro `c.roadVer`/Schritt einmal berechnen statt bis 10× je 29 929 Zellen; zudem nur über Nachbarn von `roadLinked`-Straßen statt über das gesamte leere 173×173-Raster iterieren! |
| **`parkSite` (`aiStation`)** (Auslöser der 121-ms-Spitze) | **★★★** (`at`-Closure & Vorfilter) | ★★ (`reach`) | – | **★★** (eigener Takt ohne `growCells`) | △ | 1) `at([x, y])`-Closure & Array-Destrukturierung durch direkte Indexarithmetik ersetzen; 2) Vorab-Boundcheck auf `rail.dist` & `link.dist`; 3) Nach erfolgreichem Parkbau im selben Takt kein `growCells` mehr (`n = perStep`, kleine Verhaltensänderung). |
| **`roadsAround` & `nbrsOf`** (35–95 MiB bzw. 13–832 MiB Heap) | **★★★** | – | – | – | ✗ | Direkt-Index-Schleife ohne `[[q-1,r],...]`-Array-Allokationen; in `atEnd` (`roadnet.js:87`) direkte 4-Nachbarn-Prüfung ohne `nbrsOf`-Array → spart > 850 MiB GC-Druck, **100 % bitgenau**! |
| **`aiNeed` / `totals` / `homeless` / `linkSpare`** | **★★★** (2. `linkSpare`, `connectPath`-Doppelung) | **★★★** (im selben Takt) | ★ | – | ✗ | `totals(c)` + `count` einmal zu Beginn von `growCells` berechnen und bei `add[kind]++` fortschreiben; `homeless` erst nach echter Straßen-/Wohnungsänderung neu prüfen; doppeltes `connectPath` in `warehouse.js` & `airbase.js` entfernen. |
| **Gesamtes `aiCity` in einen Web Worker?** | – | – | – | – | **✗ (nicht empfohlen)** | `aiCity` liest tief vernetzte Live-Daten (`game.grid`, `game.units`, `game.buildings`, `game.fog`, alle `game.city`) und mutiert synchron per `game.issue` (Determinismus & Replay-Vertrag!). Serialisieren + Synchronisieren von > 500 KB/Takt brächte mehr Komplexität und Latenz als Nutzen, zumal **Vermeiden + Cachen + Inkrementell bereits ~75–85 % der Spitzen deterministisch im Hauptthread beseitigen**. Ein Worker wäre höchstens langfristig als rein lesender Vorplaner (z. B. `parkSite` 1 Tick vorab) denkbar, wenn nach P1–P8 noch Bedarf bliebe. |

---

## 7. Vergleich instrumentierter vs. unveränderter Läufe und Takt-Node-Abgleich

### 7.1 Browser: unverändert vs. CDP CPU+Heap-Sampling (`?stress=20&perf=1`, Minute 20–30)

| Seed | Pass | `n` (`aiCity`) | Mittel (ms) | p95 (ms) | p99 (ms) | Max (ms) | > 16,7 / > 25 / > 50 ms | Fenster-Wandzeit | Mehraufwand | `stateSum` Min 30 identisch? |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | :---: |
| 7 | unverändert (`b7-uninst`) | 300 | 9,59 | 23,00 | 31,30 | 66,40 | 68 / 10 / 1 | 109,3 s | Referenz | `2adaa965de38` |
| 7 | CDP CPU+Heap (`b7-prof`) | 300 | 13,25 | 32,70 | 45,60 | 77,90 | 106 / 47 / 2 | 137,5 s | **+25,8 %** | **Ja (`2adaa965de38`)** |
| 3 | unverändert (`b3-uninst`) | 375 | 15,43 | 32,30 | 37,70 | 45,30 | 173 / 133 / 0 | 104,7 s | Referenz | `b7e8b8ce5992` |
| 3 | CDP CPU+Heap (`b3-prof`) | 375 | 21,06 | 46,40 | 53,40 | 75,50 | 186 / 152 / 11 | 138,4 s | **+32,2 %** | **Ja (`b7e8b8ce5992`)** |
| 11 | unverändert (`b11-uninst`) | 300 | 8,27 | 22,20 | 29,00 | 58,20 | 48 / 6 / 1 | 104,7 s | Referenz | `f8c78fc44def` |
| 11 | CDP CPU+Heap (`b11-prof`) | 300 | 10,98 | 29,80 | 40,30 | 95,70 | 74 / 32 / 2 | 137,6 s | **+31,5 %** | **Ja (`f8c78fc44def`)** |

### 7.2 Node: Stufenvergleich auf Referenz-Seed 7 (`stress` & `natur`, Minute 20–30)

| Modus & Stufe | `ai.update` (mit `aiCity`) Mittel / p95 / p99 / Max | `aiCity` direkt Mittel / Max | Messfenster | Mehraufwand (`ai.update` / Fenster) | `stateSum` Min 20 / Min 25 / Min 30 |
| --- | ---: | ---: | ---: | ---: | --- |
| `stress` **`raw`** (unverändert) | **12,39 / 29,64 / 33,51 / 66,29 ms** | – | 129,2 s | Referenz | `8a2ebfcbf7b0` / `0f11243f7c0f` / `0153a0d83de9` |
| `stress` **`coarse`** (nur Top/Mid) | 15,98 / 39,17 / 50,11 / 104,81 ms | 9,48 / 78,98 ms | 144,7 s | +29,0 % / +12,0 % | **identisch** (`8a2ebfcbf7b0` / `0f11243f7c0f` / `0153a0d83de9`) |
| `stress` **`full`** (inkl. Mikro-Helfer) | 17,85 / 43,89 / 55,19 / 105,40 ms | 11,29 / 85,17 ms | 142,8 s | +44,1 % / +10,5 % | **identisch** (`8a2ebfcbf7b0` / `0f11243f7c0f` / `0153a0d83de9`) |
| `stress` **`raw --inspector`** (50 µs) | 21,13 / 51,16 / 62,59 / 108,32 ms | 10,49* ms (CPU) | 208,7 s | +70,5 % / +61,5 % | **identisch** (`8a2ebfcbf7b0` / `0f11243f7c0f` / `0153a0d83de9`) |
| `natur` **`raw --inspector`** (100 µs) | 27,90 / 47,42 / 59,96 / 86,00 ms | 19,48* ms (CPU) | 211,3 s | – | `d0f9e70d72d4` / `4639b1df16fb` / `db3c64cf463e` |
| `natur` **`full`** (inkl. Mikro-Helfer) | 29,85 / 52,07 / 64,18 / 88,20 ms | 23,62 / 76,47 ms | 169,7 s | +7,0 % vs. Insp. | **identisch** (`d0f9e70d72d4` / `4639b1df16fb` / `db3c64cf463e`) |

**Methodische Einordnung der Instrumentierungs-Verzerrung:**
- Alle Stufen erhalten **100 % bitgenauen Determinismus**.
- Auf normalen Seeds (7 und 11) stimmen die relativen Kostenanteile zwischen Browser-V8-Sampling, Node `coarse` und Node `full` eng überein (z. B. `growCells` auf Seed 7: 77,8 % Browser vs. 78,4 % `coarse` vs. 80,2 % `full`).
- Ausnahme ist Seed 3 `stress` in Stufe `full`: Dort erzeugen die ~28 Mio. Wrapper-Aufrufe in `buildAllowed`/`canZone`/`cellFree`/`nbrsOf` innerhalb der `putDepot`-Schleife ~8,5 s reinen JS-Wrapper-Overhead (~2,7×). Daher stützen sich alle **Absolutzeit-Aussagen** ausschließlich auf die unveränderten Läufe (`b*-uninst`, `n7-stress-raw-clean`, `f6-takt.mjs`) und die **Prozent-Anteile** zusätzlich auf den V8-Sampling-Profiler (`b*-prof`, `n7-natur-raw-insp`).

### 7.3 Abschließender Node-Abgleich mit Takt (`f6-takt.mjs` aus `perf/takt` gegen `3cc5756`)

Das Werkzeug `tools/f6-takt.mjs` (`origin/perf/takt`, Commit `b9b271c`) wurde unverändert gegen den Referenzstand `3cc5756` mit `--from 20 --to 30 --stress-min 20` auf allen drei Seeds ausgeführt (`12 000` Ticks je Seed, `firstLiveTick = 24002`):

| Seed | `Sim` Mittel / Max (> 16,7) | `KI T0` Max (> 16,7) | `KI T1` Max (> 16,7) | `KI T2` Max (> 16,7) | `KI T3` Max (> 16,7) | `Gesamt` p99 / Max (> 16,7) | Prüfsummen `tick 24000` / `24001` / `36000` |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **7** | 10,25 / 35,35 ms (250) | 42,77 ms (27) | 31,32 ms (21) | 31,57 ms (22) | **71,03 ms** (28) | 25,83 / 84,11 ms (755) | `8a2ebfcbf7b0` / `bc552be4ceb8` / `0153a0d83de9` |
| **3** | 9,93 / 40,31 ms (219) | 30,74 ms (9) | 25,66 ms (19) | **47,87 ms (118!)** | 40,64 ms (13) | 35,43 / 63,75 ms (644) | `c7738df271bc` / `fd32bea3117c` / `ec3a32fc2972` |
| **11** | 9,54 / 36,01 ms (255) | 43,79 ms (30) | 33,47 ms (18) | 33,46 ms (18) | **75,03 ms** (20) | 26,00 / 85,78 ms (630) | `7546e49dcf54` / `00d8583cbae0` / `a207dd3df7ac` |

**Abgleich-Ergebnis Browser ↔ Node ↔ Takt:**
1. **Bitgenaue Prüfsummen:** `tick 24000` und `tick 36000` stimmen auf allen 3 Seeds **bitgenau** zwischen `f6-takt.mjs` und `tools/ki-profil.mjs node` überein. Für Seed 11 stimmt auch `tick 24001` (`00d8583cbae0`) **bitgenau** mit dem Chromium-Browser-Startstand (`b11-uninst.json`) überein (auf Seeds 7 und 3 lief die Browser-`rAF`-Schleife während `waitForFunction` 1–2 Ticks weiter, bevor `loop.paused = true` griff).
2. **Identische Problem-Teams und Größenordnungen:** Takt reproduziert alle drei im Browser gefundenen Hauptbefunde unverändert in Node: Seed 3 Team 2 mit **118 Ticks > 16,7 ms** (`putDepot`-Schleife), Seed 7 Team 3 mit **71,03 ms** Spitze (`parkSite` + `rebuildList` + `transport.build`), Seed 11 Team 3 mit **75,03 ms** Spitze (derselbe `aiStation`/`parkSite`-Schritt `24130`, der im Browser unter 3D-Last in „Bild“ bis 120,6 ms ausschlug).
3. **Warum „Bild“ höhere Spitzen zeigte (120,6 ms vs. 58–75 ms isoliert):** Im laufenden 3D-Betrieb von „Bild“ konkurrieren Software-WebGL (SwiftShader auf denselben 4 CPU-Kernen), V8-Minor/Major-GC-Pausen (ausgelöst durch bis zu 6,83 MiB Allokation im Spitzenschritt!) und 3D-L3-Cache-Verdrängung direkt mit dem synchronen `aiCity`-Tick – das hebt eine ~60–75-ms-CPU-Spitze reproduzierbar auf 100–120 ms an.

---

## 8. Priorisierte Liste konkreter Optimierungsmaßnahmen

| Prio | Maßnahme | Betroffene Dateien (Dateigrenzen) | Erwartete Wirkung (gemessen abgeleitet) | Determinismus & Risiko |
| :---: | --- | --- | --- | --- |
| **P1** | **Transport-Invalidierung von Stufe-0-Bauten und Stufenaufstiegen (> 1) entkoppeln** (`c.transportVer` bzw. `c.roadVer` + `c.anchorVer` nur bei Straße, Abriss, Flucht/Rückkehr, Depot-Wechsel, `level 0 ↔ 1`; `roadLinked` nur bei `c.roadVer` + Hauptlager) | `js/game/city/state.js`, `js/game/city/commands.js`, `js/game/city/economy.js`, `js/game/transport.js`, `js/game/city/cells.js` *(Abstimmung mit parallelem P2.1!)* | **−70–77 %** der `transport.build()`-Aufrufe in `aiCity` (`stress`), **−30–38 %** in `natur`, zusätzlich **−50–65 %** in `game.update` → spart **12–35 ms** auf Mehr-Rebuild-Spitzen! | **100 % bitgenau** (`stateSum` unverändert), da `transport.build` `level === 0` ignoriert. Risiko: eine Stelle vergessen, die `road`/`anchor`/`flee` ändert → durch `stateSum`-Prüftest gegen Referenz vollständig absicherbar. |
| **P2** | **`aiAirport` → `putDepot` entschärfen:** Anker `(x, y)` über `Set` deduplizieren, 1× gemeinsame `netDist`-BFS (wie in `aiHeliDepots` L227–244), `maxRoad`-Vorfilter und Fehlschlag-Cooldown (`block(mem.wait, 'airDepot', ...)`) | `js/ai/city/airbase.js` | **Seed 3:** senkt `aiAirport` von **70,1 % CPU / 1 025 MiB Heap** (133 Schritte > 25 ms) auf **< 1 %**; eliminiert 43× `connectPath` & 134× `gridBfs` je Takt! | **Geringes Risiko:** Anker-Deduplizierung + `netDist`-Vorfilter sind **100 % bitgenau**; Cooldown bei Fehlschlag ist leichte KI-Verhaltensänderung (ggf. eigene `CITY.ai`-Konstante + `test/golden` prüfen). |
| **P3** | **`enemyNear` + `stampDisc` optimieren (`buildRules: true`):** (a) `const inside`-Closure aus der Zeilen-Schleife in `stampDisc` entfernen; (b) statische Gegnergebäude (`game.buildings` + `o.list`) getrennt nach `foeVer + nb` cachen und nur mobile sichtbare Bodeneinheiten je Tick dazustempeln | `js/game/city/cells.js` (`stampDisc` L549, `enemyNear` L584) | **In `natur` (alle Startmenü-Partien):** spart **~560 MiB** GC-Müll + **~22–26 %** der gesamten `aiCity`-CPU (**~5–7 ms je `aiCity`-Schritt!**). | **100 % bitgenau** (`stateSum` unverändert, identische Maske). Sehr niedriges Risiko, rein lokal in `cells.js`. |
| **P4** | **Schlanke `roadLanes`-Funktion + Straßen-Cache für `transport.build`:** `laneGrid`-Aufruf in `transport.js:237` durch spezialisierte Spuren-Berechnung ohne `dir`/`width`/`idx`, ohne Callback-Closure und mit wiederverwendeten Puffern ersetzen; nur bei Straßenänderung (`roadVer`) neu rechnen | `js/game/roads.js`, `js/game/transport.js` *(Abstimmung mit P2.1!)* | Senkt `transport.build`-Dauer von **~5,6–6,2 ms auf ~2,5–3,0 ms** (−48 % je verbleibendem Neuaufbau; spart 13–24 % der gesamten `aiCity`-CPU!). | **100 % bitgenau** (`L.lanes` identisch). Niedriges Risiko; `laneGrid` selbst bleibt für den 3D-Renderer unverändert erhalten. |
| **P5** | **`parkSite` (`aiStation`) optimieren & Budget-Stopp nach Parkbau:** (a) `at([x, y])`-Closure & Array-Destrukturierung in `park.js:110` durch direkte Indexrechnung ersetzen (`oy * cols + ox + off`); (b) Parkbau-Zellen nicht einzeln `rebuildList` auslösen lassen (s. P6); (c) optional nach erfolgreichem Parkbau im selben Schritt kein `growCells` mehr (`n = CITY.ai.perStep`) | `js/ai/city/park.js`, `js/ai/city/station.js`, `js/ai/city/build.js` | **Seed 11 & 7 > 100-ms-Spitzen:** senkt `parkSite` von 54–67 ms / 5,4 MiB auf **< 12–18 ms / < 0,5 MiB**; zusammen mit P1+P6 fällt Schritt `24130` von **121 ms auf < 20 ms**! | Teil (a) **100 % bitgenau**; Teil (c) leichte Verhaltensänderung (1 Takt späteres Wachstum), daher separat abwägen. |
| **P6** | **`rebuildList(c)` inkrementell pflegen** (oder in `connectCells` / `aiStation` als gebündelter Straßen-Befehl statt 19–32× Einzelaufruf) | `js/game/city/state.js`, `js/game/city/commands.js`, `js/game/city/roadnet.js`, `js/ai/city/station.js` | Spart **6–16 %** der gesamten `aiCity`-CPU und bis zu **18–26 ms** Eigenzeit in Einzelschritten mit langen Straßen (`aiStation`, `connectNear`). | **100 % bitgenau**, sofern `c.list` streng aufsteigend sortiert bleibt (wichtig für deterministische Iteration in `aiConnect`, `parkSpot`, `totals`!). Hinweis: ein `Uint8Array`-/`c.list`-Update muss Sortierreihenfolge wahren (oder `rebuildList` nur 1× am Batch-Ende). |
| **P7** | **Allokations-Hotspots in `roadsAround` und `atEnd` (`roadnet.js`) beseitigen:** 4er-Nachbarn ohne `[[q-1,r],...]`-Arrays und ohne `nbrsOf`-Rückgabe-Array in heißen Schleifen (`atEnd`, `roadsAround`, `roadLinked`, `outletsOf`) prüfen | `js/game/city/cells.js` (`roadsAround` L357, `nbrsOf` L692), `js/game/city/roadnet.js` (`atEnd` L87) | Spart **35–95 MiB** (`roadsAround`) + **13–832 MiB** (`nbrsOf`/`atEnd`) Kurzzeit-Allokationen und reduziert Minor-GC-Spitzen spürbar. | **100 % bitgenau** (identische Nachbarreihenfolge links, rechts, oben, unten einhalten!). Sehr niedriges Risiko. |
| **P8** | **`outletsOf` / `keepsOutlets` cachen und auf Straßen-Nachbarn beschränken:** Ausgänge nur entlang der Straßen in `roadLinked` (statt Vollscan über 29 929 Zellen) sammeln und pro `roadVer` + Takt cachen (bei Gebäudebau nur lokale Betroffenheit prüfen) | `js/ai/city/roads.js` (`outletsOf` L61, `keepsOutlets` L75) | Spart **7–18 %** von `aiCity` (bis **19,6 ms** in `stress`, bis **35,4 ms** in `natur` je Schritt) und **16–220 MiB** Heap-Churn. | **100 % bitgenau** bei identischem `before`/`after`-Satz. Mittel-niedriges Risiko (genaue Kantenfälle prüfen, wenn ein Gebäude einen Ausgang belegt). |
| **P9** | **Takt-lokales Caching & Doppelaufrufe entfernen:** (a) doppeltes `connectPath` in `warehouse.js:65+71` und `airbase.js:329+331` entfernen (Pfad an `connectCells` durchreichen); (b) doppeltes `linkSpare` in `build.js:44–45` vermeiden; (c) `totals(c)` + `count` + `homeless` einmal je `growCells`-Takt pflegen; (d) `mainRoadReach` je `roadVer` cachen | `js/ai/city/warehouse.js`, `js/ai/city/airbase.js`, `js/ai/city/build.js`, `js/ai/city/need.js`, `js/ai/city/grow.js`, `js/game/city/roadnet.js` | Spart weitere **3–6 %** CPU, vermeidet bis 8× redundante `totals`- und `mainRoadReach`-Aufrufe je Schritt. | **100 % bitgenau** (reine Zwischenspeicherung unveränderter Zwischenwerte). Niedriges Risiko. |
| **P10** | **`gridBfs`-Initialisierung mit Generation-Counter (`stamp`-Array statt `dist.fill(-1)` + `prev.fill(-1)`)** | `js/game/city/gridbfs.js` | Vermeidet bei kurzen Suchen (`keepsPassage` mit `R = passReach`, `connectPath` mit frühem Ziel) das jedesmalige Nullen von 240 KB (`2 × 29 929 × 4 B`), relevant besonders bei 3 000–4 300 Aufrufen/10 min. | **100 % bitgenau**, sofern Aufrufer nur erreichte Zellen (`r.queue[0..r.count-1]`) lesen – **Achtung:** einige Aufrufer (`linkPaths`, `parkSite`, `keepsPassage`) lesen `r.dist[j] >= 0` direkt! Daher nur für `scratch`-Aufrufer mit API-Prüfung (mittleres Risiko, erst nach P1–P9). |

---

## 9. Reproduzierbare Befehle und Messgrenzen

### Reproduzierbare Messbefehle (im Repo-Wurzelordner)

```sh
# 1. Browser-Referenz (unverändert) und CDP-CPU+Heap-Profil (Minute 20–30)
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 7 --pass uninstrumented --json /tmp/b7-uninst.json
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 7 --pass profile --json /tmp/b7-prof.json
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 3 --pass uninstrumented --json /tmp/b3-uninst.json
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 3 --pass profile --json /tmp/b3-prof.json
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 11 --pass uninstrumented --json /tmp/b11-uninst.json
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 11 --pass profile --json /tmp/b11-prof.json

# 2. Hochauflösendes Einzel-Spitzen-Profil in Chromium (50 µs CPU / 4 KB Heap, Seed 11 121-ms-Spitze)
NODE_PATH=/tmp/pw-node node tools/ki-profil.mjs browser --seed 11 --pass spikes --spike-steps 24119,24129,29349,32439 --json /tmp/b11-spikes.json

# 3. Node-Overhead-Vergleich (raw vs. coarse vs. full vs. inspector) auf Referenz-Seed 7
node tools/ki-profil.mjs node --seed 7 --mode stress --level raw --json /tmp/n7-raw.json
node tools/ki-profil.mjs node --seed 7 --mode stress --level coarse --json /tmp/n7-coarse.json
node tools/ki-profil.mjs node --seed 7 --mode stress --level full --json /tmp/n7-full.json
node tools/ki-profil.mjs node --seed 7 --mode stress --level raw --inspector --json /tmp/n7-insp.json

# 4. Node-Aufrufbaum & Transport-Neuaufbauten auf Seeds 3 & 11 (stress) sowie 7, 3, 11 (natur, buildRules=true)
node tools/ki-profil.mjs node --seed 3 --mode stress --level full --json /tmp/n3-stress-full.json
node tools/ki-profil.mjs node --seed 11 --mode stress --level full --json /tmp/n11-stress-full.json
node tools/ki-profil.mjs node --seed 7 --mode natur --level raw --inspector --json /tmp/n7-natur-insp.json
node tools/ki-profil.mjs node --seed 7 --mode natur --level full --json /tmp/n7-natur-full.json
node tools/ki-profil.mjs node --seed 3 --mode natur --level full --json /tmp/n3-natur-full.json
node tools/ki-profil.mjs node --seed 11 --mode natur --level full --json /tmp/n11-natur-full.json

# 5. Abschließender Node-Abgleich mit Takt (nach Zusammenführung von perf/takt bzw. aus origin/perf/takt)
node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --stress-min 20 --json
```

### Transparente Messgrenzen

- **Software-WebGL im Container:** Da im Container keine Hardware-GPU vorliegt, wurden die isolierten Browser-V8-Profile bei pausierter Render-Schleife (`s.loop.paused = true`) gefahren, damit alle 12 000 Ticks von Minute 20–30 im echten Chromium-V8 ohne SwiftShader-Stau erfasst werden konnten. Die höheren Absolutspitzen aus „Bild“ (bis 120,6 ms vs. 58–75 ms isoliert) erklären sich durch die gleichzeitige CPU- und Cache-Last des Software-Renderers sowie V8-GC-Pausen.
- **V8-Heap-Sampling:** `HeapProfiler.startSampling` mit `samplingInterval: 16384` (bzw. `4096` bei Einzelspitzen) und `includeObjectsCollectedByMinorGC`/`MajorGC: true` ist ein statistischer Poisson-Sampler; sehr große externe ArrayBuffer-Backing-Stores (z. B. `TypedArray`-Allokationen in `laneGrid`) können teils unter der Aufruferfunktion statt direkt in `laneGrid` erscheinen.
- **Mikro-Helfer-Overhead in `--level full`:** Bei extremen Aufrufzahlen wie Seed 3 `putDepot` (~28 Mio. Aufrufe) verfälscht die JS-Wrapper-Instrumentierung die Absolutlaufzeit (nicht jedoch Aufrufzahlen oder Determinismus). Alle Absolutzeiten sind daher über unveränderte Läufe (`raw`, `b*-uninst`, `f6-takt.mjs`) abgesichert.
- **`docs/superpowers/plans/ki-performance.md`:** Lag auf dem Referenzstand `origin/main` (`3cc5756`) nicht vor; der Bericht folgt vollständig den Vorgaben des Arbeitsauftrags.
