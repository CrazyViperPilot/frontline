# Takt

## Browser und bisherige Messungen

Alle Pfade verwenden `1 / BALANCE.tickRate` (0,05 s bei 20 Hz). Die Reihenfolge und der Startzustand unterscheiden sich. Bei `KI → game.update` sehen die KIs den Zustand vor dem Tick, und `game.update` verarbeitet ihre Befehle im selben Tick. Das Wegbudget wird am Ende von `game.update` zurückgesetzt.

| Pfad | Reihenfolge je Tick | Partie |
| --- | --- | --- |
| `js/main.js`, `startStress` | KI 0, 1, 2, 3 → `game.update` | Eroberung, vier KIs auf Normal, Zufallskarte, Fluss und Forschung an, Wetter und Baugebietsregeln aus. Startkasse, Siegpunkte und Eroberungstickets aus den Spielstandardwerten. Seed 7 ohne URL-Angabe. |
| Laufende Browser-Stresspartie | Wie beim Vorspulen, danach `game.fog[0].revealAll()` | Dieselbe Partie. Der Wechsel erfolgt, sobald `game.time >= Stressminuten × 60`. Das Aufdecken betrifft auch die Simulationssicht der blauen KI. |
| Reguläre Browserpartie | Eingaben zwischen Ticks, KI in Teamreihenfolge → `game.update`, danach gegebenenfalls Blaus Sicht aufdecken | Blau ist Spielerteam. Das Startmenü hat standardmäßig einen Gegner, Eroberung, zufälliges Wetter sowie Fluss, Forschung und Baugebietsregeln. Optionen, Karten, Schwierigkeiten und gegebenenfalls gewertete Startkasse hängen vom Start ab. Die normale Partie zeichnet Replay-Daten auf. |
| `js/game/replayplay.js` | Aufgezeichnete Spielerbefehle → KI in gespeicherter Reihenfolge → `game.update` → gegebenenfalls aufgezeichnete Debug-Sicht → Prüfsummen | Optionen, Karte, Teams, KI-Persönlichkeiten und Schrittweite aus der Aufnahme beziehungsweise dem Startspielstand. |
| `f6-simbench natur/last` | `game.update` → alle KIs | Eroberung, vier KIs auf Normal, Zufallskarte, Fluss, Forschung und Baugebietsregeln an, Wetter aus. `last` setzt zusätzliche Einheiten und misst nach 5 s Anlauf. |
| `f6-cityperf spitzen/profil/summe` | `game.update` → KI | `natur` wie historisches `f6-simbench natur`, `drei` mit inaktivem Blau und drei KIs, `duell` klassisch mit zwei KIs. Fluss, Forschung und Baugebietsregeln sind in allen drei Varianten an, Wetter ist aus. |

Der neue Modus `browser` bildet den Stresstest ohne URL-Debug und ohne Eingaben ab. `?stress=1` spult zehn Spielminuten vor. `--stress-min N` bildet `?stress=N` für ganzzahlige N von 2 bis 30 ab. Die Dauer des Vorspulens verändert den Spielverlauf, weil Blau erst danach volle Sicht erhält. Der neue Modus beendet Messungen bei `game.winner !== null`. Die Prüfung auf `g.over` in den historischen Pfaden hat in diesem Stand kein entsprechendes Feld in `Game`. Historische Pfade behalten diese Semantik und ihre bisherige Ausgabe.

Die Browser-Schleife bündelt bis zu zehn feste Simulationsschritte je Bild. Das Vorspulen verarbeitet 50-ms-Häppchen mit Pausen für die Oberfläche. Der Node-Lauf simuliert ohne diese Pausen, ohne Renderer, Eingaben, Ton und Bildschleife. Er leert nach dem Vorspulen die Ereignisliste außerhalb der Tickmessung. Das entspricht für den Spielzustand dem Leeren je Browserbild. Die Messwerte beschreiben vergangene Zeit in Node inklusive möglicher GC-, JIT- und Scheduling-Effekte.

## Messbefehle

Aus dem Repository-Wurzelordner. Beide Programme verwenden für `browser` dieselbe Implementierung.

