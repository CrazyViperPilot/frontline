# Testen und Fehlersuche

Lesen, wenn ein Test fehlschlägt, ein neuer Test entsteht oder ein Browserfehler nachgestellt werden soll.

## Befehle

Tests mit kurzem Reporter laufen lassen (`node --test --test-reporter=dot …`), die Ausgabe nicht ganz lesen.

```sh
# im Repo-Wurzelordner
python3 -m http.server 8765
# Spiel:  http://localhost:8765/          Editor: http://localhost:8765/editor.html

npm run test:quick                # Config-Prüfung, PRD-Tabellen, Symbol-Index, Doku-, Release- und Asset-Regeln, wenige Sekunden
npm run docs                      # Wertetabellen in docs/prd/ (§6, Forschung) aus js/data/ neu erzeugen
npm run index                     # Symbol-Index docs/index/ (Exporte je Ordner) neu erzeugen; nach Änderungen an Exporten unter js/
npm run test:fast                 # alle Tests ohne die langsamen „[langsam]“ (KI-gegen-KI-Läufe): zum Iterieren
npm run test:tor                  # Deploy-Tor der CI: ohne „[langsam]“, „[KI-Partie]“, „[Referenz]“, „[Form]“ (Workflow „Test“)
npm run test:langsam              # nur „[langsam]“, „[KI-Partie]“, „[Referenz]“ (Workflow „KI-Partien“, hält den Deploy nicht auf)
npm run test:form                 # nur die Form-Regeln der Doku („[Form]“, Workflow „KI-Partien“), Sekunden
npm test                          # alle Tests (tools/runtests.mjs: node --test, ein Prozess je Kern, Node 22), gut 5 min: vor dem Push;
                                  #   zeigt am Ende die langsamsten Tests, warnt bei einem Test ohne „[langsam]“ über 5 s (deutlich über 8 s)
node --test test/scramble.test.js # nur eine Datei
npm run smoke                     # Browser-Rundgang (Playwright): Start in 3D, Hilfe, Pause, Baumodus, Ressourcen, Ausbildung, Bildrate; Fotos in .smoke/<gerät>/
                                  #   auch in der CI (Workflow „KI-Partien“, Job „Browser-Rundgang“): rot nur bei Browserfehlern oder stehendem Spiel
npm run smoke -- --device all     # dasselbe als desktop, tablet (iPad quer, Tippen) und phone (Android quer); einzeln: --device phone
npm run smoke -- --long 30        # langer Lauf: 30 Spielminuten bei 10× Tempo, beide Seiten KI, Kamera über Basis/Front/Städte in 3D; meldet Browserfehler und Einfrieren
node tools/smoke-pwa.mjs          # Offline (PWA): Service Worker aktiv, alle ASSETS im Cache, ohne Netz neu laden und Partie starten (--device phone)
node tools/unitpreview.mjs f22    # Einheiten-Modelle in 3D (8 Richtungen, steil, Spielgröße) neben f16 und tank: .preview/units.png (Rezept docs/rezept-einheiten.md; --gemalt: Rückfall)
node tools/propspreview.mjs       # Props der Karte (Zäune, Mauern) in 3D: Sommer/Winter, gedreht, steil, Zoom 3 und 1,6, neben Panzer und Soldaten: .preview/props.png (--gemalt: Rückfall)
npm run release                   # Versionen vergeben, Symbol-Index und PRD-Tabellen neu erzeugen (nur beim Zusammenführen auf main)
npm run release -- --major        # wie oben, aber der erste Eintrag beginnt die nächste Hauptversion (v5.449 → v6.0); nur auf Daniels Auftrag; --dry zeigt nur
npm run metrics                   # KI-Kennzahlen: 3 Seeds × 15 min KI gegen KI (~30 s), Summe über die Seeds: Fehler nur bei Ausfall auf 0, Abweichung nur Hinweis; auch in der CI
npm run econ -- --seeds 3,7,11 --min 25   # Wirtschaft je Team alle 5 Spielminuten (tools/econ.mjs, Optionen im Dateikopf); compare a.json b.json
                                  #   auch Kassenbuch (ein/s je Quelle, aus/s je Zweck, Anteil Front) und Lagerbänder; siehe unten
node tools/f6-cityperf.mjs spitzen   # KI-Spitzen (Paket CITYPERF): KI-Schritte über 16,7 ms, Seed 7, 10 min, 3 Läufe (Minimum über die Läufe); `profil --steps 6050,… --tree aiCity` = V8-Profil je Schritt, `summe` = Prüfsumme der Partie alle 30 s (Vergleich vor/nach Umbau; --seed, --min, --mode natur|drei|duell)
node tools/f6-duel.mjs --a hard --b hard --alt origin/main   # Duell KI gegen KI (AISTR, STYLE, QA): neue KI gegen die aus einem alten Stand (git worktree), Seiten getauscht, Ergebnis „X von 40“; ohne --alt z. B. --a normal:aggressor --b normal:defender, --einmal
npm run bench3d                   # Leistungsmessung 3D in Node (~15 s): feste Szenen, Draw-Calls, Schatten, Dreiecke, Schatten-Dreiecke (S-Drei), Ecken, KB, Uploads je Bild, ms
npm run bench3d -- --scene wald --frames 30 --by   # eine Szene, kürzer, Uploads nach Gruppe; --json maschinenlesbar, --shadows mid|high
node tools/fxstress.mjs "detail=mid"   # Teilchen-Höchstlast (20 brennende Häuser, Gefecht), fx3d.n je Bild; FPS=1 zusätzlich Bildrate (nur mit GPU)
node tools/fxmeasure.mjs 8 "detail=high"   # Teilchenzahl je Spielminute im KI-Langlauf (vorgespult): nach Minute 5 darf sie nicht weiter wachsen
```

