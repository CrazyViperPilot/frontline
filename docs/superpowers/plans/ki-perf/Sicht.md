# Sicht – Sichtberechnung (Nebel) und game.update

Paket SICHT, Branch `perf/sicht` (Basis `perf/takt`, Ausgangsrevision `b9b271c1`). Phase-1-Commit `6222b8a1` (Werkzeug, Test, Bericht). Keine Änderung in `js/`, `sw.js` oder bestehenden Werkzeugen.

## Umgebung

- Phase 1 (Codebefund, Werkzeug, Test): AMD Ryzen 7 7700X 8-Core Processor, Windows, x64, Node v22.23.2 (V8 12.4.254.21-node.56).
- Phase 2 (Messläufe): jetzt WSL 2, Linux 6.6.87.2-microsoft-standard-WSL2, x86_64, AMD Ryzen 7 7700X 8-Core Processor (16 logische CPUs), Node v24.16.0 (V8 13.6.233.17-node.49). Phase 1 lief unter Windows; die Phase-2-Zahlen sind deshalb nicht mit Phase-1-Kurzläufen absolut vergleichbar.
- Die früheren Takt-Messwerte stammen von einem anderen Rechner (AMD EPYC 9V45, linux/x64, Node v24.22.3); absolute Zeiten sind daher nicht direkt vergleichbar.
- In Phase 1 liefen keine langen Messläufe, nur Kurzlauf und Tests. Die Phase-2-Messungen liefen nacheinander ohne parallele Last aus dieser Sitzung; ein Lauf wurde durch äußere Host-Last gestört und ist in Phase 2 gekennzeichnet.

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

## Phase 2 – Messläufe, Befunde, Vorschläge

### Werkzeug-Erweiterung (Commit `4820e8f8`)

- `tools/sicht-prof.mjs` erfasst zusätzlich `ai_ms` je Team (Aufruf `AI.update`) und `think0…think3` (Zahl der tatsächlichen `AI.think`-Denkschritte im Tick).
- Neue Option `--no-reveal`: Die Messhülle von `Fog.prototype.revealAll` überspringt den Aufruf im eigenen Messprozess; `js/` bleibt unverändert. So ist der Kontrolllauf ohne Aufdecken möglich.
- Spalten im CSV: `seed,tick,time,total_ms,city_ms,fog_total_ms,fog0_ms…fog3_ms,rest_ms,reveal_ms,ai0_ms…ai3_ms,think0…think3,units0…units3,buildings0…buildings3`. JSON enthält dieselben Felder und `noReveal`.
- Hilfsskripte unter `docs/superpowers/plans/ki-perf/sicht-skripte/`: `rest-profil.mjs` (zerlegt Rest in Update-Aufrufe per In-Memory-Lade-Haken), `kontrolle-state.mjs` (stateSum ohne `revealAll`).

### Befehle

```sh
node --test --test-reporter=dot test/sicht-gleich.test.js
node tools/sicht-prof.mjs --seed 7 --from 0 --to 0.1
for seed in 3 7 11; do for run in 1 2 3; do
  node tools/sicht-prof.mjs --seed "$seed" --from 20 --to 30 > "seed${seed}-run${run}.csv"
done; done
node tools/sicht-prof.mjs --seed 3 --from 20 --to 30 --no-reveal > seed3-kontrolle-no-reveal.csv
node docs/superpowers/plans/ki-perf/sicht-skripte/kontrolle-state.mjs --seed 3 --to 30
node docs/superpowers/plans/ki-perf/sicht-skripte/rest-profil.mjs --seed 3 --from 20 --to 30
```

- Kurzlauf Seed 7, 0–0,1 min: 120 Ticks (120 Datenzeilen), plausibel.
- `test/sicht-gleich.test.js`: grün (1 Test, ca. 2,1 s auf WSL 2).
- Fenster: Ticks 24001–36000 (12 000 Ticks) je Lauf; Vorspulen bis Minute 10, danach im Messmodus `fog[0].revealAll()` nach jedem Live-Tick, wie im Browser-Stresstest.

### Rohwerte je Lauf und Median je Seed

**Tabelle A – Simulation, Gesamt mit Aufdecken und KI (ms).** „Ges.“ = `total_ms + reveal_ms`. „>16,7 ohne KI-Denkschritt“ zählt Ticks mit `total_ms > 16,7` und `think0+…+think3 = 0`.

