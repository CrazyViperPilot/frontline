# Schnitt – AI.think in Phasen gliedern (P5, ergebnisgleich)

Ziel: `AI.think()` in klar gekapselte, synchron in fester Reihenfolge laufende Phasen gliedern, ohne das Verhalten zu ändern.
Gleiche Befehle in gleicher Reihenfolge, gleiche RNG-Folge, gleiche Prüfsummen, gleicher Takt. Reine Strukturänderung.

- **Branch:** `perf/schnitt` (Basis `origin/perf/gedaechtnis`, Commit `7cfc9508`)
- **Code-Stand:** Commit `0868e902` (Phasenmodule, `PHASES` eingefroren, `think()` synchron); Bericht/Übergabe folgen im Doku-Commit
- **Umgebung:** Linux (WSL2), Node v24.16.0, Worktree `/home/daniel/projects/frontline-schnitt`

## 1. Heutige Abfolge in `AI.think` (`js/ai/ai.js:41–107`)

Vorbedingung außerhalb von `think()`: `AI.update(dt)` (`js/ai/ai.js:33–39`) prüft Ausgeschiedene/Sieger, addiert `timer += dt`,
kehrt unter `cfg.think` zurück, zieht `timer -= cfg.think` ab und ruft `think()`. Kein RNG, keine Befehle.

| # | Phase | Ort | liest | schreibt | RNG | Befehle |
|---|---|---|---|---|---|---|
| 1 | Takt/Timer + Sperren | `ai.js:42–43` | `memo`, `game.time`, `cfg.think`, `cityTimer` | `memo` (abgelaufene Sperren entfernt durch `prune`), `cityTimer += cfg.think` | – | – |
| 2 | Stadtwehr | `ai.js:44–45`: `aiRaid(...)`, `aiDefend(...)` (Modulfunktionen `city/raid.js:66`, `:131`) | `game`, `city`, `cityMem`, `difficulty`, `cfg.think` | `cityMem.raidTimer`, `cityMem.raidRoadCount` (`aiRaid`), `cityMem.wait.defend` (`aiDefend`) | – | `game.issue` in `city/raid.js` (3 Stellen: `shellRoad`, `attackMove`) |
| 3 | Stadt-KI | `ai.js:46–50`: Schwelle `cityTimer >= CITY.ai.interval[difficulty] / this.prio('city')`, dann `cityTimer = 0`, bei Strategie `cityMem.fleet = this.prio('fleet')`, `aiCity(...)` (`city/build.js:17`) | `cityTimer`, `difficulty`, `CITY.ai.interval`, `prio('city')` (Strategie des **vorigen** Denkschritts), `usesStrategy()`, `prio('fleet')`; `aiCity` liest Stadt, Kasse, `cityMem`, `transportOf`, `buildAllowed`, `enemyNear` | nur bei Takt: `cityTimer = 0` (Rest verfällt – Befund, bleibt unverändert), ggf. `cityMem.fleet`; `aiCity` schreibt `cityMem.*` und über Befehle Stadtzellen/Kasse/Markt | – (kein `rng` in `city/*.js`) | `aiCity` über `game.issue` (Stadtzellen, Markt, Einfuhr, Bahnhof, Flughafen, Straßen) |
| 4 | Lagebild | `ai.js:51`, Methode `snapshot()` `ai.js:111–161` | `game.buildings`, `game.units`, `game.sees`, `game.zone`, `game.map.spawns`, `cityTrainers`, `pickupWorks`, Konstanten (`DEF_RANGE`, `ALARM_TIME`, `ZONE_FOB_R`, `ZONE_FOB_SLACK`) | **`this.corridor`** (`ai.js:125`); Rückgabe `s` (eigene Gebäude/Einheiten, Fobs, Gegner in Sicht, `alarm`, sortierte Listen u. a.) | – | – |
| 5 | Strategie | `ai.js:52`, `strategize(s)` (`strategy.js:193–213`) | `s`, `usesStrategy()`, `strat`, `seenFobs`, `seadTargets`, `game` (Zeit, Teams, Stadt, Zone/Flaggen), `cfg`, `profile`, `fobCap()` | `strat.alarm`, `strat.next`, `strat.goal`, `strat.since`, `strat.prio`, `strat.target`; `strat.fobWaveAt` nicht hier | `this.rng.next()` **6×** je Neubewertung (eine je `STRAT_GOAL_KEYS` in `stratScores`, `strategy.js:126–136`); ereignisabhängig | – |
| 6 | Vorbereitung Fachmethoden | `ai.js:53–55` | `s.zoneFob`, `hadZoneFob`, `game.time`, `MAX_PLACE`, `ZONE_BAN` | `budget = MAX_PLACE`, ggf. `zoneBan = game.time + ZONE_BAN`, `hadZoneFob = !!s.zoneFob` | – | – |
| 7 | Fachmethoden (51, feste Reihenfolge) | `ai.js:56–106` | `s`, `game`, Gedächtnisfelder, `cityMem`, `corridor`, `budget`, `prio(key)` (Werte aus Phase 5) | `memo`/`airMemo`, `budget`, `saveFor*`, `hpRetreat`, `transports`, Rollen/Routen, `seenFobs`, `seadTargets`, `raid`, `lastWave`, `crewSent`, `cityMem.*` usw. | `retreat`: `this.rng.next()` je Gruppe mit FOB (`retreat.js:91`); `army` (klassisch): `this.rng.next()` für geklumpte Einheiten (`combat.js:264`); `minelay`: `game.rng` in `minePoint` (bis `MINE_TRIES` × 2 Züge je Pionier, `mines.js:146–174`); sonst – | alle über `game.issue` (Aufrufstellen in `js/ai/army/*.js`, u. a. `air` 9, `artillery` 8, `build` 18, `combat` 7, `conquest` 6, `cover` 4, `housefight` 5, `logistics` 10, `micro` 7, `mines` 2, `produce` 5, `retreat` 9, `scouts` 7, `transport` 14, `waves` 5) |