- `npm run econ` (`tools/econ.mjs`): je Team und Periode außer den Kennzahlen der Stadt das Kassenbuch aus `team.book` (Differenz zur
  Vorperiode, Geld/s): `ein/s` je Quelle, `aus/s` je Zweck (nur Schlüssel ≠ 0) und `Front` = Anteil von zone+hot+flags+crates+bounty
  am Einkommen. Je Lauf eine Zeile `Lager <200/>2500`: je Team und Ware (bm, mun, fuel im Hauptlager; metal, kero im Stadtlager) der
  Anteil der Messpunkte (alle 5 s) unter 200 bzw. über 2500 über die ganze Partie (ohne Lager, z. B. besiegt: kein Messpunkt).
  JSON: Felder `income`, `spend`, `front` je Team und Periode, `stockBands` je Lauf. `compare` zeigt je Minute zusätzlich ein/s, Front
  (nach Einkommen gewichtet) und aus/s, dann ein/s und aus/s je Schlüssel (über die Partie gemittelt) und die Lagerbänder, je „alt → neu“.
- `npm run bench3d` (`tools/bench3d.mjs`, Umgebung `tools/node3d.mjs`): Szenen `seed7-mitte`, `seed3-kartenstadt`, `wald`, `winter-bruecke`,
  `stress` (nachgestellt wie `?stress=1`: 4 Teams, 160 Einheiten, 40 Wracks, aufgedeckt), je Zoom 1,0 und 0,5, stehend und Schwenk 8 px/Bild,
  120 Bilder des Durchlaufs „Objekte“. Bis auf `ms` deterministisch: Vorher/Nachher-Zahlen für 3D-Pakete hierauf stützen (Tabelle in den Stand
  von `docs/archiv/plan-3d.md`). Bildzeiten aus headless-Chromium (Software-WebGL) taugen dafür nicht.

## Regeln für Tests

- Regel 9 der `CLAUDE.md`: Schalter sind in `new Game()` ohne Angabe aus; `conquest: true, players: 2…4` schaltet die Eroberung ein
  (ohne sie gibt es genau zwei Teams). Jede Partie hat eine Stadt (die Option `city` gibt es nicht mehr).
