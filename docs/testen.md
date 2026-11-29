# Testen und Fehlersuche

Lesen, wenn ein Test fehlschlägt, ein neuer Test entsteht oder ein Browserfehler nachgestellt werden soll.

## Befehle

Tests mit kurzem Reporter laufen lassen (`node --test --test-reporter=dot …`), die Ausgabe nicht ganz lesen.

```sh
# im Repo-Wurzelordner
python3 -m http.server 8765
# Spiel:  http://localhost:8765/          Editor: http://localhost:8765/editor.html

npm run test:quick                # Config-Prüfung, PRD-Tabellen und Symbol-Index, wenige Sekunden
npm run docs                      # Wertetabellen in docs/prd/ (§6, Forschung) aus js/data/ neu erzeugen
npm run index                     # Symbol-Index docs/index/ (Exporte je Ordner) neu erzeugen; nach Änderungen an Exporten unter js/
npm run test:fast                 # alle Tests ohne die langsamen „[langsam]“ (KI-gegen-KI-Läufe): zum Iterieren
npm test                          # alle Tests (tools/runtests.mjs: node --test, ein Prozess je Kern, Node 22), gut 5 min: vor dem Push und in der CI
node --test test/scramble.test.js # nur eine Datei
npm run smoke                     # Browser-Rundgang (Playwright): Start in 3D, Hilfe, Pause, Baumodus, Ressourcen, Ausbildung, Bildrate; Fotos in .smoke/<gerät>/
npm run smoke -- --device all     # dasselbe als desktop, tablet (iPad quer, Tippen) und phone (Android quer); einzeln: --device phone
npm run smoke -- --long 30        # langer Lauf: 30 Spielminuten bei 10× Tempo, beide Seiten KI, Kamera über Basis/Front/Städte in 3D; meldet Browserfehler und Einfrieren
node tools/unitpreview.mjs f22    # Einheiten-Modelle in 3D (8 Richtungen, steil, Spielgröße) neben f16 und tank: .preview/units.png (Rezept docs/rezept-einheiten.md; --gemalt: Rückfall)
node tools/propspreview.mjs       # Props der Karte (Zäune, Mauern) in 3D: Sommer/Winter, gedreht, steil, Zoom 3 und 1,6, neben Panzer und Soldaten: .preview/props.png (--gemalt: Rückfall)
npm run release                   # Versionen vergeben (nur beim Zusammenführen auf main, siehe „Zusammenarbeit“)
npm run metrics                   # KI-Kennzahlen: 3 Seeds × 15 min KI gegen KI (~30 s), warnt bei groben Ausreißern; auch in der CI
npm run econ -- --seeds 3,7,11 --min 25   # Wirtschaft je Team alle 5 Spielminuten (tools/econ.mjs, Optionen im Dateikopf); compare a.json b.json
```

## Regeln für Tests

- Regel 9 der `CLAUDE.md`: Schalter sind in `new Game()` ohne Angabe aus; `conquest: true, players: 2…4` schaltet die Eroberung ein
  (ohne sie gibt es genau zwei Teams). Jede Partie hat eine Stadt (die Option `city` gibt es nicht mehr).
- Tests, die länger als etwa 5 s laufen, tragen „[langsam]“ im Namen (`test:fast` lässt sie aus).
- Neue lange Tests ebenso markieren.
- **Gemeinsamer Lauf je Datei:** Brauchen mehrere Tests einer Datei dieselbe Partie (gleicher Seed, gleiche Optionen, gleiche
  Schrittweite und Reihenfolge von KI und `game.update`), sie nur einmal rechnen: `const lauf = once(() => …)` aus `test/util.js` (rechnet beim ersten
  Aufruf, danach dasselbe Ergebnis; Beispiele `test/ai.test.js`, `test/citynet.test.js`). Nur, wenn die Tests den Stand danach
  **nur lesen** (kein `game.issue`, kein weiterer Schritt). Eine kürzere Partie desselben Seeds hängt als Momentaufnahme am längeren
  Lauf (Stand nach m Minuten unterwegs festhalten). Abfragen unterwegs dürfen nur lesen; im Zweifel den Spielstand mit und ohne sie
  vergleichen (`snapshotGame`). Kein `before()` für lange Läufe (er liefe auch in `test:fast`), kein Zwischenspeicher auf der Platte.
