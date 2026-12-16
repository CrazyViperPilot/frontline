# Stadt-C – Hotspots der Stadt-KI beseitigen (bitgenau)

Ziel: `putDepot`, `parkSite`, `outletsOf`/`keepsOutlets`, doppelte Aufrufe und Takt-Caches in `js/ai/city/**` beschleunigen, ohne
Verhalten zu ändern: gleiche `stateSum`, gleiche Befehle in gleicher Reihenfolge, gleiche RNG-Folge. Keine Änderung an
`js/game/**`, `js/ai/think/**`, `js/ai/memory.js`, Referenzwerten, Balance oder Speicherformat.

- **Branch:** `perf/stadt-c` (Basis `origin/perf/schnitt`, `760b15e5`), Worktree `/home/daniel/projects/frontline-stadt-c`
- **Werkzeug-Commit:** `c8142ed4` (`tools/ki-profil.mjs`, `tools/f6-takt.mjs`, `tools/f6-simbench.mjs` übernommen)
- **Umgebung:** Linux (WSL2), Node v24.16.0; Vorher-Messung nach Rückfrage bei Daniel auf ruhigem Rechner
- **Stand:** Punkte 2–6 umgesetzt; Nachher-Messung/`npm test` stehen aus (dieser Bericht wird fortgeschrieben)

## 1. Befehle

```sh
# Vorher (Stand 760b15e5 + Werkzeuge c8142ed4)
node tools/ki-profil.mjs node --seed 3  --mode stress --level raw
node tools/ki-profil.mjs node --seed 7  --mode stress --level raw
node tools/ki-profil.mjs node --seed 11 --mode stress --level raw
node tools/ki-profil.mjs node --seed 7  --mode natur  --level full
# zusätzlich für Aufrufzahlen/Heap der Vorher-Baseline:
node tools/ki-profil.mjs node --seed {3,7,11} --mode stress --level coarse --inspector
node tools/ki-profil.mjs node --seed 7 --mode natur --level coarse --inspector
npm run metrics > ../stadt-c-metrics-vorher.txt
npm run econ    > ../stadt-c-econ-vorher.txt

# Prüfung nach jedem Punkt
node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/ki-gedaechtnis.test.js \
  test/golden.test.js test/save.test.js test/ai-strategie.test.js
npm run test:quick
```

## 2. Vorher-Baseline (`stateSum` stimmt mit Profil-Handover §2 überein)

### 2.1 `ki-profil` Node, Stufe raw (Minute 20–30)

| Seed | Modus | `aiCity`/KI äußere Zeit Mittel / p95 / Max | `stateSum` min20 / min30 |
| ---: | --- | --- | --- |
| 3 | stress | 4,72 / 9,68 / 15,71 ms (n=375) | `c7738df271bc` / `ec3a32fc2972` |
| 7 | stress | 3,90 / 9,40 / 21,14 ms (n=300) | `8a2ebfcbf7b0` / `0153a0d83de9` |
| 11 | stress | 3,38 / 8,92 / 20,04 ms (n=300) | `7546e49dcf54` / `a207dd3df7ac` |
| 7 | natur, full | 8,68 / 14,83 / 22,28 ms außen; `aiCity` direkt 6,95 / 12,47 / 18,82 ms | `d0f9e70d72d4` / `db3c64cf463e` |

Zusatzwerte min25: S3 `a71a9f92554f`, S7 `0f11243f7c0f`, S11 `daa27e84dcaf`, S7 natur `4639b1df16fb`.

### 2.2 Aufrufzahlen und Heap (Stufe coarse, `--inspector`, Vorher)

| Seed | Modus | `aiCity` direkt Mittel / p95 / Max | `connectCells`/`connectPath` | `gridBfs` | Heap unter `aiCity` |
| ---: | --- | --- | ---: | ---: | ---: |
| 3 | stress | 7,60 / 19,05 / 29,88 ms | 5 144 / 5 144 | 17 962 | 2 263,3 MiB |
| 7 | stress | 3,39 / 9,99 / 26,55 ms | n. Top 15 | 3 237 | 377,4 MiB |
| 11 | stress | 3,04 / 9,48 / 27,60 ms | n. Top 15 | 2 789 | 326,1 MiB |
| 7 | natur | 7,68 / 13,76 / 20,35 ms | n. Top 15 | n. Top 15 | 1 416,8 MiB |

`metrics` und `econ` Vorher: Exit 0, keine Ausreißer (Dateien `../stadt-c-metrics-vorher.txt`, `../stadt-c-econ-vorher.txt`).

