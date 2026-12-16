# Stadt-C – Hotspots der Stadt-KI beseitigen (bitgenau)

Ziel: `putDepot`, `parkSite`, `outletsOf`/`keepsOutlets`, doppelte Aufrufe und Takt-Caches in `js/ai/city/**` beschleunigen, ohne
Verhalten zu ändern: gleiche `stateSum`, gleiche Befehle in gleicher Reihenfolge, gleiche RNG-Folge. Keine Änderung an
`js/game/**`, `js/ai/think/**`, `js/ai/memory.js`, Referenzwerten, Balance oder Speicherformat.

- **Branch:** `perf/stadt-c` (Basis `origin/perf/schnitt`, `760b15e5`), Worktree `/home/daniel/projects/frontline-stadt-c`
- **Commits:** `c8142ed4` Werkzeuge; `ea1fd976` Punkt 2; `e4d0c451` Punkt 3; `c81a8831` Punkt 4; `1f97c07c` Punkt 5;
  `4bbc8898` Punkt 6; Abschluss-Commit mit diesem Bericht/Übergabe
- **Umgebung:** Linux (WSL2), Node v24.16.0. Vorher- und Nachher-Messung jeweils nach Rückfrage bei Daniel auf ruhigem Rechner;
  die Nachher-Läufe `metrics`/`econ` hatten einen höheren Laufzeitkopf (19 s statt 10 s, 59 s statt 28 s), Inhalt identisch.
- **Stand:** Alle Punkte 2–6 umgesetzt, geprüft, gemessen und gepusht.

## 1. Befehle

```sh
# Vorher (Stand 760b15e5 + Werkzeuge c8142ed4)
node tools/ki-profil.mjs node --seed 3  --mode stress --level raw
node tools/ki-profil.mjs node --seed 7  --mode stress --level raw
node tools/ki-profil.mjs node --seed 11 --mode stress --level raw
node tools/ki-profil.mjs node --seed 7  --mode natur  --level full
# zusätzlich für Aufrufzahlen/Heap: --level coarse --inspector (--json) je Seed stress und Seed 7 natur
npm run metrics > ../stadt-c-metrics-vorher.txt
npm run econ    > ../stadt-c-econ-vorher.txt

# Prüfung nach jedem Punkt
node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/ki-gedaechtnis.test.js \
  test/golden.test.js test/save.test.js test/ai-strategie.test.js
npm run test:quick

# Nachher (Stand 4bbc8898)
# dieselben vier ki-profil-Läufe (raw S3/S7/S11 stress, S7 natur full), coarse+inspector+json je Seed
npm run metrics > ../stadt-c-metrics-nachher.txt
npm run econ    > ../stadt-c-econ-nachher.txt
npm test
```

## 2. stateSum-Tabelle (Tick 24000 / 30000 / 36000)

`stateSum` bei Minute 20 / 25 / 30 (Ticks 24000 / 30000 / 36000), Vorher = Nachher und identisch mit Profil-Handover §2:

| Seed | Modus | min20 (Tick 24000) | min25 (30000) | min30 (36000) | Vorher = Nachher |
| ---: | --- | --- | --- | --- | :---: |
| 3 | stress | `c7738df271bc` | `a71a9f92554f` | `ec3a32fc2972` | ja |
| 7 | stress | `8a2ebfcbf7b0` | `0f11243f7c0f` | `0153a0d83de9` | ja |
| 11 | stress | `7546e49dcf54` | `daa27e84dcaf` | `a207dd3df7ac` | ja |
| 7 | natur | `d0f9e70d72d4` | `4639b1df16fb` | `db3c64cf463e` | ja |

## 3. Messwerte Vorher/Nachher

### 3.1 `ki-profil` Node, Stufe raw bzw. voll (Minute 20–30)

