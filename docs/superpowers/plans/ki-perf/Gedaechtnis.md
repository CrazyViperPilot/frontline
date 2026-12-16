# Gedächtnis – KI-Gedächtnis bündeln (P4, ergebnisgleich)

Ziel: Das KI-Gedächtnis aus zwei Wahrheiten (Konstruktor `AI`, `restoreMemory`) in ein Register überführen, ohne das
Spielverhalten zu ändern: gleiche Befehle, gleiche Zufallsfolge, gleiche Prüfsummen, gleiche Vorgaben, Reihenfolge und
Behältertypen.

- **Branch:** `perf/gedaechtnis` (Basis `origin/perf/schutz`, Commit `32c54bc5`)
- **Code-Stand:** Commit `5db36c5f` (dieser Bericht folgt im nächsten Commit)
- **Umgebung:** Linux (WSL2), Node v24.16.0, Worktree `/home/daniel/projects/frontline-gedaechtnis`
- **Nicht angefasst:** `js/data`, `js/game/*`, `tools/*`, bestehende Referenzwerte, `SAVE_FORMAT`/`encode`, `CACHE_VERSION`

## 1. Bestandsaufnahme (vor dem Umbau)

### 1.1 Felder der KI-Instanz (51 Felder im Register)

`K` = Konstruktor `js/ai/ai.js` (Zeilen 27–80 auf `32c54bc5`), `R` = `restoreMemory` (Zeilen 226–251), alte Vorgabe =
Wert, der sich auf `32c54bc5` beim Laden eines Standes ohne dieses Feld ergab. `fehlt` heißt: Feld blieb `undefined`.

| Feld | Behälter/Typ | Init | in R vorher? | Vorgabe alt vorher | Lücke vorher |
|---|---|---|---|---|---|
| `game` | Objekt (Bindung) | K | nein (Bindung) | bleibt | keine (nie Gedächtnis) |
| `team` | Zahl (Bindung) | K | nein (Bindung) | bleibt | keine |
| `difficulty` | Text (Bindung) | K (normalisiert) | nein (Bindung) | bleibt | keine |
| `cfg` | Objekt (Stufenwerte) | K | nein (Bindung) | bleibt | keine |
| `rng` | Generator (Bindung) | K | nein (Bindung) | bleibt | keine |
| `timer` | Zahl | K | nein | fehlt | fehlt in R |
| `cityTimer` | Zahl | K | nein | fehlt (Code: `?? 0`) | fehlt in R |
| `budget` | Zahl | K | nein | fehlt | fehlt in R |
| `corridor` | Objekt/null | K | nein | fehlt | fehlt in R |
| `badSites` | Array | K | nein | fehlt | fehlt in R |
| `fobGoal` | Map | K | nein | fehlt | fehlt in R |
| `rallyAt` | Map | K | nein | fehlt | fehlt in R |
| `roles` | Map | K | nein | fehlt | fehlt in R |
| `routes` | Map | K | nein | fehlt | fehlt in R |
| `engTarget` | Map | K | nein | fehlt | fehlt in R |
| `supplyAt` | Map | K | nein | fehlt | fehlt in R |
| `memo` | Objekt | K | ja: Map/leer → `{}` | `{}` | keine |
| `airMemo` | Objekt | K | ja: leer → `{}` | `{}` | keine |
| `hadZoneFob` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `saveForScout` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `saveForFob` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `saveForResearch` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `saveForJet` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `jetSaveSince` | Zahl/null | K | ja: undefined → `null` | `null` | keine |
| `saveForGunship` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `gunSaveSince` | Zahl/null | K | ja: undefined → `null` | `null` | keine |
| `scoutHome` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `scoutHurt` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `droneHurt` | Wahrheitswert | K | nein | fehlt | fehlt in R |
| `scoutPatrolIdx` | Zahl | K | ja: undefined → `0` | `0` | keine |
| `scoutPatrolSince` | Zahl | K | ja: undefined → `0` | `0` | keine |
| `dronePatrolIdx` | Zahl | K | ja: undefined → `0` | `0` | keine |
| `dronePatrolSince` | Zahl | K | ja: undefined → `0` | `0` | keine |
| `seenFobs` | Map | K | nein | fehlt | fehlt in R |
| `seadTargets` | Map | K | ja: Nicht-Map → `new Map()` | `new Map()` | keine |
| `fallbackUntil` | Zahl | K | nein | fehlt | fehlt in R |
| `raid` | Objekt/null | K | nein | fehlt | fehlt in R |
| `flankSign` | Zahl | K | ja: undefined → `0` | `0` | keine |
| `hpRetreat` | Set | K | ja: Array → Set, sonst leer | `new Set()` | keine |
| `transports` | Map | K | ja: Nicht-Map → `new Map()` | `new Map()` | keine |
| `boardSince` | Map | K | ja: Nicht-Map → `new Map()` | `new Map()` | keine |
| `cargoSince` | Map | K | ja: Nicht-Map → `new Map()` | `new Map()` | keine |
| `lastWave` | Zahl | K | nein | fehlt | fehlt in R |
| `lastCqWave` | Zahl | K | ja: undefined → `0` | `0` | keine |
| `zoneBan` | Zahl | K | nein | fehlt | fehlt in R |
| `cityMem` | Objekt | K (`cityAiMemory()`) | ja: Defaults + Migration | Objekt | keine |
| `profile` | Text | K (`pickStyle`) | ja: falsy → `'default'` | `'default'` | keine |
| `strat` | Objekt | K (`stratMemory`) | ja: fehlt → neu, `alarm`/`fobWaveAt` | Objekt (sofortige Bewertung) | keine |
| `crewSent` | Map | Bedarf `army/build.js:474` (`crewTowers`) | nein | fehlt (Code: `??= new Map()`) | fehlt in K **und** R |
| `reconIdx` | Zahl | Bedarf `army/air.js:482` (`recon`) | nein | fehlt (Code: `?? -1`) | fehlt in K **und** R |
| `droneHome` | Wahrheitswert | Bedarf `army/scouts.js:226/230` (`drone`) | nein | fehlt (falsy) | fehlt in K **und** R |