## 3. Umsetzung je Punkt (Vorher/Nachher)

### Punkt 2 – `putDepot` (`js/ai/city/airbase.js`)

- Anker `(x, y)` je `putDepot`-Aufruf über `Set` dedupliziert (erste Fundstelle in bisheriger Reihenfolge).
- Eine gemeinsame `netDist`-Vorbereitung je Aufruf (wie `aiHeliDepots`): `mainRoadReach` + `mainZone` + ein `gridBfs` über
  straßenbaubare Zellen, `maxRoad` aus Geld/Baumaterial. Kandidaten, deren optimistische Netzdistanz schon über `maxRoad`
  liegt, können `connectCells` nur mit −1 (ohne Zustandsänderung) verlassen und werden übersprungen. Kandidaten mit eigener
  Straßeninsel werden nicht vorgefiltert.
- Kein Cooldown. Ändert sich der Zustand doch (Straßen gebaut, Lager abgelehnt), werden `net` und `seen` verworfen.
- **Vorher/Nachher S3 stress (coarse+insp):** `aiCity` direkt 7,60/19,05/29,88 → 2,84/9,60/35,57 ms;
  `connectPath` 5 144 → 188, `gridBfs` 17 962 → 3 566, Heap 2 263,3 → 485,0 MiB.
  `stateSum` min20/min30 `c7738df271bc`/`ec3a32fc2972` unverändert.

### Punkt 3 – doppelte Aufrufe (`airbase.js`, `warehouse.js`, `build.js`, `roads.js`)

- **`airbase.js` L329+331 (`aiHeliDepots`):** Zwischen `connectPath(...)` und `connectCells(...)` lag nur die Prüfung
  `path === null`; `connectPath` ist eine reine Lesefunktion (nur Caches, kein `game.issue`), also liefert der zweite Aufruf
  denselben Weg. Jetzt nur noch `connectCells(...) < 0` (es enthält `connectPath`); `null` → −1, `[]` → 0, sonst gleiche
  Straßenbefehle in gleicher Reihenfolge.
- **`warehouse.js` L65+71:** Zwischen dem ersten `connectPath` und `connectCells` werden nur `path.length`, `main.store.bm` und
  `money` gelesen und verglichen (keine Mutation). Der zweite `connectPath` hätte denselben Weg geliefert; die bereits
  berechneten Straßenzellen werden mit derselben Bezahlprüfung und denselben `game.issue`-Befehlen wie in `connectCells`
  gelegt (keine zweite Suche). Bei zu wenig Baumaterial/Geld bricht die KI weiterhin **vor** dem Straßenbau ab.
- **`build.js` L44–45 (`linkSpare`):** `extendNet` nimmt den in `build.js` einmal berechneten Wert optional entgegen
  (`sparePre`). `linkSpare` wird in `build.js` nur vorgezogen, wenn `extendNet` die Hauptstadt-/Baumaterialprüfung bestehen
  würde; gibt `extendNet` `false` zurück, hat es keine Straße gebaut und keinen Stadtzustand geändert (nur Lesezugriffe und
  Sperr-/Versuchsgedächtnis), daher ist `linkSpare` für Zeile 45 nachweislich gleich und wird wiederverwendet. Baut
  `extendNet` eine Straße (`true`), wird für Zeile 45 frisch gerechnet wie bisher. Wenn Zeile 44 wegen Geld fehlt, ruft
  Zeile 45 wie bisher einmal. **Messung Seed 7 natur (coarse+insp):** `aiCity` direkt 7,68/13,76/20,35 → 7,51/13,44/19,98 ms,
  Heap 1 416,8 → 1 416,9 MiB; `linkSpare` bleibt bei 372 Aufrufen (92 Schritte mit 2×), weil in diesem Fenster `extendNet`
  bei jedem FOB-Anker tatsächlich eine Straße baut (Zustand ändert sich) – die Einsparung greift nur im nachweislich
  zustandsgleichen Fall. `stateSum` min20/min30 `d0f9e70d72d4`/`db3c64cf463e` unverändert.

### Punkt 4 – `parkSite` (`js/ai/city/park.js` L46–142)

- Die `at([x, y])`-Closure je Lage und die Array-Literale je Prüfung sind entfernt: Basisdistanz `base = oy * cols + ox`,
  Straßen-/Werkszellen über `base + p[1] * cols + p[0]`, Bahnhofsfeld über `base + y * cols + x`; `sx`/`sy` und `railOff`
  einmal je Drehung statt je Lage. Prüfreihenfolge, Koordinaten und Abbruchbedingungen sind identisch.
