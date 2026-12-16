# Grenzen – Architekturanalyse der KI (Arbeitspaket „Grenzen“)

Paket „Grenzen“ aus dem Plan `docs/superpowers/plans/ki-performance.md`. **Hinweis:** Die Plandatei lag beim Start weder auf `main` noch auf
einem anderen Branch des Repositorys vor; Grundlage ist deshalb der Auftrag selbst (Aufgaben 1–10). Nur Analyse und Dokumentation:
kein Spielcode, keine Tests, keine bestehenden Pläne geändert, keine Statustabelle bearbeitet.

Stand: `main` v5.449 (Commit `1ca7a9b`), Branch `perf/grenzen`. Gelesen: `CLAUDE.md`, `AGENTS.md`, `js/ai/CLAUDE.md`,
`js/ai/city/CLAUDE.md`, `js/game/CLAUDE.md`, `docs/prd/ideen.md`, Baseline und Prüfnachweise in `frontline6immersion*.md`,
Replay-Vertrag `docs/superpowers/specs/frontline6-replay.md`, AISTR-Entwurf `frontline6-aistr.md`.

## 0. Kurzfassung

- Ein KI-Denkschritt ist eine **feste Kette** in einem Simulationsschritt: Stadt-KI (`aiRaid`, `aiDefend`, alle 8 s `aiCity`),
  Lagebild `snapshot()`, `strategize()`, dann 51 Fachmethoden. Die Fachmethoden koordinieren sich **nicht über Daten**, sondern
  über drei gemeinsam verbrauchte Größen, deren Reihenfolge das Verhalten festlegt: **Geld** (wer zuerst kauft), **Einheitenaufträge**
  (wer zuerst einen Befehl gibt, „besitzt“ die Einheit, spätere Methoden filtern auf `order.type === 'idle'`) und **Budgets**
  (`this.budget` für die Platzsuche, `game.pathWork` für die Wegsuche).
- **Die Lastspitzen kommen weiterhin überwiegend aus der Stadt-KI** (`aiCity`), die immer *innerhalb* eines Armee-Denkschritts läuft
  (`cityTimer` zählt in `think()`). Eigene Messung (Abschnitt 4): 37 von 48 Denkschritten über 16,7 ms (Eroberung Seeds 3 und 7, klassisch
  Seed 7, je 10 min) werden vom Stadtteil dominiert; der Rest fast nur im allerersten Schritt, in dem **alle KIs gleichzeitig** denken.
- Innerhalb der Stadt-KI ist der größte Einzelposten der **Neuaufbau des Straßentransports** (`transportOf` → `build`, 36 % der
  `aiCity`-Zeit im CPU-Profil), ausgelöst, weil die KI die Stadt ändert (`c.ver++`) und danach im selben Takt Transportwerte liest.
  Das ist keine KI-Logik, sondern eine Simulationsabfrage.
- **Empfehlung:** zuerst A (synchron optimieren, ergebnisgleich), dann eine kleine, gezielte Form von B (Stadttakt vom Armee-Takt trennen,
  ersten Denkschritt versetzen; ein Verhaltenspaket mit einmal neuen Golden-Werten). Ein KI-Worker (C) lohnt sich erst, wenn nach A und B
  auf Daniels Geräten noch Spitzen bleiben; D bleibt No-Go.

## 1. Ablauf eines KI-Denkschritts

### 1.1 Takt

| Ebene | Ort | Was passiert |
|---|---|---|
| Bild | `core/loop.js` `frame` | bis `MAX_STEPS` = 10 Schritte je Bild, feste Schrittweite 1/`tickRate` = 50 ms |
| Schritt (Spiel) | `main.js` `update(dt)` | `for (const a of ai) a.update(dt)`, **danach** `game.update(dt)` |
| Schritt (Replay) | `replayplay.js` `step()` | aufgezeichnete Befehle → KIs → `game.update` (gleiche Reihenfolge) |
| Schritt (Messwerkzeuge) | `tools/f6-simbench.mjs`, `tools/f6-cityperf.mjs` | **`g.update` zuerst, dann KIs** (andere Reihenfolge als im Spiel; je Werkzeug deterministisch, aber nicht dieselbe Partie wie im Browser) |
| KI | `AI.update(dt)` | `timer += dt`; ab `cfg.think` (Normal 2 s = 40 Schritte, Schwer 1 s, Leicht 3 s) `timer -= think`, `think()` |
| Stadt | in `think()` | `cityTimer += think`; ab `CITY.ai.interval[stufe] / prio('city')` (Normal 8 s) `cityTimer = 0`, `aiCity` |

Versatz der Teams: `timer = think × (1 + team/n)` und `cityTimer = interval × team/n`. **Folge 1:** Jeder Startwert ist ≥ `think`, also
denken im **ersten Schritt alle KIs zugleich** (gemessen: KI-Zeit in Schritt 1 bis 35,4 ms in `f6-cityperf`, bis 128 ms im Phasenprofil
mit kaltem JIT, Abschnitt 4). Danach liegen die Teams um `think/n` versetzt (bei 4 KIs alle 10 Schritte eine). **Folge 2:** `aiCity` läuft
immer im selben Schritt wie ein vollständiger Armee-Denkschritt derselben KI; beide Kosten addieren sich.

### 1.2 Kette in `think()` (`js/ai/ai.js`)

```mermaid
sequenceDiagram
  participant L as Schleife (main.js)
  participant A as AI.think
  participant C as Stadt-KI (js/ai/city)
  participant G as game.issue / Simulation
  L->>A: update(dt), Takt erreicht
  A->>A: prune(memo), cityTimer += think
  A->>C: aiRaid (eigener Timer raidTimer, Normal 240 s)
  A->>C: aiDefend (Sperre wait.defend)
  alt cityTimer ≥ interval / prio('city')
    A->>C: aiCity (Markt, Einfuhr, Netz, Fliegerhorst, Bahnhof, Lager, Spuren, growCells)
    C->>G: Zellenbefehle, Kauf/Verkauf (c.ver++, Geld)
    C->>G: transportOf / buildAllowed (lesend, baut Caches neu)
  end
  A->>A: s = snapshot() (schreibt this.corridor)
  A->>A: strategize(s) (alle 20 s oder bei Ereignis; this.rng)
  A->>A: budget = MAX_PLACE, zoneBan, hadZoneFob
  loop 51 Fachmethoden in fester Reihenfolge
    A->>G: game.issue(team, cmd) (sofort wirksam, Wegsuche im Befehl)
  end
  L->>G: game.update(dt)
```

Reihenfolge der Fachmethoden (Gruppen für spätere Phasen, Abschnitt 5):

| Gruppe | Methoden (Reihenfolge wie im Code) |
|---|---|
| Sicherheit | `manageTransports`, `defend`, `retreat`, `fallBack`, `useAbilities` |
| Investition (Geld) | `expand`, `updateSead`, `scout`, `replaceCommander`, `research`, `gunships`, `gunshipOps`, `jets`, `recon`, `produce`, `paratroops` |
| Feuer | `artillery`, `artilleryFire`, `shellEnemyRoads` |
| Bauen | `buildDefense`, `buildWall`, `fortify`, `crewTowers`, `buildDrill`, `manageDrills`, `drone`, `kamikaze`, `sappers`, `minesweep`, `minelay`, `rebuildBridges`, `bridgeLayers`, `repairRoads`, `excavators`, `manageEngineers` |
| Logistik | `manageTrucks`, `rally` |
| Häuser | `ungarrisonSmart`, `garrisonZone`, `stormHouses`, `fortifyHouses` |
| Armee | `army` bzw. `conquestArmy` (`game.mode.aiArmy`), `heliAssault`, `focusFire`, `clearEnemyProps`, `sniperMicro` |
| Nachlauf (Untätige) | `digIn`, `takeCover`, `engineerFieldworks`, `guardCommander`, `collectCrates` |