**Summe der Lücken vorher:** 25 Zustandsfelder aus dem Konstruktor fehlten in `restoreMemory` (`timer`, `cityTimer`,
`budget`, `corridor`, `badSites`, `fobGoal`, `rallyAt`, `roles`, `routes`, `engTarget`, `supplyAt`, `hadZoneFob`,
`saveForScout`, `saveForFob`, `saveForResearch`, `saveForJet`, `saveForGunship`, `scoutHome`, `scoutHurt`, `droneHurt`,
`seenFobs`, `fallbackUntil`, `raid`, `lastWave`, `zoneBan`; ohne die 5 Bindungsfelder `game`, `team`, `difficulty`, `cfg`,
`rng`). Drei Bedarfsfelder standen in keinem von beiden. Ein weiteres Feld fehlte in der Stadt-Fabrik (siehe 1.2).

### 1.2 Felder der Stadt-Buchhaltung `cityMem` (20 Felder)

Fabrik `cityAiMemory()` in `js/ai/city/common.js:56–79` (19 Felder); `restoreMemory` mischt die Fabrik mit dem gespeicherten
Objekt, löscht die alten Sperrfelder `importNext`, `defendAt`, `parkFail`, `linkFail`, `laneFail`, setzt `importAt`
undefined → `null` und ersetzt ein nicht-Array `digCells` durch `[]`.

| Feld | Typ | Vorgabe | Init/Wiederherstellung | Schreiber (Auswahl) |
|---|---|---|---|---|
| `turn` | Zahl | `0` | Fabrik / Mischung | `city/build.js` |
| `raidTimer` | Zahl | `0` | Fabrik / Mischung | `city/raid.js` |
| `importBad` | Zahl | `0` | Fabrik / Mischung | `city/station.js` |
| `importAt` | Zahl/null | `null` | Fabrik / Mischung + undefined → null | `city/station.js` |
| `steelWant` | Objekt/null | `null` | Fabrik / Mischung | `army/produce.js` |
| `laneHot` | Objekt | `{}` | Fabrik / Mischung | `city/roads.js` |
| `parkKeep` | Objekt | `{}` | Fabrik / Mischung | `city/station.js` |
| `wait` | Objekt | `{}` | Fabrik / Mischung | `city/station.js`, `warehouse.js`, `raid.js` |
| `parkWait` | Objekt | `{}` | Fabrik / Mischung | `city/grow.js` |
| `linkWait` | Objekt | `{}` | Fabrik / Mischung | `city/roads.js` |
| `laneWait` | Objekt | `{}` | Fabrik / Mischung | `city/roads.js` |
| `exploreAt` | Objekt/null | `null` | Fabrik / Mischung | `city/airbase.js`, `warehouse.js`, `army/scouts.js` |
| `airportSave` | Wahrheitswert | `false` | Fabrik / Mischung | `city/airbase.js`, `city/build.js` |
| `airportSaveSince` | Zahl/null | `null` | Fabrik / Mischung | `city/airbase.js` |
| `jetSave` | Wahrheitswert | `false` | Fabrik / Mischung | `army/air.js` |
| `gunSave` | Wahrheitswert | `false` | Fabrik / Mischung | `army/air.js` |
| `growFail` | Zahl | `0` | Fabrik / Mischung | `city/grow.js` |
| `digCells` | Array | `[]` | Fabrik / Mischung + Nicht-Array → `[]` | `city/grow.js`, `army/build.js` |
| `raidRoadCount` | Zahl | `0` | Fabrik / Mischung | `city/raid.js` |
| `fleet` | Zahl/undefined | fehlt (Code: `?? 1`) | **nur** `think()` mit Strategie (`ai.js:101`) | `ai.js` (gelesen in `city/build.js`) |