- **Vorher/Nachher S11 stress (coarse+insp):** `aiCity` direkt 3,04/9,48/27,60 → 3,11/9,63/24,37 ms;
  `connectPath` 49 → 49, `gridBfs` 2 789 → 2 789, Heap 326,1 → 325,9 MiB. `stateSum` min20/min30
  `7546e49dcf54`/`a207dd3df7ac` unverändert. Im Messfenster liegt `parkSite` unter den Top 15; die Änderung beseitigt
  Closures/Arrays je Prüfung, die Spitze tritt in dieser Umgebung nur selten auf.

### Punkt 5 – `outletsOf`/`keepsOutlets` (`js/ai/city/roads.js` L61, L75)

- `outletsOf` speichert die Ausgangsliste je Stadt in einer `WeakMap`, gültig nur für denselben `game.time`, dieselbe
  `roadLinked`-Maske (ändert sich mit `c.ver`/Hauptstadt), dasselbe `buildRules`, dieselben `mapRoads`/`own`/`blocked`/`rubble`-
  Referenzen und dieselben `c.ver` der übrigen Städte. Jede Abweichung (auch unklare) verwirft den Eintrag und rechnet neu.
- **Vorher/Nachher S7 natur (coarse+insp):** `aiCity` direkt 7,51/13,44/19,98 → 7,64/13,09/22,07 ms (Messrauschen),
  `outletsOf` inklusiv 345,3 → 311,4 ms, selbst 110,4 → 77,7 ms; `enemyNear`-Aufrufe 264 500 → 225 086 (weniger
  `roadFree`-Prüfungen auf Cache-Treffern), Heap 1 416,9 → 1 363,4 MiB. `connectPath`/`gridBfs` nicht in den Top 15
  (`stateSum` min20/min30 `d0f9e70d72d4`/`db3c64cf463e` unverändert).

### Punkt 6 – Takt-Cache für `totals`/`count`/`homeless` (`js/ai/city/grow.js`, `js/ai/city/need.js`)

- `growContext` legt je Wachstums-Takt einen Cache `{ ver, t, count, homeless }` an und reicht ihn an `aiNeed` weiter.
  Zwischen zwei `aiNeed`-Aufrufen innerhalb derselben Kandidatenprüfung (Großbau-Schleife bis `bigTries`, nur `skip` ändert
  sich, `workSpot`/`parkSpot`/`fitBig`/`linkField` sind reine Lesezugriffe) ändert sich kein Zustand: `totals(c)` und der
  Zellenbestand `count` werden wiederverwendet (add wird je Aufruf frisch aufaddiert), `homeless` erst bei Bedarf berechnet
  und über `??=` gecacht. `growCells` setzt `need.ver = -1` nach jeder erfolgreichen Zustandsänderung (Straßenpfad oder
  `game.issue` mit `r.ok`) und `aiNeed` akzeptiert den Cache nur bei gleichem `c.ver`; bei jeder Abweichung wird neu
  gerechnet. Nicht gecacht werden `c.stats`/Spielzustand und `homeless` über Straßen-/Gebäudebauten hinweg (dazwischen ändert
  sich `transportOf` mit `c.ver`, dann wird bewusst neu gerechnet).
- **Vorher/Nachher S11 stress (coarse+insp):** `aiCity` direkt 3,04/9,48/27,60 → 3,05/9,14/25,97 ms; `homeless`-Aufrufe
  418 → 332, `aiNeed` selbst 16,4 → 13,9 ms, `connectPath`/`gridBfs` unverändert (49/2 789 im Vorher-Profil), Heap
  326,1 → 315,7 MiB. `stateSum` min20/min30 `7546e49dcf54`/`a207dd3df7ac` unverändert.

## 4. Vorschläge mit Verhaltensänderung (nicht umgesetzt)

- `putDepot`-Cooldown bei Fehlschlag (Sperre in `mem.wait`): würde die Wiederholung in jedem Takt vermeiden, ändert aber Befehle/Spielverlauf.
- `growCells` nach erfolgreichem `aiStation`-Parkbau im selben Takt überspringen (`n = CITY.ai.perStep`): ein Takt späteres Wachstum, Verhaltensänderung.

## 5. Nicht ausgeführte Prüfungen

- Browser-Gegenmessung (`ki-profil browser`, `f6-simbench browser`) in diesem Paket nicht vorgesehen.
- `npm test` (alle, auch `[langsam]`) folgt am Ende nach Rückfrage.
