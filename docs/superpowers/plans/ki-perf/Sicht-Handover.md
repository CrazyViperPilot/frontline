# Übergabe Sicht

## Ziel

Sichtberechnung (Nebel, `js/game/fog.js`) und `game.update` analysieren: Kosten, Spitzen je Abschnitt/Team/Objektzahl auf Seed 3, 7 und 11 (Minute 20–30) bestimmen und höchstens 3 ergebnisgleiche Optimierungen vorschlagen. Keine Änderung in `js/`, `sw.js` oder bestehenden Werkzeugen.

## Aktueller Stand

- Phase 1 abgeschlossen: Codeanalyse, Profilwerkzeug `tools/sicht-prof.mjs`, Test `test/sicht-gleich.test.js`, Bericht `docs/superpowers/plans/ki-perf/Sicht.md` (Commit `6222b8a1`).
- Branch `perf/sicht` von `origin/perf/takt` (`b9b271c1`), Worktree `../frontline-sicht`.
- Phase 2 wartet auf ausdrückliche Freigabe durch Daniel.

## Erledigt

- `tools/sicht-prof.mjs`: nutzt den Browser-Modus aus `tools/f6-takt.mjs` (`browserReport`), zerlegt jeden Tick in `city`, `fog` je Team, `reveal` und Rest, CSV/JSON, Optionen `--seed`, `--from`, `--to`, `--stress-min`, `--json`.
- Funktionstest Seed 7, Minute 0–0,1: 120 Ticks ausgegeben, Werte plausibel.
- `test/sicht-gleich.test.js`: Sicht-Hash und `stateSum` mit/ohne Messhüllen gleich, zweimal gleicher Seed gleich; Laufzeit ca. 2,6 s.
- Codebefund mit Datei:Zeile in `Sicht.md` dokumentiert.

## Offen

- Phase 2 (erst nach Freigabe):
  1. Seed 3, 7, 11, Minute 20–30, je 3 Läufe nacheinander ohne parallele Last; Rohwerte und Median je Seed.
  2. Spitzen nach Abschnitt, Team, Takt, Objektzahl; Zählung Simulationsspitzen > 16,7 ms ohne KI-Denkschritt im selben Tick.
  3. Ursache der vielen langsamen Simulations-Ticks auf Seed 3 erklären.
  4. Höchstens 3 ergebnisgleiche Optimierungen mit Begründung, Nutzen, Risiko (nicht umsetzen).
  5. Bericht ergänzen, vor letztem Push `npm test` (alle grün, auch `[langsam]`), sonst ausdrücklich vermerken.

## Entscheidungen

- Keine Änderung an `tools/f6-*.mjs`: `sicht-prof.mjs` importiert `browserReport` und hängt Messhüllen nur im eigenen Prozess um die geladenen Module. Der Stadt-Aufruf in `js/game/game.js` wird per bedingtem Lade-Haken (`module.registerHooks`) in-memory um eine Zeitmessung ergänzt; ohne gesetzte Hülle läuft der Originalcode.
- Browser-Reihenfolge (KI vor `game.update`, 4 KIs Normal, Eroberung, Forschung/Fluss an, Baugebiet/Wetter aus, Vorspulen 10 min, danach `fog[0].revealAll()`) bleibt unverändert, weil sie aus `f6-takt.mjs` kommt.
- Kein `Math.random`, keine Referenzwerte bestehender Tests geändert.

## Geänderte Dateien

- `tools/sicht-prof.mjs` (neu)
- `test/sicht-gleich.test.js` (neu)
- `docs/superpowers/plans/ki-perf/Sicht.md` (neu)
- `docs/superpowers/plans/ki-perf/Sicht-Handover.md` (neu)

## Testergebnisse (Phase 1)

- `node --test --test-reporter=dot test/sicht-gleich.test.js`: grün (1 Test, ca. 2,6 s).
- `npm run test:quick`: siehe Commit-Protokoll, grün.
- `npm test` (alle Tests) und lange Messläufe: in Phase 1 nicht ausgeführt.

## Bekannte Risiken

- Profilzeiten sind Wanduhrzeiten inklusive GC/JIT/Scheduling und enthalten die geringe Messhüllen-Zeit; die Hülle ist nicht für absolute Benchmarks, sondern für die Aufteilung je Tick gedacht.
- Windows/AMD Ryzen 7 7700X weicht von der bisherigen Messumgebung (AMD EPYC, linux) ab; Vergleiche nur relativ innerhalb derselben Läufe ziehen.
- Lade-Haken setzt voraus, dass `registerSichtHooks()` vor dem ersten Import von `js/game/game.js` läuft (im Werkzeug und Test so umgesetzt).
- `revealAll` im Browser-Modus liegt außerhalb von `game.update` und wird separat als `reveal_ms` erfasst.

## Nächster Schritt

Auf Freigabe von Daniel für Phase 2 warten; danach Messläufe nacheinander mit `node tools/sicht-prof.mjs --seed N --from 20 --to 30` für Seeds 3, 7, 11, je 3 Wiederholungen, Rohwerte sichern und auswerten.