**Lücke:** `fleet` fehlt in `cityAiMemory()` und in `restoreMemory`; ein Stand ohne `fleet` bleibt dort bis zum nächsten
Stadt-Takt mit Strategie ohne Feld (Leser nutzt `?? 1`). Nicht korrigiert (Verhalten).

### 1.3 Felder der Strategie `strat` (7 Felder)

Fabrik `stratMemory()` in `js/ai/strategy.js:63`; `restoreMemory` legt bei fehlendem `strat` ein neues mit
`next = game.time` an und ergänzt `alarm = false` sowie `fobWaveAt = null`.

| Feld | Typ | Vorgabe | Schreiber |
|---|---|---|---|
| `goal` | Text | `STRAT_START` | `strategize` |
| `target` | Objekt/null | `null` | `strategize` |
| `since` | Zahl | `0` | `strategize` |
| `next` | Zahl | `0` (Laden: `game.time`) | `strategize` |
| `prio` | Objekt/null | `null` | `strategize` |
| `alarm` | Wahrheitswert | `false` | `strategize` |
| `fobWaveAt` | Zahl/null | `null` | `army/combat.js` |

## 2. Entscheidungen und Umbau

1. **Register `js/ai/memory.js`:** `AI_MEMORY` listet alle 51 Felder der KI-Instanz in der bisherigen Konstruktor-Reihenfolge
   (Name, Vorgabe-Fabrik `make(ctx)`, Wiederherstellung `restore(ai, ctx, e)`, `lazy` für Bedarfsfelder). Dazu kommen
   `CITY_MEMORY` (20) und `STRAT_MEMORY` (7) als Register der verschachtelten Felder. Exporte: `AI_MEMORY`, `CITY_MEMORY`,
   `STRAT_MEMORY`, `freshMemory`, `migrateMemory`. Kein Import der Klasse `AI`, kein Zyklus.
2. **Konstruktor:** `Object.assign(this, freshMemory(game, team, difficulty, profile))`. Fabriken erzeugen je Team neue
   Objekte, Arrays, Maps und Sets; `game` und `cfg` sind absichtlich gemeinsame Bindungs-/Datenobjekte. Reihenfolge,
   Vorgaben, Behältertypen und der Zeitpunkt des `pickStyle`-Zufallszugs (vor `game.issue(setDifficulty)`) sind unverändert.
3. **`restoreMemory`:** ruft `migrateMemory(this)` und bindet danach wie bisher `bindAi`. Die 18 bisherigen Felder behalten
   ihre exakten Sonderregeln (memo Map → Tabelle, `hpRetreat` Array → Set, Map-Prüfungen, `jetSaveSince`/`gunSaveSince`/
   Patrouillen/`flankSign`/`lastCqWave` undefined → Standard, `cityMem`-Mischung mit Altfeldern/`importAt`/`digCells`,
   `strat` mit `next = game.time` und `alarm`/`fobWaveAt`, `profile` → `'default'`). Die 25 bisher fehlenden
   Zustandsfelder erhalten beim Fehlen die Konstruktor-Vorgabe aus derselben Fabrik. Bindungsfelder werden nie
   überschrieben. Vorhandene Werte bleiben unangetastet (Prüfung nur auf `undefined` bzw. die bisherigen Typregeln).
4. **Bedarfsfelder bleiben Bedarfsfelder:** `crewSent`, `reconIdx`, `droneHome` stehen im Register (`lazy: true`), werden
   aber im Konstruktor und in `restoreMemory` nicht angelegt. Das erhält Gedächtnis-Digest, Feldform (Schutz-Test
   „Älterer Stand“) und Spielstand bitgleich; die `??`-Leser im Code bleiben unverändert. Ebenso bleibt `cityMem.fleet`
   außerhalb der Stadt-Fabrik (eigener Registereintrag mit `lazy: true`, nicht in `cityAiMemory`).