- **Parallelität:** `node --test` startet je Datei einen Prozess, mehrere zugleich. Die Gesamtdauer folgt der Summe aller Dateien
  geteilt durch die Prozesse, nicht der längsten Datei; eine Partie zu sparen hilft also immer, eine Datei zu teilen kaum.
  `npm test` und `npm run test:fast` starten über `tools/runtests.mjs` einen Prozess je Kern (Node allein nimmt einen weniger).
- **KI-Kennzahlen:** Bei Paketen, die KI, Stadt-Wirtschaft oder Kampf ändern, `npm run metrics` laufen lassen.
- Warnt es und ist die Änderung gewollt, Referenzwerte neu setzen: `npm run metrics -- --update` (wie die Prüfsummen in `test/golden.test.js`).
- Tests erzeugen ein `new Game({ seed, … })`, geben Befehle über `game.issue` und rufen `game.update(dt)` in einer Schleife.
- Sie ändern Werte direkt (z. B. `BALANCE.slotCap = 1000`) und setzen sie danach zurück.
- Am besten mit `withValue(obj, key, wert, fn)` aus `test/util.js` (stellt auch bei einem Fehlschlag zurück).
- Mit Stadt füllen die Werke das Lager der Hauptstadt: Lagertests nehmen eine vordere FOB (`frontFob` in `test/gamehelp.js`),
  Geldtests rechnen die Stadt heraus (`runCityMoney`), Ausbildung über `trainer` und `noCrew` (`test/util.js`).

## Prüfsummen und Prüftests

- `test/golden.test.js` hält Prüfsummen je Seed (Karte, Startzustand, kurzer Lauf KI gegen KI).
- Reine Umbauten müssen sie unverändert lassen.
- Nur bei gewollter Regeländerung neu setzen (`GOLDEN=print node --test test/golden.test.js`, Anleitung im Testkopf).
- `test/registry.test.js` prüft jede Stadtzellenart auf vollständige Einträge.
- `test/assets.test.js` prüft die Liste in `sw.js`.
- `test/imports.test.js` prüft, dass `js/` keinen Importzyklus hat (Stadt: Blattmodul `js/game/city/cells.js`, Stadt-KI in `js/ai/cityai.js` und `js/ai/city/`).
- `js/game/zonegeo.js` und `js/game/teams.js` haben ebenfalls keine Importe.
- `test/config.test.js` findet Tippfehler in der Config (unbekannte Einheit, doppelte Taste, Taste auf einer festen Taste, Startarmee über dem Limit, NaN,
  tote Datenschlüssel …).
- `test/doctables.test.js` meldet veraltete PRD-Tabellen.
- `test/literals.test.js` (Regel 3) meldet Zahlenliterale in `js/ai` und `js/game` außer 0, 1, 2, 0,5; Technik-Ausnahmen je Datei mit Grund in `ALLOWED`.
- `test/docs.test.js` meldet u. a. eine Themen-Datei ohne Eintrag in der Übersicht von PRD.md und einen zu großen Einstieg (über 20 000 Zeichen).
- `test/perf3d.test.js` (Leistungs-Wache 3D): prüft deterministisch in Node ohne Browser die Grenzwerte fester 3D-Szenen (Seed-3-Kartenstadt ≤ 70 Draw-Calls / ≤ 620 000 Dreiecke, grob < 65 %; 200 Einheiten ≤ 12 Draw-Calls / ≤ 160 000 Dreiecke; 40 Wracks ≤ 20 Draw-Calls; Stadthäuser/Werke grob < 78 %).
- Alle laufen auch in `npm test`.