- Tests, die länger als etwa 5 s laufen, tragen „[langsam]“ im Namen (`test:fast` lässt sie aus). `tools/runtests.mjs` misst jeden Test
  (Reporter `tools/slowreporter.mjs`): ohne „[langsam]“ über 5 s eine Warnung (über 8 s deutlich), nie ein Fehler: Die Dauer schwankt je
  Rechner und sagt nichts über das Spiel. Gewarnte Tests kürzen, teilen (z. B. je Art ein Test) oder markieren.
- Neue lange Tests ebenso markieren.
- **Deploy-Tor und Hinweise:** Der Deploy wartet nur auf die Tests ohne Marker (`npm run test:tor`, Workflow „Test“). Marker:
  - „[langsam]“: über 5 s Rechenzeit.
  - „[KI-Partie]“: eine Partie KI gegen KI auf ein genaues Ergebnis (Prüfsummen `play` in `test/golden.test.js`).
  - „[Referenz]“: Änderungsmelder, die bei jeder gewollten Regeländerung rot werden (Prüfsummen von Fluss-Karte und Startzustand);
    neu setzen wie im Kopf von `test/golden.test.js`.
  - „[Form]“: Form-Regeln der Doku (Zeilenlänge, Größe, Symbol-Index, PRD-Tabellen, Verweise), `import test from './formtest.js'`.
  Sie laufen bei jedem Push im Workflow „KI-Partien“ (dort auch KI-Kennzahlen und der Browser-Rundgang); rot ist dort nur ein Hinweis
  (rote Tests in der Zusammenfassung des Laufs). Ein Test, der ein Spielergebnis absichert, das live nie kaputt sein darf, bleibt ohne
  Marker. Regel 4 sichert im Tor die Karte ohne Fluss je Seed und der Test „Determinismus“ (dieselbe Partie zweimal gerechnet).
- **Was ein Test im Tor prüft:** eine Regel, nicht einen Stand. Keine abgeschriebenen Listen (z. B. aller Gebäudefamilien: stattdessen
  „jedes Objekt gehört zu genau einer Familie“), keine Schwellen, die an einem Seed eingestellt sind (stattdessen die Eigenschaft
  messen, z. B. „Mauerring ohne bebaubare Lücke“), keine Uhrzeit (ms) als Fehlerbedingung. Werte und Grenzen aus `js/data/`.
  Bevor ein Test als „repariert“ gilt, weil eine Zahl nachgezogen wurde: prüfen, ob er überhaupt eine Regel prüft.
- **`main` rot:** zuerst reparieren, dann weiterbauen (CLAUDE.md, Zusammenarbeit). Ist der Deploy-Tor rot, lädt der Deploy nicht hoch.
- **Gemeinsamer Lauf je Datei:** Brauchen mehrere Tests einer Datei dieselbe Partie (gleicher Seed, gleiche Optionen, gleiche
  Schrittweite und Reihenfolge von KI und `game.update`), sie nur einmal rechnen: `const lauf = once(() => …)` aus `test/util.js` (rechnet beim ersten
  Aufruf, danach dasselbe Ergebnis; Beispiele `test/ki-partie.test.js`, `test/citynet.test.js`). Nur, wenn die Tests den Stand danach
  **nur lesen** (kein `game.issue`, kein weiterer Schritt). Eine kürzere Partie desselben Seeds hängt als Momentaufnahme am längeren
  Lauf (Stand nach m Minuten unterwegs festhalten). Abfragen unterwegs dürfen nur lesen; im Zweifel den Spielstand mit und ohne sie
  vergleichen (`snapshotGame`). Kein `before()` für lange Läufe (er liefe auch in `test:fast`), kein Zwischenspeicher auf der Platte.
- **Parallelität:** `node --test` startet je Datei einen Prozess, mehrere zugleich. Die Gesamtdauer folgt der Summe aller Dateien
  geteilt durch die Prozesse, nicht der längsten Datei; eine Partie zu sparen hilft also immer, eine Datei zu teilen kaum.
  `npm test` und `npm run test:fast` starten über `tools/runtests.mjs` einen Prozess je Kern (Node allein nimmt einen weniger).