| Seed | Modus | Vorher `aiCity`/KI äußere Zeit Mittel / p95 / Max | Nachher Mittel / p95 / Max | Heap (coarse+insp) vorher → nachher |
| ---: | --- | --- | --- | --- |
| 3 | stress raw | 4,72 / 9,68 / 15,71 ms (n=375) | 2,48 / 4,97 / 8,63 ms | 2 263,3 → 470,7 MiB |
| 7 | stress raw | 3,90 / 9,40 / 21,14 ms (n=300) | 3,69 / 8,88 / 19,13 ms | 377,4 → 361,6 MiB |
| 11 | stress raw | 3,38 / 8,92 / 20,04 ms (n=300) | 3,29 / 8,50 / 18,32 ms | 326,1 → 318,5 MiB |
| 7 | natur full | außen 8,68 / 14,83 / 22,28 ms; direkt 6,95 / 12,47 / 18,82 ms | außen 8,24 / 13,79 / 22,05 ms; direkt 6,54 / 11,10 / 18,71 ms | 1 416,8 → 1 346,6 MiB |

### 3.2 Aufrufzahlen (Stufe coarse+inspector, gleiche Fenster)

| Seed | Modus | `connectPath` vorher → nachher | `gridBfs` vorher → nachher | `outletsOf` vorher → nachher |
| ---: | --- | --- | --- | --- |
| 3 | stress | 5 144 → 188 | 17 962 → 3 566 | 394 → 394 |
| 7 | stress | 48 → 48 | 3 237 → 3 237 | 494 → 494 |
| 11 | stress | 49 → 49 | 2 789 → 2 789 | 346 → 346 |
| 7 | natur | 35 → 35 | 3 997 → 3 997 | 766 → 766 |

Hinweis: `outletsOf` wird weiterhin je Aufruf betreten; der Takt-Cache spart die Vollraster-/`roadFree`-Arbeit bei
unverändertem Zustand (siehe 4.5). Die Nachher-Messung Seed 7 natur (coarse) lief unter Last (direkt 9,68/19,58/35,19 ms);
für die Zeitbewertung gilt der saubere raw/full-Lauf in 3.1.

## 4. Umsetzung je Punkt (mit Vorher/Nachher)

### Punkt 2 – `putDepot` (`js/ai/city/airbase.js`, Commit `ea1fd976`)

- Anker `(x, y)` je `putDepot`-Aufruf über `Set` dedupliziert (erste Fundstelle in bisheriger Reihenfolge).
- Eine gemeinsame `netDist`-Vorbereitung je Aufruf (wie `aiHeliDepots`): `mainRoadReach` + `mainZone` + ein `gridBfs` über
  straßenbaubare Zellen, `maxRoad` aus Geld/Baumaterial. Kandidaten, deren optimistische Netzdistanz schon über `maxRoad`
  liegt, können `connectCells` nur mit −1 (ohne Zustandsänderung) verlassen und werden übersprungen. Kandidaten mit eigener
  Straßeninsel werden nicht vorgefiltert. Kein Cooldown. Ändert sich der Zustand doch (Straßen gebaut, Lager abgelehnt),
  werden `net` und `seen` verworfen.
- **S3 stress (coarse+insp):** `aiCity` direkt 7,60/19,05/29,88 → 2,84/9,60/35,57 ms (Nachher-Lauf mit einer
  `aiConnect`-Spitze); `connectPath` 5 144 → 188, `gridBfs` 17 962 → 3 566, Heap 2 263,3 → 485,0 MiB.
  `stateSum` unverändert.

### Punkt 3 – doppelte Aufrufe (`airbase.js`, `warehouse.js`, `build.js`, `roads.js`, Commit `e4d0c451`)

- **`airbase.js` L329+331 (`aiHeliDepots`):** Zwischen `connectPath` und `connectCells` lag nur `path === null`; `connectPath`
  ist eine reine Lesefunktion (nur Caches, kein `game.issue`), der zweite Aufruf liefert denselben Weg. Jetzt nur noch
  `connectCells(...) < 0` (enthält `connectPath`): `null` → −1, `[]` → 0, sonst gleiche Befehle/Reihenfolge.