| Seed | Lauf | Sim Mittel | Sim p95 | Sim p99 | Sim Max | Sim >16,7 | Ges. Mittel | Ges. Max | Ges. >16,7 | KI Mittel | KI Max | KI >16,7 | >16,7 ohne KI-Denkschritt |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | 1 | 2,795 | 3,654 | 4,845 | 10,828 | 0 | 2,796 | 10,829 | 0 | 0,248 | 13,796 | 0 | 0 |
| 3 | 2 | 2,695 | 3,522 | 4,739 | 12,622 | 0 | 2,696 | 12,623 | 0 | 0,242 | 14,430 | 0 | 0 |
| 3 | 3b | 2,627 | 3,363 | 4,432 | 10,076 | 0 | 2,628 | 10,078 | 0 | 0,229 | 11,792 | 0 | 0 |
| **3** | **Median** | **2,695** | **3,522** | **4,739** | **10,828** | **0** | **2,696** | **10,829** | **0** | **0,242** | **13,796** | **0** | **0** |
| 7 | 1 | 2,988 | 4,042 | 5,286 | 13,200 | 0 | 2,989 | 13,201 | 0 | 0,198 | 21,521 | 2 | 0 |
| 7 | 2 | 2,914 | 3,926 | 5,205 | 11,982 | 0 | 2,915 | 11,983 | 0 | 0,195 | 21,871 | 2 | 0 |
| 7 | 3 | 2,895 | 3,945 | 5,186 | 11,227 | 0 | 2,896 | 11,229 | 0 | 0,192 | 20,842 | 1 | 0 |
| **7** | **Median** | **2,914** | **3,945** | **5,205** | **11,982** | **0** | **2,915** | **11,983** | **0** | **0,195** | **21,521** | **2** | **0** |
| 11 | 1 | 2,708 | 3,703 | 4,678 | 11,603 | 0 | 2,709 | 11,604 | 0 | 0,175 | 18,443 | 1 | 0 |
| 11 | 2 | 2,727 | 3,742 | 4,725 | 10,619 | 0 | 2,728 | 10,620 | 0 | 0,177 | 19,325 | 1 | 0 |
| 11 | 3 | 2,688 | 3,694 | 4,657 | 10,622 | 0 | 2,689 | 10,623 | 0 | 0,174 | 19,401 | 1 | 0 |
| **11** | **Median** | **2,708** | **3,703** | **4,678** | **10,622** | **0** | **2,709** | **10,623** | **0** | **0,175** | **19,325** | **1** | **0** |

Hinweis: Der ursprüngliche dritte Seed-3-Lauf wurde verworfen und als `3b` neu gemessen; er ist unten als gestörter Lauf dokumentiert. Die Denkschritt-Zahl lag in allen Läufen bei 1 200 Ticks von 12 000 (= 10 %, 4 Teams × Takt 2,0 s, versetzt alle 10 Ticks).

**Tabelle B – Abschnitte je Lauf, Mittel und Maxima (ms).** `fog` ist `Fog.update` je Team; `updatePropIntel`/`updateCrateIntel`/`updateScarIntel` und `updateEconomy` stecken in Rest.