`drone` und `kamikaze` stehen absichtlich hinter `fortify` („bekommt nur Geld, das übrig ist“); die Gruppen sind deshalb **keine**
heute frei umsortierbaren Blöcke, sondern nur Schnittstellen, an denen ein späteres Paket trennen könnte.

## 2. Teilbereiche: Daten, Abhängigkeiten, Zufall, Befehle

Methode der Tabelle 2.3: statische Auswertung der transitiven Hülle jeder Fachmethode über `AI.prototype` (Hilfsskript, nicht im
Repository). „issue“ zählt **Aufrufstellen** im Code, nicht Aufrufe zur Laufzeit; freie Hilfsfunktionen außerhalb des Prototyps
(z. B. in `waves.js`) sind nur teilweise erfasst. Laufzeitzahlen stehen in Abschnitt 4.

### 2.1 Stadt-Phase (`js/ai/city/`)

| Teil | liest | verändert | RNG | issue | Bemerkung |
|---|---|---|---|---|---|
| `aiRaid` | `game.city`, Hauptstädte, Viertel-Sperre | `cityMem.raidTimer`, `raidRoadCount` | – | 3 Stellen in `raid.js` (mit `aiDefend`) | Normal alle 240 s |
| `aiDefend` | `c.ents` (Stadt-Entities, `lastHitTime`) | `cityMem.wait.defend` | – | ja | jeden Denkschritt |
| `aiCity` | ganze Stadt (`c.kind`, `level`, `claim`, … 20 Felder, 173 × 173 Zellen), `transportOf`, `buildAllowed`/`enemyNear`, Gebäude, Kasse | `cityMem.*`, über Befehle Stadtzellen, Kasse, Markt | **kein Zufall** (weder `game.rng` noch eigener) | `grow.js` 2, `market.js` 4, `station.js` 3, `airbase.js` 4, `roads.js` 2, `warehouse.js` 3, `factory.js` 1 | `CITY.ai.perStep` = 4 Ausbauschritte je Takt; jeder Schritt hängt von Geld und Zählerstand `n` des vorigen ab |

Innere Reihenfolge `aiCity` (`city/build.js`): `importWatch` → `aiMarket` → `aiEdge` → `aiDepot` (kann abbrechen) → `extendNet` →
`aiFactoryUpgrade` → `aiAirport` → (ohne Sparen) `aiHeliDepots`, `aiStation`, `aiWarehouse`, `aiHallTrainer` → `aiConnect` → `aiLanes` →
`growCells`. Lesen nach Schreiben: Spätere Teile lesen `transportOf`, das nach jeder Zellenänderung neu gebaut wird.

### 2.2 Lagebild und Strategie

| Teil | liest | verändert | RNG | issue | Lebensdauer |
|---|---|---|---|---|---|
| `snapshot()` | `g.buildings` (1 Durchlauf), `g.units` (2 Durchläufe, Gegner mit `g.sees` je Einheit), `cityTrainers`, `pickupWorks` | **`this.corridor`** (Nebenwirkung) | – | – | Ergebnis `s` gilt für genau einen `think()` |
| `strategize(s)` | `s.alarm/combat/enemies/fobs/own/zone`, `seenFobs`, `seadTargets`, `game.teams[t].res/tech`, `game.city`, `fobCap()` | nur `this.strat` | `this.rng.next()` 6× je Neubewertung (eine je Ziel); `pickStyle` einmal `game.rng` im Konstruktor | – | `strat` dauerhaft, im Spielstand und in `ai.stateValue()` |

### 2.3 Fachmethoden

Spalten: **s** = genutzte Felder des Lagebilds; **R/W** = gelesene/geschriebene KI-Felder (`memo` = Sperrzeiten über `once()`);
**cityMem** = Kopplung zur Stadt-KI; **prio** = gelesene Prioritäten. Alle Methoden lesen zusätzlich `game` direkt (Kasse, Entities, Sicht).

| Methode | s | R | W | cityMem | issue | RNG | prio |
|---|---|---|---|---|---:|---|---|
| manageTransports | ax, ay, dir, enemies, units, zone, zoneFob | seenFobs, flankSign, transports, boardSince, cargoSince | seenFobs, transports, boardSince, cargoSince | – | 8 | – | – |
| defend | alarm, builtFobs, combat, enemies | hpRetreat, transports | – | – | 1 | – | – |
| retreat | alarm, artillery, builtFobs, combat, trucks, units | roles, hpRetreat, transports | hpRetreat | – | 6 | `this.rng` | – |
| fallBack | alarm, ax, ay, combat, enemies, home | fallbackUntil, raid | fallbackUntil, raid | – | 2 | – | – |
| useAbilities | ax, ay, builtFobs, dir, enemies, engineers, home, units | corridor, memo, fallbackUntil | memo | – | 2 | – | – |
| expand | alarm, ax, ay, builtFobs, enemies, fobTrucks, fobs, home, producers, zone, zoneFob | budget, badSites, fobGoal, saveForFob, zoneBan, strat | budget, fobGoal, saveForFob | – | 4 | – | fob |
| updateSead | enemies, zone | seenFobs, seadTargets | seadTargets | – | 0 | – | – |
| scout | ax, ay, combat, enemies, home, producers, units, zone | memo, saveForScout, saveForJet, scoutHome, seenFobs | memo, saveForScout, scoutHome | airportSave, **exploreAt** (schreibt) | 7 | – | – |
| replaceCommander | home, producers, zone | – | – | – | 1 | – | – |
| research | home | saveForResearch, saveForJet, saveForGunship, strat, profile | saveForResearch | airportSave | 1 | – | research |
| gunships | alarm, combat, helis, own, producers, units, zone | memo, saveForJet, saveForGunship, gunSaveSince, strat | saveForGunship, gunSaveSince | **gunSave** (schreibt), airportSave, steelWant | 1 | – | fleet, air |
| gunshipOps | enemies, own, units | memo, seadTargets | memo | – | 3 | – | – |
| jets | alarm, ax, ay, combat, enemies, own, units, zone | memo, airMemo, saveForJet, jetSaveSince, seenFobs, seadTargets, strat | memo, saveForJet, jetSaveSince, seenFobs | **jetSave** (schreibt) | 5 | – | fleet, air |
| recon | ax, ay, units, zone | memo, saveForJet, seenFobs, reconIdx | memo, reconIdx | airportSave | 2 | – | – |
| produce | artillery, ax, ay, combat, enemies, engineers, fobs, helis, own, producers, trucks, units, zone | memo, airMemo, alle `saveFor*`, seadTargets, strat | memo | airportSave, **steelWant** (schreibt) | 3 | – | train |
| paratroops | alarm, ax, ay, combat, dir, enemies, own, units, zone | memo, saveForJet, seenFobs, raid, hpRetreat, transports, crewSent | memo, seenFobs, transports | airportSave | 3 | – | – |
| artillery | alarm, artillery, ax, ay, builtFobs, combat, dir, enemies, home, zone | memo, hpRetreat | memo | – | 2 | – | – |
| artilleryFire | alarm, artillery, enemies, zone | memo, seenFobs, seadTargets, hpRetreat | memo, seadTargets | – | 4 | – | – |
| shellEnemyRoads | alarm, artillery, enemies | memo, hpRetreat | memo | – | 1 | – | – |
| buildDefense | alarm, builtFobs, dir, enemies, engineers, home, own, zone, zoneFob | budget, corridor, badSites, airMemo | budget | – | 2 | – | – |
| buildWall | alarm, builtFobs, dir, home, units | memo | memo | – | 2 | – | – |
| fortify | alarm, builtFobs, enemies, helis, home, own, producers, zone, zoneFob | memo, strat | memo | steelWant | 3 | – | defense |
| crewTowers | own, producers, units, zone | memo, hpRetreat, transports, crewSent | memo, crewSent | steelWant | 2 | – | – |
| buildDrill | alarm, ax, ay, own, zoneFob | budget, corridor, badSites | budget | – | 1 | – | – |
| manageDrills | combat, enemies, own, zone | – | – | – | 1 | – | – |
| drone | ax, ay, combat, enemies, home, producers, units, zone | memo, saveForJet, saveForGunship, seenFobs, droneHome | memo, droneHome | airportSave | 6 | – | – |
| kamikaze | ax, ay, combat, enemies, producers, units, zone | memo, saveForJet, saveForGunship, seenFobs, seadTargets, strat | memo, seadTargets | airportSave | 2 | – | fleet |
| sappers | combat, producers, units, zone | saveForJet, saveForGunship | – | airportSave | 1 | – | – |
| minesweep | enemies, units | memo | memo | – | 1 | – | – |
| minelay | builtFobs, home, own, units, zone | memo | memo | – | 1 | **`game.rng`** (`minePoint`) | – |
| rebuildBridges | ax, ay, engineers | memo | memo | – | 1 | – | – |
| bridgeLayers | ax, ay, enemies, engineers, producers, units, zone | memo, saveForJet, saveForGunship | memo | airportSave, steelWant | 2 | – | – |
| repairRoads | ax, ay, enemies, engineers | memo | memo | – | 1 | – | – |
| excavators | enemies, home, producers, units, zone | memo, saveForJet, saveForGunship | memo | **digCells** (liest/schreibt), airportSave, steelWant | 2 | – | – |
| manageEngineers | engineers, own | engTarget, memo | engTarget, memo | – | 1 | – | – |
| manageTrucks | builtFobs, combat, fobs, helis, home, own, pickupWorks, trucks, zoneFob | roles, routes, supplyAt, memo, transports | roles, routes, supplyAt, memo | – | 8 | – | – |
| rally | ax, ay, dir, home, producers, zoneFob | rallyAt | rallyAt | – | 1 | – | – |
| ungarrisonSmart | enemies, own | – | – | – | 2 | – | – |
| garrisonZone | enemies, units, zone | memo, raid, hpRetreat, transports | memo | – | 1 | – | – |
| stormHouses | units, zone | memo, raid, hpRetreat, transports | memo | – | 1 | – | – |
| fortifyHouses | – (ohne `s`) | memo, saveForJet, saveForGunship | memo | airportSave | 1 | – | – |
| army (klassisch) | alarm, ax, ay, combat, enemies, home, own, units, zone | memo, seenFobs, fallbackUntil, raid, hpRetreat, transports, lastWave, strat, crewSent | memo, seenFobs, raid, transports, lastWave, (flankSign) | – | 9 | `this.rng` (`combat.js`, Flanke in `waves.js`) | reserve, attack |
| conquestArmy | alarm, ax, ay, combat, enemies, home, own, producers, units | wie army, dazu lastCqWave | memo, seenFobs, raid, transports, lastWave, lastCqWave | – | 10 | – | attack |
| heliAssault | 14 Felder | routes, memo, raid, flankSign, hpRetreat, transports, crewSent | memo, transports | – | 1 | – | – |
| focusFire | alarm, combat, enemies, units | memo, raid, hpRetreat, transports | memo | – | 2 | – | – |
| clearEnemyProps | alarm, artillery, combat, enemies, units, zone | memo, raid, hpRetreat | memo | – | 1 | – | – |
| sniperMicro | 11 Felder | memo, hpRetreat | memo | – | 4 | – | – |
| digIn | ax, ay, builtFobs, enemies, home, units, zone | corridor, memo, hpRetreat, transports | memo | – | 2 | – | – |
| takeCover | units, zone | memo, hpRetreat, transports | memo | – | 1 | – | – |
| engineerFieldworks | ax, ay, builtFobs, enemies, engineers, home, own, zone, zoneFob | corridor, memo | memo | – | 1 | – | – |
| guardCommander | ax, ay, combat, commander, dir, enemies, home, zoneFob | – | – | – | 1 | – | – |
| collectCrates | builtFobs, enemies, units, zone | memo, raid, hpRetreat, transports | memo | – | 1 | – | – |

