# Übergabe Sicht

## Ziel

Sichtberechnung (Nebel, `js/game/fog.js`) und `game.update` analysieren: Kosten, Spitzen je Abschnitt/Team/Objektzahl auf Seed 3, 7 und 11 (Minute 20–30) bestimmen und höchstens 3 ergebnisgleiche Optimierungen vorschlagen. Keine Änderung in `js/`, `sw.js` oder bestehenden Werkzeugen (`tools/f6-*.mjs`).

## Aktueller Stand

- Phase 1 abgeschlossen: Codeanalyse, Profilwerkzeug `tools/sicht-prof.mjs`, Test `test/sicht-gleich.test.js`, Bericht `docs/superpowers/plans/ki-perf/Sicht.md` (Commit `6222b8a1`).
- Phase 2 abgeschlossen: 3 gültige Läufe je Seed 3, 7, 11 (Minute 20–30) nacheinander, Kontrolllauf Seed 3 ohne `revealAll`, Rest-Profil Seed 3, Bericht in `Sicht.md` und diese Übergabe.
- Branch `perf/sicht` von `origin/perf/takt` (`b9b271c1`), Worktree `../frontline-sicht`; Ausgangsprüfung `a41a57bf`, `git status` leer, `git ls-files --eol` für Werkzeug/Test `i/lf w/lf`, `core.autocrlf input` gesetzt.
- Umgebung jetzt: WSL 2 (Linux 6.6.87.2-microsoft-standard-WSL2, x86_64), AMD Ryzen 7 7700X 8-Core (16 logische CPUs), Node v24.16.0 (V8 13.6.233.17-node.49). Phase 1 lief unter Windows (Node v22.23.2). Absolute Zeiten daher nicht mit Phase 1 oder der EPYC-Takt-Messung vergleichbar.

## Erledigt

- Werkzeug-Erweiterung (Commit `4820e8f8`): `tools/sicht-prof.mjs` misst zusätzlich `ai0_ms…ai3_ms` und `think0…think3` je Tick und kennt `--no-reveal` (überspringt `revealAll` nur in der Messhülle, `js/` unverändert).
- Gültige Messläufe Seed 3/7/11, Minute 20–30, je 3 Läufe nacheinander; Rohwerte und Median je Seed in `Sicht.md` (Tabellen A–D).
- Seed-3-Lauf 3 war durch äußere Host-Last gestört (alle Abschnitte ~2,8–3,2× langsamer, 344 Sim-Ticks > 16,7 ms, 294 ohne KI-Denkschritt, Endzustand identisch); durch Lauf 3b ersetzt und als gestörter Lauf dokumentiert.
- Kontrolllauf Seed 3 ohne `revealAll` (Tabelle E) und stateSum-Vergleich (`kontrolle-state.mjs`): Start/Tick 12000 gleich zur Referenz, ab Tick 24000 erwartete Abweichung (`c7738df271bc`/`91f8ae4422b8` statt `b93bd6141dc1`/`9f086a5efcd2`), weil die Partie ab Minute 10 auseinanderläuft.
- Rest-Profil Seed 3 (`rest-profil.mjs`): `updateCombat` 0,651 ms/Tick, `updateMines` 0,394 ms/Tick, `updateLogistics` 0,091 ms/Tick aber größte Spitzen (3,4–4,5 ms, meist KI-Team-2-Ticks); drei Verdächtige mit Datei:Zeile in `Sicht.md`.
- Höchstens 3 ergebnisgleiche Optimierungsvorschläge (nicht umgesetzt) in `Sicht.md`: Fog-Allokationen, Combat-Filter/Hash, Minen-Vorfilter.

## Offen

- Push auf `origin perf/sicht` scheitert in dieser Sitzung an fehlenden Git-Anmeldedaten (HTTP `could not read Username for 'https://github.com'`, kein Credential-Helper/Token/SSH-Key vorhanden); lokale Commits liegen auf `perf/sicht`. Nach Nachtrag der Zugangsdaten `git push origin perf/sicht` ausführen.
- Nicht ausgeführt: `--verify`-Replay-Abgleich von `sicht-prof.mjs`, `npm run smoke`, `npm run metrics` (keine `js/`-Änderung).

## Entscheidungen

- Keine Änderung an `js/`, `sw.js`, `tools/f6-*.mjs`; `sicht-prof.mjs` nutzt weiter `browserReport` aus `tools/f6-takt.mjs` und hängt Messhüllen nur im eigenen Prozess um.
- `--no-reveal` ist eine reine Messoption; Standardverhalten bleibt unverändert. `test/sicht-gleich.test.js` prüft weiter, dass Sicht-Hash und `stateSum` mit/ohne Hüllen gleich bleiben.
- Gestörter Seed-3-Lauf nicht in Median/Rohwerte der gültigen Serie aufgenommen, sondern separat ausgewiesen.
- Kein `Math.random`, keine Referenzwerte bestehender Tests geändert.

## Geänderte Dateien

- `tools/sicht-prof.mjs` (KI-Zeiten, Denkschritte, `--no-reveal`)
- `docs/superpowers/plans/ki-perf/sicht-skripte/rest-profil.mjs` (neu, Hilfsskript)
- `docs/superpowers/plans/ki-perf/sicht-skripte/kontrolle-state.mjs` (neu, Hilfsskript)
- `docs/superpowers/plans/ki-perf/Sicht.md` (Phase 2 fortgeschrieben)
- `docs/superpowers/plans/ki-perf/Sicht-Handover.md` (fortgeschrieben)
- Bereits aus Phase 1: `test/sicht-gleich.test.js`, `tools/sicht-prof.mjs`

## Testergebnisse (Phase 2)

- `node --test --test-reporter=dot test/sicht-gleich.test.js`: grün (1 Test, ca. 2,1 s).
- `npm run test:quick`: grün.
- `npm test` (alle Tests inklusive `[langsam]`) vor dem letzten Push: grün (1534 bestanden, 10 übersprungen, 0 Fehler, 154 s; langsamste Datei `conquest.test.js` 89,5 s). Slow-Reporter-Hinweis (keine Fehlerbedingung): `test/sicht-gleich.test.js` 6,3 s ohne `[langsam]` unter Parallellast.
- `test/sicht-gleich.test.js` einzeln: grün, ca. 2,1 s.
- `npm run test:quick`: grün (45 Tests).

## Bekannte Risiken

- Profilzeiten sind Wanduhrzeiten inklusive GC/JIT/Scheduling und Messhüllen-Overhead; absolute Vergleiche nur auf derselben Maschine. Ein äußerer Host-Lastfall kann alle Schwellen gleichzeitig überschieben (siehe gestörter Lauf).
- `revealAll`-Kontrolle ist ein einzelner Lauf; ab Minute 10 divergiert die Partie, die Nebel-Differenz ist daher eine Verlaufsdifferenz, keine exakte Kausalzerlegung.
- `rest-profil.mjs` instrumentiert `game.js` in-memory und fügt je Aufruf `performance.now()`-Paare hinzu; es dient der Rangfolge der Aufrufe, nicht absoluten Zeiten.

## Nächster Schritt

Nach Klärung der Git-Anmeldedaten `git push origin perf/sicht`; optional Folgepaket für die drei Rest-Verdächtigen und die drei Optimierungsvorschläge (Umsetzung nur mit neuer Freigabe, Ergebnisgleichheit über `test/sicht-gleich.test.js` und Prüfsummen prüfen).