## Browserfehler nachstellen

- `tools/smoke.mjs` exportiert `openGame({ seed, query })` → `run(fn)` wertet im Browser aus.
- Mit `?debug=1` ist die Partie unter `window.__frontline.session()` erreichbar.
- `shot(name)` macht ein Foto.
- Das Skript ist die Vorlage für eigene Prüfskripte.
- Beispiel: `node tools/smoke-scramble.mjs` legt einen Fliegerhorst an, löst einen Alarmstart aus (Alarmrotte) und fotografiert den rollenden und den fliegenden Jet nach `.smoke/scramble/`.
- 3D (Plan `docs/plan-3d.md`): `node tools/smoke-3d.mjs` öffnet `?three=1&cubes=1&iso=1` und prüft, dass die Prüfwürfel aus three genau bei `camera.worldToScreen` liegen (unter 1 px, 4 Drehungen, Zoom 0,35/1/1,6); Fotos nach `.smoke/3d/`.
  Weitere Teile (`--only vergleich|speicher|messung|schatten`): Iso gegen 3D, Atlas-Speicher, Zeit je Durchlauf (Iso, 3D mit Schatten Aus/Mittel/Hoch,
  200 Einheiten), Schatten (Fotos je Stufe und Drehung, Panzer am Hang, Nacht; Schattenkarte beim Verschieben gleich groß und auf dem Texel-Raster).
  `?shadows=off|mid|high` setzt die Schattenstufe der Ansicht 3D, `?detail=low|mid|high` die Detailstufe, `?device=weak|phone|desktop`
  die Geräteklasse für die Standardwerte (der Container selbst gilt mit ≤ 4 Kernen als schwach). `--only baeume`: 3D-Bäume je Jahreszeit nah und fern (Fotos, höchstens
  2 Draw-Calls je Art bei ≥ 400 Bäumen, Zeit gemalte gegen 3D-Bäume).
  `--only baukasten`: alle Stadthäuser und alle Werke je Art und Stimmung (Sommer/Winter × Tag/Nacht) gemalt neben 3D in 4 Drehungen,
  dazu alle Farbvarianten bzw. Teamfarben der Werke (`.smoke/3d/baukasten/`; Fehler bei abweichendem Umriss, mehr als einem Draw-Call
  je Haus bzw. Werk, fehlenden Fotos); `--what werke|haeuser|grossbau` fotografiert nur eines davon (Werke etwa 30 s). `--what grossbau`: Kaserne, Fabrikhalle, Lagerhalle,
  Güterbahnhof, Universität (je Stufe 1 bis 3), Regierungsgebäude und Regierungsviertel (je Team, Drehung der Anlage) je Stimmung gemalt + 4 Drehungen,
  dazu `grossbau-<art>-teams` mit allen Teamfarben (Fehler: abweichender Umriss, mehr als ein Draw-Call; etwa 1 min).
  `--only stadt`: Seed 3, KI gegen KI bis `--citymin` Spielminuten, Stadt an der Hauptstadt und ein Ausschnitt mit den meisten Werken
  Iso | 3D in 4 Drehungen, Sommer und Winter (`.smoke/3d/stadt/`), Draw-Calls, Dreiecke und Zeit „Objekte“ mit gemalten gegen
  3D-Stadthäuser und 3D-Werke (`renderer.towns3dOn`, `works3dOn`). Dazu ein Ausschnitt mit den meisten Großbauten samt Hauptstadt und Regierungsviertel
  (Fotos `seed3-grossbau-*`), Messung gemalt / ohne Großbauten 3D / alles 3D (`renderer.big3dOn`); der Lauf dauert gut 10 min.
  `--only baukasten --what kartenstadt`: jede Art der Kartenstadt (Haus je Stil und Farbe, Halle, Fabrik, Mauer, Zug, Turm, Bahnhof, Bahnsteig,
  Fabrikhalle, Mast) gemalt neben 3D in 4 Drehungen und Stimmungen (`.smoke/3d/baukasten/kartenstadt-*.png`; Fehler bei mehr als einem Draw-Call
  je Gebäude, fehlenden Fotos, abweichendem Umriss). `--only karte`: Ausschnitte echter Karten (Seed 3, 7, East Europe Railway mit Fabrikhalle,
  Bahnhof, Mastlinie) Iso | 3D in 4 Drehungen (`.smoke/3d/karte/`) und Messung gemalt gegen 3D (`renderer.maptown3dOn`, Schatten Aus/Hoch); Prüfschritt „gleiche Menge“: so viele Gebäude der Kartenstadt wie in Iso (alle gemalten Bilder fertig, `spriteMissed()` false) gemalt werden, so viele Meshes stehen in 3D (`--karte seed3,seed7,fest` wählt Karten). Iso-Fotos erst nach fertigem Sprite-Cache (Zeitbudget 6 ms je Bild, sonst fehlen Gebäude).
  `--only wasser`: See (Seed 3, `river=0`) und Fluss an der Brücke (Seed 4, `river=1`), Hubschrauber und Panzer am Wasser; Iso | 3D in
  4 Drehungen Tag und Nacht, Zoom 0,5/1,6, Sommer und Winter (`.smoke/3d/wasser/`); Zeit „Gelände“, Draw-Calls ohne und mit 3D-Wasser.
  `--only props`: alle Props gemalt neben 3D: echte Karten (Seed 3 und 7) mit Ausschnitt „Land“ (die meisten Props der Karte) und „Stadt“
  (die meisten Autos, Bänke, Ballen), 0 und 10 Spielminuten, 4 Drehungen, Winter; Schauraum mit jeder Art in Reihen zu sechs (Linie mit
  Ecke, Tor zu und offen, Trümmer, Einzelstücke mit Fahne, Lagen) in 4 Drehungen Sommer und Winter und bei Nacht (`.smoke/3d/props/`).
  Zählung „x/x Props in 3D“ (Fehler, wenn ein Prop-Billboard übrig bleibt), Draw-Calls, Dreiecke und Zeit „Objekte“ gemalt gegen 3D
  (`renderer.props3dOn`, Schatten Aus und Hoch). Node-Test: `test/props3d.test.js`.
  `--only baukasten --what mil`: alle Militärgebäude (FOB, Mörser, Flak, Phalanx, Turm mit 4 Dachaufbauten, Bohrer, Mauer in 8 Masken, Tor und 4 Torhälften)
  je Jahreszeit und Tageszeit gemalt + 4 Drehungen, Baustellen in 5 Stufen, beschädigt und Teamfarben (`mil-*`, `mil-bau-*`); `--only stadt` zusätzlich Ausschnitt mit den
  meisten Militärgebäuden der eigenen Seite (`seed3-militaer-*`), ein ausgebautes Haus der Karte (`seed3-ausbau-*`) und Messung gemalt / 3D (`renderer.mil3dOn`). Node-Test: `test/mil3d.test.js`.
  `--only baukasten --what fliegerhorst`: Stellplatz (Stufe 1 offen, 2 Überdachung, 3 Shelter), Tower, Kerosintank und Munitionslager je Stufe gemalt + 4 Drehungen, Jahreszeit und Tageszeit,
  Teamfarben (`fliegerhorst-*`); `--only stadt --citymin 20` zusätzlich Ausschnitt mit den meisten Bausteinen (`seed3-fliegerhorst-*`) und Messung gemalt / 3D (`renderer.airbase3dOn`). Node-Test: `test/airbase3d.test.js`.
  `--only baukasten --what baustelle`: Baustellen der Stadt (n = 1 bis 3, 5 Bauabschnitte) gemalt + 4 Drehungen, Sommer, Winter, Nacht (`baustelle-*`); `--what schutt`: Schutt je Art, ausgebrannt, Mauer,
  4 Varianten und alle 16 des Wracks (`schutt-*`); `--only ruinen [--sitemin 7] [--wreckmin 18]`: Spielszenen mit vielen Baustellen und Gebäude-Wracks Iso | 3D, einsinkendes Wrack, Messung gemalt / 3D
  (`renderer.site3dOn`, `ruin3dOn`; `ruinen/`). Node-Test: `test/site3d.test.js`.
  `--only bruecke`: Brücken und Furtstangen gemalt neben 3D (Seed 3 Sommer und Winter, Seed 7, feste Karte East Europe Railway mit Eisenbahnbrücke; `--karte seed3,seed7,fest`):
  drei Panzer auf der Fahrbahn, 4 Drehungen, Nacht, Zoom 0,5/1,6, beschädigt, zerstört, Wiederaufbau, Furt (`.smoke/3d/bruecke/`); Prüfschritte „gleiche Menge“ (Iso malt so viele
  Brücken und Furtstangen wie 3D Einträge und Instanzen hat), „Einheiten auf der Fahrbahn“ (Mesh auf `b.deckH`), Messung gemalt gegen 3D (`renderer.bridge3dOn`, Schatten Aus/Hoch).
  Node-Test: `test/bridge3d.test.js`.
  `--only wege [--karte seed3,seed7,fest] [--teile hang,gleis,feld,stadt,bruecke,pflaster,aenderung,messung]`: Straßen, Feldwege, Gleise, Felder und Pflaster als Bodenschicht gemalt neben 3D
  (Seed 3 und 7 nach `--citymin` Minuten mit Stadt, East Europe Railway): steilster Hang am Feldweg bzw. Gleis in 4 Drehungen (Zoom 1,6), Stadt (4 Drehungen, Nacht, Winter, Zoom 0,35), Gleis, Feld,
  Brückenanschluss, eingesetztes Pflaster (`.smoke/3d/wege/`: `<karte>-<name>.png` Iso | 3D, `…-boden.png` gemalte | 3D-Bodenschicht). Prüfschritte „Treffer“ (Schicht eingefärbt, ohne Objekte und Bodenmarken:
  mindestens 95 % der Mittelpunkte der Straßen, Wege, Felder liegen auf der Schicht), gemalt gegen 3D unter 12 % Pixel, „Neumalen nur bei Änderung“ (unverändert 0 Kacheln, eine neue Straßenzelle höchstens 9),
  Iso und 2D ohne Bodenschicht, Messung Draw-Calls, Dreiecke und Zeit „Gelände“ + „Boden“ (`renderer.ways3dOn`, Zoom 0,35/1/1,6, Schatten Aus/Hoch). Node-Test: `test/ways3d.test.js`.
  `--only wetter`: Regen, Schnee, Nebel und Regen mit Kriegsnebel (`?fog=1`) gemalt neben 3D (Seed 3, Einheiten vor der Hauptstadt, Schatten Hoch; 4 Drehungen, Nacht, Zoom 0,5/1,6; `.smoke/3d/wetter/`);
  Prüfschritte: Teilchen und Nebellagen gezeichnet (Zähler > 0), Netze mit Tiefentest ohne Tiefenschreiben, Bild weicht vom Bild ohne Wetter ab (≥ 2 % der Pixel), Messung gemalt gegen 3D
  (Zeit „Wetter“, „Objekte“, Bild, Draw-Calls des Wetters; `renderer.weather3dOn`, Schatten Aus/Hoch). Node-Test: `test/weather3d.test.js`.