Lagebild: Keine Methode verändert `s` selbst (kein Zuweisen, `sort`, `push` auf `s.*` gefunden). **Aber** die Entities in `s` sind
lebende Objekte: Ein Befehl in Methode A ändert `u.order` sofort, Methode B sieht das (rund 39 Stellen in `army/` prüfen den Auftrag, meist `order.type === 'idle'`).

### 2.4 Kopplungskanäle (Reihenfolgeabhängigkeiten)

| Kanal | Mechanismus | Wer zuerst | Folge für Umbau |
|---|---|---|---|
| Geld | `game.teams[t].res.money`, sofort von `game.issue` abgebucht | Stadt-KI vor allen; `scout`, `research`, `gunships`, `jets` „vor produce“; `drone`/`kamikaze` nach `fortify` | Priorität steckt in der Reihenfolge; Umsortieren ändert die Wirtschaft |
| Sparschalter | `saveForScout/Fob/Research/Jet/Gunship`, `cityMem.airportSave/jetSave/gunSave` | Schreiber im selben oder vorigen Denkschritt | Leser hinter Schreiber im selben Schritt, sonst ein Schritt Verzug |
| Einheitenbesitz | `u.order` nach `game.issue` | Sicherheit (Transport, Rückzug) vor Armee; Nachlauf greift nur Untätige | Reihenfolge innerhalb eines Schritts ist Teil der Semantik |
| Platzsuch-Budget | `this.budget = MAX_PLACE` (100 `canPlace`-Prüfungen) in `place`/`findSite`/`zoneSite`/`frontSite` | `expand` vor `buildDefense` vor `buildDrill` | heute schon ein Arbeitsbudget; je Phase eigenes Budget denkbar |
| Wegbudget | `game.pathWork` (BALANCE.path.budget 50 000 Zellen), zurückgesetzt am Ende von `game.update` | KI-Befehle verbrauchen es vor dem Spielschritt | spätere Wege warten (`wait: 'queue'`); KI-Arbeit verschiebt Wegsuche der Simulation |
| `cityMem` | gemeinsame Buchhaltung Stadt ↔ Armee (Tabelle 3.3) | Stadt-KI läuft vor den Fachmethoden | Bus in beide Richtungen; bei Trennung der Takte bleibt er, nur Verzug ändert sich |
| `game.rng` | `minelay` (`minePoint`) zieht aus dem **Spielzufall** | Position zu `game.update` und anderen KIs | `minelay` darf weder in einen Worker noch die Stelle relativ zum Spielschritt wechseln, ohne alle Partien zu ändern |
| `this.rng` | `strategize`, `retreat`, `army`, Flanke | Zahl der Züge hängt vom Zustand ab | jede Umordnung verschiebt alle späteren Züge dieser KI |

### 2.5 Lebensdauer der Objektreferenzen

| Referenz | Lebensdauer | Inhalt | Risiko bei Verteilung/Worker |
|---|---|---|---|
| `s` und seine Arrays | ein `think()` | Mitgliedschaft fest zum Zeitpunkt des Lagebilds, Objekte lebendig | über Schritte hinweg veraltet (Tote, Passagiere, neue Einheiten): je Phase neu bilden |
| Entities in `s` | dauerhaft (Spielobjekte) | eigene Befehle ändern sie sofort (`order`, Einsteigen → `alive = false` bis zum Absetzen) | Methoden müssen `alive`/`inTransport` prüfen (tun sie überwiegend) |
| `seenFobs` | dauerhaft, **im Spielstand** | **Gebäudeobjekte** (geteilte Verweise mit `game.buildings`, `snapshot.js` speichert sie einmal) | in einem Worker wäre die Identität weg; nur über IDs übertragbar |
| `fobGoal`, `rallyAt`, `roles`, `routes`, `engTarget`, `supplyAt`, `boardSince`, `cargoSince`, `hpRetreat` | dauerhaft, im Spielstand | **IDs** und Punkte | robust (über `game.getEntity`) |
| `transports`, `seadTargets`, `raid` | dauerhaft, im Spielstand | einfache Datensätze mit IDs (`riders` als Set von IDs) | robust |
| `corridor` | bis zum nächsten `snapshot()` | Punkt + Richtung | wird von `snapshot` nebenbei geschrieben |
| `memo`, `airMemo` | dauerhaft | Schlüssel → Spielzeit / Zahl | robust; `prune` je Denkschritt |
| `budget` | ein `think()` (im Stand mitgespeichert, ohne Bedeutung) | Zahl | je Phase zurücksetzen |
| `this.game` | Lebensdauer der KI | Rückverweis | `bindAi`-Bindung (WeakMap, nicht im Stand) |
| Caches der Simulation | abgeleitet, **nicht** im Stand | `transport.js` `STATE` (WeakMap je Stadt), `enemyNear`, Zwischenspeicher je Aufruf in `parkSite` | ein Worker bräuchte eigene, gleich invalidierte Kopien |