| Seed | Lauf | Stadt Mittel | Stadt Max | Nebel ges. Mittel | Nebel T0 | Nebel T1 | Nebel T2 | Nebel T3 | Nebel Max | Aufdecken Mittel | Aufdecken Max | Rest Mittel | Rest Max | >16,7 Stadt | >16,7 Nebel | >16,7 Aufdecken | >16,7 Rest |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | 1 | 0,453 | 2,370 | 0,321 | 0,040 | 0,074 | 0,101 | 0,106 | 3,581 | 0,0014 | 0,044 | 2,020 | 10,403 | 0 | 0 | 0 | 0 |
| 3 | 2 | 0,436 | 2,969 | 0,313 | 0,039 | 0,072 | 0,098 | 0,104 | 4,244 | 0,0010 | 0,025 | 1,945 | 11,218 | 0 | 0 | 0 | 0 |
| 3 | 3b | 0,413 | 2,583 | 0,292 | 0,035 | 0,067 | 0,093 | 0,097 | 3,422 | 0,0010 | 0,028 | 1,922 | 9,604 | 0 | 0 | 0 | 0 |
| 7 | 1 | 0,635 | 4,123 | 0,275 | 0,054 | 0,053 | 0,109 | 0,059 | 3,736 | 0,0011 | 0,040 | 2,078 | 12,226 | 0 | 0 | 0 | 0 |
| 7 | 2 | 0,621 | 5,050 | 0,272 | 0,053 | 0,052 | 0,108 | 0,059 | 3,891 | 0,0011 | 0,058 | 2,021 | 11,142 | 0 | 0 | 0 | 0 |
| 7 | 3 | 0,627 | 5,060 | 0,282 | 0,056 | 0,055 | 0,111 | 0,061 | 3,537 | 0,0011 | 0,063 | 1,986 | 10,341 | 0 | 0 | 0 | 0 |
| 11 | 1 | 0,627 | 3,248 | 0,234 | 0,068 | 0,070 | 0,048 | 0,048 | 2,959 | 0,0010 | 0,041 | 1,847 | 10,785 | 0 | 0 | 0 | 0 |
| 11 | 2 | 0,626 | 4,239 | 0,231 | 0,066 | 0,070 | 0,047 | 0,048 | 3,268 | 0,0011 | 0,026 | 1,870 | 9,838 | 0 | 0 | 0 | 0 |
| 11 | 3 | 0,614 | 3,027 | 0,231 | 0,066 | 0,070 | 0,047 | 0,048 | 3,201 | 0,0010 | 0,039 | 1,843 | 9,862 | 0 | 0 | 0 | 0 |

**Tabelle C – Median je Seed für Abschnitte (Mittel / p95 / p99 / Max / >16,7; ms).**

| Seed | Abschnitt | Mittel | p95 | p99 | Max | >16,7 |
|---:|---|---:|---:|---:|---:|---:|
| 3 | Simulation | 2,695 | 3,522 | 4,739 | 10,828 | 0 |
| 3 | Stadt | 0,436 | 0,661 | 1,214 | 2,583 | 0 |
| 3 | Nebel ges. | 0,313 | 0,662 | 2,129 | 3,581 | 0 |
| 3 | Aufdecken | 0,001 | 0,002 | 0,002 | 0,028 | 0 |
| 3 | Rest | 1,945 | 2,549 | 3,108 | 10,403 | 0 |
| 7 | Simulation | 2,914 | 3,945 | 5,205 | 11,982 | 0 |
| 7 | Stadt | 0,627 | 1,290 | 2,075 | 5,050 | 0 |
| 7 | Nebel ges. | 0,275 | 0,584 | 2,077 | 3,736 | 0 |
| 7 | Aufdecken | 0,001 | 0,001 | 0,002 | 0,058 | 0 |
| 7 | Rest | 2,021 | 2,546 | 3,006 | 11,142 | 0 |
| 11 | Simulation | 2,708 | 3,703 | 4,678 | 10,622 | 0 |
| 11 | Stadt | 0,626 | 1,279 | 2,124 | 3,248 | 0 |
| 11 | Nebel ges. | 0,231 | 0,421 | 0,540 | 3,201 | 0 |
| 11 | Aufdecken | 0,001 | 0,001 | 0,002 | 0,039 | 0 |
| 11 | Rest | 1,847 | 2,388 | 2,742 | 9,862 | 0 |

**Tabelle D – Median je Seed für Nebel je Team (Mittel/Max, ms) und Objektzahlen am Fensterende.**

| Seed | T0 Mittel | T0 Max | T1 Mittel | T1 Max | T2 Mittel | T2 Max | T3 Mittel | T3 Max | Einheiten T0/T1/T2/T3 | Gebäude T0/T1/T2/T3 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| 3 | 0,039 | 2,928 | 0,072 | 2,778 | 0,098 | 3,164 | 0,104 | 3,581 | 41/35/56/78 | 30/36/45/33 |
| 7 | 0,054 | 2,913 | 0,053 | 2,746 | 0,109 | 3,736 | 0,059 | 2,951 | 32/43/53/51 | 33/37/45/36 |
| 11 | 0,066 | 2,946 | 0,070 | 3,201 | 0,047 | 2,804 | 0,048 | 2,460 | 41/53/46/37 | 31/41/46/36 |

