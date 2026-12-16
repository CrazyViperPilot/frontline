# Sicht – Sichtberechnung (Nebel) und game.update

Paket SICHT, Branch `perf/sicht` (Basis `perf/takt`, Ausgangsrevision `b9b271c1`). Phase-1-Commit `6222b8a1` (Werkzeug, Test, Bericht). Keine Änderung in `js/`, `sw.js` oder bestehenden Werkzeugen.

## Umgebung

- Rechner: AMD Ryzen 7 7700X 8-Core Processor, Windows, x64.
- Node v22.23.2 (V8 12.4.254.21-node.56).
- Die früheren Takt-Messwerte stammen von einem anderen Rechner (AMD EPYC 9V45, linux/x64); absolute Zeiten sind daher nicht direkt vergleichbar.
- Es liefen in Phase 1 keine langen Messläufe, nur Kurzlauf und Tests.

## Phase 1 – Codebefund

### Wann und wie oft wird Sicht berechnet?

- `js/game/game.js:852-866`: `game.update` erhöht je Team `fogTimers[t]` und ruft `fog[t].update(this, t)` erst, wenn `BALANCE.fogInterval` erreicht ist. `fogInterval` ist 0,25 s (`js/data/balance.js:130`), also alle 5 Ticks bei 20 Hz.
- Startversatz: `js/game/game.js:170` setzt `fogTimers[t] = t * fogInterval / teamCount` (bei 4 Teams 0, 0,0625, 0,125, 0,1875 s). Nach dem ersten Lauf werden die Timer auf 0 zurückgesetzt (`js/game/game.js:859`); danach gilt bei 4 Teams im 5-Tick-Raster: Tick 2 Team 3, Tick 3 Team 2, Tick 4 Team 1, Tick 5 Team 0, Tick 1 ohne Nebel. Also höchstens eine Sichtberechnung je Tick, im Mittel 0,8.
- Zusätzlich zu `fog.update` laufen bei jedem Treffer `updatePropIntel(this, t)` (`js/game/game.js:861`) und danach einmal `updateCrateIntel`/`updateScarIntel` (`js/game/game.js:864-866`). Diese Arbeiten hängen nicht am einzelnen Team-Takt, sondern laufen in fast jedem Tick (außer dem einen Tick ohne Nebel).
- `Game.updateFog` (`js/game/game.js:397-404`) ist der Vollaufruf für alle Teams (unter anderem im Konstruktor und nach Laden); im Tick selbst wird er nicht benutzt.
- Im Browser-Stresstest (`js/main.js:916`, Modus `browser` in `tools/f6-takt.mjs`) wird nach jedem Live-Tick zusätzlich `game.fog[0].revealAll()` aufgerufen. Das liegt außerhalb von `game.update`, kostet aber Füllen von `visible` und `explored` über die ganze Karte.

### Kosten von `js/game/fog.js`

- `Fog.update` (`js/game/fog.js:165-199`): `visible.fill(0)` und `version++` über alle Nebelzellen, dann wird für jedes lebende eigene Fahrzeug/Flugzeug/Gebäude und jedes lebende eigene Stadtgebäude `markEntity` aufgerufen. Bei 11072 × 11072 px und Zellweite 64 px (`js/data/balance.js:48,469`) sind das 173 × 173 = 29 929 Zellen.
- `blocks.set(this, { ... })` (`js/game/fog.js:172`) legt je `update` ein neues Objekt für die Mauerhöhen an.
- `markEntity` (`js/game/fog.js:138-160`):
  - ohne Relief und ohne Blöcke oder bei Luftfahrzeugen: direkter Kreis `mark` (`js/game/fog.js:42-58`), O(Zellen im Sichtkreis);
  - sonst Schlüssel aus gerundeter Position (8 px), gerundeter Sichtweite, Haus-Flag und Prop-Version (`js/game/fog.js:145`). Steht die Entity still und ändert sich das Relief nicht, kommen die Zellen aus dem Zwischenspeicher `sightCells`; bewegt sie sich, wird `losCells` neu gerechnet.
  - Auch bei Cache-Treffer werden alle Zellen des Feldes erneut in `visible`/`explored` geschrieben (`js/game/fog.js:155-158`).