## 3. Besondere Prüfpunkte

### 3.1 `snapshot()`
- Einmal je Denkschritt, billig: im Mittel 0,10–0,12 ms, p99 0,24–0,32 ms, Höchstwert 0,85–1,39 ms (Abschnitt 4, sequentielle Läufe).
  Im CPU-Profil fallen 15,6 % auf `g.sees` und 12,8 % auf `pickupWorks`.
- **Nebenwirkung:** schreibt `this.corridor`, das `useAbilities`, `buildDefense`, `buildDrill`, `digIn`, `engineerFieldworks` lesen.
  Eine reine Funktion `sense(game, team)` müsste den Korridor als Rückgabe liefern.
- Wird in Tests 198-mal direkt aufgerufen (22 Testdateien), die Fachmethoden mit `ai.methode(s)` vielfach: **`AI.prototype.<methode>(s)`
  ist faktisch öffentliche Schnittstelle** und muss bei jeder Aufteilung erhalten bleiben.

### 3.2 `cityTimer`
- Zählt nur in `think()` in Schritten von `cfg.think` und wird **auf 0 gesetzt** (nicht um den Takt verringert). Dadurch wirkt
  `prio('city')` nur gerundet auf ganze Denktakte. Rechnung für Normal (think 2 s, interval 8 s, Faktoren 0,5 … 2):

  | `prio('city')` | Schwelle 8/f | tatsächlicher Takt | wirksamer Faktor |
  |---:|---:|---:|---:|
  | 1 | 8,0 s | 8 s | 1 |
  | 1,2 (STYLE Technologe) | 6,7 s | 8 s | **1 (wirkungslos)** |
  | 1,5 (Ziel Wirtschaft) | 5,3 s | 6 s | 1,33 |
  | 1,8 (Ökonom `all`) | 4,4 s | 6 s | 1,33 |
  | 2 (Obergrenze) | 4,0 s | 4 s | 2 |

  Befund (nicht geändert): Faktoren zwischen 1 und 1,33 haben keine Wirkung. Eine Korrektur ändert Verhalten (Golden, metrics).
- `prio('city')` und `prio('fleet')` werden **vor** `strategize` gelesen, also mit dem Ziel des vorigen Denkschritts.
- Kernpunkt für die Lastspitzen: Weil `cityTimer` in `think()` läuft, fällt `aiCity` immer mit einem vollen Armee-Denkschritt zusammen.

### 3.3 `cityMem` (Buchhaltung der Stadt-KI in der KI-Instanz, seit v5.58)

| Feld | Schreiber | Leser |
|---|---|---|
| `turn`, `raidTimer`, `importBad`, `importAt`, `laneHot`, `parkKeep`, `wait`, `parkWait`, `linkWait`, `laneWait`, `growFail`, `raidRoadCount` | Stadt-KI | Stadt-KI |
| `steelWant` | `produce` (3 Stellen) | `aiMarket` (kauft Stahl), `fortify`, `crewTowers`, `gunships`, `bridgeLayers`, `excavators` |
| `airportSave`, `airportSaveSince` | `aiAirport`, `aiCity` | 12 Stellen in 7 Armee-Modulen (Sparen auf die Bahn) |
| `jetSave` | `jets` | `aiCity` (bremst Ausbau) |
| `gunSave` | `gunships` | `aiCity` |
| `exploreAt` | `aiAirport`, `aiWarehouse` | `scout` (fliegt hin, setzt zurück) |
| `digCells` | `growCells` | `excavators` |
| `fleet` | `think()` vor `aiCity` (`prio('fleet')`) | `aiCity` (Zahl der Stellplätze) |

`cityMem` ist damit ein **zweiseitiger Bus**. Er ist einfache Daten (JSON-fähig) und eignet sich als Schnittstelle zwischen getrennten
Takten; er ist nicht geeignet, um Stadt und Armee in **verschiedenen Threads** zu rechnen (Schreib-Lese-Folgen innerhalb eines Schritts).

### 3.4 `strategize()` und `prio()`
- `strategize` ist billig (in keiner Spitze vorn), bewertet nur alle `STRAT_EVERY` = 20 s oder bei Ereignis (Alarm beginnt, Ziel verloren),
  schreibt nur `this.strat`, gibt keine Befehle. Es liest `seadTargets`, die `updateSead` erst **danach** im selben Schritt aktualisiert
  (ein Denkschritt Verzug).
- Zufall: 6 Züge `this.rng` je Neubewertung. Ereignisgetriebene Neubewertung heißt: Die Zahl der Züge hängt vom Spielverlauf ab.
- `prio(key)` ist ein reiner Nachschlag (`this.strat?.prio?.[key] ?? 1`), 18 Lesestellen in 7 Dateien. Kein Rechenaufwand; als
  Schnittstelle zwischen Strategie und Fachmodulen geeignet (rein lesend, ein Schritt alt ist unkritisch).
- Ohne Strategie (Leicht, Schwer) liefert `prio` immer 1 und `stateValue()` `null` (Prüfsummen wie vor AISTR).

### 3.5 `budget`
- `MAX_PLACE` = 100 `canPlace`-Prüfungen je Denkschritt, verbraucht in `place`, `findSite`, `zoneSite`, `frontSite` (`army/build.js`)
  durch `expand`, `buildDefense`, `buildDrill` in dieser Reihenfolge. Es ist bereits ein **Arbeitsbudget** (Vorläufer einer Zeitscheibe),
  aber keine Zeitgrenze. Es wird mitgespeichert, hat nach dem Laden aber keine Bedeutung (Neusetzen im nächsten `think`).

### 3.6 `restoreMemory()`
- Einziger Aufrufer: `restoreGame` (`savegame.js`). Ergänzt Standardwerte für später hinzugekommene Felder, entfernt alte Sperrfelder,
  wandelt `memo` (Map → Objekt) und `hpRetreat` (Array → Set), legt `strat` (mit `next = game.time`, sofortige Neubewertung) und
  `profile` an und bindet die KI an ihr Spiel (`bindAi`, Replay-Vertrag §5).
- **Zwei Wahrheiten:** Der Konstruktor legt 48 Felder an, `restoreMemory` kennt nur die nachgetragenen; `cityAiMemory()` und
  `stratMemory()` sind eigene Fabriken. Felder, die nur bei Bedarf entstehen (`crewSent`, `reconIdx`, `droneHome`), stehen in keinem von
  beiden; sie werden mit `??` gelesen und sind dadurch sicher.
- **Befund:** Der Kommentar in `army/build.js` Zeile 474 sagt, `crewSent` sei „nicht im Spielstand“. `core/snapshot.js` speichert aber
  alle eigenen Felder der Klasse `AI`, auch Maps; `crewSent` landet also im Spielstand (nur Kommentar, kein Fehler im Verhalten).
- Neue KI-Felder (etwa ein Phasenzeiger für B) brauchen nach Replay-Vertrag §5.3 einen Standard in `restoreMemory` und, wenn sie
  vom Standard abweichen, einen Platz in `ai.stateValue()` plus Negativtest (§6).