```sh
node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --json > takt-20-30.json
node tools/f6-simbench.mjs browser --seeds 3,7,11 --from 20 --to 30 --verify --json > takt-20-30-geprueft.json
node tools/f6-cityperf.mjs browser --seeds 7 --from 20 --to 30 --stress-min 10
```

Der Lauf beginnt immer bei Schritt 0. Die nominelle Simulationszeit bestimmt das Messfenster. Für Minute 20–30 werden die abgeschlossenen Ticks 24001 bis 36000 erfasst. Der Übergang zur laufenden Stresspartie folgt wie im Browser der aufsummierten `game.time`. Bei einem frühen Sieg kennzeichnen `complete`, `endTick`, `winner` und `measuredTicks` ein verkürztes oder leeres Fenster. Ohne gemessene Ticks steht für die Statistik `null`.

Erfasst werden `game.update` allein, `AI.update` je Team und der gesamte Tick einschließlich Aufdecken im laufenden Stressspiel. Jede Statistik enthält Mittel, p95, p99, Maximum und die Anzahl der Ticks strikt über 16,7 ms. Für Perzentile gilt der Rang `ceil(p × n)` in der sortierten Stichprobe. KI-Zeiten umfassen auch Aufrufe ohne Denkarbeit. JSON enthält Schema-Version, Spiel- und Laufzeitversion, Tickdauer, Schwellenwert, Spieloptionen, Fenster und Prüfsummen. Für Zeitvergleiche dieselbe Hardware, Node-Version, Seed-Reihenfolge und dieselben Optionen verwenden und je Vergleichsstand wiederholen. Die Git-Revision lässt sich mit `git rev-parse HEAD` zur Messdatei festhalten.

`--verify` führt nach den Messläufen eine zweite Partie je Seed über die produktive Replay-Schleife aus. Der Referenzlauf legt das Stress-Setup unabhängig an und schaltet Blaus Sicht beim Übergang zur Livephase zu. Verglichen werden `stateSum` am Start, am Ende des Vorspulens, am Fensteranfang und am tatsächlich erreichten Ende sowie der erste Live-Tick. Mehrere Marken auf demselben Tick werden zusammengefasst. Bei Abweichung endet der Befehl mit Fehlercode 1. Der Regressionstest führt mit denselben Stress-Optionen zusätzlich einen Kontrolllauf mit vertauschter Reihenfolge aus und prüft, dass dessen Prüfsumme abweicht.

### Historische Vergleichsbefehle

```sh
node tools/f6-simbench.mjs natur --seeds 3,7,11 --min 20 --window 60
node tools/f6-simbench.mjs last --seeds 3,7,11 --levels 0,60,120,200,300 --sec 40
node tools/f6-cityperf.mjs spitzen --seed 7 --min 10 --mode natur --limit 16.7 --runs 3
node tools/f6-cityperf.mjs profil --seed 7 --min 10 --mode natur --steps 6050 --tree aiCity
node tools/f6-cityperf.mjs summe --seed 7 --min 10 --mode natur
```

## Messergebnis für Minute 20–30

Ein Durchlauf je Seed auf AMD EPYC 9V45 96-Core Processor, Node v24.22.3, linux/x64. Die Messung lief teilweise parallel zur Testausführung. Die Werte dienen zur Dokumentation dieses Laufs.

| Seed | Ticks im Fenster | Erster Live-Tick | Start (0) | Ende Vorspulen | Fensteranfang (24000) | Letzter Tick und Prüfsumme | Replay |
| ---: | ---: | ---: | --- | --- | --- | --- | --- |
| 3 | 12000 | 12001 | `90dc7c1e090b` | `95526440ffb4` | `b93bd6141dc1` | 36000 · `9f086a5efcd2` | gleich |
| 7 | 12000 | 12001 | `bd7548dc90aa` | `4a34241f39b9` | `d076ea026956` | 36000 · `174f7d5c74d8` | gleich |
| 11 | 12000 | 12001 | `d73896c41e66` | `028296eef8f7` | `973a6a940fc9` | 36000 · `6d51c3ed564f` | gleich |