- **Gemeinsame KI-Partien:** `test/ki-partie.test.js` spielt KI gegen KI (normal, ohne Schalter) auf Seed 3 einmal 20 min und auf Seed 8
  einmal 10 min; Prüfer lesen unterwegs nur und sammeln Verstöße als Text, die Tests werten am Ende aus. Neue Prüfungen für eine KI-Partie
  ohne Schalter dort anhängen; mit Fluss und Forschung (Seeds 2, 3, 11) an den Läufen in `test/citynet.test.js`. Keine eigene lange Partie.
- **Dauer einer Partie:** nur so lang, wie ihre Aussagen brauchen. Je Prüfer messen, ab welcher Spielminute die Schwelle erreicht ist
  und bleibt (KI gegen KI an echten Seeds, alle 30 s die gelesenen Größen ausgeben), dann diese Minute plus Reserve (mindestens 2 min bzw.
  ein Viertel) rechnen. Für Aussagen, dass etwas ausbleibt („leicht baut keine Festung“), so lang, wie eine KI braucht, die es täte.
  „Ohne Exception“ allein rechtfertigt keine lange Partie: das prüft je Spielart eine lange Partie (ohne Schalter Seed 3 20 min,
  Fluss und Forschung Seed 3 20 min, Eroberung mit 4 KIs 12 min). Die gemessene Minute steht als Kommentar am Test. Partien, die sich
  nur in einem Schalter unterscheiden, den die Prüfer nicht betreffen, zusammenlegen (z. B. `cityprod`: Stadtproduktion an der
  Baugebiet-Partie).
- **Lange Partien** (Stand Paket „Gemeinsame KI-Partien“; KI gegen KI normal, wenn nicht anders angegeben):

  | Datei | Seed, Optionen, KIs | Schritt | Dauer | gelesen |
  |---|---|---|---|---|
  | `ki-partie` | 3 und 8, ohne Schalter | 0,05 | 20 / 10 min | FOBs, Ausbildung, Zone, Kisten, Häuser, Stadt, Späher (10 min) |
  | `citynet` | 2, 3, 11; Fluss, Forschung | 0,05 | 20 / 20 / 10 min | Straßennetz jede Minute (Befund zwei Minuten in Folge), Werke, Spuren, Ausgänge, Güterbahnhof (15 min) |
  | `conquest` | 3; Eroberung 4, Fluss, Forschung; schwer, normal, schwer, leicht | 0,05 | 12 min | Flaggen, gesperrte Viertel |
  | `research` | 3; Forschung; KI schwer allein | 0,05 | 85 s + 18 × 15 s | Forschung Stufe für Stufe |
  | `cityprod` | 4 und 11, Baugebiet | 0,1 | 8 / 10 min | Einfuhr, Baumaterial, Munition, Stahl |
  | `fortress-ai` | 2 schwer, 5 leicht, allein | 0,05 | 12; 10 min | Mauerring um die Hauptstadt, Türme |
  | `ai` | 7 allein; 3 leicht/schwer; 1 schwer | 0,05 | 6; 6; bis Rückzug | FOBs, Mörser; ohne Exception; Rückzug |
  | `ledger`, `fieldwork` | 7 alle Schalter; 3 Eroberung, Fluss, Forschung, Baugebiet | 0,05; 0,1 | 5; 5 min | Kassenbuch; Stellungen |
- **KI-Kennzahlen:** Bei Paketen, die KI, Stadt-Wirtschaft oder Kampf ändern, `npm run metrics` laufen lassen.
- **KI-Abdeckung:** `npm run metrics` schreibt mit, welche Einheiten, Gebäude, Stadtzellenarten und Befehle die KI nutzt. Fällt ein Typ
  weg, den die Referenz auf mindestens 2 Seeds hatte, ist das ein Fehler; seltene Typen (ein Seed) kommen und gehen und sind nur ein
  Hinweis. `test/metrics.test.js` verlangt für jeden Typ und Befehl: die KI nutzt ihn, oder er steht mit Grund in `tools/ai-gaps.mjs`
  (`selten` darf auftauchen oder fehlen, `nie` und `ui` nicht).