- `losCells` (`js/game/fog.js:71-133`):
  - Strahlenzahl `n = max(minRays=16, ceil(2π·(r + cell/2)/rayGap=44))`, entlang jedes Strahls Schritte der Weite `rayStep=24` bis `r + 32`. Für Sicht 260 px fallen rund 42 Strahlen × 13 Schritte ≈ 550 Höhenabfragen an, für Hauptstadtradius 1000 px rund 148 × 44 ≈ 6500.
  - Jede Höhenabfrage `h(px, py)` (`js/game/fog.js:77-91`) macht bilineare Interpolation im Höhenraster; mit Props kommt je Schritt eine weitere Zellabfrage dazu (`js/game/fog.js:123-131`).
  - Allokationen je Neuberechnung: `out = []` (`js/game/fog.js:92`), `e.fogKey` als Template-String (`js/game/fog.js:145`) und `e.fogAt = [x, y, r]` (`js/game/fog.js:154`). `scratch.seen` ist ein `Uint32Array(cols·rows)` je Fog und wird einmalig angelegt (`js/game/fog.js:93-96`).
- Abhängigkeiten der Kosten: Zahl lebender Entities je Team (Einheiten, Gebäude, Stadtgebäude), Anteil bewegter Entities (Cache-Trefferquote), Sichtweiten (Hauptstadt 1000, Gebäude 200–450, Einheiten 220–520, Forschung/Weather/Ausguck ändern sie), Höhenrelief und sichtsperrende Props, Kartengröße (Füllen und `seen`), sowie `revealAll` außerhalb von `game.update`.

### Weitere mögliche Kostentreiber in `game.update` (Codepfade)

- Stadt (`js/game/city/economy.js:72-89`, aufgerufen `js/game/game.js:815`): läuft jeden Tick für jedes nicht ausgeschiedene Team. `produce` legt je Aufruf neue Statistik-/Warenobjekte an (`js/game/city/state.js:18-22`, `js/game/city/economy.js:257-267`). `runWorks` baut je Aufruf `NEED`, `NEED_SUM`, `NEED_PRICE`, `list`, `atStation` neu auf und läuft über alle Anker (`js/game/city/economy.js:399-460`). `fillWarehouses` sortiert je Lagerhalle eine Kopie von `WH_GOODS` (`js/game/city/economy.js:563`), `feedFobs` filtert, mappt und sortiert je Halle alle FOBs (`js/game/city/economy.js:602-610`).
- Straßentransport (`js/game/transport.js:349-366`): `transportOf` baut Wege, Pendler- und Lieferkarten neu, sobald `c.ver`, Hauptlager oder Kartenstraßen sich ändern. `build` (`js/game/transport.js:230-330`) läuft über alle Stadtzellen und startet mehrere BFS-Felder (`nearestField`, `pathFrom`). Ein Bau-/Wachstums-/Flucht-Tick kann daher teuer sein; ruhige Ticks lesen den Zustand nur.
- Kampf (`js/game/combat.js:589-660`): jeden Tick `buildHash(units.filter(...))` (Filterliste + Map mit Arrays, `js/game/combat.js:600`, `js/game/movement.js:112-124`). Zielsuche je Einheit/Gebäude läuft gestaffelt über `scanTimer`, `nearby` alloziert je Suche ein Kandidatenarray (`js/game/movement.js:127-140`), `searchTarget` prüft zusätzlich alle Gebäude und gegnerische Stadtzellen (`js/game/combat.js:155-196`). Bei Gefechten kommen Projektile, Effekte, Treffer und `warnBase` mit `game.buildings.some` hinzu (`js/game/combat.js:129-135`).
- Bewegung/Wegsuche (`js/game/movement.js:519-545`, `js/game/pathplan.js:93-108`): `planPending` filtert und sortiert jeden Tick alle wartenden Einheiten; `separate` filtert alle Einheiten und paart Nachbarn über einen Hash (`js/game/movement.js:443-465`). Neue Wege kosten A*-Budget je Tick (`js/game/pathplan.js:1-6`), Straßenprüfung `mapRoadAt` läuft je Bodenfahrzeug (`js/game/movement.js:536`).
- Nebel-Umfeld: `updatePropIntel` läuft über alle Karten-Props (`js/game/props.js:418-432`), `updateCrateIntel` über Kisten × Teams (`js/game/crates.js:72-87`), `updateScarIntel` über Wracks und Krater mit `seenBy` (`js/game/scars.js:63-66`). Diese drei laufen fast jeden Tick und sind in der Kategorie „übriges Update“ enthalten.
- Weitere Schleifen über alle Entities/Effekte: `cleanup` (`js/game/game.js:755-799`), `updateLogistics` (`js/game/game.js:827`), `updateConstruction` (`js/game/game.js:828`), `ageEffects`, `updateSquads`, `updateAutomation`, `updateScars` (`js/game/game.js:868-874`).