Reihenfolge und Gruppen der 51 Fachmethoden (wie `PHASES` in `test/kiablaufhelp.js`):

1. **Sicherheit:** `manageTransports`, `defend`, `retreat`, `fallBack`, `useAbilities`
2. **Investition (Geld):** `expand`, `updateSead`, `scout`, `replaceCommander`, `research`, `gunships`, `gunshipOps`, `jets`, `recon`, `produce`, `paratroops`
3. **Feuer:** `artillery`, `artilleryFire`, `shellEnemyRoads`
4. **Bauen:** `buildDefense`, `buildWall`, `fortify`, `crewTowers`, `buildDrill`, `manageDrills`, `drone`, `kamikaze`, `sappers`, `minesweep`, `minelay`, `rebuildBridges`, `bridgeLayers`, `repairRoads`, `excavators`, `manageEngineers`
5. **Logistik:** `manageTrucks`, `rally`
6. **Häuser:** `ungarrisonSmart`, `garrisonZone`, `stormHouses`, `fortifyHouses` (Aufruf ohne `s`)
7. **Armee:** `army` bzw. `conquestArmy` (`this[this.game.mode.aiArmy](s)`, `modes.js:45`), `heliAssault`, `focusFire`, `clearEnemyProps`, `sniperMicro`
8. **Nachlauf:** `digIn`, `takeCover`, `engineerFieldworks`, `guardCommander`, `collectCrates`

Nicht verändern: `fortifyHouses` wird weiterhin ohne `s` gerufen; `army` bleibt dynamisch über `game.mode.aiArmy`; `this.prio('city')`
und `this.prio('fleet')` werden weiter **vor** `strategize` gelesen; `cityTimer` wird bei Takt weiter auf `0` gesetzt (nicht verringert).
Die ausführliche R/W-/Befehls-/RNG-Tabelle je Fachmethode steht in `Grenzen.md` §2.3 und bleibt Referenz.

## 2. Aufzeichner (`test/kiablaufhelp.js`) und seine Hüllen

`install()` umhüllt **einmal auf `AI.prototype`** (nie auf Instanzen) und `Game.prototype.issue`:

- `AI.prototype.think`, `AI.prototype.prio`, `AI.prototype.snapshot`, `AI.prototype.strategize`
- alle 51 Namen aus `PHASES` (50 ohne `army`) sowie `army` und `conquestArmy` (beide werden als Phase `army` beschriftet) –
  also `manageTransports`, `defend`, `retreat`, `fallBack`, `useAbilities`, `expand`, `updateSead`, `scout`, `replaceCommander`,
  `research`, `gunships`, `gunshipOps`, `jets`, `recon`, `produce`, `paratroops`, `artillery`, `artilleryFire`, `shellEnemyRoads`,
  `buildDefense`, `buildWall`, `fortify`, `crewTowers`, `buildDrill`, `manageDrills`, `drone`, `kamikaze`, `sappers`, `minesweep`,
  `minelay`, `rebuildBridges`, `bridgeLayers`, `repairRoads`, `excavators`, `manageEngineers`, `manageTrucks`, `rally`,
  `ungarrisonSmart`, `garrisonZone`, `stormHouses`, `fortifyHouses`, `army`, `conquestArmy`, `heliAssault`, `focusFire`,
  `clearEnemyProps`, `sniperMicro`, `digIn`, `takeCover`, `engineerFieldworks`, `guardCommander`, `collectCrates`