- Verglichen wird die Summe je Team über alle Seeds. Fällt eine Kennzahl auf 0, ist das ein Fehler (Exit-Code 1, CI rot); weicht sie um
  mehr als die Hälfte ab, nur ein Hinweis. Punkte und Abschüsse schwanken mit dem Spielverlauf und warnen nie wegen Abweichung.
- Ist die Änderung gewollt, Referenzwerte neu setzen: `npm run metrics -- --update` (wie die Prüfsummen in `test/golden.test.js`).
- Tests erzeugen ein `new Game({ seed, … })`, geben Befehle über `game.issue` und rufen `game.update(dt)` in einer Schleife.
- Sie ändern Werte direkt (z. B. `BALANCE.slotCap = 1000`) und setzen sie danach zurück.
- Am besten mit `withValue(obj, key, wert, fn)` aus `test/util.js` (stellt auch bei einem Fehlschlag zurück).
- Mit Stadt füllen die Werke das Lager der Hauptstadt: Lagertests nehmen eine vordere FOB (`frontFob` in `test/gamehelp.js`),
  Geldtests rechnen die Stadt heraus (`runCityMoney`), Ausbildung über `trainer` und `noCrew` (`test/util.js`).

## Prüfsummen und Prüftests

- `test/golden.test.js` hält Prüfsummen je Seed (Karte, Startzustand, kurzer Lauf KI gegen KI).
- Reine Umbauten müssen sie unverändert lassen.
- Nur bei gewollter Regeländerung neu setzen (`GOLDEN=print node --test test/golden.test.js`, Anleitung im Testkopf).
- `test/ki-ablauf.test.js` (Paket „Schutz“) sichert den Ablauf der KI: Befehle je Phase mit Ergebnis, Zufallszüge, Gedächtnis,
  Stadt-Takt, Laden an Takt-Grenzen; Referenz-Spuren neu setzen mit `KIABLAUF=print` (Anleitung im Testkopf).
- `test/registry.test.js` prüft jede Stadtzellenart auf vollständige Einträge.
- `test/assets.test.js` prüft die Liste in `sw.js`.
- `test/imports.test.js` prüft, dass `js/` keinen Importzyklus hat (Stadt: Blattmodul `js/game/city/cells.js`, Stadt-KI in `js/ai/cityai.js` und `js/ai/city/`).
- `js/game/zonegeo.js` und `js/game/teams.js` haben ebenfalls keine Importe.
- `test/config.test.js` findet Tippfehler in der Config (unbekannte Einheit, doppelte Taste, Taste auf einer festen Taste, Startarmee über dem Limit, NaN,
  tote Datenschlüssel …).
- `test/doctables.test.js` meldet veraltete PRD-Tabellen.
- `test/literals.test.js` (Regel 3) meldet Zahlenliterale in `js/ai` und `js/game` außer 0, 1, 2, 0,5; Technik-Ausnahmen je Datei mit Grund in `ALLOWED`.
- `test/docs.test.js` meldet u. a. eine Themen-Datei ohne Eintrag in der Übersicht von PRD.md und einen zu großen Einstieg (über 20 000 Zeichen).
- `test/prdgroesse.test.js` meldet PRD.md oder eine Datei unter docs/prd/ über 40 000 Bytes (an einer Abschnittsgrenze teilen,
  in PRD.md verlinken); ausgenommen nur erzeugte Nachschlagedateien in `.ignore` (`docs/prd/ki-konstanten.md`).
- Doku-Wächter (`test/docs.test.js`, `test/featuremap.test.js`): Bezeichner in Backticks der Ordner-CLAUDE.md, von docs/architektur/ und
  docs/rezepte/ gibt es im Code, Datenpfade (`BALANCE.…`, Platzhalter `<…>` und `*`) lösen sich auf, genannte Testdateien, Index-Dateien
  und die Spalten der Feature-Landkarte existieren. Bei einem Fund die Doku korrigieren, nicht den Code.