## 4. Messung (eigene Läufe, dieser Container)

CPU-Zeit eines Cloud-Containers mit 4 Kernen, Node; **nicht** mit Geräten und nicht mit Zahlen anderer Rechner vergleichbar. Alle Läufe
einzeln nacheinander (frühere parallele Läufe mit CPU-Konkurrenz sind verworfen). Werkzeuge: `tools/f6-cityperf.mjs spitzen` (unverändert)
und ein Phasenprofil (Hilfsskript im Scratch-Ordner, nicht im Repository: umhüllt jede Fachmethode, `snapshot`, `think` und
`game.issue`; Reihenfolge wie im Spiel, KIs vor `game.update`). Eroberung = 4 KIs Normal, Fluss, Forschung, Baugebiet; klassisch = 2 KIs.

### 4.1 `f6-cityperf spitzen`, Seed 7, 10 min, Eroberung, 3 Läufe

- 6 KI-Schritte über 16,7 ms **in jedem Lauf** (Schritte 4610, 6050, 8920, 11480, 11810, 11960), 0 Spielschritte.
- Sicherer Höchstwert 22,6 ms; KI-Zeit je Schritt im Mittel 0,34–0,36 ms; p99 der Schritte mit KI-Arbeit 8,9–9,7 ms; Schritt 1:
  35,4 / 12,3 / 11,5 ms.
- Der CITYPERF-Prüfnachweis (v5.442, anderer Rechner) meldete 0 reproduzierbare Spitzen. **Nachtrag, Vorher/Nachher auf diesem Rechner,
  direkt nacheinander** (je 3 Läufe, gleiche Einstellungen):

  | Stand | Spitzen in jedem Lauf | sicherer Höchstwert | KI-Zeit je Schritt (Mittel) | p99 KI-Schritte mit Arbeit | Spielschritte > 16,7 ms |
  |---|---:|---:|---|---|---:|
  | v5.442 (`932aa5d`, CITYPERF) | 4 | 22,9 ms | 0,35–0,38 ms | 9,8–11,5 ms | 1 |
  | v5.449 (`1ca7a9b`) | 4 | 25,2 ms | 0,33–0,39 ms | 9,4–10,3 ms | 0 |

  Kein Hinweis auf eine Verschlechterung seit CITYPERF; dieser Rechner ist langsamer als der des CITYPERF-Nachweises. Zwischen zwei
  Läufen desselben Stands schwankt die Zahl (oben 6, hier 4 bei v5.449); die Schrittnummern unterscheiden sich, weil die Partien seit
  v5.442 anders verlaufen.

### 4.2 Phasenprofil, je 10 min

| | Eroberung Seed 7 | Eroberung Seed 3 | klassisch Seed 7 |
|---|---:|---:|---:|
| `game.update` Mittel / p99 / max ms | 3,45 / 7,77 / 39,6 | 3,76 / 8,29 / 34,4 | 1,66 / 4,75 / 21,3 |
| Denkschritte | 1 204 | 1 204 | 602 |
| `think` Mittel / p95 / p99 / max ms | 3,29 / 10,4 / 20,0 / 53,1 | 3,57 / 11,8 / 18,7 / 39,9 | 3,02 / 10,2 / 20,5 / 44,0 |
| Denkschritte > 10 ms / > 16,7 ms | 69 / 21 | 86 / 16 | 32 / 11 |
| davon vom Stadtteil dominiert (> 16,7 ms) | 15 | 14 | 8 |
| Stadtteil, wenn `aiCity` lief: Mittel / p99 / max ms | 5,47 / 33,7 / 39,6 | 5,28 / 21,9 / 31,8 | 4,64 / 26,0 / 26,6 |
| Stadtteil ohne `aiCity` (nur Raid/Defend): Mittel ms | 0,06 | 0,06 | 0,06 |
| Anteil Stadtteil an der gesamten Denkzeit | 43 % | 44 % | 40 % |
| Anteil `game.issue` an der Denkzeit | 14 % | 14 % | 20 % |
| Wegsuche durch KI-Befehle (untersuchte Zellen gesamt) | 1,68 Mio. | 1,79 Mio. | 1,14 Mio. |
| `snapshot` Mittel / max ms | 0,11 / 0,85 | 0,12 / 1,39 | 0,10 / 0,97 |

Die übrigen Spitzen über 16,7 ms liegen fast alle bei Spielzeit 0–1 s (alle KIs denken im ersten Schritt, kaltes JIT; dort dominieren
`expand`, `army`/`conquestArmy` mit 8–18 ms in `game.issue`) oder in einzelnen `retreat`/`conquestArmy`-Schritten mit viel Wegsuche.

Teuerste Fachmethoden (Summe über 10 min, Eroberung Seed 7): `produce` 417 ms (max 9,1), `conquestArmy` 250 ms (max 16,5, davon
125 ms in `game.issue`), `retreat` 204 ms (max 12,2), `manageTrucks` 168 ms, `snapshot` 131 ms, `guardCommander` 102 ms, `expand` 95 ms
(max 11,5). Keine Fachmethode liegt im Mittel über 0,35 ms.

### 4.3 CPU-Profil `aiCity` (V8, Abtastung 0,2 ms, Eroberung Seed 7, 12 min; Anteile inklusive Unteraufrufe)

| Funktion | Anteil an `aiCity` |
|---|---:|
| `growCells` | 46,9 % |
| `transportOf` → `build` (Straßentransport neu aufbauen) | 35,8 % / 32,8 % |
| `placeCell` | 30,5 % |
| `chooseKind` | 21,5 % |
| `buildAllowed` → `buildWhy` | 20,4 % / 19,5 % |
| `aiNeed` → `homeless` (liest `transportOf`) | 19,2 % / 17,7 % |
| `aiConnect` | 18,7 % |
| `laneGrid` (Teil von `build`) | 17,4 % |
| `enemyNear` | 14,9 % |
| `extendNet` | 15,7 % |

Bezogen auf **alle** Denkzeit (`think`, gleiches Profil): `aiCity` 41,5 %, `transportOf` 18,8 %, `game.issue` 12,4 %, davon Wegsuche
(`planUnitPath` → `findUnitPath`) 8,4 % bzw. 7,2 %.

### 4.3a Neuaufbauten des Straßentransports (Zählung, Nachtrag)

Zählung über einen Lade-Haken, der in `transport.js` `build` einen Zähler einsetzt (`grenzen-skripte/trcount.mjs`; deterministisch,
keine Zeiten). Je 10 min, KI Normal:

| | Eroberung Seed 7 | Eroberung Seed 3 | klassisch Seed 7 |
|---|---:|---:|---:|
| Neuaufbauten gesamt | 993 | 1 115 | 294 |
| im Stadtteil der KI (`aiRaid`/`aiDefend`/`aiCity`) | 365 (37 %) | 421 (38 %) | 111 (38 %) |
| in den Fachmethoden (nach dem Lagebild) | 74 (7 %) | 114 (10 %) | 9 (3 %) |
| in `game.update` | 554 (56 %) | 580 (52 %) | 174 (59 %) |
| Stadt-Takte (`aiCity`) / davon mit Neuaufbau | 301 / 208 | 353 / 241 | 150 / 79 |
| Neuaufbauten je Stadt-Takt: Mittel / Höchstwert | 1,21 / 3 | 1,19 / 3 | 0,74 / 3 |
| Stadtänderungen (`c.ver`) im Stadtteil | 739 | 817 | 200 |

Lesart: Die Stadt-KI ändert je Takt im Mittel 2–3 Mal die Stadt und liest zwischendurch Transportwerte; dabei entstehen bis zu drei
Neuaufbauten in einem Schritt, danach meist ein weiterer in `game.update`. Wie viele davon bei geänderter Lesereihenfolge entfallen
könnten, zeigt die Zählung nicht (das wäre eine Verhaltensänderung, siehe Paket P2: zuerst den Neuaufbau selbst billiger machen).