| Seed | Abschnitt | Mittel (ms) | p95 (ms) | p99 (ms) | Max. (ms) | Ticks > 16,7 ms |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 3 | Simulation | 5,261 | 10,792 | 39,656 | 80,864 | 415 |
| 3 | KI Team 0 | 0,107 | 0,002 | 2,930 | 45,191 | 9 |
| 3 | KI Team 1 | 0,075 | 0,001 | 2,201 | 47,243 | 4 |
| 3 | KI Team 2 | 0,242 | 0,000 | 9,688 | 92,643 | 45 |
| 3 | KI Team 3 | 0,107 | 0,001 | 2,628 | 55,260 | 9 |
| 3 | Gesamt | 5,795 | 15,516 | 41,358 | 119,402 | 546 |
| 7 | Simulation | 3,614 | 5,777 | 8,263 | 96,091 | 19 |
| 7 | KI Team 0 | 0,072 | 0,001 | 2,362 | 19,442 | 1 |
| 7 | KI Team 1 | 0,053 | 0,000 | 1,461 | 29,431 | 1 |
| 7 | KI Team 2 | 0,070 | 0,000 | 2,087 | 14,978 | 0 |
| 7 | KI Team 3 | 0,054 | 0,000 | 1,620 | 13,099 | 0 |
| 7 | Gesamt | 3,863 | 6,806 | 11,478 | 96,097 | 34 |
| 11 | Simulation | 3,367 | 5,181 | 7,416 | 34,921 | 6 |
| 11 | KI Team 0 | 0,079 | 0,001 | 2,493 | 18,751 | 1 |
| 11 | KI Team 1 | 0,065 | 0,000 | 1,925 | 13,949 | 0 |
| 11 | KI Team 2 | 0,052 | 0,000 | 1,484 | 14,820 | 0 |
| 11 | KI Team 3 | 0,052 | 0,000 | 1,454 | 16,658 | 0 |
| 11 | Gesamt | 3,617 | 6,414 | 11,370 | 34,925 | 25 |

## Prüfnachweis

- Branch `perf/takt`, Ausgangsrevision `ef57c39f`, Implementierungscommit `be0cb72b`.
- `npm run test:quick` ist grün (9 Testdateien).
- `node --test --test-reporter=dot test/takt.test.js test/replay.test.js test/qa-replay.test.js test/cityperf.test.js test/perfmeter.test.js test/grafik.test.js test/renderguard.test.js` ist grün.
- Beide Browser-Einstiege lieferten im Kurzlauf mit Seed 7, Minute 0,01–0,02 und `--verify --json` dieselben Prüfsummen. Der Kontrolltest erkennt `game.update → KI` bei identischem Startzustand.
- Historische Kurzläufe für `natur`, `last`, `spitzen` und `profil` waren erfolgreich. `summe --seed 7 --min 0.5` lieferte in `natur`, `drei` und `duell` dieselbe Ausgabe wie auf der Ausgangsrevision. Die Prüfsummen nach 30 s waren `955547a427c7`, `28a6cdec7e8c` und `e25aac4a6d2e`.

## Offene Punkte

- `docs/superpowers/plans/ki-performance.md` fehlte in der Ausgangsrevision. `git pull --ff-only origin main` scheiterte am Netzwerkzugriff. Der Abruf des Pfads über GitHub lieferte 404. Grundlage dieses Arbeitspakets war daher der Auftrag mit den dort genannten Anforderungen.
- Der zusätzliche direkte Chromium-Abgleich war in der Sandbox blockiert. Der lokale HTTP-Listener wurde mit `EPERM` abgewiesen, und der Start von Headless Chromium mit abgefangenen HTTP-Anfragen scheiterte an `setsockopt`. Der Replay-Referenzlauf prüft die Spielzustände unabhängig in Node.
- Der historische Befehl `spitzen --seed 7 --min 0.001 --runs 1` bricht bereits auf der Ausgangsrevision mit `TypeError` ab. Beim Ein-Tick-Lauf bleibt nach dem Ausschluss von Tick 1 keine Stichprobe für p99.