**Tabelle D2 – Nachtrag: KI-Zeiten je Team und Gesamttick (KI + Simulation + Aufdecken), Median der 3 ungestörten Läufe je Seed, Minute 20–30 (ms).**

| Seed | Team | KI Mittel | KI p99 | KI Max | KI >16,7 | Gesamttick Mittel | Gesamttick p99 | Gesamttick Max | Gesamttick >16,7 | davon mit KI-Denkschritt |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | Team 0 | 0,048 | 1,655 | 7,326 | 0 | 2,938 | 10,830 | 19,104 | 1 | 100 % (1/1) |
| 3 | Team 1 | 0,037 | 1,199 | 6,050 | 0 | | | | | |
| 3 | Team 2 | 0,114 | 2,626 | 13,795 | 0 | | | | | |
| 3 | Team 3 | 0,043 | 1,443 | 9,558 | 0 | | | | | |
| 7 | Team 0 | 0,059 | 1,847 | 21,520 | 1 | 3,109 | 7,834 | 26,060 | 3 | 100 % (3/3) |
| 7 | Team 1 | 0,041 | 1,104 | 20,225 | 1 | | | | | |
| 7 | Team 2 | 0,053 | 1,519 | 10,535 | 0 | | | | | |
| 7 | Team 3 | 0,042 | 1,212 | 8,963 | 0 | | | | | |
| 11 | Team 0 | 0,054 | 1,701 | 14,766 | 0 | 2,883 | 7,415 | 22,895 | 4 | 100 % (4/4) |
| 11 | Team 1 | 0,047 | 1,265 | 14,093 | 0 | | | | | |
| 11 | Team 2 | 0,037 | 0,952 | 13,195 | 0 | | | | | |
| 11 | Team 3 | 0,037 | 0,946 | 19,325 | 1 | | | | | |

Die Rohwerte der Gesamttick-Zählungen (>16,7 ms) je Lauf: Seed 3 `2/1/0`, Seed 7 `3/4/2`, Seed 11 `3/4/4`; in allen diesen Ticks lief ein KI-Denkschritt (Anteil 100 %). Ohne Aufdecken (`reveal_ms`) bleiben die Zählungen gleich.

**Tabelle E – Kontrolle Seed 3 ohne `revealAll` und gestörter Lauf Seed 3 (Lauf 3).**

| Lauf | Sim Mittel | Sim p95 | Sim p99 | Sim Max | Sim >16,7 | >16,7 ohne Denkschritt | Stadt Mittel | Nebel ges. Mittel | Nebel T0/T1/T2/T3 Mittel | Nebel Max | Aufdecken Mittel/Max | Rest Mittel | Rest Max | KI Mittel/Max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---|---:|---:|---|
| Kontrolle ohne `revealAll` | 2,484 | 3,141 | 3,627 | 11,126 | 0 | 0 | 0,420 | 0,237 | 0,025/0,067/0,094/0,052 | 2,832 | 0,0000/0,000 | 1,826 | 9,667 | 0,215/14,712 |
| Seed 3 Lauf 3 (gestört) | 7,707 | 15,079 | 20,476 | 31,502 | 344 | 294 | 1,260 | 0,778 | 0,103/0,192/0,241/0,243 | 21,446 | 0,0046/2,591 | 5,669 | 28,953 | 0,636/66,590 |

- Der gestörte Lauf 3 lief rund 2,8–3,2× langsamer in allen Abschnitten und allen Teams (auch Stadt, Nebel, KI), zwischen Minute 20 und 28, danach normal; Endobjekte und Spielzustand sind identisch zu Lauf 1/2. Er ist kein Spiel- oder Seed-Effekt und wurde durch Lauf 3b ersetzt. Er zeigt aber, wie eine äußere Last alle Schwellen überschiebt (344 Sim-Ticks > 16,7 ms, davon 294 ohne KI-Denkschritt; 3 Nebel-Ticks > 16,7 ms: Team 1 zwei, Team 3 einer; Aufdecken selbst 0).

### Spitzenzuordnung (Abschnitt, Team, Takt, Objektzahl)