## Messwerkzeug `tools/sicht-prof.mjs`

- Importiert die Einrichtung des Modus `browser` aus `tools/f6-takt.mjs` (`browserReport`), baut also keine eigene Partie auf: Eroberung, 4 KIs auf Normal, KI in Teamreihenfolge vor `game.update`, Vorspulen bis `--stress-min` (Standard 10), danach `fog[0].revealAll()` wie im Browser.
- Messhüllen nur im eigenen Node-Prozess: `Game.prototype.update`, `Fog.prototype.update`, `Fog.prototype.revealAll` werden umwickelt; der Aufruf `updateCity(this, dt)` in `js/game/game.js` wird über einen Lade-Haken (`module.registerHooks`) bedingt um eine Zeitmessung ergänzt (`globalThis.__sichtHuelle`, ohne gesetzte Hülle Originalaufruf). Dateien unter `js/` bleiben unverändert.
- Ausgabe (CSV Standard, `--json` optional) je Tick: `seed, tick, time, total_ms, city_ms, fog_total_ms, fog0_ms … fog3_ms, rest_ms, reveal_ms, units0 … units3, buildings0 … buildings3`. `rest_ms = total_ms − city_ms − fog_total_ms`; `reveal_ms` ist die zusätzliche Aufdeckung nach `game.update` (nicht in `total_ms`).
- Optionen: `--seed` (auch `--seeds` mit Komma), `--from`, `--to` in Spielminuten, `--stress-min`, `--json`.
- Funktionstest: `node tools/sicht-prof.mjs --seed 7 --from 0 --to 0.1` lieferte 120 Zeilen (Ticks 1–120), je Tick Werte für Stadt, Nebel und Rest sowie Objektzahlen (Start: 39 Einheiten und 1 Gebäude je Team, Stadt-Teil rund 0,2–3 ms, Nebel nur an den Ticks mit Team-Takt). JSON-Lauf mit denselben Optionen lieferte dieselben Felder und Zeilen.

## Test `test/sicht-gleich.test.js`

- Seed 7, 4 Teams (Eroberung, Forschung, Fluss, Wetter aus), 160 Ticks, KI in Teamreihenfolge vor `game.update`.
- Bildet einen kompakten SHA-1-Hash (12 Hex-Zeichen) über `version`, `visible` und `explored` aller Teams und vergleicht ihn sowie `stateSum` (`js/game/replay.js`): zweimal gleicher Seed ohne Hüllen, danach einmal mit installierten Messhüllen.
- Laufzeit mit `node --test --test-reporter=dot test/sicht-gleich.test.js`: etwa 2,6 s (grün, 1 Test). Keine Zeitgrenzen im Test.

## Offene Punkte / Phase 2

- Läufe Seed 3, 7, 11 (Minute 20–30, je 3 Wiederholungen), Spitzenzuordnung, Ursache Seed 3, Optimierungsvorschläge: folgen nach Freigabe.
- Ausdrücklich nicht ausgeführt in Phase 1: lange Messläufe, `npm test` (alle Tests) und `--verify`-Replay-Abgleich. `npm run test:quick` und `test/sicht-gleich.test.js` liefen grün.