5. **Keine Änderung an Format/Daten/Altdateien:** `encode`/`SAVE_FORMAT` unberührt; `js/ai/memory.js` in `sw.js` unter
   `ASSETS` eingetragen; `js/ai/CLAUDE.md` um eine Zeile ergänzt und auf 4 091 Bytes gekürzt (Grenze 4 096); Symbol-Index
   mit `npm run index` neu erzeugt; Änderungseintrag `docs/changes/ki-gedaechtnis.md`.

## 3. Testergebnisse

| Befehl | Ergebnis |
|---|---|
| `node --test --test-reporter=spec test/ki-gedaechtnis.test.js test/cooldown.test.js` | 10/10 grün (4 neue Gedächtnis-Tests, 6 bestehende Cooldown-/Restore-Tests) |
| `npm run test:quick` | 45/45 grün |
| `node --test --test-reporter=dot test/imports.test.js test/ki-gedaechtnis.test.js` | grün (Importgraph ohne Zyklus, neue Tests) |
| `node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/save.test.js test/golden.test.js test/ki-gedaechtnis.test.js` | 36/36 grün, Exit 0 |
| `npm test` (alle, auch `[langsam]`) | 1561 Tests: 1551 bestanden, 10 übersprungen, 0 Fehler, Exit 0; 162 s Wandzeit |

Neuer Test `test/ki-gedaechtnis.test.js` (4 Tests, zusammen unter 2 s, keine Zeitgrenzen): Register deckt alle Felder nach
einigen Denkschritten (inkl. `cityMem`/`strat`), Fabriken trennen die Teams (keine geteilten Behälter), `restoreMemory`
setzt je Feld die Vorgabe (Bindungs-/Bedarfsfelder bleiben unangetastet) und migriert die alten Formen.

## 4. Kennzahlen (`npm run metrics`)

- Vorher: `../gedaechtnis-metrics-vorher.txt` (unveränderter Stand `32c54bc5`)
- Nachher: `../gedaechtnis-metrics-nachher.txt` (Code-Stand `5db36c5f`)
- Vergleich: Alle Seed-Zeilen, Strategie-Zeilen, Summen und die KI-Abdeckung sind **identisch**; `diff` zeigt nur die
  Laufzeitangabe im Kopf (`10 s` vorher, `11 s` nachher). Keine inhaltliche Abweichung.

## 5. Befunde (nicht korrigiert, wie heute belassen)

1. **`cityTimer` wird auf 0 gesetzt statt um den Takt verringert** (`ai.js` `think`), der Rest verfällt; `prio('city')` ist
   in den Referenzpartien immer 1. Bestehender Befund aus „Grenzen“/„Schutz“ §8, unverändert.
2. **Drei Bedarfsfelder fehlen in Konstruktor und `restoreMemory`:** `crewSent` (`army/build.js`, `crewTowers`),
   `reconIdx` (`army/air.js`, `recon`), `droneHome` (`army/scouts.js`, `drone`). Sie entstehen erst bei Bedarf und werden
   im Code mit `??` gelesen; jetzt im Register als `lazy` dokumentiert, nicht initialisiert/restauriert. Der Kommentar in
   `army/build.js:474` („nicht im Spielstand“) bleibt inhaltlich falsch: `core/snapshot.js` speichert `crewSent`, sobald
   es existiert.
3. **`cityMem.fleet` fehlt in `cityAiMemory()` und `restoreMemory`:** wird nur in `think()` bei genutzter Strategie
   gesetzt; vorher liest `aiCity` mit `?? 1`. Als `lazy` im Register geführt, Verhalten unverändert.
4. **Bisher nicht wiederhergestellte Zustandsfelder:** Für die 25 oben markierten Felder bedeutete ein fehlendes Feld in
   einem sehr alten/teilweisen Stand bisher `undefined` (bei einigen Feldern drohte ein Laufzeitfehler oder ein falscher
   Startwert). Das Register setzt dort jetzt die bisherige Konstruktor-Vorgabe. Alle geprüften Schutz-Stände enthalten
   diese Felder bereits; die Referenzspuren und Ladetests bleiben unverändert grün.

## 6. Nicht ausgeführte Prüfungen

- Alle vorgeschriebenen Prüfungen wurden ausgeführt, einschließlich `npm test` (alle, auch `[langsam]`).
- `npm run econ`, `npm run smoke`, `f6-cityperf` und Browser-Rundgang sind nicht Teil dieses Pakets (keine Wirtschafts-,
  Darstellungs- oder Leistungsänderung; `metrics` und die Schutzspuren decken die Ergebnisgleichheit ab).
- Push auf `origin/perf/gedaechtnis`: Der erste Push-Versuch scheiterte an fehlender HTTPS-Anmeldung in dieser Umgebung
  (`could not read Username for 'https://github.com'`); der Commit liegt lokal auf `perf/gedaechtnis`.