Tick-Phasen aus den Läufen: Nebel-Takt `tick % 5`: `2 → Team 3`, `3 → Team 2`, `4 → Team 1`, `0 → Team 0`, `1 → kein Nebel`. KI-Denkschritt `tick % 40`: `0 → Team 0`, `10 → Team 1`, `20 → Team 2`, `30 → Team 3` (Normal, `think = 2,0 s`, 4 Teams versetzt). Die folgenden Median-Spitzen sind über die 3 gültigen Läufe je Tick gebildet (Timing-Rauschen gemittelt, Objektzahlen deterministisch).

| Seed | Tick (Minute) | Sim ms | Stadt | Nebel (Team) | Rest | Aufdecken | Takt | Objekte Einheiten/Gebäude (T0/T1/T2/T3) |
|---:|---:|---:|---:|---:|---:|---:|---|---|
| 3 | 33831 (28,19) | 10,47 | 0,44 | 0,00 (—) | 10,03 | 0,001 | t%5=1, t%40=31 (ohne KI) | 41/32/59/66; 29/37/45/33 |
| 3 | 24220 (20,18) | 7,35 | 0,55 | 0,20 (T0) | 6,60 | 0,001 | t%5=0, t%40=20 (KI-T2) | 41/45/50/52; 27/39/45/33 |
| 3 | 30140 (25,12) | 7,05 | 0,61 | 0,15 (T0) | 6,35 | 0,001 | t%5=0, t%40=20 (KI-T2) | 37/43/64/41; 30/41/45/31 |
| 3 | 35780 (29,82) | 6,80 | 0,77 | 0,18 (T0) | 5,83 | 0,002 | t%5=0, t%40=20 (KI-T2) | 42/37/52/74; 30/36/45/33 |
| 3 | 33540 (27,95) | 6,79 | 0,61 | 0,14 (T0) | 6,07 | 0,001 | t%5=0, t%40=20 (KI-T2) | 40/30/59/66; 29/38/45/30 |
| 7 | 34735 (28,95) | 11,98 | 0,72 | 0,16 (T0) | 11,14 | 0,002 | t%5=0, t%40=15 (ohne KI) | 27/38/61/54; 34/41/45/36 |
| 7 | 35740 (29,78) | 8,69 | 1,38 | 0,17 (T0) | 7,13 | 0,001 | t%5=0, t%40=20 (KI-T2) | 32/42/54/51; 33/38/45/36 |
| 7 | 28860 (24,05) | 8,44 | 1,28 | 0,34 (T0) | 6,82 | 0,001 | t%5=0, t%40=20 (KI-T2) | 39/29/61/35; 34/40/45/36 |
| 7 | 32355 (26,96) | 8,01 | 0,55 | 2,14 (T0) | 5,24 | 0,001 | t%5=0, t%40=35 (ohne KI) | 28/31/66/48; 34/41/45/36 |
| 7 | 24700 (20,58) | 7,70 | 1,14 | 0,37 (T0) | 6,16 | 0,001 | t%5=0, t%40=20 (KI-T2) | 33/39/62/29; 32/41/43/36 |
| 11 | 35233 (29,36) | 10,62 | 0,60 | 0,17 (T2) | 9,86 | 0,001 | t%5=3, t%40=33 (ohne KI) | 41/53/45/37; 31/41/46/36 |
| 11 | 28800 (24,00) | 7,84 | 1,23 | 0,29 (T0) | 6,30 | 0,001 | t%5=0, t%40=0 (KI-T0) | 41/56/45/29; 31/41/46/35 |
| 11 | 29859 (24,88) | 6,64 | 2,22 | 2,58 (T1) | 1,83 | 0,001 | t%5=4, t%40=19 (ohne KI) | 42/52/41/29; 31/41/46/36 |
| 11 | 31240 (26,03) | 6,56 | 2,73 | 0,23 (T0) | 3,60 | 0,001 | t%5=0, t%40=0 (KI-T0) | 37/53/39/28; 31/41/46/36 |
| 11 | 34494 (28,75) | 6,24 | 0,60 | 3,20 (T1) | 2,59 | 0,001 | t%5=4, t%40=14 (ohne KI) | 42/51/45/37; 31/41/46/36 |

Weitere Zuordnung:

- **Rest** dominiert alle Simulationsspitzen (ca. 68–72 % des Mittels: Seed 3 1,945/2,695 ms, Seed 7 2,021/2,914 ms, Seed 11 1,847/2,708 ms) und stellt alle Maxima (9,6–12,2 ms je Lauf). Viele Rest-Spitzen liegen auf `tick % 40 = 20` (KI-Team 2); einzelne Ausreißer ohne KI-Denkschritt (z. B. Seed 3 Tick 33831, Seed 7 Tick 34735, Seed 11 Tick 35233) wirken wie ein GC-/Allokationsstopp (siehe Rest-Profil unten).
- **Nebel je Team:** Spitzen liegen auf den jeweiligen Team-Takten (`tick % 5`), Meßgröße ist `Fog.update` des Teams. Höchste Team-Mittel: Seed 3 Team 3 mit 78 Einheiten (0,104 ms, Max 3,581 ms), Seed 7 Team 2 mit 53–65 Einheiten (0,109 ms, Max 3,736 ms), Seed 11 Team 1 (0,070 ms, Max 3,201 ms). Kein Nebel-Tick > 16,7 ms in den gültigen Läufen.
- **Stadt:** Maxima 2,58 / 5,05 / 3,25 ms (Median der Laufmaxima), Spitzen z. B. Seed 3 Tick 29920 (24,93 min, 1,71 ms), Seed 7 Tick 26340 (21,95 min, 5,05 ms), Seed 11 Tick 35080 (29,23 min, 2,85 ms); trägt 0,44–0,63 ms im Mittel bei und nie > 16,7 ms.
- **Aufdecken:** maximal 0,063 ms in allen gültigen Läufen (Mittel 0,001 ms), nie > 16,7 ms; trägt praktisch nichts zu den Spitzen bei.
- **> 16,7 ms ohne KI-Denkschritt im selben Tick:** in allen 9 gültigen Läufen **0**. (Zum Vergleich: im gestörten Lauf 294 von 344 Sim-Ticks; in den gültigen Läufen gibt es KI-Ticks > 16,7 ms — Seed 7 ein bis zwei, Seed 11 einer je Lauf —, aber in keinem davon steigt die Simulation über 16,7 ms.)

### Warum hat Seed 3 in früheren Messungen mehr langsame Ticks?

In den gültigen Phase-2-Läufen auf WSL 2/Ryzen 7 7700X hat **kein** Seed Simulations-Ticks über 16,7 ms; Seed 3 ist nicht langsamer als 7/11 (Median Simulation 2,695 vs. 2,914 vs. 2,708 ms). Die frühere Takt-Tabelle (Seed 3: 415 Ticks > 16,7 ms, Seed 7: 19, Seed 11: 6) ist auf dieser Maschine sauber nicht reproduzierbar; die Takt-Messung lief laut `Takt.md` teilweise parallel zur Testausführung, also unter Host-Last. Der einzige gestörte Seed-3-Lauf hier zeigt genau dieses Muster: alle Abschnitte und Teams skalieren um Faktor ~2,8–3,2, 344 Ticks > 16,7 ms, davon 294 ohne KI-Denkschritt; Endzustand und Objektzahlen sind identisch zu den sauberen Läufen. Seed 3 ist strukturell der schwerste Kandidat für Lastspitzen: höchste Gesamt-Einheitenzahl (210 gegenüber 179 bei Seed 7 und 177 bei Seed 11), Team 3 mit 78 Einheiten (höchster Team-Nebelwert 0,104 ms), und Team 2 hat mit 0,116 ms den höchsten KI-Mittelwert (gegenüber 0,054/0,037 ms bei Seed 7/11); unter Last überschreitet Seed 3 die 16,7-ms-Schwelle daher deutlich häufiger, auf einer schnellen, unbelasteten Maschine bleiben alle darunter. Eine seed-spezifische teure Sonderroute in `game.update` war in den sauberen Läufen nicht messbar.

### Einordnung `revealAll` und Stress-Sonderbehandlung