- `Game.prototype.issue` (Befehle mit Phase, Tiefe, Digest, Ergebnis)

So greifen die Hüllen nach dem Umbau weiter (bevorzugt, kein Eingriff in `test/kiablaufhelp.js` nötig):

- Alle genannten Methodennamen bleiben auf `AI.prototype` (bestehendes `Object.assign(AI.prototype, …)` in `ai.js:179` bleibt).
- Die Phasentabelle ruft die Fachmethoden als `ai[phase.key](ctx.s)` auf (dynamische Armee-Methode als
  `ai[ai.game.mode.aiArmy](ctx.s)`, `fortifyHouses` ohne Argument). Damit läuft jede Methode durch ihre Prototyp-Hülle, die
  äußerste Methode setzt `f.method`/`f.phase` und `f.order`, verschachtelte Aufrufe (`updateSead` in `artillery`/`scout`) werden
  wie heute ignoriert.
- `snapshot()` bleibt Methode und ruft nur `sense(...)`; die Hülle auf `snapshot` setzt `lagebild` weiter, weil `prio` davor
  `stadtwehr` → `stadt` umschaltet. `strategize(s)` bleibt Methode; `aiRaid`/`aiDefend`/`aiCity` bleiben Modulfunktionen und werden
  wie heute über `cityMem.turn` bzw. die Phasenfolge erkannt.
- `log.orders` bleibt exakt `stadtwehr stadt lagebild strategie` + 51 Fachmethoden; `HEAD`/`PHASES` in `test/kiablaufhelp.js`
  bleiben unverändert. Der Rückfallweg (Hüllen auf die Tabelle setzen) ist nur nötig, falls ein Methodenname entfällt – das ist nicht geplant.
- Der lokale Think-Kontext (`ctx = { s: null }`) lebt nur im Aufruf von `think()`, wird nicht an `AI` gespeichert und ändert
  weder `memoryOf` noch den Spielstand; keine Funktion/Generator im Zustand.

## 3. Geplante Zielstruktur

Neue Module unter `js/ai/think/` (kein Import der Klasse `AI`, kein Zyklus, kein DOM, kein eigener Zufall):

| Datei | Inhalt / Schnittstelle |
|---|---|
| `js/ai/think/sense.js` | `sense(game, team, pickupWorks) → { s, corridor }`: reine Lagebild-Funktion (liest `game`, `cityTrainers`, `pickupWorks`-Ergebnis), schreibt nichts. `AI.prototype.snapshot()` bleibt als Fassade: ruft `sense`, setzt `this.corridor = corridor` und gibt `s` zurück |
| `js/ai/think/citytick.js` | `clockTick(ai)` (`prune` + `cityTimer += cfg.think`), `cityWehr(ai)` (`aiRaid` + `aiDefend`), `cityPhase(ai)` (Schwelle mit `ai.prio('city')`, `cityTimer = 0`, `fleet` bei Strategie, `aiCity`) – exakt heutige Reihenfolge und Seiteneffekte |
| `js/ai/think/phases.js` | geordnete Tabelle **`PHASES`**: je Eintrag `{ key, group, run(ai, ctx) }`. Zuerst die festen Phasen `takt`, `stadtwehr`, `stadt`, `lagebild`, `strategie`, `vorbereitung`, danach die 51 Fachmethoden in heutiger Reihenfolge und Gruppen (Sicherheit, Investition, Feuer, Bauen, Logistik, Häuser, Armee, Nachlauf). `lagebild` legt `ctx.s = ai.snapshot()` an, alle späteren Phasen lesen `ctx.s`; `vorbereitung` setzt `budget`, `zoneBan`, `hadZoneFob`; die Fachmethoden rufen `ai[method](ctx.s)` (Sonderfälle `fortifyHouses` ohne `s`, `army` dynamisch) |

`js/ai/ai.js`: `think()` wird zu `const ctx = { s: null }; for (const p of PHASES) p.run(this, ctx);` (synchron, keine Verteilung über
Ticks, keine Worker, keine Taktänderung). `snapshot()` delegiert an `sense`, setzt `this.corridor`; `once`, `update`,
`restoreMemory` und `Object.assign(AI.prototype, …)` bleiben unverändert. Die Modul-Aufrufe `aiRaid`, `aiDefend`, `aiCity` und
`prune` wandern in `citytick.js`.

Öffentliche Schnittstelle bleibt erhalten (geprüft per `grep` in `js/` und `test/`):