- `node tools/smoke-3d.mjs --only balken` (Paket „Balken und Schilder“): Lebensbalken, Stern, Versorgung bei Neigung 30°/45°/60° in zwei Drehungen, Fotos `.smoke/3d/balken/` zum Ansehen.
- `node tools/smoke-3d.mjs --only restbilder` (Paket „Restliche Billboards“): zählt Billboards je Familie (Großbau, Besatzung, Flieger, Rauch/Dampf; Ziel 0 bei `restbilder3dOn = true`), Fotos bei Neigung 30°/45°/60° in zwei Drehungen (`.smoke/3d/restbilder/`), Messung Draw-Calls und Bildzeit vorher/nachher (Schatten Aus und Hoch). Node-Test: `test/restbilder3d.test.js`.
- `node tools/smoke-3d.mjs --only mvp` (Paket „MVP-Messung“, nur ausdrücklich, gut 10 min): Rundgang je Gerät desktop, tablet, phone
  (Ansicht umschalten, Drehungen, Zoom, Wald, Hang, Winter; Fotos alt/neu nebeneinander nach `.smoke/3d/mvp/`), Auswahl per Klick/Tippen
  und Befehl in 3D (Fehler, wenn nicht), Bildrate Iso und 3D Aus/Mittel/Hoch nach `--gametime` Spielminuten Zeitraffer; Zahlen auch in
  `.smoke/3d/mvp/messung.json`. Optionen `--devices desktop,phone`, `--fpsms 5000`. Bericht: `docs/mvp-3d-bericht.md`.
