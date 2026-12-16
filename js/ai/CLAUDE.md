# js/ai/ – Armee-KI (Denkschritt, Bauen, Ausbildung, Logistik, Kampf)

Werte aus `js/data/ai.js` und `BALANCE.difficulty`. Die KI ändert das Spiel nur über `game.issue`. Kein DOM.

- `ai.js` – Klasse `AI`: `update(dt)` denkt im Takt `BALANCE.difficulty.<stufe>.think` (`think()`). `AI`, `snapshot`, `once`
- `memory.js` – Gedächtnis-Register: `AI_MEMORY`, `CITY_MEMORY`, `STRAT_MEMORY`, `freshMemory`, `migrateMemory`
- `strategy.js` – Strategie (AISTR) und Persönlichkeit (STYLE): Ziel, `this.prio(k)`, Wellenziel FOB. `strategyMethods`, `stratMemory`, `pickStyle`
- `cityai.js` – Einstieg der Stadt-KI, Re-Exporte aus `city/`. `cityAiMemory`, `aiCity`, `aiAirport`, `aiRaid`, `aiDefend`
- `think/sense.js` – Lagebild `sense(game, team, pickupWorks) → { s, corridor }`; `snapshot()` setzt `corridor`
- `think/citytick.js` – Stadt-Takt `clockTick`, `cityWehr`, `cityPhase` (`cityTimer`, `aiRaid`, `aiDefend`, `aiCity`)
- `think/phases.js` – Phasentabelle `PHASES` (feste Phasen + 51 Fachmethoden), synchron in `think()`
- `cooldown.js` – Sperrzeiten (Schlüssel → Spielzeit), keine Imports. `block`, `ready`, `take`, `prune`
- `army/build.js` – FOB-Fahrzeuge, Verteidigung, Mauer, Festung, Heliport, Brücken, Baufahrzeuge. `buildMethods`
- `army/produce.js` – Ausbildung, Gegenmischung, Forschung, Kommandeur. `produceMethods`
- `army/logistics.js` – LKW-Rollen, Lieferant, Pendler, Versorger, Kisten. `logisticsMethods`
- `army/cover.js` – Deckung: Infanterie in Sandsack-Stellungen, besetzen. `coverMethods`
- `army/conquest.js` – Eroberung: `conquestArmy` statt `army()`, Flaggenziele, `spawnAt`. `conquestMethods`
- `army/transport.js` – Truppentransport: IFV, Hubschrauber, C-130, Timeouts. `transportMethods`
- `army/util.js` – Konstanten und Hilfen der Armee-Module. `DEF_RANGE`, `ZONE_FOB_R`, `dist`, `unitVec`

## Kampfmethoden
Klammern: Zeilen ab Signatur bis Schluss; Pfeile: Aufrufe zwischen Modulen.
- `army/combat.js` – Armee, `combatMethods`, `airReach`, `needA10`. → waves, retreat, mines
  gatherPoint(8) danger(3) defend(15) rally(11) waveNeed(19) army(148)
- `army/waves.js` – Formation, Flanke, Überfälle.
  rememberFobs(9) updateRaid(22) pickFormation(13) launchWave(28) startRaid(23)
- `army/retreat.js` – Rückzug, Versorgung, Fähigkeiten. → mines
  dryKind(5) retreat(107) fallBack(24) popSmoke(22) useAbilities(45)
- `army/artillery.js` – Artillerie, Straßen, Hindernisse. → retreat, air
  artilleryAnchor(56) artilleryBackDir(18) artilleryDanger(3) artillery(54) artilleryFire(113) shellEnemyRoads(22) clearEnemyProps(72)
- `army/scouts.js` – Späher, Patrouillen, Drohnen. → air
  airSafety(15) threatAt(6) safeSpot(10) returnHeliFuel(11) patrolRoute(52) patrolFly(22) scout(40) drone(25) kamikaze(37)
- `army/air.js` – Hubschrauber, Jets, Luftziele, U-2. → waves
  gunships(46) gunshipsMissing(6) reserveForGunship(7) gunshipOps(28) jets(123) strikeTarget(9) nearCity(6) aaCover(4) updateSead(68)
  bestGroup(34) recon(26)
- `army/mines.js` – Pioniere, Minen.
  sappers(9) sapperMines(5) sapperHold(14) minesweep(39) minelay(21) minePoint(26)
- `army/housefight.js` – Besetzen, Räumen, Stürmen, Befestigen. → retreat, mines
  ungarrisonSmart(25) garrisonZone(45) stormHouses(20) fortifyHouses(12)
- `army/micro.js` – Scharfschützen, Fokusfeuer, Kommandeur. → combat, retreat, artillery, mines
  sniperMicro(44) focusFire(72) guardCommander(23)

## Besonderheiten
- `combatMethods` bündelt die Methoden für `Object.assign(AI.prototype, …)`; kein Modul importiert `AI`.
- `think()` ruft `PHASES` (`think/phases.js`) synchron: Takt, Stadt, Lagebild, Strategie, Fachmethoden. Zustand/`restoreMemory()` in `AI` (`memory.js`); `bindAi` bindet ans Spiel.
- `game.mode.aiArmy` wählt `army` oder `conquestArmy`.
- Konstanten je Feature mit Präfix in `js/data/ai.js` (`WAVE_*`, `AIR_*`, `CQ_*` …);
  Verhalten: `docs/prd/ki.md`, `docs/prd/ki-luft-stadt.md`.

Exporte dieses Ordners: `docs/index/ai.md`, Unterordner `ai-*.md` (erzeugt; nach Änderungen an Exporten `npm run index`).