- **`warehouse.js` L65+71:** Zwischen erstem `connectPath` und `connectCells` werden nur `path.length`, `main.store.bm` und
  `money` gelesen/verglichen (keine Mutation); der zweite `connectPath` hätte denselben Weg geliefert. Die bereits
  berechneten Straßenzellen werden mit derselben Bezahlprüfung und denselben `game.issue`-Befehlen wie in `connectCells`
  gelegt (keine zweite Suche). Bei zu wenig Baumaterial/Geld bricht die KI weiterhin vor dem Straßenbau ab.
- **`build.js` L44–45 (`linkSpare`):** `extendNet` nimmt den einmal in `build.js` berechneten Wert optional entgegen
  (`sparePre`). `linkSpare` wird nur vorgezogen, wenn `extendNet` die Hauptstadt-/Baumaterialprüfung bestehen würde; gibt
  `extendNet` `false` zurück, hat es keine Straße gebaut und keinen Stadtzustand geändert (nur Lesezugriffe, Sperr-/
  Versuchsgedächtnis), daher ist `linkSpare` für Zeile 45 nachweislich gleich und wird wiederverwendet. Baut `extendNet`
  eine Straße (`true`), wird für Zeile 45 frisch gerechnet wie bisher; fehlt Zeile 44 wegen Geld, ruft Zeile 45 wie bisher
  einmal. Im Fenster Seed 7 natur bleibt die Aufrufzahl 372 (92 Schritte mit 2×), weil `extendNet` dort bei jedem FOB-Anker
  tatsächlich eine Straße baut; die Einsparung greift im nachweislich zustandsgleichen Fall.
- **S7 natur (coarse+insp):** `aiCity` direkt 7,68/13,76/20,35 → 7,51/13,44/19,98 ms; `connectPath` 35 → 35,
  `gridBfs` 3 997 → 3 997, Heap 1 416,8 → 1 416,9 MiB. `stateSum` unverändert.

### Punkt 4 – `parkSite` (`js/ai/city/park.js` L46–142, Commit `c81a8831`)

- Die `at([x, y])`-Closure je Lage und die Array-Literale je Prüfung sind entfernt: Basisdistanz `base = oy * cols + ox`,
  Straßen-/Werkszellen über `base + p[1] * cols + p[0]`, Bahnhofsfeld über `base + y * cols + x`; `sx`/`sy` und `railOff`
  einmal je Drehung statt je Lage. Prüfreihenfolge, Koordinaten und Abbruchbedingungen sind identisch.
- **S11 stress (coarse+insp):** `aiCity` direkt 3,04/9,48/27,60 → 3,11/9,63/24,37 ms; `connectPath` 49 → 49,
  `gridBfs` 2 789 → 2 789, Heap 326,1 → 325,9 MiB. `stateSum` unverändert.

### Punkt 5 – `outletsOf`/`keepsOutlets` (`js/ai/city/roads.js` L61, L75, Commit `1f97c07c`)

- `outletsOf` speichert die Ausgangsliste je Stadt in einer `WeakMap`, gültig nur für denselben `game.time`, dieselbe
  `roadLinked`-Maske (ändert sich mit `c.ver`/Hauptstadt), dasselbe `buildRules`, dieselben `mapRoads`/`own`/`blocked`/`rubble`-
  Referenzen und dieselben `c.ver` der übrigen Städte. Jede Abweichung (auch unklare) verwirft den Eintrag und rechnet neu.