- `node tools/smoke-fx3d.mjs` (Paket „Effekte 3D“, eigene Datei, gut 1 min): Schauplatz an der Hauptstadt (Explosionen in mehreren Phasen,
  Leuchtspur, Flak, Geschosse, Mündungsfeuer, Abfangen, Mörsergranate, brennende Hauptstadt und Panzer, Nebelwand), Iso | 3D in 4 Drehungen,
  Zoom 0,5/1,6, Nacht, Winter (`.smoke/3d/effekte/`); Verdeckung durch ein Haus (3D ändert im Fenster deutlich weniger Pixel als Iso);
  50 Explosionen: Zeit „Effekte“ Iso gegen 3D; 150 Explosionen: alle Teilchen gezeichnet (Wachsen). Node-Test: `test/fx3d.test.js`.
- Mit `device: 'tablet'` bzw. `'phone'` öffnet es das Spiel mit Bildschirm, Pixeldichte und Touch des Geräts.
  Eigene Geräte: `'ipadair'` (iPad Air M1 quer, 1180 × 820), `'ipadairhoch'` (820 × 1180), `'ipadsafari'` bzw. `'ipadsafariquer'` (sichtbare Fläche
  in Safari mit Tableiste und Adresszeile, 820 × 1040 bzw. 1180 × 690).