- **Direkter `revealAll`-Aufwand:** In allen gültigen Läufen Mittel 0,0010–0,0014 ms/Tick (Median je Seed 0,001 ms), p99 ≤ 0,0025 ms, Max 0,063 ms; über 12 000 Ticks summiert 12–17 ms, das sind ca. 0,04 % der gesamten Simulationszeit. Kein Tick mit `reveal_ms > 16,7`; auch `total_ms + reveal_ms` bleibt in allen gültigen Läufen bei 0 Ticks > 16,7. Im gestörten Lauf steigt `reveal_ms` max auf 2,591 ms, aber weiterhin 0 Ticks > 16,7; nur ein zusätzlicher Tick überschreitet die Schwelle erst durch Addition (344 → 345).
- **Stress-Sonderbehandlung (Blau aufgedeckt):** Kontrolllauf Seed 3 ohne `revealAll` (Tabelle E): Simulation 2,484 ms, Nebel gesamt 0,237 ms (blau 0,025; Team 1/2/3 0,067/0,094/0,052), Nebel-Max 2,832 ms, 0 Ticks > 16,7. Gegenüber den gültigen Seed-3-Läufen (Nebel 0,313 ms, blau 0,039, Nebel-Max 3,58–4,24 ms) ist der Unterschied eine Folge des ab Minute 10 auseinanderlaufenden Spielverlaufs (andere Einheitenverteilung: Kontrolle 40/45/79/47, mit Aufdecken 41/35/56/78), nicht des Aufrufs selbst; Differenz Nebel-Mittel +0,076 ms/Tick, blauer Nebel +0,014 ms/Tick. Da der Kontrolllauf nur einmal lief und der Pfad ab Minute 10 divergiert, ist das eine Differenz, keine exakte Kausalzerlegung.
- **Antwort:** Ja, Nebelspitzen treten auch in einer normalen Partie ohne `revealAll` auf: der Kontrolllauf hat Team-Nebelmaxima von 2,32–2,83 ms (Gesamtmax 2,832 ms) und dieselben `tick % 5`-Muster; allerdings bleibt auch dort jeder Nebel-Tick unter 16,7 ms. Die Nebelspitzen sind also nicht durch `revealAll` verursacht; `revealAll` selbst kostet ~0,001 ms/Tick.
- **stateSum:** Kontrolle ohne `revealAll`: Start `90dc7c1e090b`, Tick 12000 `95526440ffb4`, Tick 24000 `c7738df271bc`, Tick 36000 `91f8ae4422b8`. Start und Tick 12000 stimmen mit `Takt.md` überein; die Referenz mit `revealAll` nennt Tick 24000 `b93bd6141dc1`, Tick 36000 `9f086a5efcd2` (`Takt.md`). Die Abweichung ab Tick 24000 ist erwartet, weil Blau ohne Aufdecken andere Befehle erhält und die Partie ab dem ersten Live-Tick auseinanderläuft.

### Rest-Profil Seed 3 (Hilfsskript, ein Lauf, Minute 20–30)

Mittel je Tick über 12 000 Ticks (Summe der instrumentierten Aufrufe; `updateCity`, `Fog.update`, Prop-/Kisten-/Wrack-Intel sind nicht Teil dieser Aufrufliste):

| Aufruf | Mittel ms/Tick | Summe ms | Auffälligkeit |
|---|---:|---:|---|
| `updateCombat` (`js/game/combat.js:589-660`) | 0,651 | 7 807 | größter Daueranteil; `buildHash(units.filter(...))` + Zielsuche je Einheit/Gebäude + Projektile |
| `updateMines` (`js/game/mines.js:103-131`) | 0,394 | 4 725 | Schleife alle Minen × alle Einheiten jeden Tick |
| `updateLogistics` (`js/game/logistics.js:472-486`) | 0,091 | 1 091 | dominiert die Spitzen: 3,38–4,52 ms an Tick 30140, 24220, 33540, 31863, 31843, 35420, 35780, 30780, 34740 (meist `tick % 40 = 20` = KI-Team 2) |
| `separate` (`js/game/movement.js`) | 0,071 | 849 | alle Einheiten + Nachbar-Hash jeden Tick |
| `updateMedics` (`js/game/medic.js`) | 0,062 | 741 | |
| übrige Aufrufe | < 0,031 je | | `updateResearch` fällt nur bei Tick 33831 mit 7,58 ms auf (einmalig, vermutlich GC/Allokation; sonst Mittel 0,006 ms) |

**Drei teuerste Verdächtige für „Rest“ auf Seed 3 (für ein Folgepaket):**