- `test/perf3d.test.js` (Leistungs-Wache 3D): prüft deterministisch in Node ohne Browser die Grenzwerte fester 3D-Szenen (Seed-3-Kartenstadt ≤ 135 Draw-Calls / ≤ 620 000 Dreiecke, grob < 65 %, Schattenkarte mit groben Werfern ≤ 340 000 Dreiecke und < 62 %; 200 Einheiten ≤ 12 Draw-Calls / ≤ 160 000 Dreiecke; 40 Wracks ≤ 20 Draw-Calls; Stadthäuser/Werke grob < 78 %).
- `test/schattenwerfer3d.test.js` (Schattenwerfer und Fernform 3D): grober Gebäude-Werfer nur auf `CAST` mit geteilter Matrix, Kleinkram ohne Schatten auf Mittel, Busch-Fernform und Natur-Cache, Schatten-Signatur.
- `test/bench3d.test.js` (Leistungsmessung 3D): Billboards und Brücken laden bei gleichem Zustand nichts hoch, Rauchtest von `tools/bench3d.mjs`.
- `test/altlasten.test.js` (Altlasten-Bremse): zählt „seit v…“-Vermerke (js/; tools/ + test/) und Exporte ohne Nutzer (`npm run deadcode`) gegen Obergrenzen; nach dem Aufräumen die Konstanten im Testkopf senken.
- Alle laufen auch in `npm test`.

## Browserfehler nachstellen

- `tools/smoke.mjs` exportiert `openGame({ seed, query })` → `run(fn)` wertet im Browser aus.
- Mit `?debug=1` ist die Partie unter `window.__frontline.session()` erreichbar.
- `?debug=1&seed=7&simerror=1` löst beim Starten einmal im 20. Simulationsschritt den ERR-Dialog aus.
  `node tools/smoke-err.mjs` prüft den Debug-Dialog und simuliert in einem normalen, gewerteten Lauf einen Fehler mit bereits gespeichertem Stand.
- `shot(name)` macht ein Foto.
- Das Skript ist die Vorlage für eigene Prüfskripte.
- Beispiel: `node tools/smoke-scramble.mjs` legt einen Fliegerhorst an, löst einen Alarmstart aus (Alarmrotte) und fotografiert den rollenden und den fliegenden Jet nach `.smoke/scramble/`.
- `node tools/smoke-conquest.mjs` prüft die Flaggenleiste mit Maus, Tastatur und Touch auf Zufallskarte und East Europe Railway,
  den Fokus bei Besitzwechsel und die klassische Punkteanzeige. Fotos der 3D-Marker liegen in `.smoke/eroberungs-hud/`.
- 3D (Plan `docs/archiv/plan-3d.md`): `node tools/smoke-3d.mjs` prüft die Ansicht 3D; `--only kamera` (Prüfwürfel `?cubes=1` genau bei
  `camera.worldToScreen`, unter 1 px, 4 Drehungen, 3 Zoomstufen), `speicher` (Atlas und JS-Speicher beim Zoomen begrenzt, `--minutes`),
  `balken` (Lebensbalken, Sterne, Schilder bei 30°/45°/60°), `befehl` (Auswahl per Klick und Marschbefehl), `rundgang` (je Gerät
  `--devices desktop,tablet,phone`: Sommer, Winter, 4 Drehungen, steil, fern, nah, Nacht; Fotos `.smoke/3d/rundgang/`, Bildrate).
  Die Vergleiche gemalt gegen 3D der Umbaupakete gibt es mit den Malern nicht mehr (Paket „Alte Maler entfernen“).
- `node tools/zerstoerungshots.mjs <ordner>` fotografiert Schadensstufen (Häuserkampf in der Kartenstadt, Stadt unter Artillerie, Militär) bei Tag, Abend, Nacht;
  `HEIL=1` ohne Schaden zum Vergleich, `LOOKS=tag`, `FPS=1` misst die Bildrate; `BURST=0.5,2` trifft die Gebäude erst bei laufender Partie
  (Stufenwechsel, jedes vierte stürzt ein) und fotografiert 0,5 und 2 Spielsekunden danach (Staub, Trümmer, Staubwalze, Brand).
