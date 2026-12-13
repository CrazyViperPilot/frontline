# Architektur: Spielstand

Ausgelagert aus `ARCHITEKTUR.md` (§8). Lesen, wenn es um Speichern, Laden oder das Format des Spielstands geht. Regeln und Pflege: PRD §16.

`core/snapshot.js` wandelt einen Objektgraphen (Maps, Sets, Typed Arrays, Zyklen, Klasseninstanzen, `makeRng`-Zustand) in JSON und zurück;
`game/savegame.js` meldet Klassen (`CLASSES`) und feste Spieldaten (`STATICS`: nur Verweise)
an und bietet `snapshotGame` / `restoreGame`.
Abgeleitetes steht nicht im Stand: `snapshotGame` ersetzt beim Kodieren das Gelände durch sein Grobraster (oder nichts) und das Raster durch den Unterschied zum Raster der Karte (`terrainGrid`),
`restoreGame` baut beide neu auf; Zwischenspeicher (Sichtfelder in `fog.js`, beste Zielklasse in `combat.js`, Straßentransport) liegen in `WeakMap`s.
Ein Verweis auf `Grid` oder `Relief` von anderswo im Zustand bricht das Speichern ab (beide fehlen in `CLASSES`).
`ui/saves.js` speichert in IndexedDB und auf dem Webspace (PHP `api/save.php` in diesem Repo),
`main.js` ruft es auf (`captureSave`, `resumeGame`).
Replays (PRD §16a): `game.steps` zählt die Spielschritte, `game.replay` hält die Aufzeichnung (`game/replay.js`) und wird mitgespeichert;
`restoreGame` ergänzt beide bei älteren Ständen (ohne Erhöhung von `SAVE_FORMAT`). `resumeGame` setzt eine Aufzeichnung derselben Version
fort (`canContinue`), sonst beginnt sie neu mit dem geladenen Stand als Start. Abspielen: `game/replayplay.js` (`createPlayback`). Regeln und Pflege: PRD §16.
Neue Zustände (Verbände, Automatik, KI-Strategie, KI-Profil): Prüfsumme, Standard beim Laden, `REPLAY_FORMAT`/`SAVE_FORMAT` nach dem
Vertrag `docs/superpowers/specs/frontline6-replay.md`. Getter im Zustand legt `Game.restoreAccessors` neu an, auch für Passagiere (nicht in `game.units`). `SAVE_FORMAT` steht auf 6; Stände mit einem anderen Format laden nicht (`main.js`,
Liste im Startmenü: „andere Version, nicht ladbar“).
Forschung: `game.techTree` trägt die Fassung des Baums (`RESEARCH.version`); lädt ein Stand aus einer älteren Fassung, erstattet `migrateResearch`
(`game/research.js`) alles Erforschte, Laufende und Wartende voll und setzt die Forschung auf Stufe 1 zurück (Schlüssel bedeuten im neuen Baum anderes).
