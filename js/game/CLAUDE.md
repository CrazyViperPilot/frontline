# js/game/ – Simulation (kein DOM, kein `window`)

Regeln: PRD.md und `docs/prd/`, Werte `js/data/`. Stadt: `city/CLAUDE.md`. Jede Datei hat einen Kopfkommentar.

- `game.js` – Klasse `Game`: Zustand, `issue`, Spielschritt, Lager, Sieg. `Game`, `newStats`
- `commands.js` – Befehlsregister (Handler, `drives`, `sound`). `COMMANDS`, `OWN_DRIVERS`
- `cmd/units.js`, `cmd/build.js`, `cmd/train.js` – Handler `cmdX`: Marsch/Angriff/Sammelpunkt, Bauplatz und Abriss, Ausbildung. `canPlace`, `cmdMove`, `cmdTrain`
- `entities.js` – Entities anlegen, Beziehungen. `createUnit`, `createBuilding`, `isFoe`, `inRange`
- `economy.js` – Ausbildung, Nachschub, Einkommen. `updateEconomy`
- `trainqueue.js` – Warteschlange: Start bezahlen, Gründe fürs Warten. `startQueue`, `startBlock`, `isRunning`
- `zone.js`, `hotzone.js` – Konfliktzone und Punkte (klassisch); Hot Zone und Bohrer. `updateZone`, `updateHot`
- `conquest.js` – Modus Eroberung: Flaggen, Viertel, Tickets, Sperre. `lockedFor`, `eliminate`, `quarterAt`, `CONQUEST_MODE`
- `modes.js` – Modus-Register mit Haken je Spielart. `MODES`, `modeOf`
- `zonegeo.js`, `teams.js` – Zonengeometrie und Beziehungen der Teams. `inZone`, `zoneDist`, `hostile`, `aliveTeams`, `enemiesOf`
- `movement.js`, `pathfinding.js`, `pathplan.js`, `grid.js`, `formation.js` – Bewegung, A*, Wegbudget, Raster, Formationen. `driveTo`, `mapRoadAt`, `findUnitPath`, `planUnitPath`
- `combat.js` – Zielsuche, Direktfeuer, Mörser, Flugabwehr, Schaden. `hit`, `impact`, `updateCombat`
- `logistics.js`, `construction.js` – LKW, Nachfüllen; Bauen, Reparieren. `updateLogistics`, `canBuild`
- `garrison.js`, `tower.js`, `crates.js`, `commander.js` – Häuserkampf, Festung, Kisten, Kommandeur
- `research.js`, `weather.js`, `river.js` – Forschung, Wetter, Fluss mit Brücken. `modOf`, `updateWeather`
- `transport.js`, `flow.js` – Straßentransport der Stadt; Ressourcenanzeige (liest nur). `transportOf`, `resourceFlow`
- `roads.js`, `roadwar.js`, `excavator.js` – Kartenstraßen, Straßen zerstören/räumen, Bagger. `updateRoadWar`, `cmdDig`
- `aircraft.js`, `helipad.js`, `paradrop.js` – Fliegerhorst und Jets, Heliport, Absetzen aus der C-130. `runwaysOf`, `trainCheck`, `heliTrainCheck`
- `heatseeker.js` – Wärmesuchraketen (`game.missiles`), Flares; Schaden in combat.js. `launchMissile`, `stepMissiles`
- `scramble.js` – Alarmrotte: Jets in Bereitschaft starten selbst gegen Luftziele. `updateScramble`, `cmdScramble`, `alertOn`
- `airstrike.js` – Luftschlag: startbereite Jets mit Bodenwaffen auf Ziel oder Punkt, danach Landung. `cmdAirstrike`, `strikeJets`
- `abilities.js`, `mines.js` – Nebel, Minen, Selbstheilung (Forschung); Pionier-Minen. `cmdAbility`, `cmdLayMine`
- `medic.js`, `recovery.js`, `fpv.js` – Sanitäter, Bergepanzer, Kamikazedrohne
- `fog.js` – Nebel des Krieges (`version` zählt Neuberechnungen)
- `map.js`, `landscape.js`, `relief.js`, `mapdata.js` – Zufallskarte, Gelände, Höhenraster, Kartenformat. `generateMap`, `Relief`
- `props.js`, `propfire.js`, `fieldwork.js`, `walls.js` – Props (Sperren, Deckung, Tore), Beschuss, Feldstellungen, hohe Mauern. `fireBlocker`
- `scars.js`, `animals.js` – Wracks und Krater, Tiere
- `workshop.js` – Werkstatt der Fabrikhalle. `cmdWorkshop`, `isWorkshop`, `freeBays`
- `squads.js` – Verbände (GRP): Befehle, Verlust, Status. `updateSquads`, `squadAt`
- `savegame.js` – Spielstand als JSON. `snapshotGame`, `restoreGame`
- `replay.js`, `replayplay.js` – Replay aufnehmen (`game.replay`), abspielen. `startReplay`, `createPlayback`
- `ledger.js` – Kassenbuch je Team. `earn`, `spend`, `IN_KEYS`, `OUT_KEYS`

## Besonderheiten
- Importe ohne Zyklus (`test/imports.test.js`); Zone und Teams: nie eigene Kreisrechnung oder `1 - team` (`zonegeo.js`, `teams.js`).
- Abgeleiteter Zustand, neuer Befehl, Sicht und Straßenkrieg: `docs/architektur/game.md`.

Exporte dieses Ordners: `docs/index/game-*.md`, nach Anfangsbuchstaben geteilt, Unterordner `game-cmd.md`, `game-city-*.md` (erzeugt; nach Änderungen an Exporten `npm run index`).