### 4.3b Schwer und Leicht (Eroberung Seed 7, 10 min)

**Schwer** (think 1 s, Stadt alle 5 s): 2 404 Denkschritte; `think` Mittel 2,56 ms, p99 15,2 ms, max 51,1 ms; 96 über 10 ms, 15 über 16,7 ms, davon 9 vom Stadtteil dominiert
(Stadtteil, wenn `aiCity` lief: Mittel 4,9 ms, p99 21,0 ms). Auffällig: ein Denkschritt mit 51 ms, davon 49 ms in **einem**
`game.issue` aus `guardCommander` (20 031 untersuchte Wegzellen): Eine einzelne Wegsuche in einem KI-Befehl kann selbst eine Spitze
erzeugen, obwohl das Wegbudget (`BALANCE.path.budget`) die Summe je Schritt begrenzt; die Suche bis `slice` läuft im Befehl am Stück.

**Leicht** (think 3 s, Stadt alle 12 s, ohne Strategie), gleiche Partie-Einstellungen: 803 Denkschritte; `think` Mittel 2,68 ms, p99 18,6 ms,
max 59,0 ms (Spielzeit 0, alle KIs zugleich); 33 über 10 ms, 11 über 16,7 ms, davon 5 vom Stadtteil dominiert, 3 von `retreat`,
2 von `conquestArmy` (Stadtteil, wenn `aiCity` lief: Mittel 4,2 ms, p99 30,5 ms). Bild wie bei Normal und Schwer: Stadtteil und
Wegsuche in Befehlen sind die Spitzenquellen, die Fachmethoden selbst selten.

### 4.4 Übertragungsgrößen (Eroberung Seed 7 nach 10 min)

| Größe | Wert |
|---|---|
| Stadtfelder je Team (20 typisierte Felder, 173 × 173 Zellen) | 1 227 089 Bytes |
| Raster `game.grid` (9 Felder, 346 × 346) | 1 436 592 Bytes |
| `structuredClone` Stadtfelder / Raster (Node, je Klon) | 0,87 ms / 0,76 ms |
| KI-Gedächtnis einer KI ohne Spielobjekt (JSON, Entity-Verweise eingebettet) | 3,4–5,9 KB |
| ganzer Spielstand (JSON, ein kalter Lauf) | 1,83 MB |

Der Straßentransport (`transport.js` `STATE`) und die Feindnähe-Karte kämen bei einem Worker hinzu (nicht gemessen).

## 5. Vorschlag: modulare Aufteilung von `AI.think()`

Ziel: Reihenfolge und Kopplungen **sichtbar** machen, ohne die heutige Semantik (Geld-, Einheiten-, Budget-Reihenfolge) zu ändern, und
eine spätere Verteilung über Schritte mit einer Zeile Konfiguration statt Umbau zu ermöglichen.

1. **Phasentabelle** `js/ai/think/phases.js`: geordnete Liste `{ key, group, run(ai, s) }`, Gruppen wie in Abschnitt 1.2. `think()`
   wird zu: Stadt-Phase, `sense`, `strategize`, `for (const p of THINK_PHASES) p.run(this, s)` (51 Einträge). Die Fachmethoden bleiben am Prototyp
   (Tests rufen sie direkt). Reiner Umbau, **zahlengleich** (Golden, metrics, econ).
2. **Lagebild als Funktion** `js/ai/think/sense.js`: `sense(game, team) → { s, corridor }`; `AI.snapshot()` ruft sie und setzt
   `this.corridor` (Fassade bleibt).
3. **Gedächtnis-Register** `js/ai/memory.js`: eine Tabelle `AI_MEMORY` Feld → Standardfabrik → Besitzer-Modul. Konstruktor und
   `restoreMemory` nutzen dieselbe Tabelle; `cityAiMemory`/`stratMemory` werden Einträge. Feldnamen bleiben flach (kein `SAVE_FORMAT`-Sprung,
   alte Stände laden). Migrationen (Map → Objekt, Array → Set, entfernte Felder) bleiben als kleine Liste daneben.
4. **Stadt-Takt** `js/ai/think/citytick.js`: `cityTick(ai)` kapselt `cityTimer`, `aiRaid`, `aiDefend`, `aiCity` und das Setzen von
   `cityMem.fleet`. Erst eine Kapsel (zahlengleich), danach kann ein Verhaltenspaket den Takt verschieben (Abschnitt 6).
5. **Takt-Plan** `js/ai/think/schedule.js`: reine Funktion `dueGroups(ai, steps)`, heute „alle Gruppen im Denkschritt“. Spätere
   Verteilung ändert nur diese Funktion. Abgeleitet aus `timer`/`game.steps` und Team, möglichst **ohne neuen Zustand**.

## 6. Verteilung über mehrere Simulationsschritte (B)

Rahmen: Normal denkt alle 40 Schritte, die Stadt alle 160; bei 4 KIs denkt alle 10 Schritte eine KI. Zwischen zwei Denkschritten einer KI
liegen also viele freie Schritte. Gesamtarbeit bleibt gleich; nur die Spitze je Schritt sinkt.

| Kandidat | Verschiebbar? | Wirkung | Preis |
|---|---|---|---|
| `aiCity` in eigenen Schritt (z. B. halber Denktakt nach dem Armee-Denkschritt) | ja, kein Zufall in der Stadt-KI | trennt die größte Einzellast (Mittel 5 ms, p99 22–34 ms) vom Armee-Denkschritt | Geldreihenfolge Stadt → Armee wird zu „im Wechsel“; `cityMem`-Signale kommen bis zu einen halben Takt später; Verhalten ändert sich (Golden neu) |
| erster Denkschritt je Team versetzt | ja | beseitigt den Startschritt mit allen KIs zugleich | erste Befehle einige Schritte später; Verhalten ändert sich |
| `aiCity`-Teilschritte über Folgeschritte (`perStep`-Schleife) | bedingt | kleinere Stücke, besonders `growCells` | jeder Teil hängt von Geld und `n` des vorigen ab; Einkommen dazwischen ändert Entscheidungen; braucht Zeiger im Stand |
| Gruppen der Fachmethoden auf Schritte verteilen (Sicherheit / Investition / Bauen / Logistik / Armee / Nachlauf) | bedingt | Armee-Denkschritt kleiner (heute selten die Spitze) | Lagebild je Gruppe neu bilden (billig, ≈ 0,1 ms); Geld-Gruppe muss als Ganzes in einem Schritt bleiben; `minelay` (Spielzufall) fest einplanen; Einheitenbesitz zwischen Gruppen verschiebt sich |
| `strategize` | nicht nötig | billig | – |
| Wegsuche aus KI-Befehlen | schon begrenzt (`BALANCE.path.budget`, Warteschlange) | – | – |

Bedingungen für Determinismus und Spielstand:
- Der Plan, welche Gruppe in welchem Schritt läuft, hängt nur von `game.steps`, Team und `timer` ab; dann braucht der Spielstand keinen
  neuen Zeiger. Braucht er einen, gilt Replay-Vertrag §5/§6 (Standard in `restoreMemory`, `stateValue`, Negativtest).
- Kein Zwischenzustand als Funktion, Generator oder Abschluss: `core/snapshot.js` speichert Funktionen als `undefined`. Fortsetzbare
  Arbeit nur als einfache Daten (Zeiger, Kandidatenliste mit IDs).
- `s` darf keinen Schritt überleben.

## 7. Worker-Kandidaten (C)

Prüfung gegen die Worker-No-Go-Entscheidung (Daniel 2026-12-13: Abbild des Spielzustands 57 ms, Wiederherstellen 67 ms, 2,4 MB bei
Minute 20, 47 UI-/Render-Dateien lesen das Spiel direkt). Kleine Teilrechnungen umgehen die beiden ersten Punkte (kein ganzes Abbild,
UI bleibt im Hauptthread). Was bleibt:

| Kandidat | rein? | Eingabe | Ergebnis | Urteil |
|---|---|---|---|---|
| Bahnhofssuche `parkSite` | ja (liest Stadt, Raster, Sicht) | Stadtfelder ≈ 1,2 MB, Sicht, Feindnähe | ein Anker | seit CITYPERF mit Zwischenspeicher; Übertragung kostet ≈ 0,9 ms je Kopie gegen wenige ms Rechnung |
| Zellkandidaten `growCells`/`chooseKind`/`aiCandidates` | weitgehend, aber jede gesetzte Zelle ändert die Eingabe der nächsten (`placeCell` gibt Befehle in der Schleife) | Stadtfelder, Transport | Liste Zellen | nur als „Bewertung aller Kandidaten“ auslagerbar, das Setzen bleibt seriell |
| Straßentransport `transportOf`/`build` | ja | Stadtfelder | Wege, Lasten | **Simulation**, nicht KI; liest jeder Spielschritt (`updateCity`), gehört in A |
| Feindnähe `enemyNear` | ja | Einheiten, Gebäude | Rasterkarte | Simulation; je Schritt und Team neu, besser in A |
| Wegsuche `findUnitPath` | ja | Raster 1,4 MB | Weg | Simulation, mit Budget und Warteschlange schon geglättet |
| Strategie-Merkmale | ja | wenige Zahlen | 10 Zahlen | billig, kein Gewinn |

Technische Folgen jeder Worker-Variante:
- **Ergebnis zu festem Schritt:** Anfrage im Schritt T, Ergebnis wirksam genau im Schritt T+k. Der Hauptthread kann im Browser nicht
  blockierend warten (`Atomics.wait` ist dort verboten); `SharedArrayBuffer` bräuchte zusätzlich Cross-Origin-Isolation (Header des Webspace,
  nicht geprüft). Deshalb: Ist das Ergebnis bei T+k nicht da, rechnet der Hauptthread dieselbe reine Funktion **selbst** mit der Eingabe von T.
  Der Worker beschleunigt dann nur, Ergebnis und Prüfsumme bleiben gleich, und Node-Tests, Replay und Messwerkzeuge laufen über den
  synchronen Weg. Preis: Die Eingabe von T muss kopiert werden (≈ 0,9 ms je Stadtkopie hier), und auf langsamen Geräten, wo der Worker
  am ehesten zu spät kommt, bleibt die Spitze.
- **Verzögerte Entscheidung:** In T+k hat sich das Spiel bewegt; das Ergebnis muss gegen den Zustand von T+k geprüft werden (Zelle frei,
  Geld da). Ändert das Verhalten (Golden neu).
- **Spielstand:** offene Anfragen beim Speichern synchron fertig rechnen und das kleine Ergebnis speichern, nicht die Eingabe.
- **Replay:** gleich, solange das Ergebnis eine reine Funktion der Eingabe von T ist. Zeitabhängige Ergebnisse („was bis jetzt fertig ist“)
  wären externe Entscheidungen nach Replay-Vertrag §8 (eigene Liste, `REPLAY_FORMAT` + 1) – nicht empfohlen.
- **Wartung:** zwei Ausführungswege, Worker-Modul unter `sw.js` `ASSETS`, Simulation darf `Worker` nicht kennen (Regel 1): Wirt außerhalb
  von `js/ai`, `js/game`.

Ergebnis: Die teuersten Teile eines Denkschritts sind **Abfragen der Simulation auf großen Feldern**, keine kleinen reinen KI-Rechnungen.
Kleine Teilrechnungen vermeiden die No-Go-Gründe „Abbild 57 ms“ und „47 Dateien“, aber nicht Übertragungskosten in derselben Größenordnung wie
die gesparte Rechnung, die Zwei-Wege-Ausführung und den Verzug. Die No-Go-Entscheidung bleibt für die KI sinnvoll.

## 8. Vergleich der Varianten

| | A synchron optimieren | B über Schritte verteilen | C KI-Worker für Teilrechnungen | D ganze Simulation im Worker |
|---|---|---|---|---|
| Aufwand | S–M je Brennpunkt (Transport, Zellprüfung) | M (Phasentabelle, Takt-Plan) | L (Kernformat, Wirt, Rückfall, Tests) | XL (BAS: 47 Dateien lesen das Spiel) |
| Nutzen | senkt Mittel **und** Spitzen; hilft auch `game.update` (Transport liest jeder Schritt) | senkt nur die Spitze je Schritt, Gesamtarbeit gleich | nur wenn Worker rechtzeitig; Übertragung ≈ Rechnung | trennt alle Spitzen vom Bild |
| Risiko | Cache-Ungültigkeit (falsche Ergebnisse), durch Prüfsummengleichheit testbar | Verhaltensänderung durch Reihenfolge (Geld, Einheiten) | Determinismus, Verzug, doppelte Pfade | sehr hoch, Neubau der Datenflüsse |
| Speicher | kleine abgeleitete Caches | keiner | Kopien der Eingaben (≈ 1,2 MB Stadt, 1,4 MB Raster je Kopie) | doppelter Zustand plus Abbilder (BAS: 2,4 MB bei Minute 20) |
| Latenz der KI | keine | Entscheidungen bis zu einen halben Denktakt später | ≥ 1 Schritt (50 ms) je Anfrage | Eingaben ein Bild später |
| Determinismus | unverändert, ergebnisgleich möglich | erhalten, wenn Plan nur aus Schrittzähler und Team folgt | nur mit festem T+k und synchronem Rückfall | erhalten (eine Simulation), Eingaben über Schrittzähler |
| Spielstände | unberührt (Caches abgeleitet, nicht gespeichert) | ggf. Phasenzeiger mit Standard; `SAVE_FORMAT` bleibt | offene Anfragen vor dem Speichern abschließen | Abbild über Thread-Grenze (BAS: 57/67 ms) |
| Replay | zahlengleich | Golden einmal neu (begründete Verhaltensänderung) | gleich bei reiner Funktion; sonst §8 | gleich |
| Wartbarkeit | gut, lokal | besser als heute (Reihenfolge als Daten) | schlechter (zwei Wege, Kernformat) | deutlich schlechter |

## 9. Zielstruktur

| Datei | Inhalt | Schnittstelle |
|---|---|---|
| `js/ai/ai.js` | Klasse `AI` als Fassade: Konstruktor, `update`, `think`, `snapshot`, `once`, `restoreMemory`; `Object.assign` der Fachmethoden bleibt | wie heute |
| `js/ai/memory.js` (neu) | Register der KI-Felder, Standards, Migrationen | `AI_MEMORY`, `freshMemory(game, team, n, cfg)`, `migrateMemory(ai)` |
| `js/ai/think/phases.js` (neu) | geordnete Phasentabelle mit Gruppen | `THINK_PHASES: { key, group, run(ai, s) }[]` |
| `js/ai/think/schedule.js` (neu) | welche Gruppen in diesem Schritt fällig sind (rein) | `dueGroups(ai, steps) → Set<group>` |
| `js/ai/think/sense.js` (neu) | Lagebild ohne Nebenwirkung | `sense(game, team) → { s, corridor }` |
| `js/ai/think/citytick.js` (neu) | Stadt-Takt (`cityTimer`, Raid, Defend, `aiCity`) | `cityTick(ai)` |
| `js/ai/strategy.js` | unverändert; liest `s`, schreibt `strat` | `strategize(s)`, `prio(k)`, `stateValue()` |
| `js/ai/army/*.js`, `js/ai/city/*.js` | Fachmodule unverändert | `methode(s)` am Prototyp, `aiCity(game, team, diff, mem)` |
| `js/game/transport.js` | Ziel von A: Neuaufbau billiger oder inkrementell, Ergebnis gleich | `transportOf(game, c)` unverändert |
| nur bei C: `js/ai/kernels/*.js` (rein) und ein Wirt außerhalb der Simulation (z. B. `js/ui/kernelhost.js`) | reine Kerne mit einfachen Eingaben; Wirt mit synchronem Rückfall | `runKernel(name, input)` |