- `ai.snapshot()` wird in 22 Testdateien direkt aufgerufen (rund 198-mal), `ai.think()` in `weather.test.js`; Fachmethoden werden in
  vielen Tests direkt gerufen (u. a. `jets`, `defend`, `retreat`, `manageTransports`, `artilleryFire`, `buildDefense`, `army`,
  `conquestArmy`, `guardCommander`, `minelay`, `minesweep`) – alle Namen bleiben auf `AI.prototype`.
- `stateValue`, `prio`, `once`, `restoreMemory`, Strategie-Hilfen (`stratTarget`, `stratFeatures`, `fobWave`, …) bleiben unverändert;
  `corridor`, `budget`, `cityTimer`, `prio` und die RNG-/Befehlsreihenfolge werden nicht angefasst.
- Browser: die drei neuen Dateien kommen in `sw.js` unter `ASSETS` (`CACHE_VERSION` unverändert), je eine Zeile in
  `js/ai/CLAUDE.md` (Datei max. 4 KB; für die drei Zeilen Platz schaffen bzw. ausführlichere Erklärungen nach `docs/architektur/`
  auslagern), `npm run index` erneuert `docs/index/ai.md` (bzw. neuen Unterordner-Index), Änderungseintrag nach `docs/changes/`.

## 4. Umsetzung in kleinen Schritten (nach Freigabe)

1. `sense.js` + `AI.snapshot()`-Fassade verschieben; Schutz-Tests und Commit.
2. `citytick.js` + Aufrufe (`clockTick`, `cityWehr`, `cityPhase`) verschieben; Schutz-Tests und Commit.
3. `phases.js` mit `PHASES` anlegen, `think()` auf die Schleife umstellen, Fachmethoden-Reihenfolge prüfen; Schutz-Tests und Commit.
4. Doku/Browser: `sw.js`, `js/ai/CLAUDE.md`, `docs/index`, `docs/changes/schnitt.md`, Bericht/Übergabe fortschreiben.

## 5. Prüfplan (Referenzwerte bleiben unverändert)

- Vorher auf unverändertem Stand (nach Rückfrage bei Daniel, ob gerade ein anderer Agent misst):
  `npm run metrics > ../schnitt-metrics-vorher.txt`, `node --test --test-reporter=dot test/ki-partie.test.js`, `npm run econ`
  (Vorherwerte für Vergleich).
- Laufend: `node --test --test-reporter=dot test/ki-ablauf.test.js test/ki-ablauf-spur.test.js test/ki-gedaechtnis.test.js
  test/golden.test.js test/save.test.js test/replay.test.js` und `npm run test:quick`.
- Nachher: `npm run metrics` (inhaltlich identisch, sonst Ursache suchen, nie Referenz anpassen), `test/ki-partie.test.js`,
  `npm run econ` (gleich), vor dem letzten Push `npm test` (alle grün, auch `[langsam]`).
- Bricht eine Schutz-Spur: Minute aus der Meldung, erste abweichende Zeile mit `firstDiff` bestimmen, Ursache beheben.
- Keine Änderungen an `js/data`, `js/game`, `js/ai/memory.js`, `js/ai/city/grow.js`, `js/game/transport.js`, `js/game/roads.js`,
  `js/game/city/cells.js`, an Referenzwerten (`golden.test.js`, `ai-strategie.test.js`, `REF` in `test/ki-ablauf-spur.test.js`)
  oder an `test/kiablaufhelp.js`. Kein Force-Push, kein Push auf `main`.

## 6. Risiken und Gegenmaßnahmen

- **Reihenfolge/Zufall/Befehle:** kleinste Abweichung in Aufrufreihenfolge, Argumenten (`fortifyHouses()` ohne `s`, dynamische
  Armee-Methode) oder Seiteneffekten (`corridor`, `budget`, `cityTimer = 0`, `prio` vor `strategize`) ändert Partien. Gegenmittel:
  Phasentabelle spiegelt Zeilen 42–106 exakt, Schutzspuren und `metrics`/`econ` vorher/nachher.
- **Aufzeichner:** alle Methoden bleiben am Prototyp; falls eine Hülle nicht mehr greift, wird der Struktur-Test rot (Risiko 2 aus
  `Schutz.md`). `test/kiablaufhelp.js` wird nur angepasst, wenn es zwingend nötig ist, und dann begründet.
- **Doku-Grenzen:** `js/ai/CLAUDE.md` ist mit 4 091 Bytes fast voll; neue Zeilen brauchen Kürzung/Auslagerung, sonst rot in
  `featuremap.test.js`. `sw.js`-ASSETS und `docs/index` werden mitgepflegt.
- **Kein Verhaltensfix:** Der bekannte `cityTimer`-Befund (Rest verfällt, `prio('city')` gerundet) und fehlende Spätspiel-Abdeckung
  (Schutz.md §6/§8) bleiben bewusst bestehen; P5 ist nur Struktur.