- `node tools/abnahmeshots.mjs <ordner> [abfrage]` (Paket „Grafik – Gesamtabnahme“): Kartenstadt nah, Stadt fern, Basis und ein Gefecht mit
  brennenden Häusern bei Tag, Morgen, Abend, Nacht, Regen, Winter; läuft auch in alten Ständen (Skript in ein `git worktree` kopieren).
- `node tools/gradeshots.mjs <ordner> [abfrage]` (Paket GRADE): Referenzszene der Art Direction (Seed 7, Kartenmitte, Gefecht, Teamreihe mit vier Farben,
  Einschläge) in allen sechs Stimmungen; `DEVICE`, `LOOKS`, `SCENES`, `ZOOM`, `AIMY`, `DEFAULT_DETAIL`; `TWEAK='{…}'` überschreibt `BALANCE`- und `MOODS`-Werte für
  einen Probelauf, ohne die Daten zu ändern. Vorher/Nachher in einem `git worktree` des alten Stands aufnehmen.
- Mit `device: 'tablet'` bzw. `'phone'` öffnet es das Spiel mit Bildschirm, Pixeldichte und Touch des Geräts.
  Eigene Geräte: `'ipadair'` (iPad Air M1 quer, 1180 × 820), `'ipadairhoch'` (820 × 1180), `'ipadsafari'` bzw. `'ipadsafariquer'` (sichtbare Fläche
  in Safari mit Tableiste und Adresszeile, 820 × 1040 bzw. 1180 × 690).
- `press(sel)` tippt dort (sonst Klick).
- `measureFps(g, ms)` misst Bildrate und langsamstes Bild.
- Die Bildraten der Ausgabe schwanken je Rechner (ohne GPU rechnet Software-WebGL) und sind kein Fehler.

## URL-Parameter

- `?debug=1` (kein Nebel, Taste M = +1000 Geld, bis 10× Tempo), `?seed=N`, `?speed=N`, `?river=0|1`,
  `?debug=1&fog=1`, `?debug=1&weather=winter&wx=snow`.
- Ansicht: Partien und Editor zeichnen nur in 3D (three.js, WebGL2); ohne WebGL2 erscheint die Meldung „3D-Grafik nicht verfügbar“
  (`js/ui/menu/nowebgl.js`). `?three=…` und `?gl=0` wirken nicht mehr.
- Kamera: `?fov=0` zeichnet parallel ohne Perspektive wie vor Paket „Perspektive“, `?fov=N` mit N Grad Bildwinkel
  (Standard `BALANCE.camera3d.fov`). Karteneditor und Node-Tests (`new Camera()`) rechnen ohne Angabe parallel.
- Nachbearbeitung (Vergleichsfotos): `?post=0` ohne Nachbearbeitung, `?hdr=0` 8-Bit-Zwischenbild ohne Tonkurve, `?bloom=0` ohne Bloom,
  `?aa=0` ohne Kantenglättung (HDR-Bildkette, `docs/architektur/render3d.md`), `?dof=0` ohne Tilt-Shift (`?dof=1` erzwingt an), `?shake=0` ohne Kamerawackeln (`?shake=1` erzwingt an), `?fog=0` ohne Höhennebel (im Debug zugleich ohne Kriegsnebel, `fog=1` behält beide). Glanz ohne eigenen Parameter: `?detail=low`
  (ohne) oder im Browser `__frontline.session().renderer.glossOn = false`.
- Belastungstest: `?stress=1` (10 Spielminuten) bzw. `?stress=N` (1 bis 30) startet statt des Startmenüs eine Eroberung mit 4 KIs
  (auch Blau), spult vor (Fortschritt im Bild; im Container 3 min ≈ 9 s, 10 min ≈ 30 s), deckt die Karte auf, wertet und speichert nie.
  Seed 7 (oder `?seed=`). Auf dem Gerät messen: `…/?stress=1&perf=1`, dann über der eigenen Stadt und herausgezoomt F3 lesen.