1. `js/game/combat.js:589-660` (`updateCombat`): 0,651 ms/Tick = rund 33 % von Rest; `units.filter((u) => u.alive)` und `buildHash` in `js/game/movement.js:112-124` legen jeden Tick Liste/Map an, danach Zielsuche und Projektile.
2. `js/game/mines.js:103-131` (`updateMines`): 0,394 ms/Tick = rund 20 % von Rest; innere Schleife `for (const u of units)` über alle Einheiten je Mine ohne räumliche Vorauswahl.
3. `js/game/logistics.js:472-486` (`updateLogistics`) mit `claimWorks` (`:234-241`), `stepTruck` (`:267-320`, ruft `driveTo`) und `resupply`/`findSource` (`:408-470`): Mittel nur 0,091 ms/Tick, aber die größten einzelnen Rest-Spitzen (3,4–4,5 ms) und gehäuft auf KI-Team-2-Denkschritten; im Folgepaket gezielt in diese drei Unterpfade trennen.

### Vorschläge (höchstens 3, ergebnisgleich, nicht umgesetzt)

1. **`js/game/fog.js:145-158` (mit `:92`, `:172`): Allokationen je Sichtupdate vermeiden.** `e.fogKey` als Template-String, `e.fogAt = [x, y, r]` und `out = []` in `losCells` sowie `blocks.set(...)` erzeugen je bewegter Einheit bzw. je Team-Update neue Objekte; Schlüssel in skalare Felder/nummerische Kennung zerlegen, `fogAt` und Scratch-Array wiederverwenden und das `blocks`-Objekt in-place aktualisieren. Nutzen: weniger GC-Druck und kürzere Nebel-/Rest-Allokationsspitzen (Nebel aktuell 0,23–0,31 ms/Tick, p99 bis 2,13 ms, Max bis 4,24 ms). Risiko: mittel–niedrig; Cache-Gleichheit muss alle bisherigen Schlüsselanteile (Position, Radius, Relief, Props-Version, Haus) exakt erhalten, Scratch-Arrays dürfen nicht mit gespeicherten `sightCells` aliassen.
2. **`js/game/combat.js:603` + `js/game/movement.js:112-124`: `filter`/`buildHash` ohne Neuanlage je Tick.** Statt `units.filter(...)` und neuer Map/Arrays je Tick eine wiederverwendete Liste und teamweise Buckets in-place leeren/füllen (gleiche Reihenfolge und Mitgliedschaft). Nutzen: Teil der 0,651 ms/Tick (33 % Rest) und weniger Allokationen/GC; Risiko: niedrig, wenn Scratch-Puffer nicht verschachtelt benutzt werden und die Hash-Reihenfolge unverändert bleibt.
3. **`js/game/mines.js:103-131`: Minenprüfung räumlich vorfiltern.** Einmal je Tick gegnerische Fahrzeuge/Pioniere sammeln oder in ein grobes Zellraster legen, dann je Mine nur Kandidaten mit denselben `d2`-Vergleichen prüfen; „erste getroffene Einheit in Einheitenreihenfolge“ und Aufräum-/Spleiß-Reihenfolge erhalten. Nutzen: bis zu ~0,39 ms/Tick (rund 20 % Rest, ~14 % der Simulation) und weniger Arbeit bei wachsender Minenzahl; Risiko: mittel, weil Auslöse-/Räumgleichzeitigkeit, Reihenfolge bei mehreren Minen und deterministische Gleichstände exakt erhalten bleiben müssen.

### Offene Punkte / nicht ausgeführte Prüfungen (Phase 2)

- Nicht ausgeführt: `--verify`-Replay-Abgleich für `sicht-prof.mjs`, Browser-Smoke/`npm run smoke`, `npm run metrics` (keine Änderung unter `js/`), `npm run test:fast` separat (nur `test:quick` und `npm test`).
- `npm test` (alle Tests inklusive `[langsam]`) vor dem letzten Push: grün (1534 bestanden, 10 übersprungen, 0 Fehler; 154 s). Hinweis aus dem Slow-Reporter: `sicht-gleich.test.js` brauchte unter Parallellast 6,3 s (ohne `[langsam]`, nur Warnung, kein Fehler).
- Der Branch `perf/sicht` wurde nach `origin` gepusht (Werkzeug-Commit `4820e8f8`, Phase-2-Bericht `cb740c74`, Testergebnis-Commit `24b877c8`).