```mermaid
flowchart TD
  main["main.js / replayplay.js / tools"] --> AI["ai/ai.js (Fassade AI)"]
  AI --> MEM["ai/memory.js"]
  AI --> SCHED["ai/think/schedule.js"]
  AI --> CITYT["ai/think/citytick.js"]
  AI --> SENSE["ai/think/sense.js"]
  AI --> STRAT["ai/strategy.js"]
  AI --> PH["ai/think/phases.js"]
  PH --> ARMY["ai/army/*.js (Methoden am Prototyp)"]
  CITYT --> CITY["ai/city/*.js (aiCity, aiRaid, aiDefend)"]
  MEM --> CITYM["ai/city/common.js (cityAiMemory)"]
  MEM --> STRAT
  ARMY --> STRAT
  ARMY -. "game.issue" .-> GAME["game/game.js"]
  CITY -. "game.issue" .-> GAME
  CITY --> TR["game/transport.js (transportOf)"]
  ARMY --> TR
  SENSE --> GQ["game/city/query.js, game/logistics.js (lesen)"]
  GAME --> RP["game/replay.js (bindAi, stateValue)"]
  AI --> RP
  SAVE["game/savegame.js"] --> AI
  KH["ui/kernelhost.js (nur Variante C)"] -.-> KERN["ai/kernels/*.js (nur Variante C)"]
  CITY -.-> KERN
```

Importregeln: `think/*` und `memory.js` importieren die Klasse `AI` nicht (wie heute die Fachmodule); kein Zyklus (`test/imports.test.js`).

## 10. Spätere Umsetzungspakete und Parallelität

| Paket | Art | Dateien | Prüfung | parallel zu |
|---|---|---|---|---|
| P1 Phasen-Messwerkzeug (`tools/f6-aiphase.mjs`, Spielreihenfolge KI vor Spiel) | Werkzeug | `tools/` | – | allen |
| P2 Transport-Neuaufbau billiger | A, ergebnisgleich | `game/transport.js`, `game/roads.js` | Golden, metrics, econ zahlengleich; `f6-cityperf` vorher/nachher | P1, P3, P4 |
| P3 Zellprüfung `buildAllowed`/`buildWhy`/`enemyNear` in `growCells` | A, ergebnisgleich | `game/city/cells.js`, `ai/city/grow.js` | wie P2 | P1, P2, P4 (andere Dateien; `grow.js` nur hier) |
| P4 Gedächtnis-Register | Umbau, zahlengleich | `ai/memory.js`, `ai/ai.js` (Konstruktor, `restoreMemory`) | `save.test.js`, alte Stände, Golden | P1, P2, P3; **nicht** P5–P7 (`ai.js`) |
| P5 Phasentabelle, `sense`, `cityTick` als Kapsel | Umbau, zahlengleich | `ai/ai.js`, `ai/think/*` | Golden, metrics, econ zahlengleich | P1, P2, P3; seriell nach P4 |
| P6 Takt: Stadt-Takt versetzt, erster Denkschritt versetzt, `cityTimer` ohne Rundung | B, **Verhalten** | `ai/think/schedule.js`, `citytick.js`, `ai.js` | Golden neu (begründet), metrics ±25 %, Duelle ≥ 10 Seeds, Spitzen vorher/nachher | seriell nach P5 |
| P7 Gruppen über Schritte verteilen | B, Verhalten | `ai/think/schedule.js` | wie P6 | nur wenn P6 nicht reicht; seriell |
| P8 Worker-Pilot für einen Kern | C | `ai/kernels/`, Wirt in `ui/` | Prüfsummen mit und ohne Worker gleich | nur nach Daniels Freigabe und Gerätewerten |

Unabhängig parallel bearbeitbar: **P1, P2, P3** und **P4** (disjunkte Dateien). P5 → P6 → P7 sind seriell (alle in `ai/ai.js`
bzw. `ai/think/`). Verhaltenspakete (P6, P7) bündeln, damit die Golden-Werte nur einmal neu gesetzt werden.

## 11. Priorisierte Empfehlung

1. **P2 und P3 (A, ergebnisgleich):** Der Straßentransport-Neuaufbau ist der größte Einzelposten in der Stadt-KI und wird auch von
   `game.update` und `produce` gelesen; die Zellprüfung ist der zweite. Beides ohne Verhaltensänderung möglich, mit Prüfsummengleichheit testbar.
2. **P4 und P5 (Struktur, zahlengleich):** Reihenfolge und Gedächtnis als Daten; Voraussetzung für jede Verteilung und für weniger
   Fehler bei neuen Feldern (zwei Wahrheiten Konstruktor/`restoreMemory`).
3. **P6 (B, klein, ein Verhaltenspaket):** Stadt-Takt in einen eigenen Schritt, Startschritt versetzen, `cityTimer`-Rundung beheben.
   Nach den Messungen in Abschnitt 4 trifft das den Großteil der Denkschritte über 16,7 ms, ohne die Fachmethoden anzufassen.
4. **P7 nur bei Bedarf** (Gerätewerte von Daniel, Baseline §7, stehen noch aus).
5. **C/D:** nicht umsetzen; C nur neu bewerten, wenn nach 1–3 auf iPad/Android noch Spitzen aus einer einzelnen reinen Rechnung bleiben.

### Modulgrenzen (verbindlicher Vorschlag)
- **Stadt-KI ↔ Armee-KI:** nur über `cityMem` (Tabelle 3.3) und Geld; kein direkter Aufruf zwischen `army/` und `city/` außer heutigen
  Lesern von `cityMem`.
- **Strategie ↔ Fachmodule:** nur `prio(k)`, `this.strat.target`, `fobWave(s)`; Strategie gibt keine Befehle.
- **Lagebild:** `sense` liest nur, keine Befehle, keine KI-Felder außer Rückgabe `corridor`; `s` lebt einen Schritt.
- **Gedächtnis:** jedes Feld hat genau einen Eintrag im Register mit Besitzer; Fremdzugriff nur lesend oder über benannte Signale
  (`saveFor*`, `cityMem`-Signale).
- **Simulation:** KI ändert nur über `game.issue` (Regel 2); teure Abfragen (`transportOf`, `buildAllowed`, Wegsuche) gehören der Simulation
  und werden dort optimiert, nicht in der KI zwischengespeichert.

### Größte technische Risiken
1. **Versteckte Reihenfolgesemantik:** Geld-, Einheiten- und Budget-Reihenfolge sind nirgends deklariert; jede Verteilung oder Umordnung
   ändert das Verhalten auf schwer vorhersagbare Weise (Wirtschaftskennzahlen, Duelle).
2. **Geteilter Spielzufall:** `minelay` zieht aus `game.rng`; Verschieben relativ zu `game.update` oder anderen KIs ändert alle Partien.
3. **Cache-Ungültigkeit in A:** ein falsch invalidierter Transport- oder Zellcache ergibt stille Abweichungen; nur Prüfsummen-Vergleiche über
   mehrere Partien und Seeds decken sie auf.
4. **Spielstand-Vertrag:** neue Zustände (Phasenzeiger, offene Worker-Anfragen) müssen in `restoreMemory`, `stateValue` und Negativtests
   landen; Funktionen und Generatoren überstehen den Spielstand nicht.
5. **Messbasis:** Die Messwerkzeuge rechnen `g.update` vor den KIs, das Spiel umgekehrt; Zahlen aus verschiedenen Rechnern und Versionen sind
   nicht vergleichbar (Abschnitt 4.1). Vorher/Nachher immer im selben Lauf auf demselben Rechner.
6. **Öffentliche Testschnittstelle:** `ai.snapshot()` und `ai.<methode>(s)` werden in vielen Tests direkt genutzt; Umbauten müssen die
   Fassade erhalten, sonst wächst der Umbau in die Tests (die dieses Paket nicht ändern darf).
