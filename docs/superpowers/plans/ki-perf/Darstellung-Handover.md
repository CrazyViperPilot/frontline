# Übergabe: Paket DARSTELLUNG

## Ziel
Reine Analyse der 3D-Rendering-Spitzen (CPU-Vorbereitung, `ways3d.update`, statische Neuaufbauten, `drawCityGround`, HUD-Layouts) im Browser-Echtzeitstrategiespiel Frontline; keine Änderung an produktivem Code. Ergebnisse: Bericht `Darstellung.md` und Zählskript unter `darstellung-skripte/`.

## Aktueller Stand
- Branch/Worktree: `perf/darstellung` in `../frontline-darstellung`, Basis `origin/main` Commit `3cc575632a0d2f0b20922edd0168c364809b4a40`.
- Analyse abgeschlossen; Bericht `docs/superpowers/plans/ki-perf/Darstellung.md` geschrieben.
- Zählskript `docs/superpowers/plans/ki-perf/darstellung-skripte/zaehlen.mjs` geschrieben und mit zwei kurzen Läufen (Seed 7 8 min klassisch; Seed 3 10 min mit Fluss/Forschung/Baugebiet) belegt.
- Keine Änderungen in `js/`, `sw.js`, `test/`.
- Analyse-Commit: `4335935b` (Branch `perf/darstellung` gepusht); dieser Übergabe-Stand folgt als eigener Doku-Commit.

## Erledigte Aufgaben
- Vorbereitung (fetch, Worktree, Branch) erledigt.
- `CLAUDE.md`, `AGENTS.md`, `ARCHITEKTUR.md`, `js/render3d/CLAUDE.md`, `docs/testen.md` gelesen.
- Code gelesen und zitiert: `js/render3d/ways3d.js`, `js/render3d/renderer3d.js`, `js/render3d/grass3d.js`, `js/render/citylayer.js`, `js/render/ways.js`, `js/render/layers/isoview.js`, `js/render/layers/passes.js`, `js/render/layers/isoitems.js`, `js/ui/hud/*.js`, `js/ui/{citypanel,flowpanel,researchpanel}.js`, `js/main.js`, `js/game/city/state.js`, `js/game/city/economy.js`, `js/game/city/cells.js`, `js/render3d/damage3d.js`, `js/data/balance.js` (Ausschnitte).
- Zählskript erstellt und ausgeführt (Ergebnisse in `Darstellung.md` §1.3).
- Fünf priorisierte Optimierungsversuche mit visuellen Prüffällen in `Darstellung.md` §2 beschrieben.
- `npm run test:quick` vor dem letzten Push ausgeführt: **grün, 49/49 Tests** (3,3 s). Hinweis Umgebung: global ist `core.autocrlf=true`; damit scheitern die Formregeln an CRLF (Zeichen-/Bytezählung). Für den Lauf im Worktree `core.autocrlf false` gesetzt und die Dateien mit LF neu ausgecheckt (nur Arbeitskopie, kein Commit-Inhalt geändert).

## Offene Aufgaben
- Nichts Offenes innerhalb des Analyseauftrags; Umsetzung der Versuche gehört in Folgepakete.
- Offene Messfragen (Modus/Detailgrad der Ausgangsmessung, genaue Zuordnung der 80–96-ms-Spitzen, Browser-Trace der 3800 Layouts) stehen in `Darstellung.md` §3.

## Entscheidungen mit Begründung
- Keine Browser-/Benchmarkläufe auf dem Rechner: Vorgabe „keine rechenintensiven Benchmarks“ wegen paralleler Messungen anderer Agenten; stattdessen kurze Node-Zählläufe (< 10 s je Lauf) und Codeableitung.
- Höchstens 5 Versuche: HUD-Schreibzugriffe, statische Neuaufbauten/Stempel, `ways3d.update`/`syncRails`-Allokationen, `drawCityGround`-Cache, Kachel-Malen (blockMask/Gras + Texturlebenszyklus); Texturinitialisierung ist in Versuch 5 mit den Prüfkriterien Kachelscharfheit/Speicher abgedeckt.
- Zählskript approximiert Bildlogik auf Datenebene (kameraunabhängig, 60-fps-Annahme für Gleisscans), weil `ways3d.js`/`renderer3d.js` Browser/DOM/three benötigen; Einschränkung im Bericht dokumentiert.
- Commits im Worktree mit Autor/Committer `Claude <noreply@anthropic.com>`, weil der lokale Git-Benutzer eine private E-Mail nutzt und GitHub den Push sonst mit GH007 ablehnt.

## Geänderte Dateien
- `docs/superpowers/plans/ki-perf/Darstellung.md` (neu)
- `docs/superpowers/plans/ki-perf/Darstellung-Handover.md` (neu)
- `docs/superpowers/plans/ki-perf/darstellung-skripte/zaehlen.mjs` (neu)

## Testergebnisse
- `npm run test:quick`: **grün, 49/49** (`docs`/`form`/`config`/`assets`/`index`/`doctables`; nur Doku und Hilfsskript geändert, kein Produktivcode).
- Keine Browser-/Smoke-/Bench3D-Läufe ausgeführt (Vorgabe: keine rechenintensiven Benchmarks); offene Prüfungen in `Darstellung.md` §4.

## Risiken
- Keine Produktivrisiken (nur Doku/Skript).
- Analysezahlen aus Node-Zählläufen sind Häufigkeiten, keine Bildzeiten; Browserbefunde bleiben relativ aussagekräftig (SwiftShader/Container).
- Vermutungen sind im Bericht ausdrücklich markiert.

## Nächster Schritt
- Umsetzung von Versuch 1 (HUD-Diff-Guards) als eigenes Paket auf neuem Branch; vorher im Browser LayoutCount/GC mit `?debug=1&seed=7` messen und mit `?stress=5&perf=1` / `node tools/smoke-conquest.mjs` abgleichen.