- `press(sel)` tippt dort (sonst Klick).
- `measureFps(g, ms)` misst Bildrate und langsamstes Bild.
- Die Bildraten der Ausgabe schwanken je Rechner (ohne GPU ist Iso deutlich langsamer) und sind kein Fehler.

## URL-Parameter

- `?debug=1` (kein Nebel, Taste M = +1000 Geld, bis 10× Tempo), `?seed=N`, `?speed=N`, `?river=0|1`,
  `?gl=0` (ohne WebGL-Boden), `?debug=1&fog=1`, `?debug=1&weather=winter&wx=snow`.
- Ansicht: Partien und Editor starten in 3D (ohne Wechsel); `?three=0` zeichnet isometrisch (Rückfall ohne WebGL), `?three=1` ist wirkungslos, aber erlaubt.
- Belastungstest: `?stress=1` (10 Spielminuten) bzw. `?stress=N` (1 bis 30) startet statt des Startmenüs eine Eroberung mit 4 KIs
  (auch Blau), spult vor (Fortschritt im Bild; im Container 3 min ≈ 9 s, 10 min ≈ 30 s), deckt die Karte auf, wertet und speichert nie.
  Seed 7 (oder `?seed=`). Auf dem Gerät messen: `…/?stress=1&perf=1`, dann über der eigenen Stadt und herausgezoomt F3 lesen.