- **S7 natur (coarse+insp):** `aiCity` direkt 7,51/13,44/19,98 → 7,64/13,09/22,07 ms (Messrauschen); `connectPath` 35 → 35,
  `gridBfs` 3 997 → 3 997; `outletsOf` inklusiv 345,3 → 311,4 ms, selbst 110,4 → 77,7 ms; `enemyNear`-Aufrufe
  264 500 → 225 086 (weniger `roadFree`-Prüfungen auf Cache-Treffern), Heap 1 416,9 → 1 363,4 MiB. `stateSum` unverändert.

### Punkt 6 – Takt-Cache `totals`/`count`/`homeless` (`grow.js`, `need.js`, Commit `4bbc8898`)

- `growContext` legt je Wachstums-Takt einen Cache `{ ver, t, count, homeless }` an und reicht ihn an `aiNeed` weiter.
  Zwischen zwei `aiNeed`-Aufrufen innerhalb derselben Kandidatenprüfung (Großbau-Schleife bis `bigTries`, nur `skip` ändert
  sich, `workSpot`/`parkSpot`/`fitBig`/`linkField` sind reine Lesezugriffe) ändert sich kein Zustand: `totals(c)` und der
  Zellenbestand `count` werden wiederverwendet (add wird je Aufruf frisch aufaddiert), `homeless` erst bei Bedarf berechnet
  und über `??=` gecacht. `growCells` setzt `need.ver = -1` nach jeder erfolgreichen Zustandsänderung (Straßenpfad oder
  `game.issue` mit `r.ok`), `aiNeed` akzeptiert den Cache nur bei gleichem `c.ver`; bei jeder Abweichung wird neu gerechnet.
  `c.stats`/Spielzustand und `homeless` über Straßen-/Gebäudebauten hinweg werden bewusst nicht gecacht (dazwischen ändert
  sich `transportOf` mit `c.ver`).
- **S11 stress (coarse+insp):** `aiCity` direkt 3,04/9,48/27,60 → 3,05/9,14/25,97 ms; `homeless`-Aufrufe 418 → 332,
  `aiNeed` selbst 16,4 → 13,9 ms, `connectPath` 49 → 49, `gridBfs` 2 789 → 2 789, Heap 326,1 → 315,7 MiB.
  `stateSum` unverändert.

## 5. `metrics` und `econ`

`npm run metrics` und `npm run econ` Vorher/Nachher: Exit 0, inhaltlich identisch (nach Entfernen des Laufzeitkopfs
bytegleich: `metrics` „10 s“ → „19 s“, `econ` „28 s“ → „59 s“; Kennzahlen, Strategiezeilen, Summen, Abdeckung, Perioden,
Kassenbuch und Lagerbänder unverändert).

## 6. Prüfungen

- Nach jedem Punkt: Schutz-Tests (`ki-ablauf`, `ki-ablauf-spur`, `ki-gedaechtnis`, `golden`, `save`, `ai-strategie`) und
  `npm run test:quick` grün (45/45).
- `npm test` (alle, auch `[langsam]`): 1561 Tests, 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0 (298,7 s).
- `stateSum` Tick 24000/36000 (und 30000) für Seeds 3/7/11 `stress` sowie Seed 7 `natur` identisch mit Vorher/Handover.

## 7. Vorschläge mit Verhaltensänderung (nicht umgesetzt)

- **`putDepot`-Cooldown** bei Fehlschlag (Sperre in `mem.wait`): würde die Wiederholung in jedem Takt vermeiden, ändert aber
  Befehle/Spielverlauf (nicht umgesetzt, Auftrag sagt ausdrücklich kein Cooldown).
- **`growCells`-Skip nach erfolgreichem `aiStation`-Parkbau** im selben Takt (`n = CITY.ai.perStep`): ein Takt späteres
  Wachstum, Verhaltensänderung (nicht umgesetzt).

## 8. Nicht ausgeführte Prüfungen

- Keine der vorgeschriebenen Prüfungen ausgelassen; Browser-Gegenmessung (`ki-profil browser`, `f6-simbench browser`) ist
  nicht Teil dieses Pakets und wurde nicht ausgeführt.
